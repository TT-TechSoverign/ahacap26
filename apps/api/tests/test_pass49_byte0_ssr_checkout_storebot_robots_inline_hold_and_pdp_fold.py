from pathlib import Path


REPO_ROOT = Path(__file__).resolve().parents[3]
WEB_ROOT = REPO_ROOT / "apps" / "web"
API_ROOT = REPO_ROOT / "apps" / "api"


def test_pass49_byte0_ssr_checkout_layout_catalog_provider_and_mpn_resolution():
    """Pass 49: /checkout must force-dynamic SSR with CheckoutCatalogProvider, serverSearchParams, MPN resolution, itemized subtotal/tax/pickup breakdown, and 1600x1000 OG metadata."""
    ctx_path = WEB_ROOT / "context" / "CheckoutCatalogContext.tsx"
    assert ctx_path.exists()
    ctx_src = ctx_path.read_text(encoding="utf-8")
    assert "CheckoutCatalogProvider" in ctx_src
    assert "useCheckoutServerCatalog" in ctx_src

    layout_src = (WEB_ROOT / "app" / "checkout" / "layout.tsx").read_text(encoding="utf-8")
    assert "export const dynamic = 'force-dynamic';" in layout_src
    assert "fetchServerCheckoutCatalog" in layout_src
    assert "CheckoutCatalogProvider" in layout_src
    assert "lg-dual-inverter-thinq-front-1600x1000.webp" in layout_src

    page_src = (WEB_ROOT / "app" / "checkout" / "page.tsx").read_text(encoding="utf-8")
    assert "useCheckoutServerCatalog" in page_src
    assert "serverSearchParams" in page_src
    assert "function resolveCatalogSkuToken" in page_src
    assert "Equipment Subtotal (USD)" in page_src
    assert "Hawaii State GET Tax (4.712%)" in page_src
    assert "View Specs &amp; Dimensions" in page_src
    assert "if (holdId || isCanceledReturn)" in page_src


def test_pass49_robots_allows_storebot_google_and_ai_checkout_verifiers_while_disallowing_wildcard():
    """Pass 49: robots.ts keeps /checkout disallowed for '*' while explicitly allowing Storebot-Google, AdsBot-Google, and interactive AI shopping assistants to verify /checkout?sku=..."""
    robots_src = (WEB_ROOT / "app" / "robots.ts").read_text(encoding="utf-8")
    assert "'Storebot-Google'" in robots_src
    assert "'AdsBot-Google'" in robots_src
    assert "'Google-InspectionTool'" in robots_src
    assert "const checkoutVerifierDisallows = sharedDisallows.filter((p) => !p.startsWith('/checkout'));" in robots_src
    assert "const checkoutVerifierAllows = [...allowedFeeds, '/checkout'];" in robots_src
    assert "'/checkout'" in robots_src


def test_pass49_privacy_browser_origin_bfcache_cookie_release_and_cellular_spinner_guards():
    """Pass 49: External-referer privacy browsers with Sec-Fetch-Site: same-origin pass /create-checkout-session; /release-reservation falls back to ahac_checkout_hold cookie; 8s cellular timeout prevents stuck checkout mutexes."""
    checkout_api_src = (WEB_ROOT / "app" / "create-checkout-session" / "route.ts").read_text(encoding="utf-8")
    assert "if (reqOrigin && !ALLOWED_CHECKOUT_ORIGINS.has(reqOrigin))" in checkout_api_src
    assert "const trustedRefererOrigin =" in checkout_api_src
    assert "const effectiveBrowserOrigin = reqOrigin || trustedRefererOrigin;" in checkout_api_src

    root_layout_src = (WEB_ROOT / "app" / "layout.tsx").read_text(encoding="utf-8")
    assert "setTimeout(reloadOnce, 1200);" in root_layout_src

    catalog_router_src = (API_ROOT / "routers" / "catalog.py").read_text(encoding="utf-8")
    assert 'cookie_rsv = (request.cookies.get("ahac_checkout_hold") or "").strip().upper()' in catalog_router_src
    assert 'clean_rsv = (payload.reservation_id or cookie_rsv or "").strip().upper()' in catalog_router_src
    assert 'response.delete_cookie("ahac_checkout_hold", path="/")' in catalog_router_src

    express_src = (WEB_ROOT / "lib" / "express-pickup.ts").read_text(encoding="utf-8")
    assert "expressCheckoutInFlight = false;" in express_src
    assert "8000" in express_src

    main_src = (API_ROOT / "main.py").read_text(encoding="utf-8")
    assert "if pi_meta.get('source') in ('crm', 'preorder_deposit', 'preorder_balance') or pi_meta.get('invoice_id') or pi_meta.get('preorder_id'):" in main_src

    rec_src = (API_ROOT / "services" / "reconciliation.py").read_text(encoding="utf-8")
    assert "if not is_fee_or_tax_line and p_id is None:" in rec_src


def test_pass49_pdp_schema_parity_mobile_fold_inline_card_hold_and_guide_upgrades():
    """Pass 49: PDP Offer.checkoutPageURLTemplate + 0-1d shipping parity + #pdp-top-cta-actions sticky dock + RAB26A table guard; per-card mobile hold forms in QuickShop & HomeFeaturedInventory; legacy /product-tag/ BTU redirects."""
    pdp_layout_src = (WEB_ROOT / "app" / "shop" / "[slug]" / "layout.tsx").read_text(encoding="utf-8")
    assert '"checkoutPageURLTemplate": `${domain}/checkout?sku=${product.id}&qty=1&fulfillment=pickup`' in pdp_layout_src
    assert "Math.round(activePrice).toLocaleString('en-US')" in pdp_layout_src

    pdp_page_src = (WEB_ROOT / "app" / "shop" / "[slug]" / "page.tsx").read_text(encoding="utf-8")
    assert 'id="pdp-top-cta-actions"' in pdp_page_src
    assert "Structural Materials &amp; Weather Seal" in pdp_page_src
    assert "Oahu Bedroom Sizing Tip:" in pdp_page_src
    assert "product.subcategory === 'ge' ? '26\" Thru-The-Wall AC Replacement'" not in pdp_page_src

    qs_src = (WEB_ROOT / "components" / "WindowAcQuickShop.tsx").read_text(encoding="utf-8")
    assert "Cart / $50 Delivery" in qs_src
    assert "id={`${sectionId}-card-hold-${unit.id}`}" in qs_src
    assert "estimateHref = '#oahu-service-options-summary'" in qs_src

    home_inv_src = (WEB_ROOT / "components" / "HomeFeaturedInventory.tsx").read_text(encoding="utf-8")
    assert "Cart / $50 Delivery" in home_inv_src
    assert "id={`home-card-hold-${product.id}`}" in home_inv_src

    city_src = (WEB_ROOT / "app" / "service-areas" / "[city]" / "page.tsx").read_text(encoding="utf-8")
    assert 'id="city-hero-callback"' in city_src
    assert 'estimateHref="#quick-estimate"' in city_src

    pillar_src = (WEB_ROOT / "components" / "OahuPillarPageBody.tsx").read_text(encoding="utf-8")
    assert 'id="pillar-hero-callback"' in pillar_src
    assert 'estimateHref="#quick-estimate"' in pillar_src

    dual_guide_src = (WEB_ROOT / "app" / "shop" / "lg-dual-inverter-guide" / "page.tsx").read_text(encoding="utf-8")
    assert "POPULAR_DUAL_INV_RANK" in dual_guide_src
    assert 'id="dual-inv-hero-callback"' in dual_guide_src

    ge_guide_src = (WEB_ROOT / "app" / "shop" / "ge-built-in-wall-ac-oahu" / "page.tsx").read_text(encoding="utf-8")
    assert "GE_POPULAR_RANK" in ge_guide_src
    assert 'id="ge-hero-callback"' in ge_guide_src

    wh_grid_src = (WEB_ROOT / "app" / "shop" / "oahu-window-ac-warehouse" / "inventory-grid.tsx").read_text(encoding="utf-8")
    assert "setAddedId(product.id);\n        openCart();" in wh_grid_src

    mw_src = (WEB_ROOT / "middleware.ts").read_text(encoding="utf-8")
    assert "tag === '6000'" in mw_src
    assert "tag === '10000'" in mw_src
    assert "tag === 'lg'" in mw_src

    gfeed_src = (WEB_ROOT / "app" / "api" / "google-feed" / "route.ts").read_text(encoding="utf-8")
    assert "product.noise_level !== 'N/A'" in gfeed_src
    assert "product.ceer_rating !== 'N/A'" in gfeed_src

    rev_src = (WEB_ROOT / "app" / "api" / "revalidate" / "route.ts").read_text(encoding="utf-8")
    assert 'revalidateTag("catalog-products")' in rev_src
