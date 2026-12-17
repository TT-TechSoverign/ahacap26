import json
import re
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[3]
WEB_ROOT = REPO_ROOT / "apps" / "web"


def test_pdp_unlocks_desktop_and_mobile_pickup_quick_buy_and_inline_estimate():
    pdp_src = (WEB_ROOT / "app" / "shop" / "[slug]" / "page.tsx").read_text(encoding="utf-8")

    # Above-the-fold Quick-Buy card must be visible on desktop/tablet too (not hidden via md:hidden)
    assert 'className="md:hidden pt-2"' not in pdp_src
    assert "Free Waipahu Pickup ($0)" in pdp_src
    assert "Door #203 Waipahu Fit:" in pdp_src

    # Sticky mobile & desktop docks must smooth-scroll to #quick-estimate on-page instead of bouncing to /contact?service=window_ac_purchase
    assert "/contact?service=window_ac_purchase" not in pdp_src
    assert pdp_src.count("ahac:prefill-estimate") >= 3


def test_warehouse_grid_sorts_proven_ac_sellers_ahead_of_sleeve_and_supports_express_pickup():
    grid_src = (
        WEB_ROOT / "app" / "shop" / "oahu-window-ac-warehouse" / "inventory-grid.tsx"
    ).read_text(encoding="utf-8")

    express_helper_src = (WEB_ROOT / "lib" / "express-pickup.ts").read_text(encoding="utf-8")
    assert "WAREHOUSE_PROVEN_SELLER_ORDER = [1, 5, 3, 11, 6, 7, 15, 13, 8, 9, 12, 4, 14, 16, 2, 10]" in grid_src
    assert "const aIsSleeve = (a.btu || 0) <= 0 ? 1 : 0;" in grid_src
    assert "handleExpressPickup" in grid_src
    assert "startExpressPickupCheckout" in grid_src
    assert "fulfillmentMode: fulfillmentMode || 'pickup'" in express_helper_src
    assert "Express Pickup ($0) • Apple Pay / Card" in grid_src
    assert "setTimeout(resolve, 90)" in express_helper_src
    assert "[1, 3].map((altId)" in grid_src


def test_pickup_hub_pillar_guides_mobile_header_and_zero_false_22_city_delivery_claims():
    pickup_src = (
        WEB_ROOT / "app" / "window-ac-warehouse-pickup-waipahu" / "page.tsx"
    ).read_text(encoding="utf-8")
    assert pickup_src.index("<WindowAcQuickShop") < pickup_src.index('id="waipahu-vehicle-fit-guide"')
    assert pickup_src.index('id="waipahu-vehicle-fit-guide"') < pickup_src.index("Warehouse Pickup FAQs")

    pillar_src = (WEB_ROOT / "components" / "OahuPillarPageBody.tsx").read_text(encoding="utf-8")
    assert 'href="#in-stock-waipahu-models"' in pillar_src
    assert pillar_src.index("<WindowAcQuickShop") < pillar_src.index("<table id={table.id}")

    quick_shop_src = (WEB_ROOT / "components" / "WindowAcQuickShop.tsx").read_text(encoding="utf-8")
    assert "sectionId = 'in-stock-waipahu-models'" in quick_shop_src
    assert 'id={sectionId} className="scroll-mt-28 md:scroll-mt-48' in quick_shop_src
    assert "Express Pickup ($0)" in quick_shop_src
    assert "handleExpressPickup" in quick_shop_src

    city_page_src = (
        WEB_ROOT / "app" / "service-areas" / "[city]" / "page.tsx"
    ).read_text(encoding="utf-8")
    assert 'id="in-stock-waipahu-models"' not in city_page_src

    mobile_header_src = (WEB_ROOT / "components" / "MobileStickyHeader.tsx").read_text(encoding="utf-8")
    assert 'href="tel:808-488-1111"' in mobile_header_src
    assert "trackFunnelEvent('click_to_call'" in mobile_header_src

    false_22_delivery_re = re.compile(
        r"delivery[^.\n]{0,80}all\s+22\s+Oahu",
        re.IGNORECASE,
    )
    offenders = []
    for path in WEB_ROOT.rglob("*.ts*"):
        if "node_modules" in path.parts or ".next" in path.parts:
            continue
        text = path.read_text(encoding="utf-8", errors="ignore")
        if false_22_delivery_re.search(text):
            offenders.append(str(path.relative_to(REPO_ROOT)))
    assert offenders == [], f"Found false 22-city delivery claims in: {offenders}"

    seed_products = json.loads(
        (REPO_ROOT / "apps" / "api" / "content" / "products_seed.json").read_text(encoding="utf-8")
    )
    assert len(seed_products) == 16
    assert all(p.get("promo_price") is None for p in seed_products)
