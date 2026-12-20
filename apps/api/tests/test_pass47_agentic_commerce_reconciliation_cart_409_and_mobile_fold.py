from pathlib import Path
from unittest.mock import AsyncMock

import pytest

from domain.catalog import release_reservation_service
from routers.leads import _is_automated_spam_lead
from services import email as email_service


REPO_ROOT = Path(__file__).resolve().parents[3]
WEB_ROOT = REPO_ROOT / "apps" / "web"
API_ROOT = REPO_ROOT / "apps" / "api"


@pytest.mark.asyncio
async def test_pass47_reconciliation_cancelled_order_shield_collision_fix_and_dual_key_release():
    """Pass 47: reconciliation.py skips CANCELLED/REFUNDED orders and queries exact stripe_pid first; admin.py symmetrically re-deducts stock; release_reservation_service supports EXPIRED->CONSUMED & dual-key OR."""
    reconcile_src = (API_ROOT / "services" / "reconciliation.py").read_text(encoding="utf-8")
    admin_src = (API_ROOT / "routers" / "admin.py").read_text(encoding="utf-8")
    catalog_router_src = (API_ROOT / "routers" / "catalog.py").read_text(encoding="utf-8")
    main_src = (API_ROOT / "main.py").read_text(encoding="utf-8")
    preorders_src = (API_ROOT / "routers" / "preorders.py").read_text(encoding="utf-8")
    crm_bridge_src = (API_ROOT / "services" / "crm_bridge.py").read_text(encoding="utf-8")

    # Never resurrect admin-cancelled or refunded orders
    assert 'in ("CANCELLED", "REFUNDED")' in reconcile_src
    assert ".order_by(case((models.Order.stripe_pid == stripe_pid, 0), else_=1))" in reconcile_src
    assert "candidate_id_collided = True" in reconcile_src
    assert "stripe.max_network_retries = 2" in reconcile_src
    assert 'elif prev_status == "CANCELLED" and next_status in ("PAID", "SHIPPED", "DELIVERED")' in admin_src

    # Internal release-reservation with check_stripe_unpaid=True also fails closed on transient Stripe errors
    assert 'if payload.check_stripe_unpaid and err_cls != "InvalidRequestError":' in catalog_router_src
    assert '{"path": "/shop/[slug]", "type": "layout"}' in catalog_router_src

    # Async payment webhook guards, items_summary fallback, non-storefront checkout-summary block, and cookie expiry
    assert "checkout.session.async_payment_succeeded" in main_src
    assert "checkout.session.async_payment_failed" in main_src
    assert "if not items_data and metadata.get('items_summary'):" in main_src
    assert 'response.delete_cookie("ahac_checkout_hold", path="/")' in main_src
    assert "checkout.session.async_payment_succeeded" in preorders_src
    assert "pg_advisory_xact_lock(hashtext(:lk))" in crm_bridge_src

    # Dual-key OR & EXPIRED -> CONSUMED transition
    mock_db = AsyncMock()
    mock_res = AsyncMock()
    mock_res.rowcount = 1
    mock_db.execute.return_value = mock_res
    consumed_rows = await release_reservation_service(
        mock_db,
        reservation_id="RSV-PASS47DUAL",
        stripe_session_id="cs_live_pass47",
        new_status="CONSUMED",
        commit=False,
    )
    assert consumed_rows == 1


def test_pass47_lead_filter_quickshop_holds_autofill_rescue_7digit_local_and_spam_attribution_block(monkeypatch):
    """Pass 47: QuickShop/Homepage 2-field holds, 7-digit Oahu phones, and relocating/off-island condo autofills pass, while headless bots cannot abuse [Attribution:] to smuggle external spam URLs."""
    monkeypatch.setattr(email_service, "IS_STAGING", False)

    # 1. Pass 46/47 QuickShop & Homepage 2-field hold bars pass even if browser autofilled mainland city and no MPN/attribution
    for hold_note in (
        "QuickShop Pickup Hold ($0 Upfront) for LG Window AC Unit ($650) [Page City: Honolulu]",
        "Homepage Pickup Hold ($0 Upfront) for GE Built-In Wall Unit ($1,000)",
        "[Checkout Paused Rescue — Waipahu Pickup Hold] Units: 1x Window AC",
    ):
        assert (
            _is_automated_spam_lead(
                city="San Diego",
                address="Oahu, HI",
                notes=hold_note,
                first_name="Koa",
                last_name="Customer",
                phone="(619) 334-8899",
                email="koa@icloud.com",
            )
            is False
        )

    # 2. Relocating / off-island Honolulu condo owner on /contact with canonical Window AC service, blank notes, and autofilled mainland city
    assert (
        _is_automated_spam_lead(
            city="Seattle",
            address="Oahu, HI",
            notes="No additional notes provided.",
            first_name="Jennifer",
            last_name="Park",
            phone="(206) 441-7722",
            email="jpark@gmail.com",
            service_type="Window AC Installation",
        )
        is False
    )

    # 3. Local kupuna with 7-digit Oahu number + Honolulu city
    assert (
        _is_automated_spam_lead(
            city="Honolulu",
            address="Honolulu, HI",
            notes="Need GE window unit cleaning: https://www.homedepot.com/p/GE-Window-AC/123",
            first_name="Kenneth",
            last_name="Oshiro",
            phone="488-7766",
            email="",
            service_type="Window AC Deep Cleaning",
        )
        is False
    )

    # 4. Headless Playwright B2B spam bot with [Attribution: Landing=/contact], New York city, and unapproved external URL MUST still be blocked!
    assert (
        _is_automated_spam_lead(
            city="New York",
            address="New York, NY",
            notes="Check our agency portal https://shady-growth-leads.io/demo | [Attribution: Landing=/contact]",
            first_name="Mark",
            last_name="Outreach",
            phone="(212) 444-8899",
            email="mark@shady-growth-leads.io",
            service_type="Window AC Installation",
        )
        is True
    )

    # Standing Rule #4: Customer confirmation template & DEV_TEST_EMAIL untouched
    email_src = (API_ROOT / "services" / "email.py").read_text(encoding="utf-8")
    assert "def send_customer_appointment_confirmation(" in email_src
    assert "target_customer_email = DEV_TEST_EMAIL" in email_src


def test_pass47_agentic_commerce_ucp_products_json_legacy_image_rewrites_and_sitemap_redirects():
    """Pass 47: /.well-known/ucp, /.well-known/ai-catalog.json, /products.json, legacy /_next/image WebP rewrites, and /sitemap_index.xml 301s are wired end-to-end."""
    next_cfg = (WEB_ROOT / "next.config.js").read_text(encoding="utf-8")
    mw_src = (WEB_ROOT / "middleware.ts").read_text(encoding="utf-8")
    robots_src = (WEB_ROOT / "app" / "robots.ts").read_text(encoding="utf-8")
    ucp_src = (WEB_ROOT / "app" / "api" / "ucp" / "route.ts").read_text(encoding="utf-8")
    products_json_src = (WEB_ROOT / "app" / "api" / "products-json" / "route.ts").read_text(encoding="utf-8")
    openai_src = (WEB_ROOT / "app" / "api" / "openai-feed" / "route.ts").read_text(encoding="utf-8")
    gmc_src = (WEB_ROOT / "app" / "api" / "google-feed" / "route.ts").read_text(encoding="utf-8")
    reviews_feed_src = (WEB_ROOT / "app" / "api" / "google-reviews-feed" / "route.ts").read_text(encoding="utf-8")

    # Legacy /_next/image 400 prevention + Agentic Commerce rewrites + legacy sitemap 301s
    assert "/assets/(?:yelpphotos|minisplitacphotos)/.*" in next_cfg
    assert ".*logo\\\\.svg(?:\\\\?.*)?" in next_cfg
    assert "source: '/.well-known/ai-catalog.json'" in next_cfg
    assert "source: '/.well-known/ucp'" in next_cfg
    assert "source: '/products.json'" in next_cfg
    assert "source: '/sitemap_index.xml'" in next_cfg
    assert "source: '/sitemap-index.xml'" in next_cfg
    assert "source: '/sitemap_products_1.xml'" in next_cfg

    # Zero-staleness /shop & feed headers + robots allowlist
    assert "const isShopInventoryRoute = pathLower === '/shop' || pathLower.startsWith('/shop/');" in mw_src
    assert "'private, no-cache, no-store, max-age=0, must-revalidate'" in mw_src
    assert "'/.well-known/ucp'" in robots_src
    assert "'/products.json'" in robots_src

    # UCP & Shopify-compatible /products.json + direct 1-click checkout_url in OpenAI feed
    assert "Universal-Commerce-Protocol" in ucp_src
    assert "direct_pickup_checkout_url_template" in ucp_src
    assert "request.nextUrl.searchParams.get('limit')" in products_json_src
    assert "checkout_url:" in openai_src
    assert "'public, max-age=0, s-maxage=0, must-revalidate'" in openai_src
    assert "'public, max-age=0, s-maxage=0, must-revalidate'" in gmc_src
    assert "lgInStockWindowPool = [1, 3, 4, 5, 6, 7, 8, 9, 11, 12]" in reviews_feed_src


def test_pass47_cart_409_recovery_115v_sizing_bridge_mobile_fold_and_rab26a_schema():
    """Pass 47: CartDrawer/CheckoutForm/express-pickup broadcast live 409 conflicts, CartDrawer eliminates ghost $52.36 OOS fee & partial-stock false 'Sold Out', /sizing bridges >15.5k BTU to 14k 115V, key funnels elevate forms/models above fold, and RAB26A JSON-LD omits AC dB/CEER."""
    live_inv = (WEB_ROOT / "lib" / "use-live-inventory.ts").read_text(encoding="utf-8")
    express_src = (WEB_ROOT / "lib" / "express-pickup.ts").read_text(encoding="utf-8")
    cart_drawer = (WEB_ROOT / "components" / "CartDrawer.tsx").read_text(encoding="utf-8")
    checkout_form = (WEB_ROOT / "components" / "CheckoutForm.tsx").read_text(encoding="utf-8")
    wizard_src = (WEB_ROOT / "components" / "ACSelectorWizard.tsx").read_text(encoding="utf-8")
    tracking_src = (WEB_ROOT / "lib" / "tracking.ts").read_text(encoding="utf-8")
    tracked_phone = (WEB_ROOT / "components" / "TrackedPhoneLink.tsx").read_text(encoding="utf-8")
    pdp_layout = (WEB_ROOT / "app" / "shop" / "[slug]" / "layout.tsx").read_text(encoding="utf-8")

    assert "export function broadcastLiveInventoryRefresh(" in live_inv
    assert "export function formatOutOfStockConflict(" in live_inv
    assert "broadcastLiveInventoryRefresh();" in express_src
    assert "const expressDeliveryFee = hasPayableItems && fulfillmentMode === 'delivery' ? 50 : 0;" in cart_drawer
    assert "const isExcessQtyItem = itemSellable > 0 && item.quantity > itemSellable;" in cart_drawer
    assert "Hawaii Energy Cash Rebate Form Included" in cart_drawer
    assert 'role="alert"' in checkout_form
    assert "Call (808) 488-1111" in checkout_form

    # /sizing 115V living-room outlet bridge (>15,500 BTU -> ID 5 LW1522FVSM 14k 115V)
    assert "Only Have a Regular 115V / 15-Amp Household Outlet?" in wizard_src
    assert "14k 115V Express Pickup" in wizard_src

    # 30-day multi-session AI attribution + deduplicated click_to_call
    assert "safeStorage.setItem(AI_SOURCE_STORAGE_KEY, engine, 'local');" in tracking_src
    assert "trackFunnelEvent('click_to_call'" in tracked_phone

    # Mobile 375x812 above-the-fold ordering across key funnels
    install_src = (WEB_ROOT / "app" / "window-ac-installation" / "page.tsx").read_text(encoding="utf-8")
    assert install_src.index('id="booking_form"') < install_src.index("Custom Jalousie Slat Retrofits")

    quiet_src = (WEB_ROOT / "app" / "quiet-bedroom-window-ac-oahu" / "page.tsx").read_text(encoding="utf-8")
    assert quiet_src.index('id="quiet-bedroom-models"') < quiet_src.index("ACOUSTIC SPECTRUM COMPARISON")

    rebate_src = (WEB_ROOT / "app" / "hawaii-energy-rebate" / "page.tsx").read_text(encoding="utf-8")
    assert rebate_src.index('id="qualifying-models-grid"') < rebate_src.index("How to Claim Your $45 Rebate Check")

    cvr_src = (WEB_ROOT / "app" / "clean-vs-replace-window-ac" / "page.tsx").read_text(encoding="utf-8")
    assert cvr_src.index("<QuickEstimateCapture") < cvr_src.index("Head-to-Head Comparison Matrix Table")

    # RAB26A steel sleeve JSON-LD purity
    assert "product.id !== 16 && (product.btu || 0) > 0" in pdp_layout
    assert "mergeWithCanonicalSeed(data)" in pdp_layout
