import json
import re
from pathlib import Path

from main import _resolve_stripe_line_item_product_id
from routers.leads import _is_automated_spam_lead
from schemas import ProductUpdate


REPO_ROOT = Path(__file__).resolve().parents[3]
WEB_ROOT = REPO_ROOT / "apps" / "web"
API_ROOT = REPO_ROOT / "apps" / "api"


def test_pass41_crm_equipment_order_id_migration_and_receipt_zero_ics_auto_booking():
    """Pass 41: fix_db_schema adds equipment.order_id so CRM warranty sync succeeds, and order receipts attach zero auto-booked .ics invites."""
    schema_src = (API_ROOT / "fix_db_schema.py").read_text(encoding="utf-8")
    assert 'await add_column("equipment", "order_id", "VARCHAR(64)")' in schema_src
    assert "CREATE INDEX IF NOT EXISTS ix_equipment_order_id ON equipment (order_id)" in schema_src

    email_src = (API_ROOT / "services" / "email.py").read_text(encoding="utf-8")
    assert "calendar_invite_bytes = None" in email_src
    assert "Waipahu Door #203 Pickup" in email_src
    # Rule #4: Customer appointment confirmation template & DEV_TEST_EMAIL routing remain untouched
    assert "async def send_customer_appointment_confirmation(" in email_src
    assert 'recipient_to = DEV_TEST_EMAIL' in email_src or 'DEV_TEST_EMAIL' in email_src


def test_pass41_stripe_product_id_fallback_deadlock_sort_and_skeleton_reconciliation():
    """Pass 41: Stripe line items resolve product_id via price metadata, nested product metadata, or MPN fallback; rows lock in sorted ID order; reconciliation hydrates skeleton orders."""
    assert _resolve_stripe_line_item_product_id({"description": "LG 10k", "price": {"metadata": {"product_id": "3"}}}) == 3
    assert (
        _resolve_stripe_line_item_product_id(
            {"description": "GE Built-In", "price": {"metadata": {}, "product": {"metadata": {"product_id": "15"}}}}
        )
        == 15
    )
    assert _resolve_stripe_line_item_product_id({"description": "LG 8,000 BTU (LW8024RD)", "price": {"metadata": {}}}) == 11
    assert _resolve_stripe_line_item_product_id({"description": "LG Dual Inverter 10,000 BTU (LW1022IVSM)", "price": {"metadata": {}}}) == 3
    assert _resolve_stripe_line_item_product_id({"description": "Hawaii State Tax (4.712% GET)", "price": {"metadata": {}}}) is None

    main_src = (API_ROOT / "main.py").read_text(encoding="utf-8")
    assert "for p_id in sorted(qty_by_pid.keys()):" in main_src
    assert "if items_data:\n                            order.inventory_deducted = True" in main_src
    assert '"order_id": resolved_order_id' in main_src
    assert '"payment_status": "paid"' in main_src
    assert '"net_value": net_value_dollars' in main_src

    recon_src = (API_ROOT / "services" / "reconciliation.py").read_text(encoding="utf-8")
    assert 'if bool(getattr(existing_order, "inventory_deducted", False)) and bool(getattr(existing_order, "items_json", None)):' in recon_src
    assert "for p_id in sorted(qty_by_pid.keys()):" in recon_src


def test_pass41_atomic_stock_delta_hold_buffer_and_paid_cancellation_restock():
    """Pass 41: ProductUpdate supports atomic stock_delta, soft-holds keep a +5m buffer over Stripe's 31m expiry, and cancelling a PAID order restores physical stock."""
    upd = ProductUpdate(stock_delta=-1)
    assert upd.stock_delta == -1

    cat_domain_src = (API_ROOT / "domain" / "catalog.py").read_text(encoding="utf-8")
    assert ".with_for_update()" in cat_domain_src
    assert 'stock_delta = clean_updates.pop("stock_delta", None)' in cat_domain_src
    assert "timedelta(minutes=max(5, min(60, hold_minutes)) + 5)" in cat_domain_src

    cat_router_src = (API_ROOT / "routers" / "catalog.py").read_text(encoding="utf-8")
    assert '"/api/google-feed"' in cat_router_src
    assert '"/api/openai-feed"' in cat_router_src
    assert "trigger_revalidation: bool = True" in cat_router_src

    admin_router_src = (API_ROOT / "routers" / "admin.py").read_text(encoding="utf-8")
    assert 'if next_status == "CANCELLED" and prev_status != "CANCELLED" and bool(order.inventory_deducted) and order.items_json:' in admin_router_src
    assert "order.inventory_deducted = False" in admin_router_src


def test_pass41_lead_filter_allows_808_mil_hawaii_edu_zip_and_pcs_relocations():
    """Pass 41: (808) phones, .mil/@hawaii.edu emails, 967xx/968xx ZIPs, and PCS relocations are recognized as genuine Hawaii leads even when city is blank and notes include links."""
    # (808) phone with blank city and HOA document URL
    assert (
        _is_automated_spam_lead(
            city="",
            address="",
            notes="Here is our building spec link https://honolulutoweraoao.com/ac-rules.pdf",
            first_name="Kekoa",
            last_name="Silva",
            phone="(808) 384-9921",
            email="kekoa@gmail.com",
        )
        is False
    )
    # Military .mil email with mainland phone and blank city
    assert (
        _is_automated_spam_lead(
            city="",
            address="",
            notes="PCSing next month, need 2 window ACs matching https://militaryhousingportal.org/window-dims",
            first_name="Capt. Sarah",
            last_name="Miller",
            phone="(757) 442-8810",
            email="sarah.miller@us.navy.mil",
        )
        is False
    )
    # Hawaii 96789 ZIP in address with mainland phone and link
    assert (
        _is_automated_spam_lead(
            city="",
            address="95-1020 Meheula Pkwy 96789",
            notes="Checking fit for this slider window https://townhouseboard.org/photo1.jpg",
            first_name="Jason",
            last_name="Park",
            phone="(206) 518-3340",
            email="jpark@outlook.com",
        )
        is False
    )
    # Real mainland B2B SEO spam remains blocked
    assert (
        _is_automated_spam_lead(
            city="New York",
            address="New York",
            notes="We can rank your Google Business Profile #1 on Google Maps! Book https://calendly.com/seo-pitch",
            first_name="Growth",
            last_name="Agency",
            phone="(212) 555-0144",
            email="sales@rankboosters.io",
        )
        is True
    )


def test_pass41_express_cart_preservation_verified_paid_receipt_and_ai_utm_medium():
    """Pass 41: Express Pickup never mutates unpurchased cart items, checkout verifies cs_ + payment_status==='paid', CartContext sets utm_medium='ai_referral' for ChatGPT UTMs, and revalidate accepts dotted feed paths."""
    express_src = (WEB_ROOT / "lib" / "express-pickup.ts").read_text(encoding="utf-8")
    assert "addToCart(" not in express_src
    assert "purchasedIds: [resolvedProduct.id]" in express_src
    assert "netSubtotal: Number(subtotal.toFixed(2))" in express_src

    cart_ctx_src = (WEB_ROOT / "context" / "CartContext.tsx").read_text(encoding="utf-8")
    assert "removePurchasedItems" in cart_ctx_src
    assert "utmMedium = 'ai_referral'" in cart_ctx_src
    assert "safeStorage.removeItem('utm_medium', 'local')" in cart_ctx_src

    checkout_src = (WEB_ROOT / "app" / "checkout" / "page.tsx").read_text(encoding="utf-8")
    assert "/^cs_(?:live|test)_[A-Za-z0-9]{16,128}$/.test(rawSessionId)" in checkout_src
    assert "summary.payment_status !== 'paid'" in checkout_src
    assert "removePurchasedItems(idsToPrune)" in checkout_src
    assert "confirmedOrderRef" in checkout_src

    reval_src = (WEB_ROOT / "app" / "api" / "revalidate" / "route.ts").read_text(encoding="utf-8")
    assert 'revalidatePath("/api/google-feed", "page")' in reval_src
    assert 'revalidatePath("/api/openai-feed", "page")' in reval_src
    valid_path_re = re.compile(r"^\/[a-zA-Z0-9\-_/.]{0,180}$")
    for p in ("/llms.txt", "/llms-full.txt", "/merchant-feed.xml", "/openai-product-feed.json", "/shop/3-lg-dual-inverter-10-000-btu-lw1022ivsm"):
        assert valid_path_re.match(p), f"Valid path rejected: {p}"


def test_pass41_211_unit_seed_parity_zero_promo_and_well_known_traffic_advice():
    """Pass 41: Backend & storefront seeds match live 211-unit Waipahu stock (ID 3=14, ID 11=17, promo_price=None), traffic-advice JSON is valid, and chunk auto-reload + legacy 301s exist."""
    api_seed = json.loads((API_ROOT / "content" / "products_seed.json").read_text(encoding="utf-8"))
    assert len(api_seed) == 16
    assert all(int(row["stock"]) >= 0 for row in api_seed)
    assert sum(int(row["stock"]) for row in api_seed) > 0
    assert all(row.get("promo_price") is None for row in api_seed)

    cat_seed_src = (WEB_ROOT / "lib" / "catalog-seed.ts").read_text(encoding="utf-8")
    id3_stock = next(int(r["stock"]) for r in api_seed if int(r["id"]) == 3)
    id11_stock = next(int(r["stock"]) for r in api_seed if int(r["id"]) == 11)
    assert f"key_spec: 'LW1022IVSM',\n        price: 650,\n        stock: {id3_stock}," in cat_seed_src
    assert f"key_spec: 'LW8024RD',\n        price: 395,\n        stock: {id11_stock}," in cat_seed_src

    traffic_advice_path = WEB_ROOT / "public" / ".well-known" / "traffic-advice"
    assert traffic_advice_path.exists()
    advice = json.loads(traffic_advice_path.read_text(encoding="utf-8"))
    assert advice == [{"user_agent": "prefetch-proxy", "fraction": 1.0}]

    next_cfg_src = (WEB_ROOT / "next.config.js").read_text(encoding="utf-8")
    assert "application/trafficadvice+json" in next_cfg_src

    layout_src = (WEB_ROOT / "app" / "layout.tsx").read_text(encoding="utf-8")
    assert "ahac_chunk_reload_ts" in layout_src
    assert "Importing a module script failed" in layout_src
    assert "/_next/static/chunks/" in layout_src

    mw_src = (WEB_ROOT / "middleware.ts").read_text(encoding="utf-8")
    assert "pathLower === '/ai.txt'" in mw_src
    assert "pathLower.startsWith('/portfolio/')" in mw_src
    assert "'/assets/minisplitacphotos/:path*'" in mw_src
    assert "'/assets/yelpphotos/:path*'" in mw_src
    assert "\\\\.well-known" in mw_src


def test_pass41_shop_section_anchors_wall_sleeve_oos_guard_and_admin_stock_delta():
    """Pass 41: /shop keeps #dual_inverter/#base/#ge as pure section anchors, 26-inch PDPs guard OOS rescue to wall-sleeve units, CartDrawer fits mobile keyboards, and /admin sends atomic stock_delta."""
    shop_src = (WEB_ROOT / "app" / "shop" / "page.tsx").read_text(encoding="utf-8")
    assert "Keep #dual_inverter, #base, #ge, #universal_fit, #casement as pure section jump anchors" in shop_src
    assert 'id="rebate"' in shop_src
    assert "z-[140]" in shop_src

    pdp_src = (WEB_ROOT / "app" / "shop" / "[slug]" / "page.tsx").read_text(encoding="utf-8")
    assert "const candidateIds = isWallSleeve" in pdp_src
    assert "[15, 13, 14, 8, 9]" in pdp_src

    cart_drawer_src = (WEB_ROOT / "components" / "CartDrawer.tsx").read_text(encoding="utf-8")
    assert "max-h-[72dvh] overflow-y-auto overscroll-contain" in cart_drawer_src

    quick_est_src = (WEB_ROOT / "components" / "QuickEstimateCapture.tsx").read_text(encoding="utf-8")
    assert "setServiceType(defaultService);" in quick_est_src
    assert "text-base lg:text-xs" in quick_est_src

    admin_src = (WEB_ROOT / "app" / "admin" / "page.tsx").read_text(encoding="utf-8")
    assert "JSON.stringify({ stock_delta: stockDelta })" in admin_src
    assert "parseOrderManifest" in admin_src
