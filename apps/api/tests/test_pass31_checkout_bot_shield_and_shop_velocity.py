import json
import pathlib
import re


REPO_ROOT = pathlib.Path(__file__).resolve().parents[3]
WEB_APP = REPO_ROOT / "apps" / "web" / "app"
WEB_COMPONENTS = REPO_ROOT / "apps" / "web" / "components"
PRODUCTS_SEED = REPO_ROOT / "apps" / "api" / "content" / "products_seed.json"


def test_checkout_session_blocks_non_browser_bot_holds_and_softens_pay_copy():
    route_txt = (WEB_APP / "create-checkout-session" / "route.ts").read_text(encoding="utf-8")
    assert "AUTOMATED_SCANNER_UA_RE" in route_txt
    assert "secFetchSite === 'cross-site'" in route_txt
    assert "if (!effectiveBrowserOrigin || !ALLOWED_CHECKOUT_ORIGINS.has(effectiveBrowserOrigin))" in route_txt
    assert "payment_method_types: ['card']" in route_txt
    assert "All Sales Final" not in route_txt
    assert "Brand-New Factory-Sealed Unit" in route_txt

    catalog_domain = (REPO_ROOT / "apps" / "api" / "domain" / "catalog.py").read_text(encoding="utf-8")
    assert '.values(status="EXPIRED")' in catalog_domain


def test_shop_quickshop_prefill_bridge_rebate_net_pricing_and_zero_promo():
    quick_est = (WEB_COMPONENTS / "QuickEstimateCapture.tsx").read_text(encoding="utf-8")
    shop_page = (WEB_APP / "shop" / "page.tsx").read_text(encoding="utf-8")
    quick_shop = (WEB_COMPONENTS / "WindowAcQuickShop.tsx").read_text(encoding="utf-8")
    home_feat = (WEB_COMPONENTS / "HomeFeaturedInventory.tsx").read_text(encoding="utf-8")

    assert "ahac:prefill-estimate" in quick_est
    assert "ahac:prefill-estimate" in shop_page
    assert "ahac:prefill-estimate" in quick_shop
    assert "ahac:prefill-estimate" in home_feat

    assert "Net After $45 HECO Rebate" in shop_page
    assert "In-Stock Bedroom Picks: 6k ($560) &amp; 10k ($650)" in shop_page
    assert "Only {unit.stock} Left Waipahu" in quick_shop

    products = json.loads(PRODUCTS_SEED.read_text(encoding="utf-8"))
    assert len(products) == 16
    for p in products:
        assert p.get("promo_price") is None


def test_ios_16px_zero_zoom_inputs_and_pass31_serp_ctr_bounds():
    intake_pages = [
        WEB_APP / "ac-cleaning-oahu" / "page.tsx",
        WEB_APP / "window-ac-installation" / "page.tsx",
        WEB_APP / "ac-repair-oahu" / "page.tsx",
        WEB_APP / "jalousie-window-ac-installation-oahu" / "page.tsx",
        WEB_APP / "ac-blowing-warm-air-troubleshooting-oahu" / "page.tsx",
        WEB_APP / "ac-dripping-water-inside-house-repair" / "page.tsx",
        WEB_APP / "ac-freezing-up-ice-on-coils-hawaii" / "page.tsx",
        WEB_APP / "ac-keeps-tripping-breaker-hawaii" / "page.tsx",
        WEB_APP / "blinking-light-error-codes-ac-repair" / "page.tsx",
    ]
    for p in intake_pages:
        txt = p.read_text(encoding="utf-8")
        assert "text-base" in txt, f"Missing 16px text-base iOS zero-zoom input class in {p}"
        assert "@example.com" not in txt, f"Leftover @example.com placeholder in {p}"
        assert "(808) 000-0000" not in txt, f"Leftover 000-0000 phone placeholder in {p}"

    repair_page = (WEB_APP / "ac-repair-oahu" / "page.tsx").read_text(encoding="utf-8")
    assert 'id="repair-contact-fields"' in repair_page

    upgraded_meta_files = [
        WEB_APP / "shop" / "oahu-window-ac-warehouse" / "page.tsx",
        WEB_APP / "contact" / "layout.tsx",
        WEB_APP / "ac-cleaning-oahu" / "layout.tsx",
        WEB_APP / "ac-repair-oahu" / "layout.tsx",
        WEB_APP / "jalousie-window-ac-installation-oahu" / "layout.tsx",
        WEB_APP / "shop" / "window-ac-plug-guide" / "layout.tsx",
    ]
    for mf in upgraded_meta_files:
        mtxt = mf.read_text(encoding="utf-8")
        abs_m = re.search(r"absolute:\s*'([^']+)'", mtxt)
        desc_m = re.search(r"description:\s*'([^']+)'", mtxt)
        assert abs_m is not None, f"Missing absolute title in {mf}"
        assert desc_m is not None, f"Missing description in {mf}"
        title_str = abs_m.group(1)
        desc_str = desc_m.group(1)
        assert len(title_str) <= 76, f"Title too long ({len(title_str)}) in {mf}: {title_str}"
        assert "Affordable Home A/C" in title_str, f"Brand missing in {mf}: {title_str}"
        assert 125 <= len(desc_str) <= 158, f"Description out of 125-158 range ({len(desc_str)}) in {mf}: {desc_str}"
        assert mtxt.count(title_str) >= 3, f"Title not 1:1 synced across OG/Twitter in {mf}"
        assert mtxt.count(desc_str) >= 3, f"Description not 1:1 synced across OG/Twitter in {mf}"

    feed_txt = (WEB_APP / "api" / "google-feed" / "route.ts").read_text(encoding="utf-8")
    assert "In-Stock Oahu Waipahu Pickup & Delivery" in feed_txt
    assert "($45 Rebate)" in feed_txt
