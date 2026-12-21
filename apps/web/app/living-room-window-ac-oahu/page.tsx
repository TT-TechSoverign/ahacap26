'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { 
    Maximize2, 
    Zap, 
    Layers, 
    ArrowRight, 
    CheckCircle2, 
    Warehouse, 
    Truck, 
    ShieldCheck, 
    ChevronDown, 
    Sparkles, 
    Sun,
    AlertCircle,
    Phone,
    ShoppingCart,
    Lock,
    Loader2
} from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { resolveSellableStock, startExpressPickupCheckout } from '@/lib/express-pickup';
import { useLiveInventorySummary } from '@/lib/use-live-inventory';
import { isCampaignActive } from '@/lib/utils';
import { Breadcrumb } from '@/components/Breadcrumb';
import { BackToTop } from '@/components/BackToTop';
import { TrackedPhoneLink } from '@/components/TrackedPhoneLink';
import { ReviewsPavilion } from '@/components/ReviewsPavilion';
import { WindowAcQuickShop } from '@/components/WindowAcQuickShop';

import { OahuEEATAuthorityBar } from '@/components/OahuEEATAuthorityBar';
import { QuickEstimateCapture } from '@/components/QuickEstimateCapture';

const LIVING_MODELS = [
    {
        btu: '14,000 BTU',
        model: 'LW1522FVSM',
        coverage: 'Open Living & Dining Areas (Up to 700 sq. ft. AHAM / 450 sq. ft. Oahu)',
        voltage: '115V / 15A Standard Household Plug',
        ceer: 'CEER 14.7 Energy Star',
        price: '$785',
        afterRebate: '$740 after $45 rebate',
        plugType: 'NEMA 5-15P (Standard 3-prong)',
        href: '/shop/5-lg-dual-inverter-14-000-btu-lw1522fvsm',
        popular: true
    },
    {
        btu: '12,000 BTU',
        model: 'LW1222IVSM',
        coverage: 'Medium Living Rooms (Up to 550 sq. ft. AHAM / 380 sq. ft. Oahu)',
        voltage: '115V / 15A Standard Household Plug',
        ceer: 'CEER 15.0 Energy Star',
        price: '$745',
        afterRebate: '$700 after $45 rebate',
        plugType: 'NEMA 5-15P (Standard 3-prong)',
        href: '/shop/4-lg-dual-inverter-12-000-btu-lw1222ivsm'
    },
    {
        btu: '18,000 BTU',
        model: 'LW1822IVSM',
        coverage: 'Large Open Floor Plans (Up to 1,000 sq. ft. AHAM / 600 sq. ft. Oahu)',
        voltage: '208/230V Dedicated 15A Circuit',
        ceer: 'CEER 14.7 Energy Star',
        price: '$925',
        afterRebate: '$880 after $45 rebate',
        plugType: 'NEMA 6-15P (Horizontal pins)',
        href: '/shop/6-lg-dual-inverter-18-000-btu-lw1822ivsm'
    },
    {
        btu: '23,500 BTU',
        model: 'LW2422IVSM',
        coverage: 'Expansive Living Areas & High Ceilings (Up to 1,440 sq. ft. AHAM / 800 sq. ft. Oahu)',
        voltage: '208/230V Dedicated 15A Circuit',
        ceer: 'CEER 14.5 Energy Star',
        price: '$1,025',
        afterRebate: '$980 after $45 rebate',
        plugType: 'NEMA 6-15P (Horizontal pins)',
        href: '/shop/7-lg-dual-inverter-23-500-btu-lw2422ivsm'
    }
];

const FAQS = [
    {
        q: "Can a window AC really cool an open living room in Hawaii?",
        a: "Yes! High-capacity LG Dual Inverter & GE models (12,000 to 23,500 BTU) produce massive cubic-feet-per-minute (CFM) airflow designed specifically for large open-concept floor plans. Because they use variable-speed inverter compressors, they maintain steady cooling throughout the day without the sudden temperature swings of older units."
    },
    {
        q: "What electrical outlet do I need for a 12,000 or 14,000 BTU unit?",
        a: "Both the 12,000 BTU (LW1222IVSM) and 14,000 BTU (LW1522FVSM) operate on standard 115V 15-amp household electrical outlets (standard 3-prong NEMA 5-15P plug). You do NOT need 230V wiring or an electrician for these two models."
    },
    {
        q: "When do I need a 230V outlet?",
        a: "The 18,000 BTU and 23,500 BTU Dual Inverter models operate on a 208/230V circuit (NEMA 6-15P / 6-20P plug). If your living room already has a horizontal-pin 230V AC outlet, these heavy-duty units plug directly in; if a new dedicated 208/230V circuit is needed, electrical circuit installation is performed by a licensed electrical subcontractor (or choose our 14,000 BTU LW1522FVSM for standard 115V household outlets)."
    },
    {
        q: "Do these high-capacity units qualify for the $45 Hawaii Energy rebate?",
        a: "Yes! All four Energy Star certified LG Dual Inverter cooling models (12,000 BTU, 14,000 BTU, 18,000 BTU, and 23,500 BTU) qualify for the $45 Hawaii Energy cash rebate."
    }
];

export default function LivingRoomWindowAcPage() {
    const { items: cartItems, addToCart, openCart, syncInventory } = useCart();
    const { products: liveProducts } = useLiveInventorySummary();
    const [openFaq, setOpenFaq] = useState<number | null>(0);
    const [expressLoadingId, setExpressLoadingId] = useState<number | null>(null);
    const [expressError, setExpressError] = useState<{ id: number; message: string } | null>(null);
    const campaignActive = isCampaignActive();

    useEffect(() => {
        const resetLoading = () => setExpressLoadingId(null);
        window.addEventListener('pageshow', resetLoading);
        return () => window.removeEventListener('pageshow', resetLoading);
    }, []);

    return (
        <main className="bg-[#0a0e14] text-white min-h-screen selection:bg-primary selection:text-white pt-[92px] md:pt-[180px] pb-36 lg:pb-24">
            <div className="max-w-5xl mx-auto px-4 sm:px-6">
                
                {/* Breadcrumb */}
                <div className="mb-6">
                    <Breadcrumb items={[{ name: 'Living Room Window AC' }]} />
                </div>

                {/* Hero */}
                <section className="text-center mb-12 sm:mb-16">
                    <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 border border-primary/30 text-primary font-mono text-[11px] font-bold uppercase tracking-wider mb-6">
                        <Maximize2 className="size-3.5" />
                        <span>High-Capacity Cooling &bull; 12,000 to 23,500 BTU</span>
                    </div>

                    <h1 className="text-3xl sm:text-5xl lg:text-6xl font-header font-black uppercase tracking-tight text-white mb-6 leading-tight">
                        Living Room Window ACs <span className="text-primary italic">Oahu Guide</span>
                    </h1>

                    <p className="max-w-3xl mx-auto text-slate-300 text-sm sm:text-base leading-relaxed mb-8">
                        Cool open island living rooms, connected kitchen/dining spaces, and vaulted plantation ceilings with powerful 18,000 to 23,500 BTU Window ACs. High-capacity Dual Inverters stocked in Waipahu.
                    </p>

                    <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center gap-3">
                        <a
                            href="#in-stock-waipahu-models"
                            className="w-full sm:w-auto px-7 py-4 rounded-xl bg-primary text-slate-950 font-header font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 hover:bg-cyan-300 transition-all shadow-lg shadow-primary/20 hover:scale-[1.02]"
                        >
                            <span>Order Living Room Inverters ($745+) &darr;</span>
                            <ArrowRight className="size-4" />
                        </a>
                        <a
                            href="#quick-estimate"
                            className="w-full sm:w-auto px-6 py-4 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 font-header font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-all"
                        >
                            <span>Request $0 Install Estimate &darr;</span>
                        </a>
                        <TrackedPhoneLink 
                            phone="8084881111"
                            display="(808) 488-1111"
                            eventLabel="Living Room Page Call"
                            className="w-full sm:w-auto px-6 py-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-header font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-all"
                        />
                    </div>
                    <details className="mt-4 max-w-2xl mx-auto rounded-2xl bg-slate-900/85 border border-cyan-500/30 text-left overflow-hidden shadow-lg">
                        <summary className="cursor-pointer list-none px-4 py-2.5 flex items-center justify-between gap-2 text-xs font-header font-bold uppercase tracking-wider text-cyan-300 hover:text-white transition-colors">
                            <span>⚡ Request Instant $0 Living Room Sizing, Hold or Install Callback</span>
                            <span className="font-mono text-[11px] text-emerald-400 shrink-0">Open &darr;</span>
                        </summary>
                        <div className="px-3 pb-3 pt-1 border-t border-white/10">
                            <QuickEstimateCapture
                                id="living-hero-callback"
                                compact
                                defaultService="Window AC Installation"
                                heading="Request $0 Living Room BTU & Window Fit Callback"
                                subheading="By Appointment First • Enter your name & phone—our Waipahu team will confirm 115V vs 230V fit and unit availability."
                                contextLabel="Living Room Hero Callback"
                            />
                        </div>
                    </details>
                </section>

                <WindowAcQuickShop
                    modelIds={[5, 6, 7, 15]}
                    estimateHref="#quick-estimate"
                    title="Order Living Room Window ACs Online (12,000 – 23,500 BTU)"
                    subheading="Live Waipahu warehouse stock. 1-tap Express Pickup ($0) by appointment or $50 flat Oahu delivery."
                />

                {/* Hawaii Thermal Soak Factor Card */}
                <section className="mb-14 p-6 sm:p-8 rounded-3xl bg-slate-900/80 border border-white/10 shadow-2xl">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                        <div className="space-y-3">
                            <span className="font-mono text-[10px] text-amber-400 uppercase tracking-[0.3em] font-bold block">
                                OAHU CLIMATE REALITY
                            </span>
                            <h2 className="text-xl sm:text-2xl font-header font-black uppercase text-white">
                                Why Living Rooms Need Proper BTU Sizing in Hawaii
                            </h2>
                            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed font-sans">
                                Standard mainland BTU charts assume 8-foot drywall ceilings with thick fiberglass insulation. On Oahu, uninsulated single-wall redwood construction, afternoon trade-wind glass exposure, and open kitchen stoves create heavy midday thermal heat soak. Sizing up 10%–20% ensures your unit hits target temperature comfortably without continuous strain.
                            </p>
                        </div>

                        <div className="p-5 rounded-2xl bg-white/[0.02] border border-white/5 space-y-3 font-mono text-xs">
                            <div className="flex items-center gap-2 text-primary font-bold">
                                <Sun className="size-4 text-amber-400" />
                                <span>Island Sizing Quick Rules</span>
                            </div>
                            <ul className="space-y-2 text-slate-300 text-[11px] font-sans">
                                <li>&bull; <strong>Up to 400 sq. ft. Oahu (550 AHAM):</strong> 12,000 BTU (LW1222IVSM — 115V)</li>
                                <li>&bull; <strong>Up to 500 sq. ft. Oahu (700 AHAM):</strong> 14,000 BTU (LW1522FVSM — 115V)</li>
                                <li>&bull; <strong>Up to 600 sq. ft. Oahu (1,000 AHAM):</strong> 18,000 BTU (LW1822IVSM — 230V)</li>
                                <li>&bull; <strong>Up to 800 sq. ft. Oahu (1,440 AHAM):</strong> 23,500 BTU (LW2422IVSM — 230V)</li>
                            </ul>
                        </div>
                    </div>
                </section>

                {/* 4 Models Grid */}
                <section className="mb-16">
                    <div className="text-center mb-10">
                        <span className="font-mono text-[10px] text-primary uppercase tracking-[0.3em] font-bold block mb-1">
                            WAIPAHU WAREHOUSE DIRECT
                        </span>
                        <h2 className="text-2xl sm:text-4xl font-header font-black uppercase text-white tracking-tight">
                            High-Capacity Living Room AC Models
                        </h2>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {LIVING_MODELS.map((item, idx) => {
                            const idPart = parseInt(item.href.replace('/shop/', '').split('-')[0], 10);
                            const liveProd = liveProducts.find(p => p.id === idPart);
                            const sellableStock = liveProd ? resolveSellableStock(liveProd as any, Number(liveProd.stock || 0)) : 1;
                            const isInStock = sellableStock > 0;
                            const activePrice = liveProd
                                ? (campaignActive && liveProd.promo_price && liveProd.promo_price > 0 && liveProd.promo_price < liveProd.price ? liveProd.promo_price : liveProd.price)
                                : null;
                            const displayPrice = activePrice ? `$${activePrice.toLocaleString()}` : item.price;
                            return (
                            <div 
                                key={idx}
                                className={`p-6 sm:p-8 rounded-3xl border flex flex-col justify-between transition-all ${item.popular ? 'bg-gradient-to-b from-primary/10 via-surface-dark to-surface-dark border-primary/40 shadow-xl' : 'bg-surface-dark border-white/10'}`}
                            >
                                <div>
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="font-mono text-xs text-primary font-bold">{item.btu}</span>
                                        <span className={`font-mono text-xs font-bold ${isInStock ? 'text-emerald-400' : 'text-amber-400'}`}>
                                            {isInStock ? 'In-Stock Waipahu' : 'Out of Stock'}
                                        </span>
                                    </div>
                                    <h3 className="font-header font-bold text-xl uppercase text-white mb-1">
                                        LG {item.model}
                                    </h3>
                                    <p className="text-xs text-slate-300 mb-4">{item.coverage}</p>

                                    <div className="space-y-1.5 text-[11px] font-mono text-slate-400 border-t border-white/10 pt-3 mb-6">
                                        <div className="text-slate-200">&bull; {item.voltage}</div>
                                        <div>&bull; {item.plugType}</div>
                                        <div>&bull; {item.ceer}</div>
                                    </div>
                                </div>

                                <div className="border-t border-white/10 pt-4">
                                    <div className="flex items-baseline justify-between mb-3">
                                        <span className="text-2xl font-header font-black text-white">{displayPrice}</span>
                                        <span className="text-xs font-mono text-emerald-400">{activePrice ? `$${(activePrice - 45).toLocaleString()} after $45 rebate` : item.afterRebate}</span>
                                    </div>
                                    <div className="space-y-2">
                                        {expressError?.id === idPart && (
                                            <div role="alert" className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/30 text-[10px] text-rose-300 text-center">
                                                {expressError.message}{' '}
                                                <a href="tel:8084881111" className="underline font-bold text-white">
                                                    Call (808) 488-1111
                                                </a>
                                            </div>
                                        )}
                                        <button
                                            type="button"
                                            disabled={!isInStock || expressLoadingId !== null}
                                            onClick={async () => {
                                                if (!liveProd || !isInStock) return;
                                                setExpressLoadingId(liveProd.id);
                                                setExpressError(null);
                                                try {
                                                    await startExpressPickupCheckout({
                                                        product: { ...liveProd, stock: sellableStock },
                                                        activePrice: activePrice ?? liveProd.price,
                                                        cartItems,
                                                        addToCart,
                                                        syncInventory,
                                                    });
                                                } catch (err: any) {
                                                    setExpressLoadingId(null);
                                                    setExpressError({
                                                        id: idPart,
                                                        message:
                                                            err?.message ||
                                                            'Unable to open Express Pickup right now — please try again.',
                                                    });
                                                    syncInventory();
                                                }
                                            }}
                                            className="w-full py-3 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-header font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all shadow-md"
                                        >
                                            {expressLoadingId === liveProd?.id ? <Loader2 className="size-3.5 animate-spin shrink-0" /> : <Lock className="size-3.5 shrink-0" />}
                                            <span>{isInStock ? `Express Pickup ($0 • ${displayPrice})` : 'Sold Out'}</span>
                                        </button>
                                        <div className="grid grid-cols-2 gap-2">
                                            <button
                                                type="button"
                                                disabled={!isInStock}
                                                onClick={() => {
                                                    if (liveProd && isInStock) {
                                                        addToCart({ ...liveProd, stock: sellableStock }, { fulfillmentMode: 'delivery' });
                                                        openCart();
                                                    }
                                                }}
                                                className="w-full py-2.5 px-2.5 rounded-xl bg-primary/20 hover:bg-primary hover:text-slate-950 border border-primary/40 disabled:opacity-40 text-cyan-200 font-header font-bold text-[11px] uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all"
                                            >
                                                <ShoppingCart className="size-3.5 shrink-0" />
                                                <span>Cart / Delivery</span>
                                            </button>
                                            <Link 
                                                href={item.href}
                                                className="w-full py-2.5 px-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-white font-header font-bold text-[11px] uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all"
                                            >
                                                View Specs
                                            </Link>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            );
                        })}
                    </div>
                </section>

                {/* Electrical Plug Compatibility Guide */}
                <section className="mb-16 p-8 rounded-3xl bg-surface-dark border border-white/10">
                    <h2 className="text-xl sm:text-2xl font-header font-black uppercase text-white tracking-tight mb-4 text-center">
                        Electrical Plug Compatibility Guide
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-300 text-center max-w-2xl mx-auto mb-8 font-sans">
                        Check your living room wall outlet before ordering to ensure seamless plug-and-play installation.
                    </p>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 font-mono text-xs">
                        <div className="p-6 rounded-2xl bg-white/[0.02] border border-white/5 space-y-2">
                            <div className="text-emerald-400 font-bold uppercase">Standard 115V / 15A Outlet</div>
                            <div className="text-white font-bold text-sm">Fits: 12,000 BTU &amp; 14,000 BTU</div>
                            <p className="text-slate-400 font-sans text-xs leading-relaxed">
                                Standard 3-prong household outlet found in every Hawaiian living room. Zero special electrical work needed.
                            </p>
                        </div>

                        <div className="p-6 rounded-2xl bg-white/[0.02] border border-white/5 space-y-2">
                            <div className="text-cyan-400 font-bold uppercase">Dedicated 208/230V Circuit</div>
                            <div className="text-white font-bold text-sm">Fits: 18,000 BTU &amp; 23,500 BTU</div>
                            <p className="text-slate-400 font-sans text-xs leading-relaxed">
                                Features horizontal pin configuration. Delivers commercial cooling power for large open floor plans.
                            </p>
                        </div>
                    </div>
                </section>

                {/* FAQs */}
                <section className="mb-16">
                    <div className="text-center mb-8">
                        <h2 className="text-2xl sm:text-3xl font-header font-black uppercase text-white tracking-tight">
                            Living Room Window AC FAQs
                        </h2>
                    </div>

                    <div className="space-y-3 max-w-3xl mx-auto">
                        {FAQS.map((faq, idx) => (
                            <div key={idx} className="rounded-xl bg-white/[0.02] border border-white/10 overflow-hidden">
                                <button
                                    onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                                    className="w-full p-4 sm:p-5 text-left flex items-center justify-between gap-4 font-header font-bold text-sm text-white hover:text-primary transition-colors"
                                >
                                    <span>{faq.q}</span>
                                    <ChevronDown className={`size-4 shrink-0 transition-transform ${openFaq === idx ? 'rotate-180 text-primary' : 'text-slate-400'}`} />
                                </button>
                                <div className={`px-4 sm:px-5 pb-5 text-xs text-slate-300 leading-relaxed font-sans border-t border-white/5 pt-3 ${openFaq === idx ? 'block' : 'hidden'}`}>
                                        {faq.a}
                                    </div>
                            </div>
                        ))}
                    </div>
                </section>

                {/* Reviews */}
                <section className="mb-12">
                                    <QuickEstimateCapture
                    compact
                    defaultService='Window AC Installation'
                    heading='Request a $0 Living Room BTU, 115V/230V & Window Fit Estimate'
                    contextLabel='Buyer Guide: Living Room Window ACs'
                />

                <OahuEEATAuthorityBar topicTitle="Living Room Window AC — Oahu Technical & Buying Guide" />

                <ReviewsPavilion 
                        variant="marquee" 
                        title="Oahu Living Room Cooling Reviews"
                        subtitle="Homeowners who stay comfortable all day with Dual Inverter ACs"
                        limit={6}
                    />
                </section>

                <BackToTop />
            </div>
        </main>
    );
}
