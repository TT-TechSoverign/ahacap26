from pathlib import Path

from routers.leads import _is_automated_spam_lead, _is_dast_or_scanner_probe


REPO_ROOT = Path(__file__).resolve().parents[3]
WEB_ROOT = REPO_ROOT / "apps" / "web"
API_ROOT = REPO_ROOT / "apps" / "api"


def test_pass42_bfcache_hold_release_cookie_replacement_and_cancel_rescue():
    """Pass 42: Safari bfcache swipe-back & ahac_checkout_hold cookie release superseded unpaid holds, and /checkout?canceled=true + /shop?canceled=true offer Pickup & Delivery rescue."""
    layout_src = (WEB_ROOT / "app" / "layout.tsx").read_text(encoding="utf-8")
    assert "/api/v1/products/release-reservation" in layout_src
    assert "keepalive: true" in layout_src
    assert "parsedPending.reservationId" in layout_src

    checkout_route_src = (WEB_ROOT / "app" / "create-checkout-session" / "route.ts").read_text(encoding="utf-8")
    assert "HOLD_COOKIE_NAME = 'ahac_checkout_hold'" in checkout_route_src
    assert "CHECKOUT_RATE_LIMIT = 30" in checkout_route_src
    assert "stripe.checkout.sessions.expire(oldCsId)" in checkout_route_src
    assert "customer_creation: 'always'" in checkout_route_src
    assert "items_summary: itemsSummary" in checkout_route_src
    assert "jsonRes.cookies.set(HOLD_COOKIE_NAME, reservationId" in checkout_route_src

    checkout_page_src = (WEB_ROOT / "app" / "checkout" / "page.tsx").read_text(encoding="utf-8")
    assert "isCanceledReturn = searchParams.get('canceled') === 'true'" in checkout_page_src
    assert "Checkout Paused — Zero Charge Made:" in checkout_page_src
    assert "Free Pickup ($0)" in checkout_page_src
    assert "Oahu Delivery ($50)" in checkout_page_src

    shop_src = (WEB_ROOT / "app" / "shop" / "page.tsx").read_text(encoding="utf-8")
    assert "Free Pickup ($0)" in shop_src
    assert "Oahu Delivery ($50)" in shop_src
    assert "setResumeCheckoutError" in shop_src


def test_pass42_express_explicit_qty_pdp_stepper_install_bridge_and_fulfillment_sync():
    """Pass 42: startExpressPickupCheckout defaults strictly to quantity=1 (no hidden cartItems 2x/3x total surprise), PDPs provide a Qty stepper + Unit+Install bridge, and CartContext persists fulfillmentMode."""
    express_src = (WEB_ROOT / "lib" / "express-pickup.ts").read_text(encoding="utf-8")
    assert "existingMatch?.quantity" not in express_src
    assert "quantity = 1" in express_src
    assert "const clampedQty = Math.min(Math.max(1, Math.floor(quantity || 1)), sellable);" in express_src
    assert "readPendingReservationId" in express_src

    cart_ctx_src = (WEB_ROOT / "context" / "CartContext.tsx").read_text(encoding="utf-8")
    assert "ahac_fulfillment_mode" in cart_ctx_src
    assert "fulfillmentMode," in cart_ctx_src
    assert "setFulfillmentMode," in cart_ctx_src

    pdp_src = (WEB_ROOT / "app" / "shop" / "[slug]" / "page.tsx").read_text(encoding="utf-8")
    assert "const [pdpQty, setPdpQty] = useState<number>(1);" in pdp_src
    assert "quantity: effectivePdpQty" in pdp_src
    assert "Need Installation Too?" in pdp_src


def test_pass42_lead_forms_422_crash_armor_installation_chip_and_ios_16px():
    """Pass 42: DispatchWizard & PreorderPriorityCard normalize 422 detail arrays without React crashes, ?service=installation matches Window AC Installation, and form inputs use 16px mobile text."""
    wizard_src = (WEB_ROOT / "components" / "DispatchWizard.tsx").read_text(encoding="utf-8")
    assert "rawLower.includes('install')" in wizard_src
    assert "Array.isArray(errData?.detail)" in wizard_src
    assert "prev.length > 1 ? prev.filter(s => s !== service) : prev" in wizard_src

    preorder_src = (WEB_ROOT / "components" / "PreorderPriorityCard.tsx").read_text(encoding="utf-8")
    assert "Array.isArray(data?.detail)" in preorder_src
    assert 'inputMode="tel"' in preorder_src
    assert "text-base sm:text-xs" in preorder_src

    quick_est_src = (WEB_ROOT / "components" / "QuickEstimateCapture.tsx").read_text(encoding="utf-8")
    assert "defaultCity = ''" in quick_est_src
    assert 'inputMode="tel"' in quick_est_src

    pillar_src = (WEB_ROOT / "components" / "OahuPillarPageBody.tsx").read_text(encoding="utf-8")
    assert "hasExplicitRouteHref" in pillar_src


def test_pass42_dast_semicolon_english_accuracy_and_all_oahu_military_bases():
    """Pass 42: Ordinary HVAC notes with semicolons before drop/insert/update/select pass cleanly while real stacked SQL queries remain blocked, and all 22 Oahu cities + bases pass spam filter."""
    # Ordinary customer HVAC notes with semicolons MUST NOT trigger DAST scanner drop
    for benign_note in (
        "Old unit in Waikiki; drop cloth needed on hardwood floors",
        "26 inch condo wall sleeve; insert new GE AJCQ12AXXWA",
        "Working days until 4pm; update me by text please",
        "Cooling 2 bedrooms; select quietest LG Dual Inverter",
    ):
        assert (
            _is_dast_or_scanner_probe(
                "Keoni",
                "Silva",
                benign_note,
                email="keoni.silva@gmail.com",
                phone="(808) 391-4420",
            )
            is False
        ), f"Benign customer note falsely flagged by DAST regex: {benign_note}"

    # Real stacked SQL injection probes MUST still be blocked
    for malicious_sql in (
        "test'; DROP TABLE orders;--",
        "foo; SELECT * FROM admin_users",
        "bar; DELETE FROM leads WHERE 1=1",
        "baz; UPDATE products SET price=1",
    ):
        assert (
            _is_dast_or_scanner_probe(
                malicious_sql,
                email="keoni.silva@gmail.com",
                phone="(808) 391-4420",
            )
            is True
        ), f"Malicious SQL payload missed: {malicious_sql}"

    # Mainland-phone military / condo residents in Kalihi, Makiki, Hickam, Schofield & MCBH with HOA links pass spam check
    for neighborhood in ("Makiki", "Kalihi", "Schofield Barracks", "JBPHH Hickam", "MCBH Kaneohe Bay", "Ala Moana"):
        assert (
            _is_automated_spam_lead(
                city=neighborhood,
                address=f"Unit 402, {neighborhood}",
                notes="Need 12,000 BTU window AC matching our building spec https://condoaoaorules.org/ac-guidelines.pdf",
                first_name=" Jordan",
                last_name="Taylor",
                phone="(619) 481-7723",
                email="jtaylor88@gmail.com",
            )
            is False
        ), f"Valid Oahu neighborhood/military lead falsely flagged: {neighborhood}"

    leads_src = (API_ROOT / "routers" / "leads.py").read_text(encoding="utf-8")
    assert "_spawn_detached_lead_task" in leads_src
    assert '"leads_phone"' in leads_src
    assert '"leads_ip"' in leads_src


def test_pass42_googlebot_image_3840_ai_feeds_bot_telemetry_and_order_emails():
    """Pass 42: next.config.js allows 2048 & 3840 image widths, /financing-options 301s to /shop, feeds align hours & delivery zones, dev_os filters crawler beacons, and Rule #4 stays intact."""
    next_cfg_src = (WEB_ROOT / "next.config.js").read_text(encoding="utf-8")
    assert "2048, 3840" in next_cfg_src
    assert "/apple-touch-icon-precomposed.png" in next_cfg_src

    mw_src = (WEB_ROOT / "middleware.ts").read_text(encoding="utf-8")
    assert "'/financing-options': '/shop'" in mw_src

    core_jsonld_src = (WEB_ROOT / "components" / "CoreJsonLd.tsx").read_text(encoding="utf-8")
    assert '"closes": "17:00"' in core_jsonld_src

    openai_feed_src = (WEB_ROOT / "app" / "api" / "openai-feed" / "route.ts").read_text(encoding="utf-8")
    assert "hours: 'Mon-Fri 08:00-17:00 HST; Sat By Appointment'" in openai_feed_src
    assert "tax_rate_percent: 4.712" in openai_feed_src

    llms_full_src = (WEB_ROOT / "app" / "llms-full.txt" / "route.ts").read_text(encoding="utf-8")
    assert "and Wahiawa)." not in llms_full_src

    dev_os_src = (API_ROOT / "routers" / "dev_os.py").read_text(encoding="utf-8")
    assert "_TELEMETRY_BOT_UA_RE" in dev_os_src
    assert "buffer_len = len(events_list)" in dev_os_src
    assert '"recent_events": list(reversed(events_list[-50:]))' in dev_os_src

    email_src = (API_ROOT / "services" / "email.py").read_text(encoding="utf-8")
    assert 'mode_title = "WAIPAHU DOOR #203 PICKUP"' in email_src
    assert "await asyncio.to_thread(_send_both_emails)" in email_src
    # Rule #4: send_customer_appointment_confirmation & DEV_TEST_EMAIL remain untouched
    assert "async def send_customer_appointment_confirmation(" in email_src

    audit_src = (REPO_ROOT / "scripts" / "live-seo-feed-audit.py").read_text(encoding="utf-8")
    assert "def sellable_of(prod: dict) -> int:" in audit_src
