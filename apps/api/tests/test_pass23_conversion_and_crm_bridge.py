import json
from pathlib import Path
import models
from services import email as email_service
from services.crm_bridge import _extract_mpn, GE_TWO_YEAR_WARRANTY_IDS

REPO_ROOT = Path(__file__).resolve().parents[3]
WEB_ROOT = REPO_ROOT / "apps" / "web"
CRM_BACKEND = REPO_ROOT / "ahac-crm" / "backend"


def test_catalog_seed_16_sku_parity():
    api_seed = json.loads((REPO_ROOT / "apps" / "api" / "content" / "products_seed.json").read_text(encoding="utf-8"))
    assert len(api_seed) == 16
    ts_seed = (WEB_ROOT / "lib" / "catalog-seed.ts").read_text(encoding="utf-8")
    for row in api_seed:
        assert f"id: {row['id']}," in ts_seed
        assert f"price: {int(row['price'])}," in ts_seed
        assert int(row["stock"]) >= 0


def test_stripe_card_lock_and_pickup_frictionless_checkout():
    route_src = (WEB_ROOT / "app" / "create-checkout-session" / "route.ts").read_text(encoding="utf-8")
    assert "payment_method_types: ['card']" in route_src
    assert "safeFulfillment === 'delivery'" in route_src
    assert "31 * 60" in route_src
    assert "/api/v1/products/reserve" in route_src

    crm_main = (CRM_BACKEND / "main.py").read_text(encoding="utf-8")
    assert '"payment_method_types": ["card"]' in crm_main

    checkout_page = (WEB_ROOT / "app" / "checkout" / "page.tsx").read_text(encoding="utf-8")
    assert "QUALIFYING_REBATE_IDS" in checkout_page
    assert "hasRebateEligibleOrder" in checkout_page


def test_email_fictitious_phone_shield_and_order_unique_stripe_pid(monkeypatch):
    monkeypatch.setattr(email_service, "IS_STAGING", False)
    assert email_service.is_explicit_test_submission(
        email="real_looking@yahoo.com",
        name="Keoni Akana",
        phone="(808) 555-0199",
    )
    assert not email_service.is_explicit_test_submission(
        email="homeowner@hawaii.rr.com",
        name="Keoni Akana",
        phone="(808) 488-2233",
        notes="Need 12,000 BTU LG Dual Inverter installed in Pearl City",
    )
    assert _extract_mpn("LG Dual Inverter 12,000 BTU (LW1222IVSM)", 4) == "LW1222IVSM"
    assert _extract_mpn("GE Built-In (AJCQ12AXXWA)", None) == "AJCQ12AXXWA"
    assert GE_TWO_YEAR_WARRANTY_IDS == {13, 14, 15}
    col = models.Order.__table__.columns["stripe_pid"]
    assert col.unique is True
