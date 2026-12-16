from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[3]


def test_pass36_pillar_clean_vs_replace_and_diagnostic_zero_bounce_ctas():
    pillar_src = (REPO_ROOT / "apps/web/components/OahuPillarPageBody.tsx").read_text(encoding="utf-8")
    assert "const primaryInPageHref = isEstimatePrimary ? '#quick-estimate' : '#in-stock-waipahu-models';" in pillar_src
    assert "const secondaryInPageHref = isEstimatePrimary ? '#in-stock-waipahu-models' : '#quick-estimate';" in pillar_src
    assert "href={primaryInPageHref}" in pillar_src
    assert "href={secondaryInPageHref}" in pillar_src

    install_cost_src = (REPO_ROOT / "apps/web/app/window-ac-installation-cost-oahu/page.tsx").read_text(encoding="utf-8")
    assert '"quickShopModelIds": [\n        1,\n        5,\n        3,\n        11\n    ]' in install_cost_src

    cvr_src = (REPO_ROOT / "apps/web/app/clean-vs-replace-window-ac/page.tsx").read_text(encoding="utf-8")
    assert "startExpressPickupCheckout" in cvr_src
    assert 'href="#quick-estimate"' in cvr_src
    assert 'href="#in-stock-waipahu-models"' in cvr_src
    assert "V4-12.24.24.pdf" not in cvr_src

    diag_src = (REPO_ROOT / "apps/web/app/window-ac-diagnostic-assessment-oahu/page.tsx").read_text(encoding="utf-8")
    assert 'href="#symptom-selector"' in diag_src
    assert 'href="#in-stock-waipahu-models"' in diag_src


def test_pass36_eight_buyer_silos_elevate_quickshop_above_faqs():
    silos = [
        "energy-star-window-air-conditioners-hawaii",
        "commercial-window-ac-oahu",
        "inverter-window-ac-vs-standard-hawaii",
        "low-voltage-window-ac-115v-oahu",
        "smart-wifi-window-ac-oahu",
        "window-ac-for-studios-apartments-hawaii",
        "window-ac-replacement-oahu",
        "window-ac-warranty-waipahu",
    ]
    for slug in silos:
        src = (REPO_ROOT / f"apps/web/app/{slug}/page.tsx").read_text(encoding="utf-8")
        assert 'href="#in-stock-waipahu-models"' in src, f"{slug} missing #in-stock-waipahu-models Hero CTA"
        assert 'href="#quick-estimate"' in src, f"{slug} missing #quick-estimate Hero CTA"
        qs_idx = src.index("<WindowAcQuickShop")
        faq_idx = src.index("FAQS.map")
        assert qs_idx < faq_idx, f"{slug} renders <WindowAcQuickShop /> below FAQS.map"

    energy_star_src = (REPO_ROOT / "apps/web/app/energy-star-window-air-conditioners-hawaii/page.tsx").read_text(
        encoding="utf-8"
    )
    assert "modelIds={[1, 5, 3, 15]}" in energy_star_src
    assert "V4-12.24.24.pdf" not in energy_star_src


def test_pass36_middleware_recovers_legacy_model_images_and_contact_paths_plus_pdp_net_rebate():
    mw_src = (REPO_ROOT / "apps/web/middleware.ts").read_text(encoding="utf-8")
    assert "'/contact.html': '/contact'" in mw_src
    assert "'/contacts': '/contact'" in mw_src
    assert "'/contact-us': '/contact'" in mw_src
    assert "if (pathLower.startsWith('/wp-content/uploads/')) {" in mw_src
    assert "pathLower.includes('lw8024')" in mw_src
    assert "pathLower.includes('ajcq12')" in mw_src
    assert "pathLower.includes('rab26')" in mw_src
    assert "if (pathLower.endsWith('.pdf')) {" in mw_src

    pdp_src = (REPO_ROOT / "apps/web/app/shop/[slug]/page.tsx").read_text(encoding="utf-8")
    assert "hasRebate && !currentHasRebate && netDiff < 0" in pdp_src
    assert "Net (-$" in pdp_src
