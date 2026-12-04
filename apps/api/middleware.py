import os
import random
import asyncio
import re
import logging
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import Response
from starlette.requests import Request

# Configure basic logger
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("api")

SENSITIVE_PATTERNS = [
    (r'(email=)([^&]+)', r'\1[REDACTED]'),
    (r'(password=)([^&]+)', r'\1[REDACTED]'),
    (r'(token=)([^&]+)', r'\1[REDACTED]'),
    (r'(secret=)([^&]+)', r'\1[REDACTED]'),
    (r'(key=)([^&]+)', r'\1[REDACTED]'),
    (r'(pin=)([^&]+)', r'\1[REDACTED]'),
    (r'(code=)([^&]+)', r'\1[REDACTED]'),
    (r'(phone=)([^&]+)', r'\1[REDACTED]'),
    (r'(card_number=)([^&]+)', r'\1[REDACTED]'),
    (r'(cvc=)([^&]+)', r'\1[REDACTED]'),
]

class LogSanitizerMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        # 1. Log Request (Sanitized & CRLF-stripped)
        raw_query = re.sub(r'[\r\n\x00]+', '', request.url.query or '')
        sanitized_query = raw_query
        for pattern, replacement in SENSITIVE_PATTERNS:
            sanitized_query = re.sub(pattern, replacement, sanitized_query, flags=re.IGNORECASE)

        safe_path = re.sub(r'[\r\n\x00]+', '', request.url.path or '')
        logger.info(f"{request.method} {safe_path}?{sanitized_query}")

        try:
            response = await call_next(request)
            return response
        except Exception as e:
            import traceback
            traceback.print_exc()
            logger.error(f"CRITICAL API ERROR: {e}")
            raise e

class ChaosMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request, call_next):
        if request.url.path == "/api/webhooks/stripe":
            return await call_next(request)
        from dependencies import is_deployed_env
        if not is_deployed_env() and os.getenv("CHAOS_MODE", "false").lower() == "true":
            # 10% chance of 500 Error
            if random.random() < 0.1:
                return Response("Chaos Monkey Strike!", status_code=500)
            # 500ms Latency
            await asyncio.sleep(0.5)
        response = await call_next(request)
        return response

class HeaderMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request, call_next):
        response = await call_next(request)
        path = request.url.path
        if (
            path.startswith("/api/v1/admin")
            or path.startswith("/api/v1/payments")
            or path.startswith("/api/v1/maintenance")
            or path.startswith("/api/v1/products")
            or path.startswith("/api/v1/leads")
            or path.startswith("/api/v1/dev-os")
        ):
            response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
            response.headers["Pragma"] = "no-cache"
            response.headers["Expires"] = "0"
        else:
            response.headers["Cache-Control"] = "no-cache, no-store, must-revalidate, max-age=0"
            response.headers["Pragma"] = "no-cache"
            response.headers["Expires"] = "0"
        return response
