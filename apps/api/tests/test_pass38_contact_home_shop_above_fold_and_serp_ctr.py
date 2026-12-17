import json
import re
from pathlib import Path


REPO_ROOT = Path(__file__).resolve().parents[3]


def test_contact_wizard_frame1_inputs_and_homepage_hero_zero_scroll_ctas():
    """
    Pass 38:
    - /contact removes duplicate oversized headings and DispatchWizard places Name + Phone + Submit
      at the top of default Step 3 above optional <details>, with single-field full-name splitting.
    - Homepage Section1HeroHomeV2 embeds brand + Window AC category inside <h1>, offers a zero-scroll
      #hero-quick-callback Estimate toggle and #in-stock-waipahu-models jump, page.tsx places
      QuickEstimateCapture directly beneath HomeFeaturedInventory, and MobileStickyBottomBar activates at 80px.
    """
    contact_page = (REPO_ROOT / "apps/web/app/contact/page.tsx").read_text(encoding="utf-8")
    assert contact_page.count("<h1") == 1
    assert "text-3xl md:text-5xl lg:text-6xl" not in contact_page

    wizard = (REPO_ROOT / "apps/web/components/DispatchWizard.tsx").read_text(encoding="utf-8")
    assert "useState(3)" in wizard
    assert "Your Name" in wizard
    assert "const nameParts = rawName.split(/\\s+/);" in wizard
    name_pos = wizard.index("Your Name")
    submit_pos = wizard.index("Request $0 Free Estimate / Callback")
    details_pos = wizard.index("<details className=")
    assert name_pos < submit_pos < details_pos

    hero = (REPO_ROOT / "apps/web/components/Section1HeroHomeV2.tsx").read_text(encoding="utf-8")
    assert "Affordable Home A/C • Oahu LG &amp; GE Window ACs (${minPrice}+)" in hero
    assert 'id="hero-quick-callback"' in hero
    assert 'href="#in-stock-waipahu-models"' in hero

    home_page = (REPO_ROOT / "apps/web/app/page.tsx").read_text(encoding="utf-8")
    assert home_page.index("<HomeFeaturedInventory") < home_page.index("<QuickEstimateCapture") < home_page.index("<HomeServicesDivisions")

    sticky = (REPO_ROOT / "apps/web/components/MobileStickyBottomBar.tsx").read_text(encoding="utf-8")
    assert "latest > 80" in sticky
    assert "handleInlineShopJump" in sticky
    assert "'hero-quick-callback'" in sticky
    assert "'shop-top-callback'" in sticky


def test_shop_frame1_proven_in_stock_picks_and_no_top_grid_pdf_leak():
    """
    Pass 38:
    - /shop elevates a 4-card Most Popular In-Stock Oahu Picks ($395-$785) spotlight ([11, 1, 3, 5])
      at #in-stock-waipahu-models in exact price-ladder order when unfiltered.
    - Every in-stock ProductCard provides a 1-tap 'Hold Unit or Ask Window Fit ($0)' bridge to #shop-top-callback.
    - The above-the-fold Dual Inverter quick-bridge bar links to /hawaii-energy-rebate rather than V4-12.24.24.pdf.
    """
    shop_page = (REPO_ROOT / "apps/web/app/shop/page.tsx").read_text(encoding="utf-8")
    assert "const topPickIds = [11, 1, 3, 5];" in shop_page
    assert 'id="in-stock-waipahu-models"' in shop_page
    assert "Most Popular In-Stock Oahu Picks" in shop_page
    assert "Hold Unit or Ask Window Fit ($0)" in shop_page
    assert "$45 Rebate Guide" in shop_page
    assert "$45 Rebate PDF" not in shop_page


def test_serp_ctr_titles_and_brand_entity_bounds_across_pdps_cities_and_guides():
    """
    Pass 38:
    - Upgraded static layouts & 22 Oahu city pages include 'Affordable Home A/C', stay <= 76 chars,
      and keep title / og:title / twitter:title synced 1:1.
    - PDP layout uses full comma-formatted BTUs (e.g. 6,000 BTU, 8,000 BTU) and net-after-rebate pricing
      exclusively on qualifying models while keeping all 16 SKUs <= 76 chars.
    """
    pdp_layout = (REPO_ROOT / "apps/web/app/shop/[slug]/layout.tsx").read_text(encoding="utf-8")
    assert "($${netPriceText} Net) | Waipahu, Oahu" in pdp_layout
    assert "LG 8,000 BTU (${modelCode}) • In-Stock 6k ($560) & 10k ($650) Waipahu" in pdp_layout

    city_page = (REPO_ROOT / "apps/web/app/service-areas/[city]/page.tsx").read_text(encoding="utf-8")
    assert "const title = `${cityData.name} Window ACs ($395+) & $0 Estimate | Affordable Home A/C`;" in city_page

    content_json = json.loads((REPO_ROOT / "apps/web/lib/content/content.json").read_text(encoding="utf-8"))
    regions = content_json.get("landing_legacy", {}).get("service_areas", {}).get("regions", [])
    cities = [c["name"] for r in regions for c in r.get("cities", [])]
    assert len(cities) == 22
    for city_name in cities:
        t = f"{city_name} Window ACs ($395+) & $0 Estimate | Affordable Home A/C"
        assert len(t) <= 76, f"City title too long ({len(t)}): {t}"

    layout_files = [
        "apps/web/app/contact/layout.tsx",
        "apps/web/app/clean-vs-replace-window-ac/layout.tsx",
        "apps/web/app/hawaii-energy-rebate/layout.tsx",
        "apps/web/app/energy-star-window-air-conditioners-hawaii/layout.tsx",
        "apps/web/app/window-ac-installation-cost-oahu/layout.tsx",
        "apps/web/app/sizing/page.tsx",
    ]
    for rel in layout_files:
        txt = (REPO_ROOT / rel).read_text(encoding="utf-8")
        m_abs = re.search(r"absolute:\s*['\"]([^'\"]+)['\"]", txt)
        assert m_abs, f"Missing title.absolute in {rel}"
        abs_title = m_abs.group(1)
        assert "Affordable Home A/C" in abs_title, f"Missing brand in {rel}: {abs_title}"
        assert len(abs_title) <= 76, f"Title > 76 chars in {rel} ({len(abs_title)}): {abs_title}"
        assert txt.count(abs_title) >= 3, f"Expected 1:1 title/og:title/twitter:title sync in {rel}"
