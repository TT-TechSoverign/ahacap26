'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { 
    Zap, 
    ShieldCheck, 
    ArrowRight, 
    Moon, 
    CheckCircle2, 
    Warehouse, 
    ChevronDown, 
    Sparkles, 
    Volume2,
    Bed,
    Plug,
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
        q: "Can a 6,000 or 8,000 BTU window AC plug into a regular wall outlet?",
        a: "Yes! Both 6,000 and 8,000 BTU units use standard 115-volt 3-prong household plugs (NEMA 5-15P) and draw very low running amps, so they operate safely on standard 15-amp residential circuits without tripping breakers."
    },
    {
        q: "What room size does an 8,000 BTU window AC cool in Hawaii?",
        a: "An 8,000 BTU unit cools bedrooms up to 280 sq. ft. in uninsulated single-wall Hawaii homes with trade-wind or afternoon sun exposure (and up to 350 sq. ft. in insulated AHAM-rated rooms)."
    },
    {
        q: "How quiet are the 6,000 and 8,000 BTU LG Dual Inverter & GE models?",
        a: "In low sleep mode, LG Dual Inverter bedroom models operate at just 44 dB—quieter than a normal conversational whisper—while budget LG Standard (52 dB) and GE 8,200 BTU 26-inch Built-In (54 dB) models provide dependable, steady airflow."
    },
    {
        q: "Do these models qualify for the $45 Hawaii Energy cash rebate?",
        a: "Yes! Qualifying Energy Star certified Dual Inverter window ACs qualify for an official $45 cash rebate from Hawaii Energy. We provide the official pre-approved application form PDF."
    }
];

export default function SmallRoomWindowAcPage() {
    const [openFaq, setOpenFaq] = useState<number | null>(0);
    const { products: liveProducts } = useLiveInventorySummary();
    const [fulfillmentMode, setFulfillmentMode] = useState<'pickup' | 'delivery'>('pickup');
    const [expressLoadingId, setExpressLoadingId] = useState<number | null>(null);
    const [expressError, setExpressError] = useState<string>('');
    const campaignActive = isCampaignActive();
    const live6k = liveProducts.find((p) => p.id === 1);
    const live8k = liveProducts.find((p) => p.id === 2);
    const getUnitPrice = (id: number, fallback: number) => {
        const p = liveProducts.find((x) => x.id === id);
        if (!p) return fallback;
        return campaignActive && hasValidPromoPrice(p.price, p.promo_price) ? Number(p.promo_price) : Number(p.price);
    };
    const handleExpressBuy = async (id: number) => {
        if (expressLoadingId !== null) return;
        const p = liveProducts.find((x) => x.id === id);
        if (!p || (p.stock || 0) <= 0) return;
        setExpressLoadingId(id);
        setExpressError('');
        try {
            await startExpressPickupCheckout({
                product: p,
                activePrice: getUnitPrice(id, p.price),
                fulfillmentMode,
            });
        } catch (err: any) {
            setExpressError(err?.message || 'Unable to open Express Checkout.');
            setExpressLoadingId(null);
        }
    };

    return (
        <main className="bg-[#0a0e14] text-white min-h-screen selection:bg-primary selection:text-white pt-[92px] md:pt-[180px] pb-36 lg:pb-24">
            <div className="max-w-5xl mx-auto px-4 sm:px-6">
                
                <div className="mb-6">
                    <Breadcrumb items={[{ name: 'Small Room Window AC (6,000 - 8,000 BTU)' }]} />
                </div>

                {/* Hero */}
                <section className="text-center mb-12 sm:mb-16">
                    <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 border border-primary/30 text-primary font-mono text-[11px] font-bold uppercase tracking-wider mb-6">
                        <Bed className="size-3.5" />
                        <span>Bedroom & Office Cooling &bull; Standard 115V Plug</span>
                    </div>

                    <h1 className="text-3xl sm:text-5xl lg:text-6xl font-header font-black uppercase tracking-tight text-white mb-6 leading-tight">
                        Small Room Window AC <span className="text-primary italic">6,000 to 8,000 BTU</span>
                    </h1>

                    <p className="max-w-3xl mx-auto text-slate-300 text-sm sm:text-base leading-relaxed mb-8">
                        The ultimate cooling solution for bedrooms, home offices, and nursery rooms across Oahu. Operates quietly at 44 dB on standard 115V outlets without overloading older plantation home wiring.
                    </p>

                    <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4">
                        <a 
                            href="#in-stock-waipahu-models"
                            className="w-full sm:w-auto px-7 py-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-header font-black text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-all shadow-lg shadow-emerald-500/20 hover:scale-[1.02]"
                        >
                            Order In-Stock 6k–10k Units ($395+) &darr;
                        </a>
                        <a
                            href="#quick-estimate"
                            className="w-full sm:w-auto px-6 py-4 rounded-xl bg-primary/15 hover:bg-primary/25 border border-primary/40 text-cyan-300 font-header font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-all"
                        >
                            <span>Request $0 Install Estimate &darr;</span>
                        </a>
                        <TrackedPhoneLink 
                            phone="8084881111"
                            display="Call Waipahu: (808) 488-1111"
                            eventLabel="Small Room AC Call"
                            className="w-full sm:w-auto px-6 py-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-header font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-all"
                        />
                    </div>
                    <details className="mt-4 max-w-2xl mx-auto rounded-2xl bg-slate-900/85 border border-cyan-500/30 text-left overflow-hidden shadow-lg">
                        <summary className="cursor-pointer list-none px-4 py-2.5 flex items-center justify-between gap-2 text-xs font-header font-bold uppercase tracking-wider text-cyan-300 hover:text-white transition-colors">
                            <span>⚡ Hold a 115V Bedroom AC ($0) or Request Jalousie Fit Quote</span>
                            <span className="font-mono text-[11px] text-emerald-400 shrink-0">Open &darr;</span>
                        </summary>
                        <div className="px-3 pb-3 pt-1 border-t border-white/10">
                            <QuickEstimateCapture
                                id="small-room-hero-callback"
                                compact
                                defaultService="Window AC Installation"
                                heading="Request $0 Bedroom Window Fit or Pickup Hold"
                                subheading="By Appointment First • Enter your name & phone—our Waipahu team will call back before any charge."
                                contextLabel="Small Room Hero Callback"
                            />
                        </div>
                    </details>
                </section>

                {/* Immediate Above-the-Fold Online Pickup & Delivery Quick-Shop */}
                <WindowAcQuickShop
                    modelIds={[1, 3, 11, 8]}
                    estimateHref="#quick-estimate"
                    title="In-Stock 115V Bedroom & Studio Window ACs ($395–$650)"
                    subheading="Plug-and-play 115V LG Dual Inverter & Standard models physically in stock in Waipahu. Free warehouse pickup by appointment or $50 flat Oahu residential delivery."
                />

                {/* Feature Highlights */}
                <section className="mb-16 grid grid-cols-1 md:grid-cols-3 gap-6 font-mono text-xs">
                    <div className="p-6 rounded-3xl bg-surface-dark border border-white/10 space-y-3">
                        <Volume2 className="size-8 text-primary" />
                        <h3 className="font-header font-bold text-lg text-white uppercase">44 dB Whisper Sleep</h3>
                        <p className="text-slate-300 font-sans text-xs leading-relaxed">
                            Dual Inverter technology eliminates harsh compressor clunks and hums, ensuring uninterrupted sleep for light sleepers.
                        </p>
                    </div>

                    <div className="p-6 rounded-3xl bg-surface-dark border border-white/10 space-y-3">
                        <Plug className="size-8 text-emerald-400" />
                        <h3 className="font-header font-bold text-lg text-white uppercase">Standard 115V Outlet</h3>
                        <p className="text-slate-300 font-sans text-xs leading-relaxed">
                            Plugs straight into any standard 3-prong household outlet. No 230V sub-panel upgrade or specialized wiring required.
                        </p>
                    </div>

                    <div className="p-6 rounded-3xl bg-surface-dark border border-white/10 space-y-3">
                        <Zap className="size-8 text-primary" />
                        <h3 className="font-header font-bold text-lg text-white uppercase">Cuts HECO Power Use</h3>
                        <p className="text-slate-300 font-sans text-xs leading-relaxed">
                            Save up to 40% on monthly electric bills compared to older non-inverter units under Oahu’s ~44.2¢/kWh residential rate.
                        </p>
                    </div>
                </section>

                {/* Model Comparison Grid */}
                <section className="mb-16 grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="p-8 rounded-3xl bg-surface-dark border border-white/10 space-y-4">
                        <div className="flex items-center justify-between">
                            <span className="font-mono text-xs text-primary uppercase font-bold tracking-wider">MODEL: LW6023IVSM</span>
                            <span className="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-400 font-mono text-xs font-bold">$45 Rebate Qualified</span>
                        </div>
                        <h2 className="font-header font-black text-2xl uppercase text-white">LG Dual Inverter 6,000 BTU</h2>
                        <p className="text-xs text-slate-300 font-sans">Ideal for small bedrooms, baby nurseries, and compact home offices up to 250 sq ft.</p>
                        <ul className="space-y-2 text-xs text-slate-300 font-sans">
                            <li className="flex items-center gap-2">
                                <CheckCircle2 className="size-4 text-primary shrink-0" />
                                <span><strong>Electrical:</strong> 115V &bull; 4.6 Amps Running Current</span>
                            </li>
                            <li className="flex items-center gap-2">
                                <CheckCircle2 className="size-4 text-primary shrink-0" />
                                <span><strong>Sound Level:</strong> 44 dB in Sleep Mode</span>
                            </li>
                            <li className="flex items-center gap-2">
                                <CheckCircle2 className="size-4 text-primary shrink-0" />
                                <span><strong>Controls:</strong> Wi-Fi ThinQ smartphone enabled</span>
                            </li>
                        </ul>
                        <div className="pt-2 space-y-2.5">
                            <div className="flex flex-wrap items-center gap-2">
                                <div className="inline-flex rounded-lg bg-slate-950 border border-white/15 p-0.5 text-[10px] font-mono">
                                    <button type="button" onClick={() => setFulfillmentMode('pickup')} className={`px-2 py-1 rounded font-bold uppercase ${fulfillmentMode === 'pickup' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400'}`}>Pickup $0</button>
                                    <button type="button" onClick={() => setFulfillmentMode('delivery')} className={`px-2 py-1 rounded font-bold uppercase ${fulfillmentMode === 'delivery' ? 'bg-cyan-400 text-slate-950' : 'text-slate-400'}`}>+$50 Delivery</button>
                                </div>
                                <button
                                    type="button"
                                    disabled={expressLoadingId !== null || (live6k?.stock ?? 0) <= 0}
                                    onClick={() => handleExpressBuy(1)}
                                    className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-header font-black text-xs uppercase tracking-wider inline-flex items-center gap-1.5"
                                >
                                    {expressLoadingId === 1 ? <Loader2 className="size-3.5 animate-spin" /> : <Lock className="size-3.5" />}
                                    <span>Buy 6k (${fulfillmentMode === 'delivery' ? getUnitPrice(1, 560) + 50 : getUnitPrice(1, 560)})</span>
                                </button>
                            </div>
                            {expressError && <div role="alert" className="text-[11px] text-rose-300">{expressError} <a href="tel:8084881111" className="underline text-white">(808) 488-1111</a></div>}
                            <Link href="/shop/1-lg-dual-inverter-6-000-btu-lw6023ivsm" className="text-xs font-header font-bold uppercase tracking-wider text-primary hover:underline inline-flex items-center gap-1">
                                View 6,000 BTU Specs &amp; 3D Fit (${getUnitPrice(1, 560)}{(live6k?.stock ?? 14) > 0 ? ` • ${live6k?.stock ?? 14} In Stock` : ''}) &rarr;
                            </Link>
                        </div>
                    </div>

                    <div className="p-8 rounded-3xl bg-surface-dark border border-white/10 space-y-4">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="font-mono text-xs text-primary uppercase font-bold tracking-wider">MODEL: LW8022IVSM</span>
                            {(live8k?.stock ?? 0) > 0 ? (
                                <span className="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-400 font-mono text-xs font-bold">{live8k?.stock} In Stock &bull; $45 Rebate</span>
                            ) : (
                                <span className="px-3 py-1 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 font-mono text-xs font-bold">Temporarily Out of Stock &bull; $45 Rebate</span>
                            )}
                        </div>
                        <h2 className="font-header font-black text-2xl uppercase text-white">LG Dual Inverter 8,000 BTU</h2>
                        <p className="text-xs text-slate-300 font-sans">Cools bedrooms and studio suites up to 280 sq ft (Oahu single-wall) / 350 sq ft (AHAM). While LW8022IVSM awaits restock, our 6k ($560) &amp; 10k ($650) 44dB Dual Inverters and 8k Standard ($395) are in stock today.</p>
                        <ul className="space-y-2 text-xs text-slate-300 font-sans">
                            <li className="flex items-center gap-2">
                                <CheckCircle2 className="size-4 text-primary shrink-0" />
                                <span><strong>Electrical:</strong> 115V &bull; Standard 15A Household Plug</span>
                            </li>
                            <li className="flex items-center gap-2">
                                <CheckCircle2 className="size-4 text-primary shrink-0" />
                                <span><strong>Sound Level:</strong> 44 dB Low Fan Mode</span>
                            </li>
                            <li className="flex items-center gap-2">
                                <CheckCircle2 className="size-4 text-primary shrink-0" />
                                <span><strong>Energy Star:</strong> CEER 15.5 certified rating</span>
                            </li>
                        </ul>
                        <div className="pt-2 space-y-2.5">
                            <div className="flex flex-wrap gap-2">
                                {[
                                    { id: 1, label: '6k Dual Inv', fb: 560 },
                                    { id: 3, label: '10k Dual Inv', fb: 650 },
                                    { id: 11, label: '8k Std', fb: 395 },
                                ].map((alt) => (
                                    <button
                                        key={alt.id}
                                        type="button"
                                        disabled={expressLoadingId !== null}
                                        onClick={() => handleExpressBuy(alt.id)}
                                        className="px-3 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500 hover:text-slate-950 border border-emerald-500/40 text-emerald-300 font-header font-black text-[11px] uppercase inline-flex items-center gap-1 disabled:opacity-40"
                                    >
                                        {expressLoadingId === alt.id ? <Loader2 className="size-3 animate-spin" /> : <Lock className="size-3" />}
                                        <span>{alt.label} (${fulfillmentMode === 'delivery' ? getUnitPrice(alt.id, alt.fb) + 50 : getUnitPrice(alt.id, alt.fb)})</span>
                                    </button>
                                ))}
                            </div>
                            <div className="flex flex-wrap gap-3 text-[11px]">
                                <Link href="/shop/1-lg-dual-inverter-6-000-btu-lw6023ivsm" className="font-header font-bold uppercase text-primary hover:underline">6k Specs &rarr;</Link>
                                <Link href="/shop/3-lg-dual-inverter-10-000-btu-lw1022ivsm" className="font-header font-bold uppercase text-emerald-400 hover:underline">10k Specs &rarr;</Link>
                                <Link href="/shop/11-lg-8-000-btu-lw8024rd" className="font-header font-bold uppercase text-slate-300 hover:text-white hover:underline">8k Std Specs &rarr;</Link>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Professional Installation & Clean Jobsite Promise */}
                <section className="mb-16 p-8 rounded-3xl bg-slate-900/80 border border-white/10">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
                        <div className="space-y-4">
                            <span className="font-mono text-[10px] text-primary uppercase tracking-[0.3em] font-bold block">
                                PROFESSIONAL INSTALLATION OPTIONS
                            </span>
                            <h3 className="text-2xl font-header font-black uppercase text-white">
                                Standard Window Mounting & Brackets
                            </h3>
                            <p className="text-xs sm:text-sm text-slate-300 font-sans leading-relaxed">
                                Need help installing into your window or jalousie louvers? Our Oahu cooling technicians provide professional window installation. We use standard window AC brackets for secure exterior sill support when required.
                            </p>
                            <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 text-xs text-slate-300 font-sans">
                                <strong>Clean Jobsite Standard:</strong> Our technicians lay clean floor drop cloths under every unit during work, leaving your bedroom cleaner than when we arrived.
                            </div>
                        </div>

                        <div className="p-6 rounded-2xl bg-white/[0.02] border border-white/5 text-center space-y-4">
                            <Warehouse className="size-10 text-primary mx-auto" />
                            <h4 className="font-header font-bold text-base uppercase text-white">In Stock at Waipahu Warehouse</h4>
                            <p className="text-xs text-slate-300">
                                Pick up at 94-150 Leoleo St. #203 by appointment ($0 free for all 22 Oahu communities), or choose flat $50 residential delivery across Honolulu, Central, West &amp; Windward Oahu.
                            </p>
                            <a href="#in-stock-waipahu-models" className="inline-flex px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-header font-black text-xs uppercase tracking-wider transition-colors">
                                Order In-Stock Bedroom Unit &uarr;
                            </a>
                        </div>
                    </div>
                </section>

                <QuickEstimateCapture
                    compact
                    defaultService='Window AC Installation'
                    heading='Request a $0 Small Bedroom 6,000–10,000 BTU Jalousie / Window Fit Quote'
                    contextLabel='Buyer Guide: Small Room 6k-8k Window AC'
                />

                {/* FAQs */}
                <section className="mb-16 mt-12">
                    <div className="text-center mb-8">
                        <h2 className="text-2xl sm:text-3xl font-header font-black uppercase text-white tracking-tight">
                            Small Room Window AC FAQs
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

                <OahuEEATAuthorityBar topicTitle="Small Room Window AC (6,000 - 8,000 BTU) — Oahu Technical & Buying Guide" />

                <ReviewsPavilion 
                    variant="marquee" 
                    title="Small Room & Bedroom AC Reviews"
                    subtitle="Real 5-star reviews from Oahu homeowners enjoying cool, quiet sleep"
                    limit={6}
                />

                <BackToTop />
            </div>
        </main>
    );
}
