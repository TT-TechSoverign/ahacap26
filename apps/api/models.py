from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Enum, Boolean
from sqlalchemy.orm import relationship
import enum
from database import Base
from datetime import datetime, timezone


def utcnow_naive() -> datetime:
    """Returns timezone-naive UTC datetime compatible with PostgreSQL TIMESTAMP WITHOUT TIME ZONE."""
    return datetime.now(timezone.utc).replace(tzinfo=None)

class OrderStatus(str, enum.Enum):
    CART = "CART"
    LOCK_STOCK = "LOCK_STOCK" # Internal reservation
    AWAIT_PAYMENT = "AWAIT_PAYMENT"
    PAID = "PAID"
    SHIPPED = "SHIPPED"
    DELIVERED = "DELIVERED"
    CANCELLED = "CANCELLED"

class LeadStatus(str, enum.Enum):
    NEW = "NEW"
    CONTACTED = "CONTACTED"
    SCHEDULED = "SCHEDULED"
    COMPLETED = "COMPLETED"
    ARCHIVED = "ARCHIVED"

class Product(Base):
    __tablename__ = "products"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True)
    price = Column(Integer)
    category = Column(String, index=True)
    subcategory = Column(String, index=True, nullable=True) # [NEW] For clearer filtering (e.g. 'dual_inverter', 'universal_fit')
    stock = Column(Integer)
    image_url = Column(String, nullable=True) # [NEW] Support for custom images
    btu = Column(Integer, nullable=True)
    voltage = Column(String, nullable=True)
    coverage = Column(String, nullable=True)
    coverage_aham = Column(String, nullable=True) # Official factory AHAM rating (e.g. 'Up to 550 sq. ft.')
    coverage_oahu = Column(String, nullable=True) # Island Microclimate Calibration (e.g. '250–380 sq. ft.')
    sizing_notes = Column(String, nullable=True)  # CEO climate calibration explanation
    performance_specs = Column(String, nullable=True)
    key_spec = Column(String, nullable=True)
    noise_level = Column(String, nullable=True)
    dehumidification = Column(String, nullable=True)
    dimensions = Column(String, nullable=True)
    weight = Column(String, nullable=True)
    shipping_weight = Column(String, nullable=True)
    min_window_width = Column(String, nullable=True)
    max_window_width = Column(String, nullable=True)
    min_window_height = Column(String, nullable=True)
    chassis_type = Column(String, nullable=True)
    ceer_rating = Column(String, nullable=True)
    dry_air_flow_cfm = Column(String, nullable=True)
    warranty = Column(String, nullable=True)
    promo_price = Column(Integer, nullable=True)
    discount_percent = Column(Integer, nullable=True)

class Lead(Base):
    __tablename__ = "leads"

    id = Column(Integer, primary_key=True, index=True)
    first_name = Column(String)
    last_name = Column(String)
    email = Column(String, index=True)
    phone = Column(String)
    address = Column(String)
    city = Column(String)
    zip = Column(String)
    service_type = Column(String)
    urgency = Column(String)
    notes = Column(String, nullable=True)
    status = Column(String, default=LeadStatus.NEW)
    created_at = Column(DateTime, default=utcnow_naive)

class Order(Base):
    __tablename__ = "orders"

    id = Column(String, primary_key=True, index=True) # UUID or Order #
    status = Column(String, default=OrderStatus.AWAIT_PAYMENT)
    total_cents = Column(Integer)
    stripe_pid = Column(String, unique=True, index=True, nullable=True)
    customer_email = Column(String, nullable=True) # [NEW]
    customer_name = Column(String, nullable=True) # [NEW] Comprehensive Detail
    customer_phone = Column(String, nullable=True) # [NEW] Comprehensive Detail
    customer_address = Column(String, nullable=True) # [NEW] Comprehensive Detail (JSON or String formatting of the Stripe Address object)
    items_json = Column(String, nullable=True) # Snapshots of products
    fulfillment_mode = Column(String, nullable=True) # pickup or delivery
    inventory_deducted = Column(Boolean, default=False) # Webhook idempotency guard
    idempotency_key = Column(String, unique=True, index=True, nullable=True)
    utm_source = Column(String, nullable=True)
    utm_medium = Column(String, nullable=True)
    utm_campaign = Column(String, nullable=True)
    created_at = Column(DateTime, default=utcnow_naive)


class StockReservation(Base):
    """Atomic 30-minute checkout soft-hold preventing simultaneous last-unit oversells & refunds."""
    __tablename__ = "stock_reservations"

    id = Column(String, primary_key=True, index=True)
    reservation_group_id = Column(String, index=True, nullable=False)
    product_id = Column(Integer, index=True, nullable=False)
    quantity = Column(Integer, nullable=False, default=1)
    stripe_session_id = Column(String, index=True, nullable=True)
    customer_email = Column(String, nullable=True)
    status = Column(String, index=True, default="ACTIVE")  # ACTIVE | CONSUMED | RELEASED | EXPIRED
    expires_at = Column(DateTime, index=True, nullable=False)
    created_at = Column(DateTime, default=utcnow_naive)


class PreorderEntry(Base):
    """Two-Tier FIFO Incoming-Stock Priority Queue & Confirm-First Configurable Deposit ledger."""
    __tablename__ = "preorder_queue"

    id = Column(Integer, primary_key=True, index=True)
    public_code = Column(String, unique=True, index=True, nullable=False)
    product_id = Column(Integer, index=True, nullable=False)
    product_name = Column(String, nullable=False)
    quantity = Column(Integer, nullable=False, default=1)
    customer_name = Column(String, nullable=False)
    customer_email = Column(String, index=True, nullable=False)
    customer_phone = Column(String, nullable=False)
    city = Column(String, nullable=True)
    fulfillment_mode = Column(String, default="pickup")  # pickup | delivery
    preferred_tier = Column(String, default="deposit_priority")  # deposit_priority | free_waitlist
    queue_tier = Column(Integer, index=True, default=2)  # 1 = Confirmed Deposit Paid, 2 = Request / Free Waitlist
    status = Column(String, index=True, default="REQUESTED")  # REQUESTED | AWAITING_DEPOSIT | DEPOSIT_PAID | READY_FOR_PICKUP | COMPLETED | CANCELLED
    unit_price_cents = Column(Integer, default=0)
    subtotal_cents = Column(Integer, default=0)
    tax_cents = Column(Integer, default=0)
    delivery_cents = Column(Integer, default=0)
    total_cents = Column(Integer, default=0)
    deposit_option = Column(String, nullable=True)  # 50 | 100 | 25pct | full | custom
    deposit_cents = Column(Integer, default=0)
    deposit_paid_cents = Column(Integer, default=0)
    balance_due_cents = Column(Integer, default=0)
    stock_allocated = Column(Boolean, default=False)
    eta_note = Column(String, nullable=True)
    notes = Column(String, nullable=True)
    stripe_deposit_session_id = Column(String, nullable=True)
    stripe_deposit_url = Column(String, nullable=True)
    stripe_deposit_pi = Column(String, nullable=True)
    stripe_balance_session_id = Column(String, nullable=True)
    stripe_balance_url = Column(String, nullable=True)
    stripe_balance_pi = Column(String, nullable=True)
    approved_at = Column(DateTime, nullable=True)
    deposit_paid_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=utcnow_naive)
    updated_at = Column(DateTime, default=utcnow_naive, onupdate=utcnow_naive)

class ContentPage(Base):
    __tablename__ = "content_pages"

    path = Column(String, primary_key=True, index=True)
    data = Column(String, nullable=True) # JSON String (Published)
    draft_data = Column(String, nullable=True) # JSON String (Draft)
    updated_at = Column(DateTime, default=utcnow_naive, onupdate=utcnow_naive)

class ContentSnippet(Base):
    __tablename__ = "content_snippets"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, index=True)
    data = Column(String, nullable=False) # JSON string of component data
    created_at = Column(DateTime, default=utcnow_naive)

class Customer(Base):
    __tablename__ = "customers"
    id = Column(String, primary_key=True, index=True) # UUID
    name = Column(String)
    phone = Column(String, nullable=True)
    email = Column(String, nullable=True, index=True)
    address = Column(String, nullable=True)
    created_at = Column(DateTime, default=utcnow_naive)

class Equipment(Base):
    __tablename__ = "equipment"
    id = Column(String, primary_key=True, index=True) # UUID
    customer_id = Column(String, ForeignKey("customers.id"))
    order_id = Column(String, ForeignKey("orders.id"), nullable=True)
    model_number = Column(String, nullable=True)
    serial_number = Column(String, nullable=True)
    install_date = Column(DateTime, nullable=True)
    warranty_expiration = Column(DateTime, nullable=True)
    name = Column(String, nullable=True)
    type = Column(String, nullable=True)
    location = Column(String, nullable=True)
    service_date = Column(DateTime, nullable=True)
    photo_url = Column(String, nullable=True)
    created_at = Column(DateTime, default=utcnow_naive)

class VendorInvoice(Base):
    __tablename__ = "vendor_invoices"
    id = Column(String, primary_key=True, index=True) # UUID
    vendor_name = Column(String, index=True)
    amount_cents = Column(Integer)
    file_url = Column(String, nullable=True)
    status = Column(String, default="PENDING")
    created_at = Column(DateTime, default=utcnow_naive)

class AdminUser(Base):
    __tablename__ = "admin_users"
    id = Column(String, primary_key=True, index=True)
    email = Column(String, unique=True, index=True)
    password_hash = Column(String, nullable=True)
    hashed_password = Column(String, nullable=True)
    role = Column(String, default="superadmin")
    name = Column(String, default="")
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=utcnow_naive)

class DevOsAuditLog(Base):
    __tablename__ = "dev_os_audit_log"
    id = Column(Integer, primary_key=True, index=True)
    action = Column(String, index=True)
    actor = Column(String, default="dev_os_master")
    details_json = Column(String, nullable=True)
    ip_address = Column(String, nullable=True)
    created_at = Column(DateTime, default=utcnow_naive, index=True)


