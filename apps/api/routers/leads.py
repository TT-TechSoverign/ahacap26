from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks, Request
from sqlalchemy.ext.asyncio import AsyncSession
import cache as cache_module
from cache import check_rate_limit
from sqlalchemy.future import select
from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime, timezone
import models
from database import get_db
from dependencies import get_client_ip
from services import email as email_service
import asyncio
import hashlib
import hmac
import logging
import os
import re
import time
import unicodedata

# Configure Logger
logger = logging.getLogger("api.leads")

DEFAULT_OFFICE_EMAIL = "@".join(("office", "affordablehome-ac.com"))

# In-memory deduplication cache: {dedup_key: (lead_id, timestamp)}
RECENT_LEAD_SUBMISSIONS = {}
_ACTIVE_LEAD_BG_TASKS: set[asyncio.Task] = set()


def _spawn_detached_lead_task(coro, label: str) -> None:
    async def _runner():
        try:
            await coro
        except Exception as exc:
            logger.error(f"[Lead Detached Task Warning — {label}]: {exc}")

    task = asyncio.create_task(_runner())
    _ACTIVE_LEAD_BG_TASKS.add(task)
    task.add_done_callback(_ACTIVE_LEAD_BG_TASKS.discard)

router = APIRouter()

# Explicit automated non-Hawaii bot-farm cities, mainland state filler, & B2B cold-pitch signatures
_NON_HAWAII_BOT_CITIES = frozenset({
    "new york", "new york city", "nyc", "los angeles", "chicago", "houston",
    "dallas", "miami", "atlanta", "toronto", "london", "manchester",
    "mumbai", "delhi", "bangalore", "karachi", "lahore", "dhaka", "lagos", "manila",
    "texas", "california", "florida", "new jersey", "illinois", "pennsylvania",
    "ohio", "georgia", "north carolina", "michigan", "virginia", "washington",
    "arizona", "massachusetts", "tennessee", "indiana", "missouri", "maryland",
    "wisconsin", "colorado", "minnesota",
    "please see my message below for details.", "please see my message below",
})
_HAWAII_RESIDENCE_TOKENS = (
    "oahu", "hawaii", "honolulu", "waipahu", "waikiki", "kailua", "kaneohe",
    "kapolei", "ewa", "pearl city", "mililani", "aiea", "wahiawa", "haleiwa",
    "hawaii kai", "kahala", "manoa", "kaimuki", "salt lake", "moanalua",
    "nanakuli", "waianae", "makaha", "waimanalo", "kahuku", "laie", "hauula",
    "kaaawa", "kahaluu", "kunia", "aina haina", "kalihi", "makiki", "mccully",
    "waikele", "waipio", "ala moana", "kakaako", "moiliili", "kapahulu",
    "palolo", "nuuanu", "liliha", "waialua", "ko olina", "lanikai",
    "makakilo", "halawa", "waimalu", "waiau", "manana", "ocean pointe",
    "hoopili", "maili", "enchanted lake", "maunawili", "diamond head",
    "niu valley", "kuliouou", "waialae", "wilhelmina", "st louis", "st. louis",
    "portlock", "hahaione", "kalama valley", "aliamanu", "foster village",
    "pearlridge", "kalauao", "palisades", "momilani", "crestview",
    "village park", "kalaeloa", "barbers point", "honokai hale", "whitmore",
    "mokuleia", "pupukea", "sunset beach", "punaluu", "waiahole", "waikane",
    "heeia", "ahuimanu", "temple valley", "keolu", "olomana", "bellows",
    "ward village", "punchbowl", "pauoa", "tantalus", "iwilei", "mapunapuna",
    "sand island", "chinatown", "red hill", "radford", "iroquois point",
    "schofield", "wheeler", "hickam", "pearl harbor", "jbphh", "mcbh",
    "kaneohe bay", "tripler", "fort shafter", "camp smith", "967", "968",
)
_B2B_SPAM_PHRASES = (
    "every week, homeowners in",
    "please see my message below",
    "build you a brand new website",
    "license de-identified business data",
    "seo ranking",
    "search engine optimization",
    "first page of google",
    "not showing up in the top",
    "top 3 google results",
    "get into the top 3",
    "i help local businesses",
    "2-minute video showing",
    "based on your local competition",
    "google map pack",
    "lead generation agency",
    "pay per lead",
    "exclusive leads for",
    "guest post",
    "high da backlinks",
    "buy backlinks",
    "hire a virtual assistant",
    "virtual assistant service",
    "dedicated virtual assistant",
    "bookkeeping service",
    "accounting & bookkeeping",
)
_KNOWN_BOT_PHONES = frozenset({
    "5182018296",
    "15182018296",
})
_DAST_INJECTION_RE = re.compile(
    r"(?:\bpg_sleep\s*\(|\bwaitfor\s+delay\b|\bbenchmark\s*\(|\bunion\s+(?:all\s+)?select\b"
    r"|'\s*(?:or|and)\s*'1'\s*=\s*'1"
    r"|;\s*(?:select\s+[\w*,]+\s+from\s+(?:pg_\w+|information_schema\b|users\b|orders\b|leads\b|admin_users\b|products\b|sqlite_master\b)|drop\s+(?:table|database)\b|delete\s+from\s+\w+|insert\s+into\s+\w+\s*(?:\(|values\b|select\b)|update\s+\w+\s+set\s+\w+\s*=)"
    r"|\|\|\s*pg_sleep|<\s*script\b|javascript\s*:|\$\{\s*jndi\s*:)",
    re.IGNORECASE,
)
_RFC2606_SCANNER_DOMAINS = ("example.com", "example.org", "example.net", "test.com", "localhost")
_RFC2606_FAKE_PHONE_RE = re.compile(r"555[\-\.\s]?01\d{2}\b")
_ALLOWED_NOTE_URL_DOMAINS = (
    "affordablehome-ac.com",
    "lg.com",
    "geappliances.com",
    "hawaiienergy.com",
    "icloud.com",
    "photos.app.goo.gl",
    "photos.google.com",
    "drive.google.com",
    "dropbox.com",
    "imgur.com",
    "homedepot.com",
    "lowes.com",
    "amazon.com",
    "a.co",
    "costco.com",
    "walmart.com",
    "bestbuy.com",
    "target.com",
    "youtube.com",
    "youtu.be",
    "vimeo.com",
    "zillow.com",
    "redfin.com",
    "realtor.com",
    "hicentral.com",
    "google.com",
    "goo.gl",
    "maps.app.goo.gl",
    "yelp.com",
    "sharepoint.com",
    "onedrive.live.com",
    "1drv.ms",
    "hawaiiana.net",
    "associaonline.com",
    "fsresidential.com",
    "touchstoneproperties-hawaii.com",
    "locationshawaii.com",
    "certifiedhawaii.com",
    "islandpalmcommunities.com",
    "ohananavycommunities.com",
    "huntmilitarycommunities.com",
    "hickamcommunities.com",
    "hawaiianprop.com",
    "hipacificpm.com",
    "elitepacific.com",
    "choiceadvisorshawaii.com",
    "energystar.gov",
    "hawaiianelectric.com",
    "heco.com",
    "ajmadison.com",
    "ibb.co",
    "imgbb.com",
    "postimg.cc",
    "loom.com",
    "nextdoor.com",
)
_AC_PROPERTY_INTENT_RE = re.compile(
    r"\b(?:window|ac|a/c|jalousie|condo|aoao|hoa|sleeve|btu|install|installation|clean|cleaning|lg|ge|lw\d{4}|ajcq\d{2}|rab26a)\b",
    re.IGNORECASE,
)
_STRUCTURED_STOREFRONT_NOTE_RE = re.compile(
    r"(?:\[(?:Quick Estimate|PDP|Shop|Cart|Post-Order|Clean-vs-Replace|Sizing|Pre-Order|Checkout Paused Rescue)"
    r"|Source:\s*(?:Inline Quick Estimate|Cart Drawer|Checkout|Post-Purchase|Homepage|PDP|Shop)"
    r"|Source:\s*[^|\n]{2,90}\|\s*Service:\s*(?:Window AC|26\"|Waipahu Warehouse|Deep Window|Standard Window)"
    r"|QuickShop (?:Pickup Hold|Unit \+ Oahu)|Homepage (?:Pickup Hold|Unit \+ Oahu)|PDP Top Buy-Box"
    r"|Window (?:Type|Style):|Mounting:|Symptoms?:|Selected Model:|Preferred Timing:"
    r"|Jalousie Lead\s*\||Service Type:\s*Window AC|Service:\s*(?:Standard|Deep)\s+Window AC|Preferences:"
    r"|LW\d{4}|AJCQ\d{2}|RAB26A)",
    re.IGNORECASE,
)
_CANONICAL_STOREFRONT_SERVICE_RE = re.compile(
    r"(?:window\s+ac|26\"?\s*(?:thru|through|wall|built)|waipahu\s+warehouse\s+pickup|hawaiian\s+jalousie|clean-vs-replace|ac\s+(?:install|cleaning|repair|diagnostic)|jalousie|wall[\s\-]+sleeve)",
    re.IGNORECASE,
)


def _strip_hawaii_diacritics(val: Optional[str]) -> str:
    """Normalizes Hawaiian ʻokina (U+02BB / curly apostrophes) & kahakō macrons (āēīōū) to ASCII for geo matching."""
    if not val:
        return ""
    decomposed = unicodedata.normalize("NFKD", val)
    no_marks = "".join(ch for ch in decomposed if not unicodedata.combining(ch))
    return re.sub(r"[ʻ’‘'`]", "", no_marks).lower()
_BLOCKED_SPAM_URL_DOMAINS = (
    "bit.ly",
    "tinyurl.com",
    "t.me",
    "calendly.com",
    "rb.gy",
    "is.gd",
    "cutt.ly",
)
_URL_IN_NOTES_RE = re.compile(r"https?://([a-z0-9.\-]+)", re.IGNORECASE)


def _has_unapproved_external_url(notes: Optional[str]) -> bool:
    """Returns True if notes contain any URL outside _ALLOWED_NOTE_URL_DOMAINS (including blocked shorteners, bad TLDs, or WhatsApp)."""
    if not notes:
        return False
    clean_n = notes.strip().lower()
    for match in _URL_IN_NOTES_RE.finditer(clean_n):
        host = match.group(1).lower().lstrip("www.").rstrip(".")
        if any(host == d or host.endswith(f".{d}") for d in _BLOCKED_SPAM_URL_DOMAINS):
            return True
        if host.endswith((".biz", ".xyz", ".top", ".click")) or any(
            bad_tok in host for bad_tok in ("backlink", "outreach", "seo-", "-seo")
        ):
            return True
        if host in ("wa.me", "whatsapp.com") or host.endswith(".whatsapp.com"):
            return True
        if not any(host == d or host.endswith(f".{d}") for d in _ALLOWED_NOTE_URL_DOMAINS):
            return True
    return False


def _is_dast_or_scanner_probe(
    *text_fields: Optional[str],
    email: Optional[str] = None,
    phone: Optional[str] = None,
    is_authenticated_master: bool = False,
) -> bool:
    """
    Blocks automated SQLi/XSS/DAST vulnerability scanners from polluting PostgreSQL/CRM
    or triggering notification noise, while allowing authenticated Dev OS / Swarm probes
    and staging/pytest runs.
    """
    for field_val in text_fields:
        if field_val and _DAST_INJECTION_RE.search(field_val):
            return True

    if is_authenticated_master or email_service.IS_STAGING:
        return False

    clean_em = (email or "").strip().lower()
    if "@" in clean_em:
        _, dom = clean_em.split("@", 1)
        if dom in _RFC2606_SCANNER_DOMAINS or dom.endswith((".example", ".invalid", ".test")):
            return True

    raw_phone = (phone or "").strip()
    digits_only = re.sub(r"\D", "", raw_phone)
    core10 = (
        digits_only[1:11]
        if (len(digits_only) >= 11 and digits_only.startswith("1"))
        else digits_only[:10]
    )
    if _RFC2606_FAKE_PHONE_RE.search(raw_phone) or (len(core10) == 10 and core10[3:8] == "55501"):
        return True

    return False


def _is_automated_spam_lead(
    city: Optional[str],
    address: Optional[str],
    notes: Optional[str],
    first_name: Optional[str] = None,
    last_name: Optional[str] = None,
    phone: Optional[str] = None,
    email: Optional[str] = None,
    service_type: Optional[str] = None,
) -> bool:
    """
    Detects automated mainland/international B2B cold-pitch bots while NEVER blocking
    genuine Oahu residents or off-island landlords referencing a Hawaii/Oahu property or photo URL.
    """
    clean_phone_digits = re.sub(r"\D", "", phone or "")
    if clean_phone_digits in _KNOWN_BOT_PHONES:
        return True

    combined_name = f"{first_name or ''} {last_name or ''}".strip().lower()
    if "please see my message" in combined_name or combined_name.endswith(" bookkeeping"):
        return True

    clean_city = (city or "").strip().lower()
    ascii_city = _strip_hawaii_diacritics(city).strip()
    clean_addr = (address or "").strip().lower()
    non_default_addr = "" if clean_addr in ("oahu, hi", "oahu", "callback / pickup inquiry") else clean_addr
    non_bot_city = "" if clean_city in _NON_HAWAII_BOT_CITIES else clean_city
    combined_geo = f"{non_bot_city} {non_default_addr} {notes or ''}".lower()
    ascii_combined_geo = _strip_hawaii_diacritics(combined_geo)
    clean_email_lower = (email or "").strip().lower()
    is_hawaii_or_mil_email = clean_email_lower.endswith((".mil", "@hawaii.edu", ".hawaii.edu", "@hawaii.gov", "@honolulu.gov"))
    has_hawaii_zip = bool(re.search(r"\b96[78]\d{2}\b", combined_geo))
    has_relocation_anchor = any(tok in combined_geo for tok in ("pcs", "pcsing", "relocat", "moving to"))
    is_hawaii_phone = (
        (len(clean_phone_digits) >= 10 and clean_phone_digits.startswith("808"))
        or (len(clean_phone_digits) >= 11 and clean_phone_digits.startswith("1808"))
    )
    has_hawaii_anchor = (
        any(tok in ascii_combined_geo for tok in _HAWAII_RESIDENCE_TOKENS)
        or has_hawaii_zip
        or is_hawaii_phone
        or is_hawaii_or_mil_email
        or has_relocation_anchor
    )
    has_hawaii_city = any(tok in ascii_city for tok in _HAWAII_RESIDENCE_TOKENS)
    has_valid_phone = len(clean_phone_digits) >= 10 or (
        len(clean_phone_digits) == 7 and (has_hawaii_anchor or has_hawaii_city)
    )
    has_ac_property_intent = bool(_AC_PROPERTY_INTENT_RE.search(notes or ""))
    has_no_b2b_spam = not any(phrase in (notes or "").lower() for phrase in _B2B_SPAM_PHRASES)
    has_unapproved_url = _has_unapproved_external_url(notes)
    has_canonical_storefront_service = bool(
        service_type and _CANONICAL_STOREFRONT_SERVICE_RE.search(service_type)
    )
    has_structured_storefront_context = bool(
        has_valid_phone
        and has_no_b2b_spam
        and not has_unapproved_url
        and (
            _STRUCTURED_STOREFRONT_NOTE_RE.search(notes or "")
            or ((has_canonical_storefront_service or has_ac_property_intent) and "location: new york" not in (notes or "").lower())
        )
    )
    is_verified_local_resident = (
        (is_hawaii_phone and (has_hawaii_anchor or has_hawaii_city))
        or (has_valid_phone and (has_hawaii_anchor or (has_hawaii_city and has_ac_property_intent)))
    )

    if clean_city in _NON_HAWAII_BOT_CITIES and not has_hawaii_anchor and not has_structured_storefront_context:
        return True

    clean_notes = (notes or "").strip().lower()
    if not clean_notes:
        return False

    if "location: new york" in clean_notes and not has_hawaii_anchor:
        return True

    if any(phrase in clean_notes for phrase in _B2B_SPAM_PHRASES):
        return True

    for match in _URL_IN_NOTES_RE.finditer(clean_notes):
        host = match.group(1).lower().lstrip("www.").rstrip(".")
        if any(host == d or host.endswith(f".{d}") for d in _BLOCKED_SPAM_URL_DOMAINS):
            return True
        if host.endswith((".biz", ".xyz", ".top", ".click")) or any(
            bad_tok in host for bad_tok in ("backlink", "outreach", "seo-", "-seo")
        ):
            return True
        if host in ("wa.me", "whatsapp.com") or host.endswith(".whatsapp.com"):
            if not is_verified_local_resident:
                return True
            continue
        if not any(host == d or host.endswith(f".{d}") for d in _ALLOWED_NOTE_URL_DOMAINS):
            if not is_verified_local_resident:
                return True

    return False


# Pydantic Model for Incoming Lead with flexible intake & strict length bounds
class LeadCreate(BaseModel):
    first_name: Optional[str] = Field(default=None, max_length=120)
    last_name: Optional[str] = Field(default=None, max_length=120)
    customer_name: Optional[str] = Field(default=None, max_length=200)
    full_name: Optional[str] = Field(default=None, max_length=200)
    email: Optional[str] = Field(default=None, max_length=254)
    phone: str = Field(..., min_length=7, max_length=40)
    address: Optional[str] = Field(default="Oahu, HI", max_length=300)
    city: Optional[str] = Field(default=None, max_length=120)
    zip: Optional[str] = Field(default=None, max_length=20)
    service_type: Optional[str] = Field(default=None, max_length=200)
    service: Optional[str] = Field(default=None, max_length=200)
    urgency: Optional[str] = Field(default="standard", max_length=50)
    notes: Optional[str] = Field(default=None, max_length=4000)
    website_url: Optional[str] = Field(default=None, max_length=200)  # Invisible bot honeypot
    ahac_fax_ext_confirm: Optional[str] = Field(default=None, max_length=200)  # Autofill-immune secondary honeypot

@router.post("", status_code=201, include_in_schema=False)
@router.post("/", status_code=201)
async def create_lead(
    lead_data: LeadCreate, 
    background_tasks: BackgroundTasks,
    request: Request,
    db: AsyncSession = Depends(get_db)
):
    try:
        ip = get_client_ip(request)
        dev_key_hdr = (request.headers.get("X-Dev-OS-Key") or "").strip()
        expected_dev_pwd = os.getenv("DEV_OS_MASTER_PASSWORD", "").strip()
        is_authenticated_master = bool(
            dev_key_hdr and expected_dev_pwd and hmac.compare_digest(dev_key_hdr, expected_dev_pwd)
        )

        # Honeypot, DAST/SQLi scanner, & automated non-Hawaii B2B spam trap: silent 201 decoy without DB write or SMTP dispatch
        if (lead_data.website_url and lead_data.website_url.strip()) or (
            lead_data.ahac_fax_ext_confirm and lead_data.ahac_fax_ext_confirm.strip()
        ):
            logger.warning(f"🛡️ [HONEYPOT SHIELD] Bot lead submission discarded from {ip}")
            return {"status": "success", "lead_id": 0, "message": "Inquiry received."}

        if _is_dast_or_scanner_probe(
            lead_data.first_name,
            lead_data.last_name,
            lead_data.customer_name,
            lead_data.full_name,
            lead_data.email,
            lead_data.phone,
            lead_data.address,
            lead_data.city,
            lead_data.zip,
            lead_data.service_type,
            lead_data.service,
            lead_data.urgency,
            lead_data.notes,
            email=lead_data.email,
            phone=lead_data.phone,
            is_authenticated_master=is_authenticated_master,
        ):
            logger.warning(f"🛡️ [DAST/SCANNER SHIELD] Automated vulnerability/scanner probe discarded from {ip}")
            return {"status": "success", "lead_id": 0, "message": "Inquiry received."}

        if _is_automated_spam_lead(
            lead_data.city,
            lead_data.address,
            lead_data.notes,
            first_name=lead_data.first_name or lead_data.full_name or lead_data.customer_name,
            last_name=lead_data.last_name,
            phone=lead_data.phone,
            email=lead_data.email,
            service_type=lead_data.service_type or lead_data.service,
        ):
            logger.warning(f"🛡️ [SPAM SHIELD] Non-Hawaii / B2B cold-pitch spam discarded from {ip}")
            return {"status": "success", "lead_id": 0, "message": "Inquiry received."}

        raw_email = (lead_data.email or "").strip()
        validated_email = email_service.sanitize_email_addr(raw_email) if raw_email else ""
        email_addr = validated_email or DEFAULT_OFFICE_EMAIL
        
        # Parse names gracefully
        first = (lead_data.first_name or "").strip()
        last = (lead_data.last_name or "").strip()
        raw_full = (lead_data.customer_name or lead_data.full_name or "").strip()
        
        if not first and raw_full:
            parts = raw_full.split(maxsplit=1)
            first = parts[0]
            last = parts[1] if len(parts) > 1 else "Customer"
        elif not first:
            first = "Valued"
            last = last or "Customer"
        elif not last:
            last = "Customer"

        svc = (lead_data.service_type or lead_data.service or "Window AC Installation").strip()
        urgency_val = (lead_data.urgency or "standard").strip().lower()
        addr = (lead_data.address or "").strip() or "Oahu, HI"

        # 0. Rapid Submission Deduplication Guard (60s window across all Uvicorn workers via Redis + local fallback)
        # Uses full-payload SHA-256 fingerprint so multi-unit / typo-corrected follow-ups never collide on static 40-char note prefixes.
        clean_phone = re.sub(r'\D', '', lead_data.phone or "")
        if len(clean_phone) < 7:
            raise HTTPException(status_code=400, detail="Please enter a valid 7- to 10-digit phone number.")
        norm_notes_full = re.sub(r"\s+", " ", (lead_data.notes or "").strip().lower())
        norm_city_full = (lead_data.city or "").strip().lower()
        dedup_digest = hashlib.sha256(
            f"{clean_phone}|{svc.lower()}|{norm_city_full}|{addr.lower()}|{norm_notes_full}".encode("utf-8")
        ).hexdigest()[:24]
        dedup_key = f"{clean_phone}:{dedup_digest}"
        redis_dedup_key = f"lead_dedup:{dedup_key}"
        redis_lock_key = f"lead_submit_lock:{dedup_key}"
        now_ts = time.time()
        claimed_submit_lock = False

        if clean_phone and cache_module.redis_client:
            try:
                existing_redis_lead_id = await cache_module.redis_client.get(redis_dedup_key)
                if existing_redis_lead_id:
                    logger.warning(f"🛡️ [DEDUPLICATION SHIELD] Redis cross-worker duplicate lead within 60s from {ip}. Returning Lead ID {existing_redis_lead_id}.")
                    return {"status": "success", "lead_id": int(existing_redis_lead_id), "message": "Inquiry already received (deduplicated)."}
                claimed_submit_lock = bool(
                    await cache_module.redis_client.set(redis_lock_key, "1", nx=True, ex=15)
                )
                if not claimed_submit_lock:
                    await asyncio.sleep(0.25)
                    existing_after_wait = await cache_module.redis_client.get(redis_dedup_key)
                    if existing_after_wait:
                        logger.warning(f"🛡️ [DEDUPLICATION SHIELD] Concurrent cross-worker double-tap lead coalesced from {ip}. Returning Lead ID {existing_after_wait}.")
                        return {"status": "success", "lead_id": int(existing_after_wait), "message": "Inquiry already received (deduplicated)."}
            except Exception:
                pass
        
        # Prune old cache entries
        for k in list(RECENT_LEAD_SUBMISSIONS.keys()):
            if now_ts - RECENT_LEAD_SUBMISSIONS[k][1] > 300:
                RECENT_LEAD_SUBMISSIONS.pop(k, None)

        if clean_phone and dedup_key in RECENT_LEAD_SUBMISSIONS:
            prev_id, prev_ts = RECENT_LEAD_SUBMISSIONS[dedup_key]
            if now_ts - prev_ts < 60:
                logger.warning(f"🛡️ [DEDUPLICATION SHIELD] Duplicate lead submission within 60s from {ip}. Returning existing Lead ID {prev_id}.")
                return {"status": "success", "lead_id": prev_id, "message": "Inquiry already received (deduplicated)."}

        # Rate limit check (2-tier: per-phone burst + shared military/hotel/CGNAT IPv4 ceiling; only bypassed via authenticated X-Dev-OS-Key!)
        if not is_authenticated_master:
            if clean_phone and not await check_rate_limit(clean_phone, "leads_phone", limit=8, period=600):
                raise HTTPException(
                    status_code=429,
                    detail="We recently received multiple inquiries for this phone number. Please wait a few minutes or call (808) 488-1111.",
                )
            if not await check_rate_limit(ip, "leads_ip", limit=25, period=900):
                raise HTTPException(
                    status_code=429,
                    detail="Too many inquiries from this network. Please wait a few minutes or call (808) 488-1111 for immediate assistance.",
                )

        # 1. Create DB Model
        new_lead = models.Lead(
            first_name=first[:120],
            last_name=last[:120],
            email=email_addr,
            phone=lead_data.phone.strip()[:40],
            address=addr[:300],
            city=(lead_data.city or "Oahu")[:120],
            zip=(lead_data.zip or "")[:20],
            service_type=svc[:200],
            urgency=urgency_val[:50],
            notes=(lead_data.notes or "No additional notes provided.")[:4000],
            status=models.LeadStatus.NEW,
            created_at=datetime.now(timezone.utc).replace(tzinfo=None)
        )
        
        # 2. Save to DB
        try:
            db.add(new_lead)
            await db.commit()
            await db.refresh(new_lead)
        except Exception:
            if claimed_submit_lock and cache_module.redis_client:
                try:
                    await cache_module.redis_client.delete(redis_lock_key)
                except Exception:
                    pass
            raise
        
        if clean_phone:
            RECENT_LEAD_SUBMISSIONS[dedup_key] = (new_lead.id, now_ts)
            if cache_module.redis_client:
                try:
                    await cache_module.redis_client.setex(redis_dedup_key, 60, str(new_lead.id))
                except Exception:
                    pass
        
        logger.info(f"Lead Created: {new_lead.id} | {email_service.mask_email(new_lead.email)} | Service: {new_lead.service_type}")

        try:
            from routers.dev_os import record_ab_verified_lead
            await record_ab_verified_lead(new_lead.notes)
        except Exception as ab_err:
            logger.debug(f"A/B lead attribution skipped: {ab_err}")

        # 3. Dispatch CRM Sync & Email Notifications in Error-Isolated Detached Tasks
        # (Prevents Starlette BaseHTTPMiddleware task_group from holding HTTP connections open during SMTP handshakes
        #  and guarantees an SMTP glitch can never abort CRM lead synchronization.)
        from services import crm_bridge
        _spawn_detached_lead_task(
            crm_bridge.sync_lead_to_crm(
                lead_id=new_lead.id,
                first_name=new_lead.first_name,
                last_name=new_lead.last_name,
                email=new_lead.email,
                phone=new_lead.phone,
                address=new_lead.address,
                city=new_lead.city,
                zip_code=new_lead.zip,
                service_type=new_lead.service_type,
                urgency=new_lead.urgency,
                notes=new_lead.notes,
            ),
            f"crm_sync:{new_lead.id}",
        )
        _spawn_detached_lead_task(
            email_service.send_inquiry_notification(lead=new_lead),
            f"staff_email:{new_lead.id}",
        )
        if validated_email and validated_email.lower() != DEFAULT_OFFICE_EMAIL:
            _spawn_detached_lead_task(
                email_service.send_customer_appointment_confirmation(lead=new_lead),
                f"customer_ack:{new_lead.id}",
            )

        return {"status": "success", "lead_id": new_lead.id, "message": "Inquiry received."}

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error creating lead: {e}")
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail="Failed to process inquiry.")
