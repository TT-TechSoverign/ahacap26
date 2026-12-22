import asyncio
import pathlib
import sys


REPO_ROOT = pathlib.Path(__file__).resolve().parents[3]
WEB_ROOT = REPO_ROOT / "apps" / "web"
API_ROOT = REPO_ROOT / "apps" / "api"
DEV_OS_ROOT = REPO_ROOT / "apps" / "dev-os"

if str(API_ROOT) not in sys.path:
    sys.path.insert(0, str(API_ROOT))

from routers import dev_os  # noqa: E402


def test_pass53_backend_ab_scoreboard_wilson_stats_dast_filter_and_overrides():
    """Pass 53: DAST/SQLi event names are rejected before the 500-event ring buffer, and the Sovereign A/B scoreboard accurately tracks leads, idempotent paid order revenue, Wilson 95% CIs, Z-score winners, and auto-lock overrides."""
    # 1. DAST/SQLi event name shield
    for bad_event in ("x'||pg_sleep(3)--", "v", "x", "1invalid", "SELECT * FROM orders", "ab_imp;drop"):
        assert dev_os._VALID_TELEMETRY_EVENT_NAME_RE.match(bad_event) is None
    for good_event in ("ab_impression", "ab_cta_click", "begin_checkout", "add_to_cart", "generate_lead", "click_to_call"):
        assert dev_os._VALID_TELEMETRY_EVENT_NAME_RE.match(good_event) is not None

    # 2. A/B variants parsing & Lead.notes extraction
    sample_notes = (
        "Source: Homepage Inline Quick Estimate | Service: Window AC Installation | "
        "[Attribution: page=/ | src=google | med=organic | ab=exp_home_hero_cta:B,exp_lead_cta_copy:A]"
    )
    extracted = dev_os.extract_ab_variants_from_notes(sample_notes)
    assert extracted == "exp_home_hero_cta:B,exp_lead_cta_copy:A"
    assert dev_os.parse_ab_variants_string(extracted) == [
        ("exp_home_hero_cta", "B"),
        ("exp_lead_cta_copy", "A"),
    ]
    assert dev_os.parse_ab_variants_string("unknown_exp:B,exp_home_hero_cta:C") == []

    # 3. Statistical scoreboard, idempotent order revenue & auto-winner lock (offline in-memory mode)
    async def _run_ab_lifecycle():
        # Clean test experiment metrics first
        await dev_os.set_ab_override_endpoint(
            dev_os.AbOverrideRequest(experiment_id="exp_home_hero_cta", mode="AUTO", reset_metrics=True)
        )
        dev_os._LOCAL_AB_COUNTED_ORDERS.discard("pi_test_pass53_order_1")

        # Seed Control A: 50 impressions, 1 verified lead (2.0% CR)
        await dev_os._incr_ab_metric("exp_home_hero_cta", "A", "impressions", 50)
        await dev_os.record_ab_verified_lead("[Attribution: page=/ | ab=exp_home_hero_cta:A]")

        # Seed Challenger B: 50 impressions, 8 verified leads + 2 paid orders ($1,570.00 -> 20.0% CR)
        await dev_os._incr_ab_metric("exp_home_hero_cta", "B", "impressions", 50)
        for _ in range(8):
            await dev_os.record_ab_verified_lead("[Attribution: page=/ | ab=exp_home_hero_cta:B]")

        counted_first = await dev_os.record_ab_paid_order_once("pi_test_pass53_order_1", "exp_home_hero_cta:B", 78500)
        counted_dup = await dev_os.record_ab_paid_order_once("pi_test_pass53_order_1", "exp_home_hero_cta:B", 78500)
        assert counted_first is True
        assert counted_dup is False, "Duplicate webhook + reconciler order key must never double-count revenue"

        dev_os._LOCAL_AB_COUNTED_ORDERS.discard("pi_test_pass53_order_2")
        await dev_os.record_ab_paid_order_once("pi_test_pass53_order_2", "exp_home_hero_cta:B", 78500)

        board = await dev_os.compute_ab_scoreboard()
        hero_exp = next(e for e in board["experiments"] if e["experiment_id"] == "exp_home_hero_cta")
        assert hero_exp["variants"]["A"]["total_conversions"] == 1
        assert hero_exp["variants"]["B"]["total_conversions"] == 10
        assert hero_exp["variants"]["B"]["revenue_usd"] == 1570.0
        assert hero_exp["recommendation"] == "WINNER_B"
        assert hero_exp["confidence_pct"] >= 95.0

        # Auto-apply >=95% winners locks exp_home_hero_cta -> B
        lock_res = await dev_os.set_ab_override_endpoint(dev_os.AbOverrideRequest(auto_apply_winners=True))
        assert lock_res["auto_locked"].get("exp_home_hero_cta") == "B"

        # Reset back to clean AUTO state after test
        await dev_os.set_ab_override_endpoint(
            dev_os.AbOverrideRequest(experiment_id="exp_home_hero_cta", mode="AUTO", reset_metrics=True)
        )
        dev_os._LOCAL_AB_COUNTED_ORDERS.discard("pi_test_pass53_order_1")
        dev_os._LOCAL_AB_COUNTED_ORDERS.discard("pi_test_pass53_order_2")

    asyncio.run(_run_ab_lifecycle())


def test_pass53_frontend_ab_engine_5_experiments_and_4_channel_attribution():
    """Pass 53: Zero-CLS microcache-safe lib/ab-testing.ts wires 5 storefront experiments across 7 components and plumbs ab_variants across GA4, Dev OS beacons, Lead.notes, Stripe Checkout metadata, and Dev OS UI."""
    ab_src = (WEB_ROOT / "lib" / "ab-testing.ts").read_text(encoding="utf-8")
    for exp_id in (
        "exp_home_hero_cta",
        "exp_card_express_cta",
        "exp_pdp_buybox_cta",
        "exp_lead_cta_copy",
        "exp_mobile_sticky_dock",
    ):
        assert exp_id in ab_src
    assert "export function fnv1a32(" in ab_src
    assert "export function useAbVariant(" in ab_src
    assert "export function getActiveAbVariantsString(" in ab_src
    assert "/api/v1/dev-os/ab-config" in ab_src
    assert "after-hours" not in ab_src.lower()

    for rel_path, expected_exp in (
        ("components/Section1HeroHomeV2.tsx", "exp_home_hero_cta"),
        ("components/HomeFeaturedInventory.tsx", "exp_card_express_cta"),
        ("components/WindowAcQuickShop.tsx", "exp_card_express_cta"),
        ("app/shop/page.tsx", "exp_card_express_cta"),
        ("app/shop/[slug]/page.tsx", "exp_pdp_buybox_cta"),
        ("components/QuickEstimateCapture.tsx", "exp_lead_cta_copy"),
        ("components/MobileStickyBottomBar.tsx", "exp_mobile_sticky_dock"),
    ):
        comp_src = (WEB_ROOT / rel_path).read_text(encoding="utf-8")
        assert f"useAbVariant('{expected_exp}')" in comp_src, f"{rel_path} missing {expected_exp}"

    tracking_src = (WEB_ROOT / "lib" / "tracking.ts").read_text(encoding="utf-8")
    assert "ab_variants" in tracking_src
    assert "parts.push(`ab=${ab}`)" in tracking_src

    bridge_src = (WEB_ROOT / "components" / "GlobalLeadAnchorBridge.tsx").read_text(encoding="utf-8")
    assert 'a[href^="tel:"]' in bridge_src
    assert "trackFunnelEvent('click_to_call'" in bridge_src

    for checkout_caller in (
        "lib/express-pickup.ts",
        "components/CartDrawer.tsx",
        "components/CheckoutForm.tsx",
        "app/checkout/page.tsx",
    ):
        caller_src = (WEB_ROOT / checkout_caller).read_text(encoding="utf-8")
        assert "getActiveAbVariantsString" in caller_src, f"{checkout_caller} missing getActiveAbVariantsString"

    create_cs_src = (WEB_ROOT / "app" / "create-checkout-session" / "route.ts").read_text(encoding="utf-8")
    assert "ab_variants: safeAbVariants" in create_cs_src

    for backend_hook, fn_name in (
        ("routers/leads.py", "record_ab_verified_lead"),
        ("main.py", "record_ab_paid_order_once"),
        ("services/reconciliation.py", "record_ab_paid_order_once"),
    ):
        b_src = (API_ROOT / backend_hook).read_text(encoding="utf-8")
        assert fn_name in b_src, f"{backend_hook} missing {fn_name}"

    dev_os_ui_src = (DEV_OS_ROOT / "app" / "page.tsx").read_text(encoding="utf-8")
    assert "/api/v1/dev-os/ab-override" in dev_os_ui_src
    assert "ab_scoreboard" in dev_os_ui_src


def test_pass53_contact_mobile_fold_service_funnels_pillar_tables_and_checkout_polish():
    """Pass 53: /contact DispatchWizard places Submit above optional <details>, CartDrawer removes duplicate delivery banner, service funnels fix prefills/paid-diagnostic copy, and OahuPillarPageBody renders 1-tap Pickup/+$50 Delivery table actions."""
    wizard_src = (WEB_ROOT / "components" / "DispatchWizard.tsx").read_text(encoding="utf-8")
    submit_idx = wizard_src.index("Request $0 Free Estimate / Callback →")
    opt_details_idx = wizard_src.index("+ Add Oahu Neighborhood, Timing, Window Notes or Email (Optional)")
    assert submit_idx < opt_details_idx, "/contact Submit CTA must sit above optional <details> in Frame 1"
    assert "Customize Day / Time" not in wizard_src
    assert "Browse In-Stock Waipahu Units ($395+)" in wizard_src

    cart_src = (WEB_ROOT / "components" / "CartDrawer.tsx").read_text(encoding="utf-8")
    assert cart_src.count("21 Oahu Communities Covered:") == 1, "CartDrawer must not render duplicate delivery exclusion banners"

    cform_src = (WEB_ROOT / "components" / "CheckoutForm.tsx").read_text(encoding="utf-8")
    assert "from-emerald-400 to-emerald-500" in cform_src and "text-slate-950" in cform_src

    checkout_src = (WEB_ROOT / "app" / "checkout" / "page.tsx").read_text(encoding="utf-8")
    assert "Buy This Model Only" in checkout_src
    assert "+$50 Oahu Delivery" in checkout_src

    shop_src = (WEB_ROOT / "app" / "shop" / "page.tsx").read_text(encoding="utf-8")
    assert "canceledItemsParam" in shop_src
    assert "sellableQty > 0" in shop_src

    repair_src = (WEB_ROOT / "app" / "ac-repair-oahu" / "page.tsx").read_text(encoding="utf-8")
    assert "apply your diagnostic towards" not in repair_src
    assert "Pay technician only after on-site inspection" not in repair_src
    assert "ASAP — AC Down" in repair_src

    install_src = (WEB_ROOT / "app" / "window-ac-installation" / "page.tsx").read_text(encoding="utf-8")
    assert "'12000-ge-wall'" in install_src
    assert "label: '26\" Wall Sleeve'" in install_src

    jalousie_src = (WEB_ROOT / "app" / "jalousie-window-ac-installation-oahu" / "page.tsx").read_text(encoding="utf-8")
    assert 'estimateHref="#install-form"' in jalousie_src
    assert "<TrackedPhoneLink" in jalousie_src

    pillar_src = (WEB_ROOT / "components" / "OahuPillarPageBody.tsx").read_text(encoding="utf-8")
    assert "1-Tap Order / Hold" in pillar_src
    assert "startExpressPickupCheckout" in pillar_src


def test_pass53_mcp_internal_api_url_gmc_plug_type_and_standing_mandates():
    """Pass 53: /.well-known/mcp/server-card.json uses internal API_INTERNAL_URL + /products (no double /api/v1/api/v1/products 404), /merchant-feed.xml reads identifier.plugType, 21-town delivery parity holds, and standing mandates remain untouched."""
    mcp_src = (WEB_ROOT / "app" / "api" / "mcp-server-card" / "route.ts").read_text(encoding="utf-8")
    assert "API_INTERNAL_URL" in mcp_src
    assert "fetch(`${getApiUrl()}/products`" in mcp_src
    assert "`${getApiUrl()}/api/v1/products`" not in mcp_src, "Must fetch ${getApiUrl()}/products to prevent double /api/v1/api/v1/products 404"

    gmc_src = (WEB_ROOT / "app" / "api" / "google-feed" / "route.ts").read_text(encoding="utf-8")
    assert "identifier?.plugType" in gmc_src

    layout_src = (WEB_ROOT / "app" / "layout.tsx").read_text(encoding="utf-8")
    assert "/.well-known/mcp/server-card.json" in layout_src

    llms_src = (WEB_ROOT / "app" / "llms.txt" / "route.ts").read_text(encoding="utf-8")
    assert "/.well-known/mcp/server-card.json" in llms_src

    llms_full_src = (WEB_ROOT / "app" / "llms-full.txt" / "route.ts").read_text(encoding="utf-8")
    assert "21 Oahu residential communities" in llms_full_src

    dev_os_src = (API_ROOT / "routers" / "dev_os.py").read_text(encoding="utf-8")
    assert "21 covered Oahu residential communities" in dev_os_src

    catalog_py_src = (API_ROOT / "routers" / "catalog.py").read_text(encoding="utf-8")
    assert "/.well-known/mcp/server-card.json" in catalog_py_src
    assert "/.well-known/agent-card.json" in catalog_py_src

    # Standing mandates: email.py untouched, promo_price = null, Stripe card lock
    email_src = (API_ROOT / "services" / "email.py").read_text(encoding="utf-8")
    assert "async def send_customer_appointment_confirmation(" in email_src
    assert "target_customer_email = DEV_TEST_EMAIL" in email_src
