import json
import os
import re
import tempfile
import pytest
from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch

try:
    from routers import leads as leads_router
    from routers import catalog as catalog_router
    from services import email as email_module
    from services import reconciliation as reconciliation_module
    import schemas
except ImportError:
    from apps.api.routers import leads as leads_router
    from apps.api.routers import catalog as catalog_router
    from apps.api.services import email as email_module
    from apps.api.services import reconciliation as reconciliation_module
    from apps.api import schemas


REPO_ROOT = Path(__file__).resolve().parents[3]


@pytest.mark.asyncio
async def test_reconciliation_skips_crm_and_preorder_sessions():
    """reconcile_unrecorded_stripe_orders must skip CRM invoices and Pass 26 pre-order deposit/balance sessions."""
    def _make_session(sid: str, pid: str, meta: dict):
        s = MagicMock()
        s.id = sid
        s.payment_status = "paid"
        s.payment_intent = pid
        s.metadata = meta
        return s

    fake_list = MagicMock()
    fake_list.data = [
        _make_session("cs_crm_1", "pi_crm_111111", {"source": "crm", "invoice_id": "INV-101"}),
        _make_session("cs_pre_dep", "pi_pre_222222", {"source": "preorder_deposit", "preorder_id": "42"}),
        _make_session("cs_pre_bal", "pi_pre_333333", {"source": "preorder_balance", "preorder_id": "42"}),
        _make_session("cs_pre_id", "pi_pre_444444", {"preorder_id": "99"}),
    ]

    mock_db = AsyncMock()
    mock_db_cm = AsyncMock()
    mock_db_cm.__aenter__.return_value = mock_db

    with patch.dict(os.environ, {"STRIPE_SECRET_KEY": "sk_test_dummy_reconcile"}), \
         patch.object(reconciliation_module.stripe.checkout.Session, "list", return_value=fake_list), \
         patch.object(reconciliation_module, "AsyncSessionLocal", return_value=mock_db_cm):
        result = await reconciliation_module.reconcile_unrecorded_stripe_orders(limit=10)

    assert result["status"] == "success"
    assert result["recovered"] == []
    # DB should never be queried for orders when all sessions are CRM or Pre-Order sessions
    mock_db.execute.assert_not_called()


def test_product_schema_supports_reserved_and_sellable_stock():
    """schemas.Product exposes reserved_stock & sellable_stock while preserving physical stock."""
    prod = schemas.Product(
        id=1,
        name="LG Dual Inverter 6,000 BTU (LW6023IVSM)",
        price=560,
        category="WINDOW_AC",
        subcategory="dual_inverter",
        stock=15,
        reserved_stock=2,
        sellable_stock=13,
    )
    assert prod.stock == 15
    assert prod.reserved_stock == 2
    assert prod.sellable_stock == 13


def test_persist_product_changes_preserves_extended_seed_keys():
    """persist_product_changes must merge onto existing seed entries so extended 37-field keys survive stock updates."""
    initial_seed = [
        {
            "id": 1,
            "name": "LG Dual Inverter 6,000 BTU (LW6023IVSM)",
            "price": 560,
            "promo_price": None,
            "category": "WINDOW_AC",
            "stock": 15,
            "refrigerant": "R32",
            "amps": "5.5 A",
            "watts": "510 W",
            "plug_type": "115V / 15A (Parallel NEMA 5-15P)",
            "description": "Whisper-quiet 44dB variable-speed Dual Inverter cooling.",
        }
    ]
    with tempfile.TemporaryDirectory() as tmpdir:
        content_dir = os.path.join(tmpdir, "content")
        routers_dir = os.path.join(tmpdir, "routers")
        os.makedirs(content_dir, exist_ok=True)
        os.makedirs(routers_dir, exist_ok=True)
        seed_file = os.path.join(content_dir, "products_seed.json")
        with open(seed_file, "w", encoding="utf-8") as f:
            json.dump(initial_seed, f)

        fake_router_file = os.path.join(routers_dir, "catalog.py")
        with patch.object(catalog_router, "_trigger_frontend_revalidation_async"), \
             patch.object(catalog_router, "__file__", fake_router_file):
            catalog_router.persist_product_changes({"id": 1, "stock": 14, "price": 560}, action="update")

        with open(seed_file, "r", encoding="utf-8") as f:
            updated = json.load(f)

    assert len(updated) == 1
    assert updated[0]["stock"] == 14
    assert updated[0]["refrigerant"] == "R32"
    assert updated[0]["amps"] == "5.5 A"
    assert updated[0]["watts"] == "510 W"
    assert updated[0]["plug_type"] == "115V / 15A (Parallel NEMA 5-15P)"
    assert "Whisper-quiet" in updated[0]["description"]


def test_automated_spam_lead_filter_blocks_bots_and_allows_hawaii_customers():
    """_is_automated_spam_lead blocks non-Hawaii B2B spam while allowing Oahu homeowners & off-island Hawaii landlords."""
    is_spam = leads_router._is_automated_spam_lead

    # Bot-farm non-Hawaii submissions & cold pitches -> True
    assert is_spam("New York", "123 Broadway", "Need quote") is True
    assert is_spam("Waipahu", "Oahu, HI", "Every week, homeowners in Honolulu search Google — we offer SEO ranking") is True
    assert is_spam("Honolulu", "Oahu, HI", "Check my offer at https://spam-backlinks-agency.biz/deal") is True

    # Real Oahu homeowner -> False
    assert is_spam("Kailua", "412 Kuulei Rd", "Need 14,000 BTU LG Dual Inverter installed in jalousie window") is False
    # Off-island landlord managing a Waikiki 96815 condo -> False
    assert is_spam("Los Angeles", "2400 Kalakaua Ave, Waikiki 96815", "Tenant AC replacement in Honolulu condo") is False
    # Real homeowner sharing an iCloud or Google Photos window picture -> False
    assert is_spam("Pearl City", "98-211 Pali Momi St", "Window photo: https://photos.app.goo.gl/abc123") is False
    # Normal homeowner mentioning 'system test' without brackets must NOT trigger test shield in production
    with patch.object(email_module, "IS_STAGING", False):
        assert email_module.is_explicit_test_submission(
            name="Malie Tanaka",
            email="malie.tanaka@gmail.com",
            phone="808-321-7788",
            notes="I ran the system test button on the LCDI plug and it still trips",
        ) is False
        assert email_module.is_explicit_test_submission(
            name="Malie Tanaka",
            email="malie.tanaka@gmail.com",
            phone="808-321-7788",
            notes="[system test] automated QA probe",
        ) is True


@pytest.mark.asyncio
async def test_inquiry_notification_phone_only_vs_real_email_reply_to():
    """Phone-only inquiries omit Reply-To and mailto:office@..., while real customer emails set Reply-To."""
    class PhoneOnlyLead:
        id = 777
        first_name = "Kawika"
        last_name = "okalani"
        email = "office@affordablehome-ac.com"
        phone = "(808) 777-1234"
        service_type = "Window AC Installation"
        urgency = "ASAP"
        address = "94-200 Farrington Hwy"
        city = "Waipahu"
        zip = "96797"
        notes = "Jalousie bedroom window"
        created_at = datetime.now(timezone.utc)

    class EmailLead(PhoneOnlyLead):
        id = 778
        email = "kawika.real@gmail.com"

    with patch.object(email_module, "HAS_SMTP", True), \
         patch.object(email_module, "has_inquiry_been_sent", AsyncMock(return_value=False)), \
         patch.object(email_module, "mark_inquiry_as_sent", AsyncMock()), \
         patch("aiosmtplib.SMTP") as mock_smtp_cls:
        mock_smtp = AsyncMock()
        mock_smtp_cls.return_value.__aenter__.return_value = mock_smtp

        await email_module.send_inquiry_notification(PhoneOnlyLead())
        await email_module.send_inquiry_notification(EmailLead())

    assert mock_smtp.send_message.call_count == 2
    phone_msg = mock_smtp.send_message.call_args_list[0].args[0]
    email_msg = mock_smtp.send_message.call_args_list[1].args[0]

    def _decode_mime(msg) -> str:
        return "\n".join(
            part.get_payload(decode=True).decode("utf-8", errors="ignore")
            for part in msg.walk()
            if part.get_content_type() in ("text/plain", "text/html")
        )

    phone_html = _decode_mime(phone_msg)
    email_html = _decode_mime(email_msg)

    assert phone_msg["Reply-To"] is None
    assert "mailto:office@affordablehome-ac.com" not in phone_html
    assert "Phone-Only Inquiry" in phone_html

    assert email_msg["Reply-To"] == "kawika.real@gmail.com"
    assert "mailto:kawika.real@gmail.com" in email_html


def test_storefront_csp_blocks_tctm_and_allows_google_ads_and_ga4_gs2():
    """next.config.js keeps tctm.co blocked while allowing Google Ads/Analytics; tracking.ts targets _ga_MYJZTZFXQV & GS2."""
    next_cfg = (REPO_ROOT / "apps" / "web" / "next.config.js").read_text(encoding="utf-8")
    assert "tctm.co" not in next_cfg
    for domain in (
        "https://www.googleadservices.com",
        "https://googleads.g.doubleclick.net",
        "https://pagead2.googlesyndication.com",
    ):
        assert domain in next_cfg

    tracking_ts = (REPO_ROOT / "apps" / "web" / "lib" / "tracking.ts").read_text(encoding="utf-8")
    assert "_ga_MYJZTZFXQV" in tracking_ts

    # Verify the GS2.<v>.s<session_id>$o1$g1... regex extracts session_id cleanly
    gs2_regex = re.compile(r"(?:^|[.$])s(\d+)(?:$|[.$])")
    m = gs2_regex.search("GS2.1.s1765490123$o2$g1$t1765490456$j60$l0$h0")
    assert m is not None
    assert m.group(1) == "1765490123"
