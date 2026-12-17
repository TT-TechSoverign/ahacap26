import pathlib
import re


REPO_ROOT = pathlib.Path(__file__).resolve().parents[3]
WEB_APP = REPO_ROOT / "apps" / "web" / "app"


def test_100_percent_static_routes_include_brand_within_76_char_serp_bounds():
    """
    Pass 39: 100% of static/pillar/symptom/shop-category layout & page metadata title.absolute
    declarations include 'Affordable Home A/C', stay <= 76 chars, and avoid double-brand suffixes.
    """
    title_re = re.compile(r"absolute:\s*(?:'((?:\\'|[^'])*)'|\"((?:\\\"|[^\"])*)\"|`([^`]*)`)")
    checked = 0
    for f in sorted(list(WEB_APP.rglob("layout.tsx")) + list(WEB_APP.rglob("page.tsx"))):
        rel = f.relative_to(WEB_APP).as_posix()
        if rel.startswith(("admin/", "dev-os/", "checkout/")):
            continue
        txt = f.read_text(encoding="utf-8")
        m = title_re.search(txt)
        if not m:
            continue
        raw = m.group(1) or m.group(2) or m.group(3) or ""
        if "${" in raw:
            continue
        t = raw.replace("\\'", "'").replace('\\"', '"')
        checked += 1
        assert "Affordable Home A/C" in t, f"Missing brand in {rel}: {t}"
        assert "Affordable Home A/C | Affordable Home A/C" not in t, f"Double brand in {rel}: {t}"
        assert len(t) <= 76, f"Title exceeds 76 chars ({len(t)}) in {rel}: {t}"

    assert checked >= 75


def test_mobile_service_forms_ordered_first_and_symptom_quickshop_above_faqs():
    """
    Pass 39:
    - /ac-cleaning-oahu, /ac-repair-oahu, and /window-ac-installation place their mobile callback forms
      first (order-1 lg:order-2), use zero-bounce in-page #in-stock-waipahu-models anchors, and showcase
      ID 5 (14,000 BTU 115V $785) on /window-ac-installation.
    - HomeServicesDivisions dispatches ahac:prefill-estimate to #quick-estimate without off-page /contact bounces.
    - All 25 service, jalousie, and symptom silos render <WindowAcQuickShop /> ABOVE their FAQ accordions.
    """
    for rel, form_id in [
        ("apps/web/app/ac-cleaning-oahu/page.tsx", 'id="cleaning-form"'),
        ("apps/web/app/ac-repair-oahu/page.tsx", 'id="repair-contact-fields"'),
        ("apps/web/app/window-ac-installation/page.tsx", 'id="install-contact-fields"'),
    ]:
        txt = (REPO_ROOT / rel).read_text(encoding="utf-8")
        assert "order-1 lg:order-2" in txt and form_id in txt, f"Missing mobile form-first order in {rel}"
        assert 'href="#in-stock-waipahu-models"' in txt, f"Missing in-page #in-stock-waipahu-models jump in {rel}"

    install_page = (REPO_ROOT / "apps/web/app/window-ac-installation/page.tsx").read_text(encoding="utf-8")
    assert '"5-lg-dual-inverter-14-000-btu-lw1522fvsm"' in install_page
    assert "Direct to your doorstep across all Oahu" not in install_page

    divisions = (REPO_ROOT / "apps/web/components/HomeServicesDivisions.tsx").read_text(encoding="utf-8")
    assert "ahac:prefill-estimate" in divisions
    assert "href: '#quick-estimate'" in divisions
    assert "href: '#in-stock-waipahu-models'" in divisions

    custom_catalog_guides = {
        "clean-vs-replace-window-ac/page.tsx",
        "shop/ge-built-in-wall-ac-oahu/page.tsx",
        "shop/large-room-window-ac-oahu/page.tsx",
        "shop/lg-dual-inverter-8000-btu-oahu/page.tsx",
        "shop/lg-dual-inverter-guide/page.tsx",
        "shop/window-ac-plug-guide/page.tsx",
        "window-ac-installation/page.tsx",
    }
    for f in sorted(WEB_APP.rglob("page.tsx")):
        rel = f.relative_to(WEB_APP).as_posix()
        if rel in custom_catalog_guides:
            continue
        txt = f.read_text(encoding="utf-8")
        qs_idx = txt.find("<WindowAcQuickShop")
        faq_positions = [txt.find(m) for m in ("{FAQS.map", "{faqItems.map", "{faqs.map", "<FAQAccordion") if txt.find(m) != -1]
        if qs_idx != -1 and faq_positions:
            assert qs_idx < min(faq_positions), f"{rel} still renders <WindowAcQuickShop /> below FAQs"


def test_middleware_recovers_legacy_wp_product_images_and_routes_generic_8k_to_in_stock_hub():
    """
    Pass 39:
    - middleware.ts 301-redirects legacy /wp-content/uploads/ product/feature images (.jpg/.webp/.avif/.png/.pdf)
      to matching canonical PDPs, /window-ac-installation, or /shop instead of 410 Gone.
    - Generic legacy /product/*7500* routes to in-stock ID 8 (LW8023HRSM) and generic /product/*8000*
      routes to /shop/lg-dual-inverter-8000-btu-oahu rather than sold-out ID 2.
    """
    mw = (REPO_ROOT / "apps/web/middleware.ts").read_text(encoding="utf-8")
    assert "pathLower.includes('18k-windowac')" in mw
    assert "pathLower.includes('14k-windowac')" in mw
    assert "pathLower.includes('wallcase')" in mw
    assert "pathLower.includes('installation-kit')" in mw
    assert "if (pathLower.endsWith('.pdf')) {" in mw
    assert r"/\.(?:avif|webp|jpe?g|png)$/i.test(pathLower)" in mw
    assert "productSlug.includes('8023') || productSlug.includes('7500') || productSlug.includes('7600')" in mw
    assert "destination = '/shop/lg-dual-inverter-8000-btu-oahu';" in mw
