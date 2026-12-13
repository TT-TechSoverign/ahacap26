import json
import pathlib
import re


REPO_ROOT = pathlib.Path(__file__).resolve().parents[3]
WEB_APP = REPO_ROOT / "apps" / "web" / "app"
WEB_COMPONENTS = REPO_ROOT / "apps" / "web" / "components"
WEB_LIB = REPO_ROOT / "apps" / "web" / "lib"
WEB_CONTENT = WEB_LIB / "content" / "content.json"
API_CONTENT_SEED = REPO_ROOT / "apps" / "api" / "content_seed.json"
PRODUCTS_SEED = REPO_ROOT / "apps" / "api" / "content" / "products_seed.json"


def test_mobile_sticky_and_homepage_jump_bars_use_inline_lead_capture():
    sticky_bar = (WEB_COMPONENTS / "MobileStickyBottomBar.tsx").read_text(encoding="utf-8")
    assert "handleInlineEstimateJump" in sticky_bar
    assert "'quick-estimate'" in sticky_bar
    assert "'install-contact-fields'" in sticky_bar
    assert "'cleaning-form'" in sticky_bar
    assert '[data-lead-capture="true"]' in sticky_bar

    quick_jump = (WEB_COMPONENTS / "QuickJumpBanner.tsx").read_text(encoding="utf-8")
    assert "handleScroll(e, 'quick-estimate')" in quick_jump

    home_featured = (WEB_COMPONENTS / "HomeFeaturedInventory.tsx").read_text(encoding="utf-8")
    assert 'href="#quick-estimate"' in home_featured

    repair_funnel = (WEB_COMPONENTS / "ACRepairFunnel.tsx").read_text(encoding="utf-8")
    assert "/api/v1/leads/" in repair_funnel
    assert 'role="alert"' in repair_funnel
    assert "ahac_fax_ext_confirm" in repair_funnel

    clean_vs_replace = (WEB_APP / "clean-vs-replace-window-ac" / "page.tsx").read_text(encoding="utf-8")
    assert "QuickEstimateCapture" in clean_vs_replace


def test_contact_dispatch_wizard_is_one_screen_with_zero_555_placeholders():
    wizard = (WEB_COMPONENTS / "DispatchWizard.tsx").read_text(encoding="utf-8")
    assert "useState(3)" in wizard
    assert "useState<string[]>(['Window AC Installation'])" in wizard
    assert "1. Tap Service Needed" in wizard
    assert "555-01" not in wizard

    # Ensure zero 555-01xx fake test phone numbers exist anywhere in storefront code
    fake_phone_re = re.compile(r"555-01\d\d")
    offenders = []
    for folder in (WEB_APP, WEB_COMPONENTS, WEB_LIB):
        for p in folder.rglob("*"):
            if p.is_file() and p.suffix in {".ts", ".tsx", ".json"}:
                txt = p.read_text(encoding="utf-8", errors="ignore")
                if fake_phone_re.search(txt):
                    offenders.append(p.relative_to(REPO_ROOT).as_posix())
    assert offenders == [], f"Storefront files still containing 555-01xx test numbers: {offenders}"


def test_mobile_checkout_elevation_safari_flush_and_content_seed_parity():
    checkout_form = (WEB_COMPONENTS / "CheckoutForm.tsx").read_text(encoding="utf-8")
    assert "setTimeout(resolve, 90)" in checkout_form

    checkout_page = (WEB_APP / "checkout" / "page.tsx").read_text(encoding="utf-8")
    assert 'id="checkout-payment-card"' in checkout_page
    assert "order-2 lg:order-none" in checkout_page
    assert 'href="#checkout-payment-card"' in checkout_page
    assert "Staged Waipahu Pickup (94-150 Leoleo St. #203):" in checkout_page

    web_content = json.loads(WEB_CONTENT.read_text(encoding="utf-8"))
    api_seed = json.loads(API_CONTENT_SEED.read_text(encoding="utf-8"))
    assert web_content == api_seed

    highlights = web_content["shop"]["rebate"]["why_matters"]["highlights"]
    titles = [h["title"] for h in highlights]
    assert "Save up to $424/year on Oahu HECO electricity" in titles
    assert all("Save up to /year" not in t for t in titles)
    assert "$395–$625" in web_content["window_ac"]["hero"]["description"]

    products = json.loads(PRODUCTS_SEED.read_text(encoding="utf-8"))
    assert len(products) == 16
    for p in products:
        assert p.get("promo_price") is None
