import os
import re
import time
import redis.asyncio as redis
from typing import Optional

# Redis Client Singleton
redis_client: Optional[redis.Redis] = None

def _mask_redis_url(url: str) -> str:
    return re.sub(r"://([^:@/]*):([^@/]+)@", r"://\1:***@", url or "")

async def init_redis():
    """Initialize Redis connection"""
    global redis_client
    redis_url = os.getenv("REDIS_URL")
    if redis_url:
        try:
            redis_client = redis.from_url(redis_url, encoding="utf-8", decode_responses=True)
            await redis_client.ping()
            print("Accessing Redis at " + _mask_redis_url(redis_url))
        except Exception as e:
            print(f"Redis Connection Failed: {type(e).__name__}")
            redis_client = None

async def close_redis():
    """Close Redis connection"""
    global redis_client
    if redis_client:
        await redis_client.close()

_LOCAL_RATE_WINDOWS: dict[str, tuple[int, float]] = {}

def _check_local_rate_limit(key: str, limit: int, period: int, increment: bool = True) -> bool:
    now = time.monotonic()
    if len(_LOCAL_RATE_WINDOWS) > 4096:
        expired = [k for k, (_, exp) in _LOCAL_RATE_WINDOWS.items() if exp <= now]
        for k in expired:
            _LOCAL_RATE_WINDOWS.pop(k, None)
    count, exp = _LOCAL_RATE_WINDOWS.get(key, (0, 0.0))
    if exp <= now:
        count, exp = 0, now + period
    if not increment:
        return count < limit
    count += 1
    _LOCAL_RATE_WINDOWS[key] = (count, exp)
    return count <= limit

async def is_rate_limited(ip: str, key_prefix: str, limit: int, period: int) -> bool:
    """Checks whether a key has already reached its rate-limit ceiling without incrementing."""
    global redis_client
    key = f"rate_limit:{key_prefix}:{ip}"
    if not redis_client:
        return not _check_local_rate_limit(key, limit, period, increment=False)
    try:
        raw = await redis_client.get(key)
        return int(raw or 0) >= limit
    except Exception:
        return not _check_local_rate_limit(key, limit, period, increment=False)

async def check_rate_limit(ip: str, key_prefix: str, limit: int, period: int) -> bool:
    """
    Atomic IP-based rate limiter using Redis INCR + EXPIRE with in-memory fallback.
    """
    global redis_client
    key = f"rate_limit:{key_prefix}:{ip}"
    if not redis_client:
        return _check_local_rate_limit(key, limit, period, increment=True)
    try:
        current = await redis_client.incr(key)
        if current == 1:
            await redis_client.expire(key, period)
        else:
            ttl = await redis_client.ttl(key)
            if ttl == -1:
                await redis_client.expire(key, period)
        return int(current) <= limit
    except Exception as e:
        print(f"Rate Limiter Error: {type(e).__name__}")
        return _check_local_rate_limit(key, limit, period, increment=True)
