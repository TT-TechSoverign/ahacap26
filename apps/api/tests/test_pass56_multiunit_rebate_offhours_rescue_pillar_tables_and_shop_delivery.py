"""
Epoch 21 Pass 56 Regression & Guardrail Test Suite:
1. Off-hours HST callback badge & focus button in QuickEstimateCapture.tsx.
2. Multi-unit $45 x N Hawaii Energy Mail-In Rebate & single $50 delivery fee across
   /checkout, CheckoutForm.tsx, /create-checkout-session, and PDP buyboxes.
3. PDP Frame-1 230V -> 14k 115V outlet bridge (IDs 6, 7, 9), HI GET tax transparency,
   and exp_pdp_buybox_cta click beacon tracking.
4. OahuPillarPageBody actionable table rows & upgraded cost/comparison guides
   (window-ac-installation-cost-oahu, window-ac-cleaning-vs-repair-cost-oahu,
   lg-vs-ge-window-ac-hawaii, portable-ac-vs-window-ac-hawaii, property-manager-landlord-window-ac-oahu).
5. Buyer guides & delivery hub: WindowAcQuickShop defaultFulfillment, ge-built-in-wall-ac-oahu
   RAB26A sleeve bundle + delivery toggle, large-room-window-ac-oahu delivery toggle & in-page CTA,
   window-ac-delivery-service-oahu OahuZipCheck, hawaii-energy-rebate multi-unit banner & OOS ID 2 -> [1,3,11],
   clean-vs-replace-window-ac resolveSellableStock guards & A/B click tracking.
6. /shop & CartDrawer: global fulfillment toggle, HI GET micro-copy, OOS direct Express Checkout
   (ID 2 -> [1,3,11], ID 10 -> [7,9]), CompareModal Express button, exp_lead_cta_copy & ZIP expansion.
7. Standing non-negotiable guardrails (email.py routing, 205-unit seed + promo_price: null,
   $45 rebate IDs 1-7 & 15, EPA ENERGY_STAR 1-7, payment_method_types=['card'], anti-forbidden copy).
"""

import json
import re
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[3]


def _read(rel_path: str) -> str:
    return (REPO_ROOT / rel_path).read_text(encoding="utf-8")


# ---------------------------------------------------------------------------
# 1. Off-hours HST callback polish
# ---------------------------------------------------------------------------
def test_quick_estimate_offhours_hst_badge():
    src = _read("apps/web/components/QuickEstimateCapture.tsx")
    assert "isOfficeClosedHst" in src
    assert "Focus 2-Field Callback Form" in src
    assert "Next-Morning 8am Callback" in src
    assert "after-hours" not in src.lower()
    assert "after hours" not in src.lower()


# ---------------------------------------------------------------------------
# 2. Multi-unit $45 x N rebate + single $50 delivery + tax transparency
# ---------------------------------------------------------------------------
def test_checkout_and_stripe_multiunit_rebate_and_delivery():
    checkout = _read("apps/web/app/checkout/page.tsx")
    assert "totalPayableUnits" in checkout
    assert "payableRebateUnits" in checkout
    assert "rescueTotalUnits" in checkout
    assert "rescueRebateUnits" in checkout
    assert "confirmedRebateUnits" in checkout
    assert "1 Flat $50 Oahu Delivery Fee Covers All" in checkout
    assert "Mail-In Rebate" in checkout

    form = _read("apps/web/components/CheckoutForm.tsx")
    assert "QUALIFYING_REBATE_IDS" in form
    assert "Single $50 Delivery Fee for All" in form

    route = _read("apps/web/app/create-checkout-session/route.ts")
    assert "Hawaii Energy Mail-In Rebate Eligible ($45 x" in route
    assert "payment_method_types: ['card']" in route


def test_pdp_tax_transparency_230v_bridge_and_ab_tracking():
    pdp = _read("apps/web/app/shop/[slug]/page.tsx")
    assert "trackAbCtaClick" in pdp
    assert "exp_pdp_buybox_cta" in pdp
    assert "4.712% HI GET" in pdp
    assert "pdp-top-buybox" in pdp
    assert "Ask $0 230V / Sizing Check" in pdp


# ---------------------------------------------------------------------------
# 3. Actionable OahuPillarPageBody tables & cost/comparison guides
# ---------------------------------------------------------------------------
def test_pillar_table_actions_and_cost_guides():
    body = _read("apps/web/components/OahuPillarPageBody.tsx")
    assert "serviceAction" in body
    assert "hasActionableTableRows" in body
    assert "exp_card_express_cta" in body
    assert "exp_quickshop_fulfillment" in body

    install_cost = _read("apps/web/app/window-ac-installation-cost-oahu/page.tsx")
    assert "productIds" in install_cost
    assert "[15, 13]" in install_cost
    assert "serviceAction" in install_cost

    clean_cost = _read("apps/web/app/window-ac-cleaning-vs-repair-cost-oahu/page.tsx")
    assert "productIds" in clean_cost
    assert "serviceAction" in clean_cost

    lg_vs_ge = _read("apps/web/app/shop/lg-vs-ge-window-ac-hawaii/page.tsx")
    assert "productIds" in lg_vs_ge

    portable = _read("apps/web/app/portable-ac-vs-window-ac-hawaii/page.tsx")
    assert "productIds" in portable

    pm = _read("apps/web/app/property-manager-landlord-window-ac-oahu/page.tsx")
    assert "productIds" in pm
    assert "21 covered Oahu residential communities" in pm
    assert "15 Oahu municipalities" not in pm


# ---------------------------------------------------------------------------
# 4. Buyer guides, delivery hub & rebate page upgrades
# ---------------------------------------------------------------------------
def test_window_ac_quick_shop_default_fulfillment():
    src = _read("apps/web/components/WindowAcQuickShop.tsx")
    assert "defaultFulfillment?: 'pickup' | 'delivery'" in src


def test_ge_built_in_guide_pass56():
    src = _read("apps/web/app/shop/ge-built-in-wall-ac-oahu/page.tsx")
    assert "geFulfillment" in src
    assert "RAB26A (${rab26aUnit.price}) to Cart" in src
    assert "hasValidPromoPrice" in src
    assert "trackAbCtaClick" in src
    assert "click_to_call" in src


def test_large_room_guide_pass56():
    src = _read("apps/web/app/shop/large-room-window-ac-oahu/page.tsx")
    assert "largeFulfillment" in src
    assert "hasValidPromoPrice" in src
    assert "4.712% HI GET tax" in src
    assert "focusTopmostLeadCaptureForm" in src
    assert "defaultFulfillment={largeFulfillment}" in src
    assert "trackAbCtaClick" in src
    assert "click_to_call" in src


def test_delivery_service_page_pass56():
    src = _read("apps/web/app/window-ac-delivery-service-oahu/page.tsx")
    assert 'defaultFulfillment="delivery"' in src
    assert "OahuZipCheck" in src
    assert "onSwitchToPickup" in src


def test_hawaii_energy_rebate_page_pass56():
    src = _read("apps/web/app/hawaii-energy-rebate/page.tsx")
    assert "rebateFulfillment" in src
    assert "$90 for 2 units" in src
    assert "$135 for 3 units" in src
    assert "defaultFulfillment={rebateFulfillment}" in src
    assert "alt8kStd" in src
    assert "No Rebate" in src
    assert "Hold Unit ($0) / Ask Sizing" in src
    assert "trackAbCtaClick" in src
    assert "instant rebate" not in src.lower()


def test_clean_vs_replace_page_pass56():
    src = _read("apps/web/app/clean-vs-replace-window-ac/page.tsx")
    assert "resolveSellableStock" in src
    assert "trackAbCtaClick('exp_quickshop_fulfillment'" in src
    assert "trackAbCtaClick('exp_card_express_cta'" in src
    assert "focusTopmostLeadCaptureForm" in src


# ---------------------------------------------------------------------------
# 5. /shop & CartDrawer upgrades
# ---------------------------------------------------------------------------
def test_shop_page_and_cart_drawer_pass56():
    shop = _read("apps/web/app/shop/page.tsx")
    assert "setFulfillmentMode" in shop
    assert "+ 4.712% HI Tax" in shop
    assert "compareExpressLoadingId" in shop
    assert "shop_oos2_alt11_" in shop
    assert "shop_oos10_alt${alt.id}_" in shop
    assert "id: 7" in shop and "id: 9" in shop
    assert "exp_lead_cta_copy" in shop
    assert "expandBareOahuZipToTown" in shop
    assert "trackAbCtaClick" in shop

    drawer = _read("apps/web/components/CartDrawer.tsx")
    assert "exp_lead_cta_copy" in drawer
    assert "expandBareOahuZipToTown" in drawer
    assert "trackAbCtaClick" in drawer


# ---------------------------------------------------------------------------
# 6. Standing Guardrails
# ---------------------------------------------------------------------------
def test_standing_seed_and_email_guardrails():
    seed = json.loads(_read("apps/api/content/products_seed.json"))
    assert len(seed) == 16
    assert sum(int(p.get("stock", 0)) for p in seed) == 205
    assert all(p.get("promo_price") is None for p in seed)

    rebate_ids = sorted(p["id"] for p in seed if p.get("rebate_eligible") or p.get("rebate_amount"))
    if rebate_ids:
        assert rebate_ids == [1, 2, 3, 4, 5, 6, 7, 15]

    email_py = _read("apps/api/services/email.py")
    assert "def send_customer_appointment_confirmation" in email_py
    assert "DEV_TEST_EMAIL" in email_py

    # Check modified web files contain zero forbidden copy or raw mailto links
    checked_files = [
        "apps/web/components/QuickEstimateCapture.tsx",
        "apps/web/app/checkout/page.tsx",
        "apps/web/components/CheckoutForm.tsx",
        "apps/web/app/create-checkout-session/route.ts",
        "apps/web/app/shop/[slug]/page.tsx",
        "apps/web/components/OahuPillarPageBody.tsx",
        "apps/web/app/window-ac-installation-cost-oahu/page.tsx",
        "apps/web/app/window-ac-cleaning-vs-repair-cost-oahu/page.tsx",
        "apps/web/app/shop/lg-vs-ge-window-ac-hawaii/page.tsx",
        "apps/web/app/portable-ac-vs-window-ac-hawaii/page.tsx",
        "apps/web/app/property-manager-landlord-window-ac-oahu/page.tsx",
        "apps/web/components/WindowAcQuickShop.tsx",
        "apps/web/app/shop/ge-built-in-wall-ac-oahu/page.tsx",
        "apps/web/app/shop/large-room-window-ac-oahu/page.tsx",
        "apps/web/app/window-ac-delivery-service-oahu/page.tsx",
        "apps/web/app/hawaii-energy-rebate/page.tsx",
        "apps/web/app/clean-vs-replace-window-ac/page.tsx",
        "apps/web/app/shop/page.tsx",
        "apps/web/components/CartDrawer.tsx",
    ]
    forbidden_re = re.compile(r"after[- ]hours|instant rebate|\bmailto:|tctm\.co", re.IGNORECASE)
    for rel in checked_files:
        text = _read(rel)
        m = forbidden_re.search(text)
        assert not m, f"Forbidden pattern {m.group(0)!r} found in {rel}"
        assert not re.search(r'<a[^>]+href=["\']/shop\?', text), f"SSR /shop?... <a> found in {rel}"
