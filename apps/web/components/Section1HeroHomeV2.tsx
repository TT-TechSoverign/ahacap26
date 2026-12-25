'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { EditableText } from './EditableText';
import { QuickEstimateCapture } from './QuickEstimateCapture';
import { ArrowRight, Calendar, Warehouse } from 'lucide-react';
import { useLiveInventorySummary } from '@/lib/use-live-inventory';
import { useAbVariant } from '@/lib/ab-testing';
import { trackFunnelEvent } from '@/lib/tracking';

export default function Section1HeroHomeV2() {
    const { inStockAcCount, minPrice, maxPrice } = useLiveInventorySummary();
    const heroAbVariant = useAbVariant('exp_home_hero_cta');
    const [showHeroCallback, setShowHeroCallback] = useState(false);

    useEffect(() => {
        if (typeof window === 'undefined') return;
        const handleOpenHeroCallback = (ev: Event) => {
            const detail = (ev as CustomEvent<{ service?: string; notes?: string; city?: string }>).detail;
            setShowHeroCallback(true);
            window.setTimeout(() => {
                if (detail && (detail.service || detail.notes || detail.city)) {
                    window.dispatchEvent(new CustomEvent('ahac:prefill-estimate', { detail }));
                }
                const el = document.getElementById('hero-quick-callback');
                el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                window.setTimeout(() => {
                    el?.querySelector<HTMLInputElement>('input[name="name"], input[name="full_name"]')?.focus({
                        preventScroll: true,
                    });
                }, 260);
            }, 70);
        };
        window.addEventListener('ahac:open-home-hero-callback', handleOpenHeroCallback);
        return () => window.removeEventListener('ahac:open-home-hero-callback', handleOpenHeroCallback);
    }, []);

    return (
        <section className="relative w-full md:min-h-[560px] flex items-center justify-center bg-transparent py-6 md:py-14">
            {/* Readability Overlay over global background */}
            <div className="absolute inset-0 z-0 bg-gradient-to-b from-slate-950/40 via-transparent to-slate-950/70 pointer-events-none" />

            {/* Content Container - Centered and Mobile Optimized */}
            <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 flex flex-col items-center justify-center h-full text-center">
                <div className="max-w-4xl flex flex-col items-center gap-4 sm:gap-5">
                    {/* Official Brand Eyebrow Anchor (Restores exact brand entity prominence above H1) */}
                    <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-slate-900/85 border border-cyan-400/35 text-cyan-300 font-mono text-[10px] sm:text-xs font-bold uppercase tracking-[0.18em] shadow-md">
                        <span>Affordable Home A/C • Waipahu Warehouse Direct • Est. 2005</span>
                    </div>

                    {/* Header (Includes Brand + Window AC Entity inside H1 for Google Brand/Category Grounding) */}
                    <h1 className="font-header font-black text-4xl sm:text-6xl md:text-7xl lg:text-8xl text-white leading-[0.95] md:leading-[0.9] tracking-tighter uppercase drop-shadow-2xl">
                        <span className="block font-mono text-[11px] sm:text-sm md:text-base tracking-[0.18em] text-cyan-300 font-bold mb-2 sm:mb-3">
                            Affordable Home A/C • Oahu LG &amp; GE Window ACs (${minPrice}+)
                        </span>
                        <EditableText
                            contentKey="home_v2.hero.title_line1"
                            defaultValue="COMFORT FOR"
                        /> <br />
                        <span className="relative inline-block text-cyan-400 drop-shadow-[0_0_25px_rgba(0,174,239,0.5)]">
                            <EditableText
                                contentKey="home_v2.hero.title_highlight"
                                defaultValue="YOUR OHANA"
                            />
                            {/* Glow Underline */}
                            <div className="absolute -bottom-1 sm:-bottom-2 left-0 w-full h-1 bg-cyan-400 shadow-[0_0_15px_rgba(34,211,238,0.8)] rounded-full" />
                        </span>
                    </h1>

                    {/* Explicit Search & Buyer Category Sub-Headline */}
                    <p className="font-header font-bold text-xs sm:text-sm md:text-base uppercase tracking-[0.14em] text-cyan-300 drop-shadow">
                        Oahu&apos;s In-Stock LG &amp; GE Window AC Warehouse • Jalousie Install &amp; Deep Mold Cleaning
                    </p>

                    {/* Narrative */}
                    <div className="font-sans text-base sm:text-lg md:text-xl text-slate-200 font-medium leading-relaxed max-w-2xl drop-shadow-md mx-auto px-2">
                        <EditableText
                            contentKey="home_v2.hero.narrative"
                            as="p"
                            multiLine={true}
                            defaultValue="Building comfort for our community, one window at a time. Whether you're a homeowner, condo resident, or property manager, we specialize in whisper-quiet LG Dual Inverter & GE Built-In Window ACs, custom jalousie & 26&quot; thru-the-wall installation, and deep Window AC cleaning across Oahu."
                        />
                    </div>

                    {/* Live In-Stock Waipahu Pill */}
                    <Link
                        href="/shop"
                        prefetch={false}
                        onClick={() => trackFunnelEvent('ab_cta_click', { experiment_id: 'exp_home_hero_cta', variant: heroAbVariant, cta: 'hero_stock_pill' })}
                        className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-emerald-300 font-mono text-[11px] sm:text-xs font-bold uppercase tracking-wider shadow-lg transition-all"
                    >
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                        <span>
                            {heroAbVariant === 'B'
                                ? `Cut HECO Bills up to 40% • ${inStockAcCount} Models In Stock ($${minPrice}+) + $45 Rebate Eligible`
                                : `${inStockAcCount} Window AC Models In-Stock ($${minPrice}–$${maxPrice.toLocaleString()}) • Same-Day Waipahu Pickup or $50 Delivery`}
                        </span>
                        <ArrowRight className="size-3.5 shrink-0" />
                    </Link>

                    {/* Buttons */}
                    <div className="flex flex-col sm:flex-row flex-wrap gap-3 sm:gap-3.5 mt-1 sm:mt-3 w-full sm:w-auto justify-center items-center">
                        <a
                            href="#in-stock-waipahu-models"
                            onClick={() => trackFunnelEvent('ab_cta_click', { experiment_id: 'exp_home_hero_cta', variant: heroAbVariant, cta: 'primary_shop' })}
                            className="w-full sm:w-auto group relative overflow-hidden bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-header font-black text-sm sm:text-lg uppercase tracking-wider py-3.5 px-6 sm:py-4 sm:px-8 rounded-xl shadow-[0_10px_30px_rgba(16,185,129,0.38)] transition-all transform hover:-translate-y-0.5 text-center"
                        >
                            <span className="relative z-10 flex items-center justify-center gap-2">
                                <Warehouse className="size-4 sm:size-5 shrink-0" />
                                <span>
                                    {heroAbVariant === 'B'
                                        ? `Shop Waipahu ACs ($${minPrice}+ / $45 Rebate) ↓`
                                        : `Buy In-Stock Units ($${minPrice}+) ↓`}
                                </span>
                            </span>
                        </a>

                        <button
                            type="button"
                            onClick={() => {
                                trackFunnelEvent('ab_cta_click', { experiment_id: 'exp_home_hero_cta', variant: heroAbVariant, cta: 'secondary_estimate' });
                                setShowHeroCallback((prev) => {
                                    const next = !prev;
                                    if (next && typeof window !== 'undefined') {
                                        window.setTimeout(() => {
                                            const el = document.getElementById('hero-quick-callback');
                                            el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                                            window.setTimeout(() => {
                                                el?.querySelector<HTMLInputElement>('input[name="name"], input[name="full_name"]')?.focus({ preventScroll: true });
                                            }, 280);
                                        }, 70);
                                    }
                                    return next;
                                });
                            }}
                            aria-expanded={showHeroCallback}
                            className="w-full sm:w-auto group relative overflow-hidden bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-header font-black text-sm sm:text-lg uppercase tracking-wider py-3.5 px-6 sm:py-4 sm:px-8 rounded-xl shadow-[0_10px_30px_rgba(34,211,238,0.35)] transition-all transform hover:-translate-y-0.5 text-center"
                        >
                            <span className="relative z-10 flex items-center justify-center gap-2">
                                <Calendar className="size-4 sm:size-5 shrink-0" />
                                {heroAbVariant === 'B' ? (
                                    <span>Hold Unit ($0) or Install Quote</span>
                                ) : (
                                    <EditableText contentKey="home_v2.hero.cta_quote" defaultValue="Request $0 Free Estimate" />
                                )}
                            </span>
                        </button>

                        <Link
                            href="/shop"
                            prefetch={false}
                            className="w-full sm:w-auto group relative overflow-hidden bg-slate-900/85 border border-white/25 hover:border-cyan-400 text-white hover:text-cyan-300 font-header font-bold text-xs sm:text-sm uppercase tracking-wider py-3 px-5 sm:py-4 sm:px-6 rounded-xl transition-all backdrop-blur-sm text-center"
                        >
                            <span className="relative z-10 flex items-center justify-center gap-1.5">
                                <EditableText contentKey="home_v2.hero.cta_shop" defaultValue="Full 16-Model Shop" />
                                <ArrowRight className="size-4 group-hover:translate-x-1 transition-transform" />
                            </span>
                        </Link>
                    </div>

                    {showHeroCallback && (
                        <div className="w-full max-w-3xl mx-auto text-left [&>section]:my-2 [&>section]:p-4 sm:[&>section]:p-6">
                            <QuickEstimateCapture
                                id="hero-quick-callback"
                                compact
                                defaultService="Window AC Installation"
                                heading="60-Second $0 Oahu Window AC Callback — Install, Clean or Hold Unit"
                                subheading="By Appointment First • Leave your name & (808) phone number (plus optional email, street/condo & window details) and our Waipahu coordinator will call you back before any charge."
                                contextLabel="Homepage Hero Zero-Scroll Callback"
                            />
                        </div>
                    )}

                    {/* Free In-Home Estimates ($0 to Book) Trust Badge */}
                    <div className="inline-flex flex-col sm:flex-row items-center gap-1.5 sm:gap-2 px-3 py-2 sm:px-4 sm:py-2 bg-slate-900/90 border border-cyan-500/30 rounded-2xl backdrop-blur-md shadow-lg mt-1 sm:mt-2 text-center">
                        <div className="flex items-center gap-2 text-emerald-400 font-mono text-[11px] sm:text-xs font-bold uppercase tracking-wider text-center">
                            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                            Free In-Home Estimates ($0 Upfront) • New &amp; Replacement Installations
                        </div>
                        <span className="hidden sm:inline text-slate-500">•</span>
                        <span className="text-slate-300 text-[11px] sm:text-xs font-sans">
                            Direct Dispatch:{' '}
                            <a
                                href="tel:808-488-1111"
                                onClick={() => trackFunnelEvent('click_to_call', { category: 'Hero Call', cta_location: 'home_hero', phone_number: '808-488-1111' })}
                                className="text-cyan-300 font-bold hover:underline"
                            >
                                (808) 488-1111
                            </a>
                        </span>
                    </div>
                </div>
            </div>
        </section>
    );
}
