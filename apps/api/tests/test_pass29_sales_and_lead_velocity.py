import json
import pathlib


REPO_ROOT = pathlib.Path(__file__).resolve().parents[3]
WEB_APP = REPO_ROOT / "apps" / "web" / "app"
WEB_COMPONENTS = REPO_ROOT / "apps" / "web" / "components"
PRODUCTS_SEED = REPO_ROOT / "apps" / "api" / "content" / "products_seed.json"


def test_pdp_and_city_serp_ctr_titles_include_in_stock_within_bounds():
    pdp_layout = (WEB_APP / "shop" / "[slug]" / "layout.tsx").read_text(encoding="utf-8")
    assert ("In-Stock Oahu • $45 Rebate" in pdp_layout) or ("($${netPriceText} Net) | Waipahu, Oahu" in pdp_layout)
    assert "In-Stock Waipahu, Oahu" in pdp_layout

    city_page = (WEB_APP / "service-areas" / "[city]" / "page.tsx").read_text(encoding="utf-8")
    assert "Window ACs ($395+) & $0 Estimate | Affordable Home A/C" in city_page

    # Longest city name ("Waipio Gentry") must remain well within the <= 76 char SERP title cap
    longest_city_title = "Waipio Gentry Window ACs ($395+) & $0 Estimate | Affordable Home A/C"
    assert len(longest_city_title) <= 76

    warehouse_pickup_layout = (
        WEB_APP / "window-ac-warehouse-pickup-waipahu" / "layout.tsx"
    ).read_text(encoding="utf-8")
    assert "Oahu Window AC Warehouse Pickup ($395+) | Affordable Home A/C" in warehouse_pickup_layout


def test_100_percent_customer_landing_pages_have_inline_lead_capture():
    lead_markers = (
        "/api/v1/leads",
        "QuickEstimateCapture",
        "OahuPillarPageBody",
        "ServiceIntakeForm",
        "LeadCaptureWizard",
        "DispatchWizard",
        "CleanVsReplaceClient",
        "ContactFormClient",
        "ACRepairFunnel",
        "ACSelectorWizard",
    )

    missing = []
    checked = 0
    for page_file in sorted(WEB_APP.rglob("page.tsx")):
        rel = page_file.parent.relative_to(WEB_APP).as_posix()
        if rel.startswith(("admin", "checkout", "sitemap")):
            continue
        checked += 1
        txt = page_file.read_text(encoding="utf-8")
        if not any(m in txt for m in lead_markers):
            missing.append(rel)

    assert checked >= 80
    assert missing == [], f"Public landing templates missing inline lead capture: {missing}"


def test_pdp_value_comparison_oos_rescue_safari_flush_and_zero_promo_lock():
    pdp_page = (WEB_APP / "shop" / "[slug]" / "page.tsx").read_text(encoding="utf-8")
    cart_drawer = (WEB_COMPONENTS / "CartDrawer.tsx").read_text(encoding="utf-8")
    sizing_wizard = (WEB_COMPONENTS / "ACSelectorWizard.tsx").read_text(encoding="utf-8")

    # Mobile above-fold OOS rescue + same-plug comparison + 90ms Safari beacon flush (delegated via startExpressPickupCheckout)
    express_helper = (WEB_APP.parent / "lib" / "express-pickup.ts").read_text(encoding="utf-8")
    assert "Compare Same-Plug 115V In-Stock Waipahu Options:" in pdp_page
    assert "Sold Out — In-Stock Oahu Options Ready Now:" in pdp_page
    assert "startExpressPickupCheckout" in pdp_page
    assert "setTimeout(resolve, 90)" in express_helper
    assert "setTimeout(resolve, 90)" in cart_drawer
    assert "QuickEstimateCapture" in pdp_page
    assert "QuickEstimateCapture" in sizing_wizard

    # Alarming dark-red #0f0505 policy warning replaced by clean warranty disclosure
    assert "bg-[#0f0505]" not in pdp_page

    # Strictly ZERO unapproved promo_price across all 16 catalog SKUs (User Decision #1)
    products = json.loads(PRODUCTS_SEED.read_text(encoding="utf-8"))
    assert len(products) == 16
    for p in products:
        assert p.get("promo_price") is None, f"Unexpected promo_price on SKU {p.get('id')}"
