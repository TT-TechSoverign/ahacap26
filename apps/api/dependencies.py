from database import AsyncSessionLocal
from typing import AsyncGenerator, Optional
from sqlalchemy.ext.asyncio import AsyncSession
import hmac
import hashlib
import os
import secrets
import time
from fastapi import Request, HTTPException, status
from cache import check_rate_limit, is_rate_limited

def is_deployed_env() -> bool:
    """
    Returns True on staging/production (and fails closed by default on unknown hosts).
    Returns False only when explicitly running in local/development/test or against sqlite/localhost.
    """
    env = os.getenv("ENVIRONMENT", "").strip().lower()
    db_url = os.getenv("DATABASE_URL", "")
    if env in ("production", "staging"):
        return True
    if any(tag in db_url for tag in ("db:", "staging-db:", "prod-db:")):
        return True
    if env in ("development", "local", "test"):
        return False
    if "sqlite" in db_url or "@localhost" in db_url or "@127.0.0.1" in db_url:
        return False
    return True


SECRET_KEY = os.getenv("JWT_SECRET")
is_prod_or_staging = is_deployed_env()
MASTER_EMAIL_DEFAULT = os.getenv("DEV_OS_MASTER_EMAIL", "").strip() or "@".join(("irasmussenjobs", "gmail.com"))

if not SECRET_KEY:
    if is_prod_or_staging:
        raise RuntimeError("CRITICAL STARTUP ERROR: JWT_SECRET environment variable is missing on staging/production!")
    else:
        SECRET_KEY = secrets.token_urlsafe(48)


def get_client_ip(request: Request) -> str:
    """Extracts client IP safely via Nginx loopback X-Real-IP overwrite, falling back to socket peer."""
    real_ip = (request.headers.get("X-Real-IP") or "").strip()
    if real_ip and len(real_ip) <= 64 and "\n" not in real_ip and "\r" not in real_ip:
        return real_ip
    return request.client.host if request.client else "unknown"

async def get_db() -> AsyncGenerator[AsyncSession, None]:
    async with AsyncSessionLocal() as session:
        yield session

def create_signed_token(data: str) -> str:
    expiry = int(time.time()) + 86400  # 24 hours
    payload = f"{data}:{expiry}"
    signature = hmac.new(SECRET_KEY.encode(), payload.encode(), hashlib.sha256).hexdigest()
    return f"{payload}.{signature}"

def decode_signed_token_role(token: str) -> Optional[str]:
    try:
        if not token:
            return None
        parts = token.rsplit(".", 1)
        if len(parts) != 2:
            return None
        payload, signature = parts
        expected_signature = hmac.new(SECRET_KEY.encode(), payload.encode(), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(signature, expected_signature):
            return None
        
        # Check expiry
        data, expiry_str = payload.rsplit(":", 1)
        expiry = int(expiry_str)
        if time.time() > expiry:
            return None
        return data  # Returns "admin", "dev_os_master:irasmussenjobs@gmail.com", etc.
    except Exception:
        return None

def verify_signed_token(token: str) -> bool:
    role = decode_signed_token_role(token)
    return role is not None

_TRUSTED_COOKIE_ORIGINS = {
    "https://www.affordablehome-ac.com",
    "https://affordablehome-ac.com",
    "https://staging.affordablehome-ac.com",
    "http://localhost:3000",
    "http://localhost:3001",
    "http://localhost:3005",
    "http://127.0.0.1:3000",
}

def _enforce_cookie_csrf_origin(request: Request) -> None:
    """Blocks cross-site state-mutating requests when authenticating implicitly via browser cookies."""
    if request.method.upper() in ("GET", "HEAD", "OPTIONS"):
        return
    origin = (request.headers.get("Origin") or "").strip().rstrip("/")
    if origin and origin not in _TRUSTED_COOKIE_ORIGINS:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Cross-origin cookie request rejected"
        )

async def verify_admin_token(request: Request):
    auth_header = request.headers.get("Authorization")
    token = None
    used_cookie = False
    if auth_header and auth_header.startswith("Bearer "):
        token = auth_header.split(" ")[1]
    
    if not token:
        token = request.cookies.get("admin_session")
        used_cookie = bool(token)
        if token and token.startswith("Bearer "):
            token = token.split(" ")[1]
            
    if not token or decode_signed_token_role(token) != "admin":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Unauthorized access"
        )
    if used_cookie:
        _enforce_cookie_csrf_origin(request)
    return True

async def verify_dev_os_session(request: Request):
    # 1. Check direct Master Key header (Local-to-Server Bridge — 48-char DEV_OS_MASTER_PASSWORD only)
    master_key_header = request.headers.get("X-Dev-OS-Key")
    if master_key_header is not None:
        ip = get_client_ip(request)
        if await is_rate_limited(ip, "dev_os_key_fail", limit=8, period=900):
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many failed authentication attempts. Please wait 15 minutes."
            )
        expected_pwd = os.getenv("DEV_OS_MASTER_PASSWORD", "").strip()
        key_strip = master_key_header.strip()
        if expected_pwd and key_strip and hmac.compare_digest(key_strip, expected_pwd):
            return f"dev_os_master:{MASTER_EMAIL_DEFAULT}"
        if not await check_rate_limit(ip, "dev_os_key_fail", limit=8, period=900):
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many failed authentication attempts. Please wait 15 minutes."
            )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid X-Dev-OS-Key"
        )

    # 2. Check Bearer Authorization header
    auth_header = request.headers.get("Authorization")
    token = None
    used_cookie = False
    if auth_header and auth_header.startswith("Bearer "):
        token = auth_header.split(" ")[1]
    
    # 3. Check dev_os_session cookie
    if not token:
        token = request.cookies.get("dev_os_session")
        used_cookie = bool(token)
        if token and token.startswith("Bearer "):
            token = token.split(" ")[1]
        elif token:
            token = token.strip()
    if used_cookie and token:
        _enforce_cookie_csrf_origin(request)
            
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Dev OS Master Authentication Required"
        )
        
    role_data = decode_signed_token_role(token)
    if not role_data or role_data != f"dev_os_master:{MASTER_EMAIL_DEFAULT}":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Unauthorized: Dev OS Master credentials required"
        )
    return role_data

