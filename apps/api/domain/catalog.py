from sqlalchemy.future import select
from sqlalchemy import or_, func, update
from sqlalchemy.ext.asyncio import AsyncSession
from datetime import timedelta
from typing import Optional, List
import secrets
import models

async def get_products_service(
    db: AsyncSession,
    q: Optional[str] = None,
    category: Optional[str] = None,
    min_price: Optional[float] = None,
    max_price: Optional[float] = None
):
    """
    Domain logic for retrieving products with filters.
    """
    query = select(models.Product)

    if q and q.strip():
        q_clean = q.strip()
        q_norm = q_clean.replace(",", "")
        search_clauses = [
            models.Product.name.ilike(f"%{q_clean}%"),
            models.Product.category.ilike(f"%{q_clean}%"),
            models.Product.subcategory.ilike(f"%{q_clean}%"),
            models.Product.voltage.ilike(f"%{q_clean}%"),
            models.Product.coverage.ilike(f"%{q_clean}%"),
            models.Product.coverage_aham.ilike(f"%{q_clean}%"),
            models.Product.coverage_oahu.ilike(f"%{q_clean}%"),
            models.Product.key_spec.ilike(f"%{q_clean}%"),
            models.Product.performance_specs.ilike(f"%{q_clean}%"),
            models.Product.chassis_type.ilike(f"%{q_clean}%"),
        ]
        if q_norm.isdigit() and int(q_norm) <= 2_147_483_647:
            search_clauses.append(models.Product.btu == int(q_norm))
        elif q_norm.lower().endswith("k") and q_norm[:-1].isdigit() and int(q_norm[:-1]) * 1000 <= 2_147_483_647:
            search_clauses.append(models.Product.btu == int(q_norm[:-1]) * 1000)
        query = query.where(or_(*search_clauses))
    if category:
        query = query.where(models.Product.category == category)
    if min_price is not None:
        query = query.where(models.Product.price >= min_price)
    if max_price is not None:
        query = query.where(models.Product.price <= max_price)

    result = await db.execute(query.order_by(models.Product.id))
    products = result.scalars().all()
    if products:
        holds_map = await _get_active_holds_map(
            db,
            [int(p.id) for p in products if getattr(p, "id", None) is not None],
        )
        for p in products:
            held = holds_map.get(int(getattr(p, "id", 0) or 0), 0)
            phys_stock = max(0, int(getattr(p, "stock", 0) or 0))
            setattr(p, "reserved_stock", held)
            setattr(p, "sellable_stock", max(0, phys_stock - held))
    return products

async def get_product_by_id_service(db: AsyncSession, product_id: int):
    if not isinstance(product_id, int) or product_id < 1 or product_id > 2_147_483_647:
        return None
    query = select(models.Product).where(models.Product.id == product_id)
    result = await db.execute(query)
    product = result.scalar_one_or_none()
    if product is not None:
        holds_map = await _get_active_holds_map(db, [product_id])
        held = holds_map.get(product_id, 0)
        phys_stock = max(0, int(getattr(product, "stock", 0) or 0))
        setattr(product, "reserved_stock", held)
        setattr(product, "sellable_stock", max(0, phys_stock - held))
    return product

async def create_product_service(db: AsyncSession, product_data: dict):
    new_product = models.Product(**product_data)
    db.add(new_product)
    await db.commit()
    await db.refresh(new_product)
    return new_product

async def update_product_service(db: AsyncSession, product_id: int, product_data: dict):
    query = select(models.Product).where(models.Product.id == product_id).with_for_update()
    result = await db.execute(query)
    product = result.scalar_one_or_none()

    if product:
        clean_updates = dict(product_data)
        stock_delta = clean_updates.pop("stock_delta", None)
        if stock_delta is not None:
            product.stock = max(0, int(product.stock or 0) + int(stock_delta))
            clean_updates.pop("stock", None)
        for key, value in clean_updates.items():
            setattr(product, key, value)
        await db.commit()
        await db.refresh(product)
        holds_map = await _get_active_holds_map(db, [product_id])
        held = holds_map.get(product_id, 0)
        phys_stock = max(0, int(getattr(product, "stock", 0) or 0))
        setattr(product, "reserved_stock", held)
        setattr(product, "sellable_stock", max(0, phys_stock - held))

    return product

async def delete_product_service(db: AsyncSession, product_id: int):
    query = select(models.Product).where(models.Product.id == product_id)
    result = await db.execute(query)
    product = result.scalar_one_or_none()

    if product:
        await db.delete(product)
        await db.commit()
        return True
    return False

async def _get_active_holds_map(db: AsyncSession, product_ids: list[int]) -> dict[int, int]:
    """Returns active unexpired soft-hold quantities per product_id and expires stale holds."""
    if not product_ids or not isinstance(db, AsyncSession):
        return {}
    now = models.utcnow_naive()
    try:
        stale_res = await db.execute(
            update(models.StockReservation)
            .where(models.StockReservation.status == "ACTIVE", models.StockReservation.expires_at <= now)
            .values(status="EXPIRED")
        )
        if getattr(stale_res, "rowcount", 0):
            await db.commit()
            try:
                from routers.catalog import _trigger_frontend_revalidation_async
                _trigger_frontend_revalidation_async()
            except Exception:
                pass
        res = await db.execute(
            select(
                models.StockReservation.product_id,
                func.coalesce(func.sum(models.StockReservation.quantity), 0),
            )
            .where(
                models.StockReservation.product_id.in_(product_ids),
                models.StockReservation.status == "ACTIVE",
                models.StockReservation.expires_at > now,
            )
            .group_by(models.StockReservation.product_id)
        )
        return {int(pid): int(qty or 0) for pid, qty in res.all()}
    except Exception:
        try:
            await db.rollback()
        except Exception:
            pass
        return {}


async def validate_inventory_service(db: AsyncSession, validation_items: List[dict]):
    """
    Validates multiple products' inventory (aggregating duplicate product_id rows & subtracting active 30-min checkout holds)
    and returns canonical pricing.
    """
    results = []
    all_valid = True

    totals_by_pid = {}
    valid_pids = []
    for item in validation_items:
        pid = item["product_id"]
        qty = int(item["requested_quantity"])
        totals_by_pid[pid] = totals_by_pid.get(pid, 0) + qty
        if isinstance(pid, int) and not isinstance(pid, bool) and 1 <= pid <= 2_147_483_647:
            valid_pids.append(pid)

    holds_map = await _get_active_holds_map(db, list(set(valid_pids)))
    products_by_id: dict[int, models.Product] = {}
    used_real_batch = False
    if valid_pids:
        batch_res = await db.execute(
            select(models.Product).where(models.Product.id.in_(list(set(valid_pids))))
        )
        batch_rows = batch_res.scalars().all()
        if isinstance(batch_rows, list):
            used_real_batch = True
            products_by_id = {
                int(p.id): p for p in batch_rows if getattr(p, "id", None) is not None
            }

    for item in validation_items:
        pid = item['product_id']
        req_qty = int(item['requested_quantity'])
        if req_qty <= 0 or req_qty > 10_000:
            all_valid = False
        if not isinstance(pid, int) or isinstance(pid, bool) or pid < 1 or pid > 2_147_483_647:
            results.append({
                "product_id": pid,
                "name": "Unknown Product",
                "price": 0,
                "original_price": 0,
                "promo_price": None,
                "requested_quantity": req_qty,
                "available_stock": 0,
                "reserved_stock": 0,
                "is_available": False
            })
            all_valid = False
            continue
        if used_real_batch:
            product = products_by_id.get(pid)
        else:
            single_res = await db.execute(select(models.Product).where(models.Product.id == pid))
            cand = single_res.scalar_one_or_none()
            product = cand if (cand is not None and int(getattr(cand, "id", 0) or 0) == pid) else None
        
        if not product:
            results.append({
                "product_id": pid,
                "name": "Unknown Product",
                "price": 0,
                "original_price": 0,
                "promo_price": None,
                "requested_quantity": req_qty,
                "available_stock": 0,
                "reserved_stock": 0,
                "is_available": False
            })
            all_valid = False
            continue
            
        held_qty = holds_map.get(product.id, 0)
        sellable_stock = max(0, int(product.stock or 0) - held_qty)
        total_req_for_pid = totals_by_pid.get(product.id, req_qty)
        is_available = 0 < req_qty <= 10_000 and sellable_stock >= total_req_for_pid
        if not is_available:
            all_valid = False
            
        promo_val = getattr(product, "promo_price", None)
        has_valid_promo = promo_val is not None and 0 < promo_val < product.price
        active_price = promo_val if has_valid_promo else product.price
        results.append({
            "product_id": product.id,
            "name": product.name,
            "price": active_price,
            "original_price": product.price,
            "promo_price": promo_val if has_valid_promo else None,
            "requested_quantity": req_qty,
            "available_stock": sellable_stock,
            "reserved_stock": held_qty,
            "is_available": is_available
        })
        
    return {"valid": all_valid, "results": results}


async def reserve_inventory_service(
    db: AsyncSession,
    validation_items: List[dict],
    hold_minutes: int = 30,
    customer_email: Optional[str] = None,
) -> dict:
    """
    Atomically locks requested Product rows in ascending ID order (`SELECT ... FOR UPDATE`),
    verifies `stock - active_holds >= requested_qty`, and creates a 30-min soft-hold so two
    buyers can NEVER simultaneously pay for the last physical unit.
    """
    now = models.utcnow_naive()
    await db.execute(
        update(models.StockReservation)
        .where(models.StockReservation.status == "ACTIVE", models.StockReservation.expires_at <= now)
        .values(status="EXPIRED")
    )

    totals_by_pid: dict[int, int] = {}
    for item in validation_items:
        pid = item.get("product_id")
        qty = int(item.get("requested_quantity") or 0)
        if not isinstance(pid, int) or isinstance(pid, bool) or pid < 1 or pid > 2_147_483_647 or qty <= 0 or qty > 50:
            return {"valid": False, "reservation_id": None, "expires_at": None, "results": []}
        totals_by_pid[pid] = totals_by_pid.get(pid, 0) + qty

    sorted_pids = sorted(totals_by_pid.keys())
    locked_res = await db.execute(
        select(models.Product).where(models.Product.id.in_(sorted_pids)).order_by(models.Product.id).with_for_update()
    )
    products_by_id = {p.id: p for p in locked_res.scalars().all()}

    hold_res = await db.execute(
        select(
            models.StockReservation.product_id,
            func.coalesce(func.sum(models.StockReservation.quantity), 0),
        )
        .where(
            models.StockReservation.product_id.in_(sorted_pids),
            models.StockReservation.status == "ACTIVE",
            models.StockReservation.expires_at > now,
        )
        .group_by(models.StockReservation.product_id)
    )
    holds_by_id = {int(pid): int(qty or 0) for pid, qty in hold_res.all()}

    results = []
    all_valid = True
    for item in validation_items:
        pid = int(item["product_id"])
        req_qty = int(item["requested_quantity"])
        product = products_by_id.get(pid)
        if not product:
            all_valid = False
            results.append({
                "product_id": pid,
                "name": "Unknown Product",
                "price": 0,
                "original_price": 0,
                "promo_price": None,
                "requested_quantity": req_qty,
                "available_stock": 0,
                "reserved_stock": 0,
                "is_available": False,
            })
            continue
        held_qty = holds_by_id.get(pid, 0)
        sellable_stock = max(0, int(product.stock or 0) - held_qty)
        is_avail = sellable_stock >= totals_by_pid[pid]
        if not is_avail:
            all_valid = False
        promo_val = getattr(product, "promo_price", None)
        has_valid_promo = promo_val is not None and 0 < promo_val < product.price
        active_price = promo_val if has_valid_promo else product.price
        results.append({
            "product_id": product.id,
            "name": product.name,
            "price": active_price,
            "original_price": product.price,
            "promo_price": promo_val if has_valid_promo else None,
            "requested_quantity": req_qty,
            "available_stock": sellable_stock,
            "reserved_stock": held_qty,
            "is_available": is_avail,
        })

    if not all_valid:
        await db.rollback()
        return {"valid": False, "reservation_id": None, "expires_at": None, "results": results}

    group_id = f"RSV-{secrets.token_hex(8).upper()}"
    # Add +5 min payment-settlement buffer beyond Stripe's 31-min session expires_at so a payment
    # submitted at minute 30:59 can never race with a second buyer's reservation at minute 31:01.
    expires_at = now + timedelta(minutes=max(5, min(60, hold_minutes)) + 5)
    clean_email = (customer_email or "").strip()[:254] or None

    for idx, pid in enumerate(sorted_pids):
        db.add(models.StockReservation(
            id=f"{group_id}-{idx + 1}",
            reservation_group_id=group_id,
            product_id=pid,
            quantity=totals_by_pid[pid],
            customer_email=clean_email,
            status="ACTIVE",
            expires_at=expires_at,
            created_at=now,
        ))
    await db.commit()
    return {
        "valid": True,
        "reservation_id": group_id,
        "expires_at": expires_at.isoformat() + "Z",
        "results": results,
    }


async def bind_reservation_session_service(db: AsyncSession, reservation_id: str, stripe_session_id: str) -> bool:
    res = await db.execute(
        update(models.StockReservation)
        .where(
            models.StockReservation.reservation_group_id == reservation_id,
            models.StockReservation.status == "ACTIVE",
        )
        .values(stripe_session_id=stripe_session_id[:128])
    )
    await db.commit()
    return (res.rowcount or 0) > 0


async def get_active_reservation_stripe_session_service(
    db: AsyncSession,
    reservation_id: Optional[str] = None,
    stripe_session_id: Optional[str] = None,
) -> Optional[str]:
    if not reservation_id and not stripe_session_id:
        return None
    stmt = select(models.StockReservation.stripe_session_id).where(
        models.StockReservation.status == "ACTIVE",
        models.StockReservation.stripe_session_id.isnot(None),
    )
    if reservation_id:
        stmt = stmt.where(models.StockReservation.reservation_group_id == reservation_id)
    elif stripe_session_id:
        stmt = stmt.where(models.StockReservation.stripe_session_id == stripe_session_id)
    res = await db.execute(stmt.limit(1))
    val = res.scalars().first()
    return str(val).strip() if val else None


async def release_reservation_service(
    db: AsyncSession,
    reservation_id: Optional[str] = None,
    stripe_session_id: Optional[str] = None,
    new_status: str = "RELEASED",
    commit: bool = True,
) -> int:
    if not reservation_id and not stripe_session_id:
        return 0
    allowed_statuses = ("ACTIVE", "EXPIRED") if new_status == "CONSUMED" else ("ACTIVE",)
    stmt = update(models.StockReservation).where(
        models.StockReservation.status.in_(allowed_statuses)
        if len(allowed_statuses) > 1
        else models.StockReservation.status == "ACTIVE"
    )
    if reservation_id and stripe_session_id:
        stmt = stmt.where(
            or_(
                models.StockReservation.reservation_group_id == reservation_id,
                models.StockReservation.stripe_session_id == stripe_session_id,
            )
        )
    elif reservation_id:
        stmt = stmt.where(models.StockReservation.reservation_group_id == reservation_id)
    elif stripe_session_id:
        stmt = stmt.where(models.StockReservation.stripe_session_id == stripe_session_id)
    res = await db.execute(stmt.values(status=new_status))
    if commit:
        await db.commit()
    return int(res.rowcount or 0)
