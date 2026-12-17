import json
from pathlib import Path

from routers.dev_os import MASTER_BRAIN_STATE
from routers.dev_os_sops import AGENT_SOPS
from routers.leads import _is_automated_spam_lead
from services import email as email_service
from services.analytics_swarm import analytics_swarm_service
from services.reporting_engine import reporting_engine


REPO_ROOT = Path(__file__).resolve().parents[3]
WEB_ROOT = REPO_ROOT / "apps" / "web"
API_ROOT = REPO_ROOT / "apps" / "api"


def test_pass40_legacy_shadow_files_and_dead_bloat_purged():
    """Pass 40: Shadow content.json.LIVE, dead Navbar/SystemUpgrade/Sentry/domain stubs, and 13 dead scripts are purged."""
    purged_paths = [
        "apps/web/lib/content/content.json.LIVE",
        "apps/web/lib/content/services_matrix.json",
        "apps/web/components/Navbar.tsx",
        "apps/web/components/SystemUpgrade.tsx",
        "apps/web/apple-developer-merchantid-domain-association",
        "apps/web/sentry.client.config.ts",
        "apps/web/sentry.server.config.ts",
        "apps/web/sentry.edge.config.ts",
        "apps/api/domain/cart.py",
        "apps/api/domain/orders.py",
        "apps/api/domain/discounts.py",
        "apps/api/inventory.csv",
        "scripts/apply_caliper_overlay.py",
        "scripts/generate_window_3d_render.py",
        "apps/web/public/hero.mp4",
        "apps/web/public/hero-ac.jpg",
    ]
    for rel in purged_paths:
        assert not (REPO_ROOT / rel).exists(), f"Dead legacy file still exists: {rel}"

    # Canonical Apple Pay domain association in .well-known MUST remain intact
    assert (WEB_ROOT / "public" / ".well-known" / "apple-developer-merchantid-domain-association").exists()
    assert "content.json.LIVE" not in (WEB_ROOT / "app" / "sitemap.ts").read_text(encoding="utf-8")
    assert "content.json.LIVE" not in (WEB_ROOT / "app" / "service-areas" / "[city]" / "page.tsx").read_text(encoding="utf-8")


def test_pass40_ai_and_merchant_feeds_use_real_16_spec_pdfs_and_sellable_stock():
    """Pass 40: llms-full.txt & openai-feed emit 16 verified /assets/specsheets/... PDFs (zero /assets/specs/spec_product_* 404s)."""
    ident_src = (WEB_ROOT / "lib" / "product-identifiers.ts").read_text(encoding="utf-8")
    assert "export const PRODUCT_SPEC_PDF_PATHS" in ident_src
    assert "10.9 CEER ($395 Waipahu Price)" in ident_src
    assert "(+$35 over 6k)" not in ident_src

    for feed_rel in [
        "app/llms-full.txt/route.ts",
        "app/api/openai-feed/route.ts",
    ]:
        src = (WEB_ROOT / feed_rel).read_text(encoding="utf-8")
        assert "/assets/specs/spec_product_" not in src
        assert "getProductSpecPdfPath" in src
        assert "getSellableStock" in src

    gfeed_src = (WEB_ROOT / "app" / "api" / "google-feed" / "route.ts").read_text(encoding="utf-8")
    assert "getSellableStock" in gfeed_src
    assert "isCampaignActive()" in gfeed_src
    assert "product.id === 15" in gfeed_src

    mw_src = (WEB_ROOT / "middleware.ts").read_text(encoding="utf-8")
    assert "LEGACY_SPEC_PDF_MAP" in mw_src
    assert "'/assets/specs/:path*'" in mw_src
    assert "'/leadership': '/reviews'" in mw_src
    assert "'/shop/null': '/shop'" in mw_src


def test_pass40_content_deep_merge_and_clean_shop_hero_parity():
    """Pass 40: ContentContext uses recursive deepMergeContent and content.json == content_seed.json without legacy blocks."""
    ctx_src = (WEB_ROOT / "lib" / "context" / "ContentContext.tsx").read_text(encoding="utf-8")
    assert "export function deepMergeContent" in ctx_src
    assert "deepMergeContent(initialContent, incomingData)" in ctx_src

    web_content = json.loads((WEB_ROOT / "lib" / "content" / "content.json").read_text(encoding="utf-8"))
    api_seed = json.loads((API_ROOT / "content_seed.json").read_text(encoding="utf-8"))
    assert web_content == api_seed
    assert web_content["shop"]["hero"]["title_word1"] == "IN-STOCK"
    assert web_content["shop"]["hero"]["title_word2"] == "OAHU"
    assert web_content["shop"]["hero"]["title_word3"] == "WINDOW AC"
    assert web_content["shop"]["hero"]["title_word4"] == "INVENTORY"

    for removed_key in ("services_general", "maintenance", "system_upgrade", "navigation", "landing", "common"):
        assert removed_key not in web_content
    assert list(web_content["landing_legacy"].keys()) == ["service_areas"]


def test_pass40_lead_filter_allows_military_transplant_and_off_island_oahu_landlords():
    """Pass 40: Relocated military / mainland-mobile Oahu homeowners and landlords with HOA/property links are never dropped."""
    # Military / transplant homeowner in Kailua with mainland phone + local condo HOA rules PDF link
    assert (
        _is_automated_spam_lead(
            city="Kailua",
            address="Kailua, HI 96734",
            notes="We have a 619 cell after PCSing to Kailua; here is our condo AC form https://windwardcondoaoao.org/ac-form.pdf",
            first_name="Ryan",
            last_name="Brooks",
            phone="(619) 512-7744",
        )
        is False
    )

    # Off-island landlord managing a Waikiki condo with custom property manager portal URL
    assert (
        _is_automated_spam_lead(
            city="",
            address="Oahu, HI",
            notes="I am the owner's virtual assistant coordinating a GE 26-inch wall AC replacement in Waikiki: https://oahucondoportal.com/spec",
            first_name="Elena",
            last_name="Vance",
            phone="(415) 799-2210",
        )
        is False
    )

    # Corporate facility QA/operations contact email is NOT falsely diverted as a developer test
    orig_staging = email_service.IS_STAGING
    try:
        email_service.IS_STAGING = False
        assert (
            email_service.is_explicit_test_submission(
                email="qa@pacificresortgroup.com",
                name="David Kim",
                notes="Need 4 LG 12,000 BTU units for Waipahu pickup",
                phone="(808) 429-1188",
            )
            is False
        )
    finally:
        email_service.IS_STAGING = orig_staging


def test_pass40_receipt_rebate_mpn_lock_and_calm_warranty_reassurance():
    """Pass 40: Order confirmation receipts lock $45 rebate strictly to 8 MPNs and present calm warranty reassurance."""
    assert len(email_service.REBATE_ELIGIBLE_MODEL_TOKENS) == 8
    assert "DUAL INVERTER" not in email_service.REBATE_ELIGIBLE_MODEL_TOKENS
    assert email_service.order_qualifies_for_rebate([{"description": "LG Dual Inverter 14,000 BTU (LW1522FVSM)"}]) is True
    assert email_service.order_qualifies_for_rebate([{"description": "GE 12,000 BTU Built-In (AJCQ12AXXWA)"}]) is True
    assert email_service.order_qualifies_for_rebate([{"description": "LG 8,000 BTU Standard (LW8024RD)"}]) is False

    email_src = (API_ROOT / "services" / "email.py").read_text(encoding="utf-8")
    assert "Factory-Sealed Warranty &amp; Local Waipahu Support" in email_src
    assert "No Refunds • No Exchanges" not in email_src
    # Customer appointment confirmation template & routing remain untouched
    assert "async def send_customer_appointment_confirmation(" in email_src


def test_pass40_frontend_focus_selectors_caliper_cta_and_calculator_isolation():
    """Pass 40: All prefill jump focus calls target input[name="name"], SpatialCaliperHUD avoids landline sms:, and ACCalculator isolates session key."""
    focus_files = [
        "components/LocalServiceFunnel.tsx",
        "components/ACSelectorWizard.tsx",
        "app/shop/[slug]/page.tsx",
        "app/shop/oahu-window-ac-warehouse/inventory-grid.tsx",
        "app/shop/ge-built-in-wall-ac-oahu/page.tsx",
        "app/shop/lg-dual-inverter-guide/page.tsx",
    ]
    for rel in focus_files:
        src = (WEB_ROOT / rel).read_text(encoding="utf-8")
        assert 'querySelector<HTMLInputElement>(\'input[name="full_name"]\')' not in src, f"Stale full_name-only selector in {rel}"
        assert 'input[name="name"], input[name="full_name"]' in src

    caliper_src = (WEB_ROOT / "components" / "SpatialCaliperHUD.tsx").read_text(encoding="utf-8")
    assert "sms:8084881111" not in caliper_src
    assert "ahac:prefill-estimate" in caliper_src

    calc_src = (WEB_ROOT / "components" / "ACCalculator.tsx").read_text(encoding="utf-8")
    assert "ahac_pdp_calc_session" in calc_src
    assert "if (homeType === 'single_wall') workingBtu *= 1.15" not in calc_src


def test_pass40_swarm_62_synapses_in_stock_recommendations_and_pdf_reports():
    """Pass 40: Master Brain, Analytics Swarm, Reporting Engine, and 50 SOPs reflect 62 synapses, 120 routes, in-stock SKUs, and PDF support."""
    assert MASTER_BRAIN_STATE["knowledge_base"]["swarm_org_tree"]["total_synapses"] == 62
    assert MASTER_BRAIN_STATE["knowledge_base"]["analytics_swarm_radar"]["canonical_routes_indexed"] == 120

    dev_os_src = (API_ROOT / "routers" / "dev_os.py").read_text(encoding="utf-8")
    assert "import hashlib" in dev_os_src
    assert '"verified_leads": leads_count' in dev_os_src
    assert '"verified_orders": paid_count' in dev_os_src
    assert 'elif ext == "pdf":' in dev_os_src

    recs_blob = json.dumps(analytics_swarm_service.generate_continuous_cro_stream()["recommendations"])
    assert "LW8022IVSM" not in recs_blob
    assert "$595 vs $560" not in recs_blob
    assert "LW1522FVSM" in recs_blob

    sops_blob = json.dumps(AGENT_SOPS)
    for stale_tok in ("ShopClient", "WarehouseInventoryGrid", "apply_caliper_overlay", "generate_window_3d_render", "barge"):
        assert stale_tok.lower() not in sops_blob.lower()


def test_pass40_product_faq_distinguishes_ge_wall_sleeves_rebates_and_2yr_warranty():
    """Pass 40: lib/product-faq.ts differentiates 8-SKU $45 rebate eligibility, 26-inch GE wall sleeves, and 2-Yr GE vs 1-Yr LG warranty."""
    faq_src = (WEB_ROOT / "lib" / "product-faq.ts").read_text(encoding="utf-8")
    assert "QUALIFYING_REBATE_IDS = new Set<number>([1, 2, 3, 4, 5, 6, 7, 15])" in faq_src
    assert "2-Year Full Parts & Labor plus 5-Year Sealed Refrigerant System" in faq_src
    assert "26-inch Honolulu condo and apartment through-the-wall sleeves" in faq_src
    assert "not eligible for the $45 inverter rebate" in faq_src


def test_pass40_personal_crm_startup_seed_excludes_ceo_account():
    """Pass 40: Personal-only ahac-crm startup seed only provisions Tai's developer account, never seeding CEO Brian."""
    crm_main_src = (REPO_ROOT / "ahac-crm" / "backend" / "main.py").read_text(encoding="utf-8")
    startup_slice = crm_main_src.split("async def init_db", 1)[0] if "async def init_db" in crm_main_src else crm_main_src[:12000]
    assert "brian@affordablehome-ac.com" not in startup_slice
    assert "admin@affordablehome-ac.com" not in startup_slice
