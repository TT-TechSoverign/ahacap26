'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { 
    Plug, 
    Zap, 
    ArrowRight, 
    ShieldCheck, 
    CheckCircle2, 
    Warehouse, 
    ChevronDown, 
    Sparkles, 
    AlertCircle,
    Home,
    Check,
    Lock,
    Loader2
} from 'lucide-react';
import { Breadcrumb } from '@/components/Breadcrumb';
import { BackToTop } from '@/components/BackToTop';
import { TrackedPhoneLink } from '@/components/TrackedPhoneLink';
import { ReviewsPavilion } from '@/components/ReviewsPavilion';
import { WindowAcQuickShop } from '@/components/WindowAcQuickShop';
import { useLiveInventorySummary } from '@/lib/use-live-inventory';
import { startExpressPickupCheckout } from '@/lib/express-pickup';
import { hasValidPromoPrice } from '@/lib/quick-find';
import { isCampaignActive } from '@/lib/utils';

import { OahuEEATAuthorityBar } from '@/components/OahuEEATAuthorityBar';
import { QuickEstimateCapture } from '@/components/QuickEstimateCapture';

const FAQS = [
    {
        q: "What is the largest BTU window AC that runs on a standard 115V outlet?",
        a: "Thanks to LG Dual Inverter variable-speed compressor technology, units up to 14,000 BTU (such as the LW1522FVSM) can operate on a standard 115V 15-amp circuit with a standard NEMA 5-15P plug, cooling up to 700 sq ft (AHAM) without requiring a 230V line."
    },
    {
        q: "Will a 115V Dual Inverter window AC trip my home's circuit breaker?",
        a: "Traditional non-inverter units draw massive startup current spikes (often 30 to 40 amps for a split second) when the compressor kicks on, tripping older breakers. LG Dual Inverters feature soft-start electronics that gradually ramp up power, virtually eliminating breaker trips."
    },
    {
        q: "Can I use an extension cord with a 115V window air conditioner?",
        a: "We strongly recommend plugging directly into a wall receptacle. If necessary, only use a heavy-duty, 14-gauge or 12-gauge appliance-rated extension cord rated for 15 amps to prevent overheating and voltage drop."
    },
    {
        q: "Do 115V window ACs qualify for the $45 Hawaii Energy cash rebate?",
        a: "Yes! All qualifying Energy Star certified Dual Inverter window models (6,000, 8,000, 10,000, 12,000, and 14,000 BTU) qualify for an official $45 cash rebate from Hawaii Energy."
    }
];

export default function LowVoltageWindowAcPage() {
    const [openFaq, setOpenFaq] = useState<number | null>(0);
    const { products: liveProducts } = useLiveInventorySummary();
    const [fulfillmentMode, setFulfillmentMode] = useState<'pickup' | 'delivery'>('pickup');
    const [expressLoadingId, setExpressLoadingId] = useState<number | null>(null);
    const [expressError, setExpressError] = useState<string>('');
    const campaignActive = isCampaignActive();
    const getLiveUnit = (id: number, fallbackPrice: number, fallbackStock: number) => {
        const found = liveProducts.find((p) => p.id === id);
        const activePrice = found && campaignActive && hasValidPromoPrice(found.price, found.promo_price)
            ? Number(found.promo_price)
            : Number(found?.price ?? fallbackPrice);
        return {
            product: found,
            price: activePrice,
            stock: found?.stock ?? fallbackStock,
        };
    };
    const handleExpressBuy = async (id: number) => {
        if (expressLoadingId !== null) return;
        const found = liveProducts.find((p) => p.id === id);
        if (!found || (found.stock || 0) <= 0) return;
        setExpressLoadingId(id);
        setExpressError('');
        try {
            const activePrice = campaignActive && hasValidPromoPrice(found.price, found.promo_price) ? Number(found.promo_price) : Number(found.price);
            await startExpressPickupCheckout({
                product: found,
                activePrice,
                fulfillmentMode,
            });
        } catch (err: any) {
            setExpressError(err?.message || 'Unable to open Express Checkout.');
            setExpressLoadingId(null);
        }
    };
    const u1 = getLiveUnit(1, 560, 15);
    const u11 = getLiveUnit(11, 395, 17);
    const u3 = getLiveUnit(3, 650, 14);
    const u4 = getLiveUnit(4, 745, 19);
    const u5 = getLiveUnit(5, 785, 42);

    return (
        <main className="bg-[#0a0e14] text-white min-h-screen selection:bg-primary selection:text-white pt-[92px] md:pt-[180px] pb-36 lg:pb-24">
            <div className="max-w-5xl mx-auto px-4 sm:px-6">
                
                <div className="mb-6">
                    <Breadcrumb items={[{ name: '115V Standard Plug Window AC' }]} />
                </div>

                {/* Hero */}
                <section className="text-center mb-12 sm:mb-16">
                    <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 border border-primary/30 text-primary font-mono text-[11px] font-bold uppercase tracking-wider mb-6">
                        <Plug className="size-3.5" />
                        <span>NEMA 5-15P Standard Wall Plug &bull; Up to 14,000 BTU</span>
                    </div>

                    <h1 className="text-3xl sm:text-5xl lg:text-6xl font-header font-black uppercase tracking-tight text-white mb-6 leading-tight">
                        115V Window AC Units <span className="text-primary italic">Oahu</span>
                    </h1>

                    <p className="max-w-3xl mx-auto text-slate-300 text-sm sm:text-base leading-relaxed mb-8">
                        No electrician required. No expensive 230-volt rewiring. Plug our high-efficiency LG Dual Inverter & GE Built-In window air conditioners directly into any standard 15-amp, 3-prong household outlet. Available from 6,000 up to 14,000 BTU.
                    </p>

                    <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center gap-3">
                        <a 
                            href="#in-stock-waipahu-models"
                            className="w-full sm:w-auto px-7 py-4 rounded-xl bg-primary text-slate-950 font-header font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 hover:bg-cyan-300 transition-all shadow-lg shadow-primary/20 hover:scale-[1.02]"
                        >
                            <span>Order 115V In-Stock Models ($395+) &darr;</span>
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
                            eventLabel="115V AC Call"
                            className="w-full sm:w-auto px-6 py-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-header font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-all"
                        />
                    </div>
                </section>

                <WindowAcQuickShop
                    modelIds={[1, 5, 3, 11]}
                    title="In-Stock 115V Standard-Plug Window ACs ($395–$785)"
                    subheading="Plug-and-play 115V LG Standard & Dual Inverter models (up to 14,000 BTU!) in stock in Waipahu. Free warehouse pickup by appointment or $50 flat Oahu delivery."
                />

                {/* 115V Lineup Grid */}
                <section className="mb-16">
                    <div className="text-center mb-6 space-y-3">
                        <span className="font-mono text-xs text-primary uppercase font-bold tracking-widest block">
                            IN-STOCK WAIPAHU INVENTORY
                        </span>
                        <h2 className="text-2xl sm:text-3xl font-header font-black uppercase text-white">
                            Standard 115V Models by Room Size
                        </h2>
                        <div className="inline-flex rounded-xl bg-slate-950 border border-white/15 p-1 text-[10px] font-mono">
                            <button type="button" onClick={() => setFulfillmentMode('pickup')} className={`px-3 py-1.5 rounded-lg font-bold uppercase ${fulfillmentMode === 'pickup' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400'}`}>Free Pickup ($0)</button>
                            <button type="button" onClick={() => setFulfillmentMode('delivery')} className={`px-3 py-1.5 rounded-lg font-bold uppercase ${fulfillmentMode === 'delivery' ? 'bg-cyan-400 text-slate-950' : 'text-slate-400'}`}>+$50 Oahu Delivery</button>
                        </div>
                        {expressError && (
                            <div role="alert" className="max-w-xl mx-auto p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
                                {expressError} <a href="tel:8084881111" className="underline text-white">(808) 488-1111</a>
                            </div>
                        )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                        {[
                            { id: 1, unit: u1, btu: '6,000 BTU', mpn: 'LW6023IVSM', desc: 'Cools up to 260 sq ft AHAM (220 Oahu). 15.5 CEER Dual Inverter.', badge: '$45 Rebate', href: '/shop/1-lg-dual-inverter-6-000-btu-lw6023ivsm' },
                            { id: 11, unit: u11, btu: '8,000 BTU', mpn: 'LW8024RD', desc: 'Cools up to 350 sq ft AHAM (280 Oahu). 12.0 CEER Standard Value.', badge: 'Best Value', href: '/shop/11-lg-8-000-btu-lw8024rd' },
                            { id: 3, unit: u3, btu: '10,000 BTU', mpn: 'LW1022IVSM', desc: 'Cools up to 450 sq ft AHAM (330 Oahu). 15.0 CEER Dual Inverter.', badge: '$45 Rebate', href: '/shop/3-lg-dual-inverter-10-000-btu-lw1022ivsm' },
                            { id: 4, unit: u4, btu: '12,000 BTU', mpn: 'LW1222IVSM', desc: 'Cools up to 550 sq ft AHAM (380 Oahu). 15.0 CEER Dual Inverter.', badge: '$45 Rebate', href: '/shop/4-lg-dual-inverter-12-000-btu-lw1222ivsm' },
                            { id: 5, unit: u5, btu: '14,000 BTU', mpn: 'LW1522FVSM', desc: 'Cools up to 700 sq ft AHAM (450 Oahu) on a 115V 15A plug! 14.7 CEER.', badge: '$45 Rebate', href: '/shop/5-lg-dual-inverter-14-000-btu-lw1522fvsm' },
                        ].map((card) => (
                            <div key={card.id} className="p-4 rounded-2xl bg-surface-dark border border-white/10 hover:border-primary/40 transition-all flex flex-col justify-between gap-3">
                                <div className="space-y-1.5">
                                    <span className="text-primary font-mono text-xs font-bold uppercase">{card.btu} • ${card.unit.price}</span>
                                    <Link href={card.href} className="block font-header font-bold text-lg text-white hover:text-cyan-300">{card.mpn}</Link>
                                    <p className="text-xs text-slate-300 font-sans">{card.desc}</p>
                                    <div className={`text-[11px] font-mono ${card.unit.stock > 0 ? 'text-emerald-400' : 'text-amber-300'}`}>
                                        {card.unit.stock > 0 ? `${card.unit.stock} In Stock • ${card.badge}` : `Temporarily OOS • ${card.badge}`}
                                    </div>
                                </div>
                                <div className="space-y-1.5">
                                    <button
                                        type="button"
                                        disabled={expressLoadingId !== null || card.unit.stock <= 0}
                                        onClick={() => handleExpressBuy(card.id)}
                                        className="w-full py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-header font-black text-[10px] uppercase tracking-wider inline-flex items-center justify-center gap-1"
                                    >
                                        {expressLoadingId === card.id ? <Loader2 className="size-3 animate-spin" /> : <Lock className="size-3" />}
                                        <span>{card.unit.stock <= 0 ? 'Sold Out' : `Buy $${fulfillmentMode === 'delivery' ? card.unit.price + 50 : card.unit.price}`}</span>
                                    </button>
                                    <Link href={card.href} className="block text-center text-[10px] font-mono text-cyan-300 hover:underline">
                                        3D Fit &amp; Specs &rarr;
                                    </Link>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>

                {/* Breaker Tripping Breakdown */}
                <section className="mb-16 p-8 rounded-3xl bg-slate-900/80 border border-white/10">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
                        <div className="space-y-4">
                            <span className="font-mono text-[10px] text-primary uppercase tracking-[0.3em] font-bold block">
                                SOFT-START INVERTER TECHNOLOGY
                            </span>
                            <h2 className="text-2xl sm:text-3xl font-header font-black uppercase text-white tracking-tight">
                                Stop Tripping Older Plantation Home Breakers
                            </h2>
                            <p className="text-xs sm:text-sm text-slate-300 font-sans leading-relaxed">
                                Many historic homes in Kaimuki, Kalihi, Pearl City, and Kailua have older 15-amp wiring. When a conventional AC compressor clicks on, it creates a massive electrical surge that trips the breaker. Our LG Dual Inverter compressors ramp up smoothly from zero, eliminating inrush current spikes.
                            </p>
                            <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 text-xs text-slate-300 font-sans">
                                <strong>Clean Jobsite Standard:</strong> Our technicians lay protective floor drop cloths under every unit during work, leaving your home cleaner than when we arrived.
                            </div>
                        </div>

                        <div className="p-6 rounded-2xl bg-white/[0.02] border border-white/5 space-y-4 text-center">
                            <Warehouse className="size-10 text-primary mx-auto" />
                            <h3 className="font-header font-bold text-lg uppercase text-white">Same-Day Waipahu Pickup</h3>
                            <p className="text-xs text-slate-300">
                                Reserve online and pick up at 94-150 Leoleo St #203 by appointment, or choose flat $50 Oahu delivery.
                            </p>
                            <Link href="/shop" className="inline-flex px-6 py-3 rounded-xl bg-primary text-slate-950 font-header font-bold text-xs uppercase tracking-wider">
                                Browse 115V Catalog
                            </Link>
                        </div>
                    </div>
                </section>

                {/* FAQs */}
                <section className="mb-16">
                    <div className="text-center mb-8">
                        <h2 className="text-2xl sm:text-3xl font-header font-black uppercase text-white tracking-tight">
                            115V Window AC FAQs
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

                <QuickEstimateCapture
                    defaultService='Window AC Installation'
                    heading='Request a $0 115V Standard-Plug Room Sizing & Installation Estimate'
                    contextLabel='Buyer Guide: 115V Window ACs'
                />

                <OahuEEATAuthorityBar topicTitle="115V Standard Plug Window AC — Oahu Technical & Buying Guide" />

                <ReviewsPavilion 
                    variant="marquee" 
                    title="115V Window AC Customer Reviews"
                    subtitle="Oahu homeowners enjoying effortless plug-and-play cooling"
                    limit={6}
                />

                <BackToTop />
            </div>
        </main>
    );
}
