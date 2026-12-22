"""Epoch 21 Pass 54 regression tests: A/B exposure hardening, RPI scoreboard, ZIP coverage, GMC feed compliance, spam-UA shield."""
import asyncio
from pathlib import Path

from routers import dev_os

API_ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = API_ROOT.parents[1]
WEB_ROOT = REPO_ROOT / "apps" / "web"


def _read(path: Path) -> str:
    return path.read_text(encoding="utf-8")


def test_pass54_ab_exposure_seeding_cross_tab_fallback_and_cta_click_helper():
    src = _read(WEB_ROOT / "lib" / "ab-testing.ts")
    assert "exp_quickshop_fulfillment" in src
    assert "AB_EXPOSED_LOCAL_KEY" in src and "AB_EXPOSED_LOCAL_TTL_MS" in src
    assert "function seedExposedVariantMap" in src
    # Exposure is seeded synchronously on mount (before the remote override fetch resolves)
    mount_idx = src.index("seedExposedVariantMap(experimentId, localChoice);")
    fetch_idx = src.index("fetchRemoteAbOverrides()\n            .then")
    assert mount_idx < fetch_idx
    assert "export function trackAbCtaClick" in src

    tracking = _read(WEB_ROOT / "lib" / "tracking.ts")
    for token in ("sweekly", "uptime", "sentinel", "pingdom"):
        assert token in tracking


def test_pass54_backend_catalog_rpi_metrics_double_count_and_monitor_ua_shield():
    assert "exp_quickshop_fulfillment" in dev_os.AB_EXPERIMENTS_CATALOG
    assert dev_os.parse_ab_variants_string("exp_quickshop_fulfillment:b,exp_home_hero_cta:A") == [
        ("exp_quickshop_fulfillment", "B"),
        ("exp_home_hero_cta", "A"),
    ]
    assert dev_os._TELEMETRY_BOT_UA_RE.search("Mozilla/5.0 (compatible; SweeklySiteCheck/1.0)")
    assert dev_os._TELEMETRY_BOT_UA_RE.search("MissionControlOS-RetainerUptimeSentinel/3.0")
    assert not dev_os._TELEMETRY_BOT_UA_RE.search(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1"
    )

    src = _read(API_ROOT / "routers" / "dev_os.py")
    assert '"add_to_cart_home_featured": "add_to_cart"' not in src
    assert '"add_to_cart_quick_shop": "add_to_cart"' not in src

    board = asyncio.run(dev_os.compute_ab_scoreboard())
    exp = next(e for e in board["experiments"] if e["experiment_id"] == "exp_quickshop_fulfillment")
    for key in ("rpi_usd", "aov_usd", "ctr_pct", "order_cr_pct", "lead_cr_pct"):
        assert key in exp["variants"]["A"]
    for key in ("order_lift_b_vs_a_pct", "lead_lift_b_vs_a_pct", "rpi_lift_b_vs_a_pct"):
        assert key in exp

    pre = _read(API_ROOT / "routers" / "preorders.py")
    assert "record_ab_verified_lead(entry.notes)" in pre


def test_pass54_oahu_zip_coverage_google_feed_compliance_and_mold_verdict():
    zip_src = _read(WEB_ROOT / "lib" / "oahu-zip-coverage.ts")
    for zip_code in ("96734", "96797", "96815", "96792", "96795"):
        assert zip_code in zip_src
    assert "pickup_only_oahu" in zip_src and "neighbor_island" in zip_src

    zip_ui = _read(WEB_ROOT / "components" / "OahuZipCheck.tsx")
    assert "Switch to Free Waipahu Pickup ($0)" in zip_ui
    assert "OahuZipCheck" in _read(WEB_ROOT / "app" / "checkout" / "page.tsx")
    assert "OahuZipCheck" in _read(WEB_ROOT / "components" / "CartDrawer.tsx")

    quickshop = _read(WEB_ROOT / "components" / "WindowAcQuickShop.tsx")
    assert "fulfillmentMode: expressFulfillment" in quickshop
    assert "exp_quickshop_fulfillment" in quickshop

    gfeed = _read(WEB_ROOT / "app" / "api" / "google-feed" / "route.ts")
    assert "<g:pickup_method>" not in gfeed
    assert "lbs?" in gfeed and "'lb'" in gfeed

    llms_full = _read(WEB_ROOT / "app" / "llms-full.txt" / "route.ts")
    assert "Moanalua" not in llms_full

    cvr = _read(WEB_ROOT / "app" / "clean-vs-replace-window-ac" / "page.tsx")
    assert "Professional Deep Coil Cleaning Recommended" in cvr

    # Standing mandates untouched
    email_src = _read(API_ROOT / "services" / "email.py")
    assert "async def send_customer_appointment_confirmation(" in email_src
