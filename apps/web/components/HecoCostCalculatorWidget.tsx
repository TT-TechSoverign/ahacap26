'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Zap, Warehouse, Truck, Lock, Loader2, Calendar, Sparkles } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useLiveInventorySummary } from '@/lib/use-live-inventory';
import { INITIAL_CATALOG_PRODUCTS } from '@/lib/catalog-seed';
import { resolveSellableStock, startExpressPickupCheckout } from '@/lib/express-pickup';
import { generateProductSlug, isCampaignActive } from '@/lib/utils';
import { focusTopmostLeadCaptureForm } from '@/lib/lead-scroll';

interface HecoTierOption {
    id: number;
    label: string;
    roomHint: string;
    avgModulatedWatts: number;
    legacyFixedWatts: number;
    rebateUsd: number;
}

const HECO_RATE_PER_KWH = 0.442;

const HECO_TIERS: HecoTierOption[] = [
    { id: 1, label: '6,000 BTU (115V)', roomHint: 'Small Bedroom • 100–220 sq ft', avgModulatedWatts: 320, legacyFixedWatts: 610, rebateUsd: 45 },
    { id: 3, label: '10,000 BTU (115V)', roomHint: 'Master Bedroom • 200–330 sq ft', avgModulatedWatts: 520, legacyFixedWatts: 1020, rebateUsd: 45 },
    { id: 4, label: '12,000 BTU (115V)', roomHint: 'Large Suite / Living • 250–380 sq ft', avgModulatedWatts: 600, legacyFixedWatts: 1225, rebateUsd: 45 },
    { id: 5, label: '14,000 BTU (Max 115V)', roomHint: 'Living Room • 350–450 sq ft', avgModulatedWatts: 735, legacyFixedWatts: 1430, rebateUsd: 45 },
    { id: 15, label: '12,000 BTU GE 26" Wall', roomHint: '26" Condo Sleeve • R-32 Inverter', avgModulatedWatts: 760, legacyFixedWatts: 1260, rebateUsd: 45 },
    { id: 6, label: '18,000 BTU (230V)', roomHint: 'Open Floor Plan • 450–600 sq ft', avgModulatedWatts: 995, legacyFixedWatts: 1650, rebateUsd: 45 },
    { id: 7, label: '23,500 BTU (230V)', roomHint: 'Great Room • 600–800 sq ft', avgModulatedWatts: 1300, legacyFixedWatts: 2150, rebateUsd: 45 },
];

export function HecoCostCalculatorWidget() {
    const { items: cartItems, addToCart, syncInventory } = useCart();
    const { products: liveCatalog } = useLiveInventorySummary();
    const [selectedId, setSelectedId] = useState<number>(4);
    const [hoursPerDay, setHoursPerDay] = useState<number>(8);
    const [mode, setMode] = useState<'pickup' | 'delivery'>('pickup');
    const [loading, setLoading] = useState<boolean>(false);
    const [error, setError] = useState<string>('');

    useEffect(() => {
        const onPageShow = () => setLoading(false);
        window.addEventListener('pageshow', onPageShow);
        return () => window.removeEventListener('pageshow', onPageShow);
    }, []);

    const tier = HECO_TIERS.find((t) => t.id === selectedId) || HECO_TIERS[2];
    const product =
        liveCatalog.find((p) => p.id === tier.id) ||
        INITIAL_CATALOG_PRODUCTS.find((p) => p.id === tier.id) ||
        INITIAL_CATALOG_PRODUCTS[3];
    const sellable = resolveSellableStock(product, Number(product.stock || 0));
    const unitPrice =
        isCampaignActive() && product.promo_price && product.promo_price > 0 && product.promo_price < product.price
            ? product.promo_price
            : product.price;
    const netAfterRebate = unitPrice - tier.rebateUsd;

    const monthlyHours = hoursPerDay * 30;
    const inverterMonthlyUsd = (tier.avgModulatedWatts / 1000) * monthlyHours * HECO_RATE_PER_KWH;
    const legacyMonthlyUsd = (tier.legacyFixedWatts / 1000) * monthlyHours * HECO_RATE_PER_KWH;
    const monthlySavingsUsd = Math.max(0, legacyMonthlyUsd - inverterMonthlyUsd);
    const annualSavingsUsd = monthlySavingsUsd * 12;
    const paybackMonths = monthlySavingsUsd > 0 ? Math.max(1, Math.round(netAfterRebate / monthlySavingsUsd)) : 18;

    const handleInstantCheckout = async () => {
        if (loading || sellable <= 0) return;
        setLoading(true);
        setError('');
        try {
            await startExpressPickupCheckout({
                product,
                activePrice: unitPrice,
                fulfillmentMode: mode,
                cartItems,
                addToCart,
                syncInventory,
            });
        } catch (err: any) {
            setLoading(false);
            setError(err?.message || 'Unable to launch checkout right now — call (808) 488-1111.');
        }
    };

    return (
        <section
            id="interactive-heco-calculator"
            className="max-w-5xl mx-auto px-4 sm:px-6 mb-10 scroll-mt-28 md:scroll-mt-48"
        >
            <div className="rounded-3xl bg-slate-900/90 border border-cyan-500/30 p-5 sm:p-7 shadow-2xl space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/10 pb-4">
                    <div>
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-widest text-emerald-400">
                            <Zap className="size-3.5" />
                            Interactive Oahu HECO 44.2&cent;/kWh Bill &amp; Payback Calculator
                        </span>
                        <h2 className="text-xl sm:text-2xl font-header font-black uppercase text-white mt-0.5">
                            Calculate Your Monthly HECO Savings &amp; Payback
                        </h2>
                    </div>
                    <div className="inline-flex rounded-xl bg-slate-950 border border-white/10 p-1 text-[10px] font-mono self-start">
                        <button
                            type="button"
                            onClick={() => setMode('pickup')}
                            className={`px-2.5 py-1.5 rounded-lg font-bold uppercase transition-colors ${
                                mode === 'pickup' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
                            }`}
                        >
                            Pickup ($0)
                        </button>
                        <button
                            type="button"
                            onClick={() => setMode('delivery')}
                            className={`px-2.5 py-1.5 rounded-lg font-bold uppercase transition-colors ${
                                mode === 'delivery' ? 'bg-cyan-400 text-slate-950' : 'text-slate-400 hover:text-white'
                            }`}
                        >
                            +$50 Delivery
                        </button>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                    <div className="lg:col-span-7 space-y-4">
                        <div className="space-y-2">
                            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-300 font-bold">
                                1. Select Oahu Room Size / BTU Capacity:
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                {HECO_TIERS.map((opt) => {
                                    const active = opt.id === tier.id;
                                    return (
                                        <button
                                            key={opt.id}
                                            type="button"
                                            onClick={() => setSelectedId(opt.id)}
                                            aria-pressed={active}
                                            className={`p-2.5 rounded-xl border text-left transition-all ${
                                                active
                                                    ? 'bg-cyan-500/15 border-cyan-400 text-white shadow-[0_0_15px_rgba(34,211,238,0.18)]'
                                                    : 'bg-slate-950/80 border-white/10 text-slate-300 hover:border-white/25'
                                            }`}
                                        >
                                            <div className="text-xs font-header font-black uppercase">{opt.label}</div>
                                            <div className="text-[10px] text-slate-400 leading-tight mt-0.5">{opt.roomHint}</div>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="space-y-2">
                            <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-slate-300 font-bold">
                                <span>2. Daily Cooling Hours on Oahu:</span>
                                <span className="text-cyan-300">{hoursPerDay} hrs / day ({monthlyHours} hrs / mo)</span>
                            </div>
                            <div className="grid grid-cols-4 gap-2">
                                {[4, 8, 12, 16].map((hrs) => (
                                    <button
                                        key={hrs}
                                        type="button"
                                        onClick={() => setHoursPerDay(hrs)}
                                        aria-pressed={hoursPerDay === hrs}
                                        className={`py-2 px-2 rounded-xl font-mono text-xs font-bold border transition-all ${
                                            hoursPerDay === hrs
                                                ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                                                : 'bg-slate-950/80 text-slate-300 border-white/10 hover:border-white/25'
                                        }`}
                                    >
                                        {hrs}h / day
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    <div className="lg:col-span-5 rounded-2xl bg-slate-950 border border-emerald-500/30 p-4 sm:p-5 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                            <div>
                                <div className="text-[10px] font-mono uppercase text-emerald-400 font-bold">
                                    Matched In-Stock Waipahu Unit
                                </div>
                                <Link
                                    href={`/shop/${generateProductSlug(product.id, product.name)}`}
                                    className="text-sm font-header font-black uppercase text-white hover:text-cyan-300 transition-colors"
                                >
                                    {product.name}
                                </Link>
                            </div>
                            <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-mono text-[10px] font-bold shrink-0">
                                {sellable > 0 ? `${sellable} In Stock` : 'Waitlist'}
                            </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-center">
                            <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25">
                                <div className="text-[10px] font-mono text-emerald-300 uppercase">Inverter HECO / Mo</div>
                                <div className="text-lg font-header font-black text-white">${inverterMonthlyUsd.toFixed(0)}/mo</div>
                            </div>
                            <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/25">
                                <div className="text-[10px] font-mono text-rose-300 uppercase">Old 9.8 CEER / Mo</div>
                                <div className="text-lg font-header font-black text-rose-300 line-through">${legacyMonthlyUsd.toFixed(0)}/mo</div>
                            </div>
                        </div>

                        <div className="p-2.5 rounded-xl bg-white/[0.03] border border-white/10 text-xs font-mono space-y-1">
                            <div className="flex justify-between text-slate-300">
                                <span>Est. Annual HECO Savings:</span>
                                <span className="text-emerald-400 font-bold">~${annualSavingsUsd.toFixed(0)} / yr</span>
                            </div>
                            <div className="flex justify-between text-slate-300">
                                <span>Net After $45 HI Energy Rebate:</span>
                                <span className="text-cyan-300 font-bold">${netAfterRebate.toLocaleString()} (${unitPrice.toLocaleString()} - $45)</span>
                            </div>
                            <div className="flex justify-between text-slate-300">
                                <span>Estimated HECO Payback:</span>
                                <span className="text-white font-bold">~{paybackMonths} months</span>
                            </div>
                        </div>

                        {error && (
                            <div role="alert" className="p-2 rounded-lg bg-red-500/15 border border-red-500/35 text-[11px] text-red-200">
                                {error}
                            </div>
                        )}

                        <div className="space-y-2 pt-1">
                            <button
                                type="button"
                                disabled={loading || sellable <= 0}
                                onClick={handleInstantCheckout}
                                className="w-full py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-header font-black uppercase text-xs tracking-wider flex items-center justify-center gap-2 shadow-lg transition-all disabled:opacity-50"
                            >
                                {loading ? (
                                    <Loader2 className="size-4 animate-spin" />
                                ) : mode === 'delivery' ? (
                                    <Truck className="size-4" />
                                ) : (
                                    <Lock className="size-4" />
                                )}
                                <span>
                                    {loading
                                        ? 'Opening Secure Checkout...'
                                        : mode === 'delivery'
                                          ? `Order w/ $50 Oahu Delivery ($${(unitPrice + 50).toLocaleString()} + Tax)`
                                          : `Express Waipahu Pickup ($${unitPrice.toLocaleString()} • $0 Pickup)`}
                                </span>
                            </button>
                            <button
                                type="button"
                                onClick={() =>
                                    focusTopmostLeadCaptureForm({
                                        explicitId: 'pillar-hero-callback',
                                        prefill: {
                                            service: tier.id === 15 ? '26" Thru-The-Wall AC Replacement' : 'Window AC Installation',
                                            notes: `HECO Calculator (${hoursPerDay}h/day): Interested in ${product.name} ($${unitPrice}, ~$${annualSavingsUsd.toFixed(0)}/yr HECO savings)`,
                                        },
                                    })
                                }
                                className="w-full py-2.5 px-3 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/35 text-cyan-200 font-header font-bold uppercase text-[11px] tracking-wider flex items-center justify-center gap-1.5 transition-colors"
                            >
                                <Calendar className="size-3.5 text-cyan-400" />
                                <span>Hold Unit or Request $0 Install Estimate</span>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
