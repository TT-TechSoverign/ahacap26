import os
import re
import json
import redis.asyncio as redis
from functools import wraps
from typing import Optional, Any
from fastapi.encoders import jsonable_encoder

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

def cache_response(ttl: int = 60, key_prefix: str = "api"):
    """
    Decorator for caching async functions.
    Uses 'stale-while-revalidate' logic if desired, or simple TTL.
    For this implementation: Simple TTL + JSON serialization.
    """
    def decorator(func):
        @wraps(func)
        async def wrapper(*args, **kwargs):
            if not redis_client:
                return await func(*args, **kwargs)

            # Generate deterministic cache key excluding non-primitive FastAPI dependencies (AsyncSession, Request)
            safe_args = tuple(a for a in args if isinstance(a, (str, int, float, bool, type(None))))
            safe_kwargs = {
                k: v
                for k, v in sorted(kwargs.items())
                if isinstance(v, (str, int, float, bool, type(None)))
            }
            cache_key = f"{key_prefix}:{func.__name__}:{safe_args}:{safe_kwargs}"

            # 1. Try to get from cache
            try:
                cached = await redis_client.get(cache_key)
                if cached:
                    return json.loads(cached)
            except Exception as e:
                print(f"Cache GET Error: {e}")

            # 2. Add header to detect missed cache
            # (Optional, but useful for debugging)

            # 3. Execute Function (Application Logic)
            # If this fails, let it bubble up. Do NOT catch it as a cache error.
            result = await func(*args, **kwargs)

            # 4. Try to set cache
            try:
                encoded_result = jsonable_encoder(result)
                await redis_client.setex(cache_key, ttl, json.dumps(encoded_result))
            except Exception as e:
                print(f"Cache SET Error: {e}")

            return result
        return wrapper

    return decorator

async def invalidate_cache(key_pattern: str):
    """
    Invalidate cache keys matching pattern (e.g. 'products:*')
    """
    global redis_client
    if not redis_client:
        return

    try:
        keys = [k async for k in redis_client.scan_iter(match=key_pattern, count=100)]
        if keys:
            await redis_client.delete(*keys)
            print(f"Cache: Invalidated {len(keys)} keys for pattern '{key_pattern}'")
    except Exception as e:
        print(f"Cache Invalidation Error: {e}")

import time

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
