
from datetime import datetime, timezone
from dotenv import load_dotenv
import os
import re
import sentry_sdk
import stripe
stripe.max_network_retries = 2
import logging
import sys
import json
import hmac

# 0. Load Env Support
load_dotenv()

# Force flush for Docker logs
sys.stdout.reconfigure(line_buffering=True)
logging.basicConfig(level=logging.INFO, stream=sys.stdout)
logger = logging.getLogger("api")

# 0.5 Sentry Initialization
SENTRY_DSN = os.getenv("SENTRY_DSN")
if SENTRY_DSN:
    sentry_sdk.init(dsn=SENTRY_DSN, traces_sample_rate=1.0, profiles_sample_rate=1.0)

from fastapi import FastAPI, HTTPException, Request, Response, BackgroundTasks, Depends, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy import insert, update
from contextlib import asynccontextmanager
from pydantic import BaseModel
from typing import List, Optional
import csv
import asyncio

# Local Imports
from database import engine, Base, AsyncSessionLocal
import models
from services import email as email_service
from cache import init_redis, close_redis, check_rate_limit
from dependencies import is_deployed_env
from middleware import LogSanitizerMiddleware, ChaosMiddleware, HeaderMiddleware
from routers import catalog

# --- LIFESPAN ---
@asynccontextmanager
async def lifespan(app: FastAPI):
    # Dispose the inherited engine connection pool from parent process fork
    # to ensure each worker process initializes its own fresh pool.
    await engine.dispose()
    await init_redis()
    # 0. Verify SMTP (Defensive)
    try:
        smtp_check = email_service.verify_connection()
        if asyncio.iscoroutine(smtp_check):
            asyncio.create_task(smtp_check)
        else:
            print(f"DEBUG: SMTP Check ran synchronously (Returned: {type(smtp_check)})")
    except Exception as e:
        print(f"WARNING: SMTP Check Failed entirely: {e}")

    # 1. Start Self-Healing Order Reconciliation Background Task
    reconciliation_task = None
    try:
        from services.reconciliation import periodic_reconciliation_runner
        reconciliation_task = asyncio.create_task(periodic_reconciliation_runner(interval_seconds=600))
        print("INFO: [Auto-Reconciliation] Background service registered in lifespan.")
    except Exception as e:
        print(f"WARNING: Failed to start periodic reconciliation runner: {e}")

    yield
    if reconciliation_task:
        reconciliation_task.cancel()
    # Drain any in-flight detached Stripe webhook, lead, or pre-order SMTP tasks cleanly before container stop
    pending_bg: set[asyncio.Task] = set(_ACTIVE_WEBHOOK_BG_TASKS)
    try:
        pending_bg.update(leads._ACTIVE_LEAD_BG_TASKS)
    except Exception:
        pass
    try:
        pending_bg.update(preorders._ACTIVE_PREORDER_BG_TASKS)
    except Exception:
        pass
    if pending_bg:
        await asyncio.wait(pending_bg, timeout=15.0)
    await close_redis()
    await engine.dispose()

_disable_public_api_docs = is_deployed_env()

app = FastAPI(
    lifespan=lifespan,
    docs_url=None if _disable_public_api_docs else "/docs",
    redoc_url=None if _disable_public_api_docs else "/redoc",
    openapi_url=None if _disable_public_api_docs else "/openapi.json",
)

from fastapi.responses import JSONResponse
import traceback
from fastapi import Request

@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    if isinstance(exc, HTTPException):
        raise exc

    error_msg = str(exc)
    tb = traceback.format_exc()
    print(f"GLOBAL ERROR: {error_msg}\n{tb}")
    
    # Hide details in production/staging environments (fail-closed)
    if is_deployed_env():
        return JSONResponse(
            status_code=500,
            content={"message": "Internal Server Error"}
        )
    return JSONResponse(
        status_code=500,
        content={"message": "Internal Server Error", "detail": error_msg, "traceback": tb}
    )

# --- MIDDLEWARE ---
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",                 # Local frontend
        "http://affordablehome-ac.com",          # Live frontend
        "https://affordablehome-ac.com",         # Live frontend HTTPS
        "http://www.affordablehome-ac.com",      # Live frontend WWW
        "https://www.affordablehome-ac.com",     # Live frontend WWW HTTPS
        "https://staging.affordablehome-ac.com", # Staging frontend HTTPS
    ],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
    allow_headers=["*"],
)
app.add_middleware(LogSanitizerMiddleware)
app.add_middleware(ChaosMiddleware)
app.add_middleware(HeaderMiddleware)

# --- ROUTERS ---
app.include_router(catalog.router, prefix="/api/v1/products", tags=["Catalog"])
from routers import content
app.include_router(content.router, prefix="/api/v1/content", tags=["Content"])

from routers import admin
app.include_router(admin.router, prefix="/api/v1/admin", tags=["Admin"])

from routers import dev_os
app.include_router(dev_os.router, prefix="/api/v1/dev-os", tags=["Dev OS"])

from routers import leads
app.include_router(leads.router, prefix="/api/v1/leads", tags=["Leads"])

from routers import preorders
app.include_router(preorders.router, prefix="/api/v1/preorders", tags=["Preorders"])

# --- WEBHOOKS ---
from services.stripe_telemetry import (
    normalize_ga4_identifiers,
    compute_ga4_purchase_breakdown,
    extract_stripe_customer_info,
)


async def fire_ga4_purchase_event(order_id, ga_client_id, ga_session_id, items_data, amount_total, amount_tax=0, amount_shipping=0):
    measurement_id = (os.getenv("GA4_MEASUREMENT_ID") or "G-MYJZTZFXQV").strip()
    api_secret = (os.getenv("GA4_API_SECRET") or "").strip()
    norm_cid, norm_sid = normalize_ga4_identifiers(ga_client_id, ga_session_id)

    if not measurement_id or not api_secret or not norm_cid:
        print("DEBUG: Skipping GA4 event. Missing env vars or client_id.")
        return
        
    url = f"https://www.google-analytics.com/mp/collect?measurement_id={measurement_id}&api_secret={api_secret}"
    true_revenue, tax_dollars, shipping_dollars, ga_items = compute_ga4_purchase_breakdown(
        items_data, amount_total, amount_tax, amount_shipping
    )

    params = {
        "currency": "USD",
        "transaction_id": order_id,
        "value": true_revenue,
        "tax": tax_dollars,
        "shipping": shipping_dollars,
        "engagement_time_msec": 1,
        "items": ga_items,
    }
    if norm_sid:
        params["session_id"] = int(norm_sid) if norm_sid.isdigit() else norm_sid

    payload = {
        "client_id": norm_cid,
        "events": [{
            "name": "purchase",
            "params": params
        }]
    }

    try:
        import aiohttp
        async with aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=10)) as session:
            async with session.post(url, json=payload) as response:
                print(f"GA4 Measurement Protocol Response: {response.status}")
    except Exception as e:
        print(f"GA4 MP Error: {e}")

async def process_stripe_event(event: dict, payload_data: dict):
    # Two-Way Webhook Filtering (Strategy 2)
    # Skip CRM invoice events early to prevent side-effects on storefront
    try:
        obj = payload_data.get('data', {}).get('object', {})
        metadata = obj.get('metadata', {}) or {}
        if metadata.get('invoice_id') or metadata.get('source') == 'crm':
            print(f"[Storefront API Webhook] Skipping CRM invoice transaction (invoice_id={metadata.get('invoice_id')}, source={metadata.get('source')}).")
            return
    except Exception as e:
        print(f"[Storefront API Webhook Error] Pre-filtering failed: {e}")

    stripe_pid = None
    metadata = {}
    receipt_email = None
    amount_received = 0
    items_data = []
    
    # New Data Containers
    customer_info = {}
    payment_info = {"brand": "Credit Card", "last4": ""}

    try:
        # Parse raw payload as standard dict to safely use .get() and bypass StripeObject wrapper
        obj = payload_data['data']['object']
        
        # Determine Source
        is_completed_session_event = event['type'] in ('checkout.session.completed', 'checkout.session.async_payment_succeeded')
        if event['type'] in ('checkout.session.expired', 'checkout.session.async_payment_failed'):
            metadata = obj.get('metadata') or {}
            res_id = metadata.get('reservation_id')
            sess_id = obj.get('id')
            after_exp = obj.get('after_expiration') if isinstance(obj.get('after_expiration'), dict) else {}
            recovery_obj = after_exp.get('recovery') if isinstance(after_exp.get('recovery'), dict) else {}
            recovery_url_ready = bool(str(recovery_obj.get('url') or '').strip())
            released_count = 0
            target_hold_status = "RELEASED" if event['type'] == 'checkout.session.async_payment_failed' else "EXPIRED"
            async with AsyncSessionLocal() as session:
                from domain.catalog import release_reservation_service
                released_count = await release_reservation_service(session, reservation_id=res_id, stripe_session_id=sess_id, new_status=target_hold_status)
            if released_count and int(released_count) > 0:
                from routers.catalog import _trigger_frontend_revalidation_async
                _trigger_frontend_revalidation_async()
            print(f"Released expired/failed checkout stock hold for session {sess_id} (rows={released_count}, recovery_url_ready={recovery_url_ready})")
            return

        if event['type'] == 'payment_intent.succeeded':
            stripe_pid = obj['id']
            receipt_email = obj.get('receipt_email')
            amount_received = obj.get('amount_received')
            metadata = obj.get('metadata') or {}
            if metadata.get('source') in ('crm', 'preorder_deposit', 'preorder_balance') or metadata.get('invoice_id') or metadata.get('preorder_id'):
                print(f"Skipping non-storefront-cart payment_intent.succeeded ({stripe_pid}) in storefront webhook.")
                return
            
        elif is_completed_session_event:
            stripe_pid = obj.get('payment_intent')
            # Extract main email
            receipt_email = (obj.get('customer_details') or {}).get('email')
            amount_received = obj.get('amount_total')
            metadata = obj.get('metadata') or {}
            if metadata.get('source') == 'crm' or metadata.get('invoice_id'):
                print(f"Skipping CRM {event['type']} ({stripe_pid}) in storefront webhook.")
                return
            if metadata.get('source') in ('preorder_deposit', 'preorder_balance') or metadata.get('preorder_id'):
                await preorders.handle_preorder_stripe_webhook(event['type'], obj)
                return
            if event['type'] == 'checkout.session.completed' and str(obj.get('payment_status') or '').lower() != 'paid':
                print(f"Deferring unpaid checkout.session.completed ({obj.get('id')}) until checkout.session.async_payment_succeeded.")
                return
            
            # Extract GA4 Pipeline Data
            total_details = obj.get('total_details', {})
            amount_tax = total_details.get('amount_tax', 0)
            amount_shipping = total_details.get('amount_shipping', 0)
            ga_client_id = metadata.get('ga_client_id')
            ga_session_id = metadata.get('ga_session_id')
            
            # --- Extract Expanded Customer / Shipping / Billing Info ---
            customer_info = extract_stripe_customer_info(
                obj,
                fallback_email=receipt_email,
                fulfillment_mode=metadata.get('fulfillment_mode', 'pickup')
            )
            
            # Retrieve line items without blocking Uvicorn's event loop (up to 2 attempts against transient Stripe network hiccups)
            for _li_attempt in range(2):
                try:
                    line_items = await asyncio.to_thread(
                        stripe.checkout.Session.list_line_items,
                        obj['id'],
                        limit=100,
                        expand=['data.price.product'],
                    )
                    for item_obj in line_items.data:
                        from services.stripe_telemetry import _as_plain_dict
                        item = _as_plain_dict(item_obj)
                        resolved_pid = _resolve_stripe_line_item_product_id(item)

                        items_data.append({
                            "product_id": resolved_pid,
                            "description": item.get('description'),
                            "quantity": item.get('quantity'),
                            "amount_total": item.get('amount_total'),
                            "currency": item.get('currency')
                        })
                    break
                except Exception as e:
                    print(f"Error fetching line items (attempt {_li_attempt + 1}): {e}")
                    if _li_attempt == 0:
                        await asyncio.sleep(0.6)

            # Deterministic metadata fallback if detached webhook hits transient Stripe outage during list_line_items
            if not items_data and metadata.get('items_summary'):
                try:
                    summary_pairs = []
                    for token in str(metadata.get('items_summary') or '').split(','):
                        parts = token.strip().split(':')
                        if len(parts) == 2 and parts[0].isdigit() and parts[1].isdigit():
                            pid_int, qty_int = int(parts[0]), int(parts[1])
                            if 1 <= pid_int <= 999 and 1 <= qty_int <= 50:
                                summary_pairs.append((pid_int, qty_int))
                    if summary_pairs:
                        async with AsyncSessionLocal() as fb_sess:
                            fb_rows = (
                                await fb_sess.execute(
                                    select(models.Product).where(models.Product.id.in_([p[0] for p in summary_pairs]))
                                )
                            ).scalars().all()
                            fb_by_id = {int(p.id): p for p in fb_rows}
                        for pid_int, qty_int in summary_pairs:
                            p_fb = fb_by_id.get(pid_int)
                            fb_unit_dollars = (
                                p_fb.promo_price
                                if (p_fb and p_fb.promo_price and 0 < p_fb.promo_price < p_fb.price)
                                else (p_fb.price if p_fb else 0)
                            )
                            unit_cents = int(round(float(fb_unit_dollars) * 100))
                            items_data.append({
                                "product_id": pid_int,
                                "description": p_fb.name if p_fb else f"Window AC Model #{pid_int}",
                                "quantity": qty_int,
                                "amount_total": unit_cents * qty_int,
                                "currency": "usd",
                            })
                except Exception as fb_err:
                    print(f"Fallback items_summary parse notice: {fb_err}")

        if stripe_pid:
            try:
                # Expand payment_method to get card details without blocking event loop
                from services.stripe_telemetry import _as_plain_dict
                pi_obj = await asyncio.to_thread(stripe.PaymentIntent.retrieve, stripe_pid, expand=['payment_method'])
                pi = _as_plain_dict(pi_obj)
                pi_meta = _as_plain_dict(pi.get('metadata'))
                if pi_meta.get('source') in ('crm', 'preorder_deposit', 'preorder_balance') or pi_meta.get('invoice_id') or pi_meta.get('preorder_id'):
                    print(f"Skipping non-storefront PaymentIntent ({stripe_pid}) in storefront webhook.")
                    return
                
                if pi.get('payment_method'):
                    pm = pi.get('payment_method')
                    if isinstance(pm, dict) and pm.get('card'):
                        card = pm.get('card')
                        payment_info = {
                            "brand": card.get('brand', 'Card').title(),
                            "last4": card.get('last4', '****')
                        }
            except Exception as e:
                print(f"Error fetching Payment Method details: {e}")


        if stripe_pid:
            fulfillment_mode = metadata.get('fulfillment_mode', 'pickup')
            raw_ai_discovery = metadata.get('discovery_source') or metadata.get('ai_source')
            resolved_utm_source = metadata.get('utm_source') or raw_ai_discovery
            resolved_utm_medium = metadata.get('utm_medium') or ('ai_referral' if raw_ai_discovery else None)
            resolved_utm_campaign = metadata.get('utm_campaign')
            print(f"Processing Payment Success: {stripe_pid} | Mode: {fulfillment_mode}")
            should_dispatch_notifications = False

            async with AsyncSessionLocal() as session:
                result = await session.execute(
                    select(models.Order).where(models.Order.stripe_pid == stripe_pid).with_for_update()
                )
                order = result.scalars().first()

                # --- AUTO-CREATE LOGIC ---
                if not order:
                    print(f"Order not found for PID: {stripe_pid}. Generating new order record...")
                    new_order_id = f"ORD-{stripe_pid[-6:].upper()}"
                    existing_by_id = (
                        await session.execute(select(models.Order).where(models.Order.id == new_order_id).with_for_update())
                    ).scalars().first()
                    if existing_by_id:
                        if existing_by_id.stripe_pid == stripe_pid:
                            order = existing_by_id
                        else:
                            new_order_id = f"ORD-{stripe_pid[-10:].upper()}"
                if not order:
                    order = models.Order(
                        id=new_order_id,
                        stripe_pid=stripe_pid,
                        total_cents=amount_received or 0,
                        customer_email=customer_info.get('email') or receipt_email,
                        customer_name=customer_info.get('name') or '',
                        customer_phone=customer_info.get('phone') or '',
                        customer_address=json.dumps(customer_info.get('address') or {}),
                        status=models.OrderStatus.PAID,
                        items_json=json.dumps(items_data) if items_data else None,
                        fulfillment_mode=fulfillment_mode,
                        utm_source=resolved_utm_source,
                        utm_medium=resolved_utm_medium,
                        utm_campaign=resolved_utm_campaign,
                        created_at=datetime.now(timezone.utc).replace(tzinfo=None)
                    )
                    session.add(order)
                    try:
                        await session.commit()
                        print(f"Created/Recovered Order {new_order_id} from Webhook.")
                    except Exception:
                        await session.rollback()
                        result = await session.execute(
                            select(models.Order).where(models.Order.stripe_pid == stripe_pid).with_for_update()
                        )
                        order = result.scalars().first()
                        if not order:
                            import secrets
                            fallback_order_id = f"ORD-{stripe_pid[-8:].upper()}-{secrets.token_hex(2).upper()}"
                            order = models.Order(
                                id=fallback_order_id,
                                stripe_pid=stripe_pid,
                                total_cents=amount_received or 0,
                                customer_email=customer_info.get('email') or receipt_email,
                                customer_name=customer_info.get('name') or '',
                                customer_phone=customer_info.get('phone') or '',
                                customer_address=json.dumps(customer_info.get('address') or {}),
                                status=models.OrderStatus.PAID,
                                items_json=json.dumps(items_data) if items_data else None,
                                fulfillment_mode=fulfillment_mode,
                                utm_source=resolved_utm_source,
                                utm_medium=resolved_utm_medium,
                                utm_campaign=resolved_utm_campaign,
                                created_at=datetime.now(timezone.utc).replace(tzinfo=None)
                            )
                            session.add(order)
                            await session.commit()

                # 1. Update Status to PAID if not already set
                if order.status != models.OrderStatus.PAID:
                    order.status = models.OrderStatus.PAID
                    if items_data and not order.items_json:
                        order.items_json = json.dumps(items_data)
                    if not order.utm_source:
                        order.utm_source = resolved_utm_source
                    if not order.utm_medium:
                        order.utm_medium = resolved_utm_medium
                    if not order.utm_campaign:
                        order.utm_campaign = resolved_utm_campaign

                # 2. Enrich, deduct stock, and trigger GA4 on checkout.session.completed / async_payment_succeeded (Idempotently locked)
                if is_completed_session_event:
                    if amount_received:
                        order.total_cents = amount_received
                    order.customer_email = customer_info.get('email') or order.customer_email or receipt_email
                    order.customer_name = customer_info.get('name') or order.customer_name
                    order.customer_phone = customer_info.get('phone') or order.customer_phone
                    if customer_info.get('address'):
                        order.customer_address = json.dumps(customer_info.get('address'))
                    order.fulfillment_mode = fulfillment_mode
                    order.utm_source = resolved_utm_source or order.utm_source
                    order.utm_medium = resolved_utm_medium or order.utm_medium
                    order.utm_campaign = resolved_utm_campaign or order.utm_campaign
                    
                    if items_data and not order.items_json:
                        order.items_json = json.dumps(items_data)
                    
                    # Idempotency lock for stock deduction + reservation consumption + GA4 + confirmation email
                    persisted_seed_Payloads = []
                    if not order.inventory_deducted:
                        should_dispatch_notifications = bool(items_data)
                        res_group_id = metadata.get('reservation_id')
                        if (res_group_id or obj.get('id')) and items_data:
                            from domain.catalog import release_reservation_service
                            await release_reservation_service(
                                session,
                                reservation_id=res_group_id,
                                stripe_session_id=obj.get('id'),
                                new_status="CONSUMED",
                                commit=False,
                            )
                        qty_by_pid: dict[int, int] = {}
                        for item in items_data:
                            p_id = item.get("product_id")
                            qty = int(item.get("quantity") or 0)
                            if p_id and qty > 0:
                                qty_by_pid[int(p_id)] = qty_by_pid.get(int(p_id), 0) + qty
                        if items_data:
                            order.inventory_deducted = True
                            if not str(order.idempotency_key or "").startswith("EMAIL_CONFIRMED:"):
                                order.idempotency_key = f"EMAIL_PENDING:{order.id}"
                        from routers.catalog import serialize_product_seed_dict
                        for p_id in sorted(qty_by_pid.keys()):
                            qty = qty_by_pid[p_id]
                            db_product = await session.execute(
                                select(models.Product).where(models.Product.id == p_id).with_for_update()
                            )
                            p_obj = db_product.scalar_one_or_none()
                            if p_obj:
                                p_obj.stock = max(0, p_obj.stock - qty)
                                persisted_seed_Payloads.append(serialize_product_seed_dict(p_obj))
                                print(f"Deducted {qty} from Product {p_id}. New stock: {p_obj.stock}")

                    if should_dispatch_notifications and ga_client_id:
                        print(f"Triggering GA4 Pipeline for Order {order.id}")
                        asyncio.create_task(
                            fire_ga4_purchase_event(
                                order_id=obj['id'], # Stripe Session ID alignment for GTM deduplication
                                ga_client_id=ga_client_id,
                                ga_session_id=ga_session_id,
                                items_data=items_data,
                                amount_total=amount_received,
                                amount_tax=amount_tax,
                                amount_shipping=amount_shipping
                            )
                        )

                    if should_dispatch_notifications:
                        try:
                            from routers.dev_os import record_ab_paid_order_once
                            await record_ab_paid_order_once(
                                order_key=str(order.stripe_pid or obj.get("id") or order.id),
                                ab_variants_raw=metadata.get("ab_variants"),
                                amount_cents=int(amount_received or order.total_cents or 0),
                            )
                        except Exception as ab_err:
                            print(f"A/B paid order attribution warning: {ab_err}")
                        from services import crm_bridge
                        asyncio.create_task(
                            crm_bridge.sync_paid_order_to_crm(
                                order_id=order.id,
                                customer_name=order.customer_name or "",
                                customer_email=order.customer_email or receipt_email or "",
                                customer_phone=order.customer_phone or "",
                                customer_address=customer_info.get("address"),
                                fulfillment_mode=fulfillment_mode,
                                items_data=items_data,
                            )
                        )

                await session.commit()
                print(f"Order {order.id} marked as PAID with comprehensive details.")
                if is_completed_session_event and persisted_seed_Payloads:
                    from routers.catalog import persist_product_changes
                    for s_dict in persisted_seed_Payloads:
                        await asyncio.to_thread(persist_product_changes, s_dict)

                # ONLY send confirmation email once per order on Checkout Session completion
                if is_completed_session_event and should_dispatch_notifications:
                    already_emailed = False
                    claimed_redis_lock = False
                    try:
                        from cache import redis_client
                        if redis_client:
                            claimed = await redis_client.set(f"email_sent:order:{order.id}", "1", nx=True, ex=86400)
                            if not claimed:
                                already_emailed = True
                            else:
                                claimed_redis_lock = True
                    except Exception:
                        pass

                    target_email = order.customer_email or receipt_email
                    if target_email and not already_emailed:
                        print(f"Dispatching email to {email_service.mask_email(target_email)} via Checkout Session...")
                        try:
                            await email_service.send_order_confirmation(
                                target_email, 
                                order.id, 
                                order.total_cents, 
                                fulfillment_mode=fulfillment_mode,
                                items=items_data,
                                customer_info=customer_info,
                                payment_info=payment_info
                            )
                            try:
                                async with AsyncSessionLocal() as confirm_sess:
                                    await confirm_sess.execute(
                                        update(models.Order)
                                        .where(models.Order.id == order.id)
                                        .values(idempotency_key=f"EMAIL_CONFIRMED:{order.id}")
                                    )
                                    await confirm_sess.commit()
                            except Exception:
                                pass
                            try:
                                from cache import redis_client
                                if redis_client:
                                    await redis_client.set(f"email_confirmed:order:{order.id}", "1", ex=30 * 86400)
                            except Exception:
                                pass
                            print(f"✅ Email Pipeline Completed Successfully for order {order.id}.")
                        except Exception as e:
                            print(f"❌ FATAL: Email Pipeline failed permanently after all retries for order {order.id}: {e}")
                            if claimed_redis_lock:
                                try:
                                    from cache import redis_client
                                    if redis_client:
                                        await redis_client.delete(f"email_sent:order:{order.id}")
                                except Exception:
                                    pass
                            import traceback
                            traceback.print_exc()
                    elif already_emailed:
                        print(f"Skipping duplicate order confirmation email for {order.id} (Redis lock active).")
                    else:
                        print("No email found for order confirmation.")
                else:
                    print(f"Skipping email dispatch for {event['type']} (already notified or awaiting checkout.session.completed)")

                # Pass 59/59b: If buyer opted into the optional $0 Oahu Installation Estimate dropdown inside Stripe Checkout,
                # idempotently create a linked Lead, sync to CRM, and notify dispatch via ORM Lead (zero discounts, zero upsells, test-session safe).
                if is_completed_session_event and should_dispatch_notifications:
                    await _maybe_create_stripe_checkout_install_lead(
                        order=order,
                        obj=obj,
                        items_data=items_data,
                        customer_info=customer_info,
                        receipt_email=receipt_email,
                    )
    except Exception as e:
        print(f"CRITICAL: Webhook Processing Error: {e}")
        import traceback
        traceback.print_exc()


async def _maybe_create_stripe_checkout_install_lead(
    order,
    obj: dict,
    items_data: list,
    customer_info: dict,
    receipt_email: str | None = None,
):
    """
    Idempotently creates a linked models.Lead when a storefront Stripe Checkout buyer
    opts into the optional $0 Oahu Installation Estimate dropdown (`install_estimate`).
    Passes the ORM `models.Lead` instance (`lead=new_lead`) to `email_service.send_inquiry_notification`,
    syncs the lead to `ahac-crm` via `crm_bridge.sync_lead_to_crm`, populates `_POST_ORDER_INSTALL_CACHE`
    to prevent post-purchase 1-tap duplicate leads, and skips live CRM/CEO notifications on `cs_test_` sessions.
    """
    import json as _json

    try:
        selected_install_opt = ""
        for cf in (obj.get("custom_fields") or []):
            if isinstance(cf, dict) and cf.get("key") == "install_estimate":
                dropdown_obj = cf.get("dropdown") or {}
                selected_install_opt = str(dropdown_obj.get("value") or "").strip()
                break
        if selected_install_opt not in ("window_jalousie_install", "condo_wall_sleeve_install"):
            return None

        claim_key = f"stripe_install_lead:{order.id}"
        try:
            from cache import redis_client
            if redis_client:
                claimed_lead = await redis_client.set(claim_key, "1", nx=True, ex=30 * 86400)
                if not claimed_lead:
                    return None
        except Exception:
            pass

        sess_id = str(obj.get("id") or "").strip()
        is_test_session = str(obj.get("id") or "").startswith("cs_test_")
        install_service_label = (
            '26" Thru-The-Wall AC Replacement'
            if selected_install_opt == "condo_wall_sleeve_install"
            else "Window AC Installation"
        )

        clean_item_parts: list[str] = []
        for it in (items_data or []):
            if not isinstance(it, dict):
                continue
            raw_label = str(it.get("description") or it.get("name") or "").strip()
            low_label = raw_label.lower()
            if (
                not raw_label
                or "general excise tax" in low_label
                or "hawaii state tax" in low_label
                or "delivery" in low_label
            ):
                continue
            qty_int = max(1, int(it.get("quantity") or 1))
            clean_item_parts.append(f"{qty_int}x {raw_label[:80]}")
        item_summary_txt = ", ".join(clean_item_parts[:4]) or "Window AC Order"

        raw_buyer_name = (order.customer_name or "Customer").strip()
        name_parts = raw_buyer_name.split(None, 1)
        lead_first = (name_parts[0] if name_parts else "Customer")[:120]
        lead_last = (name_parts[1] if len(name_parts) > 1 else "Oahu")[:120]
        addr_dict = customer_info.get("address") if isinstance(customer_info.get("address"), dict) else {}
        lead_city = (str(addr_dict.get("city") or "Oahu").strip() or "Oahu")[:120]
        lead_line1 = str(addr_dict.get("line1") or "").strip()[:300]
        lead_zip = str(addr_dict.get("postal_code") or "").strip()[:20]

        meta_dict = obj.get("metadata") if isinstance(obj.get("metadata"), dict) else {}
        raw_ab = str(meta_dict.get("ab_variants") or "").strip()[:120]
        ab_suffix = f" | [AB:{raw_ab}]" if raw_ab and re.fullmatch(r"[a-z0-9_:,AB]{3,120}", raw_ab) else ""
        test_prefix = "[TEST SESSION] " if is_test_session else ""
        lead_notes = (
            f"{test_prefix}Paid Order {order.id} — Buyer selected $0 Installation Estimate inside Stripe Checkout | "
            f"Option: {selected_install_opt} | Items: {item_summary_txt}{ab_suffix}"
        )[:4000]

        new_lead = None
        async with AsyncSessionLocal() as lead_sess:
            dup_check = await lead_sess.execute(
                select(models.Lead.id).where(models.Lead.notes.ilike(f"%Paid Order {order.id}%"))
            )
            if dup_check.scalar_one_or_none() is None:
                new_lead = models.Lead(
                    first_name=lead_first,
                    last_name=lead_last,
                    email=(order.customer_email or receipt_email or "")[:254],
                    phone=(order.customer_phone or "")[:40],
                    address=lead_line1,
                    city=lead_city,
                    zip=lead_zip,
                    service_type=install_service_label,
                    urgency="ASAP",
                    notes=lead_notes,
                    status=models.LeadStatus.NEW,
                    created_at=models.utcnow_naive(),
                )
                lead_sess.add(new_lead)
                await lead_sess.commit()
                await lead_sess.refresh(new_lead)

        if new_lead is None:
            return None

        if sess_id.startswith("cs_"):
            cache_payload = {
                "lead_id": new_lead.id,
                "order_id": str(order.id),
                "service_type": install_service_label,
            }
            _POST_ORDER_INSTALL_CACHE[sess_id] = cache_payload
            try:
                from cache import redis_client
                if redis_client:
                    await redis_client.set(f"post_order_install_lead:{sess_id}", _json.dumps(cache_payload), ex=604800)
            except Exception:
                pass

        if ab_suffix and not is_test_session:
            try:
                from routers.dev_os import record_ab_verified_lead
                await record_ab_verified_lead(new_lead.notes)
            except Exception:
                pass

        if not is_test_session:
            from services import crm_bridge
            _spawn_detached_webhook_task(
                crm_bridge.sync_lead_to_crm(
                    lead_id=new_lead.id,
                    first_name=new_lead.first_name,
                    last_name=new_lead.last_name,
                    email=new_lead.email,
                    phone=new_lead.phone,
                    address=new_lead.address,
                    city=new_lead.city,
                    zip_code=new_lead.zip,
                    service_type=new_lead.service_type,
                    urgency=new_lead.urgency,
                    notes=new_lead.notes,
                )
            )
            await email_service.send_inquiry_notification(lead=new_lead)

        print(f"✅ Created optional $0 install lead #{new_lead.id} from paid order {order.id} ({selected_install_opt})")
        return new_lead
    except Exception as inst_err:
        print(f"Optional Stripe install-estimate lead warning for {order.id}: {inst_err}")
        return None


_ACTIVE_WEBHOOK_BG_TASKS: set[asyncio.Task] = set()


def _spawn_detached_webhook_task(coro) -> None:
    async def _runner():
        try:
            await coro
        except Exception as exc:
            logger.error(f"[Stripe Webhook Detached Task Error]: {exc}")

    task = asyncio.create_task(_runner())
    _ACTIVE_WEBHOOK_BG_TASKS.add(task)
    task.add_done_callback(_ACTIVE_WEBHOOK_BG_TASKS.discard)


@app.post("/api/webhooks/stripe")
async def stripe_webhook(request: Request, background_tasks: BackgroundTasks):
    print("DEBUG: Webhook Endpoint Hit") # Explicit Debug
    payload = await request.body()
    sig_header = request.headers.get("Stripe-Signature")
    
    # Reload env var to be safe (though docker restart fixed it)
    webhook_secret = os.getenv("STRIPE_WEBHOOK_SECRET")
    
    print(f"DEBUG: Sig Header Present: {bool(sig_header)}")
    print(f"DEBUG: Secret Present: {bool(webhook_secret)}")

    if not webhook_secret:
        print("ERROR: STRIPE_WEBHOOK_SECRET is not set")
        raise HTTPException(status_code=400, detail="Webhook secret not configured")

    try:
        event = stripe.Webhook.construct_event(payload, sig_header, webhook_secret)
        print(f"DEBUG: Event Constructed: {event['type']}")
        import json
        payload_data = json.loads(payload.decode('utf-8'))
    except ValueError as e:
        print(f"ERROR: Invalid Payload: {e}")
        raise HTTPException(status_code=400, detail="Invalid payload")
    except stripe.error.SignatureVerificationError as e:
        print(f"ERROR: Invalid Signature: {e}")
        raise HTTPException(status_code=400, detail="Invalid signature")
    except Exception as e:
        print(f"CRITICAL: Unexpected Webhook Error: {e}")
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail="Internal Server Error")

    _spawn_detached_webhook_task(process_stripe_event(event, payload_data))
    return {"status": "success"}

# --- MAINTENANCE ---
from seed_products import seed
from dependencies import verify_admin_token, get_db, get_client_ip

@app.post("/api/v1/maintenance/seed_products", dependencies=[Depends(verify_admin_token)])
async def seed_products_endpoint(background_tasks: BackgroundTasks, force: bool = Query(False)):
    background_tasks.add_task(seed, force=force)
    return {"status": "seeding_started", "force": force}


_STRIPE_CHECKOUT_SESSION_RE = re.compile(r"^cs_(?:live|test)_[A-Za-z0-9]{16,128}$")
_CHECKOUT_MPN_TO_ID = {
    "LW6023IVSM": 1,
    "LW8022IVSM": 2,
    "LW1022IVSM": 3,
    "LW1022FVSM": 3,
    "LW1222IVSM": 4,
    "LW1522FVSM": 5,
    "LW1522IVSM": 5,
    "LW1822IVSM": 6,
    "LW2422IVSM": 7,
    "LW8023HRSM": 8,
    "LW1823HRSM": 9,
    "LW2423HRSM": 10,
    "LW8024RD": 11,
    "LW1217ERSM1": 12,
    "AJCQ08AWJ": 13,
    "AJCQ10AWJ": 14,
    "AJCQ12AXXWA": 15,
    "AJCQ12AWJ": 15,
    "RAB26A": 16,
}


def _resolve_stripe_line_item_product_id(li: dict) -> int | None:
    desc = str(li.get("description") or "").strip()
    lower_desc = desc.lower()
    if (
        "general excise tax" in lower_desc
        or "hawaii state tax" in lower_desc
        or "island-wide delivery" in lower_desc
        or "oahu delivery" in lower_desc
        or "flat-rate delivery" in lower_desc
        or "flat-rate residential delivery" in lower_desc
        or "standard-zone delivery" in lower_desc
    ):
        return None
    price_dict = li.get("price") or {}
    prod_dict = price_dict.get("product") if isinstance(price_dict.get("product"), dict) else {}
    meta_pid = (
        (prod_dict.get("metadata") or {}).get("product_id")
        or (price_dict.get("metadata") or {}).get("product_id")
        or ((price_dict.get("product_data") or {}).get("metadata") or {}).get("product_id")
        or (li.get("metadata") or {}).get("product_id")
    )
    if meta_pid and str(meta_pid).isdigit():
        return int(meta_pid)
    upper_desc = desc.upper()
    for mpn, pid_num in _CHECKOUT_MPN_TO_ID.items():
        if mpn in upper_desc:
            return pid_num
    return None


@app.get("/api/v1/orders/checkout-summary")
async def get_checkout_return_summary(
    request: Request,
    response: Response = None,
    session_id: str = Query(..., min_length=16, max_length=140),
):
    """
    Zero-PII post-checkout return summary for /checkout?success=true&session_id=cs_...
    Enables iOS Safari Private Browsing & cross-tab buyers (whose localStorage cart is empty)
    to receive the $45 Hawaii Energy Rebate PDF download CTA and fire accurate GA4 purchase value,
    while NEVER exposing customer name, email, phone, or address.
    """
    ip = get_client_ip(request)
    if not await check_rate_limit(ip, "checkout_summary", limit=25, period=300):
        raise HTTPException(status_code=429, detail="Too many requests.")

    clean_sid = (session_id or "").strip()
    if not _STRIPE_CHECKOUT_SESSION_RE.match(clean_sid):
        raise HTTPException(status_code=400, detail="Invalid checkout session identifier.")

    stripe_key = os.getenv("STRIPE_SECRET_KEY", "").strip()
    if not stripe_key:
        raise HTTPException(status_code=503, detail="Checkout verification unavailable.")

    stripe.api_key = stripe_key
    try:
        sess = await asyncio.to_thread(
            stripe.checkout.Session.retrieve,
            clean_sid,
            expand=["line_items.data.price.product"],
        )
    except stripe.error.InvalidRequestError:
        raise HTTPException(status_code=404, detail="Checkout session not found.")
    except Exception:
        raise HTTPException(status_code=503, detail="Temporary checkout verification delay. Retrying...")

    if getattr(sess, "payment_status", None) != "paid":
        raise HTTPException(status_code=409, detail="Checkout session not paid.")

    from services.stripe_telemetry import _as_plain_dict
    meta = _as_plain_dict(getattr(sess, "metadata", None))
    if str(meta.get("source") or "").strip().lower() in ("crm", "preorder_deposit", "preorder_balance") or meta.get("invoice_id") or meta.get("preorder_id"):
        raise HTTPException(status_code=404, detail="Storefront checkout session not found.")
    fulfillment_mode = "delivery" if meta.get("fulfillment_mode") == "delivery" else "pickup"

    li_container = getattr(sess, "line_items", None)
    raw_line_items = getattr(li_container, "data", None) or []
    if bool(getattr(li_container, "has_more", False)):
        try:
            full_li = await asyncio.to_thread(
                stripe.checkout.Session.list_line_items,
                clean_sid,
                limit=100,
                expand=["data.price.product"],
            )
            raw_line_items = getattr(full_li, "data", None) or raw_line_items
        except Exception:
            pass
    ga_items = []
    rebate_probe_items = []
    tax_cents = 0
    shipping_cents = 0

    for idx, li_obj in enumerate(raw_line_items):
        li = _as_plain_dict(li_obj)
        desc = str(li.get("description") or "").strip()
        lower_desc = desc.lower()
        amt_total = int(li.get("amount_total") or 0)
        qty = max(1, int(li.get("quantity") or 1))

        if "general excise tax" in lower_desc or "hawaii state tax" in lower_desc:
            tax_cents += amt_total
            continue
        if (
            "island-wide delivery" in lower_desc
            or "oahu delivery" in lower_desc
            or "flat-rate delivery" in lower_desc
            or "flat-rate residential delivery" in lower_desc
            or "standard-zone delivery" in lower_desc
        ):
            shipping_cents += amt_total
            fulfillment_mode = "delivery"
            continue

        resolved_pid_int = _resolve_stripe_line_item_product_id(li)
        resolved_id = str(resolved_pid_int) if resolved_pid_int else ""

        unit_dollars = round((amt_total / qty) / 100.0, 2)
        from services.stripe_telemetry import resolve_ga4_item_dimensions
        brand, category, variant = resolve_ga4_item_dimensions(resolved_id, desc)
        ga_item_entry = {
            "item_id": resolved_id or desc[:40],
            "item_name": desc or "Window AC Unit",
            "item_brand": brand,
            "item_category": category,
            "price": unit_dollars,
            "quantity": qty,
            "index": idx,
        }
        if variant:
            ga_item_entry["item_variant"] = variant
        ga_items.append(ga_item_entry)
        rebate_probe_items.append({
            "product_id": int(resolved_id) if resolved_id.isdigit() else None,
            "description": desc,
            "quantity": qty,
            "amount_total": amt_total,
        })

    total_dollars = round(int(getattr(sess, "amount_total", 0) or 0) / 100.0, 2)
    shipping_dollars = round(shipping_cents / 100.0, 2) if shipping_cents > 0 else (50.0 if fulfillment_mode == "delivery" else 0.0)
    tax_dollars = round(tax_cents / 100.0, 2) if tax_cents > 0 else round(total_dollars * 0.04712 / 1.04712, 2)
    net_value_dollars = round(max(0.0, total_dollars - tax_dollars - shipping_dollars), 2)
    qualifies_rebate = email_service.order_qualifies_for_rebate(rebate_probe_items)

    sess_pi = getattr(sess, "payment_intent", None)
    pi_str = sess_pi.get("id") if isinstance(sess_pi, dict) else (str(sess_pi) if sess_pi else "")
    resolved_order_id = f"ORD-{pi_str[-6:].upper()}" if len(pi_str) >= 6 else ""
    if pi_str:
        try:
            async with AsyncSessionLocal() as db_sess:
                ord_row = (
                    await db_sess.execute(select(models.Order.id).where(models.Order.stripe_pid == pi_str))
                ).scalar_one_or_none()
                if ord_row:
                    resolved_order_id = str(ord_row)
                elif resolved_order_id:
                    colliding_pid = (
                        await db_sess.execute(
                            select(models.Order.stripe_pid).where(models.Order.id == resolved_order_id)
                        )
                    ).scalar_one_or_none()
                    if colliding_pid and colliding_pid != pi_str and len(pi_str) >= 10:
                        resolved_order_id = f"ORD-{pi_str[-10:].upper()}"
        except Exception:
            pass

    if response is not None:
        response.delete_cookie("ahac_checkout_hold", path="/")

    return {
        "session_id": clean_sid,
        "order_id": resolved_order_id,
        "payment_status": "paid",
        "currency": "USD",
        "value": total_dollars,
        "net_value": net_value_dollars,
        "tax": tax_dollars,
        "shipping": shipping_dollars,
        "fulfillment_mode": fulfillment_mode,
        "qualifies_for_rebate": bool(qualifies_rebate),
        "items": ga_items,
    }


_POST_ORDER_INSTALL_CACHE: dict[str, dict] = {}
_ALLOWED_POST_ORDER_SCOPES = {
    "Replacing Old AC",
    "Condo / AOAO",
    "Upstairs / 2nd+ Floor",
}
_ALLOWED_POST_ORDER_OPENINGS = {
    "jalousie": "Hawaiian Jalousie Louvers",
    "slider": "Slider / Double-Hung Window",
    "wall_sleeve": '26" Condo Wall Sleeve',
}


class PostPurchaseInstallRequest(BaseModel):
    session_id: str
    opening_type: str = "slider"
    scope_flags: list[str] = []
    ab_tag: str = ""


@app.post("/api/v1/orders/post-purchase-install")
async def create_post_purchase_install_lead(
    payload: PostPurchaseInstallRequest,
    request: Request,
):
    """
    Zero-typing post-purchase $0 installation estimate callback endpoint.
    Reads verified customer name/phone/email/city server-side from the PAID Stripe Checkout Session
    (or persisted models.Order), creates an idempotent models.Lead, dispatches CRM sync + staff email
    (tagging [TEST SESSION] on cs_test_ sessions so CEO is never emailed on test runs), and returns ZERO PII.
    """
    import json as _json
    from routers.leads import _DAST_INJECTION_RE

    ip = get_client_ip(request)
    if not await check_rate_limit(ip, "post_order_install", limit=10, period=600):
        raise HTTPException(status_code=429, detail="Too many requests. Please call (808) 488-1111.")

    clean_sid = (payload.session_id or "").strip()
    if not _STRIPE_CHECKOUT_SESSION_RE.match(clean_sid):
        raise HTTPException(status_code=400, detail="Invalid checkout session identifier.")

    raw_opening = (payload.opening_type or "slider").strip().lower()
    raw_ab = (payload.ab_tag or "").strip()[:120]
    if any(v and _DAST_INJECTION_RE.search(v) for v in (clean_sid, raw_opening, raw_ab)):
        raise HTTPException(status_code=400, detail="Invalid request parameters.")

    clean_scopes: list[str] = []
    for s in (payload.scope_flags or [])[:6]:
        if isinstance(s, str) and s.strip() in _ALLOWED_POST_ORDER_SCOPES:
            if s.strip() not in clean_scopes:
                clean_scopes.append(s.strip())

    # 1. Idempotency check (Redis cross-worker + local process fallback)
    redis_key = f"post_order_install_lead:{clean_sid}"
    from cache import redis_client
    if redis_client:
        try:
            cached_raw = await redis_client.get(redis_key)
            if cached_raw:
                cached = _json.loads(cached_raw)
                return {
                    "status": "ok",
                    "lead_id": cached.get("lead_id"),
                    "order_id": cached.get("order_id", ""),
                    "service_type": cached.get("service_type", "Window AC Installation"),
                    "already_requested": True,
                }
        except Exception:
            pass
    if clean_sid in _POST_ORDER_INSTALL_CACHE:
        cached = _POST_ORDER_INSTALL_CACHE[clean_sid]
        return {
            "status": "ok",
            "lead_id": cached.get("lead_id"),
            "order_id": cached.get("order_id", ""),
            "service_type": cached.get("service_type", "Window AC Installation"),
            "already_requested": True,
        }

    # 2. Verify paid storefront Stripe Checkout Session server-side
    stripe_key = os.getenv("STRIPE_SECRET_KEY", "").strip()
    if not stripe_key:
        raise HTTPException(status_code=503, detail="Order verification unavailable.")

    stripe.api_key = stripe_key
    try:
        sess = await asyncio.to_thread(
            stripe.checkout.Session.retrieve,
            clean_sid,
            expand=["line_items.data.price.product"],
        )
    except stripe.error.InvalidRequestError:
        raise HTTPException(status_code=404, detail="Checkout session not found.")
    except Exception:
        raise HTTPException(status_code=503, detail="Temporary checkout verification delay. Please retry or call (808) 488-1111.")

    if getattr(sess, "payment_status", None) != "paid":
        raise HTTPException(status_code=409, detail="Checkout session is not paid.")

    from services.stripe_telemetry import _as_plain_dict
    meta = _as_plain_dict(getattr(sess, "metadata", None))
    if str(meta.get("source") or "").strip().lower() in ("crm", "preorder_deposit", "preorder_balance") or meta.get("invoice_id") or meta.get("preorder_id"):
        raise HTTPException(status_code=400, detail="Not a storefront Window AC order session.")

    cust = _as_plain_dict(getattr(sess, "customer_details", None))
    ship = _as_plain_dict(getattr(sess, "shipping_details", None))
    cust_addr = _as_plain_dict(cust.get("address"))
    ship_addr = _as_plain_dict(ship.get("address"))

    sess_pi = getattr(sess, "payment_intent", None)
    pi_str = sess_pi.get("id") if isinstance(sess_pi, dict) else (str(sess_pi) if sess_pi else "")
    resolved_order_id = f"ORD-{pi_str[-6:].upper()}" if len(pi_str) >= 6 else clean_sid[-12:].upper()
    db_order = None
    if pi_str:
        try:
            async with AsyncSessionLocal() as db_sess:
                db_order = (
                    await db_sess.execute(select(models.Order).where(models.Order.stripe_pid == pi_str))
                ).scalar_one_or_none()
                if db_order and db_order.id:
                    resolved_order_id = str(db_order.id)
        except Exception:
            pass

    verified_name = str(cust.get("name") or ship.get("name") or (db_order.customer_name if db_order else "") or "Valued Customer").strip()
    verified_phone = str(cust.get("phone") or (db_order.customer_phone if db_order else "") or "").strip()
    verified_email = str(cust.get("email") or (db_order.customer_email if db_order else "") or "").strip()
    verified_city = str(ship_addr.get("city") or cust_addr.get("city") or "Oahu").strip() or "Oahu"
    verified_zip = str(ship_addr.get("postal_code") or cust_addr.get("postal_code") or "").strip()
    verified_street = str(ship_addr.get("line1") or cust_addr.get("line1") or f"{verified_city}, HI").strip()

    phone_digits = re.sub(r"\D", "", verified_phone)
    if len(phone_digits) < 7:
        raise HTTPException(
            status_code=422,
            detail="No callback phone number was found on this order. Please enter your best Oahu phone number below.",
        )

    # Extract concise purchased units summary
    li_container = getattr(sess, "line_items", None)
    raw_line_items = getattr(li_container, "data", None) or []
    item_labels: list[str] = []
    has_wall_sleeve = raw_opening == "wall_sleeve"
    for li_obj in raw_line_items:
        li = _as_plain_dict(li_obj)
        desc = str(li.get("description") or "").strip()
        low = desc.lower()
        if not desc or "general excise tax" in low or "hawaii state tax" in low or "delivery" in low:
            continue
        qty = max(1, int(li.get("quantity") or 1))
        if any(tok in low for tok in ("ajcq", "rab26a", "wall sleeve", "built-in")):
            has_wall_sleeve = True
        item_labels.append(f"{qty}x {desc[:60]}")
    items_summary = ", ".join(item_labels[:4]) or "Paid Online Order Unit"

    opening_label = _ALLOWED_POST_ORDER_OPENINGS.get(raw_opening, "Slider / Double-Hung Window")
    scope_str = ", ".join(clean_scopes) if clean_scopes else "None specified"
    service_type = '26" Thru-The-Wall AC Replacement' if has_wall_sleeve else "Window AC Installation"
    name_parts = verified_name.split(None, 1)
    first_name = (name_parts[0] if name_parts else "Valued")[:120]
    last_name = (name_parts[1] if len(name_parts) > 1 else "Customer")[:120]

    # Prefix [TEST SESSION] on Stripe cs_test_ sessions so email_service.is_explicit_test_submission
    # routes exclusively to DEV_TEST_EMAIL and NEVER emails brian@affordablehome-ac.com.
    test_prefix = "[TEST SESSION] " if clean_sid.startswith("cs_test_") else ""
    ab_suffix = f" | [AB:{raw_ab}]" if raw_ab and re.fullmatch(r"[a-z0-9_:,AB]{3,120}", raw_ab) else ""
    note_text = (
        f"{test_prefix}[Post-Order 1-Tap Install Request] Order: {resolved_order_id} | "
        f"Opening: {opening_label} | Scope: {scope_str} | Units: {items_summary}{ab_suffix}"
    )[:4000]

    new_lead = models.Lead(
        first_name=first_name,
        last_name=last_name,
        email=verified_email[:254],
        phone=verified_phone[:40],
        address=verified_street[:300],
        city=verified_city[:120],
        zip=verified_zip[:20],
        service_type=service_type,
        urgency="ASAP",
        notes=note_text,
        status=models.LeadStatus.NEW,
        created_at=models.utcnow_naive(),
    )

    async with AsyncSessionLocal() as db_sess:
        db_sess.add(new_lead)
        await db_sess.commit()
        await db_sess.refresh(new_lead)

    cache_payload = {
        "lead_id": new_lead.id,
        "order_id": resolved_order_id,
        "service_type": service_type,
    }
    _POST_ORDER_INSTALL_CACHE[clean_sid] = cache_payload
    if redis_client:
        try:
            await redis_client.set(redis_key, _json.dumps(cache_payload), ex=604800)
        except Exception:
            pass

    if ab_suffix:
        try:
            from routers.dev_os import record_ab_verified_lead
            await record_ab_verified_lead(new_lead.notes)
        except Exception:
            pass

    from services import crm_bridge
    _spawn_detached_webhook_task(
        crm_bridge.sync_lead_to_crm(
            lead_id=new_lead.id,
            first_name=new_lead.first_name,
            last_name=new_lead.last_name,
            email=new_lead.email,
            phone=new_lead.phone,
            address=new_lead.address,
            city=new_lead.city,
            zip_code=new_lead.zip,
            service_type=new_lead.service_type,
            urgency=new_lead.urgency,
            notes=new_lead.notes,
        )
    )
    _spawn_detached_webhook_task(email_service.send_inquiry_notification(lead=new_lead))

    # Return ZERO PII (no name, phone, email, or address echoed back)
    return {
        "status": "ok",
        "lead_id": new_lead.id,
        "order_id": resolved_order_id,
        "service_type": service_type,
        "already_requested": False,
    }

@app.post("/api/v1/admin/login")
async def admin_login(payload: dict, request: Request, db: AsyncSession = Depends(get_db)):
    ip = get_client_ip(request)
    if not await check_rate_limit(ip, "admin_login", limit=8, period=300):
        raise HTTPException(status_code=429, detail="Too many attempts. Please try again later.")

    pin = str(payload.get("pin") or "").strip()
    if not pin or len(pin) > 128:
        raise HTTPException(status_code=400, detail="Missing Access Code")

    expected_pin = os.getenv("ADMIN_PIN", "").strip()
    expected_password = os.getenv("ADMIN_MASTER_PASSWORD", "").strip()
    expected_dev_os = os.getenv("DEV_OS_MASTER_PASSWORD", "").strip()

    is_valid = (
        (bool(expected_pin) and hmac.compare_digest(pin, expected_pin))
        or (bool(expected_password) and hmac.compare_digest(pin, expected_password))
        or (bool(expected_dev_os) and hmac.compare_digest(pin, expected_dev_os))
    )
    if not is_valid:
        await asyncio.sleep(0.35)
        try:
            from routers.dev_os import log_dev_os_audit
            await log_dev_os_audit(db, action="ADMIN_LOGIN_FAILED", details={"ip": ip}, ip=ip)
        except Exception:
            pass
        raise HTTPException(status_code=401, detail="Invalid Access Code")

    from dependencies import create_signed_token
    signed_token = create_signed_token("admin")
    response = JSONResponse(content={"token": f"Bearer {signed_token}"})
    is_prod_or_staging = is_deployed_env()
    
    response.set_cookie(
        key="admin_session",
        value=f"Bearer {signed_token}",
        httponly=True,
        samesite="strict",
        secure=is_prod_or_staging,
        path="/",
        max_age=86400
    )

    try:
        from routers.dev_os import log_dev_os_audit
        login_method = "PIN" if (bool(expected_pin) and hmac.compare_digest(pin, expected_pin)) else "MASTER_PASSWORD"
        await log_dev_os_audit(db, action="ADMIN_LOGIN_SUCCESS", details={"method": login_method, "ip": ip}, ip=ip)
    except Exception:
        pass

    return response

@app.post("/api/v1/admin/logout")
async def admin_logout():
    response = JSONResponse(content={"status": "success"})
    response.delete_cookie("admin_session")
    return response

@app.get("/api/v1/health")
async def health_check():
    return {"status": "ok"}
