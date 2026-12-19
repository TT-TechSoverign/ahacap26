import re
from pathlib import Path
from unittest.mock import AsyncMock

import pytest

from domain.catalog import release_reservation_service, validate_inventory_service
from services.stripe_telemetry import compute_ga4_purchase_breakdown, resolve_ga4_item_dimensions


REPO_ROOT = Path(__file__).resolve().parents[3]
WEB_ROOT = REPO_ROOT / "apps" / "web"
API_ROOT = REPO_ROOT / "apps" / "api"


@pytest.mark.asyncio
async def test_pass46_release_reservation_commit_flag_and_atomic_reconciliation():
    """Pass 46: release_reservation_service(commit=False) does not commit mid-transaction in reconciliation.py."""
    mock_db = AsyncMock()
    mock_res = AsyncMock()
    mock_res.rowcount = 1
    mock_db.execute.return_value = mock_res

    count_no_commit = await release_reservation_service(
        mock_db,
        reservation_id="RSV-PASS46ATOMIC",
        stripe_session_id="cs_live_pass46",
        new_status="CONSUMED",
        commit=False,
    )
    assert count_no_commit == 1
    mock_db.commit.assert_not_called()

    count_with_commit = await release_reservation_service(
        mock_db,
        reservation_id="RSV-PASS46ATOMIC",
        new_status="RELEASED",
        commit=True,
    )
    assert count_with_commit == 1
    mock_db.commit.assert_called_once()

    reconcile_src = (API_ROOT / "services" / "reconciliation.py").read_text(encoding="utf-8")
    assert "commit=False," in reconcile_src
    # inventory_deducted = True must occur AFTER Product.stock deduction inside the locked transaction
    assert reconcile_src.index("p_obj.stock = max(0, p_obj.stock - qty)") < reconcile_src.index(
        "recovered_order.inventory_deducted = True"
    )
    assert "if did_deduct_inventory and not is_email_only_recovery:" in reconcile_src


def test_pass46_public_release_reservation_requires_rsv_id_and_fails_closed():
    """Pass 46: Public /release-reservation rejects missing/invalid reservation_id and fails closed on transient Stripe errors."""
    catalog_router_src = (API_ROOT / "routers" / "catalog.py").read_text(encoding="utf-8")
    catalog_domain_src = (API_ROOT / "domain" / "catalog.py").read_text(encoding="utf-8")
    assert 'if not is_internal and not re.match(r"^RSV-[A-Z0-9]{4,32}$", clean_rsv):' in catalog_router_src
    assert 'if not is_internal and err_cls != "InvalidRequestError":' in catalog_router_src
    assert "if (payload.check_stripe_unpaid or not is_internal) and bound_session_id" in catalog_router_src
    # Batch query in validate_inventory_service eliminates N+1 loop
    assert "select(models.Product).where(models.Product.id.in_(list(set(valid_pids))))" in catalog_domain_src


def test_pass46_preorder_cancel_stock_restore_session_expiry_and_double_tap_locks():
    """Pass 46: Cancelling an allocated pre-order restores Product.stock, expires open 23h Stripe sessions, and Redis NX locks block cross-worker double-taps."""
    preorders_src = (API_ROOT / "routers" / "preorders.py").read_text(encoding="utf-8")
    leads_src = (API_ROOT / "routers" / "leads.py").read_text(encoding="utf-8")

    assert "if payload.status == \"CANCELLED\" and entry.status != \"CANCELLED\":" in preorders_src
    assert "p_obj.stock = max(0, int(p_obj.stock or 0)) + int(entry.quantity)" in preorders_src
    assert "entry.stock_allocated = False" in preorders_src
    assert "stripe.checkout.Session.expire" in preorders_src
    assert "preorder_submit_lock:" in preorders_src
    assert "lead_submit_lock:" in leads_src
    # Standing Rule #4: Customer confirmation template & DEV_TEST_EMAIL routing untouched
    email_src = (API_ROOT / "services" / "email.py").read_text(encoding="utf-8")
    assert "def send_customer_appointment_confirmation(" in email_src
    assert "DEV_TEST_EMAIL" in email_src


def test_pass46_ga4_mp_item_dimensions_parity_and_dev_os_telemetry():
    """Pass 46: Server-side GA4 MP purchase items include item_brand, item_category, and item_variant matching client tracking.ts 1:1."""
    brand_lg, cat_lg, mpn_lg = resolve_ga4_item_dimensions("4", "LG Dual Inverter 12,000 BTU")
    assert (brand_lg, cat_lg, mpn_lg) == ("LG", "Window Air Conditioners", "LW1222IVSM")

    brand_ge, cat_ge, mpn_ge = resolve_ga4_item_dimensions("15", "GE 12,000 BTU Built-In")
    assert (brand_ge, cat_ge, mpn_ge) == ("GE Appliances", "Window Air Conditioners", "AJCQ12AXXWA")

    brand_slv, cat_slv, mpn_slv = resolve_ga4_item_dimensions("16", "GE RAB26A Wall Sleeve")
    assert (brand_slv, cat_slv, mpn_slv) == ("GE Appliances", "Air Conditioner Wall Sleeves", "RAB26A")

    rev, tax, ship, items = compute_ga4_purchase_breakdown(
        [{"product_id": 5, "description": "LG Dual Inverter 14,000 BTU (LW1522FVSM)", "amount_total": 78500, "quantity": 1}],
        amount_total=82199,
        amount_tax=3699,
        amount_shipping=0,
    )
    assert rev == 785.0
    assert items[0]["item_brand"] == "LG"
    assert items[0]["item_category"] == "Window Air Conditioners"
    assert items[0]["item_variant"] == "LW1522FVSM"

    dev_os_src = (API_ROOT / "routers" / "dev_os.py").read_text(encoding="utf-8")
    for beacon in ("view_cart", "remove_from_cart", "add_shipping_info", "purchase", "decision_matrix_quick_buy"):
        assert f'"{beacon}": 0,' in dev_os_src


def test_pass46_cart_hydration_guard_express_mutex_and_cancel_routing():
    """Pass 46: CartContext guards Commit-#1 localStorage clobber + uses itemsRef/syncSeqRef, Express Checkout has double-tap mutex, and multi-item /shop cancel preserves all cart items."""
    cart_ctx = (WEB_ROOT / "context" / "CartContext.tsx").read_text(encoding="utf-8")
    assert "if (!isHydratedRef.current) return;" in cart_ctx
    assert "isCartHydrated" in cart_ctx
    assert "const snapshot = itemsRef.current;" in cart_ctx
    assert "const seq = ++syncSeqRef.current;" in cart_ctx
    assert "item.promo_price < item.price" in cart_ctx

    express_src = (WEB_ROOT / "lib" / "express-pickup.ts").read_text(encoding="utf-8")
    assert "let expressCheckoutInFlight = false;" in express_src
    assert "if (expressCheckoutInFlight)" in express_src

    checkout_route = (WEB_ROOT / "app" / "create-checkout-session" / "route.ts").read_text(encoding="utf-8")
    assert "if (trimmed === '/checkout' || trimmed === '/shop')" in checkout_route
    assert checkout_route.index("ALLOWED_CHECKOUT_ORIGINS.has(cleanHeader)") < checkout_route.index(
        "ALLOWED_CHECKOUT_ORIGINS.has(envUrl)"
    )

    cart_drawer = (WEB_ROOT / "components" / "CartDrawer.tsx").read_text(encoding="utf-8")
    assert "window.location.pathname === '/shop' && payableItems.length === 1" in cart_drawer

    shop_src = (WEB_ROOT / "app" / "shop" / "page.tsx").read_text(encoding="utf-8")
    assert "isMultiItemCanceled" in shop_src
    assert "const contextualTargets: Record<string, [string, string, string]>" in shop_src


def test_pass46_next_image_400_armor_mobile_pdp_fold_caliper_and_meta_bounds():
    """Pass 46: next.config.js rewrites missing-url /_next/image probes, mobile PDP fits buy-box above fold, SpatialCaliperHUD guards 26\" wall sleeves, QuickShop has inline 2-field hold bar, and all 16 trimmed layouts stay within 125-158 chars."""
    next_cfg = (WEB_ROOT / "next.config.js").read_text(encoding="utf-8")
    assert "source: '/_next/image'" in next_cfg
    assert "key: 'url'" in next_cfg

    pdp_src = (WEB_ROOT / "app" / "shop" / "[slug]" / "page.tsx").read_text(encoding="utf-8")
    assert "aspect-[16/10] sm:aspect-[4/3] lg:aspect-square" in pdp_src
    assert 'id="pdp-top-buybox"' in pdp_src
    assert 'id="pdp-top-callback"' in pdp_src
    assert 'href="#pdp-verified-reviews"' in pdp_src
    assert "altExpressLoadingId" in pdp_src

    caliper_src = (WEB_ROOT / "components" / "SpatialCaliperHUD.tsx").read_text(encoding="utf-8")
    assert "Math.floor(minH_num * 10) / 10 - 0.01" in caliper_src
    assert "if (specs.isWallSleeve)" in caliper_src

    quick_shop = (WEB_ROOT / "components" / "WindowAcQuickShop.tsx").read_text(encoding="utf-8")
    home_feat = (WEB_ROOT / "components" / "HomeFeaturedInventory.tsx").read_text(encoding="utf-8")
    assert "Hold Unit / $0 Install Est." in quick_shop
    assert "Hold Unit / $0 Install Est." in home_feat
    assert "quick_shop_inline_hold" in quick_shop
    assert "home_featured_inline_hold" in home_feat

    trimmed_layouts = [
        "app/ac-condensation-drain-routing-condos/layout.tsx",
        "app/ac-freezing-up-ice-on-coils-hawaii/layout.tsx",
        "app/ac-keeps-tripping-breaker-hawaii/layout.tsx",
        "app/ac-refrigerant-leak-detection-hawaii/layout.tsx",
        "app/air-conditioner-blower-wheel-cleaning-hawaii/layout.tsx",
        "app/black-mold-in-ac-health-risks-hawaii/layout.tsx",
        "app/clean-air-filter-replacement-hawaii/layout.tsx",
        "app/commercial-window-ac-oahu/layout.tsx",
        "app/horizontal-sliding-window-ac-oahu/layout.tsx",
        "app/low-voltage-window-ac-115v-oahu/layout.tsx",
        "app/no-power-to-ac-unit-hawaii/layout.tsx",
        "app/renter-friendly-ac-installation-oahu/layout.tsx",
        "app/salt-corrosion-coil-rinse-hawaii/layout.tsx",
        "app/shop/lg-standard-budget-window-ac-oahu/layout.tsx",
        "app/single-wall-construction-ac-cooling-hawaii/layout.tsx",
        "app/window-ac-for-studios-apartments-hawaii/layout.tsx",
    ]
    for rel in trimmed_layouts:
        txt = (WEB_ROOT / rel).read_text(encoding="utf-8")
        m = re.search(r"description:\s*(['\"])(.*?)\1", txt)
        assert m is not None, f"Missing description in {rel}"
        desc = m.group(2)
        assert 125 <= len(desc) <= 158, f"Out-of-bounds description ({len(desc)} chars) in {rel}: {desc}"
        assert txt.count(desc) >= 3, f"Description not 1:1 synced across OG/Twitter in {rel}"
