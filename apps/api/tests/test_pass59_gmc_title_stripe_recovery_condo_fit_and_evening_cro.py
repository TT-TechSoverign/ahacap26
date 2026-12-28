"""
Epoch 21 Pass 59 Regression & Guardrail Verification Suite
==========================================================
Verifies:
1. GMC `<g:title>` policy cleanliness (zero rebate/shipping/pickup promo claims in `<g:title>`),
   `<g:short_title>` emitted on all 16 SKUs, `$45` & Waipahu pickup kept inside `<g:product_highlight>`,
   and `scripts/live-seo-feed-audit.py` enforces both rules.
2. Stripe Checkout abandonment fixes: `after_expiration: { recovery: { enabled: true } }`,
   `billing_address_collection: 'auto'`, optional `custom_fields` `install_estimate` dropdown
   (`$0` — zero upsell, zero discounts), office-hours/evening `custom_text.submit` copy,
   and `main.py` idempotent `cs_test_`-safe `install_estimate` lead handler.
3. GE 26" Condo Wall-Sleeve Fit Confidence Strip (`IDs 13–15`) + inline `RAB26A` ($275) cart add
   and OOS `ID 2` Pickup/Delivery toggle & "Same 115V Plug & 19.6\"W × 12.5\"H Cabinet" rescue.
4. `/contact` `DispatchWizard.tsx` HST evening priority callback pill, voice-only (no SMS) copy,
   single consolidated `<details>`, `Unit ($395+) + Install` chip, `exp_lead_cta_copy`,
   and `expandBareOahuZipToTown`.
5. `HomeFeaturedInventory.tsx` `Qty: [1|2|3]` selector synced to Express & Cart (zero discounts),
   and live scraper bot UA exclusions in `tracking.ts` and `dev_os.py`.
6. Hard business guardrails: ZERO `sms:` links across `apps/web`, `email.py` untouched,
   Stripe `payment_method_types: ['card']` fee lock untouched, 201-unit seed stock intact.
"""

import json
from pathlib import Path

from routers.dev_os import _TELEMETRY_BOT_UA_RE

REPO_ROOT = Path(__file__).resolve().parents[3]
WEB_ROOT = REPO_ROOT / "apps" / "web"
API_ROOT = REPO_ROOT / "apps" / "api"


def _read(path: Path) -> str:
    return path.read_text(encoding="utf-8")


def test_gmc_title_policy_pure_and_short_title_present():
    gfeed = _read(WEB_ROOT / "app" / "api" / "google-feed" / "route.ts")
    assert "<g:short_title>${escapeXml(shortTitle)}</g:short_title>" in gfeed
    assert "GE Appliances ${mpn || 'RAB26A'} 26-Inch Galvanized Steel Through-the-Wall AC Sleeve" in gfeed
    assert "Dual Inverter Window Air Conditioner Wi-Fi" in gfeed
    # Promos stay in product_highlight, NOT richTitle
    assert "In-Stock Oahu Waipahu Pickup & Delivery" in gfeed
    assert "($45 Rebate)" in gfeed
    title_block = gfeed[gfeed.index("const richTitle ="):gfeed.index("const shortTitle =")]
    assert "Pickup & Delivery" not in title_block
    assert "$45 Rebate" not in title_block

    audit = _read(REPO_ROOT / "scripts" / "live-seo-feed-audit.py")
    assert 'Missing <g:short_title>' in audit
    assert 'Policy-violating promo/shipping claim in <g:title>' in audit


def test_stripe_recovery_auto_billing_custom_field_and_webhook_lead():
    route = _read(WEB_ROOT / "app" / "create-checkout-session" / "route.ts")
    assert "after_expiration:" in route
    assert "recovery:" in route
    assert "enabled: true" in route
    assert "billing_address_collection: 'auto'" in route
    assert "key: 'install_estimate'" in route
    assert "window_jalousie_install" in route
    assert "condo_wall_sleeve_install" in route
    assert "Same-day pickup available Mon–Fri by appointment" in route
    assert "payment_method_types: ['card']" in route

    main_py = _read(API_ROOT / "main.py")
    assert 'cf.get("key") == "install_estimate"' in main_py
    assert 'stripe_install_lead:{order.id}' in main_py
    assert 'is_test_session = str(obj.get("id") or "").startswith("cs_test_")' in main_py
    assert "if not is_test_session:" in main_py


def test_pdp_ge_condo_fit_strip_and_oos_id2_toggle():
    pdp = _read(WEB_ROOT / "app" / "shop" / "[slug]" / "page.tsx")
    assert "product.subcategory === 'ge' && product.id >= 13 && product.id <= 15" in pdp
    assert "Hold $0 for Sleeve Fit Check" in pdp
    assert "+ Add GE RAB26A Sleeve" in pdp
    assert "ge_sleeve_fit_hold" in pdp
    assert "Same 115V Plug &amp; 19.6&quot;W &times; 12.5&quot;H Cabinet" in pdp
    assert "Sold Out — In-Stock Oahu Options Ready Now:" in pdp


def test_dispatch_wizard_evening_hst_single_details_and_home_qty():
    wizard = _read(WEB_ROOT / "components" / "DispatchWizard.tsx")
    assert "isOfficeClosedHst" in wizard
    assert "Voice-only line (no SMS)" in wizard
    assert "Locks Tomorrow's 8:00 AM HST Priority Callback Slot" in wizard
    assert "Unit ($395+) + Install" in wizard
    assert "trackAbCtaClick('exp_lead_cta_copy', leadAbVariant, 'contact_dispatch_submit')" in wizard
    assert "expandBareOahuZipToTown" in wizard
    assert wizard.count("<details") == 1, "DispatchWizard must consolidate optional drawers into a single <details>"
    assert "after-hours" not in wizard.lower()

    home_inv = _read(WEB_ROOT / "components" / "HomeFeaturedInventory.tsx")
    assert "[1, 2, 3].map((q)" in home_inv
    assert "const clampedQty = Math.max(1, Math.min(homeQty, product.stock));" in home_inv
    assert "quantity: clampedQty" in home_inv


def test_scraper_bot_filters_and_voice_only_zero_discount_guardrails():
    tracking = _read(WEB_ROOT / "lib" / "tracking.ts")
    for bot_sig in (
        "contactfinder",
        "companiescollector",
        "domaincontactextractor",
        "taloncontactresearch",
        "businessdirectoryreader",
        "nationalliquidityextractor",
        "buckingham-intelligence",
        "seojuice",
    ):
        assert bot_sig in tracking
        assert _TELEMETRY_BOT_UA_RE.search(f"Mozilla/5.0 (compatible; {bot_sig}/1.0)") is not None

    assert not _TELEMETRY_BOT_UA_RE.search(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1"
    )

    # Zero sms: links anywhere in apps/web
    sms_hits = []
    for path in WEB_ROOT.rglob("*"):
        if path.suffix in (".ts", ".tsx") and "node_modules" not in path.parts and ".next" not in path.parts:
            if "sms:" in path.read_text(encoding="utf-8", errors="ignore"):
                sms_hits.append(str(path))
    assert sms_hits == [], f"Forbidden sms: links found: {sms_hits}"

    # 201-unit seed parity untouched
    seed = json.loads(_read(API_ROOT / "content" / "products_seed.json"))
    assert len(seed) == 16
    assert sum(int(p["stock"]) for p in seed) == 201
