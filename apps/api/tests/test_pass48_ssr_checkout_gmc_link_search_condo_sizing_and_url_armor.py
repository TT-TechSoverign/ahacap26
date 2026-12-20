from pathlib import Path

from routers.dev_os import _TELEMETRY_BOT_UA_RE, _strip_telemetry_pii
from routers.leads import _is_automated_spam_lead
from services import email as email_service


REPO_ROOT = Path(__file__).resolve().parents[3]
WEB_ROOT = REPO_ROOT / "apps" / "web"
API_ROOT = REPO_ROOT / "apps" / "api"


def test_pass48_two_way_lead_url_armor_off_island_photo_rescue_and_preorder_bot_block(monkeypatch):
    """Pass 48: Off-island landlords pasting allowed Google Photos/Zillow links on /contact pass, while bots cannot abuse [Pre-Order] or [Quick Estimate] prefixes from New York to smuggle unapproved URLs."""
    monkeypatch.setattr(email_service, "IS_STAGING", False)

    # 1. Off-island landlord with Chrome autofill city='Los Angeles' pasting allowed Google Photos URL on /contact
    assert (
        _is_automated_spam_lead(
            city="Los Angeles",
            address="Callback / Pickup Inquiry",
            notes="Note: Here is our condo window opening https://photos.app.goo.gl/abc123xyz | [Attribution: page=/contact]",
            first_name=" Malia",
            last_name="Landlord",
            phone="(310) 442-9911",
            email="malia@gmail.com",
            service_type="Window AC Installation",
        )
        is False
    )

    # 2. Headless bot hitting /api/v1/preorders (which auto-prepends '[Pre-Order] ') from New York with an unapproved external URL MUST be blocked
    assert (
        _is_automated_spam_lead(
            city="New York",
            address="New York",
            notes="[Pre-Order] Boost your bookings at https://shady-growth-agency.io/pitch | [Attribution: page=/shop/2-lg-dual-inverter-8-000-btu-lw8022ivsm]",
            first_name="Bot",
            last_name="Pitch",
            phone="(212) 444-7788",
            email="bot@shady-growth-agency.io",
        )
        is True
    )

    # 3. Headless bot spoofing '[Quick Estimate]' prefix from New York with unapproved external URL MUST also be blocked
    assert (
        _is_automated_spam_lead(
            city="New York",
            address="Oahu, HI",
            notes="[Quick Estimate] Visit https://cold-outreach-leads.co/demo",
            first_name="Alex",
            last_name="Spam",
            phone="(646) 332-8877",
            email="alex@cold-outreach-leads.co",
            service_type="Window AC Installation",
        )
        is True
    )

    # Standing Rule #4: Customer confirmation template & DEV_TEST_EMAIL untouched
    email_src = (API_ROOT / "services" / "email.py").read_text(encoding="utf-8")
    assert "def send_customer_appointment_confirmation(" in email_src
    assert "target_customer_email = DEV_TEST_EMAIL" in email_src


def test_pass48_backend_60s_hold_sweep_admin_active_hold_guard_and_telemetry_pii_shield():
    """Pass 48: 60s stale-hold sweep, admin cancelled-order active-hold subtraction, dual-key webhook consumption, and telemetry bot/PII stripping."""
    reconcile_src = (API_ROOT / "services" / "reconciliation.py").read_text(encoding="utf-8")
    admin_src = (API_ROOT / "routers" / "admin.py").read_text(encoding="utf-8")
    main_src = (API_ROOT / "main.py").read_text(encoding="utf-8")

    assert 'claimed_hold = await redis_client.set("lock:expire_holds"' in reconcile_src
    assert "if not is_email_only_recovery or email_dispatched:" in reconcile_src
    assert "reconcile_unrecorded_stripe_orders(limit=30, min_age_seconds=45)" in admin_src
    assert "sellable_avail = max(0, int((prod_obj.stock if prod_obj else 0) or 0) - active_hold_qty)" in admin_src
    assert 'new_status="CONSUMED",' in main_src
    assert "resolved_pid_int = _resolve_stripe_line_item_product_id(li)" in main_src

    # Telemetry bot UA filter & recursive PII stripper
    for bot_ua in (
        "Mozilla/5.0 HeadlessChrome/131.0.0.0",
        "Storebot-Google/1.0",
        "Mozilla/5.0 (compatible; OAI-SearchBot/1.0)",
        "python-requests/2.32.0",
    ):
        assert _TELEMETRY_BOT_UA_RE.search(bot_ua) is not None

    cleaned = _strip_telemetry_pii(
        {
            "category": "Shop",
            "email": "secret@customer.com",
            "phone": "808-222-3344",
            "phone_number": "808-488-1111",
            "nested": {"first_name": "Keoni", "btu": 12000, "phone_number": "808-999-1111"},
        }
    )
    assert "email" not in cleaned
    assert "phone" not in cleaned
    assert cleaned["phone_number"] == "808-488-1111"
    assert "first_name" not in cleaned["nested"]
    assert "phone_number" not in cleaned["nested"]
    assert cleaned["nested"]["btu"] == 12000


def test_pass48_409_is_available_contract_ssr_checkout_deeplink_and_gmc_ucp_feeds():
    """Pass 48: 409 conflict handlers check is_available===false, /checkout renders ?sku= synchronously for StoreBot-Google + paused rescue + OOS swaps + 1-tap post-order pills, and GMC/UCP feeds expose checkout_link_template & service_booking."""
    inv_src = (WEB_ROOT / "lib" / "use-live-inventory.ts").read_text(encoding="utf-8")
    cf_src = (WEB_ROOT / "components" / "CheckoutForm.tsx").read_text(encoding="utf-8")
    co_src = (WEB_ROOT / "app" / "checkout" / "page.tsx").read_text(encoding="utf-8")
    qec_src = (WEB_ROOT / "components" / "QuickEstimateCapture.tsx").read_text(encoding="utf-8")
    gmc_src = (WEB_ROOT / "app" / "api" / "google-feed" / "route.ts").read_text(encoding="utf-8")
    ucp_src = (WEB_ROOT / "app" / "api" / "ucp" / "route.ts").read_text(encoding="utf-8")
    pj_src = (WEB_ROOT / "app" / "api" / "products-json" / "route.ts").read_text(encoding="utf-8")
    oai_src = (WEB_ROOT / "app" / "api" / "openai-feed" / "route.ts").read_text(encoding="utf-8")
    mw_src = (WEB_ROOT / "middleware.ts").read_text(encoding="utf-8")
    trk_src = (WEB_ROOT / "lib" / "tracking.ts").read_text(encoding="utf-8")

    # 409 ValidationResult.is_available parity
    assert "r.is_available === false || r.valid === false" in inv_src
    assert "cr?.is_available === false || cr?.valid === false" in cf_src

    # Synchronous SSR /checkout deep-link, ?canceled=1|true, auto-open paused hold form, OOS swaps, & post-order 1-tap opening pills
    assert "const urlRequestedEntries = parseUrlCheckoutEntries(searchParams);" in co_src
    assert "useState<boolean>(isCanceledReturn)" in co_src
    assert "CHECKOUT_OOS_REPLACEMENT_IDS" in co_src
    assert "Buy This Model Only" in co_src
    assert "postOrderWindowType" in co_src
    assert "compact = false," in qec_src

    # GMC <g:checkout_link_template>, UCP catalog_summary + service_booking + catalog_items, products.json & OpenAI OOS checkout_url
    assert "<g:checkout_link_template>" in gmc_src
    assert "<g:shipping_label>oahu_waipahu_local_only</g:shipping_label>" in gmc_src
    assert "catalog_summary: inventorySummary" in ucp_src
    assert "service_booking:" in ucp_src
    assert "catalog_items: catalogItems" in ucp_src
    assert "delivery_checkout_url:" in pj_src
    assert "option1: 'Default Title'" in pj_src
    assert "return_policy_category: 'https://schema.org/MerchantReturnNotPermitted'" in oai_src
    assert "maxLength = 3900" in trk_src
    assert "ident?.brand === 'GE' ? 'GE Appliances'" in trk_src

    # Natural-slug & /checkout/success 301 redirects
    assert "if (pathLower === '/checkout/success')" in mw_src
    assert "'/condo-window-ac-installation-honolulu': '/high-rise-condo-ac-rules-honolulu'" in mw_src
    assert "'/115v-vs-230v-window-ac-oahu': '/shop/window-ac-plug-guide'" in mw_src


def test_pass48_shop_sqft_search_sizing_wall_sleeve_toggle_silo_fold_and_zero_instant_rebate():
    """Pass 48: /shop sq-ft/living-room/R-32 search + zero-result rescue, /sizing Window vs 26\" Wall-Sleeve toggle, /contact canonical service normalizer, elevated symptom forms, clickable Pillar MPN rows, and 0 'instant $45' strings."""
    shop_src = (WEB_ROOT / "app" / "shop" / "page.tsx").read_text(encoding="utf-8")
    wiz_src = (WEB_ROOT / "components" / "ACSelectorWizard.tsx").read_text(encoding="utf-8")
    disp_src = (WEB_ROOT / "components" / "DispatchWizard.tsx").read_text(encoding="utf-8")
    nav_src = (WEB_ROOT / "components" / "NavbarV2.tsx").read_text(encoding="utf-8")
    sticky_src = (WEB_ROOT / "components" / "MobileStickyBottomBar.tsx").read_text(encoding="utf-8")
    pillar_src = (WEB_ROOT / "components" / "OahuPillarPageBody.tsx").read_text(encoding="utf-8")

    assert "matchesSqFtWithModifiers" in shop_src
    assert "Request $0 Sizing / Hold Callback" in shop_src
    assert "window.addEventListener('ahac:inventory-refresh', handleInventoryRefresh)" in shop_src
    assert "const [openingType, setOpeningType] = useState<'window' | 'wall_sleeve'>('window');" in wiz_src
    assert "const normalizeWizardService = (raw?: string | null): string =>" in disp_src
    assert "if (pathname === '/shop')" in nav_src
    assert "<span>$0 Est.</span>" in sticky_src
    assert "resolvePillarRowPdpHref" in pillar_src

    # Elevated forms carry data-lead-capture="true" BEFORE educational deep-dive sections
    for rel_page, form_marker, below_marker in (
        ("jalousie-window-ac-installation-oahu/page.tsx", 'id="install-form" data-lead-capture="true"', "Engineered Jalousie Cutaway Mounting"),
        ("ac-blowing-warm-air-troubleshooting-oahu/page.tsx", 'id="diagnostic-form" data-lead-capture="true"', "Why Air Conditioners Blow Warm Air on Oahu"),
        ("ac-dripping-water-inside-house-repair/page.tsx", 'id="leak-form" data-lead-capture="true"', "Why Air Conditioners Leak Inside Oahu Homes"),
        ("ac-mold-removal-cleaning-oahu/page.tsx", "Cleaning Silo: Mold Removal", "ROUTINE SANITIZATION"),
        ("ac-smells-musty-mildew-hawaii/page.tsx", "Symptom: Musty Mildew Odor", "The 4 Culprits Behind the Stench"),
    ):
        src = (WEB_ROOT / "app" / rel_page).read_text(encoding="utf-8")
        assert src.index(form_marker) < src.index(below_marker), f"Form not elevated above fold on {rel_page}"

    # Zero 'instant $45' rebate claims on energy-star & electricity-cost pages
    es_src = (WEB_ROOT / "app" / "energy-star-window-air-conditioners-hawaii" / "page.tsx").read_text(encoding="utf-8").lower()
    heco_src = (WEB_ROOT / "app" / "window-ac-electricity-cost-heco-calculator-hawaii" / "page.tsx").read_text(encoding="utf-8").lower()
    assert "instant $45" not in es_src
    assert "instant $45" not in heco_src
