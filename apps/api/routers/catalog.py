from fastapi import APIRouter, Depends, Query, Request, Response
from fastapi.encoders import jsonable_encoder
import schemas
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional, List
from dependencies import get_db, verify_admin_token, get_client_ip
from domain import catalog
from cache import check_rate_limit
import asyncio
import hmac
import json
import os
import tempfile
import threading
import time


def _has_valid_internal_reserve_key(request: Request) -> bool:
    """
    Verifies X-Internal-Reserve-Key (matching REVALIDATE_SECRET) for server-to-server
    stock reservation & Stripe session binding from apps/web/create-checkout-session.
    Prevents external unauthenticated curl/bot inventory DoS against /reserve & /bind-reservation
    and blocks public cs_live_* disclosure on /release-reservation.
    """
    expected = (os.environ.get("REVALIDATE_SECRET") or "").strip()
    if not expected:
        return False
    provided = (request.headers.get("X-Internal-Reserve-Key") or "").strip()
    return bool(provided) and hmac.compare_digest(provided, expected)

_SEED_WRITE_LOCK = threading.Lock()
_REVALIDATE_DEBOUNCE_LOCK = threading.Lock()
_LAST_REVALIDATE_TS = 0.0
_REVALIDATE_TRAILING_PENDING = False
NON_NULLABLE_PRODUCT_FIELDS = {"name", "price", "category", "stock"}

_REVALIDATE_BATCH_PATHS = [
    {"path": "/", "type": "layout"},
    {"path": "/", "type": "page"},
    {"path": "/shop", "type": "page"},
    {"path": "/shop/[slug]", "type": "layout"},
    {"path": "/shop/[slug]", "type": "page"},
    {"path": "/shop/in-stock-lg-window-ac-oahu", "type": "page"},
    {"path": "/shop/oahu-window-ac-warehouse", "type": "page"},
    {"path": "/shop/ge-built-in-wall-ac-oahu", "type": "page"},
    {"path": "/shop/lg-dual-inverter-guide", "type": "page"},
    {"path": "/shop/10000-12000-btu-window-ac-oahu", "type": "page"},
    {"path": "/shop/large-room-window-ac-oahu", "type": "page"},
    {"path": "/shop/lg-cool-and-heat-window-ac-hawaii", "type": "page"},
    {"path": "/shop/lg-standard-budget-window-ac-oahu", "type": "page"},
    {"path": "/hawaii-energy-rebate", "type": "page"},
    {"path": "/small-room-window-ac-6000-8000-btu", "type": "page"},
    {"path": "/quiet-bedroom-window-ac-oahu", "type": "page"},
    {"path": "/llms.txt", "type": "page"},
    {"path": "/llms-full.txt", "type": "page"},
    {"path": "/merchant-feed.xml", "type": "page"},
    {"path": "/api/google-feed", "type": "page"},
    {"path": "/openai-product-feed.json", "type": "page"},
    {"path": "/api/openai-feed", "type": "page"},
    {"path": "/.well-known/ucp", "type": "page"},
    {"path": "/.well-known/agent-card.json", "type": "page"},
    {"path": "/api/agent-card", "type": "page"},
    {"path": "/.well-known/mcp/server-card.json", "type": "page"},
    {"path": "/api/mcp-server-card", "type": "page"},
    {"path": "/products.json", "type": "page"},
    {"path": "/sitemap", "type": "page"},
    {"path": "/sitemap.xml", "type": "page"},
]


def _send_revalidate_batch_once() -> None:
    try:
        import urllib.request
        frontend_url = os.environ.get("FRONTEND_INTERNAL_URL", "http://prod-web:3000").rstrip("/")
        hook_url = f"{frontend_url}/api/revalidate"
        revalidate_secret = os.environ.get("REVALIDATE_SECRET", "").strip()
        if not revalidate_secret:
            return
        req = urllib.request.Request(
            hook_url,
            data=json.dumps({"secret": revalidate_secret, "paths": _REVALIDATE_BATCH_PATHS}).encode("utf-8"),
            headers={"Content-Type": "application/json"},
        )
        with urllib.request.urlopen(req, timeout=5) as response:
            response.read()
    except Exception as e:
        print(f"WARNING: Failed to trigger Next.js cache revalidation: {type(e).__name__}")


def _trigger_frontend_revalidation_async():
    global _LAST_REVALIDATE_TS, _REVALIDATE_TRAILING_PENDING
    now_mono = time.monotonic()
    schedule_trailing = False
    with _REVALIDATE_DEBOUNCE_LOCK:
        elapsed = now_mono - _LAST_REVALIDATE_TS
        if elapsed < 1.5:
            if _REVALIDATE_TRAILING_PENDING:
                return
            _REVALIDATE_TRAILING_PENDING = True
            schedule_trailing = True
            wait_sec = max(0.2, 1.5 - elapsed)
        else:
            _LAST_REVALIDATE_TS = now_mono

    def _run():
        global _LAST_REVALIDATE_TS, _REVALIDATE_TRAILING_PENDING
        if schedule_trailing:
            time.sleep(wait_sec)
            with _REVALIDATE_DEBOUNCE_LOCK:
                _REVALIDATE_TRAILING_PENDING = False
                _LAST_REVALIDATE_TS = time.monotonic()
        _send_revalidate_batch_once()

    threading.Thread(target=_run, daemon=True).start()


def serialize_product_seed_dict(p_obj) -> dict:
    """
    Canonical 28-field serializer for Product ORM objects to products_seed.json.
    Preserves Dual-Sizing (AHAM + Oahu), Spatial Caliper dimensions, and promo pricing
    during both admin edits and Stripe stock deductions while avoiding Pydantic/Alpine panics.
    """
    return {
        "id": p_obj.id,
        "name": p_obj.name,
        "price": p_obj.price,
        "category": p_obj.category,
        "subcategory": p_obj.subcategory,
        "stock": p_obj.stock,
        "image_url": p_obj.image_url,
        "btu": p_obj.btu,
        "voltage": p_obj.voltage,
        "coverage": p_obj.coverage,
        "performance_specs": p_obj.performance_specs,
        "key_spec": p_obj.key_spec,
        "noise_level": p_obj.noise_level,
        "dehumidification": p_obj.dehumidification,
        "dimensions": p_obj.dimensions,
        "weight": p_obj.weight,
        "shipping_weight": p_obj.shipping_weight,
        "min_window_width": p_obj.min_window_width,
        "max_window_width": p_obj.max_window_width,
        "min_window_height": p_obj.min_window_height,
        "chassis_type": p_obj.chassis_type,
        "ceer_rating": p_obj.ceer_rating,
        "dry_air_flow_cfm": p_obj.dry_air_flow_cfm,
        "coverage_aham": p_obj.coverage_aham,
        "coverage_oahu": p_obj.coverage_oahu,
        "sizing_notes": p_obj.sizing_notes,
        "warranty": p_obj.warranty,
        "promo_price": p_obj.promo_price,
        "discount_percent": p_obj.discount_percent,
    }

def persist_product_changes(product_data, action='update', trigger_revalidation: bool = True):
    """
    Atomically updates the products_seed.json file with the new product data.
    action: 'update' (create/update) or 'delete'
    """
    base_dir = os.path.dirname(os.path.dirname(__file__))
    json_path = os.path.join(base_dir, 'content', 'products_seed.json')
    
    try:
        with _SEED_WRITE_LOCK:
            if not os.path.exists(json_path):
                print(f"WARNING: Seed file not found at {json_path}. Skipping persistence.")
                return

            seed_dir = os.path.dirname(json_path)
            lock_fd = None
            try:
                try:
                    import fcntl  # Cross-worker file lock on Linux (--workers 4)
                    lock_fd = open(os.path.join(seed_dir, ".products_seed.lock"), "w", encoding="utf-8")
                    fcntl.flock(lock_fd.fileno(), fcntl.LOCK_EX)
                except Exception:
                    pass

                with open(json_path, 'r', encoding='utf-8') as f:
                    products = json.load(f)
                
                if action == 'delete':
                    products = [p for p in products if p['id'] != product_data['id']]
                else:
                    existing_index = next((index for (index, d) in enumerate(products) if d["id"] == product_data['id']), None)
                    if existing_index is not None:
                        products[existing_index] = {**products[existing_index], **product_data}
                    else:
                        products.append(product_data)
                
                tmp_path = None
                try:
                    with tempfile.NamedTemporaryFile('w', dir=seed_dir, delete=False, encoding='utf-8', suffix='.tmp') as tf:
                        json.dump(products, tf, indent=4)
                        tf.flush()
                        os.fsync(tf.fileno())
                        tmp_path = tf.name
                    os.replace(tmp_path, json_path)
                finally:
                    if tmp_path and os.path.exists(tmp_path):
                        try:
                            os.remove(tmp_path)
                        except OSError:
                            pass
            finally:
                if lock_fd is not None:
                    try:
                        import fcntl
                        fcntl.flock(lock_fd.fileno(), fcntl.LOCK_UN)
                    except Exception:
                        pass
                    try:
                        lock_fd.close()
                    except Exception:
                        pass
            
    except Exception as e:
        print(f"CRITICAL ERROR: Failed to persist product changes to JSON: {e}")

    if trigger_revalidation:
        _trigger_frontend_revalidation_async()


router = APIRouter()

@router.get("")
async def get_products(
    q: Optional[str] = None,
    category: Optional[str] = None,
    min_price: Optional[float] = None,
    max_price: Optional[float] = None,
    db: AsyncSession = Depends(get_db)
):
    return await catalog.get_products_service(db, q, category, min_price, max_price)

@router.get("/{product_id}")
async def get_product(
    product_id: int,
    db: AsyncSession = Depends(get_db)
):
    product = await catalog.get_product_by_id_service(db, product_id)
    if not product:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Product not found")
    return product

@router.post("/validate", response_model=schemas.InventoryValidationResponse)
async def validate_inventory(
    request: Request,
    validation_request: schemas.InventoryValidationRequest,
    db: AsyncSession = Depends(get_db)
):
    """
    Validates multiple products' inventory and returns canonical pricing.
    Bypasses caching to ensure real-time accuracy.
    """
    ip = get_client_ip(request)
    if not await check_rate_limit(ip, "inventory_validate", limit=60, period=60):
        from fastapi import HTTPException
        raise HTTPException(status_code=429, detail="Too many validation requests. Please try again later.")

    items_data = [item.model_dump() for item in validation_request.items]
    return await catalog.validate_inventory_service(db, items_data)


@router.post("/reserve", response_model=schemas.StockReservationResponse)
async def reserve_inventory(
    request: Request,
    payload: schemas.StockReservationRequest,
    db: AsyncSession = Depends(get_db),
):
    from fastapi import HTTPException
    if os.environ.get("REVALIDATE_SECRET", "").strip() and not _has_valid_internal_reserve_key(request):
        raise HTTPException(status_code=403, detail="Internal checkout gateway key required.")
    ip = get_client_ip(request)
    if not await check_rate_limit(ip, "inventory_reserve", limit=40, period=300):
        raise HTTPException(status_code=429, detail="Too many checkout reservation attempts. Please wait a moment or call (808) 488-1111.")
    items_data = [item.model_dump() for item in payload.items]
    res = await catalog.reserve_inventory_service(
        db,
        items_data,
        hold_minutes=payload.hold_minutes,
        customer_email=payload.customer_email,
    )
    if not res["valid"]:
        from fastapi.responses import JSONResponse
        return JSONResponse(status_code=409, content=res)
    _trigger_frontend_revalidation_async()
    return res


@router.post("/bind-reservation")
async def bind_reservation(
    request: Request,
    payload: schemas.ReservationBindRequest,
    db: AsyncSession = Depends(get_db),
):
    from fastapi import HTTPException
    if os.environ.get("REVALIDATE_SECRET", "").strip() and not _has_valid_internal_reserve_key(request):
        raise HTTPException(status_code=403, detail="Internal checkout gateway key required.")
    ip = get_client_ip(request)
    if not await check_rate_limit(ip, "inventory_bind", limit=60, period=300):
        raise HTTPException(status_code=429, detail="Too many reservation bind attempts. Please wait a moment.")
    ok = await catalog.bind_reservation_session_service(db, payload.reservation_id, payload.stripe_session_id)
    return {"bound": ok}


@router.post("/release-reservation")
async def release_reservation(
    request: Request,
    response: Response,
    payload: schemas.ReservationReleaseRequest,
    db: AsyncSession = Depends(get_db),
):
    from fastapi import HTTPException
    ip = get_client_ip(request)
    if not await check_rate_limit(ip, "inventory_release", limit=60, period=300):
        raise HTTPException(status_code=429, detail="Too many reservation release attempts. Please wait a moment.")
    is_internal = _has_valid_internal_reserve_key(request)
    import re
    cookie_rsv = (request.cookies.get("ahac_checkout_hold") or "").strip().upper()
    clean_rsv = (payload.reservation_id or cookie_rsv or "").strip().upper()
    if not is_internal and not re.match(r"^RSV-[A-Z0-9]{4,32}$", clean_rsv):
        raise HTTPException(status_code=400, detail="Valid reservation_id is required.")
    effective_rsv = clean_rsv or None
    effective_cs = payload.stripe_session_id if is_internal else None
    bound_session_id = await catalog.get_active_reservation_stripe_session_service(
        db,
        reservation_id=effective_rsv,
        stripe_session_id=effective_cs,
    )
    # Always verify Stripe session unpaid before releasing any bound session so bfcache pageshow / cross-tab returns
    # can NEVER release an already-paid 1-unit SKU while its detached webhook is still fetching line items.
    if (payload.check_stripe_unpaid or not is_internal) and bound_session_id and os.environ.get("STRIPE_SECRET_KEY", "").strip():
        try:
            import stripe
            stripe.api_key = os.environ.get("STRIPE_SECRET_KEY", "").strip()
            stripe.max_network_retries = 2
            sess_obj = await asyncio.to_thread(stripe.checkout.Session.retrieve, bound_session_id)
            if getattr(sess_obj, "payment_status", None) == "paid" or getattr(sess_obj, "status", None) == "complete":
                await catalog.release_reservation_service(
                    db,
                    reservation_id=effective_rsv,
                    stripe_session_id=bound_session_id,
                    new_status="CONSUMED",
                )
                return {"released": 0, "already_paid": True, "stripe_session_id": None}
        except Exception as stripe_err:
            err_cls = type(stripe_err).__name__
            if not is_internal and err_cls != "InvalidRequestError":
                return {"released": 0, "stripe_session_id": None}
            if payload.check_stripe_unpaid and err_cls != "InvalidRequestError":
                return {"released": 0, "stripe_session_id": None}
    released = await catalog.release_reservation_service(
        db,
        reservation_id=effective_rsv,
        stripe_session_id=effective_cs,
    )
    if released and int(released) > 0:
        if not is_internal and cookie_rsv and cookie_rsv == clean_rsv:
            response.delete_cookie("ahac_checkout_hold", path="/")
        _trigger_frontend_revalidation_async()
    return {
        "released": released,
        "stripe_session_id": bound_session_id if (is_internal and released and int(released) > 0) else None,
    }

@router.post("", dependencies=[Depends(verify_admin_token)])
async def create_product(
    request: Request,
    product: schemas.ProductCreate,
    db: AsyncSession = Depends(get_db)
):
    raw_data = product.model_dump()
    new_product = await catalog.create_product_service(db, raw_data)
    product_dict = serialize_product_seed_dict(new_product)
    persist_product_changes(product_dict)
    
    try:
        from routers.dev_os import log_dev_os_audit
        await log_dev_os_audit(db, action="CATALOG_PRODUCT_CREATE", details={"product_id": new_product.id, "name": new_product.name}, ip=get_client_ip(request))
    except Exception:
        pass

    return product_dict

@router.put("/{product_id}", dependencies=[Depends(verify_admin_token)])
async def update_product(
    product_id: int,
    product_update: schemas.ProductUpdate,
    request: Request,
    db: AsyncSession = Depends(get_db)
):
    from fastapi import HTTPException
    try:
        raw_updates = product_update.model_dump(exclude_unset=True)
        update_data = {
            k: v for k, v in raw_updates.items()
            if not (k in NON_NULLABLE_PRODUCT_FIELDS and v is None)
        }
        
        updated_product = await catalog.update_product_service(db, product_id, update_data)
        if not updated_product:
            raise HTTPException(status_code=404, detail="Product not found")
            
        product_dict = serialize_product_seed_dict(updated_product)
        persist_product_changes(product_dict)
        product_dict["reserved_stock"] = int(getattr(updated_product, "reserved_stock", 0) or 0)
        product_dict["sellable_stock"] = int(getattr(updated_product, "sellable_stock", updated_product.stock) or 0)
        
        try:
            from routers.dev_os import log_dev_os_audit
            await log_dev_os_audit(db, action="CATALOG_PRODUCT_UPDATE", details={"product_id": updated_product.id, "name": updated_product.name}, ip=get_client_ip(request))
        except Exception:
            pass

        return product_dict
    except HTTPException:
        raise
    except Exception as e:
        import traceback
        traceback.print_exc()
        print(f"CRITICAL API FAILURE IN UPDATE_PRODUCT: {e}")
        raise HTTPException(status_code=500, detail="Internal server error updating product")

@router.delete("/{product_id}", dependencies=[Depends(verify_admin_token)])
async def delete_product(
    product_id: int,
    request: Request,
    db: AsyncSession = Depends(get_db)
):
    success = await catalog.delete_product_service(db, product_id)
    if not success:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Product not found")

    # Persist deletion
    persist_product_changes({'id': product_id}, action='delete')
    
    try:
        from routers.dev_os import log_dev_os_audit
        await log_dev_os_audit(db, action="CATALOG_PRODUCT_DELETE", details={"product_id": product_id}, ip=get_client_ip(request))
    except Exception:
        pass

    return {"status": "success"}
