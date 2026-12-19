import asyncio
from datetime import timedelta
from pathlib import Path

from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
from sqlalchemy.orm import sessionmaker

import models
import schemas
from domain.catalog import (
    bind_reservation_session_service,
    release_reservation_service,
    reserve_inventory_service,
    validate_inventory_service,
)
from routers.preorders import (
    _compute_deposit_cents,
    _compute_preorder_totals,
    _ordered_active_for_product,
    is_preorder_ceo_live,
)

REPO_ROOT = Path(__file__).resolve().parents[3]


def test_atomic_checkout_reservation_blocks_last_unit_oversell_and_releases():
    async def _run():
        eng = create_async_engine("sqlite+aiosqlite:///:memory:")
        async with eng.begin() as conn:
            await conn.run_sync(models.Base.metadata.create_all)

        SessionLocal = sessionmaker(bind=eng, class_=AsyncSession, expire_on_commit=False)
        async with SessionLocal() as db:
            prod = models.Product(
                id=4,
                name="LG Dual Inverter 12,000 BTU (LW1222IVSM)",
                price=695,
                stock=1,
                category="window_ac",
                subcategory="dual_inverter",
            )
            db.add(prod)
            await db.commit()

            # Shopper 1 acquires 30-min soft hold on the last physical unit
            hold1 = await reserve_inventory_service(
                db,
                [{"product_id": 4, "requested_quantity": 1}],
                customer_email="shopper1@example.com",
                hold_minutes=30,
            )
            assert hold1["valid"] is True
            assert hold1["reservation_id"].startswith("RSV-")

            # Physical warehouse stock remains 1 (no phantom inventory jump for CEO /admin)
            await db.refresh(prod)
            assert prod.stock == 1

            # Bind Stripe session ID
            bound = await bind_reservation_session_service(db, hold1["reservation_id"], "cs_test_hold_1")
            assert bound is True

            # Shopper 2 attempting to checkout the same last unit is cleanly blocked BEFORE paying Stripe
            hold2 = await reserve_inventory_service(
                db,
                [{"product_id": 4, "requested_quantity": 1}],
                customer_email="shopper2@example.com",
                hold_minutes=30,
            )
            assert hold2["valid"] is False
            assert len(hold2["results"]) == 1
            assert hold2["results"][0]["available_stock"] == 0
            assert hold2["results"][0]["reserved_stock"] == 1

            # Read-only validate endpoint also reflects 0 sellable units while hold1 is active
            val_res = await validate_inventory_service(db, [{"product_id": 4, "requested_quantity": 1}])
            assert val_res["valid"] is False
            assert val_res["results"][0]["available_stock"] == 0

            # Shopper 1 clicks Back/Cancel -> hold releases immediately -> Shopper 2 can now reserve cleanly
            released = await release_reservation_service(db, reservation_id=hold1["reservation_id"])
            assert released == 1

            hold2_retry = await reserve_inventory_service(
                db,
                [{"product_id": 4, "requested_quantity": 1}],
                customer_email="shopper2@example.com",
                hold_minutes=30,
            )
            assert hold2_retry["valid"] is True

        await eng.dispose()

    asyncio.run(_run())


def test_two_tier_fifo_preorder_ordering_and_configurable_deposit_math():
    subtotal_c, tax_c, deliv_c, total_c = _compute_preorder_totals(695, 1, "delivery")
    assert subtotal_c == 69500
    assert tax_c == int(round((69500 + 5000) * 0.04712))
    assert deliv_c == 5000
    assert total_c == subtotal_c + tax_c + deliv_c

    assert _compute_deposit_cents(total_c, "50", 2) == 10000
    assert _compute_deposit_cents(total_c, "100", 1) == 10000
    assert _compute_deposit_cents(total_c, "25pct", 1) == int(round(total_c * 0.25))
    assert _compute_deposit_cents(total_c, "full", 1) == total_c
    assert _compute_deposit_cents(total_c, "custom", 1, 175.0) == 17500

    async def _run_fifo():
        eng = create_async_engine("sqlite+aiosqlite:///:memory:")
        async with eng.begin() as conn:
            await conn.run_sync(models.Base.metadata.create_all)

        SessionLocal = sessionmaker(bind=eng, class_=AsyncSession, expire_on_commit=False)
        now = models.utcnow_naive()
        async with SessionLocal() as db:
            # Free waitlist entry created earliest
            e_waitlist = models.PreorderEntry(
                public_code="PO-WAIT01",
                product_id=2,
                product_name="LG 8,000 BTU Dual Inverter",
                quantity=1,
                customer_name="Waitlist First",
                customer_email="wait1@example.com",
                customer_phone="808-555-0111",
                queue_tier=2,
                status="REQUESTED",
                total_cents=51832,
                balance_due_cents=51832,
                created_at=now - timedelta(hours=5),
            )
            # Paid deposit entry created later, paid second
            e_paid_second = models.PreorderEntry(
                public_code="PO-PAID02",
                product_id=2,
                product_name="LG 8,000 BTU Dual Inverter",
                quantity=1,
                customer_name="Paid Second",
                customer_email="paid2@example.com",
                customer_phone="808-555-0112",
                queue_tier=1,
                status="DEPOSIT_PAID",
                total_cents=51832,
                deposit_paid_cents=10000,
                balance_due_cents=41832,
                deposit_paid_at=now - timedelta(hours=1),
                created_at=now - timedelta(hours=2),
            )
            # Paid deposit entry paid earliest
            e_paid_first = models.PreorderEntry(
                public_code="PO-PAID01",
                product_id=2,
                product_name="LG 8,000 BTU Dual Inverter",
                quantity=1,
                customer_name="Paid First",
                customer_email="paid1@example.com",
                customer_phone="808-555-0113",
                queue_tier=1,
                status="DEPOSIT_PAID",
                total_cents=51832,
                deposit_paid_cents=10000,
                balance_due_cents=41832,
                deposit_paid_at=now - timedelta(hours=3),
                created_at=now - timedelta(hours=3),
            )
            db.add_all([e_waitlist, e_paid_second, e_paid_first])
            await db.commit()

            ordered = await _ordered_active_for_product(db, 2)
            assert [x.public_code for x in ordered] == ["PO-PAID01", "PO-PAID02", "PO-WAIT01"]

        await eng.dispose()

    asyncio.run(_run_fifo())


def test_staged_ceo_isolation_and_personal_crm_lockdown(monkeypatch):
    monkeypatch.delenv("PREORDER_CEO_ALERTS_LIVE", raising=False)
    assert is_preorder_ceo_live() is False

    crm_email_src = (REPO_ROOT / "ahac-crm" / "backend" / "email_service.py").read_text(encoding="utf-8")
    assert "CEO_CC_EMAIL" not in crm_email_src
    assert "brian@" not in crm_email_src.lower()

    crm_addr_src = (REPO_ROOT / "ahac-crm" / "frontend" / "src" / "components" / "AddressAutocomplete.jsx").read_text(
        encoding="utf-8"
    )
    assert "photon.komoot.io" not in crm_addr_src
