'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { 
    Zap, 
    Plug, 
    ShieldCheck, 
    ArrowRight, 
    Check, 
    AlertTriangle, 
    HelpCircle, 
    ChevronDown, 
    FileText, 
    ShoppingCart, 
    Eye, 
    Wind, 
    Info,
    Warehouse,
    Sparkles,
    Lock,
    Loader2,
    Calendar,
    Phone
} from 'lucide-react';
import { useCart } from '../../../context/CartContext';
import { BackToTop } from '@/components/BackToTop';
import { trackFunnelEvent } from '@/lib/tracking';
import { isCampaignActive } from '@/lib/utils';
import { Product } from '@/types/inventory';
import { resolveSellableStock, startExpressPickupCheckout } from '@/lib/express-pickup';
import { fetchLiveCatalogProducts } from '@/lib/use-live-inventory';

import { OahuEEATAuthorityBar } from '@/components/OahuEEATAuthorityBar';
import { QuickEstimateCapture } from '@/components/QuickEstimateCapture';
import { ReviewsPavilion } from '@/components/ReviewsPavilion';
import { WindowAcQuickShop } from '@/components/WindowAcQuickShop';

type PlugUnit = {
    id: number;
    name: string;
    price: number;
    promoPrice: number;
    stock: number;
    voltage: string;
    coverage: string;
    noise: string;
    dehumid: string;
    rebate: string;
    slug: string;
    plugType: string;
    subcategory?: Product['subcategory'];
};

const INITIAL_UNITS_230V: PlugUnit[] = [
    {
        id: 6,
        name: "LG Dual Inverter 18,000 BTU (LW1822IVSM)",
        price: 925,
        promoPrice: 0,
        stock: 7,
        voltage: "208/230V - 15A (NEMA 6-15P)",
        coverage: "Up to 1,000 sq. ft. AHAM (Up to 600 sq. ft. Oahu)",
        noise: "44 / 59 dB",
        dehumid: "4.2 Pts/Hr",
        rebate: "$45 Hawaii Energy Form Included",
        slug: "6-lg-dual-inverter-18-000-btu-lw1822ivsm",
        plugType: "NEMA 6-15P (208/230V 15A Tandem)"
    },
    {
        id: 7,
        name: "LG Dual Inverter 23,500 BTU (LW2422IVSM)",
        price: 1025,
        promoPrice: 0,
        stock: 13,
        voltage: "208/230V - 15A (NEMA 6-15P)",
        coverage: "Up to 1,440 sq. ft. AHAM (Up to 800 sq. ft. Oahu)",
        noise: "53 / 62 dB",
        dehumid: "5.6 Pts/Hr",
        rebate: "$45 Hawaii Energy Form Included",
        slug: "7-lg-dual-inverter-23-500-btu-lw2422ivsm",
        plugType: "NEMA 6-15P (208/230V 15A Tandem)"
    },
    {
        id: 9,
        name: "LG 18,000 BTU Cool + Heat (LW1823HRSM)",
        price: 925,
        promoPrice: 0,
        stock: 10,
        voltage: "208/230V - 20A (NEMA 6-20P)",
        coverage: "Up to 1,000 sq. ft. AHAM (Up to 600 sq. ft. Oahu)",
        noise: "54 / 60 dB",
        dehumid: "5.5 Pts/Hr",
        rebate: "Cool + Supplemental Heat",
        slug: "9-lg-18-000-btu-lw1823hrsm",
        plugType: "NEMA 6-20P (208/230V 20A Tandem)"
    }
];

const INITIAL_UNITS_115V: PlugUnit[] = [
    {
        id: 11,
        name: "LG 8,000 BTU Standard Cooling (LW8024RD)",
        price: 395,
        promoPrice: 0,
        stock: 32,
        voltage: "115V - 15A (Standard NEMA 5-15P)",
        coverage: "Up to 350 sq. ft. AHAM (Up to 280 sq. ft. Oahu)",
        noise: "52 / 58 dB",
        dehumid: "2.2 Pts/Hr",
        rebate: "Lowest Oahu Entry Price ($395)",
        slug: "11-lg-8-000-btu-lw8024rd",
        plugType: "Standard 3-Prong 115V Wall Plug",
        subcategory: "base_standard"
    },
    {
        id: 1,
        name: "LG Dual Inverter 6,000 BTU (LW6023IVSM)",
        price: 560,
        promoPrice: 0,
        stock: 15,
        voltage: "115V - 15A (Standard NEMA 5-15P)",
        coverage: "Up to 260 sq. ft. AHAM (Up to 220 sq. ft. Oahu)",
        noise: "44 / 54 dB",
        dehumid: "1.4 Pts/Hr",
        rebate: "$45 Hawaii Energy Form Included",
        slug: "1-lg-dual-inverter-6-000-btu-lw6023ivsm",
        plugType: "Standard 3-Prong 115V Wall Plug"
    },
    {
        id: 3,
        name: "LG Dual Inverter 10,000 BTU (LW1022IVSM)",
        price: 650,
        promoPrice: 0,
        stock: 14,
        voltage: "115V - 15A (Standard NEMA 5-15P)",
        coverage: "Up to 450 sq. ft. AHAM (Up to 330 sq. ft. Oahu)",
        noise: "44 / 58 dB",
        dehumid: "2.9 Pts/Hr",
        rebate: "$45 Hawaii Energy Form Included",
        slug: "3-lg-dual-inverter-10-000-btu-lw1022ivsm",
        plugType: "Standard 3-Prong 115V Wall Plug"
    },
    {
        id: 5,
        name: "LG Dual Inverter 14,000 BTU (LW1522FVSM)",
        price: 785,
        promoPrice: 0,
        stock: 41,
        voltage: "115V - 15A (Standard NEMA 5-15P)",
        coverage: "Up to 700 sq. ft. AHAM (Up to 450 sq. ft. Oahu)",
        noise: "44 / 58 dB",
        dehumid: "4.2 Pts/Hr",
        rebate: "$45 Hawaii Energy Form Included",
        slug: "5-lg-dual-inverter-14-000-btu-lw1522fvsm",
        plugType: "Standard 3-Prong 115V Wall Plug"
    },
    {
        id: 4,
        name: "LG Dual Inverter 12,000 BTU (LW1222IVSM)",
        price: 745,
        promoPrice: 0,
        stock: 15,
        voltage: "115V - 15A (Standard NEMA 5-15P)",
        coverage: "Up to 550 sq. ft. AHAM (Up to 380 sq. ft. Oahu)",
        noise: "44 / 58 dB",
        dehumid: "3.8 Pts/Hr",
        rebate: "$45 Hawaii Energy Form Included",
        slug: "4-lg-dual-inverter-12-000-btu-lw1222ivsm",
        plugType: "Standard 3-Prong 115V Wall Plug"
    },
    {
        id: 15,
        name: 'GE 12,000 BTU R-32 Inverter 26" Built-In (AJCQ12AXXWA)',
        price: 1200,
        promoPrice: 0,
        stock: 5,
        voltage: "115V - 15A (Standard NEMA 5-15P)",
        coverage: "Up to 550 sq. ft. AHAM (Up to 390 sq. ft. Oahu • 26\" Wall Sleeve)",
        noise: "48 / 56 dB",
        dehumid: "3.4 Pts/Hr",
        rebate: "$45 Hawaii Energy Form Included",
        slug: "15-ge-12-000-btu-ajcq12axxwa",
        plugType: "Standard 3-Prong 115V Wall Plug",
        subcategory: "ge"
    }
];

export default function WindowAcPlugGuidePage() {
    const { items: cartItems, addToCart, openCart, syncInventory } = useCart();
    const [selectedPlug, setSelectedPlug] = useState<'115v' | '230v'>('115v');
    const [activeFaq, setActiveFaq] = useState<number | null>(0);
    const [units230V, setUnits230V] = useState<PlugUnit[]>(INITIAL_UNITS_230V);
    const [units115V, setUnits115V] = useState<PlugUnit[]>(INITIAL_UNITS_115V);
    const [expressLoadingId, setExpressLoadingId] = useState<number | null>(null);
    const [expressError, setExpressError] = useState<{ id: number; message: string } | null>(null);
    const isPromo = isCampaignActive();

    useEffect(() => {
        const resetLoading = () => setExpressLoadingId(null);
        window.addEventListener('pageshow', resetLoading);
        return () => window.removeEventListener('pageshow', resetLoading);
    }, []);

    useEffect(() => {
        let isMounted = true;
        const syncPlugUnits = (force = false) => {
            fetchLiveCatalogProducts(force)
                .then((liveProducts) => {
                    if (!isMounted || !Array.isArray(liveProducts)) return;
                    const liveMap = new Map(liveProducts.map((p) => [p.id, p]));
                    setUnits230V(
                        INITIAL_UNITS_230V.map((u) => {
                            const live = liveMap.get(u.id);
                            return live
                                ? {
                                      ...u,
                                      price: live.price,
                                      promoPrice: live.promo_price ?? 0,
                                      stock: resolveSellableStock(live as any, u.stock),
                                  }
                                : u;
                        }).sort((a, b) => (b.stock > 0 ? 1 : 0) - (a.stock > 0 ? 1 : 0))
                    );
                    setUnits115V(
                        INITIAL_UNITS_115V.map((u) => {
                            const live = liveMap.get(u.id);
                            return live
                                ? {
                                      ...u,
                                      price: live.price,
                                      promoPrice: live.promo_price ?? 0,
                                      stock: resolveSellableStock(live as any, u.stock),
                                  }
                                : u;
                        }).sort((a, b) => (b.stock > 0 ? 1 : 0) - (a.stock > 0 ? 1 : 0))
                    );
                })
                .catch(() => {});
        };
        syncPlugUnits(false);
        const onRefresh = () => syncPlugUnits(true);
        window.addEventListener('ahac:inventory-refresh', onRefresh);
        return () => {
            isMounted = false;
            window.removeEventListener('ahac:inventory-refresh', onRefresh);
        };
    }, []);

    const handlePlugExpressPickup = async (unit: PlugUnit, activePrice: number) => {
        if (unit.stock <= 0 || expressLoadingId !== null) return;
        setExpressLoadingId(unit.id);
        setExpressError(null);
        try {
            const productPayload: Product = {
                id: unit.id,
                name: unit.name,
                price: activePrice,
                promo_price: isPromo && unit.promoPrice ? unit.promoPrice : undefined,
                stock: unit.stock,
                category: 'WINDOW_AC',
                subcategory: unit.subcategory || (unit.id === 9 ? 'universal_fit' : unit.id === 15 ? 'ge' : 'dual_inverter'),
            };
            await startExpressPickupCheckout({
                product: productPayload,
                activePrice,
                cartItems,
                addToCart,
                syncInventory,
            });
        } catch (err: any) {
            const msg = String(err?.message || '').toLowerCase();
            if (msg.includes('stock') || msg.includes('sold out')) {
                syncInventory();
            }
            setExpressError({
                id: unit.id,
                message: err?.message || 'Unable to start Express Pickup. Tap Cart / Delivery or call (808) 488-1111.',
            });
            setExpressLoadingId(null);
        }
    };

    const faqItems = [
        {
            q: "Can I plug an 18,000 or 23,500 BTU window AC into a regular 115V outlet?",
            a: "No. High-capacity 18,000 BTU (LW1822IVSM) and 23,500 BTU (LW2422IVSM) Dual Inverter window air conditioners require a dedicated 208V/230V 15-Amp circuit with a NEMA 6-15P plug (and Cool+Heat models LW1823HRSM / LW2423HRSM require a 208/230V 20-Amp NEMA 6-20P circuit). Attempting to use a plug adapter on a 115V outlet is unsafe and will damage the compressor."
        },
        {
            q: "Why are 18k and 23.5k units 230V instead of 115V?",
            a: "Physics and electrical efficiency! Running an 18,000 BTU compressor on 115V would require over 16 to 18 continuous Amps, which would overheat standard home wiring and trip 15A household breakers. Running at 230V cuts the electrical current (amperage) directly in half (drawing only 7–8 Amps maximum, and as little as 3.2 Amps once modulating). This prevents wire heat, saves electricity, and ensures ice-cold cooling across 1,000+ sq ft spaces."
        },
        {
            q: "What if my Oahu living room only has standard 115V outlets?",
            a: "You have two great options: 1) A licensed Oahu electrical subcontractor can convert a dedicated 15A or 20A breaker in your main panel into a 230V receptacle. 2) Or, you can choose our high-capacity 115V models—the LG Dual Inverter 12,000 BTU (LW1222IVSM, $745) or 14,000 BTU (LW1522FVSM, $785)—which plug directly into a standard 115V wall outlet and cool up to 550–700 sq. ft. AHAM (380–450 sq. ft. Oahu)."
        },
        {
            q: "Do the 18,000 and 23,500 BTU LG Dual Inverters qualify for Hawaii Energy rebates?",
            a: "Yes! Every Energy Star LG Dual Inverter purchased from our Waipahu warehouse qualifies for a $45 Hawaii Energy cash rebate. We include our pre-approved official application form PDF directly with your order."
        }
    ];

    const jsonLdData = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "HVACBusiness",
                "@id": "https://www.affordablehome-ac.com/shop/window-ac-plug-guide#localbusiness",
                "parentOrganization": {
                                "@id": "https://www.affordablehome-ac.com/#hvacbusiness"
                },
                "name": "Affordable Home A/C",
                "image": "https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp",
                "url": "https://www.affordablehome-ac.com",
                "telephone": "+1-808-488-1111",
                "priceRange": "$395 - $1,200",
                "slogan": "Waipahu Warehouse Direct • Insured Oahu Cooling Specialists • Est. 2005",
                "address": {
                                "@type": "PostalAddress",
                                "streetAddress": "94-150 Leoleo St. #203",
                                "addressLocality": "Waipahu",
                                "addressRegion": "HI",
                                "postalCode": "96797",
                                "addressCountry": "US"
                },
                "areaServed": "Oahu, Hawaii",
                "aggregateRating": {
                                "@type": "AggregateRating",
                                "ratingValue": "4.9",
                                "reviewCount": "142",
                                "bestRating": "5",
                                "worstRating": "1"
                }
},
            {
                "@type": "CollectionPage",
                "@id": "https://www.affordablehome-ac.com/shop/window-ac-plug-guide#collection",
                "url": "https://www.affordablehome-ac.com/shop/window-ac-plug-guide",
                "name": "115V vs 208/230V Window AC Plug & NEMA Receptacle Guide Oahu",
                "description": "Complete Oahu electrical plug guide mapping NEMA 5-15P (115V 15A), NEMA 6-15P (230V 15A), and NEMA 6-20P (230V 20A) receptacles to in-stock LG & GE Window ACs.",
                "mainEntity": {
                                "@type": "ItemList",
                                "name": "115V vs 208/230V Window AC Plug & NEMA Receptacle Guide Oahu — Canonical Models",
                                "numberOfItems": 8,
                                "itemListElement": [
                                                {
                                                                "@type": "ListItem",
                                                                "position": 1,
                                                                "name": "LG Dual Inverter 6,000 BTU (LW6023IVSM)",
                                                                "url": "https://www.affordablehome-ac.com/shop/1-lg-dual-inverter-6-000-btu-lw6023ivsm"
                                                },
                                                {
                                                                "@type": "ListItem",
                                                                "position": 2,
                                                                "name": "LG Dual Inverter 10,000 BTU (LW1022IVSM)",
                                                                "url": "https://www.affordablehome-ac.com/shop/3-lg-dual-inverter-10-000-btu-lw1022ivsm"
                                                },
                                                {
                                                                "@type": "ListItem",
                                                                "position": 3,
                                                                "name": "LG Dual Inverter 12,000 BTU (LW1222IVSM)",
                                                                "url": "https://www.affordablehome-ac.com/shop/4-lg-dual-inverter-12-000-btu-lw1222ivsm"
                                                },
                                                {
                                                                "@type": "ListItem",
                                                                "position": 4,
                                                                "name": "LG Dual Inverter 14,000 BTU (LW1522FVSM)",
                                                                "url": "https://www.affordablehome-ac.com/shop/5-lg-dual-inverter-14-000-btu-lw1522fvsm"
                                                },
                                                {
                                                                "@type": "ListItem",
                                                                "position": 5,
                                                                "name": "LG Dual Inverter 18,000 BTU (LW1822IVSM)",
                                                                "url": "https://www.affordablehome-ac.com/shop/6-lg-dual-inverter-18-000-btu-lw1822ivsm"
                                                },
                                                {
                                                                "@type": "ListItem",
                                                                "position": 6,
                                                                "name": "LG Dual Inverter 23,500 BTU (LW2422IVSM)",
                                                                "url": "https://www.affordablehome-ac.com/shop/7-lg-dual-inverter-23-500-btu-lw2422ivsm"
                                                },
                                                {
                                                                "@type": "ListItem",
                                                                "position": 7,
                                                                "name": "LG 18,000 BTU Cool + Heat (LW1823HRSM)",
                                                                "url": "https://www.affordablehome-ac.com/shop/9-lg-18-000-btu-lw1823hrsm"
                                                },
                                                {
                                                                "@type": "ListItem",
                                                                "position": 8,
                                                                "name": "GE 12,000 BTU R-32 Inverter 26\" Built-In (AJCQ12AXXWA)",
                                                                "url": "https://www.affordablehome-ac.com/shop/15-ge-12-000-btu-ajcq12axxwa"
                                                }
                                ]
                }
},
            {
                "@type": "BreadcrumbList",
                "itemListElement": [
                    { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://www.affordablehome-ac.com" },
                    { "@type": "ListItem", "position": 2, "name": "Shop", "item": "https://www.affordablehome-ac.com/shop" },
                    { "@type": "ListItem", "position": 3, "name": "Window AC Plug Guide", "item": "https://www.affordablehome-ac.com/shop/window-ac-plug-guide" }
                ]
            },
            {
                "@type": "HowTo",
                "name": "How to Identify 115V vs 230V Window AC Plug Types in Hawaii",
                "description": "Visual guide to identify NEMA 5-15P 115V plugs and NEMA 6-20P 230V outlets before purchasing 18,000 or 23,500 BTU LG Dual Inverter & GE Built-In window air conditioners.",
                "step": [
                    {
                        "@type": "HowToStep",
                        "name": "Look at the Wall Receptacle Blades",
                        "text": "Check your outlet. Two vertical slots indicate a standard 115V 15A outlet. One horizontal slot and one vertical or T-slot indicates a 230V 20A circuit."
                    },
                    {
                        "@type": "HowToStep",
                        "name": "Confirm Dedicated Circuit Breaker",
                        "text": "Check your main electrical panel. A single-pole 15A or 20A breaker powers 115V. A double-pole tandem breaker powering both bus bars indicates 230V."
                    },
                    {
                        "@type": "HowToStep",
                        "name": "Match with AC BTU Size",
                        "text": "Units from 6,000 to 14,000 BTU run on 115V. Heavy-duty 18,000 and 23,500 BTU units require 230V for safe, energy-efficient operation."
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
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdData).replace(/</g, '\\u003c') }}
            />

            <main className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 pt-[96px] md:pt-[180px] pb-24">
                
                {/* Hero Header */}
                <div className="text-center max-w-4xl mx-auto space-y-4 mb-12">
                    <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-mono uppercase tracking-widest">
                        <Plug className="size-3.5" />
                        Oahu Electrical Voltage & Sizing Guide
                    </div>
                    <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-header font-black tracking-tight uppercase leading-[0.95] text-white">
                        115V vs. 230V <span className="text-primary">Window AC Plug</span> Matcher
                    </h1>
                    <p className="text-slate-400 text-sm sm:text-base md:text-lg max-w-2xl mx-auto font-normal leading-relaxed">
                        Don&apos;t let outlet confusion hold you back from living room cooling. Identify your wall plug in 10 seconds and unlock high-power 18k and 23.5k Dual Inverters ready for Waipahu warehouse pickup (subject to scheduling &amp; availability by appointment) or $50 flat island delivery.
                    </p>
                    <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center gap-3 pt-2">
                        <a
                            href="#primary-guide-models"
                            className="w-full sm:w-auto px-7 py-3.5 rounded-xl bg-primary hover:bg-cyan-300 text-slate-950 font-header font-black text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-primary/20 transition-all"
                        >
                            <ShoppingCart className="size-4" />
                            <span>Shop Matched 115V &amp; 230V Units &darr;</span>
                        </a>
                        <a
                            href="#quick-estimate"
                            className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 font-header font-bold text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-all"
                        >
                            <Calendar className="size-4" />
                            <span>$0 Outlet &amp; Sizing Check &darr;</span>
                        </a>
                        <a
                            href="tel:8084881111"
                            className="w-full sm:w-auto px-5 py-3.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-mono text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all"
                        >
                            <Phone className="size-4 text-cyan-400" />
                            <span>(808) 488-1111</span>
                        </a>
                    </div>
                    <details className="mt-3 max-w-2xl mx-auto rounded-2xl bg-slate-900/85 border border-cyan-500/30 text-left overflow-hidden shadow-lg">
                        <summary className="cursor-pointer list-none px-4 py-2.5 flex items-center justify-between gap-2 text-xs font-header font-bold uppercase tracking-wider text-cyan-300 hover:text-white transition-colors">
                            <span>⚡ Unsure About Your 115V or 230V Outlet? Request $0 Check or Hold</span>
                            <span className="font-mono text-[11px] text-emerald-400 shrink-0">Open &darr;</span>
                        </summary>
                        <div className="px-3 pb-3 pt-1 border-t border-white/10">
                            <QuickEstimateCapture
                                id="plug-guide-hero-callback"
                                compact
                                defaultService="Window AC Installation"
                                heading="Request $0 115V / 230V Outlet & Unit Match Callback"
                                subheading="By Appointment First • Leave your name & phone—our Waipahu team will verify your NEMA 5-15P or 6-15P/6-20P outlet."
                                contextLabel="Plug Guide Hero Callback"
                            />
                        </div>
                    </details>
                </div>

                {/* Visual Plug Comparison Grid */}
                <section className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-12">
                    
                    {/* 115V Card */}
                    <div 
                        onClick={() => setSelectedPlug('115v')}
                        className={`p-6 sm:p-8 rounded-3xl border transition-all cursor-pointer relative overflow-hidden ${
                            selectedPlug === '115v'
                                ? 'bg-slate-900/80 border-primary shadow-[0_0_35px_rgba(0,174,239,0.25)]'
                                : 'bg-slate-900/40 border-white/10 hover:border-white/20'
                        }`}
                    >
                        <div className="flex items-center justify-between mb-4">
                            <span className="px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 font-mono text-xs uppercase font-bold">
                                Standard Residential (115V)
                            </span>
                            <span className="text-xs font-mono text-slate-500">NEMA 5-15P</span>
                        </div>

                        <h3 className="text-2xl font-header font-black uppercase text-white mb-2">
                            Standard 3-Prong 115V Plug
                        </h3>
                        <p className="text-slate-400 text-xs leading-relaxed mb-6">
                            The standard wall outlet found in 99% of bedrooms and apartments across Oahu. Features two parallel vertical slots plus a round ground pin.
                        </p>

                        {/* Visual SVG Diagram */}
                        <div className="bg-black/50 border border-white/10 rounded-2xl p-4 flex flex-col items-center justify-center mb-4">
                            <div className="size-16 rounded-full border-2 border-slate-600 bg-slate-950 flex flex-col items-center justify-center relative shadow-inner">
                                <div className="flex gap-3 mb-1.5">
                                    <div className="w-1.5 h-4 bg-slate-400 rounded-sm"></div>
                                    <div className="w-1.5 h-4 bg-slate-400 rounded-sm"></div>
                                </div>
                                <div className="size-2.5 rounded-full bg-slate-400"></div>
                            </div>
                            <span className="text-[11px] font-mono uppercase text-slate-400 mt-2">2 Vertical Slots + Round Ground</span>
                        </div>

                        <div className="space-y-2 text-xs">
                            <div className="flex justify-between py-1.5 border-b border-white/5">
                                <span className="text-slate-400">Supported BTU Ratings:</span>
                                <span className="text-white font-mono font-bold">6,000 / 8,000 / 10,000 / 12,000 / 14,000 BTU</span>
                            </div>
                            <div className="flex justify-between py-1.5 border-b border-white/5">
                                <span className="text-slate-400">Typical Coverage:</span>
                                <span className="text-white font-mono font-bold">100 to 700 sq. ft. AHAM (up to 450 sq. ft. Oahu)</span>
                            </div>
                            <div className="flex justify-between py-1.5">
                                <span className="text-slate-400">Typical Rooms:</span>
                                <span className="text-cyan-400 font-bold">Bedrooms, Offices, Studios, Living Areas</span>
                            </div>
                        </div>
                    </div>

                    {/* 230V Card */}
                    <div 
                        onClick={() => setSelectedPlug('230v')}
                        className={`p-6 sm:p-8 rounded-3xl border transition-all cursor-pointer relative overflow-hidden ${
                            selectedPlug === '230v'
                                ? 'bg-slate-900/80 border-primary shadow-[0_0_35px_rgba(0,174,239,0.25)]'
                                : 'bg-slate-900/40 border-white/10 hover:border-white/20'
                        }`}
                    >
                        <div className="flex items-center justify-between mb-4">
                            <span className="px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-mono text-xs uppercase font-bold">
                                High Power Titan (208/230V)
                            </span>
                            <span className="text-xs font-mono text-slate-500">NEMA 6-15P / 6-20P</span>
                        </div>

                        <h3 className="text-2xl font-header font-black uppercase text-white mb-2">
                            Tandem Horizontal 230V Plug
                        </h3>
                        <p className="text-slate-400 text-xs leading-relaxed mb-6">
                            Dedicated heavy-duty outlet with horizontal or T-shaped blade slots. Engineered for maximum airflow in large living rooms and open-concept homes.
                        </p>

                        {/* Visual SVG Diagram */}
                        <div className="bg-black/50 border border-white/10 rounded-2xl p-4 flex flex-col items-center justify-center mb-4">
                            <div className="size-16 rounded-full border-2 border-emerald-500/50 bg-slate-950 flex flex-col items-center justify-center relative shadow-inner">
                                <div className="flex gap-3 items-center mb-1.5">
                                    <div className="w-4 h-1.5 bg-emerald-400 rounded-sm"></div>
                                    <div className="w-4 h-1.5 bg-emerald-400 rounded-sm"></div>
                                </div>
                                <div className="size-2.5 rounded-full bg-emerald-400"></div>
                            </div>
                            <span className="text-[11px] font-mono uppercase text-emerald-400 mt-2 font-bold">Horizontal Blades + Round Ground</span>
                        </div>

                        <div className="space-y-2 text-xs">
                            <div className="flex justify-between py-1.5 border-b border-white/5">
                                <span className="text-slate-400">Supported BTU Ratings:</span>
                                <span className="text-emerald-400 font-mono font-bold">18,000 BTU / 23,500 BTU</span>
                            </div>
                            <div className="flex justify-between py-1.5 border-b border-white/5">
                                <span className="text-slate-400">Typical Coverage:</span>
                                <span className="text-emerald-400 font-mono font-bold">600 to 1,440 sq. ft. AHAM</span>
                            </div>
                            <div className="flex justify-between py-1.5">
                                <span className="text-slate-400">Typical Rooms:</span>
                                <span className="text-emerald-400 font-bold">Open Living Rooms, Great Rooms, High Ceilings</span>
                            </div>
                        </div>
                    </div>

                </section>

                {/* Featured In-Stock Units for Selected Plug */}
                <section id="primary-guide-models" className="scroll-mt-28 md:scroll-mt-48 mb-20">
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-8">
                        <div>
                            <h2 className="text-2xl sm:text-3xl font-header font-black uppercase text-white">
                                {selectedPlug === '230v' ? 'In-Stock 230V High-Capacity Units' : 'In-Stock 115V Standard Plug Units'}
                            </h2>
                            <p className="text-slate-400 text-xs sm:text-sm mt-1">
                                Available for Waipahu warehouse pickup (subject to scheduling &amp; inventory availability by appointment) or $50 flat Oahu delivery.
                            </p>
                        </div>
                        <div className="flex gap-2">
                            <button
                                onClick={() => setSelectedPlug('230v')}
                                className={`px-4 py-2 rounded-xl text-xs font-mono uppercase font-bold transition-all ${
                                    selectedPlug === '230v'
                                        ? 'bg-emerald-500 text-slate-950 shadow-[0_0_15px_rgba(16,185,129,0.3)]'
                                        : 'bg-white/[0.05] text-slate-400 hover:text-white'
                                }`}
                            >
                                View 230V Units ({units230V.length})
                            </button>
                            <button
                                onClick={() => setSelectedPlug('115v')}
                                className={`px-4 py-2 rounded-xl text-xs font-mono uppercase font-bold transition-all ${
                                    selectedPlug === '115v'
                                        ? 'bg-primary text-slate-950 shadow-[0_0_15px_rgba(0,174,239,0.3)]'
                                        : 'bg-white/[0.05] text-slate-400 hover:text-white'
                                }`}
                            >
                                View 115V Units ({units115V.length})
                            </button>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {(selectedPlug === '230v' ? units230V : units115V).map((unit) => {
                            const activePrice = (isPromo && unit.promoPrice) ? unit.promoPrice : unit.price;
                            const isOutOfStock = unit.stock <= 0;
                            return (
                                <div 
                                    key={unit.id}
                                    className="bg-slate-900/60 border border-white/10 rounded-2xl p-6 flex flex-col justify-between hover:border-primary/50 transition-all duration-300 relative group"
                                >
                                    <div className="space-y-4">
                                        <div className="flex justify-between items-center text-xs">
                                            {isOutOfStock ? (
                                                <span className="px-2.5 py-1 rounded-full bg-rose-500/10 border border-rose-500/30 text-rose-400 font-mono text-[10px] font-bold">
                                                    Sold Out
                                                </span>
                                            ) : (
                                                <span className="px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-mono text-[10px] font-bold">
                                                    {unit.stock} In Stock Waipahu
                                                </span>
                                            )}
                                            <span className="text-slate-400 font-mono text-[11px]">{unit.voltage}</span>
                                        </div>

                                        <div>
                                            <Link href={`/shop/${unit.slug}`}>
                                                <h3 className="text-lg font-header font-black uppercase text-white group-hover:text-primary transition-colors">
                                                    {unit.name}
                                                </h3>
                                            </Link>
                                            <p className="text-xs text-slate-400 mt-1">{unit.coverage}</p>
                                        </div>

                                        <div className="bg-white/[0.02] border border-white/5 rounded-xl p-3.5 space-y-2 text-xs">
                                            <div className="flex justify-between">
                                                <span className="text-slate-500">Sound Mode:</span>
                                                <span className="text-white font-mono">{unit.noise}{unit.noise.includes('44') ? ' (Ultra-Quiet)' : ''}</span>
                                            </div>
                                            <div className="flex justify-between">
                                                <span className="text-slate-500">Dehumidification:</span>
                                                <span className="text-white font-mono">{unit.dehumid}</span>
                                            </div>
                                            <div className="flex justify-between">
                                                <span className="text-slate-500">Plug Configuration:</span>
                                                <span className="text-primary font-mono text-[11px] font-bold">{unit.plugType}</span>
                                            </div>
                                        </div>

                                        <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[11px] flex items-center gap-2">
                                            <FileText className="size-3.5 shrink-0" />
                                            <span>{unit.rebate}</span>
                                        </div>
                                    </div>

                                    <div className="mt-6 pt-4 border-t border-white/10 space-y-2.5">
                                        <div className="flex items-baseline justify-between gap-3">
                                            <div>
                                                {isPromo && unit.promoPrice && unit.price > unit.promoPrice && (
                                                    <span className="text-xs text-slate-500 line-through mr-2">${unit.price}</span>
                                                )}
                                                <span className="text-2xl font-header font-black text-cyan-400">${activePrice}</span>
                                            </div>
                                            <Link
                                                href={`/shop/${unit.slug}`}
                                                className="px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-slate-200 border border-white/10 text-[11px] font-mono font-bold flex items-center gap-1.5 transition-all"
                                            >
                                                <Eye className="size-3.5" />
                                                <span>3D Fit &amp; Specs</span>
                                            </Link>
                                        </div>
                                        {expressError?.id === unit.id && (
                                            <div role="alert" className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/30 text-[10px] text-rose-300 text-center">
                                                {expressError.message}
                                            </div>
                                        )}
                                        {isOutOfStock ? (
                                            <Link
                                                href={`/shop/${unit.slug}`}
                                                className="w-full py-2.5 px-4 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-300 font-header font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all"
                                            >
                                                <span>View In-Stock Alternatives</span>
                                                <ArrowRight className="size-3.5" />
                                            </Link>
                                        ) : (
                                            <div className="space-y-2">
                                                <button
                                                    type="button"
                                                    onClick={() => handlePlugExpressPickup(unit, activePrice)}
                                                    disabled={expressLoadingId !== null}
                                                    className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-slate-950 font-header font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-md shadow-emerald-500/20 active:scale-[0.98] transition-all disabled:opacity-60"
                                                >
                                                    {expressLoadingId === unit.id ? (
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
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        addToCart(
                                                            {
                                                                id: unit.id,
                                                                name: unit.name,
                                                                price: activePrice,
                                                                promo_price: isPromo && unit.promoPrice ? unit.promoPrice : undefined,
                                                                stock: unit.stock,
                                                                category: 'WINDOW_AC',
                                                                subcategory: unit.subcategory || (unit.id === 9 ? 'universal_fit' : unit.id === 15 ? 'ge' : 'dual_inverter'),
                                                            },
                                                            { fulfillmentMode: 'delivery' }
                                                        );
                                                        trackFunnelEvent('plug_guide_add_to_cart', { unit_id: unit.id, name: unit.name, voltage: unit.voltage });
                                                        openCart();
                                                    }}
                                                    className="w-full py-2 px-3 rounded-xl bg-primary/15 hover:bg-primary/25 border border-primary/40 text-cyan-200 font-header font-bold text-[11px] uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all"
                                                >
                                                    <ShoppingCart className="size-3.5" />
                                                    <span>Cart / $50 Oahu Delivery</span>
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </section>

                {/* What if you don't have 230V? Solution Banner */}
                <section className="bg-gradient-to-r from-blue-950/40 via-slate-900 to-slate-900 border border-blue-500/30 rounded-3xl p-6 sm:p-8 mb-20">
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-center">
                        <div className="lg:col-span-2 space-y-2">
                            <span className="px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-xs font-mono uppercase font-bold">
                                Have a Big Living Room but No 230V Outlet?
                            </span>
                            <h3 className="text-2xl sm:text-3xl font-header font-black uppercase text-white">
                                Two Island Workarounds That Work Perfectly
                            </h3>
                            <p className="text-slate-400 text-xs sm:text-sm leading-relaxed">
                                <strong>Option 1: Quick Breaker Conversion.</strong> A licensed Oahu electrical subcontractor can convert a dedicated 15A/20A breaker to 230V.<br />
                                <strong>Option 2: High-Power 115V LG Dual Inverter (12k / 14k BTU).</strong> Our 12,000 BTU ($745) and 14,000 BTU ($785) Dual Inverters plug into any standard 115V wall outlet and cool up to 550–700 sq. ft. AHAM (380–450 sq. ft. Oahu)!
                            </p>
                        </div>
                        <div className="flex flex-col gap-3">
                            <Link
                                href="/shop/5-lg-dual-inverter-14-000-btu-lw1522fvsm"
                                className="px-6 py-3.5 rounded-xl bg-primary hover:bg-cyan-300 text-slate-950 font-header font-black text-xs uppercase tracking-wider text-center transition-all"
                            >
                                View 14,000 BTU 115V Champion ($785)
                            </Link>
                            <a
                                href="tel:808-488-1111"
                                className="px-6 py-3.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-white border border-white/10 font-header font-bold text-xs uppercase tracking-wider text-center transition-all"
                            >
                                Consult an AC Specialist
                            </a>
                        </div>
                    </div>
                </section>

                {/* FAQ Accordion */}
                <section className="max-w-4xl mx-auto mb-16">
                    <div className="text-center mb-8">
                        <h2 className="text-2xl sm:text-3xl font-header font-black uppercase text-white">
                            Voltage & Plug FAQs
                        </h2>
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
                <WindowAcQuickShop
                    sectionId="related-waipahu-models"
                    modelIds={[11, 1, 5, 6]}
                    estimateHref="#quick-estimate"
                    title="In-Stock Waipahu LG & GE Window Air Conditioners ($395–$1,200)"
                    subheading="Ready for Free Waipahu Warehouse Pickup by appointment or $50 flat-rate Oahu delivery with $45 Hawaii Energy Rebate."
                />

                <ReviewsPavilion variant="compact" />
                <QuickEstimateCapture
                    compact
                    defaultService='Window AC Installation'
                    heading='Unsure If Your Outlet Is 115V (5-15P) or 230V (6-15/6-20)? $0 Check'
                    contextLabel='Buyer Guide: Window AC Plug & Voltage Guide'
                />

                <OahuEEATAuthorityBar topicTitle="Oahu 115V vs 208/230V Window AC Electrical Outlet & NEMA Plug Guide" />
            </main>

                <BackToTop />
        </div>
    );
}
