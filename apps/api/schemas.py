from pydantic import BaseModel, ConfigDict, Field
from typing import Optional

class ProductBase(BaseModel):
    name: str
    price: int = Field(..., ge=0)
    category: str
    subcategory: Optional[str] = None # Added to match DB model
    stock: int = Field(..., ge=0)
    image_url: Optional[str] = None
    btu: Optional[int] = None
    voltage: Optional[str] = None
    coverage: Optional[str] = None
    coverage_aham: Optional[str] = None
    coverage_oahu: Optional[str] = None
    sizing_notes: Optional[str] = None
    performance_specs: Optional[str] = None
    key_spec: Optional[str] = None
    noise_level: Optional[str] = None
    dehumidification: Optional[str] = None
    dimensions: Optional[str] = None
    weight: Optional[str] = None
    shipping_weight: Optional[str] = None
    min_window_width: Optional[str] = None
    max_window_width: Optional[str] = None
    min_window_height: Optional[str] = None
    chassis_type: Optional[str] = None
    ceer_rating: Optional[str] = None
    dry_air_flow_cfm: Optional[str] = None
    warranty: Optional[str] = None
    promo_price: Optional[int] = None
    discount_percent: Optional[int] = None

class ProductCreate(ProductBase):
    pass

class ProductUpdate(BaseModel):
    name: Optional[str] = None
    price: Optional[int] = Field(default=None, ge=0)
    category: Optional[str] = None
    subcategory: Optional[str] = None
    stock: Optional[int] = Field(default=None, ge=0)
    stock_delta: Optional[int] = Field(default=None, ge=-1000, le=1000)
    image_url: Optional[str] = None
    btu: Optional[int] = None
    voltage: Optional[str] = None
    coverage: Optional[str] = None
    coverage_aham: Optional[str] = None
    coverage_oahu: Optional[str] = None
    sizing_notes: Optional[str] = None
    performance_specs: Optional[str] = None
    key_spec: Optional[str] = None
    noise_level: Optional[str] = None
    dehumidification: Optional[str] = None
    dimensions: Optional[str] = None
    weight: Optional[str] = None
    shipping_weight: Optional[str] = None
    min_window_width: Optional[str] = None
    max_window_width: Optional[str] = None
    min_window_height: Optional[str] = None
    chassis_type: Optional[str] = None
    ceer_rating: Optional[str] = None
    dry_air_flow_cfm: Optional[str] = None
    warranty: Optional[str] = None
    promo_price: Optional[int] = None
    discount_percent: Optional[int] = None

class Product(ProductBase):
    id: int
    reserved_stock: int = 0
    sellable_stock: Optional[int] = None

    model_config = ConfigDict(from_attributes=True)

class InventoryValidationItem(BaseModel):
    product_id: int = Field(..., gt=0)
    requested_quantity: int = Field(..., gt=0, le=50)

class InventoryValidationRequest(BaseModel):
    items: list[InventoryValidationItem] = Field(..., min_length=1, max_length=50)

class ValidationResult(BaseModel):
    product_id: int
    name: str
    price: int
    original_price: Optional[int] = None
    promo_price: Optional[int] = None
    requested_quantity: int
    available_stock: int
    reserved_stock: int = 0
    is_available: bool

class InventoryValidationResponse(BaseModel):
    valid: bool
    results: list[ValidationResult]


class StockReservationRequest(BaseModel):
    items: list[InventoryValidationItem] = Field(..., min_length=1, max_length=50)
    customer_email: Optional[str] = Field(default=None, max_length=254)
    hold_minutes: int = Field(default=30, ge=5, le=60)


class StockReservationResponse(BaseModel):
    valid: bool
    reservation_id: Optional[str] = None
    expires_at: Optional[str] = None
    results: list[ValidationResult]


class ReservationBindRequest(BaseModel):
    reservation_id: str = Field(..., min_length=6, max_length=64)
    stripe_session_id: str = Field(..., min_length=6, max_length=128)


class ReservationReleaseRequest(BaseModel):
    reservation_id: Optional[str] = Field(default=None, max_length=64)
    stripe_session_id: Optional[str] = Field(default=None, max_length=128)
    check_stripe_unpaid: bool = False
