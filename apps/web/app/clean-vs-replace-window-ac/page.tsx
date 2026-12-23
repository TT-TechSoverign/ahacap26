'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { 
    Sparkles, 
    Droplets, 
    Clock, 
    Phone, 
    ArrowRight, 
    CheckCircle2, 
    Zap, 
    Wind, 
    VolumeX, 
    DollarSign, 
    Shield, 
    AlertTriangle, 
    FileText, 
    Check, 
    X, 
    Warehouse, 
    Layers, 
    HelpCircle, 
    ChevronDown, 
    RotateCcw,
    Gauge,
    Flame
} from 'lucide-react';
import { BackToTop } from '@/components/BackToTop';
import { WindowAcQuickShop } from '@/components/WindowAcQuickShop';
import { trackFunnelEvent } from '@/lib/tracking';
import { useCart } from '@/context/CartContext';
import { useLiveInventorySummary } from '@/lib/use-live-inventory';
import { resolveSellableStock, startExpressPickupCheckout } from '@/lib/express-pickup';
import { isCampaignActive } from '@/lib/utils';
import { ShoppingCart, Lock, Loader2, Calendar } from 'lucide-react';

import { OahuEEATAuthorityBar } from '@/components/OahuEEATAuthorityBar';
import { ReviewsPavilion } from '@/components/ReviewsPavilion';
import ACRepairFunnel from '@/components/ACRepairFunnel';
import { QuickEstimateCapture } from '@/components/QuickEstimateCapture';
import { focusTopmostLeadCaptureForm } from '@/lib/lead-scroll';
import { trackAbCtaClick, useAbVariant } from '@/lib/ab-testing';

export default function CleanVsReplacePage() {
    const { items: cartItems, addToCart, syncInventory } = useCart();
    const { products: liveCatalogProducts } = useLiveInventorySummary();
    const [expressLoadingId, setExpressLoadingId] = useState<number | null>(null);
    const [expressError, setExpressError] = useState<string>('');
    const cardAbVariant = useAbVariant('exp_card_express_cta');
    const fulfillAbVariant = useAbVariant('exp_quickshop_fulfillment');
    const campaignActive = isCampaignActive();
    const live14kUnit = liveCatalogProducts.find((item) => item.id === 5);

    useEffect(() => {
        const resetLoading = () => setExpressLoadingId(null);
        window.addEventListener('pageshow', resetLoading);
        return () => window.removeEventListener('pageshow', resetLoading);
    }, []);

    const handleQuickExpressPickup = async (productId: number) => {
        const rawProd = liveCatalogProducts.find((item) => item.id === productId);
        if (!rawProd || expressLoadingId !== null) return;
        const sellable = resolveSellableStock(rawProd as any, Number(rawProd.stock || 0));
        if (sellable <= 0) {
            setExpressError('That unit just sold out — please refresh or call Waipahu dispatch at (808) 488-1111.');
            syncInventory();
            return;
        }
        const activePrice =
            campaignActive && rawProd.promo_price && rawProd.promo_price > 0 && rawProd.promo_price < rawProd.price
                ? rawProd.promo_price
                : rawProd.price;
        setExpressLoadingId(productId);
        setExpressError('');
        trackFunnelEvent('decision_matrix_quick_buy', { product_id: productId });
        trackAbCtaClick('exp_card_express_cta', cardAbVariant, `clean_vs_replace_verdict_${verdictFulfillment}`);
        trackAbCtaClick('exp_quickshop_fulfillment', fulfillAbVariant, `clean_vs_replace_verdict_${verdictFulfillment}`);
        try {
            await startExpressPickupCheckout({
                product: { ...rawProd, stock: sellable },
                activePrice,
                fulfillmentMode: verdictFulfillment,
                cartItems,
                addToCart,
                syncInventory,
            });
        } catch (err: any) {
            setExpressLoadingId(null);
            setExpressError(
                err?.message ||
                    'Unable to open Express Pickup right now — please try again or call Waipahu dispatch at (808) 488-1111.'
            );
            syncInventory();
        }
    };
    // Interactive Decision State
    const [age, setAge] = useState<string>('3-5');
    const [condition, setCondition] = useState<string>('mold');
    const [techType, setTechType] = useState<string>('standard');
    const [verdictFulfillment, setVerdictFulfillment] = useState<'pickup' | 'delivery'>('pickup');
    const [verdictMountType, setVerdictMountType] = useState<'window' | 'wall_sleeve'>('window');
    const [activeFaq, setActiveFaq] = useState<number | null>(0);

    // Dynamic Decision Logic
    const isReplaceRecommended = () => {
        if (age === '8+' || age === '5-8') return true;
        if (condition === 'rust' || condition === 'leaking') return true;
        if (techType === 'standard' && age !== 'under-3') return true;
        return false;
    };

    const recommendReplace = isReplaceRecommended();

    const getEstimatedSavings = () => {
        if (techType === 'inverter') return { hecoMonthly: '$42', annualSavings: '$180', recommendation: 'Keep & Maintain' };
        if (age === '8+') return { hecoMonthly: '$98', annualSavings: '$512', recommendation: 'Immediate Replace' };
        if (age === '5-8') return { hecoMonthly: '$86', annualSavings: '$424', recommendation: 'Strong Replace' };
        return { hecoMonthly: '$74', annualSavings: '$310', recommendation: 'Clean or Upgrade' };
    };

    const stats = getEstimatedSavings();

    const faqItems = [
        {
            q: "How do I know if my window AC is worth cleaning or replacing on Oahu?",
            a: "If your unit is relatively new (under 3 years old), cools well, and the coils have no rust, washing the removable nylon filter with mild dish soap every 2 weeks will maintain peak airflow and keep mold away. However, if your unit is 4+ years old, smells sour inside, has crumbling aluminum fins from salt air, or is an older single-speed model, spending money to repair it is uneconomical. Upgrading to a brand-new LG Dual Inverter starts at just $560 with a $45 Hawaii Energy cash rebate (or $395 for standard 8,000 BTU LW8024RD units) and saves up to $424/year on your HECO bill."
        },
        {
            q: "Is it worth paying to overhaul or chemically teardown an old window AC in Hawaii?",
            a: "Almost never. Window air conditioners are factory-sealed appliances. Disassembling and cleaning internal fans and coils can cost hundreds in technician labor—nearly the cost of a brand-new, ultra-quiet Energy Star inverter unit with a fresh 1-year factory warranty. We recommend replacing old or heavily molded window units rather than paying for uneconomical off-site repairs."
        },
        {
            q: "Does Affordable Home AC participate in Hawaii Energy rebates for window ACs?",
            a: "Yes! Every qualifying Energy Star LG Dual Inverter & GE window AC purchased from our shop qualifies for a $45 Hawaii Energy cash rebate. We provide our own pre-approved official Hawaii Energy application form PDF with your purchase."
        },
        {
            q: "How much electricity does an LG Dual Inverter save compared to an old window unit?",
            a: "Old single-speed window ACs draw 1,100–1,400 Watts continuously whenever the compressor kicks on. LG Dual Inverters vary motor speed smoothly, dropping to 280–520 Watts once room temperature stabilizes. At HECO's current ~44.2¢/kWh residential tariff, running an LG Dual Inverter 8 hours a night saves Oahu homeowners $32 to $45 every single month—paying for itself in under 18 months."
        }
    ];

    const jsonLdData = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "Service",
                "@id": "https://www.affordablehome-ac.com/clean-vs-replace-window-ac#service",
                "url": "https://www.affordablehome-ac.com/clean-vs-replace-window-ac",
                "image": [
                    "https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp",
                    "https://www.affordablehome-ac.com/assets/window-unit-images/ge-units/ge-performance-series-unit-photos-1600x1000/ge-AJCQ12AXXWA-115V-Front-1600x1000.webp",
                    "https://www.affordablehome-ac.com/assets/window-unit-images/3d-fit/product_4_fit_cutaway.webp",
                    "https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/window-ac-maintenance-hero-bg-1.webp"
                ],
                "name": "$0 Free Clean-vs-Replace Window AC Assessment & Replacement Oahu",
                "serviceType": "Window AC Clean-vs-Replace Evaluation & Replacement",
                "provider": {
                    "@type": "HVACBusiness",
                    "@id": "https://www.affordablehome-ac.com/clean-vs-replace-window-ac#localbusiness",
        "parentOrganization": { "@id": "https://www.affordablehome-ac.com/#hvacbusiness" },
                    "name": "Affordable Home A/C",
                    "image": [
                        "https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp",
                        "https://www.affordablehome-ac.com/assets/window-unit-images/ge-units/ge-performance-series-unit-photos-1600x1000/ge-AJCQ12AXXWA-115V-Front-1600x1000.webp",
                        "https://www.affordablehome-ac.com/assets/window-unit-images/3d-fit/product_4_fit_cutaway.webp",
                        "https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/window-ac-maintenance-hero-bg-1.webp"
                    ],
                    "telephone": "+1-808-488-1111",
                    "priceRange": "$395 - $1,200",
                    "aggregateRating": {
                        "@type": "AggregateRating",
                        "ratingValue": "4.9",
                        "reviewCount": "142",
                        "bestRating": "5",
                        "worstRating": "1"
                    },
                    "review": [
                        {
                            "@type": "Review",
                            "author": { "@type": "Person", "name": "Kimo M. — Waipahu, Oahu" },
                            "datePublished": "2026-09-18",
                            "reviewBody": "Technicians arrived on time, laid clean drop cloths under our window unit, and restored ice-cold airflow. Honest pricing and aloha service!",
                            "reviewRating": { "@type": "Rating", "ratingValue": "5", "bestRating": "5", "worstRating": "1" }
                        },
                        {
                            "@type": "Review",
                            "author": { "@type": "Person", "name": "Leilani K. — Honolulu, Oahu" },
                            "datePublished": "2026-10-02",
                            "reviewBody": "Booked a $0 free estimate and upgraded our noisy old bedroom AC to an in-stock 44dB LG Dual Inverter with custom jalousie fitting.",
                            "reviewRating": { "@type": "Rating", "ratingValue": "5", "bestRating": "5", "worstRating": "1" }
                        },
                        {
                            "@type": "Review",
                            "author": { "@type": "Person", "name": "David C. — Pearl City, Oahu" },
                            "datePublished": "2026-10-14",
                            "reviewBody": "Fast Waipahu warehouse pickup and expert Oahu window AC support. Qualified for the $45 Hawaii Energy rebate and cut our HECO bill immediately.",
                            "reviewRating": { "@type": "Rating", "ratingValue": "5", "bestRating": "5", "worstRating": "1" }
                        }
                    ],
                    "address": {
                        "@type": "PostalAddress",
                        "streetAddress": "94-150 Leoleo St. #203",
                        "addressLocality": "Waipahu",
                        "addressRegion": "HI",
                        "postalCode": "96797",
                        "addressCountry": "US"
                    }
                },
                "areaServed": "Oahu, Hawaii",
                "hasOfferCatalog": {
                    "@type": "OfferCatalog",
                    "name": "Clean-vs-Replace Assessment & In-Stock LG/GE Window ACs",
                    "itemListElement": [
                        {
                            "@type": "Offer",
                            "itemOffered": {
                                "@type": "Service",
                                "name": "$0 Free In-Home Clean-vs-Replace Window AC Evaluation"
                            },
                            "price": "0.00",
                            "priceCurrency": "USD"
                        },
                        {
                            "@type": "Offer",
                            "itemOffered": {
                                "@type": "Service",
                                "name": "Waipahu Warehouse Direct LG & GE Window AC Replacement Supply ($395–$1,200)",
                                "description": "Factory-sealed LG Dual Inverter & GE 26-inch Built-In Window ACs in stock in Waipahu for free pickup by appointment, $50 Oahu delivery, or custom installation."
                            },
                            "priceSpecification": {
                                "@type": "PriceSpecification",
                                "minPrice": "395.00",
                                "maxPrice": "1200.00",
                                "priceCurrency": "USD"
                            }
                        }
                    ]
                }
            },
            {
                "@type": "BreadcrumbList",
                "itemListElement": [
                    { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://www.affordablehome-ac.com" },
                    { "@type": "ListItem", "position": 2, "name": "Clean vs Replace Guide", "item": "https://www.affordablehome-ac.com/clean-vs-replace-window-ac" }
                ]
            },
            {
                "@type": "HowTo",
                "name": "How to Decide Whether to Clean or Replace Your Window AC on Oahu",
                "description": "Step-by-step diagnostic guide to evaluate window air conditioner age, coil condition, mold severity, and HECO electric power consumption to decide between DIY filter maintenance or upgrading to an LG Dual Inverter.",
                "step": [
                    {
                        "@type": "HowToStep",
                        "name": "Check Unit Age",
                        "text": "Identify manufacture date on the unit side badge. Units over 5 years old on Oahu generally exhibit accelerated salt-air corrosion."
                    },
                    {
                        "@type": "HowToStep",
                        "name": "Inspect Coil & Blower Wheel Fins",
                        "text": "Shine a flashlight into the blower louvers. If you see light dust, rinse the slide-out filter. If aluminum fins are crumbling or rusted, replace the unit."
                    },
                    {
                        "@type": "HowToStep",
                        "name": "Calculate HECO Power Cost",
                        "text": "Evaluate your monthly electric bill. An older 9.8 CEER unit consumes ~$86/month in power versus ~$42/month for an LG Dual Inverter."
                    }
                ]
            },
            {
                "@type": "FAQPage",
                "mainEntity": faqItems.map(item => ({
                    "@type": "Question",
                    "name": item.q,
                    "acceptedAnswer": {
                        "@type": "Answer",
                        "text": item.a
                    }
                }))
            }
        ]
    };

    return (
        <div className="min-h-screen bg-background-dark text-slate-100 font-sans selection:bg-primary/30">
            {/* SEO Structured Data Schema */}
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdData) }}
            />

            <main className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 pt-[96px] md:pt-[180px] pb-24">
                
                {/* Hero Header */}
                <div className="text-center max-w-4xl mx-auto space-y-4 mb-12 relative">
                    <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-mono uppercase tracking-widest">
                        <Gauge className="size-3.5 animate-pulse" />
                        Oahu Climate Diagnostic Engine
                    </div>
                    <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-header font-black tracking-tight uppercase leading-[0.95] text-white">
                        Clean vs. Replace: <span className="text-primary">Window AC</span> Decision Matrix
                    </h1>
                    <p className="text-slate-400 text-sm sm:text-base md:text-lg max-w-2xl mx-auto font-normal leading-relaxed mb-6">
                        Don&apos;t waste hundreds trying to overhaul an obsolete, rusted power hog—and don&apos;t throw away a salvageable 2-year-old AC. Use our calibrated island calculator to make the financially smart move.
                    </p>
                    <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center gap-3">
                        <a
                            href="#clean-replace-hero-callback"
                            onClick={(e) => {
                                if (focusTopmostLeadCaptureForm({ explicitId: 'clean-replace-hero-callback' })) {
                                    e.preventDefault();
                                }
                            }}
                            className="w-full sm:w-auto px-7 py-3.5 rounded-xl bg-primary hover:bg-cyan-300 text-slate-950 font-header font-black text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-primary/20 transition-all"
                        >
                            <Calendar className="size-4" />
                            <span>Request $0 Clean-vs-Replace Assessment &darr;</span>
                        </a>
                        <a
                            href="#in-stock-waipahu-models"
                            className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 font-header font-bold text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-all"
                        >
                            <Warehouse className="size-4" />
                            <span>Order In-Stock Replacements ($395+) &darr;</span>
                        </a>
                        <a
                            href="tel:8084881111"
                            className="w-full sm:w-auto px-5 py-3.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-mono text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all"
                        >
                            <Phone className="size-4 text-cyan-400" />
                            <span>(808) 488-1111</span>
                        </a>
                    </div>

                    {/* Frame-1 Collapsible 2-Field Clean-vs-Replace Callback */}
                    <details className="group max-w-2xl mx-auto mt-4 rounded-2xl bg-slate-900/90 border border-cyan-500/30 p-3.5 sm:p-4 text-left shadow-xl">
                        <summary className="cursor-pointer list-none flex items-center justify-between gap-2 text-xs font-header font-bold uppercase tracking-wider text-cyan-300">
                            <span>⚡ Unsure Whether to Deep-Clean or Replace? Request $0 Honest Callback (Name + Phone)</span>
                            <span className="text-[10px] font-mono text-emerald-300 group-open:hidden">Open &darr;</span>
                            <span className="text-[10px] font-mono text-slate-400 hidden group-open:inline">Hide &uarr;</span>
                        </summary>
                        <div className="mt-3">
                            <QuickEstimateCapture
                                id="clean-replace-hero-callback"
                                compact
                                defaultService="Window AC Clean-vs-Replace Assessment"
                                heading="Request $0 On-Site Clean-vs-Replace Assessment"
                                subheading="By Appointment First • Zero upfront charge. Enter your name & phone — our Oahu team inspects coil & compressor health or matches a Waipahu unit ($395–$1,200)."
                                contextLabel="Clean vs Replace Hero Callback"
                            />
                        </div>
                    </details>
                </div>

                {/* Interactive Diagnostic Calculator */}
                <section className="bg-slate-900/60 border border-white/10 rounded-3xl p-6 sm:p-8 lg:p-10 mb-16 backdrop-blur-xl shadow-2xl relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-96 h-96 bg-primary/5 rounded-full blur-3xl pointer-events-none" />
                    
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                        
                        {/* Inputs Column */}
                        <div className="lg:col-span-7 space-y-6">
                            <h2 className="text-xl font-header font-black uppercase tracking-wider text-white flex items-center gap-2.5">
                                <span className="flex items-center justify-center size-7 rounded-lg bg-primary/20 text-primary text-xs font-mono">01</span>
                                Evaluate Your Current Air Conditioner
                            </h2>

                            {/* Criterion 1: Unit Age */}
                            <div className="space-y-2.5">
                                <label className="text-xs font-mono uppercase tracking-widest text-slate-400 flex items-center justify-between">
                                    <span>Unit Age in Hawaii Salt Air</span>
                                    <span className="text-primary font-bold">{age === 'under-3' ? '< 3 Years' : age === '3-5' ? '3–5 Years' : age === '5-8' ? '5–8 Years' : '8+ Years'}</span>
                                </label>
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                    {[
                                        { id: 'under-3', label: '< 3 Yrs', sub: 'Like-New' },
                                        { id: '3-5', label: '3–5 Yrs', sub: 'Mid-Life' },
                                        { id: '5-8', label: '5–8 Yrs', sub: 'Aging' },
                                        { id: '8+', label: '8+ Yrs', sub: 'Obsolete' },
                                    ].map((opt) => (
                                        <button
                                            key={opt.id}
                                            onClick={() => setAge(opt.id)}
                                            className={`p-3 rounded-xl border text-left transition-all ${
                                                age === opt.id 
                                                    ? 'bg-primary/20 border-primary text-white shadow-[0_0_20px_rgba(0,174,239,0.25)]' 
                                                    : 'bg-white/[0.02] border-white/10 text-slate-400 hover:border-white/20'
                                            }`}
                                        >
                                            <div className="font-header font-bold text-sm sm:text-base">{opt.label}</div>
                                            <div className="text-[10px] text-slate-500 font-mono">{opt.sub}</div>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Criterion 2: Physical Condition */}
                            <div className="space-y-2.5">
                                <label className="text-xs font-mono uppercase tracking-widest text-slate-400 flex items-center justify-between">
                                    <span>Observed Condition & Symptoms</span>
                                    <span className="text-primary font-bold">
                                        {condition === 'dust' ? 'Dust Only' : condition === 'mold' ? 'Black Mold / Odor' : condition === 'rust' ? 'Corroded / Rusted Fins' : 'Warm Air / Leaking'}
                                    </span>
                                </label>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    {[
                                        { id: 'dust', label: 'Light Surface Dust / Lint', icon: Wind, desc: 'Coils clear, blower clean, cooling fine' },
                                        { id: 'mold', label: 'Black Mold & Musty Odor', icon: Sparkles, desc: 'Blower wheel caked with black fungus spores' },
                                        { id: 'rust', label: 'Salt Corrosion / Flaking Fins', icon: AlertTriangle, desc: 'Rusted bottom pan, crumbling aluminum coil' },
                                        { id: 'leaking', label: 'Warm Air / Refrigerant Leak', icon: Flame, desc: 'Compressor buzzes, coils freeze or blow warm' },
                                    ].map((opt) => {
                                        const Icon = opt.icon;
                                        return (
                                            <button
                                                key={opt.id}
                                                onClick={() => setCondition(opt.id)}
                                                className={`p-3.5 rounded-xl border text-left transition-all flex items-start gap-3 ${
                                                    condition === opt.id 
                                                        ? 'bg-primary/20 border-primary text-white shadow-[0_0_20px_rgba(0,174,239,0.25)]' 
                                                        : 'bg-white/[0.02] border-white/10 text-slate-400 hover:border-white/20'
                                                }`}
                                            >
                                                <Icon className={`size-5 mt-0.5 shrink-0 ${condition === opt.id ? 'text-primary' : 'text-slate-500'}`} />
                                                <div>
                                                    <div className="font-header font-bold text-sm">{opt.label}</div>
                                                    <div className="text-[11px] text-slate-500 leading-snug">{opt.desc}</div>
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Criterion 3: Technology Type */}
                            <div className="space-y-2.5">
                                <label className="text-xs font-mono uppercase tracking-widest text-slate-400 flex items-center justify-between">
                                    <span>Compressor Technology</span>
                                    <span className="text-primary font-bold">{techType === 'standard' ? 'Old Single-Speed (9.8 CEER)' : 'Modern Inverter (Dual Inverter)'}</span>
                                </label>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    <button
                                        onClick={() => setTechType('standard')}
                                        className={`p-3.5 rounded-xl border text-left transition-all ${
                                            techType === 'standard' 
                                                ? 'bg-primary/20 border-primary text-white shadow-[0_0_20px_rgba(0,174,239,0.25)]' 
                                                : 'bg-white/[0.02] border-white/10 text-slate-400 hover:border-white/20'
                                        }`}
                                    >
                                        <div className="font-header font-bold text-sm">Standard Single-Speed</div>
                                        <div className="text-[11px] text-slate-500 leading-snug">Cycles loud on/off. Consumes 1,200W constant power.</div>
                                    </button>
                                    <button
                                        onClick={() => setTechType('inverter')}
                                        className={`p-3.5 rounded-xl border text-left transition-all ${
                                            techType === 'inverter' 
                                                ? 'bg-primary/20 border-primary text-white shadow-[0_0_20px_rgba(0,174,239,0.25)]' 
                                                : 'bg-white/[0.02] border-white/10 text-slate-400 hover:border-white/20'
                                        }`}
                                    >
                                        <div className="font-header font-bold text-sm">Variable Dual Inverter</div>
                                        <div className="text-[11px] text-slate-500 leading-snug">Modulates smooth 280W–540W. Whisper-quiet 44 dBA.</div>
                                    </button>
                                </div>
                            </div>

                        </div>

                        {/* Recommendation Verdict Card */}
                        <div className="lg:col-span-5 bg-black/40 border border-white/15 rounded-2xl p-6 lg:p-8 flex flex-col justify-between h-full relative overflow-hidden">
                            <div className="space-y-6">
                                
                                <div className="flex items-center justify-between border-b border-white/10 pb-4">
                                    <span className="text-xs font-mono uppercase tracking-widest text-slate-400">Diagnostic Verdict</span>
                                    <span className={`px-3 py-1 rounded-full text-xs font-mono uppercase font-black tracking-wider ${
                                        recommendReplace 
                                            ? 'bg-emerald-500/20 border border-emerald-500/30 text-emerald-400' 
                                            : 'bg-cyan-500/20 border border-cyan-500/30 text-cyan-400'
                                    }`}>
                                        {recommendReplace ? 'Upgrade Recommended' : 'Clean & Maintain'}
                                    </span>
                                </div>

                                {recommendReplace ? (
                                    <div className="space-y-4">
                                        <div className="flex items-start gap-3">
                                            <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                                                <RotateCcw className="size-6" />
                                            </div>
                                            <div>
                                                <h3 className="text-2xl font-header font-black uppercase text-white">Upgrade to LG Dual Inverter</h3>
                                                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                                                    Your unit&apos;s age, coil condition, or energy draw makes off-site repair economically unviable. Investing in a brand new LG Dual Inverter ($560–$785 for 115V models, or $395+ standard units) pays for itself quickly.
                                                </p>
                                            </div>
                                        </div>

                                        <div className="bg-white/[0.03] border border-white/10 rounded-xl p-4 space-y-3">
                                            <div className="flex justify-between items-center text-xs">
                                                <span className="text-slate-400">Estimated HECO Power Savings:</span>
                                                <span className="text-emerald-400 font-mono font-bold text-sm">~{stats.annualSavings}/Year</span>
                                            </div>
                                            <div className="flex justify-between items-center text-xs">
                                                <span className="text-slate-400">Hawaii Energy Cash Rebate:</span>
                                                <span className="text-emerald-400 font-mono font-bold text-sm">$45 Pre-Approved Form</span>
                                            </div>
                                            <div className="flex justify-between items-center text-xs">
                                                <span className="text-slate-400">Sound Reduction:</span>
                                                <span className="text-white font-mono font-bold">Down to 44 dBA (Whisper)</span>
                                            </div>
                                            <div className="flex justify-between items-center text-xs">
                                                <span className="text-slate-400">Salt-Air Shield:</span>
                                                <span className="text-white font-mono font-bold">Gold Fin™ Anti-Corrosion</span>
                                            </div>
                                        </div>

                                        <div className="space-y-2 pt-2">
                                            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-950 border border-white/10 text-[10px] font-mono">
                                                <button
                                                    type="button"
                                                    onClick={() => setVerdictMountType('window')}
                                                    className={`py-1.5 px-2 rounded-lg font-bold uppercase transition-colors ${
                                                        verdictMountType === 'window' ? 'bg-primary text-slate-950' : 'text-slate-400 hover:text-white'
                                                    }`}
                                                >
                                                    Window (Jalousie/Slider)
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setVerdictMountType('wall_sleeve')}
                                                    className={`py-1.5 px-2 rounded-lg font-bold uppercase transition-colors ${
                                                        verdictMountType === 'wall_sleeve' ? 'bg-primary text-slate-950' : 'text-slate-400 hover:text-white'
                                                    }`}
                                                >
                                                    26&quot; Condo Wall Sleeve
                                                </button>
                                            </div>
                                            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-950 border border-white/10 text-[10px] font-mono">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setVerdictFulfillment('pickup');
                                                        trackAbCtaClick('exp_quickshop_fulfillment', fulfillAbVariant, 'verdict_toggle_pickup');
                                                    }}
                                                    className={`py-1.5 px-2 rounded-lg font-bold uppercase transition-colors ${
                                                        verdictFulfillment === 'pickup' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
                                                    }`}
                                                >
                                                    Free Pickup ($0)
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setVerdictFulfillment('delivery');
                                                        trackAbCtaClick('exp_quickshop_fulfillment', fulfillAbVariant, 'verdict_toggle_delivery');
                                                    }}
                                                    className={`py-1.5 px-2 rounded-lg font-bold uppercase transition-colors ${
                                                        verdictFulfillment === 'delivery' ? 'bg-cyan-400 text-slate-950' : 'text-slate-400 hover:text-white'
                                                    }`}
                                                >
                                                    +$50 Oahu Delivery
                                                </button>
                                            </div>
                                            {expressError && (
                                                <div role="alert" className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-xs font-sans">
                                                    {expressError}{' '}
                                                    <a href="tel:8084881111" className="underline font-bold text-white">
                                                        Call (808) 488-1111
                                                    </a>
                                                </div>
                                            )}
                                            {verdictMountType === 'wall_sleeve' ? (
                                                <div className="grid grid-cols-2 gap-1.5">
                                                    <button
                                                        type="button"
                                                        disabled={expressLoadingId !== null || (() => { const p = liveCatalogProducts.find((x) => x.id === 15); return p ? resolveSellableStock(p as any, Number(p.stock || 0)) <= 0 : false; })()}
                                                        onClick={() => handleQuickExpressPickup(15)}
                                                        className="py-2.5 px-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-header font-black text-[10px] sm:text-[11px] uppercase tracking-wider text-center flex items-center justify-center gap-1 shadow-[0_0_20px_rgba(16,185,129,0.25)] transition-all disabled:opacity-60"
                                                    >
                                                        {expressLoadingId === 15 ? <Loader2 className="size-3 animate-spin shrink-0" /> : <Lock className="size-3 shrink-0" />}
                                                        <span>GE 12k R-32 (${(liveCatalogProducts.find((p) => p.id === 15)?.price ?? 1200).toLocaleString()})</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={expressLoadingId !== null || (() => { const p = liveCatalogProducts.find((x) => x.id === 13); return p ? resolveSellableStock(p as any, Number(p.stock || 0)) <= 0 : false; })()}
                                                        onClick={() => handleQuickExpressPickup(13)}
                                                        className="py-2.5 px-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 font-header font-black text-[10px] sm:text-[11px] uppercase tracking-wider text-center flex items-center justify-center gap-1 transition-all disabled:opacity-60"
                                                    >
                                                        {expressLoadingId === 13 ? <Loader2 className="size-3 animate-spin shrink-0" /> : <Lock className="size-3 shrink-0" />}
                                                        <span>GE 8.2k 26&quot; (${(liveCatalogProducts.find((p) => p.id === 13)?.price ?? 1000).toLocaleString()})</span>
                                                    </button>
                                                </div>
                                            ) : (
                                                <>
                                                    <div className="grid grid-cols-3 gap-1.5">
                                                        <button
                                                            type="button"
                                                            disabled={expressLoadingId !== null || (() => { const p = liveCatalogProducts.find((x) => x.id === 11); return p ? resolveSellableStock(p as any, Number(p.stock || 0)) <= 0 : false; })()}
                                                            onClick={() => handleQuickExpressPickup(11)}
                                                            className="py-2.5 px-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 font-header font-black text-[10px] sm:text-[11px] uppercase tracking-wider text-center flex items-center justify-center gap-1 transition-all disabled:opacity-60"
                                                        >
                                                            {expressLoadingId === 11 ? <Loader2 className="size-3 animate-spin shrink-0" /> : <Lock className="size-3 shrink-0" />}
                                                            <span>8k Std (${liveCatalogProducts.find((p) => p.id === 11)?.price ?? 395})</span>
                                                        </button>
                                                        <button
                                                            type="button"
                                                            disabled={expressLoadingId !== null || (() => { const p = liveCatalogProducts.find((x) => x.id === 1); return p ? resolveSellableStock(p as any, Number(p.stock || 0)) <= 0 : false; })()}
                                                            onClick={() => handleQuickExpressPickup(1)}
                                                            className="py-2.5 px-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-header font-black text-[10px] sm:text-[11px] uppercase tracking-wider text-center flex items-center justify-center gap-1 shadow-[0_0_20px_rgba(16,185,129,0.25)] transition-all disabled:opacity-60"
                                                        >
                                                            {expressLoadingId === 1 ? <Loader2 className="size-3 animate-spin shrink-0" /> : <Lock className="size-3 shrink-0" />}
                                                            <span>6k (${liveCatalogProducts.find((p) => p.id === 1)?.price ?? 560})</span>
                                                        </button>
                                                        <button
                                                            type="button"
                                                            disabled={expressLoadingId !== null || (() => { const p = liveCatalogProducts.find((x) => x.id === 3); return p ? resolveSellableStock(p as any, Number(p.stock || 0)) <= 0 : false; })()}
                                                            onClick={() => handleQuickExpressPickup(3)}
                                                            className="py-2.5 px-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-header font-black text-[10px] sm:text-[11px] uppercase tracking-wider text-center flex items-center justify-center gap-1 shadow-[0_0_20px_rgba(16,185,129,0.25)] transition-all disabled:opacity-60"
                                                        >
                                                            {expressLoadingId === 3 ? <Loader2 className="size-3 animate-spin shrink-0" /> : <Lock className="size-3 shrink-0" />}
                                                            <span>10k (${liveCatalogProducts.find((p) => p.id === 3)?.price ?? 650})</span>
                                                        </button>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        disabled={expressLoadingId !== null || (live14kUnit !== undefined && resolveSellableStock(live14kUnit as any, Number(live14kUnit.stock || 0)) <= 0)}
                                                        onClick={() => handleQuickExpressPickup(5)}
                                                        className="w-full py-2.5 px-4 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 font-header font-bold text-xs uppercase tracking-wider text-center flex items-center justify-center gap-1.5 transition-all disabled:opacity-60"
                                                    >
                                                        {expressLoadingId === 5 ? <Loader2 className="size-3.5 animate-spin shrink-0" /> : <Lock className="size-3.5 shrink-0" />}
                                                        <span>
                                                            14k Max 115V {verdictFulfillment === 'delivery' ? 'Delivery' : 'Pickup'} (${live14kUnit?.price ?? 785}
                                                            {verdictFulfillment === 'delivery' ? ' + $50' : ''}
                                                            {live14kUnit ? (live14kUnit.stock > 0 ? ` • ${live14kUnit.stock} In Stock` : ' • Sold Out') : ' • In Stock'})
                                                        </span>
                                                    </button>
                                                </>
                                            )}
                                            <a
                                                href="#quick-estimate"
                                                onClick={(e) => {
                                                    trackFunnelEvent('decision_matrix_cta_estimate', { choice: 'replace', age, condition });
                                                    if (focusTopmostLeadCaptureForm({
                                                        prefill: {
                                                            service: 'Window AC Installation',
                                                            notes: `[Clean-vs-Replace Diagnostic: UPGRADE RECOMMENDED] Unit Age: ${age} yrs | Condition: ${condition} | Tech: ${techType} — Requesting $0 Replacement & Install Estimate`,
                                                        },
                                                    })) {
                                                        e.preventDefault();
                                                    }
                                                }}
                                                className="w-full py-3.5 px-6 rounded-xl bg-primary hover:bg-cyan-300 text-slate-950 font-header font-black text-xs sm:text-sm uppercase tracking-wider text-center flex items-center justify-center gap-2 shadow-[0_0_25px_rgba(0,174,239,0.35)] transition-all"
                                            >
                                                <span>Request $0 Replacement &amp; Install Estimate &darr;</span>
                                                <ArrowRight className="size-4" />
                                            </a>
                                            <a
                                                href="#in-stock-waipahu-models"
                                                className="w-full py-2.5 px-4 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-slate-200 font-mono text-xs uppercase tracking-wider text-center flex items-center justify-center gap-2 border border-white/10 transition-all"
                                            >
                                                <Warehouse className="size-3.5 text-emerald-400" />
                                                <span>Compare All In-Stock Waipahu Units &darr;</span>
                                            </a>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        <div className="flex items-start gap-3">
                                            <div className="p-2.5 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400">
                                                <Sparkles className="size-6" />
                                            </div>
                                            <div>
                                                <h3 className="text-2xl font-header font-black uppercase text-white">
                                                    {condition === 'mold' ? 'Professional Deep Coil Cleaning Recommended' : 'Keep & Maintain Your Unit'}
                                                </h3>
                                                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                                                    {condition === 'mold'
                                                        ? 'Your unit is young enough to be worth saving, but black fungus on the blower wheel and coils will not rinse out with a filter wash. A professional on-site coil and antimicrobial cleaning (drop cloth floor protection, $0 free estimate first) restores airflow and clears the musty odor.'
                                                        : 'Your unit is in good mechanical health. Wash the slide-out mesh filter every 2–4 weeks with warm water, gently vacuum outer coil surfaces, and maintain clear airflow. If sour odors or loud buzzing develop later, consider upgrading to an LG Dual Inverter.'}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="bg-white/[0.03] border border-white/10 rounded-xl p-4 space-y-3">
                                            <div className="flex justify-between items-center text-xs">
                                                <span className="text-slate-400">Routine Maintenance:</span>
                                                <span className="text-emerald-400 font-mono font-bold text-sm">
                                                    {condition === 'mold' ? 'Pro Deep Clean ($0 Estimate First)' : 'DIY Washable Filter Rinse (Free)'}
                                                </span>
                                            </div>
                                            <div className="flex justify-between items-center text-xs">
                                                <span className="text-slate-400">Facility / Warehouse:</span>
                                                <span className="text-white font-mono font-bold">Waipahu Inventory Hub</span>
                                            </div>
                                            <div className="flex justify-between items-center text-xs">
                                                <span className="text-slate-400">New Unit Upgrade Option:</span>
                                                <span className="text-cyan-400 font-mono font-bold">From $395 / $560 Dual Inverter</span>
                                            </div>
                                            <div className="flex justify-between items-center text-xs">
                                                <span className="text-slate-400">Delivery:</span>
                                                <span className="text-white font-mono font-bold">$50 Flat Oahu Residential</span>
                                            </div>
                                        </div>

                                        <div className="space-y-2 pt-2">
                                            <a
                                                href="#quick-estimate"
                                                onClick={(e) => {
                                                    trackFunnelEvent('decision_matrix_cta_estimate', { choice: 'clean', age, condition });
                                                    if (focusTopmostLeadCaptureForm({
                                                        prefill: {
                                                            service: 'Window AC Deep Cleaning & Sanitization',
                                                            notes: `[Clean-vs-Replace Diagnostic: CLEAN & MAINTAIN] Unit Age: ${age} yrs | Condition: ${condition} | Tech: ${techType} — Requesting $0 On-Site Cleaning / Inspection Estimate`,
                                                        },
                                                    })) {
                                                        e.preventDefault();
                                                    }
                                                }}
                                                className="w-full py-3.5 px-6 rounded-xl bg-primary hover:bg-cyan-300 text-slate-950 font-header font-black text-xs sm:text-sm uppercase tracking-wider text-center flex items-center justify-center gap-2 shadow-[0_0_25px_rgba(0,174,239,0.35)] transition-all"
                                            >
                                                <span>{condition === 'mold' ? 'Request $0 Deep Cleaning Estimate ↓' : 'Request $0 On-Site Cleaning / Inspection ↓'}</span>
                                                <ArrowRight className="size-4" />
                                            </a>
                                            <a
                                                href="#in-stock-waipahu-models"
                                                className="w-full py-2.5 px-4 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 font-header font-bold text-xs uppercase tracking-wider text-center flex items-center justify-center gap-2 transition-all"
                                            >
                                                <span>Or Compare New In-Stock Inverters ($560+) &darr;</span>
                                            </a>
                                            <a
                                                href="tel:808-488-1111"
                                                className="w-full py-2.5 px-4 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-slate-300 font-mono text-xs uppercase tracking-wider text-center flex items-center justify-center gap-2 border border-white/10 transition-all"
                                            >
                                                <Phone className="size-3.5 text-primary" />
                                                Call Warehouse: (808) 488-1111
                                            </a>
                                        </div>
                                    </div>
                                )}

                            </div>
                        </div>

                    </div>
                </section>

                {/* Direct 1-Screen Inline $0 Clean-vs-Replace Callback Form (Elevated immediately below Diagnostic Verdict) */}
                <div className="max-w-4xl mx-auto mb-12">
                    <QuickEstimateCapture
                        compact
                        defaultService="Window AC Clean-vs-Replace Assessment"
                        heading="Request a $0 Clean-vs-Replace Window AC Callback"
                        subheading="Unsure whether to deep-clean your unit or upgrade to an in-stock Waipahu LG Dual Inverter ($560+, $45 rebate) or Standard ($395+)? Share your phone number and our team will review your unit's age and condition."
                        contextLabel="Clean vs Replace Pillar Inline Estimate"
                    />
                </div>

                {/* Live Waipahu Quick-Shop */}
                <WindowAcQuickShop title="Upgrade Today — Live Waipahu Replacement Units" estimateHref="#quick-estimate" />

                {/* Head-to-Head Comparison Matrix Table */}
                <section className="mb-20">
                    <div className="text-center max-w-3xl mx-auto mb-10">
                        <h2 className="text-2xl sm:text-3xl font-header font-black uppercase text-white">
                            Oahu Economics: <span className="text-primary">Old Single-Speed Unit</span> vs. <span className="text-emerald-400">New LG Dual Inverter</span>
                        </h2>
                        <p className="text-slate-400 text-xs sm:text-sm mt-2">
                            Comparing keeping a 5-year-old single-speed window AC against upgrading to a new 14.7+ CEER LG Dual Inverter over a 24-month horizon.
                        </p>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full border-collapse border border-white/10 rounded-2xl overflow-hidden bg-slate-900/40 text-left text-xs sm:text-sm">
                            <thead>
                                <tr className="bg-white/[0.04] border-b border-white/10 font-mono uppercase text-slate-400 text-[11px] tracking-wider">
                                    <th className="p-4 sm:p-5">Performance Metric</th>
                                    <th className="p-4 sm:p-5 text-slate-300">5+ Yr Old Single-Speed AC</th>
                                    <th className="p-4 sm:p-5 text-emerald-400 bg-emerald-500/5 border-l border-r border-emerald-500/20">Brand New LG Dual Inverter</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5 font-sans">
                                <tr>
                                    <td className="p-4 sm:p-5 font-bold text-white flex items-center gap-2">
                                        <DollarSign className="size-4 text-primary" /> Upfront Expense
                                    </td>
                                    <td className="p-4 sm:p-5 text-slate-300">$275+ (Third-Party Labor)</td>
                                    <td className="p-4 sm:p-5 text-emerald-400 font-bold bg-emerald-500/5 border-l border-r border-emerald-500/20">
                                        $560 – $785 (Minus $45 Rebate)
                                    </td>
                                </tr>
                                <tr>
                                    <td className="p-4 sm:p-5 font-bold text-white flex items-center gap-2">
                                        <Zap className="size-4 text-yellow-400" /> Continuous Power Draw
                                    </td>
                                    <td className="p-4 sm:p-5 text-red-400 font-mono">1,150W – 1,350W (Full blast)</td>
                                    <td className="p-4 sm:p-5 text-emerald-400 font-mono font-bold bg-emerald-500/5 border-l border-r border-emerald-500/20">
                                        280W – 540W (Variable frequency)
                                    </td>
                                </tr>
                                <tr>
                                    <td className="p-4 sm:p-5 font-bold text-white flex items-center gap-2">
                                        <DollarSign className="size-4 text-emerald-400" /> Monthly HECO Power Cost
                                    </td>
                                    <td className="p-4 sm:p-5 text-red-400 font-mono">~$86 / month (8 hrs/night)</td>
                                    <td className="p-4 sm:p-5 text-emerald-400 font-mono font-bold bg-emerald-500/5 border-l border-r border-emerald-500/20">
                                        ~$42 / month (Saves $44/mo)
                                    </td>
                                </tr>
                                <tr>
                                    <td className="p-4 sm:p-5 font-bold text-white flex items-center gap-2">
                                        <VolumeX className="size-4 text-cyan-400" /> Nighttime Noise Level
                                    </td>
                                    <td className="p-4 sm:p-5 text-slate-300">58 – 64 dBA (Heavy humming)</td>
                                    <td className="p-4 sm:p-5 text-emerald-400 font-bold bg-emerald-500/5 border-l border-r border-emerald-500/20">
                                        44 dBA (Quieter than a library whisper)
                                    </td>
                                </tr>
                                <tr>
                                    <td className="p-4 sm:p-5 font-bold text-white flex items-center gap-2">
                                        <Shield className="size-4 text-primary" /> Anti-Corrosion Treatment
                                    </td>
                                    <td className="p-4 sm:p-5 text-slate-400">Surface aerosol barrier only</td>
                                    <td className="p-4 sm:p-5 text-emerald-400 font-bold bg-emerald-500/5 border-l border-r border-emerald-500/20">
                                        Factory Gold Fin™ Hydrophilic Coating
                                    </td>
                                </tr>
                                <tr>
                                    <td className="p-4 sm:p-5 font-bold text-white flex items-center gap-2">
                                        <FileText className="size-4 text-emerald-400" /> Hawaii Energy Rebate
                                    </td>
                                    <td className="p-4 sm:p-5 text-slate-500">Not Eligible ($0)</td>
                                    <td className="p-4 sm:p-5 text-emerald-400 font-bold bg-emerald-500/5 border-l border-r border-emerald-500/20">
                                        $45 Cash Rebate (Pre-Approved AHAC Form)
                                    </td>
                                </tr>
                                <tr>
                                    <td className="p-4 sm:p-5 font-bold text-white flex items-center gap-2">
                                        <Clock className="size-4 text-slate-400" /> Net 2-Year Total Cost
                                    </td>
                                    <td className="p-4 sm:p-5 text-red-400 font-mono font-bold">$2,339 (Cleaning + HECO power)</td>
                                    <td className="p-4 sm:p-5 text-emerald-400 font-mono font-bold bg-emerald-500/5 border-l border-r border-emerald-500/20">
                                        $1,467 (Unit cost + HECO power - Rebate)
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </section>

                {/* Hawaii Energy Rebate Callout */}
                <section className="bg-gradient-to-r from-emerald-950/40 via-slate-900 to-slate-900 border border-emerald-500/30 rounded-3xl p-6 sm:p-8 mb-20 relative overflow-hidden">
                    <div className="flex flex-col md:flex-row items-center justify-between gap-6 relative z-10">
                        <div className="space-y-2 text-center md:text-left">
                            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-mono uppercase">
                                Hawaii Energy Trade Ally Partner
                            </div>
                            <h3 className="text-2xl sm:text-3xl font-header font-black uppercase text-white">
                                Claim Your $45 Hawaii Energy Rebate
                            </h3>
                            <p className="text-slate-400 text-xs sm:text-sm max-w-2xl leading-relaxed">
                                Every qualifying Energy Star LG Dual Inverter window unit comes with our pre-approved official Hawaii Energy application form. Simply fill out your name and HECO account number—we handle the rest.
                            </p>
                        </div>
                        <div className="flex flex-col sm:flex-row gap-3 shrink-0">
                            <a
                                href="#in-stock-waipahu-models"
                                className="px-6 py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-header font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(16,185,129,0.3)] transition-all"
                            >
                                <Warehouse className="size-4" />
                                <span>Order Eligible Units &uarr;</span>
                            </a>
                            <Link
                                href="/hawaii-energy-rebate"
                                className="px-6 py-3.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-white border border-white/10 font-header font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all"
                            >
                                <span>$45 Rebate Guide</span>
                                <ArrowRight className="size-4" />
                            </Link>
                        </div>
                    </div>
                </section>

                {/* Interactive 2-Step Symptom & Clean-vs-Replace Diagnostic Wizard */}
                <section className="max-w-4xl mx-auto mb-16">
                    <ACRepairFunnel />
                </section>

                {/* FAQ Accordion Section */}
                <section className="max-w-4xl mx-auto mb-16">
                    <div className="text-center mb-8">
                        <h2 className="text-2xl sm:text-3xl font-header font-black uppercase text-white">
                            Frequently Asked Questions
                        </h2>
                        <p className="text-slate-400 text-xs sm:text-sm mt-1">
                            Everything Oahu homeowners need to know before choosing between maintenance or replacement.
                        </p>
                    </div>

                    <div className="space-y-3">
                        {faqItems.map((item, idx) => (
                            <div
                                key={idx}
                                className="border border-white/10 rounded-2xl bg-slate-900/40 overflow-hidden transition-all"
                            >
                                <button
                                    onClick={() => setActiveFaq(activeFaq === idx ? null : idx)}
                                    className="w-full p-5 text-left flex items-center justify-between gap-4 font-header font-bold text-sm sm:text-base text-white hover:text-primary transition-colors"
                                >
                                    <span>{item.q}</span>
                                    <ChevronDown className={`size-4 shrink-0 transition-transform ${activeFaq === idx ? 'rotate-180 text-primary' : 'text-slate-500'}`} />
                                </button>
                                <div className={`px-5 pb-5 text-slate-300 text-xs sm:text-sm leading-relaxed border-t border-white/5 pt-4 ${activeFaq === idx ? 'block' : 'hidden'}`}>
                                        {item.a}
                                    </div>
                            </div>
                        ))}
                    </div>
                </section>

                {/* Final Dual CTA Section */}
                <section className="text-center bg-gradient-to-b from-slate-900/60 to-black border border-white/10 rounded-3xl p-8 sm:p-12 relative overflow-hidden">
                    <div className="max-w-2xl mx-auto space-y-4">
                        <h2 className="text-3xl sm:text-4xl font-header font-black uppercase text-white">
                            Ready to Resolve Your Window AC?
                        </h2>
                        <p className="text-slate-400 text-xs sm:text-sm leading-relaxed">
                            Whether you want to learn how to maintain your current unit or upgrade to a brand new whisper-quiet LG Dual Inverter picked up today in Waipahu, Affordable Home AC has you covered.
                        </p>
                        <div className="flex flex-col sm:flex-row gap-3 justify-center pt-4">
                            <a
                                href="#quick-estimate"
                                className="px-8 py-4 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-header font-black text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_25px_rgba(6,182,212,0.3)] transition-all"
                            >
                                $0 Clean-vs-Replace Callback
                                <ArrowRight className="size-4" />
                            </a>
                            <Link
                                href="/shop"
                                className="px-8 py-4 rounded-xl bg-primary hover:bg-cyan-300 text-slate-950 font-header font-black text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_25px_rgba(0,174,239,0.3)] transition-all"
                            >
                                Shop In-Stock Dual Inverters
                                <ArrowRight className="size-4" />
                            </Link>
                        </div>
                    </div>
                </section>
<ReviewsPavilion variant="compact" />
                <OahuEEATAuthorityBar topicTitle="Oahu Clean vs. Replace Window AC Economic & HECO Savings Guide" />
            </main>

                <BackToTop />
        </div>
    );
}
