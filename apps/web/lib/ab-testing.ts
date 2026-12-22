'use client';

import { useEffect, useState } from 'react';
import { safeStorage } from './safe-storage';
import { isAutomatedCrawlerBrowser, trackFunnelEvent } from './tracking';

export type AbVariant = 'A' | 'B';

export type AbExperimentId =
    | 'exp_home_hero_cta'
    | 'exp_card_express_cta'
    | 'exp_pdp_buybox_cta'
    | 'exp_lead_cta_copy'
    | 'exp_mobile_sticky_dock'
    | 'exp_quickshop_fulfillment';

export interface AbExperimentMeta {
    id: AbExperimentId;
    name: string;
    surface: string;
    controlSummary: string;
    challengerSummary: string;
}

export const AB_EXPERIMENTS: Record<AbExperimentId, AbExperimentMeta> = {
    exp_home_hero_cta: {
        id: 'exp_home_hero_cta',
        name: 'Homepage Hero Framing & Primary CTAs',
        surface: '/ (Section1HeroHomeV2)',
        controlSummary: 'In-Stock Waipahu Availability + Request $0 Free Estimate',
        challengerSummary: 'Cut HECO Bills up to 40% + $45 Rebate + Hold Unit ($0) or Install Quote',
    },
    exp_card_express_cta: {
        id: 'exp_card_express_cta',
        name: 'Product Card Primary Buy CTA & Rebate Caption',
        surface: '/shop, HomeFeaturedInventory & WindowAcQuickShop (80+ routes)',
        controlSummary: 'Express Pickup ($0) + Net After $45 HECO Rebate',
        challengerSummary: 'Explicit Unit Price ($0 Pickup) + Monthly HECO Savings Context',
    },
    exp_pdp_buybox_cta: {
        id: 'exp_pdp_buybox_cta',
        name: 'PDP Frame-1 & Main Buy-Box Fulfillment Lock Framing',
        surface: '/shop/[slug] (16 PDPs)',
        controlSummary: 'Express Pay • Apple Pay / Card + Hold / $0 Install Est.',
        challengerSummary: 'Mode-Specific Order Waipahu Pickup ($0) / $50 Delivery + Hold Unit ($0) / Fit Check',
    },
    exp_lead_cta_copy: {
        id: 'exp_lead_cta_copy',
        name: 'QuickEstimateCapture Submit CTA & Reassurance Copy',
        surface: 'QuickEstimateCapture (110+ routes)',
        controlSummary: 'Request $0 Free Estimate Callback',
        challengerSummary: 'Get My $0 Oahu Quote / Hold Unit → + Waipahu Desk Fit/Stock Check',
    },
    exp_mobile_sticky_dock: {
        id: 'exp_mobile_sticky_dock',
        name: 'Global Mobile Sticky Thumb-Zone Dock Framing',
        surface: 'MobileStickyBottomBar (100+ routes)',
        controlSummary: 'Shop $395+ | Free $0 Estimate',
        challengerSummary: 'In-Stock $395+ | $0 Quote / Hold',
    },
    exp_quickshop_fulfillment: {
        id: 'exp_quickshop_fulfillment',
        name: 'QuickShop & Calculator Pickup vs. $50 Delivery Framing',
        surface: 'WindowAcQuickShop, LocalizedSEOBody & ACSelectorWizard (80+ routes)',
        controlSummary: 'Free Waipahu Pickup ($0) Primary + $50 Delivery Toggle Pill',
        challengerSummary: 'Dual-Choice Pickup ($0) / $50 Curbside Delivery Pill + Covered-Town Reassurance',
    },
};

const AB_STATE_STORAGE_KEY = 'ahac_ab_state_v1';
const AB_URL_OVERRIDES_SESSION_KEY = 'ahac_ab_url_overrides_v1';
const AB_EXPOSED_SESSION_KEY = 'ahac_ab_exposed_v1';
const AB_EXPOSED_LOCAL_KEY = 'ahac_ab_exposed_local_v1';
const AB_EXPOSED_LOCAL_TTL_MS = 2 * 60 * 60 * 1000;
const AB_REMOTE_CACHE_SESSION_KEY = 'ahac_ab_remote_cfg_v1';
const AB_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const AB_REMOTE_CACHE_TTL_MS = 5 * 60 * 1000;
const AB_VARIANTS_FORMAT_RE = /^[a-z0-9_]{2,40}:[AB](?:,[a-z0-9_]{2,40}:[AB]){0,11}$/;

interface PersistedAbState {
    vid: string;
    ts: number;
    assignments: Record<string, AbVariant>;
}

let remoteOverridesMemory: Record<string, AbVariant> | null = null;
let remoteOverridesPromise: Promise<Record<string, AbVariant>> | null = null;

/**
 * Deterministic 32-bit unsigned FNV-1a hash for sticky 50/50 variant assignment.
 */
export function fnv1a32(input: string): number {
    let hash = 0x811c9dc5;
    for (let i = 0; i < input.length; i += 1) {
        hash ^= input.charCodeAt(i);
        hash = Math.imul(hash, 0x01000193);
    }
    return hash >>> 0;
}

function generateVisitorId(): string {
    const rand = Math.random().toString(36).slice(2, 10);
    const ts = Date.now().toString(36);
    return `v1_${ts}_${rand}`;
}

function loadOrInitPersistedState(): PersistedAbState {
    const now = Date.now();
    try {
        const raw = safeStorage.getItem(AB_STATE_STORAGE_KEY, 'local') || safeStorage.getItem(AB_STATE_STORAGE_KEY, 'session');
        if (raw) {
            const parsed = JSON.parse(raw) as PersistedAbState;
            if (parsed && typeof parsed.vid === 'string' && parsed.vid.length >= 6 && now - Number(parsed.ts || 0) < AB_TTL_MS) {
                return {
                    vid: parsed.vid,
                    ts: Number(parsed.ts || now),
                    assignments: parsed.assignments && typeof parsed.assignments === 'object' ? parsed.assignments : {},
                };
            }
        }
    } catch {
        // Fall through to fresh initialization
    }
    const fresh: PersistedAbState = {
        vid: generateVisitorId(),
        ts: now,
        assignments: {},
    };
    try {
        const serialized = JSON.stringify(fresh);
        safeStorage.setItem(AB_STATE_STORAGE_KEY, serialized, 'local');
        safeStorage.setItem(AB_STATE_STORAGE_KEY, serialized, 'session');
    } catch {
        // Ignore storage write errors on strict privacy browsers
    }
    return fresh;
}

function readUrlAbOverrides(): Record<string, AbVariant> {
    if (typeof window === 'undefined') return {};
    const out: Record<string, AbVariant> = {};
    try {
        const cachedRaw = safeStorage.getItem(AB_URL_OVERRIDES_SESSION_KEY, 'session');
        if (cachedRaw) {
            const parsed = JSON.parse(cachedRaw) as Record<string, string>;
            for (const [k, v] of Object.entries(parsed || {})) {
                if ((v === 'A' || v === 'B') && k in AB_EXPERIMENTS) {
                    out[k] = v;
                }
            }
        }
        const params = new URLSearchParams(window.location.search || '');
        let updated = false;
        const compact = params.get('ab');
        if (compact) {
            for (const pair of compact.split(',')) {
                const [rawId, rawVar] = pair.split(':').map((s) => s.trim());
                const upper = (rawVar || '').toUpperCase();
                if (rawId && rawId in AB_EXPERIMENTS && (upper === 'A' || upper === 'B')) {
                    out[rawId] = upper as AbVariant;
                    updated = true;
                }
            }
        }
        params.forEach((val, key) => {
            if (key.startsWith('ab_')) {
                const candidate = key.slice(3);
                const resolvedId = candidate in AB_EXPERIMENTS ? candidate : key in AB_EXPERIMENTS ? key : null;
                const upper = (val || '').trim().toUpperCase();
                if (resolvedId && (upper === 'A' || upper === 'B')) {
                    out[resolvedId] = upper as AbVariant;
                    updated = true;
                }
            }
        });
        if (updated) {
            safeStorage.setItem(AB_URL_OVERRIDES_SESSION_KEY, JSON.stringify(out), 'session');
        }
    } catch {
        // Ignore malformed query params
    }
    return out;
}

async function fetchRemoteAbOverrides(): Promise<Record<string, AbVariant>> {
    if (typeof window === 'undefined' || isAutomatedCrawlerBrowser()) return {};
    if (remoteOverridesMemory) return remoteOverridesMemory;

    try {
        const cachedRaw = safeStorage.getItem(AB_REMOTE_CACHE_SESSION_KEY, 'session');
        if (cachedRaw) {
            const parsed = JSON.parse(cachedRaw) as { ts: number; overrides: Record<string, AbVariant> };
            if (parsed && Date.now() - Number(parsed.ts || 0) < AB_REMOTE_CACHE_TTL_MS && parsed.overrides) {
                remoteOverridesMemory = parsed.overrides;
                return parsed.overrides;
            }
        }
    } catch {
        // Ignore cache parse error
    }

    if (remoteOverridesPromise) return remoteOverridesPromise;

    remoteOverridesPromise = (async () => {
        const cleaned: Record<string, AbVariant> = {};
        try {
            const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
            const timer = ctrl ? window.setTimeout(() => ctrl.abort(), 1500) : null;
            const res = await fetch('/api/v1/dev-os/ab-config', {
                method: 'GET',
                cache: 'no-store',
                ...(ctrl ? { signal: ctrl.signal } : {}),
            });
            if (timer) window.clearTimeout(timer);
            if (res.ok) {
                const data = await res.json();
                const rawOverrides = data?.overrides;
                if (rawOverrides && typeof rawOverrides === 'object') {
                    for (const [k, v] of Object.entries(rawOverrides)) {
                        if (k in AB_EXPERIMENTS && (v === 'A' || v === 'B')) {
                            cleaned[k] = v;
                        }
                    }
                }
            }
        } catch {
            // Silent 0ms fallback to local 50/50 split if offline
        }
        remoteOverridesMemory = cleaned;
        try {
            safeStorage.setItem(
                AB_REMOTE_CACHE_SESSION_KEY,
                JSON.stringify({ ts: Date.now(), overrides: cleaned }),
                'session'
            );
        } catch {
            // Ignore storage errors
        }
        return cleaned;
    })();

    return remoteOverridesPromise;
}

export function resolveLocalAbVariant(experimentId: AbExperimentId): AbVariant {
    if (typeof window === 'undefined' || isAutomatedCrawlerBrowser()) {
        return 'A';
    }
    const urlOverrides = readUrlAbOverrides();
    if (urlOverrides[experimentId]) {
        return urlOverrides[experimentId];
    }
    if (remoteOverridesMemory && remoteOverridesMemory[experimentId]) {
        return remoteOverridesMemory[experimentId];
    }
    const state = loadOrInitPersistedState();
    const existing = state.assignments[experimentId];
    if (existing === 'A' || existing === 'B') {
        return existing;
    }
    const assigned: AbVariant = fnv1a32(`${state.vid}:${experimentId}`) % 2 === 0 ? 'A' : 'B';
    state.assignments[experimentId] = assigned;
    try {
        const serialized = JSON.stringify(state);
        safeStorage.setItem(AB_STATE_STORAGE_KEY, serialized, 'local');
        safeStorage.setItem(AB_STATE_STORAGE_KEY, serialized, 'session');
    } catch {
        // Ignore storage write errors
    }
    return assigned;
}

function seedExposedVariantMap(experimentId: AbExperimentId, variant: AbVariant): void {
    if (typeof window === 'undefined' || isAutomatedCrawlerBrowser()) return;
    try {
        const rawExposed = safeStorage.getItem(AB_EXPOSED_SESSION_KEY, 'session');
        const exposedMap: Record<string, AbVariant> = rawExposed ? JSON.parse(rawExposed) : {};
        exposedMap[experimentId] = variant;
        safeStorage.setItem(AB_EXPOSED_SESSION_KEY, JSON.stringify(exposedMap), 'session');
        safeStorage.setItem(
            AB_EXPOSED_LOCAL_KEY,
            JSON.stringify({ ts: Date.now(), exposed: exposedMap }),
            'local'
        );
    } catch {
        // Ignore storage write errors on strict privacy browsers
    }
}

function recordExperimentExposure(experimentId: AbExperimentId, variant: AbVariant): void {
    if (typeof window === 'undefined' || isAutomatedCrawlerBrowser()) return;
    try {
        seedExposedVariantMap(experimentId, variant);

        const impKey = `ahac_ab_imp_${experimentId}_${variant}`;
        if (!safeStorage.getItem(impKey, 'session')) {
            safeStorage.setItem(impKey, '1', 'session');
            trackFunnelEvent('ab_impression', {
                experiment_id: experimentId,
                variant,
            });
        }
    } catch {
        // Never allow telemetry errors to disrupt UI rendering
    }
}

export function trackAbCtaClick(experimentId: AbExperimentId, variant: AbVariant, cta: string): void {
    if (typeof window === 'undefined' || isAutomatedCrawlerBrowser()) return;
    seedExposedVariantMap(experimentId, variant);
    trackFunnelEvent('ab_cta_click', {
        experiment_id: experimentId,
        variant,
        cta,
    });
}

export function isValidAbVariantsString(val?: string | null): boolean {
    if (!val || typeof val !== 'string') return false;
    return val.length <= 240 && AB_VARIANTS_FORMAT_RE.test(val);
}

/**
 * Returns compact serialization of ONLY experiments the visitor has actually been exposed to
 * in the current session (with 2-hour cross-tab localStorage fallback for new-tab / tape-measure returns),
 * preserving denominator purity for downstream lead, cart, and Stripe purchase attribution.
 */
export function getActiveAbVariantsString(): string {
    if (typeof window === 'undefined' || isAutomatedCrawlerBrowser()) return '';
    try {
        let exposedMap: Record<string, string> | null = null;
        const rawExposed = safeStorage.getItem(AB_EXPOSED_SESSION_KEY, 'session');
        if (rawExposed) {
            exposedMap = JSON.parse(rawExposed) as Record<string, string>;
        } else {
            const rawLocal = safeStorage.getItem(AB_EXPOSED_LOCAL_KEY, 'local');
            if (rawLocal) {
                const parsedLocal = JSON.parse(rawLocal) as { ts?: number; exposed?: Record<string, string> };
                if (
                    parsedLocal &&
                    parsedLocal.exposed &&
                    Date.now() - Number(parsedLocal.ts || 0) < AB_EXPOSED_LOCAL_TTL_MS
                ) {
                    exposedMap = parsedLocal.exposed;
                }
            }
        }
        if (!exposedMap) return '';
        const pairs: string[] = [];
        for (const [k, v] of Object.entries(exposedMap || {})) {
            if (k in AB_EXPERIMENTS && (v === 'A' || v === 'B')) {
                pairs.push(`${k}:${v}`);
                if (pairs.length >= 12) break;
            }
        }
        const joined = pairs.join(',');
        return isValidAbVariantsString(joined) ? joined : '';
    } catch {
        return '';
    }
}

/**
 * Zero-CLS, Nginx-microcache-safe React hook for 50/50 A/B experiments:
 * - Always renders `'A'` during SSR and initial hydration (0 hydration mismatch, 0 Googlebot cloaking).
 * - Immediately seeds session + 2h local exposure map on mount (eliminating the 0-1500ms fast-click race).
 * - Resolves sticky 30-day FNV-1a bucket (or URL / remote Redis winner override) after mount.
 */
export function useAbVariant(experimentId: AbExperimentId): AbVariant {
    const [variant, setVariant] = useState<AbVariant>('A');

    useEffect(() => {
        if (typeof window === 'undefined' || isAutomatedCrawlerBrowser()) {
            return;
        }
        let cancelled = false;
        const localChoice = resolveLocalAbVariant(experimentId);
        setVariant(localChoice);
        seedExposedVariantMap(experimentId, localChoice);

        if (remoteOverridesMemory !== null) {
            const urlOverrides = readUrlAbOverrides();
            const finalChoice: AbVariant = urlOverrides[experimentId] || remoteOverridesMemory[experimentId] || localChoice;
            setVariant(finalChoice);
            recordExperimentExposure(experimentId, finalChoice);
            return;
        }

        fetchRemoteAbOverrides()
            .then((remote) => {
                const urlOverrides = readUrlAbOverrides();
                const finalChoice: AbVariant = urlOverrides[experimentId] || remote[experimentId] || localChoice;
                if (!cancelled) {
                    setVariant(finalChoice);
                }
                recordExperimentExposure(experimentId, finalChoice);
            })
            .catch(() => {
                recordExperimentExposure(experimentId, localChoice);
            });

        return () => {
            cancelled = true;
        };
    }, [experimentId]);

    return variant;
}
