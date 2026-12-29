import { NextResponse } from 'next/server';
import type Stripe from 'stripe';
import { stripe } from '@/lib/stripe';
import { PRODUCT_IDENTIFIERS } from '@/lib/product-identifiers';
import { getProductImages } from '@/lib/product-images';

export const dynamic = 'force-dynamic';

const QUALIFYING_REBATE_PRODUCT_IDS = new Set<number>([1, 2, 3, 4, 5, 6, 7, 15]);

const ALLOWED_CHECKOUT_ORIGINS = new Set([
    'https://www.affordablehome-ac.com',
    'https://affordablehome-ac.com',
    'https://staging.affordablehome-ac.com',
    'http://localhost:3000',
    'http://localhost:3001',
    'http://127.0.0.1:3000',
    'http://127.0.0.1:3001',
]);

const ALLOWED_CHECKOUT_HOSTS = new Set([
    'www.affordablehome-ac.com',
    'affordablehome-ac.com',
    'staging.affordablehome-ac.com',
    'localhost:3000',
    'localhost:3001',
    '127.0.0.1:3000',
    '127.0.0.1:3001',
]);

const AUTOMATED_SCANNER_UA_RE =
    /\b(?:curl|wget|python-urllib|python-requests|aiohttp|httpx|go-http-client|libwww-perl|sqlmap|nuclei|nikto|zgrab|masscan|nmap|scrapy)\b/i;

function extractOriginFromReferer(referer: string | null): string {
    if (!referer) return '';
    try {
        const parsed = new URL(referer);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
            return '';
        }
        const orig = parsed.origin.replace(/\/+$/, '');
        return orig.toLowerCase() === 'null' ? '' : orig;
    } catch {
        return '';
    }
}

const CHECKOUT_RATE_WINDOW_MS = 10 * 60 * 1000;
const CHECKOUT_RATE_LIMIT = 30;
const HOLD_COOKIE_NAME = 'ahac_checkout_hold';
const checkoutRateBuckets = new Map<string, { count: number; resetAt: number }>();

function extractHoldCookie(cookieHeader: string | null): string | undefined {
    if (!cookieHeader) return undefined;
    const parts = cookieHeader.split(';');
    for (const raw of parts) {
        const trimmed = raw.trim();
        if (trimmed.startsWith(`${HOLD_COOKIE_NAME}=`)) {
            const val = decodeURIComponent(trimmed.slice(HOLD_COOKIE_NAME.length + 1)).trim();
            if (/^RSV-[A-Z0-9]{4,32}$/i.test(val)) {
                return val.toUpperCase();
            }
        }
    }
    return undefined;
}

function sanitizeCancelOrigin(val: unknown): string {
    if (typeof val !== 'string') return '/checkout';
    const trimmed = val.trim();
    if (trimmed === '/checkout' || trimmed === '/shop') {
        return trimmed;
    }
    return '/checkout';
}

function extractClientIp(req: Request): string {
    const rawIp =
        req.headers.get('x-real-ip') ||
        req.headers.get('x-forwarded-for')?.split(',')[0] ||
        'unknown';
    return rawIp.trim().slice(0, 64) || 'unknown';
}

function checkCheckoutRateLimit(ip: string): boolean {
    const now = Date.now();

    if (checkoutRateBuckets.size >= 5000) {
        checkoutRateBuckets.forEach((bucket, key) => {
            if (bucket.resetAt <= now) checkoutRateBuckets.delete(key);
        });
        if (checkoutRateBuckets.size >= 5000) {
            const iter = checkoutRateBuckets.keys();
            while (checkoutRateBuckets.size >= 5000) {
                const oldest = iter.next();
                if (oldest.done) break;
                checkoutRateBuckets.delete(oldest.value);
            }
        }
    }

    const current = checkoutRateBuckets.get(ip);
    if (!current || current.resetAt <= now) {
        checkoutRateBuckets.set(ip, { count: 1, resetAt: now + CHECKOUT_RATE_WINDOW_MS });
        return true;
    }
    if (current.count >= CHECKOUT_RATE_LIMIT) {
        return false;
    }
    current.count += 1;
    return true;
}

function resolveTrustedOrigin(headerOrigin: string | null): string {
    const defaultOrigin = 'https://www.affordablehome-ac.com';
    const cleanHeader = (headerOrigin || '').trim().replace(/\/+$/, '');
    if (cleanHeader && ALLOWED_CHECKOUT_ORIGINS.has(cleanHeader)) {
        return cleanHeader;
    }
    const envUrl = (process.env.NEXT_PUBLIC_URL || '').trim().replace(/\/+$/, '');
    if (envUrl && ALLOWED_CHECKOUT_ORIGINS.has(envUrl)) {
        return envUrl;
    }
    return defaultOrigin;
}

function sanitizeMetaField(val: unknown, maxLen = 120): string | undefined {
    if (typeof val !== 'string') return undefined;
    const cleaned = val.replace(/[\x00-\x1F\x7F]/g, '').trim().slice(0, maxLen);
    return cleaned || undefined;
}

export async function POST(req: Request) {
    try {
        const userAgent = (req.headers.get('user-agent') || '').trim();
        if (userAgent.length < 8 || AUTOMATED_SCANNER_UA_RE.test(userAgent)) {
            return NextResponse.json(
                { error: 'Automated non-browser checkout probe rejected.' },
                { status: 403 }
            );
        }

        const secFetchSite = (req.headers.get('sec-fetch-site') || '').trim().toLowerCase();
        if (secFetchSite === 'cross-site') {
            return NextResponse.json(
                { error: 'Cross-site checkout request rejected.' },
                { status: 403 }
            );
        }

        const rawOrigin = (req.headers.get('origin') || '').trim().replace(/\/+$/, '');
        const reqOrigin = rawOrigin.toLowerCase() === 'null' ? '' : rawOrigin;
        if (reqOrigin && !ALLOWED_CHECKOUT_ORIGINS.has(reqOrigin)) {
            return NextResponse.json(
                { error: 'Same-origin browser session required for checkout.' },
                { status: 403 }
            );
        }
        const refererOrigin = extractOriginFromReferer(req.headers.get('referer'));
        const trustedRefererOrigin =
            refererOrigin && ALLOWED_CHECKOUT_ORIGINS.has(refererOrigin) ? refererOrigin : '';
        const effectiveBrowserOrigin = reqOrigin || trustedRefererOrigin;
        const reqHost = (
            req.headers.get('x-forwarded-host') ||
            req.headers.get('host') ||
            ''
        )
            .split(',')[0]
            .trim()
            .toLowerCase()
            .replace(/:(?:443|80)$/, '');
        const contentType = (req.headers.get('content-type') || '').toLowerCase();
        const isTrustedSameOriginFetch =
            !effectiveBrowserOrigin &&
            Boolean(reqHost) &&
            ALLOWED_CHECKOUT_HOSTS.has(reqHost) &&
            (secFetchSite === 'same-origin' ||
                secFetchSite === 'same-site' ||
                (secFetchSite === '' && contentType.includes('application/json')));

        if (!effectiveBrowserOrigin || !ALLOWED_CHECKOUT_ORIGINS.has(effectiveBrowserOrigin)) {
            if (!isTrustedSameOriginFetch) {
                return NextResponse.json(
                    { error: 'Same-origin browser session required for checkout.' },
                    { status: 403 }
                );
            }
        }
        const clientIp = extractClientIp(req);
        if (!checkCheckoutRateLimit(clientIp)) {
            return NextResponse.json(
                { error: 'Too many checkout attempts. Please wait a few minutes or call (808) 488-1111.' },
                { status: 429 }
            );
        }

        const body = await req.json().catch(() => null);
        if (!body || typeof body !== 'object') {
            return NextResponse.json({ error: 'Invalid checkout request' }, { status: 400 });
        }

        const {
            items,
            customerEmail,
            fulfillmentMode,
            gaClientId,
            gaSessionId,
            utmSource,
            utmMedium,
            utmCampaign,
            aiSource,
            abVariants,
            previousReservationId,
            cancelOrigin,
        } = body as Record<string, unknown>;

        if (!Array.isArray(items) || items.length === 0 || items.length > 25) {
            return NextResponse.json({ error: 'No items in cart' }, { status: 400 });
        }

        // Aggregate duplicate product IDs and enforce strict integer bounds (1..20)
        const aggregatedById = new Map<number, { id: number; quantity: number; category?: string }>();
        for (const rawItem of items) {
            const productId = Number((rawItem as any)?.id);
            const qty = Number((rawItem as any)?.quantity);
            if (!Number.isInteger(productId) || productId < 1 || !Number.isInteger(qty) || qty < 1 || qty > 20) {
                return NextResponse.json({ error: 'Invalid item quantity or product ID' }, { status: 400 });
            }
            const existing = aggregatedById.get(productId);
            const nextQty = (existing?.quantity || 0) + qty;
            if (nextQty > 20) {
                return NextResponse.json({ error: 'Maximum quantity per model exceeded' }, { status: 400 });
            }
            const safeCategory = sanitizeMetaField((rawItem as any)?.category, 40);
            aggregatedById.set(productId, {
                id: productId,
                quantity: nextQty,
                category: existing?.category || safeCategory,
            });
        }

        const normalizedItems = Array.from(aggregatedById.values());
        const safeFulfillment: 'delivery' | 'pickup' =
            String(fulfillmentMode || '').toLowerCase().trim() === 'delivery' ? 'delivery' : 'pickup';

        const trimmedEmail = typeof customerEmail === 'string' ? customerEmail.trim() : '';
        const safeCustomerEmail =
            trimmedEmail.length <= 254 &&
            /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,24}$/.test(trimmedEmail)
                ? trimmedEmail
                : undefined;

        const safeGaClientId = sanitizeMetaField(gaClientId, 120);
        const safeGaSessionId = sanitizeMetaField(gaSessionId, 120);
        const safeUtmSource = sanitizeMetaField(utmSource, 120);
        const safeUtmMedium = sanitizeMetaField(utmMedium, 120);
        const safeUtmCampaign = sanitizeMetaField(utmCampaign, 120);
        const safeAiSource = sanitizeMetaField(aiSource, 60);
        const rawAbVariants = typeof abVariants === 'string' ? abVariants.trim() : '';
        const safeAbVariants =
            rawAbVariants.length <= 240 &&
            /^[a-z0-9_]{2,40}:[AB](?:,[a-z0-9_]{2,40}:[AB]){0,11}$/.test(rawAbVariants)
                ? rawAbVariants
                : undefined;
        const safeCancelPath = sanitizeCancelOrigin(cancelOrigin);

        // 1. HARD GUARDRAIL: Atomic 30-Min Database Stock Reservation (`SELECT ... FOR UPDATE` prevents simultaneous last-unit oversells & refunds)
        const apiUrl = (process.env.API_INTERNAL_URL || 'http://prod-api:8000').replace(/\/api\/v1\/?$/, '');
        const payload = {
            items: normalizedItems.map((item) => ({
                product_id: item.id,
                requested_quantity: item.quantity,
            })),
            customer_email: safeCustomerEmail || undefined,
            hold_minutes: 30,
        };

        const internalReserveKey = (process.env.REVALIDATE_SECRET || '').trim();
        const internalHeaders: Record<string, string> = {
            'Content-Type': 'application/json',
            ...(clientIp !== 'unknown' ? { 'X-Real-IP': clientIp } : {}),
            ...(internalReserveKey ? { 'X-Internal-Reserve-Key': internalReserveKey } : {}),
        };

        // Release any superseded unpaid hold from the same browser (Safari bfcache swipe-back or Pickup <-> Delivery switch)
        // so a buyer on a 1-unit SKU (e.g. ID 14) never locks themselves out of their own 35-min hold.
        // `check_stripe_unpaid: true` ensures an already-paid Stripe session is NEVER released if its webhook is still in flight.
        const priorHoldCandidates = new Set<string>();
        const cookieHold = extractHoldCookie(req.headers.get('cookie'));
        if (cookieHold) priorHoldCandidates.add(cookieHold);
        if (typeof previousReservationId === 'string' && /^RSV-[A-Z0-9]{4,32}$/i.test(previousReservationId.trim())) {
            priorHoldCandidates.add(previousReservationId.trim().toUpperCase());
        }
        for (const oldRsvId of priorHoldCandidates) {
            try {
                const relRes = await fetch(`${apiUrl}/api/v1/products/release-reservation`, {
                    method: 'POST',
                    headers: internalHeaders,
                    body: JSON.stringify({ reservation_id: oldRsvId, check_stripe_unpaid: true }),
                    cache: 'no-store',
                });
                if (relRes.ok) {
                    const relData = await relRes.json().catch(() => null);
                    const oldCsId = typeof relData?.stripe_session_id === 'string' ? relData.stripe_session_id.trim() : '';
                    if (oldCsId && /^cs_(?:live|test)_/.test(oldCsId)) {
                        await stripe.checkout.sessions.expire(oldCsId).catch(() => {});
                    }
                }
            } catch {
                // Non-blocking superseded hold cleanup
            }
        }

        const reserveRes = await fetch(`${apiUrl}/api/v1/products/reserve`, {
            method: 'POST',
            headers: internalHeaders,
            body: JSON.stringify(payload),
            cache: 'no-store',
        });

        if (reserveRes.status === 409) {
            const conflictData = await reserveRes.json().catch(() => ({}));
            const conflictRes = NextResponse.json(
                { error: 'out_of_stock', code: 'INSUFFICIENT_SELLABLE_STOCK', results: conflictData?.results || [] },
                { status: 409 }
            );
            if (cookieHold) {
                conflictRes.cookies.delete(HOLD_COOKIE_NAME);
            }
            return conflictRes;
        }

        if (!reserveRes.ok) {
            return NextResponse.json({ error: 'Failed to validate inventory' }, { status: 500 });
        }

        const validationData = await reserveRes.json();
        if (!validationData.valid || !validationData.reservation_id) {
            const invalidRes = NextResponse.json({ error: 'out_of_stock' }, { status: 409 });
            if (cookieHold) {
                invalidRes.cookies.delete(HOLD_COOKIE_NAME);
            }
            return invalidRes;
        }
        const reservationId: string = validationData.reservation_id;

        // 2. Canonical Pricing & Server-Resolved Product Images
        const line_items: Stripe.Checkout.SessionCreateParams.LineItem[] = normalizedItems.map((clientItem) => {
            const canonicalItem = validationData.results.find((r: any) => r.product_id === clientItem.id);
            if (!canonicalItem) {
                throw new Error(`Missing canonical validation result for product ${clientItem.id}`);
            }
            const mpn =
                PRODUCT_IDENTIFIERS[canonicalItem.product_id]?.mpn ||
                canonicalItem.name.match(/\(([^)]+)\)/)?.[1] ||
                'N/A';
            const displayName =
                mpn !== 'N/A' && !canonicalItem.name.includes(mpn)
                    ? `${canonicalItem.name} (${mpn})`
                    : canonicalItem.name;

            const serverImages = getProductImages(canonicalItem.product_id).map((img) =>
                img.replace(/\.svg$/i, '.webp')
            );
            const primaryImg = serverImages[0];
            const resolvedImg = primaryImg
                ? primaryImg.startsWith('http')
                    ? primaryImg
                    : `https://www.affordablehome-ac.com${primaryImg}`
                : undefined;

            const rawBasePrice = Number((canonicalItem as any).original_price ?? canonicalItem.price);
            const rawPromoPrice = Number((canonicalItem as any).promo_price);
            const effectiveUnitPrice = Number.isFinite(rawPromoPrice) && rawPromoPrice > 0 && rawPromoPrice < rawBasePrice
                ? rawPromoPrice
                : rawBasePrice;

            const isRebateEligible = QUALIFYING_REBATE_PRODUCT_IDS.has(Number(canonicalItem.product_id));
            const rebateClause = isRebateEligible
                ? clientItem.quantity > 1
                    ? `$${45 * clientItem.quantity} Hawaii Energy Mail-In Rebate Eligible ($45 x ${clientItem.quantity} Units)`
                    : '$45 Hawaii Energy Mail-In Rebate Eligible'
                : null;
            const itemCheckoutDescription =
                safeFulfillment === 'delivery'
                    ? rebateClause
                        ? `Brand-New Factory-Sealed • $50 Oahu Residential Delivery • ${rebateClause} • Full Warranty`
                        : 'Brand-New Factory-Sealed • $50 Oahu Residential Delivery • Full Manufacturer Warranty'
                    : rebateClause
                        ? `Brand-New Factory-Sealed • Free Waipahu Pickup (94-150 Leoleo St #203) • ${rebateClause} • Full Warranty`
                        : 'Brand-New Factory-Sealed • Free Waipahu Pickup (94-150 Leoleo St #203) • Full Manufacturer Warranty';

            return {
                price_data: {
                    currency: 'usd',
                    product_data: {
                        name: displayName,
                        description: itemCheckoutDescription,
                        images: resolvedImg ? [resolvedImg] : undefined,
                        metadata: {
                            product_id: canonicalItem.product_id.toString(),
                            model_number: mpn,
                            category: clientItem.category || 'WINDOW_AC',
                        },
                    },
                    unit_amount: Math.round(effectiveUnitPrice * 100),
                },
                quantity: clientItem.quantity,
            };
        });

        // 3. ADD DELIVERY FEE IF SELECTED
        if (safeFulfillment === 'delivery') {
            line_items.push({
                price_data: {
                    currency: 'usd',
                    product_data: {
                        name: 'Oahu Flat-Rate Residential Delivery ($50)',
                        description:
                            'Flat rate delivery to residential zones (excluding North Shore/Waianae/Waikiki/Waimanalo)',
                    },
                    unit_amount: 5000, // $50.00
                },
                quantity: 1,
            });
        }

        // 4. CALCULATE HAWAII STATE TAX (4.712%)
        const subtotalCents = line_items.reduce(
            (acc, item) => acc + (item.price_data?.unit_amount ?? 0) * (item.quantity ?? 1),
            0
        );
        const taxAmountCents = Math.round(subtotalCents * 0.04712);

        if (taxAmountCents > 0) {
            line_items.push({
                price_data: {
                    currency: 'usd',
                    product_data: {
                        name: 'Hawaii State Tax (4.712%)',
                        description: 'General Excise Tax (GET)',
                    },
                    unit_amount: taxAmountCents,
                },
                quantity: 1,
            });
        }

        // 5. Strict origin allowlist resolution (prevents open redirect / session_id leak)
        const hostFallbackOrigin =
            reqHost && ALLOWED_CHECKOUT_HOSTS.has(reqHost)
                ? `${reqHost.startsWith('localhost') || reqHost.startsWith('127.0.0.1') ? 'http' : 'https'}://${reqHost}`
                : null;
        const origin = resolveTrustedOrigin(effectiveBrowserOrigin || hostFallbackOrigin);
        const expiresAt = Math.floor(Date.now() / 1000) + 31 * 60; // 31-min window matching atomic DB soft-hold (Stripe min is 30m)

        const itemsSummary = normalizedItems
            .map((it) => `${it.id}:${it.quantity}`)
            .join(',')
            .slice(0, 200);
        const sharedTrackingMeta: Record<string, string> = {
            reservation_id: reservationId,
            items_summary: itemsSummary,
            ...(safeGaClientId ? { ga_client_id: safeGaClientId } : {}),
            ...(safeGaSessionId ? { ga_session_id: safeGaSessionId } : {}),
            ...(safeUtmSource ? { utm_source: safeUtmSource } : {}),
            ...(safeUtmMedium ? { utm_medium: safeUtmMedium } : {}),
            ...(safeUtmCampaign ? { utm_campaign: safeUtmCampaign } : {}),
            ...(safeAiSource ? { discovery_source: safeAiSource } : {}),
            ...(safeAbVariants ? { ab_variants: safeAbVariants } : {}),
        };

        const isDelivery = safeFulfillment === 'delivery';
        const primaryModelParam = normalizedItems[0]?.id ? `&sku=${normalizedItems[0].id}` : '';
        const primaryQtyParam = normalizedItems[0]?.quantity ? `&qty=${normalizedItems[0].quantity}` : '';
        const multiItemsParam = itemsSummary ? `&items=${encodeURIComponent(itemsSummary)}` : '';
        const releaseParam = `&release_hold=${encodeURIComponent(reservationId)}`;
        const fulfillmentParam = `&fulfillment=${encodeURIComponent(safeFulfillment)}`;
        const piItemLabels = line_items
            .filter((li) => Boolean((li.price_data?.product_data as any)?.metadata?.product_id))
            .map((li) => `${li.quantity || 1}x ${(li.price_data?.product_data as any)?.name || 'Window AC'}`)
            .join(', ');
        const piDescription = `Affordable Home A/C (${isDelivery ? 'Oahu Delivery' : 'Waipahu Door #203 Pickup'}): ${piItemLabels || 'Window AC Order'}`.slice(0, 350);

        let session: Stripe.Checkout.Session;
        try {
            session = await stripe.checkout.sessions.create({
                mode: 'payment',
                customer_creation: 'always',
                payment_method_types: ['card'], // Hard-locks 2.9% + $0.30 US Cards, Apple Pay & Google Pay; blocks 5.99% Link/BNPL
                line_items,
                expires_at: expiresAt,
                after_expiration: {
                    recovery: {
                        enabled: true,
                    },
                },
                payment_method_options: {
                    card: {
                        request_three_d_secure: 'automatic',
                    },
                },
                custom_fields: [
                    {
                        key: 'install_estimate',
                        label: {
                            type: 'custom',
                            custom: 'Need a $0 Oahu Installation Estimate? (Optional)',
                        },
                        type: 'dropdown',
                        optional: true,
                        dropdown: {
                            options: [
                                { label: 'Unit Only — No Install Needed', value: 'unit_only' },
                                { label: 'Yes — Window / Jalousie Install ($0 Est.)', value: 'window_jalousie_install' },
                                { label: 'Yes — 26" Condo Wall Sleeve ($0 Est.)', value: 'condo_wall_sleeve_install' },
                            ],
                        },
                    },
                ],
                ...(safeCustomerEmail && { customer_email: safeCustomerEmail }),
                payment_intent_data: {
                    description: piDescription,
                    ...(safeCustomerEmail && { receipt_email: safeCustomerEmail }),
                    metadata: {
                        fulfillment_mode: safeFulfillment,
                        ...(safeCustomerEmail && { customer_email: safeCustomerEmail }),
                        source: 'web_checkout_v2',
                        ...sharedTrackingMeta,
                    },
                },
                success_url: `${origin}/checkout?success=true&fulfillment=${encodeURIComponent(safeFulfillment)}&session_id={CHECKOUT_SESSION_ID}`,
                cancel_url: `${origin}${safeCancelPath}?canceled=true${releaseParam}${primaryModelParam}${primaryQtyParam}${multiItemsParam}${fulfillmentParam}`,
                ...(isDelivery && {
                    shipping_address_collection: {
                        allowed_countries: ['US'],
                    },
                }),
                custom_text: {
                    ...(isDelivery && {
                        shipping_address: {
                            message:
                                'Oahu Residential Delivery ($50.00 Flat Rate Included): Enter your Oahu street address above (excludes Waikiki, Kahaluu, North Shore/Kahuku, Waianae Coast & Waimanalo — use Free Waipahu Pickup for those areas; Oahu only, no neighbor-island shipping). Our Waipahu coordinator calls during office hours (next morning 8am HST for evening orders) to confirm your delivery window.',
                        },
                    }),
                    submit: {
                        message: isDelivery
                            ? 'Brand-New Factory-Sealed Unit • Full 1-Yr LG / 2-Yr GE Warranty • $0 Hidden Fees • Our Waipahu desk calls during office hours (next morning 8am HST for evening orders) to confirm delivery • (808) 488-1111.'
                            : 'FREE WAIPAHU PICKUP (94-150 Leoleo St #203): Same-day pickup available Mon–Fri by appointment — evening orders lock stock tonight for next-morning 8am HST callback & 5-min loading. Brand-New Factory-Sealed • (808) 488-1111.',
                    },
                },
                phone_number_collection: {
                    enabled: true,
                },
                metadata: {
                    source: 'web_checkout',
                    fulfillment_mode: safeFulfillment,
                    ...sharedTrackingMeta,
                },
                billing_address_collection: 'auto',
            });
        } catch (stripeErr) {
            await fetch(`${apiUrl}/api/v1/products/release-reservation`, {
                method: 'POST',
                headers: internalHeaders,
                body: JSON.stringify({ reservation_id: reservationId }),
            }).catch(() => {});
            throw stripeErr;
        }

        let boundOk = false;
        for (let attempt = 0; attempt < 2; attempt += 1) {
            try {
                const bindRes = await fetch(`${apiUrl}/api/v1/products/bind-reservation`, {
                    method: 'POST',
                    headers: internalHeaders,
                    body: JSON.stringify({ reservation_id: reservationId, stripe_session_id: session.id }),
                    cache: 'no-store',
                });
                if (bindRes.ok) {
                    boundOk = true;
                    break;
                }
            } catch {
                // Retry once below
            }
            if (attempt === 0) {
                await new Promise((resolve) => setTimeout(resolve, 150));
            }
        }
        if (!boundOk) {
            console.error('[Checkout] Warning: bind-reservation did not confirm after 2 attempts:', reservationId);
        }

        console.log('Checkout Session Created:', { id: session.id, fulfillment: safeFulfillment });
        const jsonRes = NextResponse.json({ sessionId: session.id, url: session.url, reservationId });
        jsonRes.cookies.set(HOLD_COOKIE_NAME, reservationId, {
            httpOnly: true,
            sameSite: 'lax',
            secure: process.env.NODE_ENV === 'production',
            path: '/',
            maxAge: 2100,
        });
        return jsonRes;
    } catch (err: any) {
        console.error('Stripe Checkout Error:', err?.message || 'Unknown error');
        return NextResponse.json(
            { error: 'Unable to initialize checkout session. Please try again or call (808) 488-1111.' },
            { status: 500 }
        );
    }
}
