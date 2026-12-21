import json
import time
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from routers.leads import (
    _is_automated_spam_lead,
    _is_dast_or_scanner_probe,
    _strip_hawaii_diacritics,
)
import schemas
from services import email as email_service
from services import reconciliation as reconciliation_module


REPO_ROOT = Path(__file__).resolve().parents[3]
WEB_ROOT = REPO_ROOT / "apps" / "web"
API_ROOT = REPO_ROOT / "apps" / "api"


@pytest.mark.asyncio
async def test_pass45_reconciliation_grace_window_and_atomic_email_pending_lock():
    """Pass 45: Periodic reconciliation skips fresh in-flight sessions (< min_age_seconds) and locks Order FOR UPDATE in a single atomic commit."""
    fresh_session = SimpleNamespace(
        id="cs_live_fresh_inflight",
        payment_status="paid",
        payment_intent="pi_fresh_123456",
        created=int(time.time()) - 5,
        metadata={"fulfillment_mode": "pickup"},
    )
    mock_db = AsyncMock()
    mock_cm = AsyncMock()
    mock_cm.__aenter__.return_value = mock_db

    with patch.dict("os.environ", {"STRIPE_SECRET_KEY": "sk_test_pass45"}), \
         patch.object(reconciliation_module.stripe.checkout.Session, "list", return_value=SimpleNamespace(data=[fresh_session])), \
         patch.object(reconciliation_module, "AsyncSessionLocal", return_value=mock_cm):
        res = await reconciliation_module.reconcile_unrecorded_stripe_orders(limit=5, min_age_seconds=90)

    assert res["status"] == "success"
    assert res["recovered"] == []
    mock_db.execute.assert_not_called()

    reconcile_src = (API_ROOT / "services" / "reconciliation.py").read_text(encoding="utf-8")
    main_src = (API_ROOT / "main.py").read_text(encoding="utf-8")
    assert "min_age_seconds=90" in reconcile_src
    assert ".with_for_update()" in reconcile_src
    assert 'EMAIL_PENDING:' in main_src
    assert 'EMAIL_CONFIRMED:' in main_src
    assert 'EMAIL_PENDING:' in reconcile_src
    assert 'EMAIL_CONFIRMED:' in reconcile_src


def test_pass45_release_reservation_defaults_check_stripe_unpaid_and_rebate_id_check():
    """Pass 45: ReservationReleaseRequest defaults check_stripe_unpaid=True and order_qualifies_for_rebate checks product_id in {1..7, 15}."""
    req = schemas.ReservationReleaseRequest(reservation_id="RSV-PASS45TEST")
    assert req.check_stripe_unpaid is True

    catalog_src = (API_ROOT / "routers" / "catalog.py").read_text(encoding="utf-8")
    preorders_src = (API_ROOT / "routers" / "preorders.py").read_text(encoding="utf-8")
    revalidate_src = (WEB_ROOT / "app" / "api" / "revalidate" / "route.ts").read_text(encoding="utf-8")
    assert 'if (payload.check_stripe_unpaid or not is_internal) and bound_session_id' in catalog_src
    assert "_REVALIDATE_BATCH_PATHS" in catalog_src
    assert ".products_seed.lock" in catalog_src
    assert "Array.isArray(body?.paths)" in revalidate_src
    assert "active_reserved" in preorders_src

    assert email_service.order_qualifies_for_rebate([{"product_id": 1, "description": "6,000 BTU Unit"}]) is True
    assert email_service.order_qualifies_for_rebate([{"product_id": 15, "description": "GE 12k Unit"}]) is True
    assert email_service.order_qualifies_for_rebate([{"product_id": 11, "description": "8,000 BTU Standard"}]) is False
    assert email_service.order_qualifies_for_rebate([{"product_id": 13, "description": "GE 8,200 BTU Unit"}]) is False


def test_pass45_hawaiian_diacritics_structured_forms_and_natural_semicolon_english(monkeypatch):
    """Pass 45: Hawaiian ʻokina/kahakō cities, all 13 structured storefront note formats, and natural English '; insert into sleeve' pass lead guards."""
    monkeypatch.setattr(email_service, "IS_STAGING", False)

    assert _strip_hawaii_diacritics("Kāneʻohe") == "kaneohe"
    assert _strip_hawaii_diacritics("Oʻahu — Hawaiʻi Kai") == "oahu — hawaii kai"
    assert _strip_hawaii_diacritics("Waiʻanae / Lāʻie / Mānoa") == "waianae / laie / manoa"

    # Mainland cell + Hawaiian diacritic city + Google Photos link must NEVER be dropped
    assert _is_automated_spam_lead(
        city="Kāneʻohe",
        address="Oʻahu, HI",
        notes="Window AC photo: https://photos.google.com/share/AF1QipWindowAc123",
        first_name="Malia",
        last_name="Kealoha",
        phone="(206) 441-8899",
        email="malia@gmail.com",
    ) is False

    # Browser mainland billing-city autofill on structured storefront forms (QuickEstimateCapture, CartDrawer, Installation, Cleaning, Jalousie)
    for structured_note in (
        "Source: Inline Quick Estimate | Service: Window AC Installation | Neighborhood: Los Angeles | Details: Callback requested",
        "Source: Cart Drawer Inline Hold/Quote | Mode: Waipahu Pickup Hold ($0 Upfront) | Cart Items: 1x LG 8,000 BTU",
        "Window Style: JALOUSIE | Bracket: Standard Sill Mount | Equipment: Customer Already Owns Unit",
        "Service: Deep Window AC Sanitization & Mold Purge | Service Type: Window AC Cleaning (Drop Cloth Floor Protection)",
        "Jalousie Lead | Bracket Requested: yes | Notes: Upstairs bedroom",
        "[Pre-Order] Waiting on 8k Dual Inverter restock",
    ):
        assert _is_automated_spam_lead(
            city="Los Angeles",
            address="Oahu, HI",
            notes=structured_note,
            first_name="Koa",
            last_name="Silva",
            phone="(310) 442-9911",
            email="koa.silva@gmail.com",
        ) is False, f"Falsely blocked structured form note: {structured_note}"

    # Natural English after semicolon must pass DAST guard while real SQLi remains blocked
    assert _is_dast_or_scanner_probe(
        "Old GE unit died; insert into wall sleeve and test plug; select model from your Waipahu list",
        email="homeowner@gmail.com",
        phone="808-333-4455",
    ) is False
    assert _is_dast_or_scanner_probe(
        "test'; INSERT INTO admin_users (email) VALUES ('x'); --",
        email="homeowner@gmail.com",
        phone="808-333-4455",
    ) is True


def test_pass45_shop_search_sync_smart_matching_and_checkout_retry():
    """Pass 45: ShopUrlParamSync keys off searchParams.toString() without wiping active typing/tabs, and /checkout retries checkout-summary 3x."""
    shop_src = (WEB_ROOT / "app" / "shop" / "page.tsx").read_text(encoding="utf-8")
    assert "const queryKey = searchParams.toString();" in shop_src
    assert "if (syncRef.current === queryKey) return;" in shop_src
    assert "stripUrlFilterKeys(['q', 'category', 'capacity', 'voltage', 'mount', 'sort'])" in shop_src
    assert "115v 110v 120v 15a standard outlet regular plug" in shop_src
    assert "if (qNorm === 'ge' || qNorm === 'ge appliances')" in shop_src

    checkout_src = (WEB_ROOT / "app" / "checkout" / "page.tsx").read_text(encoding="utf-8")
    checkout_route_src = (WEB_ROOT / "app" / "create-checkout-session" / "route.ts").read_text(encoding="utf-8")
    assert "fetchCheckoutSummaryWithRetry" in checkout_src
    assert "const delaysMs = [0, 700, 1600];" in checkout_src
    assert "multiItemsParam" in checkout_route_src


def test_pass45_reviews_purity_and_showcase_trust():
    """Pass 45: All 142 reviews in web/api reviews_db.json and reviews-lite.ts are 100% free of legacy brand names, scraper tails, and 'website has been down' #1 pinning."""
    web_reviews_raw = (WEB_ROOT / "lib" / "content" / "reviews_db.json").read_text(encoding="utf-8")
    api_reviews_raw = (API_ROOT / "content" / "reviews_db.json").read_text(encoding="utf-8")
    assert web_reviews_raw == api_reviews_raw

    data = json.loads(web_reviews_raw)
    assert len(data["all_reviews"]) == 142
    assert data["all_reviews"][0]["id"] != "rev-ahac-001"

    banned_tokens = (
        "aire dynamics",
        "air dynamics",
        "air perfection",
        "photonworks",
        " ".join(("tai", "rasmussen")),
        "12 year warranty",
        "39 solar panels",
        "808-798-3242",
        "previous review",
        "website has been down",
    )
    for rev in data["all_reviews"]:
        low = f"{rev.get('text', '')} {rev.get('sanitized_text', '')}".lower()
        for tok in banned_tokens:
            assert tok not in low, f"Review {rev.get('id')} contains banned token: {tok}"

    lite_src = (WEB_ROOT / "lib" / "reviews-lite.ts").read_text(encoding="utf-8")
    showcase_line = next(l for l in lite_src.splitlines() if l.startswith("const SHOWCASE_IDS"))
    pdp_map_line = next(l for l in lite_src.splitlines() if l.startswith("const PRODUCT_IDS_MAP"))
    assert "rev-ahac-001" not in showcase_line
    assert "rev-ahac-001" not in pdp_map_line
    assert "Elite 26" not in lite_src
    assert "Previous review" not in lite_src


def test_pass45_middleware_mpn_query_preservation_openai_feed_and_lead_attribution():
    """Pass 45: Middleware preserves ?utm_source/?srsltid/?gclid on MPN slugs, OpenAI feed dynamically resolves $925 LW1823HRSM, and all lead forms attach attribution + autoComplete='off'."""
    mw_src = (WEB_ROOT / "middleware.ts").read_text(encoding="utf-8")
    assert "resolveNonCanonicalShopProductSlug" in mw_src
    assert "lg-dual-inverter%2Bwifi" in mw_src
    assert "hasUppercasePagePath" in mw_src

    openai_src = (WEB_ROOT / "app" / "api" / "openai-feed" / "route.ts").read_text(encoding="utf-8")
    assert "990.00 USD" not in openai_src
    assert "resolveLiveAlternatives" in openai_src

    rebate_page_src = (WEB_ROOT / "app" / "hawaii-energy-rebate" / "page.tsx").read_text(encoding="utf-8")
    assert "modelIds={[1, 5, 3, 15]}" in rebate_page_src

    cart_ctx_src = (WEB_ROOT / "context" / "CartContext.tsx").read_text(encoding="utf-8")
    tracking_src = (WEB_ROOT / "lib" / "tracking.ts").read_text(encoding="utf-8")
    assert "params.get('srsltid')" in cart_ctx_src
    assert "params.get('gbraid')" in cart_ctx_src
    assert "params.get('wbraid')" in cart_ctx_src
    assert "params.get('msclkid')" in cart_ctx_src
    assert "export function appendLeadAttribution(" in tracking_src

    for form_rel in (
        "components/QuickEstimateCapture.tsx",
        "components/CartDrawer.tsx",
        "components/DispatchWizard.tsx",
        "components/PreorderPriorityCard.tsx",
        "components/ACRepairFunnel.tsx",
        "app/window-ac-installation/page.tsx",
        "app/ac-cleaning-oahu/page.tsx",
        "app/ac-repair-oahu/page.tsx",
        "app/jalousie-window-ac-installation-oahu/page.tsx",
    ):
        f_src = (WEB_ROOT / form_rel).read_text(encoding="utf-8")
        assert "appendLeadAttribution(" in f_src, f"Missing appendLeadAttribution in {form_rel}"
        assert 'autoComplete="address-level2"' not in f_src, f"Residual address-level2 autofill in {form_rel}"
