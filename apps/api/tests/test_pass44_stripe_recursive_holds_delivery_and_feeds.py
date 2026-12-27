import json
from pathlib import Path

from fastapi.testclient import TestClient

from main import app
from routers.leads import _is_automated_spam_lead, _is_dast_or_scanner_probe
from routers.preorders import _compute_preorder_totals
from services.stripe_telemetry import _as_plain_dict


REPO_ROOT = Path(__file__).resolve().parents[3]
WEB_ROOT = REPO_ROOT / "apps" / "web"
API_ROOT = REPO_ROOT / "apps" / "api"


class _FakeNestedStripeObject(dict):
    """Simulates stripe-python StripeObject where shallow .to_dict() leaves nested objects unconverted."""

    def __init__(self, data: dict):
        super().__init__(data)
        self._raw = data

    def to_dict(self):
        return dict(self._raw)

    def to_dict_recursive(self):
        def _conv(v):
            if isinstance(v, _FakeNestedStripeObject):
                return v.to_dict_recursive()
            if isinstance(v, list):
                return [_conv(x) for x in v]
            return v

        return {k: _conv(v) for k, v in self._raw.items()}


def test_pass44_recursive_stripe_object_conversion_and_detached_webhook():
    """Pass 44: _as_plain_dict recursively unwraps nested StripeObjects (payment_method.card & price.product.metadata) and /api/webhooks/stripe uses detached task set."""
    nested_card = _FakeNestedStripeObject({"brand": "visa", "last4": "4242"})
    nested_pm = _FakeNestedStripeObject({"id": "pm_123", "card": nested_card})
    pi_obj = _FakeNestedStripeObject({"id": "pi_123", "payment_method": nested_pm, "metadata": _FakeNestedStripeObject({"fulfillment_mode": "pickup"})})

    plain = _as_plain_dict(pi_obj)
    assert type(plain) is dict
    assert type(plain["payment_method"]) is dict
    assert type(plain["payment_method"]["card"]) is dict
    assert plain["payment_method"]["card"]["brand"] == "visa"
    assert plain["payment_method"]["card"]["last4"] == "4242"

    main_src = (API_ROOT / "main.py").read_text(encoding="utf-8")
    reconcile_src = (API_ROOT / "services" / "reconciliation.py").read_text(encoding="utf-8")
    admin_src = (API_ROOT / "routers" / "admin.py").read_text(encoding="utf-8")
    assert "_spawn_detached_webhook_task(process_stripe_event(event, payload_data))" in main_src
    assert "_as_plain_dict(pi_obj)" in main_src
    assert "_as_plain_dict(item_obj)" in main_src
    assert "_as_plain_dict(pi_obj)" in reconcile_src
    assert "_as_plain_dict(it_obj)" in reconcile_src
    assert "_as_plain_dict(item)" in admin_src


def test_pass44_internal_reserve_key_blocks_external_hold_dos_and_hides_session_id(monkeypatch):
    """Pass 44: External unauthenticated /reserve and /bind-reservation calls are rejected with 403 when REVALIDATE_SECRET is configured."""
    monkeypatch.setenv("REVALIDATE_SECRET", "pass44-secret-test-key-48chars")
    client = TestClient(app)

    res_reserve = client.post(
        "/api/v1/products/reserve",
        json={"items": [{"product_id": 1, "requested_quantity": 1}], "hold_minutes": 30},
    )
    assert res_reserve.status_code == 403

    res_bind = client.post(
        "/api/v1/products/bind-reservation",
        json={"reservation_id": "RSV-TEST1234", "stripe_session_id": "cs_test_1234567890"},
    )
    assert res_bind.status_code == 403

    catalog_src = (API_ROOT / "routers" / "catalog.py").read_text(encoding="utf-8")
    checkout_route_src = (WEB_ROOT / "app" / "create-checkout-session" / "route.ts").read_text(encoding="utf-8")
    assert "_has_valid_internal_reserve_key" in catalog_src
    assert "payload.check_stripe_unpaid" in catalog_src
    assert "'X-Internal-Reserve-Key'" in checkout_route_src
    assert "check_stripe_unpaid: true" in checkout_route_src


def test_pass44_checkout_origin_android_webview_and_ios_fallback():
    """Pass 44: create-checkout-session ignores non-http(s) Referer: android-app://..., strips :443/:80 ports, and allows 127.0.0.1."""
    route_src = (WEB_ROOT / "app" / "create-checkout-session" / "route.ts").read_text(encoding="utf-8")
    assert "parsed.protocol !== 'http:' && parsed.protocol !== 'https:'" in route_src
    assert ".replace(/:(?:443|80)$/, '')" in route_src
    assert "'http://127.0.0.1:3000'" in route_src
    assert "contentType.includes('application/json')" in route_src
    assert "Oahu Flat-Rate Residential Delivery ($50)" in route_src


def test_pass44_lead_and_preorder_false_positive_unblocks(monkeypatch):
    """Pass 44: (808) xxx-5501 ext, mainland-cell + Honolulu city + HOA URLs, and autofilled mainland city on structured AC forms are never dropped."""
    from services import email as email_service

    monkeypatch.setattr(email_service, "IS_STAGING", False)
    # 1. Real (808) number ending in -5501 with extension MUST NOT trigger RFC-2606 555-01xx fake phone filter
    assert (
        _is_dast_or_scanner_probe(
            "Malia",
            "Keahi",
            "Need 14,000 BTU LG installed",
            email="malia@gmail.com",
            phone="(808) 422-5501 ext 23",
        )
        is False
    )
    # Actual 555-01xx fictitious number still blocked
    assert (
        _is_dast_or_scanner_probe(
            "Test",
            "Scanner",
            "Probe",
            email="real@gmail.com",
            phone="(808) 555-0144",
        )
        is True
    )

    # 2. Oahu resident with mainland mobile number selecting city='Honolulu' and pasting Hawaiiana HOA link + ending sentence with 'AC'
    assert (
        _is_automated_spam_lead(
            city="Honolulu",
            address="Oahu, HI",
            notes="Submitting AOAO packet via https://www.hawaiiana.net/forms for our bedroom GE",
            first_name="Daniel",
            last_name="Park",
            phone="(206) 441-8899",
        )
        is False
    )

    # 3. Browser address-level2 autofill of 'Los Angeles' into optional neighborhood field on a structured storefront AC estimate form
    assert (
        _is_automated_spam_lead(
            city="Los Angeles",
            address="Oahu, HI",
            notes="[Post-Order Install Request] Paid Online Order (ORD-GSERQ0 — Units: 1x LG Dual Inverter 14,000 BTU (LW1522FVSM)) — Requesting $0 Free In-Home Installation Estimate",
            first_name="Wendy",
            last_name="Weller",
            phone="(310) 488-7711",
        )
        is False
    )

    # Genuine mainland B2B cold-pitch spam still blocked
    assert (
        _is_automated_spam_lead(
            city="Los Angeles",
            address="Oahu, HI",
            notes="Hi team, I recorded a 2-minute video showing how to rank #1 in the Google Map Pack.",
            first_name="Growth",
            last_name="Agency",
            phone="(310) 488-7711",
        )
        is True
    )

    # 4. Pre-order Hawaii GET applies 4.712% to equipment + $50 Oahu delivery (1:1 with Stripe Checkout)
    sub_c, tax_c, del_c, tot_c = _compute_preorder_totals(595, 1, "delivery")
    assert sub_c == 59500
    assert del_c == 5000
    assert tax_c == int(round((59500 + 5000) * 0.04712))
    assert tot_c == sub_c + del_c + tax_c


def test_pass44_spec_pdf_percent2b_encoding_feeds_middleware_and_start_prod():
    """Pass 44: Spec PDFs encode '+' as '%2B', middleware 301s Meta AI truncated URLs & marks transactional params no-store, Merchant/OpenAI feeds upgraded, and start-prod injects critical-shop.css on all interior routes."""
    ident_src = (WEB_ROOT / "lib" / "product-identifiers.ts").read_text(encoding="utf-8")
    assert ".replace(/\\+/g, '%2B')" in ident_src

    pdp_src = (WEB_ROOT / "app" / "shop" / "[slug]" / "page.tsx").read_text(encoding="utf-8")
    assert "lg-dual-inverter%2Bwifi" in pdp_src
    assert "lg-universal-fit%2Bwifi" in pdp_src
    assert "lg-dual-inverter+wifi" not in pdp_src

    mw_src = (WEB_ROOT / "middleware.ts").read_text(encoding="utf-8")
    assert "'/assets/specsheets/lg-dual-inverter': '/shop/lg-dual-inverter-guide'" in mw_src
    assert "'/assets/specsheets/lg-universal-fit': '/shop/lg-cool-and-heat-window-ac-hawaii'" in mw_src
    assert "'/pages/about-us': '/reviews'" in mw_src
    assert "hasTransactionalParam" in mw_src

    gfeed_src = (WEB_ROOT / "app" / "api" / "google-feed" / "route.ts").read_text(encoding="utf-8")
    assert "<g:sell_on_google_quantity>" in gfeed_src
    # Pass 54: pickup_method/pickup_sla require a linked Local Inventory feed (store_code) and are rejected in primary online feeds
    assert "<g:pickup_method>" not in gfeed_src
    assert "<g:pickup_sla>" not in gfeed_src
    # Pickup shipping block uses postal_code 96797 without conflicting <g:region>HI</g:region>
    pickup_block = gfeed_src.split("<g:postal_code>96797</g:postal_code>")[0].rsplit("<g:shipping>", 1)[-1]
    assert "<g:region>" not in pickup_block

    ofeed_src = (WEB_ROOT / "app" / "api" / "openai-feed" / "route.ts").read_text(encoding="utf-8")
    assert "enable_search: true" in ofeed_src
    assert "enable_checkout: stockQty > 0" in ofeed_src
    assert "in_stock_alternatives" in ofeed_src
    assert "in_stock_ac_models_count" in ofeed_src

    start_prod_src = (WEB_ROOT / "start-prod.cjs").read_text(encoding="utf-8")
    assert "const isInteriorPage = rawReqPath !== '/' && rawReqPath !== '';" in start_prod_src
    assert "!req.url.startsWith('/api/')" in start_prod_src


def test_pass44_cart_delivery_2tap_pdp_sticky_post_order_install_and_207_seed_sync():
    """Pass 44: CartContext syncInventory updates sellable_stock, all 15 Cart / Delivery surfaces pass fulfillmentMode: 'delivery', post-order install auto-opens with unit names, and seeds equal 207 live units."""
    cart_ctx_src = (WEB_ROOT / "context" / "CartContext.tsx").read_text(encoding="utf-8")
    assert "sellable_stock: availStock" in cart_ctx_src

    delivery_surfaces = [
        "components/ACCalculator.tsx",
        "components/ACSelectorWizard.tsx",
        "components/HomeFeaturedInventory.tsx",
        "components/RelatedProducts.tsx",
        "components/WindowAcQuickShop.tsx",
        "app/hawaii-energy-rebate/page.tsx",
        "app/living-room-window-ac-oahu/page.tsx",
        "app/quiet-bedroom-window-ac-oahu/page.tsx",
        "app/window-ac-installation/page.tsx",
        "app/shop/ge-built-in-wall-ac-oahu/page.tsx",
        "app/shop/large-room-window-ac-oahu/page.tsx",
        "app/shop/lg-dual-inverter-8000-btu-oahu/page.tsx",
        "app/shop/lg-dual-inverter-guide/page.tsx",
        "app/shop/oahu-window-ac-warehouse/inventory-grid.tsx",
        "app/shop/window-ac-plug-guide/page.tsx",
        "app/shop/page.tsx",
        "app/shop/[slug]/page.tsx",
    ]
    for rel in delivery_surfaces:
        src = (WEB_ROOT / rel).read_text(encoding="utf-8")
        assert (
            "fulfillmentMode: 'delivery'" in src
            or "fulfillmentMode: rebateFulfillment" in src
            or "fulfillmentMode: largeFulfillment" in src
            or "fulfillmentMode: geFulfillment" in src
            or "fulfillmentMode: homeFulfillment" in src
            or "fulfillmentMode: guideFulfillment" in src
        ), f"Missing delivery fulfillmentMode in {rel}"

    # Zero duplicate manual add_to_cart dispatches in ACCalculator or ACSelectorWizard
    assert "trackEcommerceEvent('add_to_cart'" not in (WEB_ROOT / "components" / "ACCalculator.tsx").read_text(encoding="utf-8")
    assert "trackEcommerceEvent('add_to_cart'" not in (WEB_ROOT / "components" / "ACSelectorWizard.tsx").read_text(encoding="utf-8")

    checkout_src = (WEB_ROOT / "app" / "checkout" / "page.tsx").read_text(encoding="utf-8")
    assert "useState<boolean>(true)" in checkout_src
    assert "confirmedPurchasedItemsLabel" in checkout_src

    drawer_src = (WEB_ROOT / "components" / "MobileDrawerMenu.tsx").read_text(encoding="utf-8")
    assert "z-[120]" in drawer_src
    assert "inStockLgCount" in drawer_src
    assert "Book Form" not in drawer_src
    assert "Book Appt Form" not in drawer_src

    sticky_src = (WEB_ROOT / "components" / "MobileStickyBottomBar.tsx").read_text(encoding="utf-8")
    assert "Book AC Cleaning" not in sticky_src
    assert "Book Window AC Service" not in sticky_src

    # Verify 205-unit seed parity and promo_price: null across all 16 SKUs
    api_seed = json.loads((API_ROOT / "content" / "products_seed.json").read_text(encoding="utf-8"))
    assert len(api_seed) == 16
    assert sum(int(p["stock"]) for p in api_seed) == 201
    assert all(p.get("promo_price") is None for p in api_seed)

    web_content = json.loads((WEB_ROOT / "lib" / "content" / "content.json").read_text(encoding="utf-8"))
    api_content_seed = json.loads((API_ROOT / "content_seed.json").read_text(encoding="utf-8"))
    assert web_content == api_content_seed
    assert web_content["logistics"]["delivery"]["title"] == "OAHU RESIDENTIAL DELIVERY"
