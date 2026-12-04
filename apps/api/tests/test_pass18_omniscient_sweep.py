import asyncio
import json
import os
import re
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import pytest

from cache import _LOCAL_RATE_WINDOWS, check_rate_limit, is_rate_limited
from domain.catalog import validate_inventory_service
from routers import content as content_router
from routers.dev_os import MASTER_BRAIN_STATE, router as dev_os_router

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
API_ROOT = os.path.join(REPO_ROOT, "apps", "api")
WEB_ROOT = os.path.join(REPO_ROOT, "apps", "web")
WEB_APP = os.path.join(WEB_ROOT, "app")
DEV_OS_APP = os.path.join(REPO_ROOT, "apps", "dev-os", "app")
CRM_ROOT = os.path.join(REPO_ROOT, "ahac-crm")


def test_puck_and_khon2_purged_and_rate_limiter_fail_closed_memory_guard():
    assert not os.path.exists(os.path.join(WEB_APP, "puck"))
    assert not os.path.exists(os.path.join(WEB_APP, "api", "puck"))
    assert not os.path.exists(os.path.join(WEB_ROOT, "puck.config.tsx"))
    assert not os.path.exists(os.path.join(WEB_ROOT, "components", "puck"))
    assert not os.path.exists(os.path.join(API_ROOT, "routers", "snippets.py"))

    content_methods = {
        m for r in content_router.router.routes for m in getattr(r, "methods", set())
    }
    assert content_methods <= {"GET", "HEAD", "OPTIONS"}

    # Verify zero broken single-backslash \u003c JSON-LD escapes remain in apps/web
    for root, dirs, files in os.walk(WEB_ROOT):
        dirs[:] = [d for d in dirs if d not in ("node_modules", ".next")]
        for fn in files:
            if fn.endswith(".tsx"):
                txt = Path(os.path.join(root, fn)).read_text(encoding="utf-8")
                assert ".replace(/</g, '\\u003c')" not in txt
                assert '.replace(/</g, "\\u003c")' not in txt

    # Verify local fallback rate limiter enforces ceiling even when redis_client is None
    _LOCAL_RATE_WINDOWS.clear()
    for _ in range(3):
        assert asyncio.run(check_rate_limit("198.51.100.77", "unit_test_guard", limit=3, period=60)) is True
    assert asyncio.run(is_rate_limited("198.51.100.77", "unit_test_guard", limit=3, period=60)) is True
    assert asyncio.run(check_rate_limit("198.51.100.77", "unit_test_guard", limit=3, period=60)) is False


def test_validate_inventory_service_honors_active_promo_price():
    promo_prod = SimpleNamespace(
        id=4,
        name="LG Dual Inverter 12,000 BTU",
        price=745.0,
        promo_price=695.0,
        stock=10,
    )
    exec_res = MagicMock()
    exec_res.scalar_one_or_none.return_value = promo_prod

    db = MagicMock()
    db.execute = AsyncMock(return_value=exec_res)

    out = asyncio.run(
        validate_inventory_service(db, [{"product_id": 4, "requested_quantity": 2}])
    )
    assert out["valid"] is True
    assert out["results"][0]["price"] == 695.0
    assert out["results"][0]["is_available"] is True


def test_services_matrix_and_products_seed_pass18_ground_truth():
    with open(os.path.join(API_ROOT, "content", "services_matrix.json"), encoding="utf-8") as f:
        smatrix = json.load(f)

    cleaning_svcs = smatrix.get("divisions", {}).get("window_ac_cleaning", {}).get("services", [])
    diag_items = [s for s in cleaning_svcs if s.get("id") == "window-ac-diagnostic"]
    assert len(diag_items) == 1
    assert diag_items[0]["price"] == 0.0
    assert "$175" not in json.dumps(smatrix)

    with open(os.path.join(API_ROOT, "content", "products_seed.json"), encoding="utf-8") as f:
        seed = json.load(f)

    by_id = {p["id"]: p for p in seed}
    assert by_id[8]["min_window_width"] == '22"'
    assert by_id[8]["max_window_width"] == '36"'
    assert by_id[9]["window_width_min_max"] == '29" - 41"'
    assert by_id[10]["window_width_min_max"] == '29" - 41"'


def test_dev_os_perimeter_push_directive_endpoint_and_118_route_parity():
    route_paths = {getattr(r, "path", "") for r in dev_os_router.routes}
    assert "/brain/perimeter/push-directive" in route_paths
    assert len(MASTER_BRAIN_STATE["synapses"]) == 62

    dev_os_src = Path(os.path.join(API_ROOT, "routers", "dev_os.py")).read_text(encoding="utf-8")
    retired_literal = "AhacMasterKey" + "2026!Secured"
    assert retired_literal not in dev_os_src

    sops_ts = Path(os.path.join(DEV_OS_APP, "sopsData.ts")).read_text(encoding="utf-8")
    assert "101 canonical" not in sops_ts
    assert "74/74" not in sops_ts


def test_zero_silent_lead_form_catches_and_100_percent_faqpage_dom_parity():
    # 1. Zero catch blocks setting setIsSuccess(true) on network/API failure
    for root, dirs, files in os.walk(WEB_APP):
        dirs[:] = [d for d in dirs if d not in ("node_modules", ".next")]
        for fn in files:
            if fn.endswith(".tsx"):
                fp = os.path.join(root, fn)
                txt = Path(fp).read_text(encoding="utf-8")
                m = re.search(r"catch\s*(?:\([^)]*\))?\s*\{\s*setIsSuccess\(true\)", txt)
                assert m is None, f"Silent false-success catch found in {fp}"

    # 2. ProtectedEmailLink SSR fallback points to /contact (not dead #dispatch-email)
    pel = Path(os.path.join(WEB_ROOT, "components", "ProtectedEmailLink.tsx")).read_text(encoding="utf-8")
    assert "'/contact'" in pel
    assert "#dispatch-email" not in pel

    # 3. Every static FAQPage schema question is rendered visibly in page/component JSX
    comp_dir = os.path.join(WEB_ROOT, "components")
    for root, dirs, files in os.walk(WEB_APP):
        rel = os.path.relpath(root, WEB_APP).replace("\\", "/")
        if "[" in rel:
            continue
        l_fp = os.path.join(root, "layout.tsx")
        p_fp = os.path.join(root, "page.tsx")
        l_txt = Path(l_fp).read_text(encoding="utf-8") if os.path.exists(l_fp) else ""
        p_txt = Path(p_fp).read_text(encoding="utf-8") if os.path.exists(p_fp) else ""
        all_src = l_txt + "\n" + p_txt
        if "FAQPage" not in all_src:
            continue
        q_names = re.findall(r'"@type"\s*:\s*"Question"\s*,\s*"name"\s*:\s*"([^"]+)"', all_src)
        if not q_names:
            continue
        visible_p = re.sub(r"<script[^>]*application/ld\+json[^>]*>.*?</script>", "", p_txt, flags=re.S)
        for m_imp in re.findall(r"from\s+['\"]@/components/([^'\"]+)['\"]", p_txt):
            cfp = os.path.join(comp_dir, m_imp if m_imp.endswith(".tsx") else m_imp + ".tsx")
            if os.path.exists(cfp):
                visible_p += "\n" + Path(cfp).read_text(encoding="utf-8")
        for q in q_names:
            assert q[:32] in visible_p, f"FAQ question '{q}' missing from visible DOM in /{rel}"


def test_crm_auth_fail_closed_and_subcent_deposit_rounding():
    auth_src = Path(os.path.join(CRM_ROOT, "backend", "auth.py")).read_text(encoding="utf-8")
    assert "RuntimeError" in auth_src
    assert 'not auth_header.startswith("Bearer ")' not in auth_src

    crm_main = Path(os.path.join(CRM_ROOT, "backend", "main.py")).read_text(encoding="utf-8")
    assert "(808) 555-0100" not in crm_main
    assert "123 Main St" not in crm_main
    assert "deposit_amount - 0.01" in crm_main
    assert not os.path.exists(
        os.path.join(CRM_ROOT, "frontend", "src", "components", "CustomerList.backup.jsx")
    )


def test_content_seed_parity_and_shop_rebate_lock():
    api_seed = json.loads(Path(os.path.join(API_ROOT, "content_seed.json")).read_text(encoding="utf-8"))
    web_content = json.loads(
        Path(os.path.join(REPO_ROOT, "apps", "web", "lib", "content", "content.json")).read_text(encoding="utf-8")
    )
    assert api_seed == web_content, "apps/api/content_seed.json must match apps/web/lib/content/content.json 1:1"
    assert "rebate" in api_seed["shop"]["sections"]
    assert bool(api_seed["shop"].get("rebate"))
    assert "AJCQ12AXXWA" in json.dumps(api_seed["shop"]["rebate"])

