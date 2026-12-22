import asyncio
import hashlib
import html
import json
import logging
import os
import re
import secrets
import time
from datetime import timedelta
from typing import Literal, Optional

import stripe
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

import models
import cache as cache_module
from cache import check_rate_limit
from database import AsyncSessionLocal
from dependencies import get_client_ip, get_db, verify_dev_os_session
from services import email as email_service

logger = logging.getLogger("api.preorders")
router = APIRouter()

ACTIVE_QUEUE_STATUSES = ("REQUESTED", "AWAITING_DEPOSIT", "DEPOSIT_PAID", "READY_FOR_PICKUP")
HI_GET_RATE = 0.04712
OAHU_DELIVERY_CENTS = 5000
_ACTIVE_PREORDER_BG_TASKS: set[asyncio.Task] = set()


def _spawn_detached_preorder_task(coro, label: str) -> None:
    async def _runner():
        try:
            await coro
        except Exception as exc:
            logger.error(f"[Preorder Detached Task Warning — {label}]: {exc}")

    task = asyncio.create_task(_runner())
    _ACTIVE_PREORDER_BG_TASKS.add(task)
    task.add_done_callback(_ACTIVE_PREORDER_BG_TASKS.discard)


def is_preorder_ceo_live() -> bool:
    """Staged to developer-only (False) until explicitly flipped live for CEO Brian."""
    return os.getenv("PREORDER_CEO_ALERTS_LIVE", "false").strip().lower() == "true"


class PreorderCreateRequest(BaseModel):
    product_id: int = Field(..., ge=1, le=2_147_483_647)
    quantity: int = Field(default=1, ge=1, le=10)
    customer_name: str = Field(..., min_length=2, max_length=160)
    customer_email: str = Field(..., min_length=5, max_length=254)
    customer_phone: str = Field(..., min_length=7, max_length=40)
    city: Optional[str] = Field(default="", max_length=80)
    fulfillment_mode: Literal["pickup", "delivery"] = "pickup"
    preferred_tier: Literal["deposit_priority", "free_waitlist"] = "deposit_priority"
    notes: Optional[str] = Field(default="", max_length=1200)
    website_url: Optional[str] = Field(default="", max_length=200)  # Honeypot
    ahac_fax_ext_confirm: Optional[str] = Field(default="", max_length=200)  # Autofill-immune honeypot


class PreorderConfirmDepositRequest(BaseModel):
    deposit_option: Literal["50", "100", "25pct", "full", "custom"] = "100"
    custom_deposit_dollars: Optional[float] = Field(default=None, ge=10.0, le=15000.0)
    eta_note: Optional[str] = Field(default="", max_length=240)
    delivery_mode: Literal["preview_dev", "send_customer", "link_only"] = "preview_dev"


class PreorderAllocateStockRequest(BaseModel):
    deduct_from_stock: bool = True
    eta_note: Optional[str] = Field(default="Arrived at Waipahu Warehouse — Ready for Scheduling", max_length=240)
    delivery_mode: Literal["preview_dev", "send_customer", "link_only"] = "preview_dev"


class PreorderStatusPatchRequest(BaseModel):
    status: Optional[Literal["REQUESTED", "AWAITING_DEPOSIT", "DEPOSIT_PAID", "READY_FOR_PICKUP", "COMPLETED", "CANCELLED"]] = None
    eta_note: Optional[str] = Field(default=None, max_length=240)
    notes: Optional[str] = Field(default=None, max_length=2000)


def _compute_preorder_totals(unit_price_dollars: int, quantity: int, fulfillment_mode: str) -> tuple[int, int, int, int]:
    subtotal_cents = int(unit_price_dollars) * 100 * int(quantity)
    delivery_cents = OAHU_DELIVERY_CENTS if fulfillment_mode == "delivery" else 0
    tax_cents = int(round((subtotal_cents + delivery_cents) * HI_GET_RATE))
    total_cents = subtotal_cents + delivery_cents + tax_cents
    return subtotal_cents, tax_cents, delivery_cents, total_cents


def _compute_deposit_cents(total_cents: int, option: str, quantity: int, custom_dollars: Optional[float] = None) -> int:
    if option == "50":
        raw = 5000 * max(1, quantity)
    elif option == "100":
        raw = 10000 * max(1, quantity)
    elif option == "25pct":
        raw = int(round(total_cents * 0.25))
    elif option == "full":
        raw = total_cents
    elif option == "custom" and custom_dollars:
        raw = int(round(float(custom_dollars) * 100))
    else:
        raw = 10000 * max(1, quantity)
    return max(50, min(total_cents, raw))


def _serialize_entry(entry: models.PreorderEntry, queue_position: Optional[int] = None) -> dict:
    return {
        "id": entry.id,
        "public_code": entry.public_code,
        "product_id": entry.product_id,
        "product_name": entry.product_name,
        "quantity": entry.quantity,
        "customer_name": entry.customer_name,
        "customer_email": entry.customer_email,
        "customer_phone": entry.customer_phone,
        "city": entry.city or "",
        "fulfillment_mode": entry.fulfillment_mode or "pickup",
        "preferred_tier": entry.preferred_tier or "deposit_priority",
        "queue_tier": entry.queue_tier,
        "queue_position": queue_position,
        "status": entry.status,
        "unit_price_cents": entry.unit_price_cents or 0,
        "subtotal_cents": entry.subtotal_cents or 0,
        "tax_cents": entry.tax_cents or 0,
        "delivery_cents": entry.delivery_cents or 0,
        "total_cents": entry.total_cents or 0,
        "deposit_option": entry.deposit_option,
        "deposit_cents": entry.deposit_cents or 0,
        "deposit_paid_cents": entry.deposit_paid_cents or 0,
        "balance_due_cents": entry.balance_due_cents or 0,
        "stock_allocated": bool(entry.stock_allocated),
        "eta_note": entry.eta_note or "",
        "notes": entry.notes or "",
        "stripe_deposit_url": entry.stripe_deposit_url,
        "stripe_balance_url": entry.stripe_balance_url,
        "approved_at": entry.approved_at.isoformat() + "Z" if entry.approved_at else None,
        "deposit_paid_at": entry.deposit_paid_at.isoformat() + "Z" if entry.deposit_paid_at else None,
        "created_at": entry.created_at.isoformat() + "Z" if entry.created_at else None,
    }


async def _ordered_active_for_product(db: AsyncSession, product_id: int) -> list[models.PreorderEntry]:
    res = await db.execute(
        select(models.PreorderEntry)
        .where(
            models.PreorderEntry.product_id == product_id,
            models.PreorderEntry.status.in_(ACTIVE_QUEUE_STATUSES),
        )
        .order_by(
            models.PreorderEntry.queue_tier.asc(),
            models.PreorderEntry.deposit_paid_at.asc().nulls_last(),
            models.PreorderEntry.created_at.asc(),
            models.PreorderEntry.id.asc(),
        )
    )
    return list(res.scalars().all())


def _dispatch_staged_preorder_email(to_email: str, subject: str, html_body: str, bcc_dev: bool = False) -> None:
    """Sends MIME-compliant email via existing SMTP helper (respecting staging/dev-only guardrails)."""
    bcc_list = [email_service.DEV_TEST_EMAIL] if bcc_dev else None
    email_service.send_email_with_attachments(
        to_email=to_email,
        subject=subject,
        html_content=html_body,
        bcc_emails=bcc_list,
    )


@router.get("/summary/{product_id}")
async def get_product_preorder_summary(product_id: int, db: AsyncSession = Depends(get_db)):
    if product_id < 1 or product_id > 2_147_483_647:
        raise HTTPException(status_code=404, detail="Invalid product")
    active = await _ordered_active_for_product(db, product_id)
    tier1 = sum(int(e.quantity or 1) for e in active if e.queue_tier == 1)
    tier2 = sum(int(e.quantity or 1) for e in active if e.queue_tier != 1)
    next_eta = next((e.eta_note for e in active if e.eta_note), "")
    return {
        "product_id": product_id,
        "tier1_reserved_units": tier1,
        "tier2_waitlist_units": tier2,
        "total_queued_requests": len(active),
        "next_eta_note": next_eta or "",
    }


@router.post("")
async def create_preorder_request(
    payload: PreorderCreateRequest,
    request: Request,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
):
    # 1. Honeypot & DAST/scanner trap
    if (payload.website_url and payload.website_url.strip()) or (
        payload.ahac_fax_ext_confirm and payload.ahac_fax_ext_confirm.strip()
    ):
        return {"status": "success", "public_code": "PO-RECEIVED", "queue_position": 1}

    from routers.leads import _is_dast_or_scanner_probe, _is_automated_spam_lead
    if _is_dast_or_scanner_probe(
        payload.customer_name,
        payload.customer_email,
        payload.customer_phone,
        payload.city,
        payload.notes,
        email=payload.customer_email,
        phone=payload.customer_phone,
    ) or _is_automated_spam_lead(
        payload.city,
        "",
        f"[Pre-Order] {payload.notes or ''}".strip(),
        first_name=payload.customer_name,
        phone=payload.customer_phone,
        email=payload.customer_email,
    ):
        return {"status": "success", "public_code": "PO-RECEIVED", "queue_position": 1}

    ip = get_client_ip(request)
    if not await check_rate_limit(ip, "preorder_create", limit=15, period=3600):
        raise HTTPException(status_code=429, detail="Too many pre-order requests. Please call (808) 488-1111.")

    clean_email = email_service.sanitize_email_addr(payload.customer_email).lower()
    if not clean_email:
        raise HTTPException(status_code=400, detail="Please enter a valid email address.")

    clean_phone_digits = re.sub(r"\D", "", payload.customer_phone or "")
    if len(clean_phone_digits) < 7:
        raise HTTPException(status_code=400, detail="Please enter a valid 7- to 10-digit phone number.")
    if not await check_rate_limit(clean_phone_digits, "preorder_phone", limit=5, period=3600):
        raise HTTPException(status_code=429, detail="We recently received multiple pre-order requests for this phone number. Please call (808) 488-1111.")

    prod_res = await db.execute(select(models.Product).where(models.Product.id == payload.product_id))
    product = prod_res.scalar_one_or_none()
    if not product:
        raise HTTPException(status_code=404, detail="Selected Window AC model not found.")

    # 5-minute rapid double-click deduplication for identical customer + product + tier + qty + fulfillment
    dedup_sig = hashlib.sha256(
        f"{product.id}|{clean_email}|{payload.preferred_tier}|{payload.quantity}|{payload.fulfillment_mode}".encode("utf-8")
    ).hexdigest()[:24]
    preorder_lock_key = f"preorder_submit_lock:{dedup_sig}"
    claimed_preorder_lock = False
    if cache_module.redis_client:
        try:
            claimed_preorder_lock = bool(
                await cache_module.redis_client.set(preorder_lock_key, "1", nx=True, ex=15)
            )
            if not claimed_preorder_lock:
                await asyncio.sleep(0.25)
        except Exception:
            pass

    cutoff = models.utcnow_naive() - timedelta(minutes=5)
    dup_res = await db.execute(
        select(models.PreorderEntry).where(
            models.PreorderEntry.product_id == product.id,
            func.lower(models.PreorderEntry.customer_email) == clean_email,
            models.PreorderEntry.preferred_tier == payload.preferred_tier,
            models.PreorderEntry.quantity == payload.quantity,
            models.PreorderEntry.fulfillment_mode == payload.fulfillment_mode,
            models.PreorderEntry.status.in_(ACTIVE_QUEUE_STATUSES),
            models.PreorderEntry.created_at >= cutoff,
        )
    )
    existing = dup_res.scalars().first()
    if existing:
        active_list = await _ordered_active_for_product(db, product.id)
        pos = next((i + 1 for i, e in enumerate(active_list) if e.id == existing.id), 1)
        return {
            "status": "success",
            "deduplicated": True,
            "public_code": existing.public_code,
            "queue_position": pos,
            "entry": _serialize_entry(existing, pos),
        }

    promo_val = getattr(product, "promo_price", None)
    unit_price = promo_val if (promo_val is not None and 0 < promo_val < product.price) else product.price
    subtotal_c, tax_c, delivery_c, total_c = _compute_preorder_totals(
        unit_price, payload.quantity, payload.fulfillment_mode
    )

    public_code = f"PO-{secrets.token_hex(3).upper()}"
    now = models.utcnow_naive()
    entry = models.PreorderEntry(
        public_code=public_code,
        product_id=product.id,
        product_name=product.name,
        quantity=payload.quantity,
        customer_name=payload.customer_name.strip()[:160],
        customer_email=clean_email,
        customer_phone=payload.customer_phone.strip()[:40],
        city=(payload.city or "").strip()[:80] or "Oahu",
        fulfillment_mode=payload.fulfillment_mode,
        preferred_tier=payload.preferred_tier,
        queue_tier=2,
        status="REQUESTED",
        unit_price_cents=int(unit_price) * 100,
        subtotal_cents=subtotal_c,
        tax_cents=tax_c,
        delivery_cents=delivery_c,
        total_cents=total_c,
        balance_due_cents=total_c,
        notes=(payload.notes or "").strip()[:1200],
        created_at=now,
        updated_at=now,
    )
    try:
        db.add(entry)
        await db.commit()
        await db.refresh(entry)
    except Exception:
        if claimed_preorder_lock and cache_module.redis_client:
            try:
                await cache_module.redis_client.delete(preorder_lock_key)
            except Exception:
                pass
        raise

    try:
        from routers.dev_os import record_ab_verified_lead
        await record_ab_verified_lead(entry.notes)
    except Exception:
        pass

    active_list = await _ordered_active_for_product(db, product.id)
    pos = next((i + 1 for i, e in enumerate(active_list) if e.id == entry.id), len(active_list))

    # Stage internal alert strictly to developer inbox until CEO live mode is explicitly enabled (and ALWAYS isolate explicit test submissions)
    is_test_sub = email_service.is_explicit_test_submission(
        email=clean_email,
        name=entry.customer_name,
        notes=entry.notes,
        phone=entry.customer_phone,
    )
    route_to_ceo = is_preorder_ceo_live() and not email_service.IS_STAGING and not is_test_sub
    admin_target = [email_service.CEO_PRIMARY_EMAIL] if route_to_ceo else [email_service.DEV_TEST_EMAIL]
    bcc_dev = route_to_ceo
    tier_label = (
        "Priority Deposit Hold Requested ($0 Charged Today)"
        if entry.preferred_tier == "deposit_priority"
        else "Free Restock Arrival Alert ($0)"
    )
    safe_name = email_service.safe_html(entry.customer_name)
    safe_prod = email_service.safe_html(entry.product_name)
    safe_notes = email_service.safe_html(entry.notes or "None")
    admin_html = f"""<!DOCTYPE html><html><body style="font-family:Arial,sans-serif;color:#0f172a;line-height:1.6;">
    <h2 style="color:#0284c7;margin-bottom:4px;">Incoming Shipment Queue Request ({html.escape(entry.public_code)})</h2>
    <p style="margin-top:0;color:#475569;font-size:13px;">Staged Review Queue • Zero Customer Charges Processed</p>
    <table style="border-collapse:collapse;width:100%;max-width:580px;font-size:14px;">
      <tr><td style="padding:6px 8px;border:1px solid #cbd5e1;"><strong>Model</strong></td><td style="padding:6px 8px;border:1px solid #cbd5e1;">{safe_prod} (Qty: {entry.quantity})</td></tr>
      <tr><td style="padding:6px 8px;border:1px solid #cbd5e1;"><strong>Requested Option</strong></td><td style="padding:6px 8px;border:1px solid #cbd5e1;">{tier_label}</td></tr>
      <tr><td style="padding:6px 8px;border:1px solid #cbd5e1;"><strong>Current Queue Spot</strong></td><td style="padding:6px 8px;border:1px solid #cbd5e1;">#{pos} for this model</td></tr>
      <tr><td style="padding:6px 8px;border:1px solid #cbd5e1;"><strong>Customer</strong></td><td style="padding:6px 8px;border:1px solid #cbd5e1;">{safe_name} • {email_service.safe_html(entry.customer_phone)} • {email_service.safe_html(entry.customer_email)}</td></tr>
      <tr><td style="padding:6px 8px;border:1px solid #cbd5e1;"><strong>Fulfillment</strong></td><td style="padding:6px 8px;border:1px solid #cbd5e1;">{entry.fulfillment_mode.upper()} ({email_service.safe_html(entry.city or 'Oahu')}) • Est. Total: ${total_c / 100:,.2f}</td></tr>
      <tr><td style="padding:6px 8px;border:1px solid #cbd5e1;"><strong>Notes</strong></td><td style="padding:6px 8px;border:1px solid #cbd5e1;">{safe_notes}</td></tr>
    </table>
    <p style="font-size:13px;color:#334155;margin-top:14px;">Open <strong>Dev OS &rarr; Pre-Orders [P]</strong> to confirm incoming container ETA and generate a $50, $100, 25%, or Full Stripe deposit link.</p>
    </body></html>"""

    _spawn_detached_preorder_task(
        asyncio.to_thread(
            _dispatch_staged_preorder_email,
            admin_target,
            f"[PRE-ORDER QUEUE #{pos}] {entry.product_name} — {entry.customer_name} ({entry.public_code})",
            admin_html,
            bcc_dev,
        ),
        f"preorder_create:{entry.public_code}",
    )

    return {
        "status": "success",
        "public_code": entry.public_code,
        "queue_position": pos,
        "entry": _serialize_entry(entry, pos),
    }


@router.get("/admin/queue", dependencies=[Depends(verify_dev_os_session)])
async def list_admin_preorder_queue(db: AsyncSession = Depends(get_db)):
    now = models.utcnow_naive()
    await db.execute(
        update(models.StockReservation)
        .where(models.StockReservation.status == "ACTIVE", models.StockReservation.expires_at <= now)
        .values(status="EXPIRED")
    )
    await db.commit()

    prod_res = await db.execute(select(models.Product).order_by(models.Product.id))
    products = list(prod_res.scalars().all())

    hold_res = await db.execute(
        select(
            models.StockReservation.product_id,
            func.coalesce(func.sum(models.StockReservation.quantity), 0),
        )
        .where(models.StockReservation.status == "ACTIVE", models.StockReservation.expires_at > now)
        .group_by(models.StockReservation.product_id)
    )
    holds_map = {int(pid): int(qty or 0) for pid, qty in hold_res.all()}

    q_res = await db.execute(
        select(models.PreorderEntry).order_by(
            models.PreorderEntry.product_id.asc(),
            models.PreorderEntry.queue_tier.asc(),
            models.PreorderEntry.deposit_paid_at.asc().nulls_last(),
            models.PreorderEntry.created_at.asc(),
            models.PreorderEntry.id.asc(),
        )
    )
    all_entries = list(q_res.scalars().all())

    pos_counters: dict[int, int] = {}
    serialized_entries = []
    for e in all_entries:
        pos = None
        if e.status in ACTIVE_QUEUE_STATUSES:
            pos_counters[e.product_id] = pos_counters.get(e.product_id, 0) + 1
            pos = pos_counters[e.product_id]
        serialized_entries.append(_serialize_entry(e, pos))

    sku_summaries = []
    for p in products:
        held = holds_map.get(p.id, 0)
        active_for_p = [e for e in all_entries if e.product_id == p.id and e.status in ACTIVE_QUEUE_STATUSES]
        t1_units = sum(int(e.quantity or 1) for e in active_for_p if e.queue_tier == 1)
        t2_units = sum(int(e.quantity or 1) for e in active_for_p if e.queue_tier != 1)
        if p.stock <= 2 or held > 0 or active_for_p:
            sku_summaries.append({
                "product_id": p.id,
                "name": p.name,
                "physical_stock": int(p.stock or 0),
                "active_checkout_holds": held,
                "sellable_stock": max(0, int(p.stock or 0) - held),
                "tier1_deposit_units": t1_units,
                "tier2_waitlist_units": t2_units,
                "active_requests": len(active_for_p),
            })

    return {
        "ceo_alerts_live": is_preorder_ceo_live(),
        "staged_inbox": email_service.DEV_TEST_EMAIL,
        "sku_summaries": sku_summaries,
        "entries": serialized_entries,
    }


@router.post("/admin/{preorder_id}/confirm-deposit", dependencies=[Depends(verify_dev_os_session)])
async def confirm_and_send_preorder_deposit_link(
    preorder_id: int,
    payload: PreorderConfirmDepositRequest,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(select(models.PreorderEntry).where(models.PreorderEntry.id == preorder_id).with_for_update())
    entry = res.scalar_one_or_none()
    if not entry:
        raise HTTPException(status_code=404, detail="Pre-order entry not found")
    if entry.status in ("DEPOSIT_PAID", "COMPLETED"):
        raise HTTPException(status_code=400, detail="Pre-order deposit has already been settled.")

    deposit_cents = _compute_deposit_cents(
        entry.total_cents,
        payload.deposit_option,
        entry.quantity,
        payload.custom_deposit_dollars,
    )
    website_url = os.getenv("WEBSITE_URL", "https://www.affordablehome-ac.com").rstrip("/")
    expires_unix = int(time.time()) + (23 * 3600)

    is_full = deposit_cents >= entry.total_cents
    line_title = (
        f"Priority Pre-Order (Paid in Full) — {entry.product_name}"
        if is_full
        else f"Priority Incoming-Shipment Deposit — {entry.product_name}"
    )
    eta_clean = (payload.eta_note or entry.eta_note or "Confirmed on next Waipahu incoming shipment").strip()[:240]

    stripe.api_key = os.getenv("STRIPE_SECRET_KEY", "")
    if not stripe.api_key:
        raise HTTPException(status_code=500, detail="STRIPE_SECRET_KEY is not configured.")

    old_dep_cs = (entry.stripe_deposit_session_id or "").strip()
    if old_dep_cs.startswith("cs_"):
        try:
            await asyncio.to_thread(stripe.checkout.Session.expire, old_dep_cs)
        except Exception:
            pass

    session_obj = await asyncio.to_thread(
        stripe.checkout.Session.create,
        payment_method_types=["card"],
        mode="payment",
        customer_creation="always",
        expires_at=expires_unix,
        customer_email=entry.customer_email,
        line_items=[{
            "price_data": {
                "currency": "usd",
                "unit_amount": deposit_cents,
                "product_data": {
                    "name": line_title[:120],
                    "description": f"Ref {entry.public_code} • Qty {entry.quantity} • Applied 100% toward ${entry.total_cents / 100:,.2f} total ({eta_clean})"[:240],
                },
            },
            "quantity": 1,
        }],
        metadata={
            "source": "preorder_deposit",
            "preorder_id": str(entry.id),
            "public_code": entry.public_code,
            "product_id": str(entry.product_id),
            "fulfillment_mode": entry.fulfillment_mode or "pickup",
        },
        payment_intent_data={
            "receipt_email": entry.customer_email,
            "description": f"Affordable Home A/C Priority Pre-Order Deposit ({entry.public_code}) — {entry.product_name}"[:240],
            "metadata": {
                "source": "preorder_deposit",
                "preorder_id": str(entry.id),
                "public_code": entry.public_code,
            },
        },
        success_url=f"{website_url}/shop?preorder_confirmed={entry.public_code}",
        cancel_url=f"{website_url}/shop?preorder_cancelled={entry.public_code}",
    )

    entry.deposit_option = payload.deposit_option
    entry.deposit_cents = deposit_cents
    entry.balance_due_cents = max(0, entry.total_cents - (entry.deposit_paid_cents or 0))
    entry.eta_note = eta_clean
    entry.status = "AWAITING_DEPOSIT"
    entry.stripe_deposit_session_id = session_obj.id
    entry.stripe_deposit_url = session_obj.url
    entry.approved_at = models.utcnow_naive()
    entry.updated_at = models.utcnow_naive()
    await db.commit()
    await db.refresh(entry)

    if payload.delivery_mode != "link_only":
        is_preview = payload.delivery_mode == "preview_dev"
        target_to = email_service.DEV_TEST_EMAIL if is_preview else entry.customer_email
        preview_banner = (
            f"<div style='background:#fef3c7;border:1px solid #f59e0b;padding:10px 14px;border-radius:8px;margin-bottom:16px;font-size:12px;color:#92400e;'>"
            f"<strong>DEV OS PREVIEW ONLY:</strong> Routed exclusively to {html.escape(email_service.DEV_TEST_EMAIL)} (customer {html.escape(entry.customer_email)} was NOT emailed yet).</div>"
            if is_preview
            else ""
        )
        rem_after_dep = max(0, entry.total_cents - deposit_cents)
        cust_html = f"""<!DOCTYPE html><html><body style="font-family:Arial,sans-serif;color:#0f172a;line-height:1.6;max-width:600px;margin:0 auto;padding:20px;">
        {preview_banner}
        <h2 style="color:#0284c7;margin-bottom:4px;">Incoming Shipment Confirmed — Lock Your Priority Unit</h2>
        <p style="margin-top:0;color:#475569;font-size:13px;">Waipahu Warehouse Direct • Insured Oahu Cooling Specialists • Est. 2005</p>
        <p>Aloha {email_service.safe_html(entry.customer_name)},</p>
        <p>Our Waipahu warehouse has confirmed incoming stock availability for your requested <strong>{email_service.safe_html(entry.product_name)}</strong> (Qty: {entry.quantity} • Ref <code>{html.escape(entry.public_code)}</code>).</p>
        <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:14px 16px;margin:16px 0;font-size:14px;">
          <div><strong>Estimated Arrival / Status:</strong> {email_service.safe_html(eta_clean)}</div>
          <div><strong>Locked Total (incl. 4.712% HI GET{' + $50 Oahu Delivery' if entry.fulfillment_mode == 'delivery' else ', Waipahu Pickup'}):</strong> ${entry.total_cents / 100:,.2f}</div>
          <div><strong>Priority Deposit Due Now:</strong> <span style="color:#0284c7;font-weight:700;">${deposit_cents / 100:,.2f}</span> (applied 100% toward your total)</div>
          <div><strong>Remaining Balance at Arrival:</strong> ${rem_after_dep / 100:,.2f}</div>
        </div>
        <p style="margin:22px 0;">
          <a href="{html.escape(session_obj.url, quote=True)}" style="display:inline-block;background:#0284c7;color:#ffffff;font-weight:700;text-decoration:none;padding:12px 24px;border-radius:8px;">
            Lock Tier-1 Shipment Priority (${deposit_cents / 100:,.2f})
          </a>
        </p>
        <p style="font-size:12px;color:#64748b;">Questions before placing your deposit? Call Waipahu Dispatch at (808) 488-1111.</p>
        </body></html>"""
        subj_prefix = "[DEV PREVIEW] " if is_preview else ""
        _spawn_detached_preorder_task(
            asyncio.to_thread(
                _dispatch_staged_preorder_email,
                target_to,
                f"{subj_prefix}Affordable Home A/C — Priority Pre-Order Confirmation ({entry.public_code})",
                cust_html,
                not is_preview,
            ),
            f"preorder_deposit_link:{entry.public_code}",
        )

    return {
        "status": "success",
        "delivery_mode": payload.delivery_mode,
        "stripe_deposit_url": session_obj.url,
        "entry": _serialize_entry(entry),
    }


@router.post("/admin/{preorder_id}/allocate-stock", dependencies=[Depends(verify_dev_os_session)])
async def allocate_incoming_stock_to_preorder(
    preorder_id: int,
    payload: PreorderAllocateStockRequest,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(select(models.PreorderEntry).where(models.PreorderEntry.id == preorder_id).with_for_update())
    entry = res.scalar_one_or_none()
    if not entry:
        raise HTTPException(status_code=404, detail="Pre-order entry not found")

    deducted_dict = None
    if payload.deduct_from_stock and not entry.stock_allocated:
        now_utc = models.utcnow_naive()
        await db.execute(
            update(models.StockReservation)
            .where(models.StockReservation.status == "ACTIVE", models.StockReservation.expires_at <= now_utc)
            .values(status="EXPIRED")
        )
        p_res = await db.execute(select(models.Product).where(models.Product.id == entry.product_id).with_for_update())
        p_obj = p_res.scalar_one_or_none()
        hold_sum_res = await db.execute(
            select(func.coalesce(func.sum(models.StockReservation.quantity), 0)).where(
                models.StockReservation.product_id == entry.product_id,
                models.StockReservation.status == "ACTIVE",
                models.StockReservation.expires_at > now_utc,
            )
        )
        active_reserved = int(hold_sum_res.scalar() or 0)
        sellable_now = max(0, int(getattr(p_obj, "stock", 0) or 0) - active_reserved)
        if not p_obj or sellable_now < entry.quantity:
            raise HTTPException(
                status_code=409,
                detail=(
                    f"Insufficient unreserved Waipahu stock ({sellable_now} sellable; {getattr(p_obj, 'stock', 0)} physical, "
                    f"{active_reserved} locked in active checkout) to allocate {entry.quantity} unit(s)."
                ),
            )
        p_obj.stock = max(0, int(p_obj.stock) - entry.quantity)
        entry.stock_allocated = True
        from routers.catalog import serialize_product_seed_dict
        deducted_dict = serialize_product_seed_dict(p_obj)

    rem_cents = max(0, int(entry.total_cents or 0) - int(entry.deposit_paid_cents or 0))
    entry.balance_due_cents = rem_cents
    if payload.eta_note:
        entry.eta_note = payload.eta_note.strip()[:240]

    balance_url = entry.stripe_balance_url
    if rem_cents >= 50:
        stripe.api_key = os.getenv("STRIPE_SECRET_KEY", "")
        if not stripe.api_key:
            raise HTTPException(status_code=500, detail="STRIPE_SECRET_KEY is not configured.")
        old_bal_cs = (entry.stripe_balance_session_id or "").strip()
        if old_bal_cs.startswith("cs_"):
            try:
                await asyncio.to_thread(stripe.checkout.Session.expire, old_bal_cs)
            except Exception:
                pass
        website_url = os.getenv("WEBSITE_URL", "https://www.affordablehome-ac.com").rstrip("/")
        bal_session = await asyncio.to_thread(
            stripe.checkout.Session.create,
            payment_method_types=["card"],
            mode="payment",
            customer_creation="always",
            expires_at=int(time.time()) + (23 * 3600),
            customer_email=entry.customer_email,
            line_items=[{
                "price_data": {
                    "currency": "usd",
                    "unit_amount": rem_cents,
                    "product_data": {
                        "name": f"Remaining Balance — {entry.product_name} ({entry.public_code})"[:120],
                        "description": f"Unit arrived at Waipahu Warehouse • Deposit credited: ${(entry.deposit_paid_cents or 0) / 100:,.2f}"[:240],
                    },
                },
                "quantity": 1,
            }],
            metadata={
                "source": "preorder_balance",
                "preorder_id": str(entry.id),
                "public_code": entry.public_code,
                "product_id": str(entry.product_id),
            },
            payment_intent_data={
                "receipt_email": entry.customer_email,
                "description": f"Affordable Home A/C Pre-Order Balance ({entry.public_code}) — {entry.product_name}"[:240],
                "metadata": {
                    "source": "preorder_balance",
                    "preorder_id": str(entry.id),
                    "public_code": entry.public_code,
                },
            },
            success_url=f"{website_url}/shop?preorder_settled={entry.public_code}",
            cancel_url=f"{website_url}/shop?preorder_balance_pending={entry.public_code}",
        )
        balance_url = bal_session.url
        entry.stripe_balance_session_id = bal_session.id
        entry.stripe_balance_url = balance_url
        entry.status = "READY_FOR_PICKUP"
    else:
        entry.status = "COMPLETED"

    entry.updated_at = models.utcnow_naive()
    await db.commit()
    await db.refresh(entry)

    if deducted_dict:
        from routers.catalog import persist_product_changes
        background_tasks.add_task(asyncio.to_thread, persist_product_changes, deducted_dict)

    if payload.delivery_mode != "link_only":
        is_preview = payload.delivery_mode == "preview_dev"
        target_to = email_service.DEV_TEST_EMAIL if is_preview else entry.customer_email
        cta_block = (
            f"<p style='margin:20px 0;'><a href='{html.escape(balance_url or '', quote=True)}' style='display:inline-block;background:#059669;color:#fff;font-weight:700;text-decoration:none;padding:12px 24px;border-radius:8px;'>Complete Remaining Balance (${rem_cents / 100:,.2f})</a></p>"
            if rem_cents >= 50 and balance_url
            else "<p><strong>Paid in Full:</strong> $0.00 remaining balance due.</p>"
        )
        ready_html = f"""<!DOCTYPE html><html><body style="font-family:Arial,sans-serif;color:#0f172a;line-height:1.6;max-width:600px;margin:0 auto;padding:20px;">
        <h2 style="color:#059669;margin-bottom:4px;">Your Reserved Window A/C Has Arrived in Waipahu!</h2>
        <p>Aloha {email_service.safe_html(entry.customer_name)},</p>
        <p>Your reserved <strong>{email_service.safe_html(entry.product_name)}</strong> (Qty: {entry.quantity} • Ref <code>{html.escape(entry.public_code)}</code>) is now allocated at our Waipahu warehouse (94-150 Leoleo St. #203).</p>
        {cta_block}
        <p style="font-size:13px;color:#334155;">Call (808) 488-1111 to confirm your Waipahu pickup appointment or Oahu delivery window.</p>
        </body></html>"""
        subj_prefix = "[DEV PREVIEW] " if is_preview else ""
        _spawn_detached_preorder_task(
            asyncio.to_thread(
                _dispatch_staged_preorder_email,
                target_to,
                f"{subj_prefix}Affordable Home A/C — Unit Ready at Waipahu ({entry.public_code})",
                ready_html,
                not is_preview,
            ),
            f"preorder_allocate:{entry.public_code}",
        )

    return {
        "status": "success",
        "stripe_balance_url": balance_url,
        "entry": _serialize_entry(entry),
    }


@router.patch("/admin/{preorder_id}", dependencies=[Depends(verify_dev_os_session)])
async def patch_preorder_entry(
    preorder_id: int,
    payload: PreorderStatusPatchRequest,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(select(models.PreorderEntry).where(models.PreorderEntry.id == preorder_id).with_for_update())
    entry = res.scalar_one_or_none()
    if not entry:
        raise HTTPException(status_code=404, detail="Pre-order entry not found")

    restored_product_dict = None
    sessions_to_expire: list[str] = []
    if payload.status is not None:
        if payload.status == "CANCELLED" and entry.status != "CANCELLED":
            if entry.stock_allocated and int(entry.quantity or 0) > 0:
                p_res = await db.execute(
                    select(models.Product).where(models.Product.id == entry.product_id).with_for_update()
                )
                p_obj = p_res.scalar_one_or_none()
                if p_obj:
                    p_obj.stock = max(0, int(p_obj.stock or 0)) + int(entry.quantity)
                    from routers.catalog import serialize_product_seed_dict
                    restored_product_dict = serialize_product_seed_dict(p_obj)
                entry.stock_allocated = False
            for cs_id in (entry.stripe_deposit_session_id, entry.stripe_balance_session_id):
                clean_cs = (cs_id or "").strip()
                if clean_cs.startswith("cs_"):
                    sessions_to_expire.append(clean_cs)
        entry.status = payload.status
    if payload.eta_note is not None:
        entry.eta_note = payload.eta_note.strip()[:240]
    if payload.notes is not None:
        entry.notes = payload.notes.strip()[:2000]
    entry.updated_at = models.utcnow_naive()
    await db.commit()
    await db.refresh(entry)

    if restored_product_dict:
        from routers.catalog import persist_product_changes
        background_tasks.add_task(asyncio.to_thread, persist_product_changes, restored_product_dict)
    if sessions_to_expire and os.getenv("STRIPE_SECRET_KEY", "").strip():
        stripe.api_key = os.getenv("STRIPE_SECRET_KEY", "").strip()
        for cs_id in sessions_to_expire:
            try:
                await asyncio.to_thread(stripe.checkout.Session.expire, cs_id)
            except Exception:
                pass
    return {"status": "success", "entry": _serialize_entry(entry)}


async def handle_preorder_stripe_webhook(event_type: str, obj: dict) -> None:
    """Idempotently settles Pre-Order Deposit (promoting to Tier 1 FIFO) or Pre-Order Balance payments."""
    if event_type not in ("checkout.session.completed", "checkout.session.async_payment_succeeded"):
        return
    if event_type == "checkout.session.completed" and str(obj.get("payment_status") or "").lower() != "paid":
        return
    metadata = obj.get("metadata") or {}
    source = metadata.get("source")
    raw_id = metadata.get("preorder_id")
    if not raw_id or not str(raw_id).isdigit():
        return
    preorder_id = int(raw_id)
    amount_paid = int(obj.get("amount_total") or 0)
    stripe_pid = obj.get("payment_intent")

    async with AsyncSessionLocal() as session:
        res = await session.execute(
            select(models.PreorderEntry).where(models.PreorderEntry.id == preorder_id).with_for_update()
        )
        entry = res.scalar_one_or_none()
        if not entry:
            return

        is_test_sub = email_service.is_explicit_test_submission(
            email=entry.customer_email,
            name=entry.customer_name,
            notes=entry.notes,
            phone=entry.customer_phone,
        )
        route_to_ceo = is_preorder_ceo_live() and not email_service.IS_STAGING and not is_test_sub
        alert_target = email_service.CEO_PRIMARY_EMAIL if route_to_ceo else email_service.DEV_TEST_EMAIL
        alert_bcc_dev = route_to_ceo

        if source == "preorder_deposit":
            if entry.status == "DEPOSIT_PAID" and entry.stripe_deposit_pi == stripe_pid:
                return
            entry.deposit_paid_cents = max(int(entry.deposit_paid_cents or 0), amount_paid)
            entry.balance_due_cents = max(0, int(entry.total_cents or 0) - entry.deposit_paid_cents)
            entry.queue_tier = 1
            entry.status = "COMPLETED" if entry.balance_due_cents == 0 and entry.stock_allocated else "DEPOSIT_PAID"
            entry.stripe_deposit_pi = stripe_pid
            entry.deposit_paid_at = entry.deposit_paid_at or models.utcnow_naive()
            entry.updated_at = models.utcnow_naive()
            await session.commit()

            active_list = await _ordered_active_for_product(session, entry.product_id)
            pos = next((i + 1 for i, e in enumerate(active_list) if e.id == entry.id), 1)
            alert_html = f"""<!DOCTYPE html><html><body style="font-family:Arial,sans-serif;color:#0f172a;">
            <h2 style="color:#059669;">Tier-1 Pre-Order Deposit Paid (${amount_paid / 100:,.2f})</h2>
            <p><strong>{email_service.safe_html(entry.customer_name)}</strong> locked <strong>Tier-1 Spot #{pos}</strong> for <strong>{email_service.safe_html(entry.product_name)}</strong> (Qty {entry.quantity} • Ref <code>{html.escape(entry.public_code)}</code>).</p>
            <p>Remaining Balance at Arrival: <strong>${entry.balance_due_cents / 100:,.2f}</strong></p>
            </body></html>"""
            try:
                await asyncio.to_thread(
                    _dispatch_staged_preorder_email,
                    alert_target,
                    f"[TIER-1 LOCKED #{pos}] ${amount_paid / 100:,.2f} Pre-Order Deposit Paid — {entry.public_code}",
                    alert_html,
                    alert_bcc_dev,
                )
            except Exception as smtp_err:
                logger.error(f"[PreOrder Webhook] Deposit alert SMTP dispatch error: {type(smtp_err).__name__}")

        elif source == "preorder_balance":
            if entry.status == "COMPLETED" and entry.stripe_balance_pi == stripe_pid:
                return
            entry.balance_due_cents = 0
            entry.status = "COMPLETED"
            entry.stripe_balance_pi = stripe_pid
            entry.updated_at = models.utcnow_naive()
            await session.commit()
            alert_html = f"""<!DOCTYPE html><html><body style="font-family:Arial,sans-serif;color:#0f172a;">
            <h2 style="color:#059669;">Pre-Order Remaining Balance Paid (${amount_paid / 100:,.2f})</h2>
            <p><strong>{email_service.safe_html(entry.customer_name)}</strong> settled the remaining balance for <strong>{email_service.safe_html(entry.product_name)}</strong> (Ref <code>{html.escape(entry.public_code)}</code>).</p>
            </body></html>"""
            try:
                await asyncio.to_thread(
                    _dispatch_staged_preorder_email,
                    alert_target,
                    f"[PRE-ORDER SETTLED] ${amount_paid / 100:,.2f} Balance Paid — {entry.public_code}",
                    alert_html,
                    alert_bcc_dev,
                )
            except Exception as smtp_err:
                logger.error(f"[PreOrder Webhook] Balance alert SMTP dispatch error: {type(smtp_err).__name__}")
