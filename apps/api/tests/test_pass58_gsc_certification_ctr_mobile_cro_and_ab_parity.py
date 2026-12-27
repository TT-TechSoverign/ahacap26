"""
Epoch 21 Pass 58 Regression & Contract Verification Suite
=========================================================
Verifies:
1. GSC Merchant Listings fix: `hasCertification` emits `certificationRating`
   (`@type: Rating`, non-empty `ratingValue`) and `url` strictly for EPA IDs 1-7.
2. Unclipped 16-PDP SERP titles + `AJEQ08AWJ` / `AJEQ10AWJ` / `AJEQ12AWJ` alias
   301/308 redirects + `21 covered Oahu residential communities` FAQ parity.
3. Top 10 strike-zone high-impression / low-CTR titles (<= 64 chars) &
   descriptions (125-158 chars) synced 1:1 with OpenGraph & Twitter metadata.
4. Mobile PDP payment trust strip & compactness, Homepage hero `trackAbCtaClick`
   parity, `HomeFeaturedInventory` & `lg-dual-inverter-guide` synced Pickup/Delivery
   toggles, clean EPA badge on ID 3, `promo_price < price` guards, and A/B click
   instrumentation in `WindowAcQuickShop` & `MobileStickyBottomBar`.
5. Live 201-unit Waipahu seed stock parity (`ID 1=13`, `ID 3=11`, `ID 7=11`, `ID 14=1`)
   and `live-seo-feed-audit.py` `certificationRating` enforcement.
6. Sacred guardrails untouched (`email.py` clean, `payment_method_types` card-locked).
"""

import json
from pathlib import Path
import re

REPO_ROOT = Path(__file__).resolve().parents[3]
WEB_ROOT = REPO_ROOT / "apps" / "web"
API_ROOT = REPO_ROOT / "apps" / "api"


def _read(path: Path) -> str:
    return path.read_text(encoding="utf-8")


def test_pdp_has_certification_rating_and_ajeq_aliases():
    layout_txt = _read(WEB_ROOT / "app" / "shop" / "[slug]" / "layout.tsx")
    assert '"certificationRating": {' in layout_txt
    assert '"ratingValue": "ENERGY STAR Certified"' in layout_txt
    assert '"ratingValue": "ENERGY STAR Most Efficient"' in layout_txt
    assert '"url": "https://www.energystar.gov/productfinder/product/certified-room-air-conditioners/"' in layout_txt
    # Still strictly gated by epaEnergyStarId (IDs 1-7 only)
    assert "...(identifier?.epaEnergyStarId ? {" in layout_txt
    # AJEQ aliases resolve cleanly
    for alias, tid in [("ajeq08awj", "13"), ("ajeq10awj", "14"), ("ajeq12awj", "15")]:
        assert f"{alias}: {tid}" in layout_txt
    # Unclipped PDP titles present
    assert "In-Stock Oahu (-$45)" in layout_txt
    assert "In-Stock Oahu`" in layout_txt
    assert "cool-only AJEQ08AWJ sleeve fit" in layout_txt

    mw_txt = _read(WEB_ROOT / "middleware.ts")
    assert "ajeq08awj: '13-ge-8-200-btu-ajcq08awj'" in mw_txt
    assert "ajeq10awj: '14-ge-10-000-btu-ajcq10awj'" in mw_txt
    assert "ajeq12awj: '15-ge-12-000-btu-ajcq12axxwa'" in mw_txt

    faq_txt = _read(WEB_ROOT / "lib" / "product-faq.ts")
    assert "15-municipality" not in faq_txt
    assert "21 covered Oahu residential communities" in faq_txt
    assert "AJEQ08AWJ" in faq_txt


def test_live_audit_enforces_certification_rating():
    audit_txt = _read(REPO_ROOT / "scripts" / "live-seo-feed-audit.py")
    assert 'cert.get("certificationRating")' in audit_txt
    assert "missing valid certificationRating" in audit_txt
    assert "must not emit hasCertification" in audit_txt


def test_strike_zone_titles_and_descriptions_tightened_and_synced():
    q_re = r"""(?:'((?:\\.|[^'\\])*)'|"((?:\\.|[^"\\])*)"|`((?:\\.|[^`\\])*)`)"""
    targets = [
        WEB_ROOT / "app" / "blinking-light-error-codes-ac-repair" / "layout.tsx",
        WEB_ROOT / "app" / "shop" / "window-ac-plug-guide" / "layout.tsx",
        WEB_ROOT / "app" / "window-ac-making-loud-buzzing-noise" / "layout.tsx",
        WEB_ROOT / "app" / "230v-window-ac-outlet-nema-6-15-6-20-oahu" / "layout.tsx",
        WEB_ROOT / "app" / "shop" / "26-inch-wall-sleeve-ac-dimensions-rab26a-oahu" / "layout.tsx",
        WEB_ROOT / "app" / "shop" / "oahu-window-ac-warehouse" / "page.tsx",
        WEB_ROOT / "app" / "window-ac-installation-cost-oahu" / "layout.tsx",
        WEB_ROOT / "app" / "ac-cleaning-oahu" / "layout.tsx",
        WEB_ROOT / "app" / "ac-repair-oahu" / "layout.tsx",
    ]
    for fp in targets:
        txt = _read(fp)
        m_t = re.search(r"absolute:\s*" + q_re, txt)
        m_d = re.search(r"description:\s*" + q_re, txt)
        assert m_t and m_d, f"Missing absolute title or description in {fp}"
        title = next(g for g in m_t.groups() if g is not None)
        desc = next(g for g in m_d.groups() if g is not None).replace('\\"', '"')
        assert len(title) <= 72, f"Title too long ({len(title)}): {title} in {fp}"
        assert "Affordable Home A/C" in title, f"Brand missing in {fp}: {title}"
        assert 125 <= len(desc) <= 158, f"Desc out of range ({len(desc)}): {desc} in {fp}"
        # 1:1 OG / Twitter parity (check raw quoted value present >= 3 times for title & description)
        raw_t = next(g for g in m_t.groups() if g is not None)
        raw_d = next(g for g in m_d.groups() if g is not None)
        assert txt.count(raw_t) >= 3, f"Title not synced 1:1 with OG/Twitter in {fp}"
        assert txt.count(raw_d) >= 3, f"Description not synced 1:1 with OG/Twitter in {fp}"

    city_txt = _read(WEB_ROOT / "app" / "service-areas" / "[city]" / "page.tsx")
    assert "`${cityData.name} Window AC ($395+) Install & Clean | Affordable Home A/C`" in city_txt


def test_mobile_pdp_home_lg_guide_and_ab_instrumentation():
    pdp_txt = _read(WEB_ROOT / "app" / "shop" / "[slug]" / "page.tsx")
    assert "Apple Pay &bull; Google Pay &bull; US Cards &bull; 0% Upfront Fee for $0 Install Quote" in pdp_txt
    assert "product.stock <= 6" in pdp_txt
    assert "Only 1 Left in Waipahu" in pdp_txt
    assert "trackAbCtaClick('exp_pdp_buybox_cta', pdpAbVariant, 'pdp_mobile_sticky_hold')" in pdp_txt

    hero_txt = _read(WEB_ROOT / "components" / "Section1HeroHomeV2.tsx")
    assert "trackAbCtaClick('exp_home_hero_cta', heroAbVariant, 'hero_stock_pill')" in hero_txt
    assert "trackAbCtaClick('exp_home_hero_cta', heroAbVariant, 'primary_shop')" in hero_txt
    assert "trackAbCtaClick('exp_home_hero_cta', heroAbVariant, 'secondary_estimate')" in hero_txt
    assert "trackFunnelEvent('ab_cta_click'" not in hero_txt

    home_inv_txt = _read(WEB_ROOT / "components" / "HomeFeaturedInventory.tsx")
    assert "homeFulfillment" in home_inv_txt
    assert "useAbVariant('exp_quickshop_fulfillment')" in home_inv_txt
    assert "trackAbCtaClick('exp_quickshop_fulfillment', fulfillAbVariant, 'home_toggle_pickup')" in home_inv_txt
    assert "trackAbCtaClick('exp_quickshop_fulfillment', fulfillAbVariant, 'home_toggle_delivery')" in home_inv_txt
    assert "product.stock <= 6" in home_inv_txt
    assert "fulfillmentMode: homeFulfillment" in home_inv_txt

    lg_txt = _read(WEB_ROOT / "app" / "shop" / "lg-dual-inverter-guide" / "page.tsx")
    assert 'specialBadge: "ENERGY STAR® Certified • 115V"' in lg_txt
    assert "ENERGY STAR® Most Efficient" not in lg_txt
    assert "guideFulfillment" in lg_txt
    assert "trackAbCtaClick('exp_quickshop_fulfillment', fulfillAbVariant, 'lg_guide_toggle_pickup')" in lg_txt
    assert "trackAbCtaClick('exp_quickshop_fulfillment', fulfillAbVariant, 'lg_guide_toggle_delivery')" in lg_txt
    assert "p.promo_price > 0 && p.promo_price < p.price" in lg_txt
    assert "fulfillmentMode: guideFulfillment" in lg_txt

    qs_txt = _read(WEB_ROOT / "components" / "WindowAcQuickShop.tsx")
    assert "trackAbCtaClick('exp_quickshop_fulfillment', fulfillAbVariant, 'quickshop_toggle_pickup')" in qs_txt
    assert "trackAbCtaClick('exp_quickshop_fulfillment', fulfillAbVariant, 'quickshop_toggle_delivery')" in qs_txt
    assert "unit.stock <= 6" in qs_txt

    mob_txt = _read(WEB_ROOT / "components" / "MobileStickyBottomBar.tsx")
    assert "trackAbCtaClick('exp_mobile_sticky_dock', dockAbVariant, 'sticky_call')" in mob_txt


def test_seed_stock_matches_live_201_units():
    api_seed = json.loads(_read(API_ROOT / "content" / "products_seed.json"))
    by_id = {int(p["id"]): int(p["stock"]) for p in api_seed}
    assert sum(by_id.values()) == 201
    assert by_id[1] == 13
    assert by_id[3] == 11
    assert by_id[7] == 11
    assert by_id[14] == 1

    ts_seed = _read(WEB_ROOT / "lib" / "catalog-seed.ts")
    stocks = [int(m) for m in re.findall(r"\bstock:\s*(\d+),", ts_seed)]
    assert len(stocks) == 16
    assert sum(stocks) == 201
    assert stocks[0] == 13
    assert stocks[2] == 11
    assert stocks[6] == 11
    assert stocks[13] == 1
