'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { 
    Download, 
    FileCheck2, 
    Zap, 
    DollarSign, 
    ShieldCheck, 
    AlertCircle, 
    ArrowRight, 
    CheckCircle2, 
    Warehouse, 
    Truck, 
    ChevronDown, 
    Sparkles, 
    Phone,
    FileText,
    ShoppingCart,
    Lock,
    Loader2
} from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { INITIAL_CATALOG_PRODUCTS } from '@/lib/catalog-seed';
import { resolveSellableStock, startExpressPickupCheckout } from '@/lib/express-pickup';
import { useLiveInventorySummary } from '@/lib/use-live-inventory';
import { isCampaignActive } from '@/lib/utils';
import { Breadcrumb } from '@/components/Breadcrumb';
import { BackToTop } from '@/components/BackToTop';
import { TrackedPhoneLink } from '@/components/TrackedPhoneLink';
import { ReviewsPavilion } from '@/components/ReviewsPavilion';
import { WindowAcQuickShop } from '@/components/WindowAcQuickShop';
import { trackFunnelEvent } from '@/lib/tracking';
import { trackAbCtaClick, useAbVariant } from '@/lib/ab-testing';
import { focusTopmostLeadCaptureForm } from '@/lib/lead-scroll';

import { OahuEEATAuthorityBar } from '@/components/OahuEEATAuthorityBar';
import { QuickEstimateCapture } from '@/components/QuickEstimateCapture';

const REBATE_PDF_URL = '/assets/he-rebate-form/Affordable-Home-AC-WINDOW-AC-PURCHASE-APP-V4-12.24.24.pdf';

const QUALIFYING_MODELS = [
    {
        btu: '6,000 BTU',
        model: 'LW6023IVSM',
        slug: '1-lg-dual-inverter-6-000-btu-lw6023ivsm',
        coverage: 'Up to 260 sq. ft. AHAM (Bedrooms)',
        efficiency: 'CEER 15.5 • Ultra-Quiet 44 dB',
        price: '$560',
        rebatePrice: '$515 after $45 rebate',
        voltage: '115V / 15A Standard Plug',
    },
    {
        btu: '14,000 BTU',
        model: 'LW1522FVSM',
        slug: '5-lg-dual-inverter-14-000-btu-lw1522fvsm',
        coverage: 'Up to 700 sq. ft. AHAM (Large Open Suites)',
        efficiency: 'CEER 14.7 • Max 115V Dual Inverter',
        price: '$785',
        rebatePrice: '$740 after $45 rebate',
        voltage: '115V / 15A Standard Plug',
    },
    {
        btu: '10,000 BTU',
        model: 'LW1022IVSM',
        slug: '3-lg-dual-inverter-10-000-btu-lw1022ivsm',
        coverage: 'Up to 450 sq. ft. AHAM (Master & Living Rooms)',
        efficiency: 'CEER 15.0 • Ultra-Quiet 44 dB',
        price: '$650',
        rebatePrice: '$605 after $45 rebate',
        voltage: '115V / 15A Standard Plug',
    },
    {
        btu: '12,000 BTU (26" Wall)',
        model: 'GE AJCQ12AXXWA',
        slug: '15-ge-12-000-btu-ajcq12axxwa',
        coverage: 'Up to 550 sq. ft. AHAM (26" Wall Sleeves)',
        efficiency: 'CEER 10.5 • R-32 Variable Speed Inverter',
        price: '$1,200',
        rebatePrice: '$1,155 after $45 rebate',
        voltage: '115V / 15A Standard Plug (26" Wall Sleeve)',
    },
    {
        btu: '18,000 BTU',
        model: 'LW1822IVSM',
        slug: '6-lg-dual-inverter-18-000-btu-lw1822ivsm',
        coverage: 'Up to 1,000 sq. ft. AHAM (Whole Floor Plans)',
        efficiency: 'CEER 14.7 • Heavy-Duty 230V',
        price: '$925',
        rebatePrice: '$880 after $45 rebate',
        voltage: '208/230V 15A Circuit',
    },
    {
        btu: '23,500 BTU',
        model: 'LW2422IVSM',
        slug: '7-lg-dual-inverter-23-500-btu-lw2422ivsm',
        coverage: 'Up to 1,440 sq. ft. AHAM (High Ceilings)',
        efficiency: 'CEER 14.5 • Max Capacity',
        price: '$1,025',
        rebatePrice: '$980 after $45 rebate',
        voltage: '208/230V 15A Circuit',
    },
    {
        btu: '12,000 BTU',
        model: 'LW1222IVSM',
        slug: '4-lg-dual-inverter-12-000-btu-lw1222ivsm',
        coverage: 'Up to 550 sq. ft. AHAM (Open Living Areas)',
        efficiency: 'CEER 15.0 • Dual Inverter',
        price: '$745',
        rebatePrice: '$700 after $45 rebate',
        voltage: '115V / 15A Standard Plug',
    },
    {
        btu: '8,000 BTU',
        model: 'LW8022IVSM',
        slug: '2-lg-dual-inverter-8-000-btu-lw8022ivsm',
        coverage: 'Up to 350 sq. ft. AHAM (Master Bedrooms)',
        efficiency: 'CEER 15.5 • Ultra-Quiet 44 dB',
        price: '$595',
        rebatePrice: '$550 after $45 rebate',
        voltage: '115V / 15A Standard Plug',
    }
];

const FAQS = [
    {
        q: "What is the exact amount of the Hawaii Energy window AC rebate?",
        a: "The Hawaii Energy rebate is exactly $45 for qualifying Energy Star certified room window air conditioners. It comes as a direct cash rebate check mailed to your Oahu address or credited via your HECO account."
    },
    {
        q: "Which window air conditioners are eligible for this rebate?",
        a: "Exactly 8 ENERGY STAR certified variable-speed inverter models in our Waipahu catalog qualify: all 7 LG Dual Inverter models (LW6023IVSM 6,000 BTU through LW2422IVSM 23,500 BTU) plus the GE AJCQ12AXXWA 12,000 BTU R-32 26-inch Built-In Inverter. Standard non-inverter and Cool+Heat units do not carry the $45 rebate."
    },
    {
        q: "Do I get the official pre-approved rebate application with my purchase?",
        a: "Yes! Affordable Home A/C provides our official pre-approved Hawaii Energy Rebate Application (Version 4) with every eligible in-stock window unit purchase. You can also download the application form right here on this page."
    },
    {
        q: "What documentation do I need to submit with the rebate form?",
        a: "You simply need: (1) Your completed Hawaii Energy application form with your HECO electric account number, and (2) Your itemized purchase receipt from Affordable Home A/C showing the qualifying Energy Star model number and purchase date."
    },
    {
        q: "How can I purchase an eligible unit today?",
        a: "You can purchase directly online through our Shop. Select Free Waipahu Warehouse Pickup (by appointment at 94-150 Leoleo St #203) or flat-rate $50 delivery across Honolulu, Metro, Central, Windward, and West Oahu."
    }
];

export default function HawaiiEnergyRebatePage() {
    const { items: cartItems, addToCart, openCart, syncInventory } = useCart();
    const { products: sharedLiveProducts } = useLiveInventorySummary();
    const [openFaq, setOpenFaq] = useState<number | null>(0);
    const [expressLoadingId, setExpressLoadingId] = useState<number | null>(null);
    const [expressError, setExpressError] = useState<{ id: number; message: string } | null>(null);
    const [rebateFulfillment, setRebateFulfillment] = useState<'pickup' | 'delivery'>('pickup');
    const cardAbVariant = useAbVariant('exp_card_express_cta');
    const fulfillAbVariant = useAbVariant('exp_quickshop_fulfillment');
    const campaignActive = isCampaignActive();
    const liveCatalog = (sharedLiveProducts.length > 0 ? sharedLiveProducts : INITIAL_CATALOG_PRODUCTS).map((p) => ({
        ...p,
        stock: resolveSellableStock(p as any, p.stock ?? 0),
    }));

    React.useEffect(() => {
        const resetLoading = () => setExpressLoadingId(null);
        window.addEventListener('pageshow', resetLoading);
        return () => window.removeEventListener('pageshow', resetLoading);
    }, []);

    const handleDownloadPdf = () => {
        trackFunnelEvent('download_rebate_pdf', {
            document: 'Affordable-Home-AC-WINDOW-AC-PURCHASE-APP-V4-12.24.24.pdf',
            rebate_amount: 45
        });
    };

    return (
        <main className="bg-[#0a0e14] text-white min-h-screen selection:bg-primary selection:text-white pt-[92px] md:pt-[180px] pb-36 lg:pb-24">
            <div className="max-w-5xl mx-auto px-4 sm:px-6">
                
                {/* Visual Breadcrumb Navigation */}
                <div className="mb-6">
                    <Breadcrumb items={[{ name: 'Hawaii Energy $45 Rebate' }]} />
                </div>

                {/* Hero Section */}
                <section className="text-center mb-8 sm:mb-12">
                    <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-mono text-[11px] font-bold uppercase tracking-wider mb-6">
                        <Sparkles className="size-3.5" />
                        <span>Official Hawaii Energy Retail Partner • Energy Star Certified</span>
                    </div>

                    <h1 className="text-3xl sm:text-5xl lg:text-6xl font-header font-black uppercase tracking-tight text-white mb-6 leading-tight">
                        $45 Hawaii Energy <span className="text-primary italic">Window AC</span> Cash Rebate
                    </h1>

                    <p className="max-w-3xl mx-auto text-slate-300 text-sm sm:text-base leading-relaxed mb-8">
                        Upgrade your Oahu home to an ultra-efficient LG Dual Inverter or GE Built-In window air conditioner and claim an official <strong className="text-white">$45 cash rebate</strong> from Hawaii Energy. Cut your monthly HECO electric bill up to 40% while staying ice-cold.
                    </p>

                    {/* Dual Action CTAs */}
                    <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center gap-3 sm:gap-4">
                        <a 
                            href="#qualifying-models-grid"
                            className="w-full sm:w-auto px-8 py-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-header font-black text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-all shadow-lg shadow-emerald-500/20 hover:scale-[1.02]"
                        >
                            <ShoppingCart className="size-4" />
                            <span>Order Qualifying In-Stock Units ($515+ Net) &darr;</span>
                        </a>
                        <a 
                            href="#quick-estimate"
                            className="w-full sm:w-auto px-7 py-4 rounded-xl bg-primary/15 hover:bg-primary/25 border border-primary/40 text-cyan-300 font-header font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-all"
                        >
                            <span>Request $0 Sizing &amp; Install Estimate &darr;</span>
                        </a>
                        <TrackedPhoneLink 
                            phone="8084881111"
                            display="(808) 488-1111"
                            eventLabel="Hawaii Energy Rebate Hero Call"
                            className="w-full sm:w-auto px-6 py-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-header font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-all"
                        />
                    </div>

                    <details className="mt-4 max-w-2xl mx-auto rounded-2xl bg-slate-900/85 border border-cyan-500/30 text-left overflow-hidden shadow-lg">
                        <summary className="cursor-pointer list-none px-4 py-2.5 flex items-center justify-between gap-2 text-xs font-header font-bold uppercase tracking-wider text-cyan-300 hover:text-white transition-colors">
                            <span>⚡ Hold a $45-Rebate Inverter Unit ($0) or Ask Oahu Sizing</span>
                            <span className="font-mono text-[11px] text-emerald-400 shrink-0">Open &darr;</span>
                        </summary>
                        <div className="px-3 pb-3 pt-1 border-t border-white/10">
                            <QuickEstimateCapture
                                id="rebate-hero-callback"
                                compact
                                defaultService="Waipahu Warehouse Pickup Inquiry"
                                heading="Hold a $45-Rebate Inverter AC ($0) or Request Install Quote"
                                subheading="By Appointment First • Leave your name & phone—our Waipahu team will confirm qualifying model stock & rebate paperwork."
                                contextLabel="Hawaii Energy Rebate Hero Callback"
                            />
                        </div>
                    </details>

                    <p className="text-[11px] font-mono text-slate-400 mt-4">
                        Official Pre-Approved Hawaii Energy Rebate Form Included Automatically on Your Order Receipt &amp; Step 02 Below
                    </p>
                </section>

                {/* Multi-Unit Household Rebate Banner */}
                <div className="mb-8 p-4 sm:p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3">
                        <CheckCircle2 className="size-5 text-emerald-400 shrink-0 mt-0.5" />
                        <div className="text-xs sm:text-sm text-emerald-100 leading-relaxed">
                            <strong className="text-white uppercase font-header tracking-wide">Multi-Unit Oahu Homes &amp; Condos:</strong>{' '}
                            Hawaii Energy pays <strong className="text-emerald-300">$45 per qualifying ENERGY STAR inverter unit</strong> — <strong className="text-white">$90 for 2 units</strong>, <strong className="text-white">$135 for 3 units</strong> via official mail-in check. Single <strong className="text-cyan-300">$50 flat Oahu delivery fee</strong> covers all units on one order.
                        </div>
                    </div>
                    <a
                        href="#qualifying-models-grid"
                        className="shrink-0 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-header font-black text-[11px] uppercase tracking-wider"
                    >
                        Compare 8 Eligible Units &darr;
                    </a>
                </div>

                {/* In-Stock Qualifying Units Grid (Elevated directly below Hero for mobile 375x812 conversion velocity) */}
                <section id="qualifying-models-grid" className="scroll-mt-28 md:scroll-mt-48 mb-16">
                    <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between mb-6 gap-4">
                        <div>
                            <span className="font-mono text-[10px] text-primary uppercase tracking-[0.3em] font-bold block mb-1">
                                WAREHOUSE INVENTORY &bull; WAIPAHU, HI
                            </span>
                            <h2 className="text-2xl sm:text-4xl font-header font-black uppercase text-white tracking-tight">
                                In-Stock Qualifying Window AC Models
                            </h2>
                        </div>
                        <div className="flex flex-wrap items-center gap-3">
                            <div className="inline-flex p-1 rounded-xl bg-slate-950 border border-white/10 text-[10px] font-mono">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setRebateFulfillment('pickup');
                                        trackAbCtaClick('exp_quickshop_fulfillment', fulfillAbVariant, 'rebate_toggle_pickup');
                                    }}
                                    className={`py-1.5 px-2.5 rounded-lg font-bold uppercase transition-colors ${
                                        rebateFulfillment === 'pickup' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
                                    }`}
                                >
                                    Free Pickup ($0)
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setRebateFulfillment('delivery');
                                        trackAbCtaClick('exp_quickshop_fulfillment', fulfillAbVariant, 'rebate_toggle_delivery');
                                    }}
                                    className={`py-1.5 px-2.5 rounded-lg font-bold uppercase transition-colors ${
                                        rebateFulfillment === 'delivery' ? 'bg-cyan-400 text-slate-950' : 'text-slate-400 hover:text-white'
                                    }`}
                                >
                                    +$50 Oahu Delivery
                                </button>
                            </div>
                            <Link 
                                href="/shop"
                                className="text-xs font-mono font-bold text-primary hover:underline flex items-center gap-1.5"
                            >
                                View Full 16-Model Catalog <ArrowRight className="size-3.5" />
                            </Link>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {QUALIFYING_MODELS.map((item, idx) => {
                            const idPart = parseInt(item.slug.split('-')[0], 10);
                            const liveItem = liveCatalog.find((p) => p.id === idPart) || INITIAL_CATALOG_PRODUCTS.find((p) => p.id === idPart);
                            const isInStock = (liveItem?.stock ?? 0) > 0;
                            const activePrice = liveItem
                                ? (campaignActive && liveItem.promo_price && liveItem.promo_price > 0 && liveItem.promo_price < liveItem.price ? liveItem.promo_price : liveItem.price)
                                : 0;
                            const alt6k = liveCatalog.find((p) => p.id === 1 && p.stock > 0);
                            const alt10k = liveCatalog.find((p) => p.id === 3 && p.stock > 0);
                            const alt8kStd = liveCatalog.find((p) => p.id === 11 && p.stock > 0);
                            return (
                            <div key={idx} className="p-6 rounded-2xl bg-white/[0.03] border border-white/10 hover:border-primary/40 transition-all flex flex-col justify-between">
                                <div>
                                    <div className="flex items-center justify-between gap-2 mb-3">
                                        <span className="px-2.5 py-1 rounded bg-primary/10 border border-primary/30 text-primary font-mono text-[10px] font-bold uppercase">
                                            {item.btu}
                                        </span>
                                        <span className={`font-mono text-xs font-bold ${isInStock ? 'text-emerald-400' : 'text-amber-300'}`}>
                                            {isInStock ? `${liveItem?.stock} In Stock • $45 Rebate` : 'Out of Stock • $45 Rebate'}
                                        </span>
                                    </div>
                                    <h3 className="font-header font-bold text-lg uppercase text-white mb-1">
                                        {item.model.startsWith('GE ') ? item.model : `LG Dual Inverter ${item.model}`}
                                    </h3>
                                    <p className="text-xs text-slate-300 mb-3">{item.coverage}</p>
                                    <div className="space-y-1 text-[11px] font-mono text-slate-400 mb-4 border-t border-white/5 pt-3">
                                        <div>&bull; {item.efficiency}</div>
                                        <div>&bull; {item.voltage}</div>
                                    </div>
                                </div>

                                <div className="border-t border-white/10 pt-4 space-y-2">
                                    <div className="flex items-baseline justify-between mb-1">
                                        <span className="text-xl font-header font-black text-white">
                                            {liveItem ? `$${activePrice.toLocaleString()}` : item.price}
                                        </span>
                                        <span className="text-xs font-mono text-emerald-400 font-semibold">
                                            {liveItem ? `$${Math.max(0, activePrice - 45).toLocaleString()} after $45 rebate` : item.rebatePrice}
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
                                    {isInStock && liveItem ? (
                                        <>
                                            <button
                                                type="button"
                                                disabled={expressLoadingId !== null}
                                                onClick={async () => {
                                                    if (expressLoadingId !== null) return;
                                                    setExpressLoadingId(idPart);
                                                    setExpressError(null);
                                                    trackAbCtaClick('exp_card_express_cta', cardAbVariant, `rebate_card_express_${rebateFulfillment}`);
                                                    trackAbCtaClick('exp_quickshop_fulfillment', fulfillAbVariant, `rebate_card_express_${rebateFulfillment}`);
                                                    try {
                                                        await startExpressPickupCheckout({
                                                            product: liveItem,
                                                            activePrice,
                                                            fulfillmentMode: rebateFulfillment,
                                                            cartItems,
                                                            addToCart,
                                                            syncInventory,
                                                        });
                                                    } catch (err: any) {
                                                        setExpressError({
                                                            id: idPart,
                                                            message: err?.message || 'Unable to open Express Checkout.',
                                                        });
                                                        setExpressLoadingId(null);
                                                    }
                                                }}
                                                className="w-full py-2.5 px-2.5 rounded-lg bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-slate-950 font-header font-black text-[11px] uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all shadow-md disabled:opacity-60"
                                            >
                                                {expressLoadingId === idPart ? (
                                                    <>
                                                        <Loader2 className="size-3.5 animate-spin shrink-0" />
                                                        <span>Opening Checkout...</span>
                                                    </>
                                                ) : (
                                                    <>
                                                        <Lock className="size-3.5 shrink-0" />
                                                        <span>
                                                            {rebateFulfillment === 'delivery'
                                                                ? 'Express Delivery (+$50)'
                                                                : 'Express Pickup ($0)'}
                                                        </span>
                                                    </>
                                                )}
                                            </button>
                                            <div className="grid grid-cols-2 gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        addToCart(liveItem, { fulfillmentMode: rebateFulfillment });
                                                        openCart();
                                                    }}
                                                    className="w-full py-2 px-2 rounded-lg bg-primary/15 hover:bg-primary hover:text-slate-950 border border-primary/40 text-cyan-200 font-header font-bold text-[10px] uppercase tracking-wider flex items-center justify-center gap-1 transition-all"
                                                >
                                                    <ShoppingCart className="size-3 shrink-0" />
                                                    <span>Add to Cart</span>
                                                </button>
                                                <Link 
                                                    href={`/shop/${item.slug}`}
                                                    className="w-full py-2 px-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 text-white font-header font-bold text-[10px] uppercase tracking-wider flex items-center justify-center gap-1 transition-all"
                                                >
                                                    3D Fit &amp; Specs
                                                </Link>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    focusTopmostLeadCaptureForm({
                                                        explicitId: 'rebate-hero-callback',
                                                        prefill: {
                                                            service: 'Waipahu Warehouse Pickup Inquiry',
                                                            notes: `Hawaii Energy $45 Rebate Inquiry: ${item.model} (${item.btu})`,
                                                        },
                                                    });
                                                }}
                                                className="w-full text-center text-[10px] font-mono text-cyan-300/90 hover:text-cyan-200 pt-0.5"
                                            >
                                                + Hold Unit ($0) / Ask Sizing
                                            </button>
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
                                                            trackAbCtaClick('exp_card_express_cta', cardAbVariant, `rebate_oos_alt1_${rebateFulfillment}`);
                                                            trackAbCtaClick('exp_quickshop_fulfillment', fulfillAbVariant, `rebate_oos_alt1_${rebateFulfillment}`);
                                                            try {
                                                                await startExpressPickupCheckout({
                                                                    product: alt6k,
                                                                    activePrice: alt6k.price,
                                                                    fulfillmentMode: rebateFulfillment,
                                                                    cartItems,
                                                                    addToCart,
                                                                    syncInventory,
                                                                });
                                                            } catch (err: any) {
                                                                setExpressError({ id: 2, message: err?.message || 'Unable to open Express Checkout.' });
                                                                setExpressLoadingId(null);
                                                            }
                                                        }}
                                                        className="py-2.5 px-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500 hover:text-slate-950 border border-emerald-500/35 text-emerald-300 font-header font-black text-[10px] uppercase tracking-wider transition-all disabled:opacity-60"
                                                    >
                                                        {rebateFulfillment === 'delivery' ? 'Deliver' : 'Pickup'} 6k (${alt6k.price})
                                                    </button>
                                                )}
                                                {alt10k && (
                                                    <button
                                                        type="button"
                                                        disabled={expressLoadingId !== null}
                                                        onClick={async () => {
                                                            setExpressLoadingId(3);
                                                            setExpressError(null);
                                                            trackAbCtaClick('exp_card_express_cta', cardAbVariant, `rebate_oos_alt3_${rebateFulfillment}`);
                                                            trackAbCtaClick('exp_quickshop_fulfillment', fulfillAbVariant, `rebate_oos_alt3_${rebateFulfillment}`);
                                                            try {
                                                                await startExpressPickupCheckout({
                                                                    product: alt10k,
                                                                    activePrice: alt10k.price,
                                                                    fulfillmentMode: rebateFulfillment,
                                                                    cartItems,
                                                                    addToCart,
                                                                    syncInventory,
                                                                });
                                                            } catch (err: any) {
                                                                setExpressError({ id: 2, message: err?.message || 'Unable to open Express Checkout.' });
                                                                setExpressLoadingId(null);
                                                            }
                                                        }}
                                                        className="py-2.5 px-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500 hover:text-slate-950 border border-emerald-500/35 text-emerald-300 font-header font-black text-[10px] uppercase tracking-wider transition-all disabled:opacity-60"
                                                    >
                                                        {rebateFulfillment === 'delivery' ? 'Deliver' : 'Pickup'} 10k (${alt10k.price})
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
                                                        trackAbCtaClick('exp_card_express_cta', cardAbVariant, `rebate_oos_alt11_${rebateFulfillment}`);
                                                        trackAbCtaClick('exp_quickshop_fulfillment', fulfillAbVariant, `rebate_oos_alt11_${rebateFulfillment}`);
                                                        try {
                                                            await startExpressPickupCheckout({
                                                                product: alt8kStd,
                                                                activePrice: alt8kStd.price,
                                                                fulfillmentMode: rebateFulfillment,
                                                                cartItems,
                                                                addToCart,
                                                                syncInventory,
                                                            });
                                                        } catch (err: any) {
                                                            setExpressError({ id: 2, message: err?.message || 'Unable to open Express Checkout.' });
                                                            setExpressLoadingId(null);
                                                        }
                                                    }}
                                                    className="w-full py-2 px-2 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/25 border border-cyan-500/35 text-cyan-200 font-header font-bold text-[10px] uppercase tracking-wider transition-all disabled:opacity-60"
                                                >
                                                    Or 8k Std ${alt8kStd.price} (No Rebate)
                                                </button>
                                            )}
                                        </div>
                                    ) : (
                                        <Link 
                                            href={`/shop/${item.slug}`}
                                            className="w-full py-2.5 px-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 text-white font-header font-bold text-[11px] uppercase tracking-wider flex items-center justify-center gap-1 transition-all"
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
                        sectionId="related-waipahu-models"
                        title="Live Waipahu Rebate-Eligible Inventory"
                        modelIds={[1, 5, 3, 15]}
                        defaultFulfillment={rebateFulfillment}
                        estimateHref="#quick-estimate"
                    />
                </section>

                {/* Important Policy Guardrail / Scope Notice */}
                <section className="mb-14 p-6 sm:p-8 rounded-3xl bg-slate-900/80 border border-white/10 shadow-2xl">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="p-5 rounded-2xl bg-emerald-500/5 border border-emerald-500/20">
                            <div className="flex items-center gap-2 text-emerald-400 font-header font-bold text-base uppercase mb-2">
                                <CheckCircle2 className="size-5 shrink-0" />
                                8 Qualifying LG &amp; GE Inverters: $45 Cash Rebate
                            </div>
                            <p className="text-xs text-slate-300 leading-relaxed font-sans">
                                Applies exclusively to the 8 qualifying ENERGY STAR® certified inverter room air conditioners (LG Dual Inverters LW6023IVSM–LW2422IVSM plus GE AJCQ12AXXWA R-32 Built-In Inverter). Every eligible unit includes the pre-approved form for official rebate submission (paid by Hawaii Energy check).
                            </p>
                        </div>
                        <div className="p-5 rounded-2xl bg-cyan-500/5 border border-cyan-500/20">
                            <div className="flex items-center gap-2 text-cyan-400 font-header font-bold text-base uppercase mb-2">
                                <Sparkles className="size-5 shrink-0" />
                                HECO Electric Bill Savings: Up to 40% Reduction
                            </div>
                            <p className="text-xs text-slate-300 leading-relaxed font-sans">
                                Beyond the <strong className="text-white">$45 mail-in cash rebate</strong>, LG Dual Inverter &amp; GE R-32 Inverter variable-speed compressors slash monthly HECO ~44.2¢/kWh electricity consumption by up to 40% compared to older single-speed rotary window units.
                            </p>
                        </div>
                    </div>
                </section>

                {/* 4 Simple Steps to Claim */}
                <section className="mb-16">
                    <div className="text-center mb-10">
                        <h2 className="text-2xl sm:text-4xl font-header font-black uppercase text-white tracking-tight">
                            How to Claim Your $45 Rebate Check
                        </h2>
                        <p className="text-slate-400 text-xs sm:text-sm mt-2">Zero hassle. Direct cash back to your household.</p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        {[
                            {
                                step: "01",
                                title: "Buy Qualifying Unit",
                                desc: "Choose any qualifying Energy Star LG Dual Inverter or GE R-32 Inverter from our Waipahu warehouse ($560 to $1,200)."
                            },
                            {
                                step: "02",
                                title: "Get Pre-Approved PDF",
                                desc: "Receive the official pre-approved application form PDF with your itemized purchase receipt."
                            },
                            {
                                step: "03",
                                title: "Enter HECO Account",
                                desc: "Fill in your Hawaiian Electric residential account number and installation address."
                            },
                            {
                                step: "04",
                                title: "Receive $45 Check",
                                desc: "Submit via mail or online portal and receive your $45 rebate check directly from Hawaii Energy."
                            }
                        ].map((s, idx) => (
                            <div key={idx} className="p-6 rounded-2xl bg-white/[0.02] border border-white/10 relative flex flex-col justify-between">
                                <div>
                                    <span className="text-3xl font-header font-black text-primary/40 block mb-2">{s.step}</span>
                                    <h3 className="font-header font-bold text-base uppercase text-white mb-2">{s.title}</h3>
                                    <p className="text-xs text-slate-300 leading-relaxed font-sans">{s.desc}</p>
                                </div>
                                {s.step === '02' && (
                                    <a
                                        href={REBATE_PDF_URL}
                                        download="Affordable-Home-AC-Hawaii-Energy-Rebate-Form.pdf"
                                        onClick={handleDownloadPdf}
                                        className="mt-4 inline-flex items-center gap-1.5 text-[11px] font-mono font-bold text-cyan-300 hover:text-white underline"
                                    >
                                        <Download className="size-3.5 shrink-0" />
                                        <span>Already Purchased? Download Rebate PDF</span>
                                    </a>
                                )}
                            </div>
                        ))}
                    </div>
                </section>

                {/* Warehouse & Fulfillment Proof */}
                <section className="mb-16 p-8 rounded-3xl bg-surface-dark border border-white/10 shadow-2xl">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
                        <div>
                            <span className="font-mono text-[10px] text-primary uppercase tracking-[0.3em] font-bold block mb-2">
                                NO SHIPPING DELAYS &bull; CENTRAL OAHU PICKUP
                            </span>
                            <h2 className="text-2xl sm:text-3xl font-header font-black uppercase text-white tracking-tight mb-4">
                                Waipahu Warehouse Pickup or $50 Island Delivery
                            </h2>
                            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed mb-6 font-sans">
                                Skip the mainland shipping wait and big-box store lines. Our central Oahu warehouse stocks units ready for immediate deployment. Every unit is stored factory-sealed in its original manufacturer carton in Waipahu.
                            </p>
                            <div className="space-y-3 font-mono text-xs text-slate-300">
                                <div className="flex items-center gap-2">
                                    <Warehouse className="size-4 text-primary shrink-0" />
                                    <span><strong>Waipahu Warehouse:</strong> 94-150 Leoleo St #203 (Pickup by appointment)</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Truck className="size-4 text-primary shrink-0" />
                                    <span><strong>Island Delivery:</strong> Flat $50 across Honolulu, Metro, Central, Windward, and West Oahu</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <ShieldCheck className="size-4 text-emerald-400 shrink-0" />
                                    <span><strong>Official Warranty:</strong> 1-Year LG &amp; 2-Year GE Manufacturer Warranty + Local Support</span>
                                </div>
                            </div>
                        </div>

                        <div className="p-6 rounded-2xl bg-white/[0.02] border border-white/5 text-center flex flex-col justify-center items-center">
                            <FileText className="size-12 text-primary mb-4" />
                            <h3 className="font-header font-bold text-lg uppercase text-white mb-2">
                                Need Assistance With Your Rebate?
                            </h3>
                            <p className="text-xs text-slate-300 mb-6 max-w-sm">
                                Our Waipahu office staff will gladly help verify your model eligibility and assist you in completing the Hawaii Energy paperwork.
                            </p>
                            <TrackedPhoneLink 
                                phone="8084881111"
                                display="(808) 488-1111"
                                eventLabel="Hawaii Energy Rebate Call"
                                className="px-6 py-3 rounded-xl bg-primary text-slate-950 font-header font-bold text-xs uppercase tracking-wider flex items-center gap-2 hover:bg-cyan-300 transition-all shadow-lg shadow-primary/20"
                            />
                        </div>
                    </div>
                </section>

                <QuickEstimateCapture
                    compact
                    defaultService='Window AC Installation'
                    heading='Want a $45 Rebate-Eligible Inverter AC Sized & Installed? ($0 Estimate)'
                    contextLabel='Program Hub: $45 Hawaii Energy Rebate'
                />

                {/* FAQ Accordion */}
                <section className="mb-16 mt-12">
                    <div className="text-center mb-8">
                        <h2 className="text-2xl sm:text-3xl font-header font-black uppercase text-white tracking-tight">
                            Hawaii Energy Rebate FAQs
                        </h2>
                        <p className="text-slate-400 text-xs mt-1">Clear answers to your energy rebate questions</p>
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

                {/* Social Proof Pavilion */}
                <section className="mb-12">
                <OahuEEATAuthorityBar topicTitle="Hawaii Energy $45 Rebate — Oahu Technical & Buying Guide" />

                <ReviewsPavilion 
                        variant="marquee" 
                        title="Oahu Homeowners Love Their Dual Inverter ACs"
                        subtitle="Real verified reviews from local customers saving on their HECO electric bills"
                        limit={6}
                    />
                </section>

                <BackToTop />
            </div>
        </main>
    );
}
