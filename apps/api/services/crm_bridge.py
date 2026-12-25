import logging
import re
import uuid
from datetime import datetime, timedelta, timezone
from sqlalchemy import text
from database import AsyncSessionLocal
from services import email as email_service

logger = logging.getLogger("api.crm_bridge")

GE_TWO_YEAR_WARRANTY_IDS = {13, 14, 15}


def _extract_mpn(desc: str, product_id: int | None = None) -> str:
    mpn_by_id = {
        1: "LW6023IVSM",
        2: "LW8022IVSM",
        3: "LW1022IVSM",
        4: "LW1222IVSM",
        5: "LW1522FVSM",
        6: "LW1822IVSM",
        7: "LW2422IVSM",
        8: "LW8023HRSM",
        9: "LW1823HRSM",
        10: "LW2423HRSM",
        11: "LW8024RD",
        12: "LW1217ERSM1",
        13: "AJCQ08AWJ",
        14: "AJCQ10AWJ",
        15: "AJCQ12AXXWA",
        16: "RAB26A",
    }
    if product_id and product_id in mpn_by_id:
        return mpn_by_id[product_id]
    m = re.search(r"\(([A-Z0-9\-]{5,20})\)", (desc or "").upper())
    return m.group(1) if m else "WINDOW-AC"


async def sync_lead_to_crm(
    lead_id: int,
    first_name: str,
    last_name: str,
    email: str,
    phone: str,
    address: str,
    city: str,
    zip_code: str,
    service_type: str,
    urgency: str,
    notes: str,
) -> None:
    """
    Non-blocking storefront -> ahac-crm lead auto-bridge.
    Upserts real Oahu customer leads into the shared `customers` table with priority
    dispatch tagging while skipping explicit QA/staging test submissions.
    """
    try:
        full_name = f"{(first_name or '').strip()} {(last_name or '').strip()}".strip() or "Valued Customer"
        if email_service.is_explicit_test_submission(
            email=email or "",
            name=full_name,
            notes=notes or "",
            phone=phone or "",
        ):
            return

        clean_email = email_service.sanitize_email_addr(email or "").lower()
        if clean_email == "office@affordablehome-ac.com":
            clean_email = ""
        clean_phone = (phone or "").strip()[:40]
        digits = re.sub(r"\D", "", clean_phone)

        hst_now = (datetime.now(timezone.utc) - timedelta(hours=10)).strftime("%Y-%m-%d %I:%M %p HST")
        is_urgent = (urgency or "").strip().lower() in ("asap", "immediate", "emergency", "urgent")
        priority_tag = "⚡ PRIORITY ASAP" if is_urgent else (urgency or "standard").upper()
        loc_addr = email_service.format_clean_crm_address(address, city, zip_code)
        full_addr = (loc_addr or "Oahu, HI")[:300]
        clean_notes_summary = email_service.format_clean_crm_lead_notes(
            notes or "",
            service_type=service_type or "",
            city=city or "",
        )[:500]

        entry_line = (
            f"[{hst_now} • WEB LEAD #{lead_id} • {priority_tag}] "
            f"Service: {service_type or 'Window AC Service'} | {clean_notes_summary}"
        )

        async with AsyncSessionLocal() as db:
            lock_seed = clean_email or digits or f"lead-{lead_id}"
            await db.execute(text("SELECT pg_advisory_xact_lock(hashtext(:lk))"), {"lk": lock_seed})
            existing_id = None
            existing_notes = ""
            if clean_email:
                row = (
                    await db.execute(
                        text("SELECT id, COALESCE(notes, '') FROM customers WHERE LOWER(email) = :em LIMIT 1"),
                        {"em": clean_email},
                    )
                ).fetchone()
                if row:
                    existing_id, existing_notes = row[0], row[1]

            if not existing_id and len(digits) >= 7:
                row = (
                    await db.execute(
                        text(
                            "SELECT id, COALESCE(notes, '') FROM customers "
                            "WHERE regexp_replace(COALESCE(phone, ''), '[^0-9]', '', 'g') = :dg LIMIT 1"
                        ),
                        {"dg": digits},
                    )
                ).fetchone()
                if row:
                    existing_id, existing_notes = row[0], row[1]

            if existing_id:
                if f"WEB LEAD #{lead_id}" not in (existing_notes or ""):
                    merged_notes = f"{entry_line}\n{existing_notes}".strip()[:8000]
                    await db.execute(
                        text("UPDATE customers SET notes = :nt WHERE id = :cid"),
                        {"nt": merged_notes, "cid": existing_id},
                    )
                    await db.commit()
            else:
                new_cid = str(uuid.uuid4())
                now_utc = datetime.now(timezone.utc).replace(tzinfo=None)
                await db.execute(
                    text(
                        "INSERT INTO customers (id, name, phone, email, address, notes, created_at) "
                        "VALUES (:id, :name, :phone, :email, :address, :notes, :created_at)"
                    ),
                    {
                        "id": new_cid,
                        "name": full_name[:200],
                        "phone": clean_phone or None,
                        "email": clean_email or None,
                        "address": full_addr,
                        "notes": entry_line,
                        "created_at": now_utc,
                    },
                )
                await db.commit()
    except Exception as exc:
        logger.warning(f"[CRM Bridge] Non-blocking lead sync warning for Lead #{lead_id}: {exc}")


async def sync_paid_order_to_crm(
    order_id: str,
    customer_name: str,
    customer_email: str,
    customer_phone: str,
    customer_address: dict | None,
    fulfillment_mode: str,
    items_data: list | None,
) -> None:
    """
    Non-blocking paid storefront order -> ahac-crm customer & warranty equipment registration.
    Populates `equipment` with 1-Yr LG / 2-Yr GE warranty_expiration for 6/12-month cleaning recalls.
    """
    try:
        if email_service.is_explicit_test_submission(
            email=customer_email or "",
            name=customer_name or "",
            order_id=order_id or "",
            phone=customer_phone or "",
        ):
            return

        clean_email = email_service.sanitize_email_addr(customer_email or "").lower()
        clean_name = (customer_name or "").strip() or "Valued Customer"
        clean_phone = (customer_phone or "").strip()[:40]

        addr_str = "Waipahu Warehouse Pickup"
        if isinstance(customer_address, dict) and any(customer_address.values()):
            parts = [
                customer_address.get("line1"),
                customer_address.get("line2"),
                customer_address.get("city"),
                customer_address.get("state"),
                customer_address.get("postal_code"),
            ]
            addr_str = ", ".join(str(p).strip() for p in parts if p)[:300] or addr_str

        now_utc = datetime.now(timezone.utc).replace(tzinfo=None)

        async with AsyncSessionLocal() as db:
            cust_id = None
            phone_digits = re.sub(r"\D", "", clean_phone)
            lock_seed = clean_email or phone_digits or f"order-{order_id}"
            await db.execute(text("SELECT pg_advisory_xact_lock(hashtext(:lk))"), {"lk": lock_seed})
            if clean_email:
                row = (
                    await db.execute(
                        text("SELECT id FROM customers WHERE LOWER(email) = :em LIMIT 1"),
                        {"em": clean_email},
                    )
                ).fetchone()
                if row:
                    cust_id = row[0]

            if not cust_id and len(phone_digits) >= 7:
                row = (
                    await db.execute(
                        text(
                            "SELECT id, COALESCE(email, '') FROM customers "
                            "WHERE regexp_replace(COALESCE(phone, ''), '[^0-9]', '', 'g') = :dg LIMIT 1"
                        ),
                        {"dg": phone_digits},
                    )
                ).fetchone()
                if row:
                    cust_id = row[0]
                    if clean_email and not (row[1] or "").strip():
                        await db.execute(
                            text("UPDATE customers SET email = :em WHERE id = :cid"),
                            {"em": clean_email, "cid": cust_id},
                        )

            if not cust_id:
                cust_id = str(uuid.uuid4())
                await db.execute(
                    text(
                        "INSERT INTO customers (id, name, phone, email, address, notes, created_at) "
                        "VALUES (:id, :name, :phone, :email, :address, :notes, :created_at)"
                    ),
                    {
                        "id": cust_id,
                        "name": clean_name[:200],
                        "phone": clean_phone or None,
                        "email": clean_email or None,
                        "address": addr_str,
                        "notes": f"[STOREFRONT ORDER {order_id} • {fulfillment_mode.upper()}]",
                        "created_at": now_utc,
                    },
                )

            existing_eq = (
                await db.execute(
                    text("SELECT COUNT(*) FROM equipment WHERE order_id = :oid"),
                    {"oid": order_id},
                )
            ).scalar()
            if existing_eq and int(existing_eq) > 0:
                await db.commit()
                return

            for item in items_data or []:
                desc = str(item.get("description") or item.get("name") or "")
                lower_desc = desc.lower()
                pid = item.get("product_id")
                if not pid and (
                    "tax" in lower_desc
                    or "delivery" in lower_desc
                    or "warehouse pickup" in lower_desc
                ):
                    continue
                if pid == 16:
                    continue  # Skip empty metal wall sleeve for AC warranty/coil-cleaning recalls
                qty = max(1, min(20, int(item.get("quantity") or 1)))
                mpn = _extract_mpn(desc, int(pid) if pid else None)
                warranty_days = 730 if (pid and int(pid) in GE_TWO_YEAR_WARRANTY_IDS) else 365
                warranty_exp = now_utc + timedelta(days=warranty_days)

                for unit_idx in range(qty):
                    await db.execute(
                        text(
                            "INSERT INTO equipment "
                            "(id, customer_id, order_id, model_number, name, type, location, install_date, warranty_expiration, created_at) "
                            "VALUES (gen_random_uuid(), :cid, :oid, :mpn, :name, 'Window AC', :loc, :idate, :wexp, :cat)"
                        ),
                        {
                            "cid": cust_id,
                            "oid": order_id,
                            "mpn": mpn,
                            "name": desc[:240],
                            "loc": addr_str[:240],
                            "idate": now_utc,
                            "wexp": warranty_exp,
                            "cat": now_utc,
                        },
                    )
            await db.commit()
    except Exception as exc:
        logger.warning(f"[CRM Bridge] Non-blocking order equipment sync warning for {order_id}: {exc}")
