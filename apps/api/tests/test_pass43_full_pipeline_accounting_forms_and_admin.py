from pathlib import Path

from routers.admin import sanitize_csv_cell
from routers.content import _safe_parse
from routers.preorders import PreorderCreateRequest
from services.stripe_telemetry import (
    _as_plain_dict,
    _resolve_ga4_item_id,
    compute_ga4_purchase_breakdown,
    extract_stripe_customer_info,
)
import models

REPO_ROOT = Path(__file__).resolve().parents[3]
WEB_DIR = REPO_ROOT / "apps" / "web"
API_DIR = REPO_ROOT / "apps" / "api"


class _FakeStripeObject:
    """Mimics stripe.StripeObject without dict.get inheritance in newer SDK builds."""

    def __init__(self, payload: dict):
        self._payload = payload

    def to_dict_recursive(self) -> dict:
        return dict(self._payload)


def test_pass43_stripe_telemetry_stripe_object_dict_and_mpn_item_id_resolution():
    wrapped = _FakeStripeObject(
        {
            "id": "cs_live_123",
            "metadata": {"order_id": "ORD-TEST43"},
            "customer_details": _FakeStripeObject(
                {"email": "kimo@example.org", "name": "Kimo", "phone": "+18082223456"}
            ),
        }
    )
    plain = _as_plain_dict(wrapped)
    assert plain["id"] == "cs_live_123"
    assert plain["metadata"]["order_id"] == "ORD-TEST43"
    assert _as_plain_dict(None) == {}

    extracted = extract_stripe_customer_info(wrapped)
    assert extracted["email"] == "kimo@example.org"

    assert _resolve_ga4_item_id(None, "LG Dual Inverter 10,000 BTU (LW1022IVSM)") == "3"
    assert _resolve_ga4_item_id(None, "GE 12,000 BTU R-32 Built-In (AJCQ12AXXWA)") == "15"
    assert _resolve_ga4_item_id("5", "Custom Line") == "5"

    rev, tax, ship, items = compute_ga4_purchase_breakdown(
        [
            _FakeStripeObject({"description": "LG Dual Inverter 10,000 BTU (LW1022IVSM)", "amount_total": 65000, "quantity": 1}),
            _FakeStripeObject({"description": "Oahu Flat-Rate Delivery ($50)", "amount_total": 5000, "quantity": 1}),
            _FakeStripeObject({"description": "Hawaii General Excise Tax (4.712%)", "amount_total": 3298, "quantity": 1}),
        ],
        amount_total=73298,
    )
    assert rev == 650.0
    assert ship == 50.0
    assert tax == 32.98
    assert len(items) == 1
    assert items[0]["item_id"] == "3"


def test_pass43_admin_csv_leading_space_formula_armor_and_enriched_headers():
    assert sanitize_csv_cell("=1+1").startswith("'")
    assert sanitize_csv_cell("  =cmd|' /C calc'!A0").startswith("'")
    assert sanitize_csv_cell("\t@SUM(A1:A2)").startswith("'")
    assert sanitize_csv_cell("  -10+20").startswith("'")
    assert sanitize_csv_cell("LG LW1022IVSM ($650)") == "LG LW1022IVSM ($650)"

    admin_router_src = (API_DIR / "routers" / "admin.py").read_text(encoding="utf-8")
    for expected_col in (
        "Date (UTC)",
        "Equipment Subtotal ($)",
        "Oahu Delivery ($)",
        "Attribution Source",
        "Items Summary",
    ):
        assert expected_col in admin_router_src


def test_pass43_dev_os_settled_order_statuses_and_62_synapses():
    dev_os_src = (API_DIR / "routers" / "dev_os.py").read_text(encoding="utf-8")
    assert dev_os_src.count('("PAID", "SHIPPED", "DELIVERED")') >= 4
    assert 'models.Order.status == "PAID"' not in dev_os_src
    assert 'o.status == "PAID"' not in dev_os_src
    assert '"utm_source": getattr(o, "utm_source", None)' in dev_os_src
    assert "60 Synapses" not in dev_os_src
    assert "62 Synapses" in dev_os_src


def test_pass43_content_safe_parse_models_fk_decoupling_and_crm_equipment_fields():
    assert _safe_parse('{"hero": "ok"}') == {"hero": "ok"}
    assert _safe_parse("{malformed-json") == {}
    assert _safe_parse("[1, 2, 3]") == {}
    assert _safe_parse(None) == {}

    order_id_col = models.Equipment.__table__.c.order_id
    assert len(order_id_col.foreign_keys) == 0

    crm_main_src = (REPO_ROOT / "ahac-crm" / "backend" / "main.py").read_text(encoding="utf-8")
    assert "SELECT id, customer_id, order_id, model_number, serial_number, install_date" in crm_main_src
    assert "warranty_expiration" in crm_main_src
    assert "COALESCE(install_date, created_at) DESC" in crm_main_src


def test_pass43_crm_bridge_phone_fallback_and_ai_attribution_persistence():
    crm_bridge_src = (API_DIR / "services" / "crm_bridge.py").read_text(encoding="utf-8")
    assert "regexp_replace(COALESCE(phone, ''), '[^0-9]', '', 'g')" in crm_bridge_src

    main_src = (API_DIR / "main.py").read_text(encoding="utf-8")
    reconcile_src = (API_DIR / "services" / "reconciliation.py").read_text(encoding="utf-8")
    assert "discovery_source" in main_src and "ai_referral" in main_src
    assert "discovery_source" in reconcile_src and "ai_referral" in reconcile_src


def test_pass43_preorders_stripe_session_metadata_and_noindex_shop_banners():
    req = PreorderCreateRequest(
        product_id=2,
        customer_name="KimoTest",
        customer_email="kimo@example.org",
        customer_phone="808-222-3456",
    )
    assert req.city == ""

    preorders_src = (API_DIR / "routers" / "preorders.py").read_text(encoding="utf-8")
    assert preorders_src.count('customer_creation="always"') >= 2
    assert preorders_src.count("payment_intent_data={") >= 2

    middleware_src = (WEB_DIR / "middleware.ts").read_text(encoding="utf-8")
    for param in (
        "'preorder_confirmed'",
        "'preorder_cancelled'",
        "'preorder_settled'",
        "'preorder_balance_pending'",
    ):
        assert param in middleware_src

    shop_src = (WEB_DIR / "app" / "shop" / "page.tsx").read_text(encoding="utf-8")
    for param in (
        "params.get('preorder_confirmed')",
        "params.get('preorder_settled')",
        "params.get('preorder_cancelled')",
        "params.get('preorder_balance_pending')",
    ):
        assert param in shop_src


def test_pass43_every_form_city_prefill_express_pageshow_and_sizing_live_match_bar():
    unforced_city_files = [
        WEB_DIR / "components" / "PreorderPriorityCard.tsx",
        WEB_DIR / "components" / "ACRepairFunnel.tsx",
        WEB_DIR / "app" / "window-ac-installation" / "page.tsx",
        WEB_DIR / "app" / "ac-cleaning-oahu" / "page.tsx",
        WEB_DIR / "app" / "ac-repair-oahu" / "page.tsx",
        WEB_DIR / "app" / "jalousie-window-ac-installation-oahu" / "page.tsx",
        WEB_DIR / "app" / "ac-blowing-warm-air-troubleshooting-oahu" / "page.tsx",
        WEB_DIR / "app" / "ac-dripping-water-inside-house-repair" / "page.tsx",
        WEB_DIR / "app" / "ac-freezing-up-ice-on-coils-hawaii" / "page.tsx",
        WEB_DIR / "app" / "ac-keeps-tripping-breaker-hawaii" / "page.tsx",
        WEB_DIR / "app" / "blinking-light-error-codes-ac-repair" / "page.tsx",
    ]
    for path in unforced_city_files:
        text = path.read_text(encoding="utf-8")
        assert "useState('Honolulu')" not in text, f"Forced Honolulu prefill in {path.name}"
        assert "useState('Waipahu')" not in text, f"Forced Waipahu prefill in {path.name}"

    express_files = [
        WEB_DIR / "components" / "WindowAcQuickShop.tsx",
        WEB_DIR / "components" / "HomeFeaturedInventory.tsx",
        WEB_DIR / "components" / "RelatedProducts.tsx",
        WEB_DIR / "components" / "ACCalculator.tsx",
        WEB_DIR / "components" / "ACSelectorWizard.tsx",
        WEB_DIR / "components" / "LocalizedSEOBody.tsx",
        WEB_DIR / "app" / "shop" / "page.tsx",
        WEB_DIR / "app" / "shop" / "[slug]" / "page.tsx",
        WEB_DIR / "app" / "shop" / "oahu-window-ac-warehouse" / "inventory-grid.tsx",
        WEB_DIR / "app" / "shop" / "ge-built-in-wall-ac-oahu" / "page.tsx",
        WEB_DIR / "app" / "shop" / "lg-dual-inverter-guide" / "page.tsx",
        WEB_DIR / "app" / "shop" / "large-room-window-ac-oahu" / "page.tsx",
        WEB_DIR / "app" / "shop" / "lg-dual-inverter-8000-btu-oahu" / "page.tsx",
        WEB_DIR / "app" / "shop" / "window-ac-plug-guide" / "page.tsx",
        WEB_DIR / "app" / "hawaii-energy-rebate" / "page.tsx",
        WEB_DIR / "app" / "window-ac-installation" / "page.tsx",
        WEB_DIR / "app" / "clean-vs-replace-window-ac" / "page.tsx",
        WEB_DIR / "app" / "living-room-window-ac-oahu" / "page.tsx",
        WEB_DIR / "app" / "quiet-bedroom-window-ac-oahu" / "page.tsx",
    ]
    for path in express_files:
        text = path.read_text(encoding="utf-8")
        assert "pageshow" in text, f"Missing bfcache pageshow reset in {path}"

    wizard_src = (WEB_DIR / "components" / "ACSelectorWizard.tsx").read_text(encoding="utf-8")
    assert "Live Oahu Load:" in wizard_src
    assert 'id="sizing-step5-estimate"' in wizard_src
    assert "trackFunnelEvent('sizing_add_to_cart'" in wizard_src


def test_pass43_admin_422_armor_z140_hst_attribution_and_chronological_pass_ledger():
    admin_src = (WEB_DIR / "app" / "admin" / "page.tsx").read_text(encoding="utf-8")
    assert "function formatAdminApiError(" in admin_src
    assert "setError(data.detail" not in admin_src
    assert "z-[100]" not in admin_src
    assert admin_src.count("z-[140]") >= 3
    assert "timeZone: 'Pacific/Honolulu'" in admin_src
    assert "function formatOrderAttribution(" in admin_src

    email_src = (API_DIR / "services" / "email.py").read_text(encoding="utf-8")
    assert "def send_customer_appointment_confirmation(" in email_src
    assert "target_customer_email = DEV_TEST_EMAIL" in email_src

    state_src = (REPO_ROOT / "project_state.md").read_text(encoding="utf-8")
    ordered_markers = [
        "**Passes 24–26 (",
        "**Pass 27 (",
        "**Pass 28 (",
        "**Pass 29 (",
        "**Pass 30 (",
        "**Pass 31 (",
        "**Pass 32 (",
        "**Pass 33 (",
        "**Pass 34 (",
        "**Pass 35 (",
        "**Pass 36 (",
        "**Pass 37 (",
        "**Pass 38 (",
        "**Pass 39 (",
        "**Pass 40 (",
        "**Pass 41 (",
        "**Pass 42 (",
        "**Pass 43 (",
    ]
    positions = [state_src.index(marker) for marker in ordered_markers]
    assert positions == sorted(positions), f"Pass ledger out of chronological order: {positions}"
