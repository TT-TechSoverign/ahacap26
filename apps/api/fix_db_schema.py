import asyncio
from dotenv import load_dotenv
load_dotenv()
from database import engine, Base
import models
from sqlalchemy import text
import logging

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("db_fix")

async def fix_schema():
    max_retries = 5
    retry_delay = 5
    
    for attempt in range(max_retries):
        try:
            async with engine.connect() as conn:
                await conn.execute(text("COMMIT")) # Ensure we are not in a failed transaction state
                break
        except Exception as e:
            if attempt < max_retries - 1:
                logger.warning(f"Database connection failed ({e}). Retrying in {retry_delay}s...")
                await asyncio.sleep(retry_delay)
            else:
                logger.error("Max retries reached. Database unavailable.")
                raise e

    async with engine.begin() as conn:
        logger.info("Ensuring all ORM tables exist (leads, orders, products, etc.)...")
        await conn.run_sync(Base.metadata.create_all)
        logger.info("ORM tables verified.")

    async with engine.connect() as conn:
        await conn.execute(text("COMMIT")) 

        logger.info("Starting Column & Index Schema Validation...")
        
        # Detect Dialect
        dialect = conn.dialect.name
        logger.info(f"Detected Database Dialect: {dialect}")

        # Helper to check column existence
        async def check_column(table, column):
            if dialect == 'sqlite':
                # SQLite Introspection
                result = await conn.execute(text(f"PRAGMA table_info({table})"))
                columns = [row.name for row in result.fetchall()]
                return column in columns
            else:
                # Postgres (and others) Introspection
                result = await conn.execute(text(
                    f"SELECT column_name FROM information_schema.columns WHERE table_name='{table}' AND column_name='{column}'"
                ))
                return result.scalar() is not None

        # Helper to add column
        async def add_column(table, column, type_def):
            if not await check_column(table, column):
                logger.info(f"Adding missing column: {table}.{column}")
                try:
                    await conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {column} {type_def}"))
                    await conn.execute(text("COMMIT"))
                except Exception as e:
                    logger.error(f"Failed to add {column}: {e}")
                    await conn.execute(text("ROLLBACK"))
            else:
                logger.info(f"Column exists: {table}.{column}")

        # 1. Orders Table
        await add_column("orders", "items_json", "TEXT")
        await add_column("admin_users", "password_hash", "VARCHAR")
        await add_column("admin_users", "hashed_password", "VARCHAR")
        await add_column("admin_users", "role", "VARCHAR DEFAULT 'superadmin'")
        await add_column("admin_users", "name", "VARCHAR DEFAULT ''")
        await add_column("orders", "customer_email", "VARCHAR")
        await add_column("orders", "customer_name", "VARCHAR")
        await add_column("orders", "customer_phone", "VARCHAR")
        await add_column("orders", "customer_address", "VARCHAR")
        await add_column("orders", "fulfillment_mode", "VARCHAR(50)")
        await add_column("orders", "inventory_deducted", "BOOLEAN")
        await add_column("orders", "idempotency_key", "VARCHAR")
        await add_column("orders", "utm_source", "VARCHAR")
        await add_column("orders", "utm_medium", "VARCHAR")
        await add_column("orders", "utm_campaign", "VARCHAR")

        # 2. Products Table
        product_cols = [
            ("subcategory", "VARCHAR"),
            ("image_url", "VARCHAR"),
            ("btu", "INTEGER"),
            ("voltage", "VARCHAR"),
            ("coverage", "VARCHAR"),
            ("coverage_aham", "VARCHAR(100)"),
            ("coverage_oahu", "VARCHAR(100)"),
            ("sizing_notes", "TEXT"),
            ("performance_specs", "VARCHAR"),
            ("key_spec", "VARCHAR"),
            ("noise_level", "VARCHAR"),
            ("dehumidification", "VARCHAR"),
            ("dimensions", "VARCHAR"),
            ("weight", "VARCHAR"),
            ("shipping_weight", "VARCHAR(50)"),
            ("min_window_width", "VARCHAR(50)"),
            ("max_window_width", "VARCHAR(50)"),
            ("min_window_height", "VARCHAR(50)"),
            ("chassis_type", "VARCHAR(50)"),
            ("ceer_rating", "VARCHAR(50)"),
            ("dry_air_flow_cfm", "VARCHAR(50)"),
            ("warranty", "VARCHAR"),
            ("promo_price", "INTEGER"),
            ("discount_percent", "INTEGER")
        ]

        for col, dtype in product_cols:
            await add_column("products", col, dtype)

        # 2.5 Admin Users Table alignment
        await add_column("admin_users", "password_hash", "VARCHAR")
        await add_column("admin_users", "hashed_password", "VARCHAR")
        await add_column("admin_users", "role", "VARCHAR")
        await add_column("admin_users", "name", "VARCHAR")
        await add_column("admin_users", "is_active", "BOOLEAN")

        # 2.6 CRM Equipment Warranty Bridge alignment (order_id for paid storefront orders)
        if dialect == 'sqlite':
            eq_exists = (await conn.execute(text("SELECT name FROM sqlite_master WHERE type='table' AND name='equipment'"))).scalar() is not None
        else:
            eq_exists = (await conn.execute(text("SELECT table_name FROM information_schema.tables WHERE table_name='equipment'"))).scalar() is not None
        if eq_exists:
            await add_column("equipment", "order_id", "VARCHAR(64)")

        # 3. Dev OS Audit Log Table
        try:
            if dialect != 'sqlite':
                await conn.execute(text("""
                    CREATE TABLE IF NOT EXISTS dev_os_audit_log (
                        id SERIAL PRIMARY KEY,
                        action VARCHAR(255) NOT NULL,
                        actor VARCHAR(255) DEFAULT 'dev_os_master',
                        details_json TEXT,
                        ip_address VARCHAR(100),
                        created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT (NOW() AT TIME ZONE 'UTC')
                    )
                """))
                await conn.execute(text("CREATE INDEX IF NOT EXISTS ix_dev_os_audit_log_action ON dev_os_audit_log(action)"))
                await conn.execute(text("CREATE INDEX IF NOT EXISTS ix_dev_os_audit_log_created_at ON dev_os_audit_log(created_at)"))
                await conn.execute(text("COMMIT"))
                logger.info("Table verified: dev_os_audit_log")

                # 4. Deduplicate any multi-worker race twins on orders.stripe_pid (preserving inventory_deducted=TRUE / earliest row)
                await conn.execute(text("""
                    DELETE FROM orders a
                    USING orders b
                    WHERE a.stripe_pid IS NOT NULL
                      AND a.stripe_pid = b.stripe_pid
                      AND a.id <> b.id
                      AND (
                          (COALESCE(b.inventory_deducted, FALSE) = TRUE AND COALESCE(a.inventory_deducted, FALSE) = FALSE)
                          OR (COALESCE(b.inventory_deducted, FALSE) = COALESCE(a.inventory_deducted, FALSE) AND a.created_at > b.created_at)
                      )
                """))
                await conn.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS ix_orders_stripe_pid_unique ON orders (stripe_pid) WHERE stripe_pid IS NOT NULL"))
                await conn.execute(text("CREATE INDEX IF NOT EXISTS ix_orders_created_at ON orders (created_at DESC)"))
                await conn.execute(text("CREATE INDEX IF NOT EXISTS ix_leads_created_at ON leads (created_at DESC)"))
                await conn.execute(text("CREATE INDEX IF NOT EXISTS ix_leads_status ON leads (status)"))
                await conn.execute(text("CREATE INDEX IF NOT EXISTS ix_stock_reservations_lookup ON stock_reservations (product_id, status, expires_at)"))
                await conn.execute(text("CREATE INDEX IF NOT EXISTS ix_preorder_queue_fifo ON preorder_queue (product_id, status, queue_tier, created_at)"))
                await conn.execute(text("""
                    DO $$
                    BEGIN
                        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'vendor_invoices' AND column_name = 'customer_id') THEN
                            CREATE INDEX IF NOT EXISTS ix_vendor_invoices_customer_id ON vendor_invoices (customer_id);
                        END IF;
                        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'vendor_invoices' AND column_name = 'status') THEN
                            CREATE INDEX IF NOT EXISTS ix_vendor_invoices_status ON vendor_invoices (status);
                        END IF;
                        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'customers' AND column_name = 'email') THEN
                            CREATE INDEX IF NOT EXISTS ix_customers_email_lower ON customers (LOWER(email));
                        END IF;
                        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'equipment' AND column_name = 'customer_id') THEN
                            CREATE INDEX IF NOT EXISTS ix_equipment_customer_id ON equipment (customer_id);
                        END IF;
                        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'equipment' AND column_name = 'warranty_expiration') THEN
                            CREATE INDEX IF NOT EXISTS ix_equipment_warranty_expiration ON equipment (warranty_expiration);
                        END IF;
                        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'equipment' AND column_name = 'order_id') THEN
                            CREATE INDEX IF NOT EXISTS ix_equipment_order_id ON equipment (order_id);
                        END IF;
                    END $$;
                """))
                await conn.execute(text("COMMIT"))
                logger.info("Orders UNIQUE stripe_pid index & Storefront/CRM B-tree indexes verified.")
        except Exception as e:
            logger.warning(f"Audit log table check notice: {e}")
            await conn.execute(text("ROLLBACK"))

        logger.info("Schema Validation Complete.")

if __name__ == "__main__":
    asyncio.run(fix_schema())
