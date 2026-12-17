import json
from pathlib import Path
import re

from routers.leads import _is_automated_spam_lead


REPO_ROOT = Path(__file__).resolve().parents[3]


def test_lead_spam_filter_allows_real_customer_retail_video_and_local_urls():
    """
    Pass 34: Real Oahu homeowners and relocated military residents pasting Home Depot,
    Lowe's, Amazon, YouTube, Zillow, Google Maps, or local condo HOA links must NEVER
    have their lead silently dropped, while B2B cold-pitches and spam shorteners remain blocked.
    """
    for customer_url in [
        "https://www.homedepot.com/p/LG-12000-BTU-Window-AC/319882123",
        "https://www.lowes.com/pd/GE-Built-In-Air-Conditioner/50139999",
        "https://www.amazon.com/dp/B09XYZ1234",
        "https://a.co/d/4abcDEF",
        "https://youtu.be/dQw4w9WgXcQ",
        "https://www.zillow.com/homedetails/Waipahu-HI-96797/12345_zpid/",
        "https://maps.app.goo.gl/xyz123",
        "https://waikikibanyanhoa.org/window-ac-rules.pdf",
    ]:
        assert (
            _is_automated_spam_lead(
                city="Honolulu",
                address="Honolulu, HI",
                notes=f"Need installation estimate for this unit / window: {customer_url}",
                first_name="Keoni",
                last_name="Silva",
                phone="(808) 391-4422",
            )
            is False
        ), f"Legitimate Oahu customer URL was falsely flagged as spam: {customer_url}"

    assert (
        _is_automated_spam_lead(
            city="Kailua",
            address="Kailua, HI",
            notes="Just PCS'd to Kailua, bought this unit https://www.costco.com/lg-window-ac.html and need jalousie install",
            first_name="Sarah",
            last_name="Miller",
            phone="(619) 442-8899",
        )
        is False
    )

    for spam_url in [
        "https://bit.ly/free-leads-now",
        "https://t.me/crypto_promo_bot",
        "https://calendly.com/growth-agency/15min",
    ]:
        assert (
            _is_automated_spam_lead(
                city="Honolulu",
                address="Honolulu, HI",
                notes=f"Quick question for the owner, book a slot here: {spam_url}",
                first_name="Alex",
                last_name="Growth",
                phone="(808) 412-9911",
            )
            is True
        ), f"Spam shortener/booking URL should remain blocked: {spam_url}"

    assert (
        _is_automated_spam_lead(
            city="Austin",
            address="Austin, TX",
            notes="Check out our HVAC contractor dashboard at https://randomagency-outreach.io",
            first_name="Mark",
            last_name="Agency",
            phone="(512) 444-8822",
        )
        is True
    )


def test_checkout_route_and_cart_resilience_invariants():
    """
    Pass 34: Verify privacy-browser Sec-Fetch-Site: same-origin fallback in create-checkout-session
    and non-blocking payableItems checkout in CartDrawer & CheckoutForm.
    """
    route_ts = (REPO_ROOT / "apps/web/app/create-checkout-session/route.ts").read_text(encoding="utf-8")
    assert "ALLOWED_CHECKOUT_HOSTS" in route_ts
    assert "isTrustedSameOriginFetch" in route_ts
    assert "secFetchSite === 'same-origin'" in route_ts
    assert "rawOrigin.toLowerCase() === 'null'" in route_ts
    assert "payment_method_types: ['card']" in route_ts

    cart_drawer = (REPO_ROOT / "apps/web/components/CartDrawer.tsx").read_text(encoding="utf-8")
    assert "const payableItems = items" in cart_drawer
    assert "disabled={loading || !hasPayableItems}" in cart_drawer
    assert "disabled={loading || hasIssue}" not in cart_drawer
    assert "Swap to 6k ($560)" in cart_drawer
    assert "Swap to 10k ($650)" in cart_drawer
    assert "handleCartEstimate" in cart_drawer
    assert "ahac:prefill-estimate" in cart_drawer

    checkout_form = (REPO_ROOT / "apps/web/components/CheckoutForm.tsx").read_text(encoding="utf-8")
    assert "const payableItems = items" in checkout_form
    assert "disabled={loading || !hasPayableItems}" in checkout_form
    assert "disabled={loading || hasInventoryConflict}" not in checkout_form


def test_all_lead_forms_listen_to_prefill_and_catalog_seeds_match_live_stock():
    """
    Pass 34: Every TSX lead form posting to /api/v1/leads must listen to ahac:prefill-estimate,
    window-ac-plug-guide must wire startExpressPickupCheckout + resolveSellableStock,
    all 16 catalog SKUs must have promo_price=None and ID 4 stock=19 (213 total units),
    and blanket 'Zero water mess guaranteed' / 'floor drop-cloth guarantee' strings must not appear.
    """
    web_root = REPO_ROOT / "apps/web"
    lead_forms = []
    for tsx in sorted(web_root.rglob("*.tsx")):
        content = tsx.read_text(encoding="utf-8")
        if "/api/v1/leads" in content:
            lead_forms.append(tsx)
            assert "ahac:prefill-estimate" in content, f"{tsx.relative_to(REPO_ROOT)} missing ahac:prefill-estimate listener"
        assert "Zero water mess guaranteed" not in content, f"Blanket guarantee string found in {tsx.relative_to(REPO_ROOT)}"
        assert "floor drop-cloth guarantee" not in content.lower(), f"Blanket guarantee string found in {tsx.relative_to(REPO_ROOT)}"

    assert len(lead_forms) >= 12

    plug_guide = (web_root / "app/shop/window-ac-plug-guide/page.tsx").read_text(encoding="utf-8")
    assert "startExpressPickupCheckout" in plug_guide
    assert "resolveSellableStock" in plug_guide
    assert "Express Pickup ($0)" in plug_guide

    install_page = (web_root / "app/window-ac-installation/page.tsx").read_text(encoding="utf-8")
    assert "useState<string>('10000')" in install_page
    assert "14,000 BTU ($785 115V)" in install_page

    seed = json.loads((REPO_ROOT / "apps/api/content/products_seed.json").read_text(encoding="utf-8"))
    assert len(seed) == 16
    assert all(p.get("promo_price") is None for p in seed)
    id4 = next(p for p in seed if p["id"] == 4)
    assert id4["stock"] == 19
    assert sum(p["stock"] for p in seed) == 211

    cat_ts = (web_root / "lib/catalog-seed.ts").read_text(encoding="utf-8")
    cat_stocks = {int(m.group(1)): int(m.group(2)) for m in re.finditer(r"\bid:\s*(\d+)\b.*?stock:\s*(\d+)", cat_ts, re.S)}
    assert cat_stocks[4] == 19
    assert sum(cat_stocks.values()) == 211
