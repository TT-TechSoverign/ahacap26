import pathlib
import sys


REPO_ROOT = pathlib.Path(__file__).resolve().parents[3]
WEB_ROOT = REPO_ROOT / "apps" / "web"
API_ROOT = REPO_ROOT / "apps" / "api"

if str(API_ROOT) not in sys.path:
    sys.path.insert(0, str(API_ROOT))

from routers.leads import _has_unapproved_external_url, _is_automated_spam_lead  # noqa: E402


def test_pass52_non808_oahu_military_transplant_and_agentic_lead_protection():
    """Pass 52: Non-808 Oahu military/transplant residents across ~55 real Oahu neighborhoods, military housing portals, mobile image hosts, and UCP/A2A agentic bookings never hit false-positive silent drops, while B2B spam & bad shorteners remain blocked."""
    for neighborhood, phone in (
        ("Makakilo", "206-444-8899"),
        ("Halawa Heights", "310-777-2233"),
        ("Ocean Pointe", "757-888-3344"),
        ("Ward Village", "415-999-1122"),
        ("Enchanted Lake", "619-333-4455"),
        ("Aliamanu", "703-222-7788"),
        ("Hoopili", "503-666-9900"),
        ("Diamond Head", "212-888-4411"),
        ("Pearlridge", "425-777-6655"),
    ):
        assert (
            _is_automated_spam_lead(
                city=neighborhood,
                address="",
                notes="Looking for window fit check",
                first_name="Alex",
                last_name="Rivera",
                phone=phone,
                service_type="General Inquiry",
            )
            is False
        ), f"Real Oahu neighborhood {neighborhood} with mainland mobile {phone} must never be flagged as spam"

    # Oahu military housing portals & mobile photo hosts are allowlisted
    for safe_note in (
        "Moving into https://www.islandpalmcommunities.com/communities next week — need 10k BTU window AC",
        "Photo of our 26-inch wall sleeve opening: https://ibb.co/k9x2m1p",
        "HECO rebate spec check https://www.hawaiianelectric.com/products-and-services",
    ):
        assert _has_unapproved_external_url(safe_note) is False
        assert (
            _is_automated_spam_lead(
                city="Aliamanu",
                address="",
                notes=safe_note,
                first_name="Jordan",
                phone="757-444-9911",
                service_type="Window AC Installation",
            )
            is False
        )

    # UCP / A2A agentic booking with autofilled mainland city + AC intent passes cleanly
    assert (
        _is_automated_spam_lead(
            city="Washington",
            address="",
            notes="Need 12,000 BTU LG Dual Inverter window AC installed in 2nd floor bedroom",
            first_name="Chris",
            phone="206-555-2399",
            service_type="AC Installation",
        )
        is False
    )

    # B2B cold-pitch SEO spam & blocked URL shorteners are still blocked
    spam_note = "We help local businesses get into the top 3 Google Map Pack — see https://bit.ly/rank1seo"
    assert _has_unapproved_external_url(spam_note) is True
    assert (
        _is_automated_spam_lead(
            city="New York",
            address="",
            notes=spam_note,
            first_name="Growth",
            phone="646-333-9900",
            service_type="General Inquiry",
        )
        is True
    )

    # Standing rule #4: send_customer_appointment_confirmation & DEV_TEST_EMAIL untouched
    email_src = (API_ROOT / "services" / "email.py").read_text(encoding="utf-8")
    assert "async def send_customer_appointment_confirmation(" in email_src
    assert "target_customer_email = DEV_TEST_EMAIL" in email_src


def test_pass52_checkout_deeplink_fulfillment_toggle_qty_and_cartdrawer_price_truth():
    """Pass 52: /checkout?fulfillment=pickup|delivery one-time ref allows switching Pickup <-> Oahu Delivery ($50) without snapping back, supports +/- quantity & remove on deep-link/rescue items, and removes stale $895 GE ID 13 label in CartDrawer."""
    checkout_src = (WEB_ROOT / "app" / "checkout" / "page.tsx").read_text(encoding="utf-8")
    assert "appliedUrlFulfillmentRef" in checkout_src
    assert "[initialUrlFulfillment, fulfillmentMode]" not in checkout_src, (
        "Regression: [initialUrlFulfillment, fulfillmentMode] snaps user fulfillment toggles back to URL param"
    )
    assert "window.history.replaceState" in checkout_src
    assert "updateRescuedQuantity" in checkout_src
    assert "removeRescuedItem" in checkout_src
    assert "trackFunnelEvent('click_to_call'" in checkout_src

    checkout_layout_src = (WEB_ROOT / "app" / "checkout" / "layout.tsx").read_text(encoding="utf-8")
    assert "openGraph:" in checkout_layout_src
    assert "twitter:" in checkout_layout_src

    cart_drawer_src = (WEB_ROOT / "components" / "CartDrawer.tsx").read_text(encoding="utf-8")
    assert "$895" not in cart_drawer_src, "GE 8.2k 26-inch AJCQ08AWJ (ID 13) is $1,000 — never hardcode $895"
    assert "Oahu Neighborhood (e.g. Honolulu, Kailua)" in cart_drawer_src
    assert "Phone (808 or US Mobile) *" in cart_drawer_src
    assert "Waikiki" in cart_drawer_src

    checkout_form_src = (WEB_ROOT / "components" / "CheckoutForm.tsx").read_text(encoding="utf-8")
    assert "Waikiki" in checkout_form_src and "Kahaluu" in checkout_form_src

    create_session_src = (WEB_ROOT / "app" / "create-checkout-session" / "route.ts").read_text(encoding="utf-8")
    assert "payment_method_types: ['card']" in create_session_src
    assert "Waikiki" in create_session_src and "Waimanalo" in create_session_src


def test_pass52_heco_calculator_global_anchor_bridge_21town_delivery_and_mcp_server_card():
    """Pass 52: GlobalLeadAnchorBridge, HecoCostCalculatorWidget, /sizing ID 4 + $50 Delivery match bar, SpatialCaliperHUD +$50 Delivery, clean-vs-replace wall-sleeve/delivery toggles, 21-community delivery parity, and /.well-known/mcp/server-card.json."""
    bridge_src = (WEB_ROOT / "components" / "GlobalLeadAnchorBridge.tsx").read_text(encoding="utf-8")
    assert 'a[href="#quick-estimate"]' in bridge_src
    assert "focusTopmostLeadCaptureForm" in bridge_src

    root_layout_src = (WEB_ROOT / "app" / "layout.tsx").read_text(encoding="utf-8")
    assert "<GlobalLeadAnchorBridge />" in root_layout_src
    assert "/.well-known/ucp" in root_layout_src
    assert "/.well-known/agent-card.json" in root_layout_src

    error_src = (WEB_ROOT / "app" / "error.tsx").read_text(encoding="utf-8")
    assert "ChunkLoadError" in error_src
    assert "ahac_chunk_reload_ts" in error_src

    heco_widget_src = (WEB_ROOT / "components" / "HecoCostCalculatorWidget.tsx").read_text(encoding="utf-8")
    assert "0.442" in heco_widget_src
    assert "startExpressPickupCheckout" in heco_widget_src
    heco_page_src = (
        WEB_ROOT / "app" / "window-ac-electricity-cost-heco-calculator-hawaii" / "page.tsx"
    ).read_text(encoding="utf-8")
    assert "<HecoCostCalculatorWidget />" in heco_page_src

    wizard_src = (WEB_ROOT / "components" / "ACSelectorWizard.tsx").read_text(encoding="utf-8")
    assert "4: 4," in wizard_src
    assert "+$50 Delivery" in wizard_src

    caliper_src = (WEB_ROOT / "components" / "SpatialCaliperHUD.tsx").read_text(encoding="utf-8")
    assert "+$50 Delivery" in caliper_src

    cvr_src = (WEB_ROOT / "app" / "clean-vs-replace-window-ac" / "page.tsx").read_text(encoding="utf-8")
    assert "26&quot; Condo Wall Sleeve" in cvr_src
    assert "+$50 Oahu Delivery" in cvr_src

    # 21-community delivery truth + 1:1 FAQPage parity on /window-ac-delivery-service-oahu
    deliv_page_src = (WEB_ROOT / "app" / "window-ac-delivery-service-oahu" / "page.tsx").read_text(encoding="utf-8")
    deliv_layout_src = (WEB_ROOT / "app" / "window-ac-delivery-service-oahu" / "layout.tsx").read_text(encoding="utf-8")
    assert "21 Oahu" in deliv_page_src or "21 covered" in deliv_page_src or "21 residential" in deliv_page_src
    assert "22 Oahu" not in deliv_page_src
    assert "22 Oahu" not in deliv_layout_src

    # MCP Server Card discovery + Google Merchant return_policy_label + robots.ts /api/v1/products
    mcp_src = (WEB_ROOT / "app" / "api" / "mcp-server-card" / "route.ts").read_text(encoding="utf-8")
    assert "tools_http" in mcp_src and "resources" in mcp_src

    next_cfg_src = (WEB_ROOT / "next.config.js").read_text(encoding="utf-8")
    assert "/.well-known/mcp/server-card.json" in next_cfg_src

    robots_src = (WEB_ROOT / "app" / "robots.ts").read_text(encoding="utf-8")
    assert "/api/v1/products" in robots_src
    assert "/.well-known/mcp/server-card.json" in robots_src

    gmc_src = (WEB_ROOT / "app" / "api" / "google-feed" / "route.ts").read_text(encoding="utf-8")
    assert "<g:return_policy_label>all_sales_final_factory_warranty</g:return_policy_label>" in gmc_src
    assert "Plug &amp; Receptacle Type" in gmc_src or "Plug & Receptacle Type" in gmc_src

    audit_py_src = (REPO_ROOT / "scripts" / "live-seo-feed-audit.py").read_text(encoding="utf-8")
    assert "/.well-known/mcp/server-card.json" in audit_py_src
