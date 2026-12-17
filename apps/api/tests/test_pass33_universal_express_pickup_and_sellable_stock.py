import json
import re
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[3]
WEB_ROOT = REPO_ROOT / "apps" / "web"


def test_universal_express_pickup_on_homepage_shop_and_sizing_wizard():
    helper_src = (WEB_ROOT / "lib" / "express-pickup.ts").read_text(encoding="utf-8")
    assert "export async function startExpressPickupCheckout" in helper_src
    assert "export function resolveSellableStock" in helper_src
    assert "fulfillmentMode = 'pickup'" in helper_src
    assert "fulfillmentMode: fulfillmentMode || 'pickup'" in helper_src
    assert "setTimeout(resolve, 90)" in helper_src

    home_src = (WEB_ROOT / "components" / "HomeFeaturedInventory.tsx").read_text(encoding="utf-8")
    assert "startExpressPickupCheckout" in home_src
    assert "Express Pickup ($0)" in home_src

    shop_src = (WEB_ROOT / "app" / "shop" / "page.tsx").read_text(encoding="utf-8")
    assert "startExpressPickupCheckout" in shop_src
    assert "Express Pickup ($0) • Apple Pay / Card" in shop_src
    assert "Buy 6k ($560)" in shop_src
    assert "Buy 10k ($650)" in shop_src

    sizing_src = (WEB_ROOT / "components" / "ACSelectorWizard.tsx").read_text(encoding="utf-8")
    assert "startExpressPickupCheckout" in sizing_src
    assert "Express Pickup ($0) • Apple Pay / Card" in sizing_src
    assert "(All Sales Final)" not in sizing_src
    assert "1-Yr LG / 2-Yr GE Factory Warranty • Door #203 Waipahu" in sizing_src
    assert "ahac:prefill-estimate" in sizing_src


def test_custom_shop_and_rebate_guides_enforce_sellable_stock_and_express_pickup():
    guide_paths = [
        WEB_ROOT / "app" / "shop" / "ge-built-in-wall-ac-oahu" / "page.tsx",
        WEB_ROOT / "app" / "shop" / "lg-dual-inverter-guide" / "page.tsx",
        WEB_ROOT / "app" / "shop" / "large-room-window-ac-oahu" / "page.tsx",
        WEB_ROOT / "app" / "shop" / "lg-dual-inverter-8000-btu-oahu" / "page.tsx",
        WEB_ROOT / "app" / "hawaii-energy-rebate" / "page.tsx",
    ]
    for path in guide_paths:
        src = path.read_text(encoding="utf-8")
        assert "resolveSellableStock" in src, f"{path.relative_to(REPO_ROOT)} must use resolveSellableStock"
        assert "Buy on Stripe" not in src
        assert "Buy Now with Stripe" not in src


def test_bedroom_delivery_hubs_and_post_purchase_checkout_receipt_guards():
    small_room = (WEB_ROOT / "app" / "small-room-window-ac-6000-8000-btu" / "page.tsx").read_text(encoding="utf-8")
    assert small_room.index("<WindowAcQuickShop") < small_room.index("44 dB Whisper Sleep")

    delivery_hub = (WEB_ROOT / "app" / "window-ac-delivery-service-oahu" / "page.tsx").read_text(encoding="utf-8")
    assert delivery_hub.index("<WindowAcQuickShop") < delivery_hub.index('id="oahu-window-ac-delivery-zone-table"')

    quiet_bedroom = (WEB_ROOT / "app" / "quiet-bedroom-window-ac-oahu" / "page.tsx").read_text(encoding="utf-8")
    assert 'id="quiet-bedroom-models"' in quiet_bedroom
    assert "startExpressPickupCheckout" in quiet_bedroom
    assert "Buy 6k (${alt6k.price})" in quiet_bedroom
    assert "Buy 10k (${alt10k.price})" in quiet_bedroom

    checkout_src = (WEB_ROOT / "app" / "checkout" / "page.tsx").read_text(encoding="utf-8")
    assert "if (searchParams.get('success') !== 'true') {" in checkout_src
    assert "showPostOrderInstallForm" in checkout_src
    assert "Post-Purchase Order Confirmed Receipt" in checkout_src

    false_anywhere_re = re.compile(
        r"delivery[^.\n]{0,70}(?:anywhere\s+on\s+Oahu|everywhere\s+on\s+Oahu|all\s+22\s+Oahu)",
        re.IGNORECASE,
    )
    offenders = []
    for path in WEB_ROOT.rglob("*.ts*"):
        if "node_modules" in path.parts or ".next" in path.parts:
            continue
        text = path.read_text(encoding="utf-8", errors="ignore")
        if false_anywhere_re.search(text):
            offenders.append(str(path.relative_to(REPO_ROOT)))
    assert offenders == [], f"Found false island-wide delivery claims in: {offenders}"

    seed_products = json.loads(
        (REPO_ROOT / "apps" / "api" / "content" / "products_seed.json").read_text(encoding="utf-8")
    )
    assert len(seed_products) == 16
    assert all(p.get("promo_price") is None for p in seed_products)
