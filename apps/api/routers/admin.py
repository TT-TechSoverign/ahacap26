from fastapi import APIRouter, Depends, HTTPException, Body, Request, Response
from sqlalchemy import func, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from pydantic import BaseModel, Field
from typing import Dict, Any, Optional, Literal
import asyncio
import models
from database import get_db
from dependencies import verify_admin_token, get_client_ip
import json
import os
import csv
import io
from datetime import datetime

router = APIRouter(dependencies=[Depends(verify_admin_token)])

class ScheduleUpdate(BaseModel):
    cleaning_label: Optional[str] = None
    cleaning_estimate_date: Optional[str] = None
    cleaning_service_date: Optional[str] = None
    window_ac_label: str
    window_cleaning_label: Optional[str] = None
    window_ac_estimate_date: str
    window_ac_install_date: str
    window_cleaning_date: Optional[str] = None
    general_availability_range: Optional[str] = ""

@router.patch("/schedule")
async def update_schedule(
    schedule: ScheduleUpdate,
    request: Request,
    db: AsyncSession = Depends(get_db)
):
    """
    Update the 'footer_schedule' section of the global content (path='/').
    Updates both draft and published data to ensure immediate visibility.
    """
    path = "/"
    
    # 1. Fetch current content
    result = await db.execute(select(models.ContentPage).where(models.ContentPage.path == path))
    page = result.scalars().first()

    current_data = {}
    if page and page.data:
        try:
            current_data = json.loads(page.data)
        except json.JSONDecodeError:
            print("WARNING: ContentPage JSON Corrupt! Resetting to empty.")
            current_data = {}
    
    # Ensure footer_schedule exists
    if 'footer_schedule' not in current_data:
        current_data['footer_schedule'] = {}

    # 2. Update footer_schedule (normalizing both cleaning_* and legacy window_cleaning_* keys)
    dumped = schedule.model_dump(exclude_unset=True)
    if dumped.get("window_cleaning_label") and not dumped.get("cleaning_label"):
        dumped["cleaning_label"] = dumped["window_cleaning_label"]
    if dumped.get("window_cleaning_date") and not dumped.get("cleaning_estimate_date"):
        dumped["cleaning_estimate_date"] = dumped["window_cleaning_date"]
    for k, v in dumped.items():
        if v is not None:
            current_data['footer_schedule'][k] = v

    # 3. Save back (Draft + Publish for immediate effect as per user expectation)
    updated_json = json.dumps(current_data)
    
    if page:
        page.data = updated_json
        page.draft_data = updated_json
        from datetime import timezone
        page.updated_at = datetime.now(timezone.utc).replace(tzinfo=None)
    else:
        page = models.ContentPage(
            path=path,
            data=updated_json,
            draft_data=updated_json
        )
        db.add(page)

    await db.commit()
    await db.refresh(page)

    try:
        from routers.catalog import _trigger_frontend_revalidation_async
        _trigger_frontend_revalidation_async()
    except Exception:
        pass

    try:
        from routers.dev_os import log_dev_os_audit
        await log_dev_os_audit(db, action="ADMIN_SCHEDULE_UPDATE", details=dumped, ip=get_client_ip(request))
    except Exception:
        pass

    return {"status": "success", "schedule": current_data['footer_schedule']}

# --- ADMIN ORDERS & LEADS ---

class OrderUpdate(BaseModel):
    status: Literal["CART", "LOCK_STOCK", "AWAIT_PAYMENT", "PAID", "SHIPPED", "DELIVERED", "CANCELLED"]

class LeadUpdate(BaseModel):
    status: Literal["NEW", "CONTACTED", "SCHEDULED", "COMPLETED", "ARCHIVED"]
    notes: Optional[str] = Field(default=None, max_length=4000)


def sanitize_csv_cell(val: Any) -> str:
    """Neutralizes spreadsheet formula injection (=, +, -, @, tab, CR, including leading spaces) in exported CSV cells."""
    s = "" if val is None else str(val).replace("\r", " ").replace("\n", " ")
    stripped = s.lstrip(" ")
    if (s and s[0] in ("=", "+", "-", "@", "\t")) or (stripped and stripped[0] in ("=", "+", "-", "@", "\t")):
        return f"'{s}"
    return s


@router.get("/orders")
async def get_all_orders(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(models.Order).order_by(models.Order.created_at.desc()))
    return result.scalars().all()

@router.get("/orders/export-csv")
async def export_orders_csv(request: Request, db: AsyncSession = Depends(get_db)):
    """Exports all orders as CSV with customer details and Oahu GET tax itemization."""
    result = await db.execute(select(models.Order).order_by(models.Order.created_at.desc()))
    orders = result.scalars().all()

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "Order ID", "Status", "Date (UTC)", "Customer Name", "Customer Email",
        "Customer Phone", "Fulfillment Mode", "Equipment Subtotal ($)", "Oahu Delivery ($)",
        "Oahu GET Tax 4.712% ($)", "Total ($)", "Attribution Source", "Items Summary", "Stripe PID"
    ])

    for order in orders:
        total = (order.total_cents or 0) / 100.0
        mode = (order.fulfillment_mode or "pickup").lower()
        exact_tax = None
        delivery_dollars = 50.0 if mode == "delivery" and total >= 50.0 else 0.0
        item_labels = []
        if getattr(order, "items_json", None):
            try:
                parsed_items = json.loads(order.items_json)
                if isinstance(parsed_items, list):
                    tax_rows = []
                    shipping_rows = []
                    for it in parsed_items:
                        if not isinstance(it, dict):
                            continue
                        label = str(it.get("description") or it.get("name") or "").strip()
                        lower_lbl = label.lower()
                        line_val = float(it.get("amount_total", it.get("price_cents", 0)) or 0) / 100.0
                        if not it.get("product_id") and "tax" in lower_lbl:
                            tax_rows.append(line_val)
                        elif not it.get("product_id") and (
                            "island-wide delivery" in lower_lbl
                            or "oahu delivery" in lower_lbl
                            or "flat-rate delivery" in lower_lbl
                            or "flat-rate residential delivery" in lower_lbl
                            or "standard-zone delivery" in lower_lbl
                            or "warehouse pickup" in lower_lbl
                        ):
                            shipping_rows.append(line_val)
                        elif label:
                            item_labels.append(f"{int(it.get('quantity') or 1)}x {label}")
                    if tax_rows and sum(tax_rows) > 0:
                        exact_tax = round(sum(tax_rows), 2)
                    if shipping_rows:
                        delivery_dollars = round(sum(shipping_rows), 2)
            except Exception:
                exact_tax = None
        if exact_tax is not None:
            tax = exact_tax
        else:
            # Oahu 4.712% GET applies to full storefront total (including $50 island delivery line item)
            tax = round(total * 0.04712 / 1.04712, 2)
        subtotal = round(max(0.0, total - tax - delivery_dollars), 2)
        src_parts = [p for p in (getattr(order, "utm_source", None), getattr(order, "utm_medium", None)) if p]
        source_str = " / ".join(src_parts) if src_parts else "direct"
        iso_utc = (order.created_at.isoformat() + "Z") if order.created_at else ""
        writer.writerow([
            sanitize_csv_cell(order.id),
            sanitize_csv_cell(order.status),
            iso_utc,
            sanitize_csv_cell(order.customer_name or ""),
            sanitize_csv_cell(order.customer_email or ""),
            sanitize_csv_cell(order.customer_phone or ""),
            sanitize_csv_cell(order.fulfillment_mode or "pickup"),
            f"{subtotal:.2f}",
            f"{delivery_dollars:.2f}",
            f"{tax:.2f}",
            f"{total:.2f}",
            sanitize_csv_cell(source_str),
            sanitize_csv_cell(", ".join(item_labels)),
            sanitize_csv_cell(order.stripe_pid or "")
        ])

    try:
        from routers.dev_os import log_dev_os_audit
        await log_dev_os_audit(db, action="ADMIN_ORDERS_CSV_EXPORT", details={"order_count": len(orders)}, ip=get_client_ip(request))
    except Exception:
        pass

    csv_data = output.getvalue()
    from datetime import timezone
    return Response(
        content=csv_data,
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename=ahac_orders_{datetime.now(timezone.utc).strftime('%Y%m%d')}.csv"}
    )

@router.post("/orders/reconcile")
async def trigger_order_reconciliation(request: Request, db: AsyncSession = Depends(get_db)):
    """
    Manually triggers Stripe order reconciliation to check recent Stripe sessions
    and automatically recover any missing orders into the database.
    """
    from services.reconciliation import reconcile_unrecorded_stripe_orders
    recon_result = await reconcile_unrecorded_stripe_orders(limit=30, min_age_seconds=45)
    try:
        from routers.dev_os import log_dev_os_audit
        await log_dev_os_audit(db, action="ADMIN_RECONCILIATION_TRIGGER", details=recon_result, ip=get_client_ip(request))
    except Exception:
        pass
    return recon_result

@router.put("/orders/{order_id}")
async def update_order_status(order_id: str, payload: OrderUpdate, request: Request, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(models.Order).where(models.Order.id == order_id).with_for_update())
    order = result.scalars().first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    prev_status = str(order.status or "").upper()
    next_status = str(payload.status or "").upper()
    restored_payloads = []
    if next_status == "CANCELLED" and prev_status != "CANCELLED" and bool(order.inventory_deducted) and order.items_json:
        try:
            parsed_items = json.loads(order.items_json)
            qty_by_pid: dict[int, int] = {}
            if isinstance(parsed_items, list):
                for it in parsed_items:
                    if not isinstance(it, dict):
                        continue
                    pid = it.get("product_id")
                    qty = int(it.get("quantity") or 0)
                    if isinstance(pid, int) and not isinstance(pid, bool) and pid > 0 and qty > 0:
                        qty_by_pid[pid] = qty_by_pid.get(pid, 0) + qty
            if qty_by_pid:
                from routers.catalog import serialize_product_seed_dict
                for pid in sorted(qty_by_pid.keys()):
                    prod_res = await db.execute(
                        select(models.Product).where(models.Product.id == pid).with_for_update()
                    )
                    prod_obj = prod_res.scalar_one_or_none()
                    if prod_obj:
                        prod_obj.stock = max(0, int(prod_obj.stock or 0) + qty_by_pid[pid])
                        restored_payloads.append(serialize_product_seed_dict(prod_obj))
                order.inventory_deducted = False
        except Exception as restore_err:
            print(f"WARNING: Order cancellation stock restore notice for {order_id}: {restore_err}")
    elif prev_status == "CANCELLED" and next_status in ("PAID", "SHIPPED", "DELIVERED") and not bool(order.inventory_deducted) and order.items_json:
        parsed_items = json.loads(order.items_json)
        qty_by_pid_rededuct: dict[int, int] = {}
        if isinstance(parsed_items, list):
            for it in parsed_items:
                if not isinstance(it, dict):
                    continue
                pid = it.get("product_id")
                qty = int(it.get("quantity") or 0)
                if isinstance(pid, int) and not isinstance(pid, bool) and pid > 0 and qty > 0:
                    qty_by_pid_rededuct[pid] = qty_by_pid_rededuct.get(pid, 0) + qty
        if qty_by_pid_rededuct:
            from routers.catalog import serialize_product_seed_dict
            now_utc = models.utcnow_naive()
            await db.execute(
                update(models.StockReservation)
                .where(
                    models.StockReservation.status == "ACTIVE",
                    models.StockReservation.expires_at <= now_utc,
                )
                .values(status="EXPIRED")
            )
            locked_products: list[tuple[models.Product, int]] = []
            for pid in sorted(qty_by_pid_rededuct.keys()):
                prod_res = await db.execute(
                    select(models.Product).where(models.Product.id == pid).with_for_update()
                )
                prod_obj = prod_res.scalar_one_or_none()
                req_qty = qty_by_pid_rededuct[pid]
                active_hold_res = await db.execute(
                    select(func.coalesce(func.sum(models.StockReservation.quantity), 0)).where(
                        models.StockReservation.product_id == pid,
                        models.StockReservation.status == "ACTIVE",
                        models.StockReservation.expires_at > now_utc,
                    )
                )
                active_hold_qty = max(0, int(active_hold_res.scalar() or 0))
                sellable_avail = max(0, int((prod_obj.stock if prod_obj else 0) or 0) - active_hold_qty)
                if not prod_obj or sellable_avail < req_qty:
                    raise HTTPException(
                        status_code=409,
                        detail=f"Insufficient sellable warehouse stock to reinstate cancelled order for product #{pid} ({active_hold_qty} reserved in active checkout).",
                    )
                locked_products.append((prod_obj, req_qty))
            for prod_obj, req_qty in locked_products:
                prod_obj.stock = max(0, int(prod_obj.stock or 0) - req_qty)
                restored_payloads.append(serialize_product_seed_dict(prod_obj))
            order.inventory_deducted = True

    order.status = payload.status
    await db.commit()
    if restored_payloads:
        import asyncio
        from routers.catalog import persist_product_changes, _trigger_frontend_revalidation_async
        for p_dict in restored_payloads:
            await asyncio.to_thread(persist_product_changes, p_dict, "update", False)
        _trigger_frontend_revalidation_async()
    try:
        from routers.dev_os import log_dev_os_audit
        await log_dev_os_audit(db, action="ADMIN_ORDER_STATUS_UPDATE", details={"order_id": order_id, "new_status": payload.status, "stock_restored": len(restored_payloads)}, ip=get_client_ip(request))
    except Exception:
        pass
    return {"status": "success", "stock_restored": len(restored_payloads)}

@router.get("/leads")
async def get_all_leads(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(models.Lead).order_by(models.Lead.created_at.desc()))
    return result.scalars().all()

@router.put("/leads/{lead_id}")
async def update_lead_status(lead_id: int, payload: LeadUpdate, request: Request, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(models.Lead).where(models.Lead.id == lead_id))
    lead = result.scalars().first()
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    
    lead.status = payload.status
    if payload.notes is not None:
        lead.notes = payload.notes
        
    await db.commit()
    try:
        from routers.dev_os import log_dev_os_audit
        await log_dev_os_audit(db, action="ADMIN_LEAD_STATUS_UPDATE", details={"lead_id": lead_id, "new_status": payload.status}, ip=get_client_ip(request))
    except Exception:
        pass
    return {"status": "success"}


@router.delete("/leads/{lead_id}")
async def delete_lead(lead_id: int, request: Request, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(models.Lead).where(models.Lead.id == lead_id))
    lead = result.scalars().first()
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")

    lead_summary = {"lead_id": lead_id, "city": lead.city, "service_type": lead.service_type}
    await db.delete(lead)
    await db.commit()
    try:
        from routers.dev_os import log_dev_os_audit
        await log_dev_os_audit(db, action="ADMIN_LEAD_DELETE", details=lead_summary, ip=get_client_ip(request))
    except Exception:
        pass
    return {"status": "success", "deleted_id": lead_id}

@router.post("/orders/backfill")
async def backfill_historical_orders(
    request: Request,
    db: AsyncSession = Depends(get_db)
):
    import stripe
    import json
    
    stripe_key = os.getenv("STRIPE_SECRET_KEY")
    if not stripe_key:
        return {"status": "skipped", "reason": "no_stripe_key"}
    stripe.api_key = stripe_key
    stripe.max_network_retries = 2
    
    result = await db.execute(select(models.Order).where(
        models.Order.status.notin_(("CANCELLED", "REFUNDED")),
        (
            (models.Order.items_json.is_(None)) | 
            (models.Order.customer_name == "") | 
            (models.Order.customer_name.is_(None))
        ),
    ))
    orders = result.scalars().all()
    
    count = 0
    errors = []
    
    if not orders:
         return {"status": "success", "message": "No legacy orders found missing customer data."}

    for order in orders:
         if not order.stripe_pid:
             continue
         try:
             sessions = await asyncio.to_thread(stripe.checkout.Session.list, payment_intent=order.stripe_pid, limit=1)
             if not sessions.data:
                 continue
                 
             session = sessions.data[0]
             from services.stripe_telemetry import _as_plain_dict, extract_stripe_customer_info
             s_meta = _as_plain_dict(getattr(session, 'metadata', None))
             if (
                 s_meta.get('source') in ('crm', 'preorder_deposit', 'preorder_balance')
                 or s_meta.get('invoice_id')
                 or s_meta.get('preorder_id')
             ):
                 continue
             s_dict = _as_plain_dict(session)
             f_mode = s_meta.get('fulfillment_mode') or order.fulfillment_mode or 'pickup'
             extracted = extract_stripe_customer_info(s_dict, fallback_email=order.customer_email or '', fulfillment_mode=f_mode)
             order.customer_name = extracted.get('name') or order.customer_name or 'Valued Customer'
             order.customer_email = extracted.get('email') or order.customer_email
             order.customer_phone = extracted.get('phone') or order.customer_phone or ''
             if extracted.get('address'):
                 order.customer_address = json.dumps(extracted['address'])
             raw_ai = s_meta.get('discovery_source') or s_meta.get('ai_source')
             if not order.utm_source:
                 order.utm_source = s_meta.get('utm_source') or raw_ai
             if not order.utm_medium:
                 order.utm_medium = s_meta.get('utm_medium') or ('ai_referral' if raw_ai else None)
             if not order.utm_campaign:
                 order.utm_campaign = s_meta.get('utm_campaign')
                 
             line_items_res = await asyncio.to_thread(
                 stripe.checkout.Session.list_line_items,
                 session.id,
                 limit=100,
                 expand=['data.price.product'],
             )
             from main import _resolve_stripe_line_item_product_id
             items_data = []
             for item in line_items_res.data:
                 item_dict = _as_plain_dict(item)
                 items_data.append({
                     'product_id': _resolve_stripe_line_item_product_id(item_dict),
                     'description': item.description,
                     'name': item.description,
                     'quantity': item.quantity,
                     'amount_total': item.amount_total,
                     'price': item.amount_total / max(1, item.quantity),
                     'currency': item.currency
                 })
                 
             if items_data:
                 order.items_json = json.dumps(items_data)
                 
             count += 1
         except Exception as e:
             print(f"WARNING: Backfill failed for order {order.id}: {e}")
             errors.append(f"Failed Order {order.id}")
             
    await db.commit()
    try:
        from routers.dev_os import log_dev_os_audit
        await log_dev_os_audit(db, action="ADMIN_ORDERS_BACKFILL", details={"updated_rows": count}, ip=get_client_ip(request))
    except Exception:
        pass
    
    return {
        "status": "success", 
        "updated_rows": count,
        "errors": errors
    }

@router.get("/verify")
async def verify_admin_get():
    return {"status": "authorized"}

@router.post("/verify")
async def verify_admin_post():
    return {"status": "authorized"}