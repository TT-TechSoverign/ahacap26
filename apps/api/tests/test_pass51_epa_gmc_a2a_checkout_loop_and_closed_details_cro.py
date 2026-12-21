import json
import pathlib
import re


REPO_ROOT = pathlib.Path(__file__).resolve().parents[3]
WEB_ROOT = REPO_ROOT / "apps" / "web"
API_ROOT = REPO_ROOT / "apps" / "api"


def test_pass51_epa_energystar_certifications_gmc_v24_reviews_and_a2a_agent_card():
    """Pass 51: Verified 7-digit US EPA ENERGY STAR IDs strictly on IDs 1-7 (never ID 15), Google Product Ratings v2.4 XSD sequence order, dynamic priceValidUntil, CoreJsonLd 1600x1000 + return policy, and Google A2A v1.0 Agent Card."""
    ident_src = (WEB_ROOT / "lib" / "product-identifiers.ts").read_text(encoding="utf-8")
    for epa_id in ("2687059", "2668624", "2668629", "2668630", "3360621", "2687060", "2668626"):
        assert f"epaEnergyStarId: '{epa_id}'" in ident_src
    assert ident_src.count("epaEnergyStarId: '") == 7, "EPA ENERGY STAR IDs must be strictly locked to LG Dual Inverter IDs 1-7"
    assert ident_src.count("epaMostEfficient: true") == 2
    assert "Most Efficient 2024" not in ident_src
    assert ident_src.count("brand: 'GE Appliances'") == 4

    gmc_src = (WEB_ROOT / "app" / "api" / "google-feed" / "route.ts").read_text(encoding="utf-8")
    assert "if (epaEnergyStarId)" in gmc_src
    assert "<g:certification_authority>EPA</g:certification_authority>" in gmc_src
    assert "<g:certification_name>ENERGY_STAR</g:certification_name>" in gmc_src
    assert "<g:certification_name>ENERGY_STAR_MOST_EFFICIENT</g:certification_name>" in gmc_src
    assert "<g:certification_code>${escapeXml(epaEnergyStarId)}</g:certification_code>" in gmc_src

    pdp_layout_src = (WEB_ROOT / "app" / "shop" / "[slug]" / "layout.tsx").read_text(encoding="utf-8")
    assert "hasCertification" in pdp_layout_src
    assert "U.S. Environmental Protection Agency" in pdp_layout_src
    assert '"certificationIdentification": identifier.epaEnergyStarId' in pdp_layout_src
    assert "getUTCFullYear() + 1" in pdp_layout_src
    assert '"returnPolicyCountry": "US"' in pdp_layout_src
    assert '"merchantReturnLink":' in pdp_layout_src
    assert '"addressRegion": "HI"' in pdp_layout_src
    assert "UnitPriceSpecification" in pdp_layout_src

    core_jsonld_src = (WEB_ROOT / "components" / "CoreJsonLd.tsx").read_text(encoding="utf-8")
    assert "ahac-hero-background-2.webp" not in core_jsonld_src
    assert "window-ac-maintenance-hero-bg-1.webp" in core_jsonld_src
    assert "hasMerchantReturnPolicy" in core_jsonld_src

    reviews_feed_src = (WEB_ROOT / "app" / "api" / "google-reviews-feed" / "route.ts").read_text(encoding="utf-8")
    assert "2.4/product_reviews.xsd" in reviews_feed_src
    assert "<version>2.4</version>" in reviews_feed_src
    assert "<review_language>en</review_language>" in reviews_feed_src
    assert "<review_country>US</review_country>" in reviews_feed_src
    assert "<is_verified_purchase>true</is_verified_purchase>" in reviews_feed_src
    assert "<is_incentivized_review>false</is_incentivized_review>" in reviews_feed_src
    # Verify XSD <xs:sequence> element order inside <review>
    for earlier, later in (
        ("</reviewer>", "<review_language>"),
        ("<review_language>", "<review_country>"),
        ("<review_country>", "<review_timestamp>"),
        ("<content>", "<review_url"),
        ("<review_url", "<ratings>"),
        ("</ratings>", "<products>"),
        ("</products>", "<is_spam>"),
        ("<is_spam>", "<is_verified_purchase>"),
        ("<is_verified_purchase>", "<is_incentivized_review>"),
        ("<is_incentivized_review>", "<collection_method>"),
    ):
        assert reviews_feed_src.index(earlier) < reviews_feed_src.index(later), f"XSD order violation: {earlier} vs {later}"

    agent_card_src = (WEB_ROOT / "app" / "api" / "agent-card" / "route.ts").read_text(encoding="utf-8")
    assert "protocolVersion" in agent_card_src
    assert "supportedInterfaces" in agent_card_src
    assert "HTTP+JSON" in agent_card_src
    assert "defaultInputModes" in agent_card_src
    assert "defaultOutputModes" in agent_card_src

    next_cfg_src = (WEB_ROOT / "next.config.js").read_text(encoding="utf-8")
    assert "/.well-known/agent-card.json" in next_cfg_src
    assert "/.well-known/agent.json" in next_cfg_src

    robots_src = (WEB_ROOT / "app" / "robots.ts").read_text(encoding="utf-8")
    assert "/.well-known/agent-card.json" in robots_src

    audit_py_src = (REPO_ROOT / "scripts" / "live-seo-feed-audit.py").read_text(encoding="utf-8")
    assert "/.well-known/agent-card.json" in audit_py_src
    assert "/.well-known/ucp" in audit_py_src
    assert "/products.json" in audit_py_src
    assert "<g:certification_name>ENERGY_STAR</g:certification_name>" in audit_py_src


def test_pass51_checkout_success_loop_guard_closed_details_lead_scroll_and_pdp_sticky_fulfillment():
    """Pass 51: /checkout?success=true memoizes searchParams & guards handleSuccess() against HTTP 429 render storms; shared lead-scroll expands closed <details>; PDP sticky docks expose Pickup/+$50 Delivery & OOS waitlist; 205-unit catalog parity."""
    checkout_src = (WEB_ROOT / "app" / "checkout" / "page.tsx").read_text(encoding="utf-8")
    assert "handledSuccessSessionRef" in checkout_src
    assert "const searchParams = useMemo(" in checkout_src

    lead_scroll_src = (WEB_ROOT / "lib" / "lead-scroll.ts").read_text(encoding="utf-8")
    assert "export function openAncestorDetails(" in lead_scroll_src
    assert "export function focusTopmostLeadCaptureForm(" in lead_scroll_src
    assert "ahac:open-home-hero-callback" in lead_scroll_src
    assert "ahac:open-pdp-callback" in lead_scroll_src

    hero_src = (WEB_ROOT / "components" / "Section1HeroHomeV2.tsx").read_text(encoding="utf-8")
    assert "ahac:open-home-hero-callback" in hero_src

    for comp_rel in (
        "components/NavbarV2.tsx",
        "components/MobileDrawerMenu.tsx",
        "components/MobileStickyBottomBar.tsx",
        "components/CartDrawer.tsx",
        "components/OahuPillarPageBody.tsx",
    ):
        comp_src = (WEB_ROOT / comp_rel).read_text(encoding="utf-8")
        assert "focusTopmostLeadCaptureForm" in comp_src, f"{comp_rel} missing focusTopmostLeadCaptureForm"

    for hold_comp in ("components/HomeFeaturedInventory.tsx", "components/WindowAcQuickShop.tsx"):
        hold_src = (WEB_ROOT / hold_comp).read_text(encoding="utf-8")
        assert "offsetParent !== null" in hold_src, f"{hold_comp} missing desktop offsetParent check"

    pdp_src = (WEB_ROOT / "app" / "shop" / "[slug]" / "page.tsx").read_text(encoding="utf-8")
    assert "Sticky Bar Fulfillment Toggle" in pdp_src or "+$50 Delivery" in pdp_src
    assert "ahac:expand-preorder" in pdp_src
    assert 'id="pdp-top-callback"' in pdp_src

    for hub_rel, expected_id in (
        ("app/window-ac-installation/page.tsx", 'id="install-contact-fields" data-lead-capture="true"'),
        ("app/ac-cleaning-oahu/page.tsx", 'id="cleaning-form" data-lead-capture="true"'),
        ("app/ac-repair-oahu/page.tsx", 'id="repair-contact-fields" data-lead-capture="true"'),
        ("app/contact/page.tsx", 'id="contact-dispatch-form" data-lead-capture="true"'),
        ("app/service-areas/page.tsx", 'id="service-areas-hero-callback"'),
        ("app/shop/oahu-window-ac-warehouse/page.tsx", 'id="warehouse-hero-callback"'),
        ("app/clean-vs-replace-window-ac/page.tsx", 'id="clean-replace-hero-callback"'),
    ):
        hub_src = (WEB_ROOT / hub_rel).read_text(encoding="utf-8")
        assert expected_id in hub_src, f"{hub_rel} missing {expected_id}"

    diag_src = (WEB_ROOT / "app" / "window-ac-diagnostic-assessment-oahu" / "page.tsx").read_text(encoding="utf-8")
    assert diag_src.index('id="symptom-selector"') < diag_src.index('id="diagnostic-bench-table"')
    assert diag_src.index("<WindowAcQuickShop") < diag_src.index('id="diagnostic-faqs"')

    narrow_src = (WEB_ROOT / "app" / "narrow-window-ac-solutions-hawaii" / "page.tsx").read_text(encoding="utf-8")
    assert "modelIds={[1, 11, 3, 8]}" in narrow_src

    lg_guide_src = (WEB_ROOT / "app" / "shop" / "lg-dual-inverter-guide" / "page.tsx").read_text(encoding="utf-8")
    assert "modelIds={[1, 3, 5, 6]}" in lg_guide_src

    # Verify 205-unit parity between products_seed.json and catalog-seed.ts
    api_seed = json.loads((API_ROOT / "content" / "products_seed.json").read_text(encoding="utf-8"))
    by_id = {int(item["id"]): int(item["stock"]) for item in api_seed}
    assert by_id[3] == 12
    assert by_id[5] == 40
    assert sum(by_id.values()) == 205
    assert all(item.get("promo_price") is None for item in api_seed)

    ts_seed_src = (WEB_ROOT / "lib" / "catalog-seed.ts").read_text(encoding="utf-8")
    ts_stocks = [int(m) for m in re.findall(r"stock:\s*(\d+)", ts_seed_src)]
    assert len(ts_stocks) == 16
    assert sum(ts_stocks) == 205
