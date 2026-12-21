import pathlib


REPO_ROOT = pathlib.Path(__file__).resolve().parents[3]
WEB_ROOT = REPO_ROOT / "apps" / "web"


def test_pass50_natural_short_slug_301s_transactional_params_and_start_prod_no_cache_armor():
    """Pass 50: Natural short-slug 301s (/install, /cleaning, /repair, /rebate, /pickup, /delivery), transactional query no-store, and start-prod.cjs X-Accel-Expires: 0 armor."""
    mw_src = (WEB_ROOT / "middleware.ts").read_text(encoding="utf-8")
    for short_slug, canonical_target in (
        ("'/install'", "'/window-ac-installation'"),
        ("'/installation'", "'/window-ac-installation'"),
        ("'/cleaning'", "'/ac-cleaning-oahu'"),
        ("'/clean'", "'/ac-cleaning-oahu'"),
        ("'/repair'", "'/ac-repair-oahu'"),
        ("'/diagnostic'", "'/ac-repair-oahu'"),
        ("'/rebate'", "'/hawaii-energy-rebate'"),
        ("'/rebates'", "'/hawaii-energy-rebate'"),
        ("'/pickup'", "'/window-ac-warehouse-pickup-waipahu'"),
        ("'/warehouse'", "'/window-ac-warehouse-pickup-waipahu'"),
        ("'/delivery'", "'/window-ac-delivery-service-oahu'"),
        ("'/warranty'", "'/window-ac-warranty-waipahu'"),
        ("'/jalousie'", "'/jalousie-window-ac-installation-oahu'"),
        ("'/condo'", "'/high-rise-condo-ac-rules-honolulu'"),
    ):
        assert f"{short_slug}: {canonical_target}" in mw_src

    tx_block = mw_src.split("const transactionalParams = [", 1)[1].split("];", 1)[0]
    for param in ("'sku'", "'items'", "'qty'", "'pid'", "'fulfillment'", "'cancelled'"):
        assert param in tx_block

    start_prod_src = (WEB_ROOT / "start-prod.cjs").read_text(encoding="utf-8")
    assert "NO_CACHE_DYNAMIC_URL_RE" in start_prod_src
    assert "this.setHeader('X-Accel-Expires', '0');" in start_prod_src
    assert "res._ahacRawUrl = req.url;" in start_prod_src


def test_pass50_quick_estimate_compact_service_pills_hst_reassurance_checkout_multi_item_and_cart_swaps():
    """Pass 50: QuickEstimateCapture renders compact 1-tap intent pills + HST evening/weekend callback guidance (zero after-hours wording) + /shop bridge; multi-item rescue checkout tracks attribution/409; CartDrawer supports mixed-cart & wall-sleeve swaps."""
    qec_src = (WEB_ROOT / "components" / "QuickEstimateCapture.tsx").read_text(encoding="utf-8")
    assert "hideServiceSelector?: boolean;" in qec_src
    assert "Hold Unit ($0)" in qec_src
    assert "Window AC Install ($0)" in qec_src
    assert "AC Cleaning ($0)" in qec_src
    assert "timeZone: 'Pacific/Honolulu'" in qec_src
    assert "closed for the evening" in qec_src
    assert "Browse In-Stock Waipahu Units ($395+)" in qec_src
    assert "Array.isArray(body?.detail)" in qec_src
    assert "after-hours" not in qec_src.lower()
    assert "after hours" not in qec_src.lower()

    checkout_src = (WEB_ROOT / "app" / "checkout" / "page.tsx").read_text(encoding="utf-8")
    assert "hideServiceSelector" in checkout_src
    assert "const { gaClientId, gaSessionId } = extractGa4SessionIdentifiers();" in checkout_src
    assert "formatOutOfStockConflict(" in checkout_src
    assert "broadcastLiveInventoryRefresh();" in checkout_src

    cart_src = (WEB_ROOT / "components" / "CartDrawer.tsx").read_text(encoding="utf-8")
    assert "const hasOos8kBedroom = items.some((item) => item.id === 2 && getCartItemSellable(item) <= 0);" in cart_src
    assert "const hasOos23kLarge = items.some((item) => item.id === 10 && getCartItemSellable(item) <= 0);" in cart_src
    assert "const oosWallSleeveItem = items.find(" in cart_src
    assert "min-h-[56px] py-2 px-3" in cart_src
    assert "Array.isArray(body?.detail)" in cart_src


def test_pass50_pdp_caliper_live_express_calculator_12k_115v_open_pdp_callback_and_shop_card_inline_hold():
    """Pass 50: PDP mounts ahac:open-pdp-callback & Frame-1 12k same-plug compare strip, SpatialCaliperHUD offers live in-stock 1-tap Express Pickup, ACCalculator restores ID 4 & 14k 115V bridge, and /shop cards open inline 2-field hold forms."""
    pdp_src = (WEB_ROOT / "app" / "shop" / "[slug]" / "page.tsx").read_text(encoding="utf-8")
    assert "window.addEventListener('ahac:open-pdp-callback', handleOpenPdpCallback)" in pdp_src
    assert "(product.id === 4 || product.id === 12)" in pdp_src
    assert "productId={product.id}" in pdp_src

    caliper_src = (WEB_ROOT / "components" / "SpatialCaliperHUD.tsx").read_text(encoding="utf-8")
    assert "startExpressPickupCheckout({" in caliper_src
    assert "fetchLiveCatalogProducts()" in caliper_src
    assert "ahac:open-pdp-callback" in caliper_src
    assert "likely26WallSleeveAlt" in caliper_src
    assert "sms:8084881111" not in caliper_src

    calc_src = (WEB_ROOT / "components" / "ACCalculator.tsx").read_text(encoding="utf-8")
    assert "btu <= 12800" in calc_src
    assert "[4, 5, 3, 12]" in calc_src
    assert ": [15, 9, 14]" in calc_src
    assert "isSubstituteForSoldOutCurrent" in calc_src
    assert "max115vAlternative" in calc_src
    assert "ahac:open-pdp-callback" in calc_src

    nav_src = (WEB_ROOT / "components" / "NavbarV2.tsx").read_text(encoding="utf-8")
    drawer_src = (WEB_ROOT / "components" / "MobileDrawerMenu.tsx").read_text(encoding="utf-8")
    assert "ahac:open-pdp-callback" in nav_src
    assert drawer_src.count("ahac:open-pdp-callback") >= 2

    shop_src = (WEB_ROOT / "app" / "shop" / "page.tsx").read_text(encoding="utf-8")
    assert "cardHoldOpen" in shop_src
    assert "Shop Product Card Inline" in shop_src
    assert "Hold Unit or Ask Window Fit ($0)" in shop_src


def test_pass50_pillar_auto_open_large_room_14k_slider_rebate_reviews_22city_and_symptom_funnels():
    """Pass 50: Service-first OahuPillarPageBody opens callback in Frame 1, large-room adds 14k 115V tab, slider removes wall-sleeve SKUs, rebate prioritizes in-stock models, reviews fixes GPS/Hero CTAs, and 3 symptom pages elevate compact forms."""
    pillar_src = (WEB_ROOT / "components" / "OahuPillarPageBody.tsx").read_text(encoding="utf-8")
    assert "open={isServiceFirstPillar}" in pillar_src

    large_src = (WEB_ROOT / "app" / "shop" / "large-room-window-ac-oahu" / "page.tsx").read_text(encoding="utf-8")
    assert "INITIAL_UNIT_14K" in large_src
    assert "useState<'14k' | '18k' | '23k'>('14k')" in large_src
    assert "V4-12.24.24.pdf" not in large_src
    assert "modelIds={[5, 6, 7, 9]}" in large_src

    slider_src = (WEB_ROOT / "app" / "horizontal-sliding-window-ac-oahu" / "page.tsx").read_text(encoding="utf-8")
    assert "modelIds={[1, 3, 11, 5]}" in slider_src
    assert "modelIds={[13, 15" not in slider_src

    rebate_src = (WEB_ROOT / "app" / "hawaii-energy-rebate" / "page.tsx").read_text(encoding="utf-8")
    assert rebate_src.index("5-lg-dual-inverter-14-000-btu-lw1522fvsm") < rebate_src.index("2-lg-dual-inverter-8-000-btu-lw8022ivsm")
    assert rebate_src.index('href="#qualifying-models-grid"') < rebate_src.index("href={REBATE_PDF_URL}")
    assert rebate_src.index("<QuickEstimateCapture") < rebate_src.index("{FAQS.map")

    eight_k_src = (WEB_ROOT / "app" / "shop" / "lg-dual-inverter-8000-btu-oahu" / "page.tsx").read_text(encoding="utf-8")
    assert "V4-12.24.24.pdf" not in eight_k_src
    assert "altBedroomUnits[0]?.name" in eight_k_src

    reviews_src = (WEB_ROOT / "app" / "reviews" / "page.tsx").read_text(encoding="utf-8")
    assert "21.3868" in reviews_src
    assert "-158.0092" in reviews_src
    assert 'id="reviews-hero-callback"' in reviews_src

    city_body_src = (WEB_ROOT / "components" / "LocalizedSEOBody.tsx").read_text(encoding="utf-8")
    assert "expressLoadingId ===" in city_body_src
    assert "Window AC Deep Cleaning & Sanitization" in city_body_src

    repair_funnel_src = (WEB_ROOT / "components" / "ACRepairFunnel.tsx").read_text(encoding="utf-8")
    assert "disabled={selectedSymptoms.length === 0}" not in repair_funnel_src
    assert 'name="oahu_neighborhood"' in repair_funnel_src

    for rel, form_id, section_marker in (
        ("app/blinking-light-error-codes-ac-repair/page.tsx", 'id="error-form"', "LG_CODES.map"),
        ("app/ac-freezing-up-ice-on-coils-hawaii/page.tsx", 'id="diagnostic-form"', "ROOT_CAUSES.map"),
        ("app/ac-keeps-tripping-breaker-hawaii/page.tsx", 'id="breaker-form"', "TRIP_MODES.map"),
    ):
        sym_src = (WEB_ROOT / rel).read_text(encoding="utf-8")
        assert sym_src.index(form_id) < sym_src.index(section_marker), f"{rel} form still below diagnostic reference block"
        assert 'data-lead-capture="true"' in sym_src
