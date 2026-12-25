"""
Epoch 21 Pass 57 Regression & Guardrail Test Suite:
1. Attribution preservation in PostgreSQL leads.notes & record_ab_verified_lead parsing.
2. Clean CEO dispatch email formatting (Lead #307 exact reproduction):
   - Zero raw [Attribution: ...], [AB:...], ab=exp_..., or page=/ strings in HTML/text.
   - Plain-English 'Found Us Via' channel translation (Google Organic, ChatGPT, Bing, Direct, Shopping).
   - Deduplicated Address rendering (Honolulu, HI single line + neighborhood hint vs real street + city/ZIP).
   - US/808 phone formatting (8084283573 -> (808) 428-3573) with clean tel: href & single parens.
   - Bulletproof iOS Outlook dark-mode header & inline table-wrapped CTA buttons.
   - XSS escaping via safe_html inside parsed notes & addresses.
3. crm_bridge.sync_lead_to_crm human-readable notes & deduplicated address.
4. QuickEstimateCapture.tsx compact optional fields (Email, Street/Condo, AC/Window Details),
   only Name & Phone required, real street address sent, zero duplicated city placeholders across forms.
5. Standing guardrails (send_customer_appointment_confirmation, DEV_TEST_EMAIL, CEO routing,
   205-unit seed with promo_price: null, payment_method_types=['card'], zero raw public mailto:).
"""

import json
import re
from datetime import datetime, timezone
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

try:
    from routers import dev_os as dev_os_router
    from routers import leads as leads_router
    from services import crm_bridge
    from services import email as email_module
except ImportError:
    from apps.api.routers import dev_os as dev_os_router
    from apps.api.routers import leads as leads_router
    from apps.api.services import crm_bridge
    from apps.api.services import email as email_module

REPO_ROOT = Path(__file__).resolve().parents[3]

LEAD_307_NOTES = (
    "Source: Homepage Hero Zero-Scroll Callback | Service: Window AC Installation | "
    "Neighborhood: Honolulu | Details: Callback requested | "
    "[Attribution: page=/ | src=google | med=organic | "
    "ab=exp_home_hero_cta:B,exp_card_express_cta:A,exp_lead_cta_copy:B,exp_mobile_sticky_dock:A]"
)


def _read(rel_path: str) -> str:
    return (REPO_ROOT / rel_path).read_text(encoding="utf-8")


def _decode_mime(msg) -> tuple[str, str]:
    plain_text = ""
    html_body = ""
    for part in msg.walk():
        ctype = part.get_content_type()
        payload = part.get_payload(decode=True)
        if not payload:
            continue
        decoded = payload.decode("utf-8", errors="ignore")
        if ctype == "text/plain":
            plain_text = decoded
        elif ctype == "text/html":
            html_body = decoded
    return plain_text, html_body


@pytest.mark.asyncio
async def test_attribution_preserved_in_db_and_ab_scoreboard():
    """create_lead MUST store raw [Attribution: ... ab=exp_...] intact in lead.notes and feed record_ab_verified_lead."""
    captured_leads = []

    async def _fake_refresh(obj):
        obj.id = 307

    fake_db = AsyncMock()
    fake_db.add = MagicMock(side_effect=lambda obj: captured_leads.append(obj))
    fake_db.commit = AsyncMock()
    fake_db.refresh = AsyncMock(side_effect=_fake_refresh)

    fake_request = SimpleNamespace(headers={"X-Real-IP": "66.8.100.42"})
    lead_payload = leads_router.LeadCreate(
        first_name="Kenneth",
        last_name="Oshiro",
        email="",
        phone="8084283573",
        address="",
        city="Honolulu",
        zip="",
        service_type="Window AC Installation",
        urgency="standard",
        notes=LEAD_307_NOTES,
        ahac_fax_ext_confirm="",
    )

    recorded_ab_notes = []
    spawned_tasks = []

    def _capture_task(coro, label):
        spawned_tasks.append(label)
        coro.close()

    with patch.object(leads_router, "get_client_ip", return_value="66.8.100.42"), \
         patch.object(leads_router, "check_rate_limit", new=AsyncMock(return_value=True)), \
         patch.object(leads_router.cache_module, "redis_client", None), \
         patch.object(leads_router, "_spawn_detached_lead_task", side_effect=_capture_task), \
         patch.object(dev_os_router, "record_ab_verified_lead", new=AsyncMock(side_effect=lambda n: recorded_ab_notes.append(n))):
        resp = await leads_router.create_lead(
            lead_data=lead_payload,
            background_tasks=MagicMock(),
            request=fake_request,
            db=fake_db,
        )

    assert resp["status"] == "success"
    assert resp["lead_id"] == 307
    assert len(captured_leads) == 1
    assert "[Attribution:" in captured_leads[0].notes
    assert "ab=exp_home_hero_cta:B,exp_card_express_cta:A,exp_lead_cta_copy:B,exp_mobile_sticky_dock:A" in captured_leads[0].notes
    assert recorded_ab_notes == [captured_leads[0].notes]

    # Verify real record_ab_verified_lead increments all 4 experiments
    before_metrics = dict(dev_os_router._LOCAL_AB_METRICS)
    with patch("cache.redis_client", None):
        await dev_os_router.record_ab_verified_lead(captured_leads[0].notes)
    for field in (
        "exp_home_hero_cta:B:verified_leads",
        "exp_card_express_cta:A:verified_leads",
        "exp_lead_cta_copy:B:verified_leads",
        "exp_mobile_sticky_dock:A:verified_leads",
    ):
        assert dev_os_router._LOCAL_AB_METRICS.get(field, 0) == before_metrics.get(field, 0) + 1


@pytest.mark.asyncio
async def test_lead_307_dispatch_email_clean_notes_phone_address_and_outlook_dark_mode():
    """Lead #307 dispatch email strips dev A/B tags, formats phone & deduplicated address, and uses Outlook-safe inline buttons/header."""
    assert email_module.send_lead_notification is email_module.send_inquiry_notification

    class Lead307:
        id = 307
        first_name = "Kenneth"
        last_name = "Oshiro"
        email = "office@affordablehome-ac.com"
        phone = "8084283573"
        service_type = "Window AC Installation"
        urgency = "standard"
        address = "Honolulu, HI"
        city = "Honolulu"
        zip = ""
        notes = LEAD_307_NOTES
        created_at = datetime(2026, 12, 24, 3, 15, tzinfo=timezone.utc)

    class StreetEmailLead(Lead307):
        id = 308
        email = "kenneth.oshiro@test.example"
        address = "1088 Bishop St #1204"
        city = "Honolulu"
        zip = "96813"
        notes = (
            "Source: Homepage Hero Zero-Scroll Callback | Service: Window AC Installation | "
            "Neighborhood: Honolulu | Details: Jalousie bedroom window <script>alert(1)</script> | "
            "[Attribution: page=/ | ai=chatgpt | ab=exp_lead_cta_copy:B]"
        )

    with patch.object(email_module, "HAS_SMTP", True), \
         patch.object(email_module, "has_inquiry_been_sent", AsyncMock(return_value=False)), \
         patch.object(email_module, "mark_inquiry_as_sent", AsyncMock()), \
         patch("aiosmtplib.SMTP") as mock_smtp_cls:
        mock_smtp = AsyncMock()
        mock_smtp_cls.return_value.__aenter__.return_value = mock_smtp

        await email_module.send_lead_notification(Lead307())
        await email_module.send_lead_notification(StreetEmailLead())

    assert mock_smtp.send_message.call_count == 2
    plain_307, html_307 = _decode_mime(mock_smtp.send_message.call_args_list[0].args[0])
    plain_308, html_308 = _decode_mime(mock_smtp.send_message.call_args_list[1].args[0])

    # Zero raw attribution / A/B strings in BOTH HTML and plain text
    for body in (plain_307, html_307, plain_308, html_308):
        assert "ab=exp_" not in body
        assert "[Attribution:" not in body
        assert "[AB:" not in body
        assert "page=/" not in body

    # Lead #307 plain-English attribution, stacked notes, phone format, single-line address
    assert "Found Us Via" in html_307
    assert "Google Search (Organic)" in html_307
    assert "Homepage Hero Zero-Scroll Callback" in html_307
    assert "Callback requested" in html_307
    assert "(808) 428-3573" in html_307
    assert "Call Customer (808) 428-3573" in html_307
    assert "((808)" not in html_307
    assert 'href="tel:8084283573"' in html_307
    assert "Phone-Only Inquiry (No Email Provided)" in html_307
    assert "Honolulu, HI" in html_307
    assert "Neighborhood only" in html_307
    assert not re.search(r"Honolulu,\s*HI\s*<br\s*/?>\s*Honolulu", html_307, re.IGNORECASE)

    # iOS Outlook dark-mode header & bulletproof inline table CTA button
    assert 'meta name="color-scheme" content="light dark"' in html_307
    assert 'meta name="supported-color-schemes" content="light dark"' in html_307
    assert 'bgcolor="#0b1320"' in html_307
    assert "background-color: #0b1320;" in html_307
    assert 'bgcolor="#0284c7"' in html_307
    assert "background-color: #0284c7;" in html_307
    assert "color: #ffffff !important;" in html_307
    assert '<table role="presentation"' in html_307

    # Lead #308 real street address + email buttons + ChatGPT attribution + XSS escape
    assert "1088 Bishop St #1204" in html_308
    assert "Honolulu, HI 96813" in html_308
    assert "Neighborhood only" not in html_308
    assert "Reply to Customer" in html_308
    assert "Call (808) 428-3573" in html_308
    assert "ChatGPT / AI Search" in html_308
    assert "<script>alert(1)</script>" not in html_308
    assert "&lt;script&gt;alert(1)&lt;/script&gt;" in html_308


def test_attribution_channel_translation_and_address_helpers():
    assert email_module.translate_attribution_to_found_via("page=/ | src=google | med=organic | ab=exp_a:B") == "Google Search (Organic)"
    assert email_module.translate_attribution_to_found_via("page=/shop | ai=chatgpt | ab=exp_a:A") == "ChatGPT / AI Search"
    assert email_module.translate_attribution_to_found_via("page=/shop | click=srsltid_abc123") == "Google Shopping / Merchant"
    assert email_module.translate_attribution_to_found_via("page=/ | src=google | med=cpc") == "Google Ads / Paid Search"
    assert email_module.translate_attribution_to_found_via("page=/ | src=bing | med=organic") == "Bing Search"
    assert email_module.translate_attribution_to_found_via("page=/") == "Direct Website"
    assert email_module.format_lead_display_phone("8084283573") == "(808) 428-3573"
    assert email_module.format_lead_display_phone("18084283573") == "(808) 428-3573"
    assert email_module.format_lead_display_phone("488-1111") == "(808) 488-1111"

    primary, hint, is_ph = email_module.format_lead_address_parts("Honolulu, HI", "Honolulu", "")
    assert (primary, is_ph) == ("Honolulu, HI", True)
    assert "Neighborhood only" in hint

    primary_real, sec_real, is_ph_real = email_module.format_lead_address_parts("1088 Bishop St #1204", "Honolulu", "96813")
    assert (primary_real, sec_real, is_ph_real) == ("1088 Bishop St #1204", "Honolulu, HI 96813", False)


@pytest.mark.asyncio
async def test_crm_bridge_strips_raw_ab_codes_and_deduplicates_address():
    """crm_bridge.sync_lead_to_crm writes human-readable Found Us Via notes and clean deduplicated addresses."""
    executed_queries = []

    class _FakeExecResult:
        def fetchone(self):
            return None

    class _FakeDb:
        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

        async def execute(self, stmt, params=None):
            executed_queries.append((str(stmt), params or {}))
            return _FakeExecResult()

        async def commit(self):
            return None

    with patch.object(email_module, "IS_STAGING", False), \
         patch.object(crm_bridge, "AsyncSessionLocal", return_value=_FakeDb()):
        await crm_bridge.sync_lead_to_crm(
            lead_id=307,
            first_name="Kenneth",
            last_name="Oshiro",
            email="office@affordablehome-ac.com",
            phone="8084283573",
            address="Honolulu, HI",
            city="Honolulu",
            zip_code="",
            service_type="Window AC Installation",
            urgency="standard",
            notes=LEAD_307_NOTES,
        )

    inserts = [params for sql, params in executed_queries if "INSERT INTO customers" in sql]
    assert len(inserts) == 1
    inserted = inserts[0]
    assert inserted["address"] == "Honolulu, HI"
    assert "Honolulu, HI, Honolulu" not in inserted["address"]
    assert "Found Us Via: Google Search (Organic)" in inserted["notes"]
    assert "ab=exp_" not in inserted["notes"]
    assert "[Attribution:" not in inserted["notes"]


def test_compact_form_and_inline_lead_forms_audit():
    """QuickEstimateCapture exposes optional Email, Street/Condo & AC Details with only Name/Phone required and zero duplicate city placeholders."""
    qec = _read("apps/web/components/QuickEstimateCapture.tsx")
    assert "streetAddress" in qec
    assert "address: streetAddress.trim()" in qec
    assert "address: `${normalizedCity" not in qec
    assert "Email (Optional" in qec
    assert "Street Address / Condo" in qec
    assert "AC / Window Details (Optional)" in qec
    assert "ahac_fax_ext_confirm" in qec
    assert "exp_lead_cta_copy" in qec
    assert "isOfficeClosedHst" in qec
    assert "res.ok" in qec
    assert 'autoComplete="address-level2"' not in qec

    # Check only Name and Phone inputs are required in QuickEstimateCapture
    required_count = qec.count("required")
    assert required_count == 2, f"Expected exactly 2 required fields (Name & Phone), got {required_count}"

    # Verify audited inline forms no longer send duplicate city placeholders
    for rel_path in (
        "apps/web/components/CartDrawer.tsx",
        "apps/web/components/LocalServiceFunnel.tsx",
        "apps/web/components/ACSelectorWizard.tsx",
        "apps/web/components/ACRepairFunnel.tsx",
        "apps/web/components/DispatchWizard.tsx",
        "apps/web/app/shop/page.tsx",
        "apps/web/app/ac-cleaning-oahu/page.tsx",
        "apps/web/app/ac-repair-oahu/page.tsx",
        "apps/web/app/window-ac-installation/page.tsx",
        "apps/web/app/jalousie-window-ac-installation-oahu/page.tsx",
        "apps/web/app/ac-blowing-warm-air-troubleshooting-oahu/page.tsx",
        "apps/web/app/ac-dripping-water-inside-house-repair/page.tsx",
        "apps/web/app/ac-freezing-up-ice-on-coils-hawaii/page.tsx",
        "apps/web/app/ac-keeps-tripping-breaker-hawaii/page.tsx",
        "apps/web/app/blinking-light-error-codes-ac-repair/page.tsx",
    ):
        src = _read(rel_path)
        assert "address: 'Oahu, HI'" not in src, f"Duplicate Oahu placeholder found in {rel_path}"
        assert "address: `${" not in src, f"Duplicate city template placeholder found in {rel_path}"
        assert "address: resolvedCity," not in src, f"Duplicate resolvedCity placeholder found in {rel_path}"
        assert "[AB:" not in src, f"Redundant [AB:] tag still appended in {rel_path}"


def test_standing_pass57_guardrails():
    """Confirm non-negotiable email routing, seed stock, and Stripe fee-lock guardrails remain 100% intact."""
    email_src = _read("apps/api/services/email.py")
    assert "def send_customer_appointment_confirmation(" in email_src
    assert "DEV_TEST_EMAIL" in email_src
    assert "def get_admin_notification_recipients(" in email_src
    assert "def is_explicit_test_submission(" in email_src

    seed = json.loads(_read("apps/api/content/products_seed.json"))
    assert len(seed) == 16
    assert sum(int(p.get("stock", 0)) for p in seed) == 205
    assert all(p.get("promo_price") is None for p in seed)

    checkout_route = _read("apps/web/app/create-checkout-session/route.ts")
    assert "payment_method_types: ['card']" in checkout_route
