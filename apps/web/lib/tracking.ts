import { PRODUCT_IDENTIFIERS } from './product-identifiers';
import { safeStorage } from './safe-storage';
import { getActiveAbVariantsString } from './ab-testing';

const AI_SOURCE_STORAGE_KEY = 'ahac_ai_discovery_source';

const CRAWLER_UA_RE =
    /(?:bot|crawler|spider|slurp|meta-webindexer|facebookexternalhit|bingpreview|bytespider|gptbot|claudebot|perplexitybot|applebot|amazonbot|genericwebcrawler|ahac-audit|headlesschrome|playwright|puppeteer|lighthouse|storebot-google|google-inspectiontool|adsbot-google|oai-searchbot|chatgpt-user|sweekly|sitecheck|uptime|sentinel|pingdom|gtmetrix|pagespeed|statuscake|datadog|newrelic|contactfinder|companiescollector|domaincontactextractor|taloncontactresearch|businessdirectoryreader|nationalliquidityextractor|buckingham-intelligence|seojuice)/i;

export function isAutomatedCrawlerBrowser(): boolean {
    if (typeof navigator === 'undefined') return false;
    return CRAWLER_UA_RE.test(navigator.userAgent || '');
}

const AI_ENGINE_PATTERNS: Array<{ engine: string; match: RegExp }> = [
    { engine: 'chatgpt', match: /(chatgpt\.com|chat\.openai\.com|openai\.com)/i },
    { engine: 'perplexity', match: /perplexity\.ai/i },
    { engine: 'claude', match: /(claude\.ai|anthropic\.com)/i },
    { engine: 'gemini', match: /(gemini\.google\.com|bard\.google\.com)/i },
    { engine: 'copilot', match: /(copilot\.microsoft\.com|edgeservices\.bing\.com)/i },
    { engine: 'you_ai', match: /you\.com/i },
    { engine: 'meta_ai', match: /meta\.ai/i },
];

export function detectAndPersistAiSearchSource(): { engine: string; isNewSessionAttribution: boolean } | null {
    if (typeof window === 'undefined') return null;
    try {
        const existingSession = safeStorage.getItem(AI_SOURCE_STORAGE_KEY, 'session');
        const utmTs = Number(safeStorage.getItem('utm_ts', 'local') || '0');
        const isLocalFresh = !utmTs || Date.now() - utmTs < 30 * 24 * 60 * 60 * 1000;
        const existingLocal = isLocalFresh ? safeStorage.getItem(AI_SOURCE_STORAGE_KEY, 'local') : null;
        const existing = existingSession || existingLocal;
        const params = new URLSearchParams(window.location.search || '');
        const utmSource = params.get('utm_source') || params.get('ref') || '';
        const referrer = typeof document !== 'undefined' ? document.referrer || '' : '';
        const persistedUtmSource = isLocalFresh ? safeStorage.getItem('utm_source', 'local') || '' : '';
        const combined = `${utmSource} ${referrer} ${persistedUtmSource}`.trim();

        for (const { engine, match } of AI_ENGINE_PATTERNS) {
            if (match.test(combined)) {
                const isNew = existingSession !== engine;
                safeStorage.setItem(AI_SOURCE_STORAGE_KEY, engine, 'session');
                safeStorage.setItem(AI_SOURCE_STORAGE_KEY, engine, 'local');
                return { engine, isNewSessionAttribution: isNew };
            }
        }

        if (existing) {
            if (!existingSession) {
                safeStorage.setItem(AI_SOURCE_STORAGE_KEY, existing, 'session');
            }
            return { engine: existing, isNewSessionAttribution: false };
        }
    } catch {
        // Ignore storage/URL parsing errors on strict browsers
    }
    return null;
}

export function getActiveAiSearchSource(): string | undefined {
    const detected = detectAndPersistAiSearchSource();
    return detected?.engine;
}

/**
 * Telemetry and Funnel Analytics tracking for AHAC.
 * Pushes events to Google Tag Manager (dataLayer), GA4 (gtag),
 * Google Tag (GT-PLTZM3FV), and dispatches beacon events to the Dev OS analytics stream.
 */

export interface FunnelEventParams {
    category?: string;
    action?: string;
    label?: string;
    value?: number;
    units?: number;
    tier?: string;
    brand?: string;
    step?: number | string;
    btu_range?: string;
    severity?: string;
    [key: string]: any;
}

export interface Ga4EcommerceItem {
    item_id: string;
    item_name: string;
    item_brand: string;
    item_variant?: string;
    item_category: string;
    price: number;
    quantity: number;
    index?: number;
}

export interface Ga4SessionIdentifiers {
    gaClientId: string | null;
    gaSessionId: string | null;
}

/**
 * Extracts normalized GA4 Measurement Protocol identifiers from browser cookies:
 * - `_ga`: strips `GA1.x.` prefix -> `"123456789.1700000000"`
 * - `_ga_*`: extracts numeric `session_id` from `GS1.1.<sid>....` or `GS2.1.s<sid>$...`
 */
export function extractGa4SessionIdentifiers(): Ga4SessionIdentifiers {
    if (typeof document === 'undefined') {
        return { gaClientId: null, gaSessionId: null };
    }
    try {
        const cookieStr = `; ${document.cookie}`;
        const gaParts = cookieStr.split('; _ga=');
        const rawGa = gaParts.length === 2 ? gaParts.pop()?.split(';').shift() || null : null;
        let gaClientId: string | null = rawGa;
        if (rawGa) {
            const segments = rawGa.split('.');
            if (segments.length >= 4 && segments[0].startsWith('GA')) {
                gaClientId = segments.slice(-2).join('.');
            }
        }

        let gaSessionId: string | null = null;
        const primaryGaCookiePrefix = '_ga_MYJZTZFXQV=';
        const cookies = document.cookie.split(';').map((c) => c.trim());
        const orderedGaCookies = [
            ...cookies.filter((c) => c.startsWith(primaryGaCookiePrefix)),
            ...cookies.filter((c) => c.startsWith('_ga_') && !c.startsWith(primaryGaCookiePrefix)),
        ];
        for (const trimmed of orderedGaCookies) {
            const rawVal = trimmed.split('=').slice(1).join('=');
            if (!rawVal) continue;
            if (rawVal.startsWith('GS2.')) {
                const sMatch = rawVal.match(/(?:^|[.$])s(\d+)(?:$|[.$])/);
                gaSessionId = sMatch ? sMatch[1] : null;
            } else if (rawVal.startsWith('GS1.')) {
                const parts = rawVal.split('.');
                gaSessionId = parts.length >= 3 && /^\d+$/.test(parts[2]) ? parts[2] : null;
            } else if (/^\d+$/.test(rawVal)) {
                gaSessionId = rawVal;
            }
            if (gaSessionId) break;
        }

        return { gaClientId, gaSessionId };
    } catch {
        return { gaClientId: null, gaSessionId: null };
    }
}

export function buildGa4EcommerceItem(
    product: { id: number | string; name: string; price: number; promo_price?: number | null; subcategory?: string | null },
    quantity = 1,
    index?: number,
    activePriceOverride?: number
): Ga4EcommerceItem {
    const numId = Number(product.id);
    const ident = PRODUCT_IDENTIFIERS[numId];
    const brand = ident?.brand === 'GE' ? 'GE Appliances' : (ident?.brand || (product.name?.startsWith('GE') ? 'GE Appliances' : 'LG'));
    const variant = ident?.mpn || undefined;
    const price = typeof activePriceOverride === 'number' ? activePriceOverride : Number(product.price || 0);
    const category = numId === 16 ? 'Air Conditioner Wall Sleeves' : 'Window Air Conditioners';

    return {
        item_id: String(product.id),
        item_name: product.name,
        item_brand: brand,
        ...(variant ? { item_variant: variant } : {}),
        item_category: category,
        price,
        quantity,
        ...(typeof index === 'number' ? { index } : {}),
    };
}

export function trackEcommerceEvent(
    eventName:
        | 'view_item_list'
        | 'select_item'
        | 'view_item'
        | 'add_to_cart'
        | 'remove_from_cart'
        | 'view_cart'
        | 'begin_checkout'
        | 'add_shipping_info'
        | 'purchase',
    ecommercePayload: {
        currency?: string;
        value?: number;
        transaction_id?: string;
        tax?: number;
        shipping?: number;
        shipping_tier?: string;
        item_list_id?: string;
        item_list_name?: string;
        ab_variants?: string;
        items: Ga4EcommerceItem[];
    }
): void {
    if (typeof window === 'undefined') return;

    try {
        const aiSource = getActiveAiSearchSource();
        const abVariants = getActiveAbVariantsString() || ecommercePayload.ab_variants || '';
        const normalizedPayload = {
            currency: 'USD',
            ...(aiSource ? { ai_discovery_source: aiSource } : {}),
            ...(abVariants ? { ab_variants: abVariants } : {}),
            ...ecommercePayload,
        };

        // 1. Official Google GTM GA4 Ecommerce reset + push
        (window as any).dataLayer = (window as any).dataLayer || [];
        (window as any).dataLayer.push({ ecommerce: null });
        (window as any).dataLayer.push({
            event: eventName,
            ecommerce: normalizedPayload,
        });

        // 2. Direct GA4 (G-MYJZTZFXQV) & Google Tag (GT-PLTZM3FV) gtag dispatch
        if (typeof (window as any).gtag === 'function') {
            (window as any).gtag('event', eventName, normalizedPayload);
        }

        // 3. Dev OS Live Telemetry Stream (skip automated search/social crawlers)
        if (!isAutomatedCrawlerBrowser()) {
            const eventData = JSON.stringify({
                event_name: eventName,
                payload: normalizedPayload,
                path: window.location.pathname,
                timestamp: new Date().toISOString(),
            });

            const beaconQueued = navigator.sendBeacon
                ? navigator.sendBeacon('/api/v1/dev-os/analytics/event', new Blob([eventData], { type: 'application/json' }))
                : false;
            if (!beaconQueued) {
                fetch('/api/v1/dev-os/analytics/event', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: eventData,
                    keepalive: true,
                }).catch(() => {});
            }
        }
    } catch {
        // Never allow telemetry errors to disrupt customer checkout
    }
}

const GA_PII_KEYS = new Set([
    'full_name',
    'first_name',
    'last_name',
    'name',
    'phone',
    'email',
    'address',
]);

let lastClickToCallTs = 0;

function sanitizeAnalyticsParams(params: FunnelEventParams): FunnelEventParams {
    const clean: FunnelEventParams = {};
    for (const [k, v] of Object.entries(params)) {
        const keyLower = k.toLowerCase();
        if (keyLower === 'phone_number') {
            // Allow only the public business hotline in analytics; strip any private customer phone numbers
            const digits = String(v ?? '').replace(/\D/g, '');
            if (digits === '8084881111' || digits === '18084881111') {
                clean[k] = '808-488-1111';
            }
            continue;
        }
        if (!GA_PII_KEYS.has(keyLower) && v !== undefined) {
            clean[k] = v;
        }
    }
    return clean;
}

export function trackFunnelEvent(eventName: string, params: FunnelEventParams = {}): void {
    if (typeof window === 'undefined') return;

    try {
        const timestamp = Date.now();
        if (eventName === 'click_to_call') {
            if (timestamp - lastClickToCallTs < 400) {
                return;
            }
            lastClickToCallTs = timestamp;
        }

        const aiSource = getActiveAiSearchSource();
        const abVariants = eventName === 'ab_impression' ? '' : getActiveAbVariantsString();
        const safeParams = sanitizeAnalyticsParams({
            ...(aiSource ? { ai_discovery_source: aiSource } : {}),
            ...(abVariants ? { ab_variants: abVariants } : {}),
            ...params,
        });
        const payload = {
            event: eventName,
            ...safeParams,
            timestamp,
            page_path: window.location.pathname,
            page_title: document.title,
        };

        // 1. Google Tag Manager (GTM dataLayer)
        (window as any).dataLayer = (window as any).dataLayer || [];
        (window as any).dataLayer.push(payload);

        // 2. Google Analytics 4 (gtag)
        if (typeof (window as any).gtag === 'function') {
            (window as any).gtag('event', eventName, safeParams);
        }

        // 3. Dev OS Live Telemetry Stream (fire-and-forget beacon; skip automated search/social crawlers)
        if (!isAutomatedCrawlerBrowser()) {
            const eventData = JSON.stringify({
                event_name: eventName,
                payload: safeParams,
                path: window.location.pathname,
                timestamp: new Date().toISOString(),
            });

            const funnelBeaconQueued = navigator.sendBeacon
                ? navigator.sendBeacon('/api/v1/dev-os/analytics/event', new Blob([eventData], { type: 'application/json' }))
                : false;
            if (!funnelBeaconQueued) {
                fetch('/api/v1/dev-os/analytics/event', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: eventData,
                    keepalive: true,
                }).catch(() => {
                    // Non-blocking, silence failures in dev/offline
                });
            }
        }

        if (process.env.NODE_ENV === 'development') {
            console.log(`[Telemetry] ${eventName}`, safeParams);
        }
    } catch (err) {
        // Silently prevent any analytics failure from blocking user experience
    }
}

function stripProtocolForSafeLeadTag(val: string | null | undefined, maxLen = 80): string {
    if (!val) return '';
    return String(val)
        .replace(/https?:\/\//gi, '')
        .replace(/[\r\n|[\]]/g, ' ')
        .trim()
        .slice(0, maxLen);
}

/**
 * Appends compact, zero-URL-scheme marketing & AI-referral attribution context to lead/preorder notes
 * without ever emitting `http://` or `https://` (so backend spam URL filters never trigger).
 */
export function appendLeadAttribution(baseNotes: string, maxLength = 3900): string {
    const cleanBase = (baseNotes || '').trim();
    if (typeof window === 'undefined') return cleanBase.slice(0, maxLength);
    try {
        if (cleanBase.includes('[Attribution:')) return cleanBase.slice(0, maxLength);
        const page = stripProtocolForSafeLeadTag(window.location.pathname || '/', 90);
        const landing = stripProtocolForSafeLeadTag(safeStorage.getItem('ahac_landing_page', 'session'), 90);
        const src = stripProtocolForSafeLeadTag(
            safeStorage.getItem('utm_source', 'session') || safeStorage.getItem('utm_source', 'local'),
            60
        );
        const med = stripProtocolForSafeLeadTag(
            safeStorage.getItem('utm_medium', 'session') || safeStorage.getItem('utm_medium', 'local'),
            40
        );
        const camp = stripProtocolForSafeLeadTag(
            safeStorage.getItem('utm_campaign', 'session') || safeStorage.getItem('utm_campaign', 'local'),
            60
        );
        const ai = stripProtocolForSafeLeadTag(getActiveAiSearchSource(), 32);
        const click = stripProtocolForSafeLeadTag(
            safeStorage.getItem('ahac_click_id', 'session') || safeStorage.getItem('ahac_click_id', 'local'),
            90
        );
        const ab = stripProtocolForSafeLeadTag(getActiveAbVariantsString(), 180);

        const parts: string[] = [];
        if (page) parts.push(`page=${page}`);
        if (landing && landing !== page) parts.push(`lp=${landing}`);
        if (src) parts.push(`src=${src}`);
        if (med) parts.push(`med=${med}`);
        if (camp) parts.push(`camp=${camp}`);
        if (ai) parts.push(`ai=${ai}`);
        if (click) parts.push(`click=${click}`);
        if (ab) parts.push(`ab=${ab}`);
        if (parts.length === 0) return cleanBase.slice(0, maxLength);

        const tag = `[Attribution: ${parts.join(' | ')}]`;
        if (!cleanBase) return tag.slice(0, maxLength);
        const budget = Math.max(0, maxLength - tag.length - 3);
        const clippedBase = cleanBase.length > budget ? cleanBase.slice(0, budget).trimEnd() : cleanBase;
        return clippedBase ? `${clippedBase} | ${tag}` : tag.slice(0, maxLength);
    } catch {
        return cleanBase.slice(0, maxLength);
    }
}
