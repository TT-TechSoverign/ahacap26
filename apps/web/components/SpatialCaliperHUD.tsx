'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { Ruler, CheckCircle2, AlertTriangle, Phone, ExternalLink, Zap, Shield, ArrowRight, X, Lock, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { INITIAL_CATALOG_PRODUCTS } from '@/lib/catalog-seed';
import { fetchLiveCatalogProducts } from '@/lib/use-live-inventory';
import { resolveSellableStock, startExpressPickupCheckout } from '@/lib/express-pickup';
import { generateProductSlug, isCampaignActive } from '@/lib/utils';
import { useCart } from '../context/CartContext';

export interface SpatialCaliperSpecs {
    modelName: string;
    btu: number | string;
    minWindowHeight: string;
    minWindowWidth: string;
    maxWindowWidth: string;
    chassisType: string;
    dimensions: string;
    weight: string;
    voltage: string;
    plugType?: string;
    coverageAham?: string;
    coverageOahu?: string;
    noiseLevel?: string;
    isWallSleeve?: boolean;
    isRebateEligible?: boolean;
}

interface SpatialCaliperHUDProps {
    productId?: number;
    specs: SpatialCaliperSpecs;
    compact?: boolean;
    onExpand?: () => void;
}

export function SpatialCaliperHUD({ productId, specs, compact = false, onExpand }: SpatialCaliperHUDProps) {
    const { items: cartItems, syncInventory, addToCart } = useCart();
    const [unitSystem, setUnitSystem] = useState<'in' | 'cm'>('in');
    const [userHeight, setUserHeight] = useState<string>('');
    const [userWidth, setUserWidth] = useState<string>('');
    const [activeHotspot, setActiveHotspot] = useState<string | null>(null);
    const [showCalculator, setShowCalculator] = useState(false);
    const [liveCatalog, setLiveCatalog] = useState(INITIAL_CATALOG_PRODUCTS);
    const [caliperExpressId, setCaliperExpressId] = useState<number | null>(null);
    const [caliperExpressError, setCaliperExpressError] = useState<string | null>(null);

    useEffect(() => {
        let active = true;
        fetchLiveCatalogProducts()
            .then((items) => {
                if (active && Array.isArray(items) && items.length > 0) {
                    setLiveCatalog(items);
                }
            })
            .catch(() => {});
        const onPageShow = () => setCaliperExpressId(null);
        if (typeof window !== 'undefined') {
            window.addEventListener('pageshow', onPageShow);
        }
        return () => {
            active = false;
            if (typeof window !== 'undefined') {
                window.removeEventListener('pageshow', onPageShow);
            }
        };
    }, []);

    // Numeric parsing helper
    const parseNum = (str: string): number => {
        const match = str.match(/[\d.]+/);
        return match ? parseFloat(match[0]) : 0;
    };

    const minH_num = parseNum(specs.minWindowHeight || '16');
    const minW_num = parseNum(specs.minWindowWidth || '27');
    const maxW_num = parseNum(specs.maxWindowWidth || '39');

    // Unit conversion formatting
    const formatDim = (valInInches: number | string): string => {
        if (typeof valInInches === 'string') {
            const num = parseNum(valInInches);
            if (isNaN(num) || num === 0) return valInInches;
            if (unitSystem === 'cm') {
                return `${(num * 2.54).toFixed(1)} cm`;
            }
            return `${num.toFixed(1)}"`;
        }
        if (unitSystem === 'cm') {
            return `${(valInInches * 2.54).toFixed(1)} cm`;
        }
        return `${valInInches.toFixed(1)}"`;
    };

    // Live Window Fit Evaluation (normalizes cm input to inches before comparing against manufacturer specs)
    const fitEvaluation = useMemo(() => {
        const rawH = parseFloat(userHeight);
        const rawW = parseFloat(userWidth);

        if (!rawH && !rawW) return null;

        const h = unitSystem === 'cm' ? rawH / 2.54 : rawH;
        const w = unitSystem === 'cm' ? rawW / 2.54 : rawW;
        const unitLabel = unitSystem === 'cm' ? ' cm' : '"';
        // Match displayed 1-decimal rounding (e.g. 15.625" displayed as 15.6") so entering 15.6 never fires a false warning
        const effectiveMinH = Math.floor(minH_num * 10) / 10 - 0.01;
        const effectiveMinW = Math.floor(minW_num * 10) / 10 - 0.01;
        const effectiveMaxW = Math.ceil(maxW_num * 10) / 10 + 0.01;

        const pickInStockCandidate = (candidateIds: number[]) => {
            for (const cid of candidateIds) {
                if (productId && cid === productId) continue;
                const found = liveCatalog.find(
                    (p) => p.id === cid && resolveSellableStock(p as any, p.stock || 0) > 0
                );
                if (found) {
                    return {
                        ...found,
                        stock: resolveSellableStock(found as any, found.stock || 0),
                    };
                }
            }
            return null;
        };

        if (h > 0 && h < effectiveMinH) {
            if (specs.isWallSleeve) {
                return {
                    status: 'warning',
                    title: '26" Wall Sleeve Height Check Recommended',
                    message: `Your wall sleeve height (${rawH}${unitLabel}) is tighter than the standard ${formatDim(minH_num)} GE RAB26A opening. Never install a side-vented window AC inside a deep condo sleeve — send your exact cutout height for a $0 caliper check.`,
                    actionLink: '#quick-estimate',
                    actionText: 'Request $0 Sleeve Fit Check ↓',
                    inlineEstimate: true,
                    matchedAlt: null,
                };
            }
            const compactAlt = h >= 12.99 ? pickInStockCandidate([1, 11, 3]) : null;
            return {
                status: 'warning',
                title: 'Below Recommended Sash Height',
                message: `Your window height (${rawH}${unitLabel}) is below the ${formatDim(minH_num)} manufacturer recommendation. A compact chassis (${unitSystem === 'cm' ? '33.0 cm' : '13.0"'} min) is recommended.`,
                actionLink: compactAlt
                    ? `/shop/${generateProductSlug(compactAlt.id, compactAlt.name)}`
                    : '/shop#base',
                actionText: compactAlt
                    ? `View In-Stock ${compactAlt.btu?.toLocaleString()} BTU (13" Min) →`
                    : 'View Compact Series (13" Min)',
                inlineEstimate: false,
                matchedAlt: compactAlt,
            };
        }

        if (w > 0 && (w < effectiveMinW || (maxW_num > minW_num && w > effectiveMaxW))) {
            const narrowWindowAlt =
                !specs.isWallSleeve && w >= 21.99 && w < effectiveMinW
                    ? pickInStockCandidate([3, 1, 11])
                    : null;
            const likely26WallSleeveAlt =
                !specs.isWallSleeve && h >= 15.2 && h <= 16.5 && w >= 25.5 && w <= 26.6
                    ? pickInStockCandidate([15, 13])
                    : null;
            const matchedAlt = likely26WallSleeveAlt || narrowWindowAlt;
            return {
                status: 'warning',
                title: specs.isWallSleeve
                    ? 'Non-Standard Wall Sleeve Width'
                    : likely26WallSleeveAlt
                      ? '26" Thru-The-Wall Condo Sleeve Dimensions Detected'
                      : 'Outside Recommended Width Span',
                message: specs.isWallSleeve
                    ? `Your wall opening width (${rawW}${unitLabel}) differs from the standard ${formatDim(minW_num)} 26" condo sleeve. Our Oahu technicians can verify custom trim or sleeve framing at $0 upfront.`
                    : likely26WallSleeveAlt
                      ? `Your ${rawH}${unitLabel} H × ${rawW}${unitLabel} W opening matches a 26" condo wall sleeve rather than a ${formatDim(minW_num)}–${formatDim(maxW_num)} window sash. Solid-side GE 26" Built-In units slide directly into RAB26A wall sleeves.`
                      : `Your window width (${rawW}${unitLabel}) is outside the standard ${formatDim(minW_num)}–${formatDim(maxW_num)} curtain span.${narrowWindowAlt ? ' Compact 22"–36" LG units fit narrow Oahu windows directly.' : ' Custom rigid infill panels may be recommended.'}`,
                actionLink: '#quick-estimate',
                actionText: 'Request $0 Fit Check ↓',
                inlineEstimate: true,
                matchedAlt,
            };
        }

        if (h >= effectiveMinH && (w >= effectiveMinW && (maxW_num === minW_num || w <= effectiveMaxW))) {
            return {
                status: 'success',
                title: 'Optimal Fit Recommendation',
                message: `Your dimensions (${rawH}${unitLabel} H × ${rawW}${unitLabel} W) match recommended manufacturer specifications with recommended clearance.`,
                actionLink: null,
                actionText: null,
                inlineEstimate: false,
                matchedAlt: null,
            };
        }

        if (h >= effectiveMinH) {
            return {
                status: 'info',
                title: specs.isWallSleeve ? 'Sleeve Height Confirmed' : 'Sash Clearance Recommended',
                message: `Vertical opening (${rawH}${unitLabel}) clears the ${formatDim(minH_num)} minimum requirement. Enter width to verify full fit.`,
                actionLink: null,
                actionText: null,
                inlineEstimate: false,
                matchedAlt: null,
            };
        }

        return null;
    }, [userHeight, userWidth, unitSystem, minH_num, minW_num, maxW_num, specs, liveCatalog, productId]);

    return (
        <div className="w-full relative select-none">
            {/* Top Control Bar: Unit Switcher & Quick Caliper Badges */}
            <div className="flex items-center justify-between gap-2 p-2 bg-slate-950/80 backdrop-blur-md rounded-xl border border-white/10 text-xs font-mono mb-2">
                <div className="flex items-center gap-2">
                    <span className="text-[10px] uppercase font-bold text-cyan-400 flex items-center gap-1">
                        <Ruler className="size-3.5" />
                        <span>{specs.isWallSleeve ? 'Wall Sleeve Sizing:' : 'Architectural Sizing:'}</span>
                    </span>
                    <span className="text-white font-bold text-[11px]">
                        {specs.isWallSleeve
                            ? `${formatDim(minH_num)} H × ${formatDim(minW_num)} W (26" Sleeve)`
                            : `${formatDim(minH_num)} H Min × ${formatDim(minW_num)}–${formatDim(maxW_num)} W`}
                    </span>
                </div>

                <div className="flex items-center gap-1.5">
                    {/* Unit Switcher */}
                    <div className="flex items-center bg-white/5 p-0.5 rounded-lg border border-white/10 text-[9px] font-bold">
                        <button
                            type="button"
                            onClick={() => setUnitSystem('in')}
                            className={`px-2 py-0.5 rounded transition-all ${unitSystem === 'in' ? 'bg-cyan-500 text-black font-black shadow-sm' : 'text-slate-400 hover:text-white'}`}
                        >
                            IN
                        </button>
                        <button
                            type="button"
                            onClick={() => setUnitSystem('cm')}
                            className={`px-2 py-0.5 rounded transition-all ${unitSystem === 'cm' ? 'bg-cyan-500 text-black font-black shadow-sm' : 'text-slate-400 hover:text-white'}`}
                        >
                            CM
                        </button>
                    </div>

                    {/* Check My Window / Sleeve Trigger */}
                    <button
                        type="button"
                        onClick={() => setShowCalculator(!showCalculator)}
                        className={`px-2.5 py-1 rounded-lg text-[9px] font-header font-black uppercase tracking-wider transition-all border ${showCalculator ? 'bg-emerald-500 text-black border-emerald-400' : 'bg-white/5 hover:bg-white/10 text-emerald-300 border-emerald-500/30'}`}
                    >
                        {specs.isWallSleeve ? 'Check My Sleeve' : 'Check My Window'}
                    </button>
                </div>
            </div>

            {/* Interactive "Check My Window / Sleeve" Instant Sizing Validator Drawer */}
            {showCalculator && (
                <div className="mb-3 p-3.5 rounded-2xl bg-gradient-to-br from-slate-900/95 to-slate-950/95 border border-cyan-500/40 shadow-2xl backdrop-blur-xl animate-in fade-in slide-in-from-top-2 duration-300">
                    <div className="flex items-center justify-between pb-2 mb-3 border-b border-white/10">
                        <div className="flex items-center gap-2">
                            <div className="size-2 rounded-full bg-cyan-400 animate-pulse" />
                            <span className="text-xs font-header font-black uppercase tracking-wider text-white">
                                {specs.isWallSleeve ? 'Instant 26" Wall Sleeve Fit Assessment' : 'Instant Window Fit Assessment'}
                            </span>
                        </div>
                        <button
                            type="button"
                            onClick={() => setShowCalculator(false)}
                            className="p-1 rounded-md text-slate-400 hover:text-white transition-colors"
                        >
                            <X className="size-3.5" />
                        </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                        <div className="space-y-1">
                            <label className="text-[10px] font-mono text-cyan-300 uppercase flex items-center justify-between">
                                <span>{specs.isWallSleeve ? 'Wall Sleeve Height' : 'Your Window Opening Height'} ({unitSystem === 'in' ? 'inches' : 'cm'})</span>
                                <span className="text-slate-400 text-[9px]">Min: {formatDim(minH_num)}</span>
                            </label>
                            <div className="relative">
                                <input
                                    type="number"
                                    inputMode="decimal"
                                    step="0.1"
                                    placeholder={unitSystem === 'in' ? (specs.isWallSleeve ? 'e.g. 15.8' : 'e.g. 17.5') : 'e.g. 44.5'}
                                    value={userHeight}
                                    onChange={(e) => setUserHeight(e.target.value)}
                                    className="w-full px-3 py-2 bg-black/60 border border-white/15 rounded-xl text-white font-mono text-base sm:text-xs focus:border-cyan-400 focus:outline-none transition-all placeholder:text-slate-600"
                                />
                                <span className="absolute right-3 top-2 text-slate-500 text-xs font-mono">{unitSystem}</span>
                            </div>
                        </div>

                        <div className="space-y-1">
                            <label className="text-[10px] font-mono text-emerald-300 uppercase flex items-center justify-between">
                                <span>{specs.isWallSleeve ? 'Wall Sleeve Width' : 'Your Window Width'} ({unitSystem === 'in' ? 'inches' : 'cm'})</span>
                                <span className="text-slate-400 text-[9px]">{specs.isWallSleeve ? `Standard: ${formatDim(minW_num)}` : `Span: ${formatDim(minW_num)}–${formatDim(maxW_num)}`}</span>
                            </label>
                            <div className="relative">
                                <input
                                    type="number"
                                    inputMode="decimal"
                                    step="0.1"
                                    placeholder={unitSystem === 'in' ? (specs.isWallSleeve ? 'e.g. 26.0' : 'e.g. 32.0') : 'e.g. 81.3'}
                                    value={userWidth}
                                    onChange={(e) => setUserWidth(e.target.value)}
                                    className="w-full px-3 py-2 bg-black/60 border border-white/15 rounded-xl text-white font-mono text-base sm:text-xs focus:border-emerald-400 focus:outline-none transition-all placeholder:text-slate-600"
                                />
                                <span className="absolute right-3 top-2 text-slate-500 text-xs font-mono">{unitSystem}</span>
                            </div>
                        </div>
                    </div>

                    {/* Instant Evaluation Feedback */}
                    {fitEvaluation && (
                        <div className={`p-3 rounded-xl border mb-3 flex items-start gap-2.5 text-left text-xs ${fitEvaluation.status === 'success' ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200' : fitEvaluation.status === 'warning' ? 'bg-amber-950/40 border-amber-500/40 text-amber-200' : 'bg-cyan-950/40 border-cyan-500/40 text-cyan-200'}`}>
                            {fitEvaluation.status === 'success' ? (
                                <CheckCircle2 className="size-4 text-emerald-400 shrink-0 mt-0.5" />
                            ) : fitEvaluation.status === 'warning' ? (
                                <AlertTriangle className="size-4 text-amber-400 shrink-0 mt-0.5" />
                            ) : (
                                <Ruler className="size-4 text-cyan-400 shrink-0 mt-0.5" />
                            )}
                            <div className="flex-1 space-y-1">
                                <div className="font-header font-black uppercase text-[11px] tracking-wide">
                                    {fitEvaluation.title}
                                </div>
                                <p className="text-[11px] leading-relaxed opacity-90 font-sans">
                                    {fitEvaluation.message}
                                </p>
                                {fitEvaluation.matchedAlt && (() => {
                                    const alt = fitEvaluation.matchedAlt;
                                    const altPrice =
                                        isCampaignActive() && alt.promo_price && alt.promo_price > 0 && alt.promo_price < alt.price
                                            ? alt.promo_price
                                            : alt.price;
                                    const altHref = `/shop/${generateProductSlug(alt.id, alt.name)}`;
                                    return (
                                        <div className="mt-2 p-2 rounded-xl bg-slate-950/90 border border-emerald-500/35 space-y-1.5">
                                            <div className="flex items-center justify-between gap-2">
                                                <Link href={altHref} className="min-w-0 flex-1">
                                                    <div className="text-[11px] font-header font-black text-white truncate">
                                                        {alt.name}
                                                    </div>
                                                    <div className="text-[10px] font-mono text-emerald-300">
                                                        ${altPrice.toLocaleString()} • {alt.stock} In Stock Waipahu
                                                    </div>
                                                </Link>
                                                <button
                                                    type="button"
                                                    disabled={caliperExpressId !== null}
                                                    onClick={async () => {
                                                        setCaliperExpressError(null);
                                                        setCaliperExpressId(alt.id);
                                                        try {
                                                            await startExpressPickupCheckout({
                                                                product: alt,
                                                                activePrice: altPrice,
                                                                cartItems,
                                                                syncInventory,
                                                            });
                                                        } catch (err: any) {
                                                            setCaliperExpressError(
                                                                err?.message || 'Unable to open Express Pickup. Call (808) 488-1111.'
                                                            );
                                                            setCaliperExpressId(null);
                                                        }
                                                    }}
                                                    className="px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-header font-black text-[10px] uppercase tracking-wider shrink-0 disabled:opacity-60 flex items-center gap-1"
                                                >
                                                    {caliperExpressId === alt.id ? (
                                                        <Loader2 className="size-3 animate-spin" />
                                                    ) : (
                                                        <Lock className="size-3" />
                                                    )}
                                                    <span>{caliperExpressId === alt.id ? 'Opening...' : `Pickup $${altPrice}`}</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        addToCart(alt as any, { openDrawer: true, fulfillmentMode: 'delivery' });
                                                    }}
                                                    className="px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/15 text-cyan-200 font-header font-bold text-[10px] uppercase tracking-wider shrink-0"
                                                >
                                                    +$50 Delivery
                                                </button>
                                            </div>
                                            {caliperExpressError && (
                                                <div role="alert" className="text-[10px] text-red-300">
                                                    {caliperExpressError}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })()}
                                {fitEvaluation.actionLink && fitEvaluation.actionText && (
                                    fitEvaluation.inlineEstimate ? (
                                        <a
                                            href="#quick-estimate"
                                            onClick={(e) => {
                                                e.preventDefault();
                                                const prefillPayload = {
                                                    mode: 'install' as const,
                                                    service: specs.isWallSleeve ? '26" Thru-The-Wall AC Replacement' : 'Window AC Installation',
                                                    notes: `Caliper fit check for ${specs.modelName}: ${userHeight || '___'} ${unitSystem} H x ${userWidth || '___'} ${unitSystem} W`,
                                                };
                                                window.dispatchEvent(new CustomEvent('ahac:open-pdp-callback', { detail: prefillPayload }));
                                                window.dispatchEvent(new CustomEvent('ahac:prefill-estimate', { detail: prefillPayload }));
                                                if (!/^\/shop\/\d+-/.test(window.location.pathname || '')) {
                                                    window.setTimeout(() => {
                                                        const target =
                                                            document.getElementById('pdp-top-callback') ||
                                                            document.getElementById('pdp-buybox-callback') ||
                                                            document.getElementById('quick-estimate');
                                                        if (target) {
                                                            target.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                                            window.setTimeout(() => {
                                                                target.querySelector<HTMLInputElement>('input[name="name"], input[name="full_name"], input[type="text"]:not([tabindex="-1"])')?.focus({ preventScroll: true });
                                                            }, 350);
                                                        }
                                                    }, 80);
                                                }
                                            }}
                                            className="inline-flex items-center gap-1 text-[10px] font-bold text-white underline hover:text-amber-300 pt-1"
                                        >
                                            <span>{fitEvaluation.actionText}</span>
                                        </a>
                                    ) : (
                                        <Link
                                            href={fitEvaluation.actionLink}
                                            className="inline-flex items-center gap-1 text-[10px] font-bold text-white underline hover:text-amber-300 pt-1"
                                        >
                                            <span>{fitEvaluation.actionText}</span>
                                            <ArrowRight className="size-3" />
                                        </Link>
                                    )
                                )}
                            </div>
                        </div>
                    )}

                    {/* 1-Click Dispatch Verification Action */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[10px]">
                        <span className="text-slate-400 font-sans">
                            {specs.isWallSleeve ? 'Unsure about your existing 26" wall sleeve?' : 'Unsure about single-wall redwood or jalousie trim?'}
                        </span>
                        <div className="flex items-center gap-1.5">
                            <a
                                href="#quick-estimate"
                                onClick={(e) => {
                                    e.preventDefault();
                                    const prefillPayload = {
                                        mode: 'install' as const,
                                        service: specs.isWallSleeve ? '26" Thru-The-Wall AC Replacement' : 'Window AC Installation',
                                        notes: `Please verify my ${specs.isWallSleeve ? '26" wall sleeve' : 'window'} fit for ${specs.modelName}. Height: ${userHeight || '___'} ${unitSystem}, width: ${userWidth || '___'} ${unitSystem}.`,
                                    };
                                    window.dispatchEvent(new CustomEvent('ahac:open-pdp-callback', { detail: prefillPayload }));
                                    window.dispatchEvent(new CustomEvent('ahac:prefill-estimate', { detail: prefillPayload }));
                                    if (!/^\/shop\/\d+-/.test(window.location.pathname || '')) {
                                        window.setTimeout(() => {
                                            const target =
                                                document.getElementById('pdp-top-callback') ||
                                                document.getElementById('pdp-buybox-callback') ||
                                                document.getElementById('quick-estimate');
                                            if (target) {
                                                target.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                                window.setTimeout(() => {
                                                    target.querySelector<HTMLInputElement>('input[name="name"], input[name="full_name"], input[type="text"]:not([tabindex="-1"])')?.focus({ preventScroll: true });
                                                }, 380);
                                            }
                                        }, 80);
                                    }
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary/20 hover:bg-primary/30 text-primary border border-primary/30 rounded-lg font-mono font-bold transition-all"
                            >
                                <span>Send Measurements ($0 Review) &darr;</span>
                            </a>
                            <a
                                href="tel:8084881111"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white/5 hover:bg-white/10 text-slate-200 border border-white/15 rounded-lg font-mono font-bold transition-all"
                            >
                                <Phone className="size-3 text-cyan-400" />
                                <span>(808) 488-1111</span>
                            </a>
                        </div>
                    </div>
                </div>
            )}

            {/* Architectural Clearance Telemetry Badges */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-left">
                <div
                    onClick={() => setActiveHotspot(activeHotspot === 'sash' ? null : 'sash')}
                    className={`p-2.5 rounded-xl border transition-all cursor-pointer ${activeHotspot === 'sash' ? 'bg-cyan-950/60 border-cyan-400 ring-1 ring-cyan-400/50' : 'bg-white/[0.03] border-white/10 hover:border-cyan-500/40'}`}
                >
                    <div className="text-[8px] font-mono text-cyan-400 uppercase tracking-widest flex items-center justify-between">
                        <span>{specs.isWallSleeve ? 'Sleeve Height' : 'Min Sash Lift'}</span>
                        <span className="size-1.5 rounded-full bg-cyan-400" />
                    </div>
                    <div className="text-xs font-bold font-mono text-white mt-1">
                        {formatDim(minH_num)}
                    </div>
                    <div className="text-[8px] text-slate-400 font-sans mt-0.5">
                        {specs.isWallSleeve ? '26" wall sleeve height' : 'Clear vertical opening'}
                    </div>
                </div>

                <div
                    onClick={() => setActiveHotspot(activeHotspot === 'width' ? null : 'width')}
                    className={`p-2.5 rounded-xl border transition-all cursor-pointer ${activeHotspot === 'width' ? 'bg-emerald-950/60 border-emerald-400 ring-1 ring-emerald-400/50' : 'bg-white/[0.03] border-white/10 hover:border-emerald-500/40'}`}
                >
                    <div className="text-[8px] font-mono text-emerald-400 uppercase tracking-widest flex items-center justify-between">
                        <span>{specs.isWallSleeve ? 'Sleeve Width' : 'Width Opening'}</span>
                        <span className="size-1.5 rounded-full bg-emerald-400" />
                    </div>
                    <div className="text-xs font-bold font-mono text-white mt-1">
                        {specs.isWallSleeve ? formatDim(minW_num) : `${formatDim(minW_num)}–${formatDim(maxW_num)}`}
                    </div>
                    <div className="text-[8px] text-slate-400 font-sans mt-0.5">
                        {specs.isWallSleeve ? 'Fits GE RAB26A / RAB46B' : 'With side curtains'}
                    </div>
                </div>

                <div
                    onClick={() => setActiveHotspot(activeHotspot === 'chassis' ? null : 'chassis')}
                    className={`p-2.5 rounded-xl border transition-all cursor-pointer ${activeHotspot === 'chassis' ? 'bg-amber-950/60 border-amber-400 ring-1 ring-amber-400/50' : 'bg-white/[0.03] border-white/10 hover:border-amber-500/40'}`}
                >
                    <div className="text-[8px] font-mono text-amber-400 uppercase tracking-widest flex items-center justify-between">
                        <span>Chassis Style</span>
                        <span className="size-1.5 rounded-full bg-amber-400" />
                    </div>
                    <div className="text-xs font-bold font-mono text-white mt-1 truncate">
                        {specs.chassisType}
                    </div>
                    <div className="text-[8px] text-slate-400 font-sans mt-0.5">
                        Weight: {String(specs.weight).toLowerCase().includes('lb') ? specs.weight : `${specs.weight} lbs`}
                    </div>
                </div>

                <div
                    onClick={() => setActiveHotspot(activeHotspot === 'power' ? null : 'power')}
                    className={`p-2.5 rounded-xl border transition-all cursor-pointer ${activeHotspot === 'power' ? 'bg-purple-950/60 border-purple-400 ring-1 ring-purple-400/50' : 'bg-white/[0.03] border-white/10 hover:border-purple-500/40'}`}
                >
                    <div className="text-[8px] font-mono text-purple-400 uppercase tracking-widest flex items-center justify-between">
                        <span>Electrical</span>
                        <Zap className="size-2.5 text-purple-400" />
                    </div>
                    <div className="text-xs font-bold font-mono text-white mt-1 truncate">
                        {specs.voltage?.split('/')?.[0]?.trim() || '115V'}
                    </div>
                    <div className="text-[8px] text-slate-400 font-sans mt-0.5 truncate">
                        {specs.plugType || 'NEMA Standard'}
                    </div>
                </div>
            </div>

            {/* Active Hotspot Explainer Modal / Drawer */}
            {activeHotspot && (
                <div className="mt-2 p-3 rounded-xl bg-slate-900/95 border border-white/15 text-left text-xs space-y-1.5 animate-in fade-in duration-200">
                    <div className="flex items-center justify-between">
                        <span className="font-header font-black uppercase text-cyan-300 text-[10px] tracking-wider">
                            {activeHotspot === 'sash' && (specs.isWallSleeve ? '26" Wall Sleeve Vertical Height' : 'Vertical Sash Clearance Guide')}
                            {activeHotspot === 'width' && (specs.isWallSleeve ? 'Standard 26" Through-the-Wall Sleeve Width' : 'Window Sill Span & Curtain Extension')}
                            {activeHotspot === 'chassis' && 'Chassis Architecture & Hawaii Single-Wall Balance'}
                            {activeHotspot === 'power' && 'Oahu Electrical & Circuit Grounding'}
                        </span>
                        <button
                            type="button"
                            onClick={() => setActiveHotspot(null)}
                            className="text-slate-400 hover:text-white"
                        >
                            <X className="size-3" />
                        </button>
                    </div>
                    <p className="text-[11px] text-slate-300 font-sans leading-relaxed">
                        {activeHotspot === 'sash' && (specs.isWallSleeve
                            ? `This ${specs.modelName} is engineered for standard 26" through-the-wall sleeves with a ${formatDim(minH_num)} vertical sleeve opening (GE RAB26A / RAB46B).`
                            : `This ${specs.modelName} requires a minimum clear vertical opening of ${formatDim(minH_num)} from the sill to the raised bottom edge of your sash frame. Standard Hawaii double-hung sashes lift 18"–22".`)}
                        {activeHotspot === 'width' && (specs.isWallSleeve
                            ? `Slides directly into a 26.0" wide structural wall sleeve (GE RAB26A or RAB46B with RAG13A rear grille) and locks in place with the 2 included metal security brackets.`
                            : `The unit includes heavy-duty side accordion curtain panels that expand from ${formatDim(minW_num)} up to ${formatDim(maxW_num)} to create an airtight seal in standard Oahu window casings.`)}
                        {activeHotspot === 'chassis' && (specs.isWallSleeve
                            ? `${specs.chassisType} solid-side cabinet slides directly into your existing or new 26" wall sleeve without side curtain fillers.`
                            : `${specs.chassisType} design balances weight across standard Hawaii window stools. In uninsulated single-wall construction, the cabinet rests securely without custom carpentry.`)}
                        {activeHotspot === 'power' && (specs.voltage === 'N/A' || !specs.voltage
                            ? 'Structural galvanized steel 26" wall sleeve enclosure — requires no electrical circuit of its own.'
                            : `Operates on ${specs.voltage}. Calibrated against HECO residential ~44.2¢/kWh power rates.${specs.isRebateEligible ? ' Qualifies for the $45 Hawaii Energy cash rebate.' : ''}`)}
                    </p>
                </div>
            )}

            {/* Hawaii Grounding Footer */}
            <div className="mt-2.5 px-3 py-2 rounded-xl bg-white/[0.02] border border-white/5 flex flex-col sm:flex-row items-center justify-between gap-2 text-[10px] text-slate-400 font-mono text-center sm:text-left">
                <span className="flex items-center gap-1.5">
                    <Shield className="size-3 text-emerald-400 shrink-0" />
                    <span>Oahu Single-Wall &amp; Jalousie Calibrated • Waipahu Warehouse Verified</span>
                </span>
                <Link
                    href="/shop/window-ac-plug-guide"
                    className="text-cyan-400 hover:text-white underline flex items-center gap-1 shrink-0"
                >
                    <span>View Oahu Plug Guide</span>
                    <ExternalLink className="size-2.5" />
                </Link>
            </div>
        </div>
    );
}
