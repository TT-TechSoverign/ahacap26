from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[3]


def test_pass37_cart_drawer_pdp_buybox_and_shop_inline_hold_capture():
    cart_src = (REPO_ROOT / "apps/web/components/CartDrawer.tsx").read_text(encoding="utf-8")
    assert "handleInDrawerHoldSubmit" in cart_src
    assert "/api/v1/leads/" in cart_src
    assert 'name="ahac_fax_ext_confirm"' in cart_src
    assert 'role="alert"' in cart_src
    assert "trackFunnelEvent('generate_lead'" in cart_src
    assert "Hold / $0 Quote" in cart_src
    assert "handleCartEstimate" in cart_src

    pdp_src = (REPO_ROOT / "apps/web/app/shop/[slug]/page.tsx").read_text(encoding="utf-8")
    assert "showPdpHoldDrawer" in pdp_src
    assert 'id="pdp-buybox-callback"' in pdp_src
    assert "Hold Unit / $0 Callback" in pdp_src
    assert 'href="#quick-estimate"' in pdp_src

    shop_src = (REPO_ROOT / "apps/web/app/shop/page.tsx").read_text(encoding="utf-8")
    assert "window.addEventListener('ahac:prefill-estimate', handleShopPrefill)" in shop_src
    assert "document.getElementById('shop-top-callback') || document.getElementById('quick-estimate')" in shop_src


def test_pass37_city_matrix_living_room_install_express_pickup_and_lg_price_parity():
    city_body = (REPO_ROOT / "apps/web/components/LocalizedSEOBody.tsx").read_text(encoding="utf-8")
    assert "startExpressPickupCheckout" in city_body
    assert "resolveSellableStock" in city_body
    assert 'href="#in-stock-waipahu-models"' in city_body

    living_src = (REPO_ROOT / "apps/web/app/living-room-window-ac-oahu/page.tsx").read_text(encoding="utf-8")
    assert "startExpressPickupCheckout" in living_src
    assert "resolveSellableStock" in living_src
    assert 'href="#in-stock-waipahu-models"' in living_src
    assert 'href="#quick-estimate"' in living_src
    assert living_src.index("<WindowAcQuickShop") < living_src.index("FAQS.map")

    install_src = (REPO_ROOT / "apps/web/app/window-ac-installation/page.tsx").read_text(encoding="utf-8")
    assert "startExpressPickupCheckout" in install_src
    assert "resolveSellableStock" in install_src
    assert 'href="#in-stock-waipahu-models"' in install_src
    assert "V4-12.24.24.pdf" not in install_src

    lg_vs_ge = (REPO_ROOT / "apps/web/app/shop/lg-vs-ge-window-ac-hawaii/page.tsx").read_text(encoding="utf-8")
    assert "$925–$1,025 (230V NEMA 6-20P)" in lg_vs_ge
    assert "$650–$1,025" in lg_vs_ge
    assert "$925–$1,200" not in lg_vs_ge
    assert "quickShopModelIds: [1, 15, 5, 3]" in lg_vs_ge

    in_stock_lg = (REPO_ROOT / "apps/web/app/shop/in-stock-lg-window-ac-oahu/page.tsx").read_text(encoding="utf-8")
    assert "10 models in stock today" in in_stock_lg
    assert "Version 4" not in in_stock_lg


def test_pass37_twenty_service_condo_mold_and_hub_silos_zero_bounce_and_above_faq():
    above_faq_silos = [
        "ac-brackets-exterior-security-mounting-oahu",
        "ac-condensation-drain-routing-condos",
        "ac-mold-removal-cleaning-oahu",
        "black-mold-in-ac-health-risks-hawaii",
        "condo-townhouse-window-ac-hoa-rules-oahu",
        "double-hung-window-ac-installation-hawaii",
        "high-rise-condo-ac-rules-honolulu",
        "horizontal-sliding-window-ac-oahu",
        "narrow-window-ac-solutions-hawaii",
        "post-storm-ac-inspection-cleaning-oahu",
        "renter-friendly-ac-installation-oahu",
        "security-bars-window-ac-installation-oahu",
        "single-wall-construction-ac-cooling-hawaii",
        "vinyl-replacement-window-ac-mounting",
        "window-ac-weather-stripping-island-seal",
        "wood-frame-window-ac-support-oahu",
    ]
    for slug in above_faq_silos:
        src = (REPO_ROOT / f"apps/web/app/{slug}/page.tsx").read_text(encoding="utf-8")
        assert 'href="#in-stock-waipahu-models"' in src, f"{slug} missing #in-stock-waipahu-models"
        assert 'href="#quick-estimate"' in src, f"{slug} missing #quick-estimate"
        assert src.index("<WindowAcQuickShop") < src.index("FAQS.map"), f"{slug} renders QuickShop below FAQS.map"

    four_hubs = [
        "quiet-bedroom-window-ac-oahu",
        "small-room-window-ac-6000-8000-btu",
        "window-ac-delivery-service-oahu",
        "window-ac-warehouse-pickup-waipahu",
    ]
    for slug in four_hubs:
        src = (REPO_ROOT / f"apps/web/app/{slug}/page.tsx").read_text(encoding="utf-8")
        assert "Full 16-Model Catalog" not in src, f"{slug} still renders off-page Hero /shop button"
        assert 'href="#quick-estimate"' in src, f"{slug} missing Hero #quick-estimate CTA"
