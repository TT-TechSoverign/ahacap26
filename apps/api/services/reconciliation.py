import asyncio
import os
import json
import logging
import time
from datetime import datetime, timezone
import stripe
from sqlalchemy import case, or_, update
from sqlalchemy.future import select

from database import AsyncSessionLocal
import models
from services import email as email_service
from services.stripe_telemetry import _as_plain_dict, extract_stripe_customer_info
from routers.catalog import persist_product_changes, _trigger_frontend_revalidation_async

logger = logging.getLogger("reconciliation")

async def reconcile_unrecorded_stripe_orders(limit: int = 25, min_age_seconds: int = 0) -> dict:
    """
    Self-Healing Order Reconciliation Pipeline:
    Cross-checks recent successful Stripe Checkout sessions against the database.
    If any paid customer order is absent from the orders table (e.g. Due to a webhook
    network failure, proxy redirect, or restart), it automatically:
      1. Generates and persists the Order record with status=PAID
      2. Deducts warehouse inventory idempotently
      3. Dispatches customer and admin confirmation emails
      4. Returns an audit summary of recovered orders
    """
    stripe_key = os.getenv("STRIPE_SECRET_KEY")
    if not stripe_key:
        logger.warning("[Auto-Reconciliation] STRIPE_SECRET_KEY not set. Skipping.")
        return {"status": "skipped", "reason": "no_stripe_key", "recovered": []}

    stripe.api_key = stripe_key
    stripe.max_network_retries = 2
    recovered = []

    try:
        sessions = await asyncio.to_thread(stripe.checkout.Session.list, limit=limit, expand=["data.payment_intent"])
        async with AsyncSessionLocal() as db_session:
            for s in sessions.data:
                # Only evaluate fully completed and paid sessions
                if getattr(s, 'payment_status', None) != "paid":
                    continue

                if min_age_seconds > 0:
                    raw_created = getattr(s, 'created', None)
                    if isinstance(raw_created, (int, float)) and raw_created > 0:
                        if (time.time() - float(raw_created)) < min_age_seconds:
                            continue

                raw_pi = getattr(s, 'payment_intent', None)
                if isinstance(raw_pi, dict) or hasattr(raw_pi, 'id'):
                    pi_dict = _as_plain_dict(raw_pi)
                    stripe_pid = str(pi_dict.get('id') or '').strip() or None
                    pi_status = str(pi_dict.get('status') or '').lower()
                    pi_refunded = int(pi_dict.get('amount_refunded') or 0)
                    sess_total = int(getattr(s, 'amount_total', 0) or 0)
                    if pi_status == 'canceled' or (sess_total > 0 and pi_refunded >= sess_total):
                        continue
                else:
                    stripe_pid = str(raw_pi).strip() if raw_pi else None
                if not stripe_pid:
                    continue

                # Filter out CRM invoice & Pass 26 Pre-Order deposit/balance transactions
                metadata = _as_plain_dict(getattr(s, 'metadata', None))
                if (
                    metadata.get('source') in ('crm', 'preorder_deposit', 'preorder_balance')
                    or metadata.get('invoice_id')
                    or metadata.get('preorder_id')
                ):
                    continue

                # Query exact stripe_pid OR candidate_id in a single prioritized roundtrip (exact stripe_pid ordered first)
                # so 6-char ORD-XXXXXX suffix collisions never hide skeleton orders, loop infinitely, or add extra DB queries.
                candidate_id = f"ORD-{stripe_pid[-6:].upper()}"
                res = await db_session.execute(
                    select(models.Order)
                    .where(or_(models.Order.stripe_pid == stripe_pid, models.Order.id == candidate_id))
                    .order_by(case((models.Order.stripe_pid == stripe_pid, 0), else_=1))
                    .with_for_update()
                )
                matched_order = res.scalars().first()
                raw_matched_pid = getattr(matched_order, "stripe_pid", None) if matched_order else None
                matched_pid = raw_matched_pid.strip() if isinstance(raw_matched_pid, str) else ""
                if matched_order and matched_pid and matched_pid != stripe_pid:
                    existing_order = None
                    candidate_id_collided = True
                else:
                    existing_order = matched_order
                    candidate_id_collided = False

                is_email_only_recovery = False
                if existing_order:
                    # Never resurrect admin-cancelled or refunded orders back to PAID
                    if str(getattr(existing_order, "status", "") or "").upper() in ("CANCELLED", "REFUNDED"):
                        continue
                    # Only skip if checkout.session.completed already populated items, deducted inventory, AND did not leave EMAIL_PENDING
                    idem_val = str(getattr(existing_order, "idempotency_key", "") or "")
                    if bool(getattr(existing_order, "inventory_deducted", False)) and bool(getattr(existing_order, "items_json", None)):
                        if idem_val.startswith("EMAIL_PENDING:"):
                            is_email_only_recovery = True
                            is_skeleton_hydration = True
                        else:
                            continue
                    else:
                        is_skeleton_hydration = True
                else:
                    is_skeleton_hydration = False

                # Unrecorded or incomplete skeleton paid order detected! Resolve collision-free order_id.
                if is_skeleton_hydration:
                    order_id = existing_order.id
                elif candidate_id_collided:
                    alt_10 = f"ORD-{stripe_pid[-10:].upper()}"
                    collided_10 = (
                        await db_session.execute(select(models.Order.id).where(models.Order.id == alt_10))
                    ).scalar_one_or_none()
                    order_id = f"ORD-{stripe_pid[-14:].upper()}" if collided_10 else alt_10
                else:
                    order_id = candidate_id
                logger.warning(f"🚨 [Auto-Reconciliation] Unrecorded/skeleton order found: {order_id} (PI: {stripe_pid}, skeleton={is_skeleton_hydration}). Recovering...")

                # Extract customer & delivery shipping details
                s_dict = _as_plain_dict(s)
                fulfillment_mode = metadata.get('fulfillment_mode', 'pickup')
                extracted_info = extract_stripe_customer_info(s_dict, fallback_email='', fulfillment_mode=fulfillment_mode)
                receipt_email = extracted_info['email'] or ''
                customer_name = extracted_info['name']
                customer_phone = extracted_info['phone']
                customer_address = extracted_info['address']
                amount_received = s.amount_total or 0

                # Extract line items (expand price.product so product.metadata.product_id is present in Stripe's response)
                line_items = await asyncio.to_thread(
                    stripe.checkout.Session.list_line_items,
                    s.id,
                    limit=100,
                    expand=['data.price.product'],
                )
                items_data = []
                for it_obj in line_items.data:
                    it = _as_plain_dict(it_obj)
                    desc = str(it.get('description') or '')
                    lower_desc = desc.lower()
                    # Resolve product ID from explicit metadata first (expanded price.product or mock product_data), then MPN map across all 16 catalog models
                    p_id = None
                    is_fee_or_tax_line = (
                        "general excise tax" in lower_desc
                        or "hawaii state tax" in lower_desc
                        or "island-wide delivery" in lower_desc
                        or "oahu delivery" in lower_desc
                        or "flat-rate delivery" in lower_desc
                        or "flat-rate residential delivery" in lower_desc
                        or "standard-zone delivery" in lower_desc
                    )
                    if not is_fee_or_tax_line:
                        price_dict = _as_plain_dict(it.get('price'))
                        expanded_product = _as_plain_dict(price_dict.get('product'))
                        meta_pid = (
                            (expanded_product.get('metadata') or {}).get('product_id')
                            or (price_dict.get('metadata') or {}).get('product_id')
                            or (_as_plain_dict(price_dict.get('product_data')).get('metadata') or {}).get('product_id')
                            or (it.get('metadata') or {}).get('product_id')
                        )
                        if meta_pid and str(meta_pid).isdigit():
                            p_id = int(meta_pid)
                    mpn_map = {
                        'LW6023IVSM': 1,
                        'LW8022IVSM': 2,
                        'LW1022IVSM': 3,
                        'LW1022FVSM': 3,
                        'LW1222IVSM': 4,
                        'LW1522FVSM': 5,
                        'LW1522IVSM': 5,
                        'LW1822IVSM': 6,
                        'LW2422IVSM': 7,
                        'LW8023HRSM': 8,
                        'LW1823HRSM': 9,
                        'LW2423HRSM': 10,
                        'LW8024RD': 11,
                        'LW1217ERSM1': 12,
                        'AJCQ08AWJ': 13,
                        'AJCQ10AWJ': 14,
                        'AJCQ12AXXWA': 15,
                        'AJCQ12AWJ': 15,
                        'RAB26A': 16,
                    }
                    desc_upper = desc.upper()
                    if not is_fee_or_tax_line and p_id is None:
                        for code, mapped_id in mpn_map.items():
                            if code in desc_upper:
                                p_id = mapped_id
                                break
                    if not is_fee_or_tax_line and p_id is None:
                        if '6,000' in desc:
                            p_id = 1
                        elif '23,500' in desc:
                            p_id = 7
                        elif '23,000' in desc:
                            p_id = 10
                        elif '18,000' in desc and 'DUAL INVERTER' in desc_upper:
                            p_id = 6
                        elif '18,000' in desc:
                            p_id = 9
                        elif '14,000' in desc:
                            p_id = 5
                        elif '12,000' in desc and 'GE' in desc_upper:
                            p_id = 15
                        elif '12,000' in desc and 'DUAL INVERTER' in desc_upper:
                            p_id = 4
                        elif '12,000' in desc:
                            p_id = 12
                        elif '10,000' in desc and 'GE' in desc_upper:
                            p_id = 14
                        elif '10,000' in desc:
                            p_id = 3
                        elif '8,200' in desc:
                            p_id = 13
                        elif '7,600' in desc:
                            p_id = 8
                        elif '8,000' in desc and 'DUAL INVERTER' in desc_upper:
                            p_id = 2
                        elif '8,000' in desc:
                            p_id = 11

                    items_data.append({
                        "product_id": p_id,
                        "description": desc,
                        "quantity": it.get('quantity', 1),
                        "amount_total": it.get('amount_total'),
                        "currency": it.get('currency', 'usd')
                    })

                # Card payment info & secondary PaymentIntent metadata guard
                payment_info = {"brand": "Card", "last4": "****"}
                try:
                    pi_obj = await asyncio.to_thread(stripe.PaymentIntent.retrieve, stripe_pid, expand=['payment_method'])
                    pi = _as_plain_dict(pi_obj)
                    pi_meta = _as_plain_dict(pi.get('metadata'))
                    if (
                        pi_meta.get('source') in ('crm', 'preorder_deposit', 'preorder_balance')
                        or pi_meta.get('invoice_id')
                        or pi_meta.get('preorder_id')
                    ):
                        continue
                    if pi.get('payment_method') and isinstance(pi['payment_method'], dict) and pi['payment_method'].get('card'):
                        card = pi['payment_method']['card']
                        payment_info = {
                            "brand": card.get('brand', 'Card').title(),
                            "last4": card.get('last4', '****')
                        }
                except Exception as pi_err:
                    logger.warning(f"Could not retrieve card brand for {stripe_pid}: {pi_err}")

                # 1. Insert or Hydrate Skeleton Order
                raw_ai_discovery = metadata.get('discovery_source') or metadata.get('ai_source')
                resolved_utm_source = metadata.get('utm_source') or raw_ai_discovery
                resolved_utm_medium = metadata.get('utm_medium') or ('ai_referral' if raw_ai_discovery else None)
                resolved_utm_campaign = metadata.get('utm_campaign')
                created_at = (
                    datetime.fromtimestamp(s.created, tz=timezone.utc).replace(tzinfo=None)
                    if getattr(s, 'created', None)
                    else datetime.now(timezone.utc).replace(tzinfo=None)
                )
                if is_skeleton_hydration and existing_order is not None:
                    recovered_order = existing_order
                    recovered_order.status = models.OrderStatus.PAID
                    recovered_order.total_cents = amount_received or recovered_order.total_cents
                    recovered_order.customer_email = receipt_email or recovered_order.customer_email
                    recovered_order.customer_name = customer_name or recovered_order.customer_name
                    recovered_order.customer_phone = customer_phone or recovered_order.customer_phone
                    if customer_address:
                        recovered_order.customer_address = json.dumps(customer_address)
                    if items_data and not recovered_order.items_json:
                        recovered_order.items_json = json.dumps(items_data)
                    recovered_order.fulfillment_mode = fulfillment_mode
                    recovered_order.utm_source = resolved_utm_source or recovered_order.utm_source
                    recovered_order.utm_medium = resolved_utm_medium or recovered_order.utm_medium
                    recovered_order.utm_campaign = resolved_utm_campaign or recovered_order.utm_campaign
                    logger.info(f"✅ [Auto-Reconciliation] Hydrating skeleton order {order_id} in single atomic transaction.")
                else:
                    recovered_order = models.Order(
                        id=order_id,
                        stripe_pid=stripe_pid,
                        total_cents=amount_received,
                        customer_email=receipt_email,
                        customer_name=customer_name,
                        customer_phone=customer_phone,
                        customer_address=json.dumps(customer_address),
                        status=models.OrderStatus.PAID,
                        items_json=json.dumps(items_data),
                        fulfillment_mode=fulfillment_mode,
                        idempotency_key=f"EMAIL_PENDING:{order_id}",
                        utm_source=resolved_utm_source,
                        utm_medium=resolved_utm_medium,
                        utm_campaign=resolved_utm_campaign,
                        created_at=created_at
                    )
                    db_session.add(recovered_order)
                    try:
                        await db_session.flush()
                        logger.info(f"✅ [Auto-Reconciliation] Staged order {order_id} in database transaction.")
                    except Exception:
                        await db_session.rollback()
                        pid_check = await db_session.execute(
                            select(models.Order).where(models.Order.stripe_pid == stripe_pid).with_for_update()
                        )
                        if pid_check.scalars().first():
                            logger.info(f"ℹ️ [Auto-Reconciliation] Order for {stripe_pid} already persisted concurrently. Skipping.")
                            continue
                        import secrets
                        order_id = f"ORD-{stripe_pid[-8:].upper()}-{secrets.token_hex(2).upper()}"
                        recovered_order.id = order_id
                        recovered_order.idempotency_key = f"EMAIL_PENDING:{order_id}"
                        db_session.add(recovered_order)
                        await db_session.flush()
                        logger.info(f"✅ [Auto-Reconciliation] Staged order {order_id} after suffix collision retry.")

                # 2. Deduct inventory & consume checkout reservation idempotently inside the SAME locked transaction
                persisted_seed_payloads = []
                did_deduct_inventory = False
                if not recovered_order.inventory_deducted:
                    res_group_id = metadata.get('reservation_id')
                    if res_group_id:
                        from domain.catalog import release_reservation_service
                        await release_reservation_service(
                            db_session,
                            reservation_id=res_group_id,
                            stripe_session_id=getattr(s, 'id', None),
                            new_status="CONSUMED",
                            commit=False,
                        )
                    qty_by_pid: dict[int, int] = {}
                    for item in items_data:
                        p_id = item.get("product_id")
                        qty = int(item.get("quantity") or 0)
                        if p_id and qty > 0:
                            qty_by_pid[int(p_id)] = qty_by_pid.get(int(p_id), 0) + qty
                    from routers.catalog import serialize_product_seed_dict, _trigger_frontend_revalidation_async
                    for p_id in sorted(qty_by_pid.keys()):
                        qty = qty_by_pid[p_id]
                        db_prod = await db_session.execute(
                            select(models.Product).where(models.Product.id == p_id).with_for_update()
                        )
                        p_obj = db_prod.scalar_one_or_none()
                        if p_obj:
                            p_obj.stock = max(0, p_obj.stock - qty)
                            persisted_seed_payloads.append(serialize_product_seed_dict(p_obj))
                            logger.info(f"✅ [Auto-Reconciliation] Deducted {qty} from Product {p_id}. New stock: {p_obj.stock}")
                    if items_data:
                        recovered_order.inventory_deducted = True
                        did_deduct_inventory = True
                        if not str(recovered_order.idempotency_key or "").startswith("EMAIL_CONFIRMED:"):
                            recovered_order.idempotency_key = f"EMAIL_PENDING:{recovered_order.id}"
                await db_session.commit()

                if persisted_seed_payloads:
                    for p_dict in persisted_seed_payloads:
                        await asyncio.to_thread(persist_product_changes, p_dict)

                # 2b. Trigger GA4 Measurement Protocol & Personal CRM sync only when inventory was newly deducted (not email-only retry)
                ga_client_id = metadata.get('ga_client_id')
                if ga_client_id and (did_deduct_inventory and not is_email_only_recovery):
                    try:
                        from main import fire_ga4_purchase_event
                        total_details = s_dict.get('total_details') or {}
                        asyncio.create_task(
                            fire_ga4_purchase_event(
                                order_id=getattr(s, 'id', order_id),
                                ga_client_id=ga_client_id,
                                ga_session_id=metadata.get('ga_session_id'),
                                items_data=items_data,
                                amount_total=amount_received,
                                amount_tax=total_details.get('amount_tax', 0),
                                amount_shipping=total_details.get('amount_shipping', 0),
                            )
                        )
                    except Exception as ga_err:
                        logger.warning(f"GA4 sync skipped during reconciliation for {order_id}: {ga_err}")

                if did_deduct_inventory and not is_email_only_recovery:
                    try:
                        from routers.dev_os import record_ab_paid_order_once
                        await record_ab_paid_order_once(
                            order_key=str(recovered_order.stripe_pid or getattr(s, "id", "") or order_id),
                            ab_variants_raw=metadata.get("ab_variants"),
                            amount_cents=int(amount_received or recovered_order.total_cents or 0),
                        )
                    except Exception as ab_err:
                        logger.warning(f"A/B paid order attribution skipped during reconciliation for {order_id}: {ab_err}")
                    try:
                        from services import crm_bridge
                        asyncio.create_task(
                            crm_bridge.sync_paid_order_to_crm(
                                order_id=order_id,
                                customer_name=customer_name or "",
                                customer_email=receipt_email or "",
                                customer_phone=customer_phone or "",
                                customer_address=customer_address,
                                fulfillment_mode=fulfillment_mode,
                                items_data=items_data,
                            )
                        )
                    except Exception as crm_err:
                        logger.warning(f"CRM sync skipped during reconciliation for {order_id}: {crm_err}")

                # 3. Dispatch emails (guarded by Redis order_id lock; released on transient SMTP failure)
                email_dispatched = False
                if receipt_email:
                    should_send = True
                    claimed_redis_lock = False
                    try:
                        from cache import redis_client
                        if redis_client:
                            claimed = await redis_client.set(f"email_sent:order:{order_id}", "1", nx=True, ex=86400)
                            if not claimed:
                                should_send = False
                            else:
                                claimed_redis_lock = True
                    except Exception:
                        pass
                    if should_send:
                        logger.info(f"📧 [Auto-Reconciliation] Sending confirmation emails for {order_id} to {email_service.mask_email(receipt_email)}...")
                        try:
                            await email_service.send_order_confirmation(
                                receipt_email,
                                order_id,
                                amount_received,
                                fulfillment_mode=fulfillment_mode,
                                items=items_data,
                                customer_info=extracted_info,
                                payment_info=payment_info
                            )
                            email_dispatched = True
                            try:
                                await db_session.execute(
                                    update(models.Order)
                                    .where(models.Order.id == order_id)
                                    .values(idempotency_key=f"EMAIL_CONFIRMED:{order_id}")
                                )
                                await db_session.commit()
                            except Exception:
                                pass
                            logger.info(f"✅ [Auto-Reconciliation] Email pipeline completed for {order_id}.")
                        except Exception as mail_err:
                            logger.error(f"❌ [Auto-Reconciliation] Email failed for {order_id}: {mail_err}")
                            if claimed_redis_lock:
                                try:
                                    from cache import redis_client
                                    if redis_client:
                                        await redis_client.delete(f"email_sent:order:{order_id}")
                                except Exception:
                                    pass

                if not is_email_only_recovery or email_dispatched:
                    recovered.append({
                        "order_id": order_id,
                        "stripe_pid": stripe_pid,
                        "customer_name": customer_name,
                        "customer_email": receipt_email,
                        "amount_cents": amount_received,
                        "recovered_at": datetime.now(timezone.utc).replace(tzinfo=None).isoformat()
                    })

        return {
            "status": "success",
            "checked_sessions": len(sessions.data),
            "recovered_count": len(recovered),
            "recovered": recovered
        }
    except Exception as e:
        logger.error(f"❌ [Auto-Reconciliation Error]: {e}", exc_info=True)
        return {"status": "error", "error": "Reconciliation check encountered a backend error", "recovered": recovered}

async def periodic_reconciliation_runner(interval_seconds: int = 600):
    """
    Background worker that sweeps expired 30-min StockReservation holds every 60s (zero external API cost)
    and runs Stripe order reconciliation every interval_seconds (default: 600s / 10 minutes).
    Uses Redis distributed locks so only 1 of the 4 Uvicorn workers executes each task per window.
    """
    await asyncio.sleep(20)
    tick_seconds = max(15, min(60, int(interval_seconds)))
    ticks_per_stripe_poll = max(1, round(int(interval_seconds) / tick_seconds))
    tick_counter = 0
    logger.info(
        f"[Auto-Reconciliation] Background worker initialized (hold expiry sweep every {tick_seconds}s; Stripe poll every {interval_seconds}s)."
    )
    while True:
        try:
            # 1. Fast 60-second local PostgreSQL stale-hold expiry sweep -> frees abandoned inventory within <= 60s
            hold_lock_acquired = True
            try:
                from cache import redis_client
                if redis_client:
                    claimed_hold = await redis_client.set("lock:expire_holds", "1", nx=True, ex=max(10, tick_seconds - 5))
                    hold_lock_acquired = bool(claimed_hold)
            except Exception:
                hold_lock_acquired = True

            if hold_lock_acquired:
                try:
                    now_utc = models.utcnow_naive()
                    async with AsyncSessionLocal() as hold_sess:
                        stale_holds = await hold_sess.execute(
                            update(models.StockReservation)
                            .where(models.StockReservation.status == "ACTIVE", models.StockReservation.expires_at <= now_utc)
                            .values(status="EXPIRED")
                        )
                        expired_rows = int(getattr(stale_holds, "rowcount", 0) or 0)
                        if expired_rows > 0:
                            await hold_sess.commit()
                            _trigger_frontend_revalidation_async()
                            logger.info(f"[Auto-Reconciliation] Proactively expired {expired_rows} stale checkout stock hold(s).")
                except Exception as hold_err:
                    logger.warning(f"[Auto-Reconciliation] Stale hold sweep skipped: {hold_err}")

            # 2. 10-minute external Stripe session reconciliation
            if tick_counter % ticks_per_stripe_poll == 0:
                lock_acquired = True
                try:
                    from cache import redis_client
                    if redis_client:
                        lock_ttl = max(60, int(interval_seconds) - 30)
                        claimed = await redis_client.set("lock:reconcile_stripe", "1", nx=True, ex=lock_ttl)
                        lock_acquired = bool(claimed)
                except Exception:
                    lock_acquired = True

                if lock_acquired:
                    result = await reconcile_unrecorded_stripe_orders(limit=20, min_age_seconds=90)
                    if result.get("recovered_count", 0) > 0:
                        logger.warning(f"🎉 [Auto-Reconciliation] Recovered {result['recovered_count']} unrecorded order(s)!")
        except Exception as e:
            logger.error(f"[Auto-Reconciliation Runner Exception]: {e}")
        tick_counter += 1
        await asyncio.sleep(tick_seconds)
