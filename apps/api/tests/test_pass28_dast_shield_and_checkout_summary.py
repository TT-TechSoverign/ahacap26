import pathlib
import re
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

import pytest
from fastapi import HTTPException
from starlette.requests import Request

import main as main_module
from routers import leads as leads_router
from services import email as email_service


def _build_dummy_request(ip: str = "198.51.100.42") -> Request:
    scope = {
        "type": "http",
        "method": "GET",
        "path": "/api/v1/orders/checkout-summary",
        "headers": [(b"x-real-ip", ip.encode("utf-8"))],
        "client": (ip, 54321),
    }
    return Request(scope)


def test_dast_and_sqli_scanner_probe_shield():
    with patch.object(email_service, "IS_STAGING", False):
        # Live DAST payloads observed on 2026-12-12 must always be blocked
        assert leads_router._is_dast_or_scanner_probe(
            "QA",
            "T",
            "x'; SELECT pg_sleep(3); --",
            email="realuser@gmail.com",
            phone="8082223333",
        )
        assert leads_router._is_dast_or_scanner_probe(
            "Valued",
            "Customer",
            "x'||pg_sleep(3)||'",
            email="realuser@gmail.com",
            phone="8082223333",
        )
        assert leads_router._is_dast_or_scanner_probe(
            "Valued",
            "Customer",
            "x' AND '1'='1' --",
            email="realuser@gmail.com",
            phone="8082223333",
        )
        assert leads_router._is_dast_or_scanner_probe(
            "<script>alert(1)</script>",
            email="realuser@gmail.com",
            phone="8082223333",
        )

        # Unauthenticated production RFC-2606 @example.com & 555-01xx probes blocked
        assert leads_router._is_dast_or_scanner_probe(
            "QA",
            "Probe",
            "Window AC Installation",
            email="qa1@example.com",
            phone="8082223333",
            is_authenticated_master=False,
        )
        assert leads_router._is_dast_or_scanner_probe(
            "QA",
            "Probe",
            "Window AC Installation",
            email="customer@gmail.com",
            phone="8085550100",
            is_authenticated_master=False,
        )

        # Authenticated Dev OS / Master probes allowed when payload has no SQLi/XSS
        assert not leads_router._is_dast_or_scanner_probe(
            "Swarm",
            "Audit",
            "Window AC Installation",
            email="qa-probe@example.com",
            phone="8085550100",
            is_authenticated_master=True,
        )

        # Genuine Oahu homeowner never blocked
        assert not leads_router._is_dast_or_scanner_probe(
            "Keoni",
            "Maka",
            "Window AC Installation",
            "Waipahu",
            "Need a 12,000 BTU LG Dual Inverter for single-wall bedroom",
            email="keoni.maka@gmail.com",
            phone="(808) 488-1111",
            is_authenticated_master=False,
        )


def test_expanded_b2b_and_mainland_bot_spam_shield():
    assert leads_router._is_automated_spam_lead(
        city="texas",
        address="",
        notes="Looking to partner with your business",
        first_name="John",
        last_name="Doe",
        phone="214-555-1234",
    )
    assert leads_router._is_automated_spam_lead(
        city="Please see my message below for details.",
        address="",
        notes="Please see my message below for details.",
        first_name="Please see my message",
        last_name="below",
        phone="415-222-8899",
    )
    assert leads_router._is_automated_spam_lead(
        city="Waipahu",
        address="",
        notes="Affordable monthly accounting support",
        first_name="Marshal",
        last_name="bookkeeping",
        phone="518-201-8296",
    )

    # Off-island landlord referencing an Oahu property is allowed
    assert not leads_router._is_automated_spam_lead(
        city="California",
        address="Honolulu, HI 96815",
        notes="Need a GE 26-inch Built-In replacement for our Waikiki rental condo.",
        first_name="malia",
        last_name="chen",
        phone="415-890-2211",
    )

    # Genuine Kahaluu & Waipahu homeowners are allowed
    assert not leads_router._is_automated_spam_lead(
        city="Kahaluu",
        address="",
        notes="Need custom jalousie installation and deep mold cleaning.",
        first_name="Leilani",
        last_name="K.",
        phone="808-239-4411",
    )


@pytest.mark.asyncio
async def test_zero_pii_checkout_return_summary():
    req = _build_dummy_request()

    with patch.object(main_module, "check_rate_limit", AsyncMock(return_value=True)), patch.dict(
        "os.environ", {"STRIPE_SECRET_KEY": "sk_test_dummy_key_for_unit_test"}, clear=False
    ):
        # 1. Invalid session_id format rejected (400)
        with pytest.raises(HTTPException) as exc_invalid:
            await main_module.get_checkout_return_summary(req, session_id="pi_not_a_checkout_session")
        assert exc_invalid.value.status_code == 400

        # 2. Unpaid session rejected (409)
        unpaid_sess = SimpleNamespace(
            payment_status="unpaid",
            amount_total=68063,
            metadata={"fulfillment_mode": "pickup"},
            line_items=SimpleNamespace(data=[]),
        )
        with patch("stripe.checkout.Session.retrieve", return_value=unpaid_sess):
            with pytest.raises(HTTPException) as exc_unpaid:
                await main_module.get_checkout_return_summary(
                    req, session_id="cs_test_a1B2c3D4e5F6g7H8i9J0k1L2"
                )
            assert exc_unpaid.value.status_code == 409

        # 3. Paid qualifying inverter order returns exact non-PII summary & rebate=True
        paid_sess = SimpleNamespace(
            payment_status="paid",
            amount_total=87435,
            customer_details={
                "name": "Private Buyer Name",
                "email": "private.buyer@gmail.com",
                "phone": "+18085551234",
            },
            metadata={"fulfillment_mode": "delivery"},
            line_items=SimpleNamespace(
                data=[
                    {
                        "description": "LG Dual Inverter 14,000 BTU Smart Wi-Fi (LW1522FVSM)",
                        "amount_total": 78500,
                        "quantity": 1,
                        "price": {"product": {"metadata": {"product_id": "5"}}},
                    },
                    {
                        "description": "Oahu Island-Wide Delivery",
                        "amount_total": 5000,
                        "quantity": 1,
                        "price": {},
                    },
                    {
                        "description": "Hawaii State Tax (4.712%) - General Excise Tax (GET)",
                        "amount_total": 3935,
                        "quantity": 1,
                        "price": {},
                    },
                ]
            ),
        )
        with patch("stripe.checkout.Session.retrieve", return_value=paid_sess):
            summary = await main_module.get_checkout_return_summary(
                req, session_id="cs_test_a1B2c3D4e5F6g7H8i9J0k1L2"
            )

        assert summary["session_id"] == "cs_test_a1B2c3D4e5F6g7H8i9J0k1L2"
        assert summary["currency"] == "USD"
        assert summary["value"] == 874.35
        assert summary["shipping"] == 50.0
        assert summary["tax"] == 39.35
        assert summary["fulfillment_mode"] == "delivery"
        assert summary["qualifies_for_rebate"] is True
        assert len(summary["items"]) == 1
        assert summary["items"][0]["item_id"] == "5"
        assert summary["items"][0]["price"] == 785.0

        # Strictly verify ZERO PII keys anywhere in response payload
        forbidden_pii_keys = {
            "email",
            "customer_email",
            "name",
            "customer_name",
            "phone",
            "customer_phone",
            "address",
            "customer_address",
            "customer_details",
        }
        assert forbidden_pii_keys.isdisjoint(set(summary.keys()))
        assert "private.buyer@gmail.com" not in str(summary)
        assert "Private Buyer Name" not in str(summary)


def test_storefront_faq_schema_parity_and_quick_estimate_armor():
    repo_root = pathlib.Path(__file__).resolve().parents[3]
    web_app = repo_root / "apps" / "web" / "app"
    quick_capture = (repo_root / "apps" / "web" / "components" / "QuickEstimateCapture.tsx").read_text(
        encoding="utf-8"
    )

    assert "ahac_fax_ext_confirm" in quick_capture
    assert 'role="alert"' in quick_capture
    assert "8084881111" in quick_capture
    assert "trackFunnelEvent('generate_lead'" in quick_capture
    assert "Confirmation Email" not in quick_capture

    mismatches = []
    for layout_p in sorted(web_app.rglob("layout.tsx")):
        page_p = layout_p.with_name("page.tsx")
        if not page_p.exists():
            continue
        lt = layout_p.read_text(encoding="utf-8")
        if "FAQPage" not in lt:
            continue
        pt = page_p.read_text(encoding="utf-8")
        faqs_m = re.search(r"const\s+FAQS\s*=\s*\[(.*?)\];", pt, re.S)
        if not faqs_m:
            continue
        p_items = re.findall(
            r"\{\s*q:\s*([\"\'])(.*?)\1\s*,\s*a:\s*([\"\'])(.*?)\3\s*,?\s*\}",
            faqs_m.group(1),
            re.S,
        )
        pq_list = [
            (
                x[1].replace("\\'", "'").replace('\\"', '"'),
                x[3].replace("\\'", "'").replace('\\"', '"'),
            )
            for x in p_items
        ]
        l_block = re.search(
            r"[\"\']?@type[\"\']?\s*:\s*[\"\']FAQPage[\"\'].*?[\"\']?mainEntity[\"\']?\s*:\s*\[(.*?)\]\s*\}",
            lt,
            re.S,
        )
        if not l_block:
            continue
        l_items = re.findall(
            r"[\"\']?name[\"\']?\s*:\s*([\"\'])(.*?)\1.*?[\"\']?text[\"\']?\s*:\s*([\"\'])(.*?)\3",
            l_block.group(1),
            re.S,
        )
        lq_list = [(x[1].replace('\\"', '"'), x[3].replace('\\"', '"')) for x in l_items]
        if pq_list != lq_list:
            mismatches.append(layout_p.parent.relative_to(web_app).as_posix())

    assert mismatches == [], f"FAQPage schema mismatch on routes: {mismatches}"
