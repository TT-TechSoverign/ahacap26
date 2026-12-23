"""
Epoch 21 Pass 55 Regression & Functional Test Suite:
1. /sizing (ACSelectorWizard.tsx): +$50 Oahu Delivery Express Checkout toggle, in-card 2-field $0 hold drawer, sizing_wizard_start Dev OS beacon.
2. 22-City Funnels: LocalServiceFunnel inline 2-field drawers, LocalizedSEOBody md:hidden mobile quick-buy strip, /service-areas WindowAcQuickShop elevation, ACRepairFunnel Submit above <details>.
3. Zero-Typing Post-Purchase & Pre-Order: POST /api/v1/orders/post-purchase-install (zero PII, unpaid 409, invalid 400, missing phone 422, cs_test_ [TEST SESSION] CEO safety tag, idempotency), checkout scope chips, PreorderPriorityCard in-stock alternatives.
4. Zero-Height-Change Quick Find popover (NavbarV2 >220px scroll-hide threshold, MobileStickyHeader, MobileDrawerMenu live typeahead, zero SSR /shop?q= <a> links).
5. 5 passive-link guides upgraded to 1-tap Express Checkout + all 9 custom symptom/install forms upgraded (Submit above <details>, Array.isArray 422, exp_lead_cta_copy, /shop post-submit bridge).
6. promo_price < price guards, "gtin" alongside "gtin12" parity, mcp_server_card cross-links, and standing seed/email guardrails.
"""

import json
import os
import sys
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

import pytest
from fastapi.testclient import TestClient

REPO_ROOT = Path(__file__).resolve().parents[3]
API_DIR = REPO_ROOT / "apps" / "api"
WEB_DIR = REPO_ROOT / "apps" / "web"
if str(API_DIR) not in sys.path:
    sys.path.insert(0, str(API_DIR))


def _read(rel_path: str) -> str:
    return (REPO_ROOT / rel_path).read_text(encoding="utf-8")


# ---------------------------------------------------------------------------
# 1. /sizing (ACSelectorWizard.tsx)
# ---------------------------------------------------------------------------
def test_sizing_wizard_pass55_upgrades():
    src = _read("apps/web/components/ACSelectorWizard.tsx")
    assert "trackFunnelEvent('sizing_wizard_start'" in src
    assert "sizingFulfillment" in src
    assert "fulfillmentMode: sizingFulfillment" in src
    assert "Hold Pickup ($0)" in src
    assert "Unit + Install ($0)" in src
    assert "ahac_fax_ext_confirm" in src
    assert "exp_lead_cta_copy" in src
    assert "hasValidPromoPrice" in src


# ---------------------------------------------------------------------------
# 2. 22-City Funnels, /service-areas & ACRepairFunnel
# ---------------------------------------------------------------------------
def test_city_funnels_and_service_areas_pass55():
    lsf = _read("apps/web/components/LocalServiceFunnel.tsx")
    assert "handleCardLeadSubmit" in lsf
    assert "openCardId" in lsf
    assert "ahac_fax_ext_confirm" in lsf
    assert "exp_lead_cta_copy" in lsf
    assert 'href="/shop"' in lsf

    seo_body = _read("apps/web/components/LocalizedSEOBody.tsx")
    strip_idx = seo_body.index("md:hidden mb-5 space-y-3")
    table_idx = seo_body.index('<div className="overflow-x-auto">')
    assert strip_idx < table_idx, "Mobile quick-buy strip must sit ABOVE the horizontal table wrapper"
    for pid in (11, 1, 3, 5, 15, 6):
        assert f"handleQuickBuy({pid})" in seo_body or f"id: {pid}," in seo_body

    svc = _read("apps/web/app/service-areas/page.tsx")
    qs_idx = svc.index("<WindowAcQuickShop")
    reg_idx = svc.index("{/* Regions Layout */}")
    assert qs_idx < reg_idx, "WindowAcQuickShop must be elevated above the regional city grids"
    assert svc.count("<WindowAcQuickShop") == 1

    acr = _read("apps/web/components/ACRepairFunnel.tsx")
    submit_idx = acr.index('type="submit"')
    details_idx = acr.index("<details")
    assert submit_idx < details_idx, "ACRepairFunnel Submit button must appear above optional <details>"
    assert "exp_lead_cta_copy" in acr
    assert "expandBareOahuZipToTown" in acr


# ---------------------------------------------------------------------------
# 3. Zero-Typing Post-Purchase & Pre-Order Alternatives
# ---------------------------------------------------------------------------
def test_post_purchase_install_endpoint_contracts():
    import main as api_main

    client = TestClient(api_main.app)

    # Invalid session_id -> 400
    with patch.object(api_main, "check_rate_limit", new=AsyncMock(return_value=True)):
        r_bad = client.post("/api/v1/orders/post-purchase-install", json={"session_id": "invalid_sid"})
        assert r_bad.status_code == 400

    valid_sid = "cs_test_a1Pass55TestSessionId01234567890"
    api_main._POST_ORDER_INSTALL_CACHE.pop(valid_sid, None)

    # Unpaid Stripe session -> 409
    unpaid_sess = SimpleNamespace(payment_status="unpaid", metadata={}, line_items=SimpleNamespace(data=[]))
    with patch.dict(os.environ, {"STRIPE_SECRET_KEY": "sk_test_dummy_key_pass55"}), \
         patch.object(api_main, "check_rate_limit", new=AsyncMock(return_value=True)), \
         patch("stripe.checkout.Session.retrieve", return_value=unpaid_sess):
        r_unpaid = client.post("/api/v1/orders/post-purchase-install", json={"session_id": valid_sid})
        assert r_unpaid.status_code == 409

    # Missing phone on paid session -> 422
    no_phone_sess = SimpleNamespace(
        payment_status="paid",
        metadata={"source": "storefront"},
        customer_details={"name": "No Phone Buyer", "email": "buyer@example.com", "phone": "", "address": {"city": "Waipahu"}},
        shipping_details={},
        payment_intent="pi_pass55_nophone",
        line_items=SimpleNamespace(data=[{"description": "LG Dual Inverter 12,000 BTU", "quantity": 1}]),
    )
    with patch.dict(os.environ, {"STRIPE_SECRET_KEY": "sk_test_dummy_key_pass55"}), \
         patch.object(api_main, "check_rate_limit", new=AsyncMock(return_value=True)), \
         patch("stripe.checkout.Session.retrieve", return_value=no_phone_sess):
        r_nophone = client.post("/api/v1/orders/post-purchase-install", json={"session_id": valid_sid})
        assert r_nophone.status_code == 422

    # Paid cs_test_ session with valid phone -> 200, ZERO PII echoed, [TEST SESSION] tag, idempotent replay
    created_leads = []

    class _FakeDbSession:
        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

        def add(self, obj):
            created_leads.append(obj)

        async def commit(self):
            return None

        async def refresh(self, obj):
            obj.id = 9955

        async def execute(self, *args, **kwargs):
            return SimpleNamespace(scalar_one_or_none=lambda: None)

    paid_sess = SimpleNamespace(
        payment_status="paid",
        metadata={"source": "storefront"},
        customer_details={
            "name": "Keanu Testbuyer",
            "email": "private-pii@example.com",
            "phone": "808-555-0199",
            "address": {"city": "Pearl City", "postal_code": "96782", "line1": "123 Secret St"},
        },
        shipping_details={},
        payment_intent="pi_pass55_ok9988",
        line_items=SimpleNamespace(data=[{"description": "LG Dual Inverter 10,000 BTU (LW1022IVSM)", "quantity": 1}]),
    )

    spawned = []
    def _fake_spawn(coro):
        spawned.append(coro)
        try:
            coro.close()
        except Exception:
            pass

    with patch.dict(os.environ, {"STRIPE_SECRET_KEY": "sk_test_dummy_key_pass55"}), \
         patch.object(api_main, "check_rate_limit", new=AsyncMock(return_value=True)), \
         patch("cache.redis_client", None), \
         patch("stripe.checkout.Session.retrieve", return_value=paid_sess), \
         patch.object(api_main, "AsyncSessionLocal", return_value=_FakeDbSession()), \
         patch.object(api_main, "_spawn_detached_webhook_task", side_effect=_fake_spawn):
        r_ok = client.post(
            "/api/v1/orders/post-purchase-install",
            json={
                "session_id": valid_sid,
                "opening_type": "jalousie",
                "scope_flags": ["Replacing Old AC", "Condo / AOAO", "Malicious Ignored Flag"],
                "ab_tag": "exp_lead_cta_copy:B",
            },
        )
        assert r_ok.status_code == 200
        body = r_ok.json()
        assert body["status"] == "ok"
        assert body["lead_id"] == 9955
        assert body["already_requested"] is False
        body_str = json.dumps(body)
        # ZERO PII echoed back
        for secret in ("Keanu", "private-pii@example.com", "808-555-0199", "123 Secret St"):
            assert secret not in body_str

        assert len(created_leads) == 1
        assert "[TEST SESSION]" in created_leads[0].notes
        assert "Replacing Old AC" in created_leads[0].notes
        assert "Condo / AOAO" in created_leads[0].notes
        assert "Malicious Ignored Flag" not in created_leads[0].notes

        # Idempotent replay returns already_requested=True and creates no second lead
        r_dup = client.post(
            "/api/v1/orders/post-purchase-install",
            json={"session_id": valid_sid, "opening_type": "jalousie"},
        )
        assert r_dup.status_code == 200
        assert r_dup.json()["already_requested"] is True
        assert r_dup.json()["lead_id"] == 9955
        assert len(created_leads) == 1

    api_main._POST_ORDER_INSTALL_CACHE.pop(valid_sid, None)


def test_checkout_and_preorder_pass55_ui():
    co = _read("apps/web/app/checkout/page.tsx")
    assert "/api/v1/orders/post-purchase-install" in co
    for chip in ("Replacing Old AC", "Condo / AOAO", "Upstairs / 2nd+ Floor"):
        assert chip in co
    assert "Use a different callback phone number" in co

    pre = _read("apps/web/components/PreorderPriorityCard.tsx")
    assert "getPreorderAlternativeIds" in pre
    assert "startExpressPickupCheckout" in pre
    assert "if (productId === 2) return [1, 3, 11];" in pre
    assert "if (productId === 10) return [7, 9];" in pre


# ---------------------------------------------------------------------------
# 4. Zero-Height-Change Global Quick Find & Typeahead
# ---------------------------------------------------------------------------
def test_quick_find_zero_ssr_faceted_links():
    qf = _read("apps/web/lib/quick-find.ts")
    assert 'href="/shop?' not in qf
    assert "/shop?q=" not in qf

    nav = _read("apps/web/components/NavbarV2.tsx")
    assert "latest > 220 && direction === \"down\" && !quickFindOpen" in nav
    assert "quickFindOpen && (" in nav
    assert 'href="/shop?' not in nav
    assert "hasValidPromoPrice" in nav

    mob = _read("apps/web/components/MobileStickyHeader.tsx")
    assert "quickFindOpen && (" in mob
    assert 'href="/shop?' not in mob
    assert "hasValidPromoPrice" in mob

    drawer = _read("apps/web/components/MobileDrawerMenu.tsx")
    assert "searchQuickFind" in drawer
    assert 'href="/shop?' not in drawer


# ---------------------------------------------------------------------------
# 5. 5 Guides + 9 Custom Symptom/Install Forms
# ---------------------------------------------------------------------------
def test_five_guides_express_checkout():
    pillar = _read("apps/web/components/OahuPillarPageBody.tsx")
    assert "resolvePillarRowProductIds" in pillar
    assert "fulfillmentMode: tableFulfillment" in pillar
    assert "hasValidPromoPrice" in pillar

    nema = _read("apps/web/app/230v-window-ac-outlet-nema-6-15-6-20-oahu/page.tsx")
    assert '"productIds": [5]' in nema
    assert '"productIds": [6, 7]' in nema
    assert '"productIds": [9, 7]' in nema

    for guide in (
        "apps/web/app/shop/lg-dual-inverter-8000-btu-oahu/page.tsx",
        "apps/web/app/small-room-window-ac-6000-8000-btu/page.tsx",
        "apps/web/app/low-voltage-window-ac-115v-oahu/page.tsx",
        "apps/web/app/shop/oahu-window-ac-warehouse/inventory-grid.tsx",
    ):
        gsrc = _read(guide)
        assert "startExpressPickupCheckout" in gsrc, f"{guide} missing 1-tap Express Checkout"
        assert "hasValidPromoPrice" in gsrc, f"{guide} missing hasValidPromoPrice guard"
        assert "fulfillmentMode" in gsrc, f"{guide} missing pickup/delivery toggle"


@pytest.mark.parametrize(
    "form_path",
    [
        "apps/web/app/ac-blowing-warm-air-troubleshooting-oahu/page.tsx",
        "apps/web/app/ac-cleaning-oahu/page.tsx",
        "apps/web/app/ac-dripping-water-inside-house-repair/page.tsx",
        "apps/web/app/ac-freezing-up-ice-on-coils-hawaii/page.tsx",
        "apps/web/app/ac-keeps-tripping-breaker-hawaii/page.tsx",
        "apps/web/app/ac-repair-oahu/page.tsx",
        "apps/web/app/blinking-light-error-codes-ac-repair/page.tsx",
        "apps/web/app/jalousie-window-ac-installation-oahu/page.tsx",
        "apps/web/app/window-ac-installation/page.tsx",
    ],
)
def test_nine_custom_forms_parity(form_path: str):
    src = _read(form_path)
    submit_idx = src.index('type="submit"')
    details_idx = src.index("<details")
    assert submit_idx < details_idx, f"{form_path}: Submit button must sit ABOVE optional <details>"
    assert "Array.isArray(errBody?.detail)" in src, f"{form_path}: missing Array.isArray 422 parsing"
    assert "exp_lead_cta_copy" in src, f"{form_path}: missing exp_lead_cta_copy A/B hook"
    assert "expandBareOahuZipToTown" in src, f"{form_path}: missing ZIP->town expander"
    assert '/shop"' in src, f"{form_path}: missing /shop post-submit bridge"


# ---------------------------------------------------------------------------
# 6. promo_price < price Guards, "gtin" Parity & mcp_server_card Cross-Links
# ---------------------------------------------------------------------------
def test_promo_gtin_mcp_and_standing_guardrails():
    layout = _read("apps/web/app/shop/[slug]/layout.tsx")
    assert '"gtin": gtin12, "gtin12": gtin12' in layout

    for feed_path in (
        "apps/web/app/api/openai-feed/route.ts",
        "apps/web/app/api/ucp/route.ts",
        "apps/web/app/api/agent-card/route.ts",
    ):
        assert "/.well-known/mcp/server-card.json" in _read(feed_path), f"{feed_path} missing mcp_server_card link"

    pdp = _read("apps/web/app/shop/[slug]/page.tsx")
    assert "product.promo_price > 0 &&\n        product.promo_price < product.price" in pdp
    assert "alt.promo_price > 0 && alt.promo_price < alt.price" in pdp
    assert "product.promo_price > 0 && product.promo_price < product.price" in pdp

    shop = _read("apps/web/app/shop/page.tsx")
    assert "liveItem.promo_price > 0 && liveItem.promo_price < liveItem.price" in shop
    assert "product.promo_price < product.price" in shop

    audit = _read("scripts/live-seo-feed-audit.py")
    assert "float(promo_price) > 0 and float(promo_price) < base_price" in audit
    assert "mcp_server_card" in audit
    assert "gtin_node != gtin12_node" in audit

    # Standing seed guardrails: 205 total units & promo_price strictly null across all 16 SKUs
    seed_data = json.loads(_read("apps/api/content/products_seed.json"))
    assert len(seed_data) == 16
    assert sum(int(p["stock"]) for p in seed_data) == 205
    assert all(p.get("promo_price") is None for p in seed_data)
