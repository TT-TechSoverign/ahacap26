from pathlib import Path

from routers.leads import _is_automated_spam_lead


REPO_ROOT = Path(__file__).resolve().parents[3]


def test_map_pack_seo_cold_pitch_is_blocked_without_false_positives():
    """
    Pass 35: Block Google Map Pack / Local-SEO cold-pitch spam (matching live Lead #302)
    even when city='Honolulu' is spoofed, while allowing real Oahu customer messages.
    """
    assert (
        _is_automated_spam_lead(
            city="Honolulu",
            address="Callback / Pickup Inquiry",
            notes=(
                "Note: Hi,\n\nI noticed you're currently not showing up in the top 3 in Honolulu "
                "for ac repair services.\n\nI help local businesses get into the top 3 Google results "
                "within 90 days - guaranteed."
            ),
            first_name="An",
            last_name="Customer",
            phone="(805) 754-0701",
        )
        is True
    )

    assert (
        _is_automated_spam_lead(
            city="Honolulu",
            address="Honolulu, HI",
            notes="Looking for a quiet 10,000 BTU LG Dual Inverter for our top floor bedroom in Honolulu.",
            first_name="Malia",
            last_name="Chang",
            phone="(808) 384-2211",
        )
        is False
    )


def test_express_pickup_silent_drawer_single_sku_and_stripe_pickup_billing_auto():
    """
    Pass 35: Express Pickup / PDP Express Pay must not pop open CartDrawer or bundle old cart items,
    and Stripe Checkout must use billing_address_collection='auto' on pickup with line-item descriptions.
    """
    cart_ctx = (REPO_ROOT / "apps/web/context/CartContext.tsx").read_text(encoding="utf-8")
    assert "options?: { openDrawer?: boolean" in cart_ctx
    assert "if (options?.openDrawer !== false)" in cart_ctx

    express_helper = (REPO_ROOT / "apps/web/lib/express-pickup.ts").read_text(encoding="utf-8")
    assert "addToCart(" not in express_helper
    assert "openCart(" not in express_helper

    for rel in [
        "apps/web/lib/express-pickup.ts",
        "apps/web/components/WindowAcQuickShop.tsx",
        "apps/web/app/shop/oahu-window-ac-warehouse/inventory-grid.tsx",
        "apps/web/app/shop/[slug]/page.tsx",
    ]:
        txt = (REPO_ROOT / rel).read_text(encoding="utf-8")
        assert "startExpressPickupCheckout" in txt
        assert "validExisting" not in txt, f"{rel} should not bundle stale cart items into single-SKU Express Checkout"

    route_ts = (REPO_ROOT / "apps/web/app/create-checkout-session/route.ts").read_text(encoding="utf-8")
    assert "billing_address_collection: isDelivery ? 'required' : 'auto'" in route_ts
    assert "description: itemCheckoutDescription" in route_ts
    assert "payment_method_types: ['card']" in route_ts


def test_mobile_checkout_pay_now_wall_sleeve_guard_and_shop_top_rescue():
    """
    Pass 35: Mobile /checkout top Pay Now button triggers #checkout-pay-submit-btn directly with visible
    itemized cart models, RelatedProducts & ACCalculator enforce 26" wall-sleeve chassis parity on GE PDPs,
    and /shop provides zero-scroll top callback & canceled-checkout rescue.
    """
    checkout_page = (REPO_ROOT / "apps/web/app/checkout/page.tsx").read_text(encoding="utf-8")
    checkout_form = (REPO_ROOT / "apps/web/components/CheckoutForm.tsx").read_text(encoding="utf-8")
    assert 'id="checkout-pay-submit-btn"' in checkout_form
    assert "getElementById('checkout-pay-submit-btn')" in checkout_page
    assert "submitBtn.click()" in checkout_page
    assert "mob-top-" in checkout_page

    related = (REPO_ROOT / "apps/web/components/RelatedProducts.tsx").read_text(encoding="utf-8")
    assert "WALL_SLEEVE_COMPATIBLE_SUBCATEGORIES" in related
    assert "startExpressPickupCheckout" in related
    assert 'Compare 26" Wall-Sleeve Compatible In-Stock Models' in related

    calc = (REPO_ROOT / "apps/web/components/ACCalculator.tsx").read_text(encoding="utf-8")
    assert "isWallSleevePdp" in calc
    assert "startExpressPickupCheckout" in calc
    assert "ahac:prefill-estimate" in calc

    shop_page = (REPO_ROOT / "apps/web/app/shop/page.tsx").read_text(encoding="utf-8")
    assert "Request $0 Callback / Hold Unit" in shop_page
    assert "Free Pickup ($0)" in shop_page and "Oahu Delivery ($50)" in shop_page
    assert "Hold Unit / $0 Callback" in shop_page
    assert 'id="shop-top-callback"' in shop_page
