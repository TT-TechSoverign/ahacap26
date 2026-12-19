import re
from typing import Optional, Tuple, List, Dict, Any

_GA4_MPN_TO_ID: Dict[str, str] = {
    "LW6023IVSM": "1",
    "LW8022IVSM": "2",
    "LW1022IVSM": "3",
    "LW1022FVSM": "3",
    "LW1222IVSM": "4",
    "LW1522FVSM": "5",
    "LW1522IVSM": "5",
    "LW1822IVSM": "6",
    "LW2422IVSM": "7",
    "LW8023HRSM": "8",
    "LW1823HRSM": "9",
    "LW2423HRSM": "10",
    "LW8024RD": "11",
    "LW1217ERSM1": "12",
    "AJCQ08AWJ": "13",
    "AJCQ10AWJ": "14",
    "AJCQ12AXXWA": "15",
    "AJCQ12AWJ": "15",
    "RAB26A": "16",
}

_GA4_ID_TO_CANONICAL_MPN: Dict[str, str] = {
    "1": "LW6023IVSM",
    "2": "LW8022IVSM",
    "3": "LW1022IVSM",
    "4": "LW1222IVSM",
    "5": "LW1522FVSM",
    "6": "LW1822IVSM",
    "7": "LW2422IVSM",
    "8": "LW8023HRSM",
    "9": "LW1823HRSM",
    "10": "LW2423HRSM",
    "11": "LW8024RD",
    "12": "LW1217ERSM1",
    "13": "AJCQ08AWJ",
    "14": "AJCQ10AWJ",
    "15": "AJCQ12AXXWA",
    "16": "RAB26A",
}


def resolve_ga4_item_dimensions(item_id: Any, desc: str = "") -> Tuple[str, str, Optional[str]]:
    """
    Returns canonical (item_brand, item_category, item_variant) matching client-side
    apps/web/lib/tracking.ts:buildGa4EcommerceItem 1:1 so GA4 MP and browser DataLayer align.
    """
    sid = str(item_id or "").strip()
    num_id = int(sid) if sid.isdigit() else 0
    upper_desc = (desc or "").upper()
    if 13 <= num_id <= 16 or upper_desc.startswith("GE ") or " AJCQ" in f" {upper_desc}" or "RAB26A" in upper_desc:
        brand = "GE Appliances"
    else:
        brand = "LG"
    category = (
        "Air Conditioner Wall Sleeves"
        if (num_id == 16 or "RAB26A" in upper_desc or "WALL SLEEVE" in upper_desc and "BTU" not in upper_desc)
        else "Window Air Conditioners"
    )
    variant = _GA4_ID_TO_CANONICAL_MPN.get(sid)
    if not variant:
        for mpn in _GA4_MPN_TO_ID:
            if mpn in upper_desc:
                variant = _GA4_ID_TO_CANONICAL_MPN.get(_GA4_MPN_TO_ID[mpn], mpn)
                break
    return brand, category, variant


def _normalize_nested_value(val: Any) -> Any:
    if val is None or type(val) in (str, int, float, bool):
        return val
    if isinstance(val, list):
        return [_normalize_nested_value(x) for x in val]
    if hasattr(val, "to_dict_recursive") or (hasattr(val, "to_dict") and type(val) is not dict) or isinstance(val, dict):
        return _as_plain_dict(val)
    return val


def _as_plain_dict(val: Any) -> Dict[str, Any]:
    """Recursively converts StripeObject / mapping wrappers into plain Python dicts."""
    if val is None:
        return {}
    if hasattr(val, "to_dict_recursive"):
        try:
            res = val.to_dict_recursive()
            if isinstance(res, dict):
                return {k: _normalize_nested_value(v) for k, v in res.items()}
        except Exception:
            pass
    if hasattr(val, "to_dict") and type(val) is not dict:
        try:
            res = val.to_dict()
            if isinstance(res, dict):
                return {k: _normalize_nested_value(v) for k, v in res.items()}
        except Exception:
            pass
    if isinstance(val, dict):
        return {k: _normalize_nested_value(v) for k, v in val.items()}
    try:
        converted = dict(val)
        return {k: _normalize_nested_value(v) for k, v in converted.items()}
    except Exception:
        return {}


def _resolve_ga4_item_id(raw_pid: Any, desc: str) -> str:
    if raw_pid is not None and str(raw_pid).strip() and str(raw_pid).strip().upper() != "UNKNOWN":
        return str(raw_pid).strip()
    upper_desc = (desc or "").upper()
    for mpn, mapped_id in _GA4_MPN_TO_ID.items():
        if mpn in upper_desc:
            return mapped_id
    return "UNKNOWN"


def normalize_ga4_identifiers(
    ga_client_id: Optional[str], ga_session_id: Optional[str]
) -> Tuple[Optional[str], Optional[str]]:
    """
    Normalizes raw _ga / _ga_* cookie strings or pre-extracted IDs into GA4 MP format:
    - client_id: '<random>.<timestamp>' (strips 'GA1.1.' or 'GA1.2.')
    - session_id: numeric string '<sid>' (strips 'GS1.1.<sid>...' or 'GS2.1.s<sid>$...')
    """
    norm_cid = ga_client_id.strip() if ga_client_id else None
    if norm_cid and norm_cid.startswith("GA"):
        parts = norm_cid.split(".")
        if len(parts) >= 4:
            norm_cid = ".".join(parts[-2:])

    norm_sid = ga_session_id.strip() if ga_session_id else None
    if norm_sid:
        if norm_sid.startswith("GS2."):
            m = re.search(r"(?:^|\.)s(\d+)(?:\$|\.)", norm_sid)
            if m:
                norm_sid = m.group(1)
        elif norm_sid.startswith("GS1."):
            parts = norm_sid.split(".")
            if len(parts) >= 3:
                norm_sid = parts[2]
    return norm_cid, norm_sid


def compute_ga4_purchase_breakdown(
    items_data: List[Dict[str, Any]],
    amount_total: int,
    amount_tax: int = 0,
    amount_shipping: int = 0,
) -> Tuple[float, float, float, List[Dict[str, Any]]]:
    """
    Computes exact GA4 Measurement Protocol purchase revenue, tax, shipping, and items.
    Extracts custom Hawaii State Tax (4.712%) and Oahu Island-Wide Delivery ($50) line items
    when Stripe Checkout total_details reports 0.
    """
    inferred_tax = 0
    inferred_shipping = 0
    ga_items: List[Dict[str, Any]] = []

    for raw_item in items_data or []:
        item = _as_plain_dict(raw_item)
        desc = str(item.get("description") or item.get("name") or "")
        lower_desc = desc.lower()
        raw_pid = item.get("product_id")
        line_cents = int(item.get("amount_total") or 0)
        if not raw_pid and (
            "hawaii state tax" in lower_desc
            or "general excise tax" in lower_desc
            or "tax" in lower_desc
        ):
            inferred_tax += line_cents
            continue
        if not raw_pid and (
            "island-wide delivery" in lower_desc
            or "oahu delivery" in lower_desc
            or "flat-rate delivery" in lower_desc
            or "waipahu warehouse pickup" in lower_desc
            or "delivery" in lower_desc
        ):
            inferred_shipping += line_cents
            continue

        qty = int(item.get("quantity") or 1) or 1
        resolved_item_id = _resolve_ga4_item_id(raw_pid, desc)
        brand, category, variant = resolve_ga4_item_dimensions(resolved_item_id, desc)
        ga_entry: Dict[str, Any] = {
            "item_id": resolved_item_id,
            "item_name": desc,
            "item_brand": brand,
            "item_category": category,
            "price": round((line_cents / 100.0) / qty, 2),
            "quantity": qty,
        }
        if variant:
            ga_entry["item_variant"] = variant
        ga_items.append(ga_entry)

    effective_tax = amount_tax if amount_tax and amount_tax > 0 else inferred_tax
    effective_shipping = amount_shipping if amount_shipping and amount_shipping > 0 else inferred_shipping
    true_revenue = round(
        max(0, (amount_total or 0) - effective_tax - effective_shipping) / 100.0, 2
    )
    tax_dollars = round(effective_tax / 100.0, 2)
    shipping_dollars = round(effective_shipping / 100.0, 2)
    return true_revenue, tax_dollars, shipping_dollars, ga_items


def extract_stripe_customer_info(
    obj: Dict[str, Any],
    fallback_email: Optional[str] = None,
    fulfillment_mode: str = "pickup",
) -> Dict[str, Any]:
    """
    Extracts customer contact and fulfillment address from a Stripe Checkout Session dict.
    Prefers shipping_details.address (or collected_information.shipping_details.address)
    when fulfillment_mode == 'delivery' so Oahu delivery dispatch receives the street address
    rather than the card billing address.
    """
    root = _as_plain_dict(obj)
    cust = _as_plain_dict(root.get("customer_details"))
    collected = _as_plain_dict(root.get("collected_information"))
    shipping = _as_plain_dict(root.get("shipping_details")) or _as_plain_dict(
        collected.get("shipping_details")
    )
    shipping_addr = _as_plain_dict(shipping.get("address"))
    billing_addr = _as_plain_dict(cust.get("address"))
    has_shipping_street = bool(
        shipping_addr.get("line1")
        or shipping_addr.get("city")
        or shipping_addr.get("postal_code")
    )

    if (fulfillment_mode == "delivery" and has_shipping_street) or (
        not billing_addr and has_shipping_street
    ):
        chosen_addr = shipping_addr
    else:
        chosen_addr = billing_addr or shipping_addr

    chosen_name = (
        (shipping.get("name") if fulfillment_mode == "delivery" and shipping.get("name") else None)
        or cust.get("name")
        or shipping.get("name")
        or "Valued Customer"
    )
    return {
        "name": chosen_name,
        "email": cust.get("email") or fallback_email,
        "phone": cust.get("phone") or "",
        "address": chosen_addr or {},
    }
