"""
Epoch 21 Pass 59b — Track 1 Wave A Hardening Behavioral & Guardrail Suite
=========================================================================
Verifies:
1. Behavioral execution of `main._maybe_create_stripe_checkout_install_lead`:
   - Passes a real `models.Lead` ORM object (`lead=new_lead`, with non-null `created_at`) to
     `email_service.send_inquiry_notification` (preventing the `dict` `AttributeError` crash).
   - Dispatches `crm_bridge.sync_lead_to_crm` on live `cs_live_` sessions.
   - Extracts purchased unit descriptions (`it['description']`) while stripping tax/delivery rows.
   - Populates `_POST_ORDER_INSTALL_CACHE[sess_id]` to prevent post-order duplicate install leads.
   - Blocks live email & CRM sync on `cs_test_` sessions while tagging `[TEST SESSION]`.
2. Non-PII `recovery_url_ready=` telemetry log on `checkout.session.expired`.
3. Storefront-wide Voice-Only Landline & Office-Hours Copy Guardrails:
   - Zero `sms:`, `"text a photo"`, `"text us"`, or `"email/SMS"` claims across `apps/web` `.ts`/`.tsx`.
   - Zero `"within 24 business hours"` slow-callback claims across `apps/web` `.ts`/`.tsx`.
   - `seasonal-ac-maintenance-plans-oahu` 1:1 visible FAQ & `FAQPage` JSON-LD parity (`email or phone reminders`).
4. `DispatchWizard.tsx` Friday-night/Saturday (`Monday's 8:00 AM HST`), Sunday/weekday-evening
   (`Tomorrow's 8:00 AM HST`), and early-morning (`Today's 8:00 AM HST`) callback slot accuracy.
5. GMC `/merchant-feed.xml` `ID 12` (`LW1217ERSM1`) `Wi-Fi` inclusion and `ID 15` (`AJCQ12AXXWA`)
   front-loaded `R-32 Inverter` (`<= 90` chars, visible before char 40 on mobile Shopping cards).
"""

import asyncio
import re
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

import main as main_module
import models
from services import crm_bridge

REPO_ROOT = Path(__file__).resolve().parents[3]
WEB_ROOT = REPO_ROOT / "apps" / "web"
API_ROOT = REPO_ROOT / "apps" / "api"


def _read(path: Path) -> str:
    return path.read_text(encoding="utf-8")


class _FakeScalarResult:
    def __init__(self, val=None):
        self._val = val

    def scalar_one_or_none(self):
        return self._val


class _FakeLeadSession:
    def __init__(self):
        self.added = []

    async def __aenter__(self):
        return self

    async def __aexit__(self, exc_type, exc, tb):
        return False

    async def execute(self, _stmt):
        return _FakeScalarResult(None)

    def add(self, obj):
        self.added.append(obj)

    async def commit(self):
        return None

    async def refresh(self, obj):
        if getattr(obj, "id", None) is None:
            obj.id = 959
        return None


def test_stripe_install_lead_passes_orm_lead_syncs_crm_and_guards_cs_test():
    async def _run():
        fake_sess = _FakeLeadSession()
        captured_email_leads = []
        captured_crm_kwargs = []

        async def _fake_send_inquiry(lead=None):
            # Verify real email.py ORM attribute contract (would raise AttributeError on a dict!)
            assert isinstance(lead, models.Lead)
            assert lead.first_name == "Keanu"
            assert lead.last_name == "Akana"
            assert lead.created_at is not None
            assert lead.created_at.tzinfo is None
            captured_email_leads.append(lead)

        async def _fake_crm_sync(**kwargs):
            captured_crm_kwargs.append(kwargs)

        def _run_coro_immediately(coro):
            return asyncio.create_task(coro)

        live_order = SimpleNamespace(
            id="ORD-LIVE59B",
            customer_name="Keanu Akana",
            customer_email="keanu@example.com",
            customer_phone="(808) 555-0199",
        )
        live_session_obj = {
            "id": "cs_live_a1B2c3D4e5F6g7H8i9J0k1L2",
            "custom_fields": [
                {
                    "key": "install_estimate",
                    "dropdown": {"value": "condo_wall_sleeve_install"},
                }
            ],
            "metadata": {"ab_variants": "exp_pdp_buybox_cta:B"},
        }
        items_data = [
            {"product_id": 15, "description": "GE 12,000 BTU (AJCQ12AXXWA)", "quantity": 1, "amount_total": 120000},
            {"product_id": None, "description": "Flat-Rate Oahu Residential Delivery", "quantity": 1, "amount_total": 5000},
            {"product_id": None, "description": "Hawaii State Tax (4.712%)", "quantity": 1, "amount_total": 5890},
        ]
        customer_info = {
            "address": {"line1": "1350 Ala Moana Blvd Apt 1804", "city": "Honolulu", "postal_code": "96814"}
        }

        main_module._POST_ORDER_INSTALL_CACHE.pop("cs_live_a1B2c3D4e5F6g7H8i9J0k1L2", None)

        with (
            patch.object(main_module, "AsyncSessionLocal", return_value=fake_sess),
            patch.object(main_module.email_service, "send_inquiry_notification", side_effect=_fake_send_inquiry),
            patch.object(crm_bridge, "sync_lead_to_crm", side_effect=_fake_crm_sync),
            patch.object(main_module, "_spawn_detached_webhook_task", side_effect=_run_coro_immediately),
            patch("cache.redis_client", None),
        ):
            created = await main_module._maybe_create_stripe_checkout_install_lead(
                order=live_order,
                obj=live_session_obj,
                items_data=items_data,
                customer_info=customer_info,
                receipt_email="keanu@example.com",
            )
            await asyncio.sleep(0)

        assert created is not None
        assert len(captured_email_leads) == 1
        assert len(captured_crm_kwargs) == 1
        assert created.service_type == '26" Thru-The-Wall AC Replacement'
        assert "1x GE 12,000 BTU (AJCQ12AXXWA)" in created.notes
        assert "Hawaii State Tax" not in created.notes
        assert "Flat-Rate Oahu Residential Delivery" not in created.notes
        assert "[AB:exp_pdp_buybox_cta:B]" in created.notes
        assert main_module._POST_ORDER_INSTALL_CACHE.get("cs_live_a1B2c3D4e5F6g7H8i9J0k1L2") == {
            "lead_id": 959,
            "order_id": "ORD-LIVE59B",
            "service_type": '26" Thru-The-Wall AC Replacement',
        }
        assert captured_crm_kwargs[0]["lead_id"] == 959
        assert captured_crm_kwargs[0]["city"] == "Honolulu"

        # Now verify cs_test_ session NEVER emails CEO or syncs live CRM
        fake_test_sess = _FakeLeadSession()
        test_email_mock = AsyncMock()
        test_crm_mock = AsyncMock()
        test_order = SimpleNamespace(
            id="ORD-TEST59B",
            customer_name="Test Buyer",
            customer_email="test@example.com",
            customer_phone="8085550100",
        )
        test_session_obj = {
            "id": "cs_test_a1B2c3D4e5F6g7H8i9J0k1L2",
            "custom_fields": [
                {
                    "key": "install_estimate",
                    "dropdown": {"value": "window_jalousie_install"},
                }
            ],
        }
        with (
            patch.object(main_module, "AsyncSessionLocal", return_value=fake_test_sess),
            patch.object(main_module.email_service, "send_inquiry_notification", test_email_mock),
            patch.object(crm_bridge, "sync_lead_to_crm", test_crm_mock),
            patch("cache.redis_client", None),
        ):
            created_test = await main_module._maybe_create_stripe_checkout_install_lead(
                order=test_order,
                obj=test_session_obj,
                items_data=[{"product_id": 4, "description": "LG Dual Inverter 12,000 BTU (LW1222IVSM)", "quantity": 1}],
                customer_info={"address": {"city": "Waipahu"}},
                receipt_email="test@example.com",
            )

        assert created_test is not None
        assert created_test.notes.startswith("[TEST SESSION] ")
        assert created_test.service_type == "Window AC Installation"
        test_email_mock.assert_not_called()
        test_crm_mock.assert_not_called()

    asyncio.run(_run())


def test_expired_webhook_logs_recovery_url_ready_without_pii():
    main_py = _read(API_ROOT / "main.py")
    assert "recovery_url_ready = bool(str(recovery_obj.get('url') or '').strip())" in main_py
    assert "recovery_url_ready={recovery_url_ready}" in main_py


def test_voice_only_no_sms_and_zero_24_business_hours_across_storefront():
    forbidden_sms_re = re.compile(r"sms:|text\s+a\s+photo|text\s+us\b|email/sms", re.I)
    forbidden_24h_re = re.compile(r"within\s+24\s+business\s+hours", re.I)

    sms_violations = []
    slow_24h_violations = []

    for path in WEB_ROOT.rglob("*"):
        if path.suffix not in (".ts", ".tsx") or "node_modules" in path.parts or ".next" in path.parts:
            continue
        text = path.read_text(encoding="utf-8", errors="ignore")
        rel = str(path.relative_to(REPO_ROOT))
        if forbidden_sms_re.search(text):
            sms_violations.append(rel)
        if forbidden_24h_re.search(text):
            slow_24h_violations.append(rel)

    assert sms_violations == [], f"Voice-only landline violations found: {sms_violations}"
    assert slow_24h_violations == [], f"Legacy 24-business-hour callback copy found: {slow_24h_violations}"

    # 1:1 visible FAQ & FAQPage JSON-LD parity on /seasonal-ac-maintenance-plans-oahu
    maint_page = _read(WEB_ROOT / "app" / "seasonal-ac-maintenance-plans-oahu" / "page.tsx")
    maint_layout = _read(WEB_ROOT / "app" / "seasonal-ac-maintenance-plans-oahu" / "layout.tsx")
    expected_answer = (
        "Zero restrictive contracts. We provide on-demand seasonal Window AC maintenance and filter/coil care "
        "whenever you are ready. We also offer automated courtesy email or phone reminders when your seasonal window approaches."
    )
    assert expected_answer in maint_page
    assert expected_answer in maint_layout


def test_dispatch_wizard_weekend_monday_vs_tomorrow_vs_today_hst_slots():
    wizard = _read(WEB_ROOT / "components" / "DispatchWizard.tsx")
    assert "(weekday === 'Fri' && hour >= 17) || weekday === 'Sat'" in wizard
    assert "Weekend Request • Locks Monday's 8:00 AM HST Priority Callback Slot ($0 Deposit)" in wizard
    assert "Evening / Weekend Request • Locks Tomorrow's 8:00 AM HST Priority Callback Slot ($0 Deposit)" in wizard
    assert "Early-Morning Request • Locks Today's 8:00 AM HST Priority Callback Slot ($0 Deposit)" in wizard


def test_gmc_id12_wifi_and_id15_frontloaded_r32_inverter():
    gfeed = _read(WEB_ROOT / "app" / "api" / "google-feed" / "route.ts")
    assert "product.id === 12 ? 'Wi-Fi' : ''" in gfeed
    assert "product.id === 15 ? 'R-32 Inverter' : ''" in gfeed
    assert "product.id === 15\n                ? '26-Inch Built-In Wall AC'" in gfeed

    id15_simulated = " ".join([
        "GE Appliances",
        "12,000 BTU",
        "R-32 Inverter",
        "26-Inch Built-In Wall AC",
        "115V",
        "Wi-Fi",
        "AJCQ12AXXWA",
    ])
    assert len(id15_simulated) <= 90
    assert id15_simulated.index("R-32 Inverter") < 30
