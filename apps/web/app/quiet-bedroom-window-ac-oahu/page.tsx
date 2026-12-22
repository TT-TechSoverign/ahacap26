'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { 
    Moon, 
    Volume2, 
    Zap, 
    DollarSign, 
    ShieldCheck, 
    ArrowRight, 
    CheckCircle2, 
    Warehouse, 
    Truck, 
    Sparkles, 
    ChevronDown, 
    Clock,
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

const BEDROOM_MODELS = [
    {
        btu: '6,000 BTU',
        model: 'LW6023IVSM',
        roomSize: 'Standard Bedrooms (Up to 260 sq. ft. AHAM / 220 sq. ft. Oahu)',
        noise: '44 dB Sleep Mode',
        ceer: 'CEER 15.5 Energy Star',
        plug: 'Standard 115V / 15A Plug',
        price: '$560',
        afterRebate: '$515 after $45 rebate',
        popular: true,
        slug: '1-lg-dual-inverter-6-000-btu-lw6023ivsm'
    },
    {
        btu: '10,000 BTU',
        model: 'LW1022IVSM',
        roomSize: 'Master Bedrooms & Suites (Up to 450 sq. ft. AHAM / 330 sq. ft. Oahu)',
        noise: '44 dB Sleep Mode',
        ceer: 'CEER 15.0 Energy Star',
        plug: 'Standard 115V / 15A Plug',
        price: '$650',
        afterRebate: '$605 after $45 rebate',
        slug: '3-lg-dual-inverter-10-000-btu-lw1022ivsm'
    },
    {
        btu: '8,000 BTU',
        model: 'LW8022IVSM',
        roomSize: 'Medium Bedrooms (Up to 350 sq. ft. AHAM / 280 sq. ft. Oahu) — See In-Stock 6k ($560) & 10k ($650)',
        noise: '44 dB Sleep Mode',
        ceer: 'CEER 15.5 Energy Star',
        plug: 'Standard 115V / 15A Plug',
        price: '$595',
        afterRebate: '$550 after $45 rebate',
        slug: '2-lg-dual-inverter-8-000-btu-lw8022ivsm'
    }
];

const FAQS = [
    {
        q: "Why are traditional window ACs so loud in bedrooms?",
        a: "Old-style single-speed window ACs cycle their compressors strictly on and off. Whenever room temperature rises, the compressor engages with a loud mechanical 'thunk' and runs at 100% capacity (58–64 dB), shuddering the window frame and waking light sleepers. Variable-speed LG Dual Inverter (44 dB sleep mode) & GE R-32 Built-In Inverter (48 dB) units gently modulate compressor speed, eliminating start-stop noise."
    },
    {
        q: "What does 44 decibels (dB) sound like?",
        a: "44 dB is quieter than a normal conversational voice (60 dB) and comparable to a quiet suburban library or light rain rustling leaves. You hear only a gentle, steady whoosh of cool conditioned air."
    },
    {
        q: "Can I run this unit on my existing bedroom outlet?",
        a: "Yes! All three bedroom models (6k, 8k, and 10k BTU) operate on standard 115V 15-amp household wall outlets. No special 230V wiring or expensive electrical upgrades are required."
    },
    {
        q: "Do these bedroom units qualify for the $45 Hawaii Energy rebate?",
        a: "Yes! Every model featured here is Energy Star certified and qualifies for a $45 Hawaii Energy cash rebate. We provide the official pre-approved application form PDF with your purchase."
    }
];

export default function QuietBedroomWindowAcPage() {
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
                    <Breadcrumb items={[{ name: 'Quiet Bedroom Window AC' }]} />
                </div>

                {/* Hero */}
                <section className="text-center mb-8 sm:mb-12">
                    <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 border border-primary/30 text-primary font-mono text-[11px] font-bold uppercase tracking-wider mb-6">
                        <Moon className="size-3.5" />
                        <span>44 dB Sleep Mode &bull; Dual Inverter Technology</span>
                    </div>

                    <h1 className="text-3xl sm:text-5xl lg:text-6xl font-header font-black uppercase tracking-tight text-white mb-6 leading-tight">
                        Ultra-Quiet Bedroom <span className="text-primary italic">Window ACs Oahu</span>
                    </h1>

                    <p className="max-w-3xl mx-auto text-slate-300 text-sm sm:text-base leading-relaxed mb-8">
                        Stop waking up to loud compressor shudder and rattling window frames. Our in-stock LG Dual Inverter bedroom units operate at a whisper-quiet <strong>44 dB</strong> (and GE R-32 Built-In Inverters at 48 dB) while slashing overnight HECO electric power bills.
                    </p>

                    <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4">
                        <a 
                            href="#quiet-bedroom-models"
                            className="w-full sm:w-auto px-7 py-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-header font-black text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-all shadow-lg shadow-emerald-500/20 hover:scale-[1.02]"
                        >
                            Order 44dB Bedroom ACs ($560+) &darr;
                        </a>
                        <a
                            href="#quick-estimate"
                            className="w-full sm:w-auto px-6 py-4 rounded-xl bg-primary/15 hover:bg-primary/25 border border-primary/40 text-cyan-300 font-header font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-all"
                        >
                            <span>Request $0 Install Estimate &darr;</span>
                        </a>
                        <TrackedPhoneLink 
                            phone="8084881111"
                            display="Call (808) 488-1111"
                            eventLabel="Quiet Bedroom Page Call"
                            className="w-full sm:w-auto px-6 py-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-header font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-all"
                        />
                    </div>
                    <details className="mt-4 max-w-2xl mx-auto rounded-2xl bg-slate-900/85 border border-cyan-500/30 text-left overflow-hidden shadow-lg">
                        <summary className="cursor-pointer list-none px-4 py-2.5 flex items-center justify-between gap-2 text-xs font-header font-bold uppercase tracking-wider text-cyan-300 hover:text-white transition-colors">
                            <span>⚡ Hold a 44dB Bedroom Unit ($0) or Request Jalousie Install Quote</span>
                            <span className="font-mono text-[11px] text-emerald-400 shrink-0">Open &darr;</span>
                        </summary>
                        <div className="px-3 pb-3 pt-1 border-t border-white/10">
                            <QuickEstimateCapture
                                id="quiet-bedroom-hero-callback"
                                compact
                                defaultService="Window AC Installation"
                                heading="Request $0 Quiet Bedroom AC Hold or Install Quote"
                                subheading="By Appointment First • Leave your phone number and our Waipahu coordinator will call back before any charge."
                                contextLabel="Quiet Bedroom Hero Callback"
                            />
                        </div>
                    </details>
                </section>

                {/* Curated Bedroom Models (Elevated directly below Hero for mobile 375x812 conversion velocity) */}
                <section id="quiet-bedroom-models" className="scroll-mt-28 md:scroll-mt-48 mb-16">
                    <div className="text-center mb-10">
                        <span className="font-mono text-[10px] text-primary uppercase tracking-[0.3em] font-bold block mb-1">
                            IN-STOCK WAIPAHU WAREHOUSE
                        </span>
                        <h2 className="text-2xl sm:text-4xl font-header font-black uppercase text-white tracking-tight">
                            Ultra-Quiet Bedroom Inverter Lineup
                        </h2>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        {BEDROOM_MODELS.map((item, idx) => {
                            const idPart = parseInt(item.slug.split('-')[0], 10);
                            const liveProd = liveProducts.find(p => p.id === idPart);
                            const sellableStock = liveProd ? resolveSellableStock(liveProd as any, Number(liveProd.stock || 0)) : 0;
                            const alt6k = liveProducts.find(p => p.id === 1 && resolveSellableStock(p as any, Number(p.stock || 0)) > 0);
                            const alt10k = liveProducts.find(p => p.id === 3 && resolveSellableStock(p as any, Number(p.stock || 0)) > 0);
                            const alt8kStd = liveProducts.find(p => p.id === 11 && resolveSellableStock(p as any, Number(p.stock || 0)) > 0);
                            const isInStock = sellableStock > 0;
                            const activePrice = liveProd
                                ? (campaignActive && liveProd.promo_price && liveProd.promo_price > 0 && liveProd.promo_price < liveProd.price ? liveProd.promo_price : liveProd.price)
                                : null;
                            const displayPrice = activePrice ? `$${activePrice.toLocaleString()}` : item.price;
                            return (
                            <div 
                                key={idx}
                                className={`p-6 rounded-3xl border flex flex-col justify-between transition-all ${item.popular ? 'bg-gradient-to-b from-primary/10 via-surface-dark to-surface-dark border-primary/40 shadow-xl' : 'bg-surface-dark border-white/10'}`}
                            >
                                <div>
                                    {item.popular && (
                                        <span className="inline-block px-3 py-1 rounded-full bg-primary text-slate-950 font-mono text-[9px] font-black uppercase tracking-wider mb-3">
                                            #1 Bedroom Pick on Oahu
                                        </span>
                                    )}
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="font-mono text-xs text-primary font-bold">{item.btu}</span>
                                        <span className={`font-mono text-xs font-bold ${isInStock ? 'text-emerald-400' : 'text-amber-400'}`}>
                                            {isInStock ? `$45 Rebate • ${sellableStock} In Stock` : 'Out of Stock • $45 Rebate'}
                                        </span>
                                    </div>
                                    <h3 className="font-header font-bold text-xl uppercase text-white mb-1">
                                        LG {item.model}
                                    </h3>
                                    <p className="text-xs text-slate-300 mb-4">{item.roomSize}</p>

                                    <div className="space-y-1.5 text-[11px] font-mono text-slate-400 border-t border-white/10 pt-3 mb-6">
                                        <div className="flex items-center gap-1.5 text-primary">
                                            <Volume2 className="size-3.5" />
                                            <span>{item.noise}</span>
                                        </div>
                                        <div>&bull; {item.ceer}</div>
                                        <div>&bull; {item.plug}</div>
                                    </div>
                                </div>

                                <div className="border-t border-white/10 pt-4 space-y-2">
                                    <div className="flex items-baseline justify-between mb-1">
                                        <span className="text-2xl font-header font-black text-white">{displayPrice}</span>
                                        <span className="text-xs font-mono text-emerald-400">
                                            {isInStock
                                                ? (activePrice ? `$${(activePrice - 45).toLocaleString()} after $45 rebate` : item.afterRebate)
                                                : '6k ($560) & 10k ($650) In Stock'}
                                        </span>
                                    </div>
                                    {expressError?.id === idPart && (
                                        <div role="alert" className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/30 text-[10px] text-rose-300 text-center">
                                            {expressError.message}{' '}
                                            <a href="tel:8084881111" className="underline font-bold text-white">
                                                Call (808) 488-1111
                                            </a>
                                        </div>
                                    )}
                                    {isInStock && liveProd ? (
                                        <>
                                            <button
                                                type="button"
                                                disabled={expressLoadingId !== null}
                                                onClick={async () => {
                                                    if (expressLoadingId !== null) return;
                                                    setExpressLoadingId(idPart);
                                                    setExpressError(null);
                                                    try {
                                                        await startExpressPickupCheckout({
                                                            product: { ...liveProd, stock: sellableStock },
                                                            activePrice: activePrice || liveProd.price,
                                                            cartItems,
                                                            addToCart,
                                                            syncInventory,
                                                        });
                                                    } catch (err: any) {
                                                        setExpressError({
                                                            id: idPart,
                                                            message: err?.message || 'Unable to open Express Pickup.',
                                                        });
                                                        setExpressLoadingId(null);
                                                    }
                                                }}
                                                className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-slate-950 font-header font-black text-[11px] uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all shadow-md disabled:opacity-60"
                                            >
                                                {expressLoadingId === idPart ? (
                                                    <>
                                                        <Loader2 className="size-3.5 animate-spin shrink-0" />
                                                        <span>Opening Pickup...</span>
                                                    </>
                                                ) : (
                                                    <>
                                                        <Lock className="size-3.5 shrink-0" />
                                                        <span>Express Pickup ($0)</span>
                                                    </>
                                                )}
                                            </button>
                                            <div className="grid grid-cols-2 gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        addToCart({ ...liveProd, stock: sellableStock }, { fulfillmentMode: 'delivery' });
                                                        openCart();
                                                    }}
                                                    className="w-full py-2.5 px-2 rounded-xl bg-primary/15 hover:bg-primary hover:text-slate-950 border border-primary/40 text-cyan-200 font-header font-bold text-[10px] uppercase tracking-wider flex items-center justify-center gap-1 transition-all"
                                                >
                                                    <ShoppingCart className="size-3 shrink-0" />
                                                    <span>Cart / Delivery</span>
                                                </button>
                                                <Link 
                                                    href={`/shop/${item.slug}`}
                                                    className="w-full py-2.5 px-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-white font-header font-bold text-[10px] uppercase tracking-wider flex items-center justify-center gap-1 transition-all"
                                                >
                                                    3D Fit &amp; Specs
                                                </Link>
                                            </div>
                                        </>
                                    ) : idPart === 2 && (alt6k || alt10k || alt8kStd) ? (
                                        <div className="space-y-1.5">
                                            <div className="grid grid-cols-2 gap-2">
                                                {alt6k && (
                                                    <button
                                                        type="button"
                                                        disabled={expressLoadingId !== null}
                                                        onClick={async () => {
                                                            setExpressLoadingId(1);
                                                            setExpressError(null);
                                                            try {
                                                                await startExpressPickupCheckout({
                                                                    product: alt6k,
                                                                    activePrice: alt6k.price,
                                                                    cartItems,
                                                                    addToCart,
                                                                    syncInventory,
                                                                });
                                                            } catch (err: any) {
                                                                setExpressError({ id: 2, message: err?.message || 'Unable to open Express Pickup.' });
                                                                setExpressLoadingId(null);
                                                            }
                                                        }}
                                                        className="py-2.5 px-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500 hover:text-slate-950 border border-emerald-500/35 text-emerald-300 font-header font-black text-[10px] uppercase tracking-wider transition-all disabled:opacity-60"
                                                    >
                                                        Buy 6k (${alt6k.price})
                                                    </button>
                                                )}
                                                {alt10k && (
                                                    <button
                                                        type="button"
                                                        disabled={expressLoadingId !== null}
                                                        onClick={async () => {
                                                            setExpressLoadingId(3);
                                                            setExpressError(null);
                                                            try {
                                                                await startExpressPickupCheckout({
                                                                    product: alt10k,
                                                                    activePrice: alt10k.price,
                                                                    cartItems,
                                                                    addToCart,
                                                                    syncInventory,
                                                                });
                                                            } catch (err: any) {
                                                                setExpressError({ id: 2, message: err?.message || 'Unable to open Express Pickup.' });
                                                                setExpressLoadingId(null);
                                                            }
                                                        }}
                                                        className="py-2.5 px-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500 hover:text-slate-950 border border-emerald-500/35 text-emerald-300 font-header font-black text-[10px] uppercase tracking-wider transition-all disabled:opacity-60"
                                                    >
                                                        Buy 10k (${alt10k.price})
                                                    </button>
                                                )}
                                            </div>
                                            {alt8kStd && (
                                                <button
                                                    type="button"
                                                    disabled={expressLoadingId !== null}
                                                    onClick={async () => {
                                                        setExpressLoadingId(11);
                                                        setExpressError(null);
                                                        try {
                                                            await startExpressPickupCheckout({
                                                                product: alt8kStd,
                                                                activePrice: alt8kStd.price,
                                                                cartItems,
                                                                addToCart,
                                                                syncInventory,
                                                            });
                                                        } catch (err: any) {
                                                            setExpressError({ id: 2, message: err?.message || 'Unable to open Express Pickup.' });
                                                            setExpressLoadingId(null);
                                                        }
                                                    }}
                                                    className="w-full py-2 px-2 rounded-xl bg-cyan-500/10 hover:bg-cyan-400 hover:text-slate-950 border border-cyan-500/35 text-cyan-200 font-header font-bold text-[10px] uppercase tracking-wider transition-all disabled:opacity-60"
                                                >
                                                    Or Pickup 8k Standard (${alt8kStd.price})
                                                </button>
                                            )}
                                        </div>
                                    ) : (
                                        <Link 
                                            href={`/shop/${item.slug}`}
                                            className="w-full py-2.5 px-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-white font-header font-bold text-[11px] uppercase tracking-wider flex items-center justify-center gap-1 transition-all"
                                        >
                                            View Specs &amp; Waitlist
                                        </Link>
                                    )}
                                </div>
                            </div>
                            );
                        })}
                    </div>

                    <WindowAcQuickShop
                        modelIds={[1, 3, 4, 11]}
                        estimateHref="#quick-estimate"
                        title="Live Waipahu Quiet Bedroom Inverter & Value Inventory"
                    />
                </section>

                {/* Decibel Acoustic Comparison Visualizer */}
                <section className="mb-16 p-8 rounded-3xl bg-surface-dark border border-white/10 shadow-2xl">
                    <div className="text-center mb-8">
                        <span className="font-mono text-[10px] text-primary uppercase tracking-[0.3em] font-bold block mb-1">
                            ACOUSTIC SPECTRUM COMPARISON
                        </span>
                        <h2 className="text-2xl sm:text-3xl font-header font-black uppercase text-white tracking-tight">
                            How Loud Is 44 Decibels Compared to Other Sounds?
                        </h2>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div className="p-5 rounded-2xl bg-white/[0.02] border border-white/5 space-y-2">
                            <span className="text-2xl font-header font-black text-slate-400">30 dB</span>
                            <div className="font-header font-bold text-sm uppercase text-white">Whisper / Quiet Library</div>
                            <p className="text-xs text-slate-400 font-sans leading-relaxed">
                                Barely audible background room acoustics.
                            </p>
                        </div>

                        <div className="p-5 rounded-2xl bg-primary/10 border border-primary/40 space-y-2 relative overflow-hidden">
                            <span className="text-2xl font-header font-black text-primary">44 dB</span>
                            <div className="font-header font-bold text-sm uppercase text-white">LG Dual Inverter Sleep Mode</div>
                            <p className="text-xs text-slate-200 font-sans leading-relaxed">
                                Gentle, steady airflow whisper. Zero abrupt compressor start-up shudder.
                            </p>
                            <span className="absolute top-2 right-2 text-[9px] font-mono uppercase bg-primary text-slate-950 font-bold px-2 py-0.5 rounded-full">
                                Our Units
                            </span>
                        </div>

                        <div className="p-5 rounded-2xl bg-white/[0.02] border border-white/5 space-y-2">
                            <span className="text-2xl font-header font-black text-slate-400">55 dB</span>
                            <div className="font-header font-bold text-sm uppercase text-white">Kitchen Refrigerator</div>
                            <p className="text-xs text-slate-400 font-sans leading-relaxed">
                                Standard refrigerator motor humming in quiet room.
                            </p>
                        </div>

                        <div className="p-5 rounded-2xl bg-red-500/5 border border-red-500/20 space-y-2">
                            <span className="text-2xl font-header font-black text-red-400">62+ dB</span>
                            <div className="font-header font-bold text-sm uppercase text-white">Old Window AC</div>
                            <p className="text-xs text-slate-400 font-sans leading-relaxed">
                                Abrupt loud compressor cycle that shudders window louvers.
                            </p>
                        </div>
                    </div>
                </section>

                {/* Overnight HECO Economics (~44.2¢/kWh) */}
                <section className="mb-16 p-8 rounded-3xl bg-slate-900/70 border border-white/10">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
                        <div className="space-y-4">
                            <span className="font-mono text-[10px] text-emerald-400 uppercase tracking-[0.3em] font-bold block">
                                SLEEP COOL &bull; SAVE MONEY
                            </span>
                            <h2 className="text-2xl sm:text-3xl font-header font-black uppercase text-white tracking-tight">
                                Run Overnight for Under $1.10 per Night
                            </h2>
                            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed font-sans">
                                Hawaii has the highest electricity tariff in America (~44.2¢/kWh). Running an old, inefficient 9.8 CEER window AC all night burns through cash. The LG Dual Inverter throttles its motor down to low speed once the bedroom reaches setpoint, drawing just 250–320 Watts.
                            </p>
                            <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-mono">
                                <strong>Average Household Savings:</strong> $62 to $78 monthly when replacing an old bedroom unit.
                            </div>
                        </div>

                        <div className="p-6 rounded-2xl bg-white/[0.02] border border-white/5 space-y-4">
                            <div className="text-xs font-mono uppercase text-slate-400">Overnight 8-Hour Run Cost (Oahu HECO Rates)</div>
                            <div className="space-y-3 font-mono text-xs">
                                <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 flex justify-between items-center">
                                    <span className="text-slate-300">Older Single-Speed 8K BTU:</span>
                                    <span className="text-red-400 font-bold">~$3.18 / Night</span>
                                </div>
                                <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex justify-between items-center">
                                    <span className="text-slate-200">LG Dual Inverter 8K BTU:</span>
                                    <span className="text-emerald-400 font-bold">~$0.98 / Night</span>
                                </div>
                            </div>
                            <p className="text-[11px] text-slate-400 font-sans text-center">
                                Qualifies for a <strong className="text-white">$45 Hawaii Energy cash rebate</strong> on qualifying models.
                            </p>
                        </div>
                    </div>
                </section>

                {/* Pickup & Delivery Reassurance */}
                <section className="mb-16 p-6 rounded-2xl bg-white/[0.02] border border-white/10 text-center flex flex-col sm:flex-row items-center justify-around gap-4 font-mono text-xs text-slate-300">
                    <div className="flex items-center gap-2">
                        <Warehouse className="size-4 text-primary shrink-0" />
                        <span>Free Central Waipahu Pickup (by appointment)</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <Truck className="size-4 text-primary shrink-0" />
                        <span>Flat $50 Oahu Delivery</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <ShieldCheck className="size-4 text-emerald-400 shrink-0" />
                        <span>1-Yr LG / 2-Yr GE Manufacturer Warranty</span>
                    </div>
                </section>

                {/* FAQs */}
                <section className="mb-16">
                    <div className="text-center mb-8">
                        <h2 className="text-2xl sm:text-3xl font-header font-black uppercase text-white tracking-tight">
                            Quiet Bedroom AC FAQs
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
                    heading='Request a $0 Quiet 44dB Bedroom Jalousie / Slider Installation Quote'
                    contextLabel='Buyer Guide: Quiet Bedroom Window AC'
                />

                <OahuEEATAuthorityBar topicTitle="Quiet Bedroom Window AC — Oahu Technical & Buying Guide" />

                <ReviewsPavilion 
                        variant="marquee" 
                        title="Oahu Light Sleepers Rest Easy"
                        subtitle="Homeowners who upgraded their bedrooms to quiet Dual Inverters"
                        limit={6}
                    />
                </section>

                <BackToTop />
            </div>
        </main>
    );
}
