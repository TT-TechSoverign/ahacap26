'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { 
    Sparkles, 
    Zap, 
    Shield, 
    Check, 
    ArrowRight, 
    ShoppingCart, 
    FileText, 
    Warehouse, 
    Truck, 
    Wrench, 
    ChevronDown, 
    VolumeX, 
    Wifi, 
    DollarSign,
    CheckCircle2,
    Clock,
    Phone,
    Filter,
    Layers,
    Info,
    Lock,
    Loader2,
    Calendar
} from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { Product } from '@/types/inventory';
import { resolveSellableStock, startExpressPickupCheckout } from '@/lib/express-pickup';
import { fetchLiveCatalogProducts } from '@/lib/use-live-inventory';
import { focusTopmostLeadCaptureForm } from '@/lib/lead-scroll';
import { BackToTop } from '@/components/BackToTop';
import { trackFunnelEvent } from '@/lib/tracking';
import { isCampaignActive, generateProductSlug } from '@/lib/utils';
import { trackAbCtaClick, useAbVariant } from '@/lib/ab-testing';

import { OahuEEATAuthorityBar } from '@/components/OahuEEATAuthorityBar';
import { QuickEstimateCapture } from '@/components/QuickEstimateCapture';
import { ReviewsPavilion } from '@/components/ReviewsPavilion';
import { WindowAcQuickShop } from '@/components/WindowAcQuickShop';

type GuideModel = Product & { idealRoom: string; plugType: string; hecoMonthly: string; specialBadge?: string };

const INITIAL_GUIDE_MODELS: GuideModel[] = [
    {
        id: 1,
        name: "LG Dual Inverter 6,000 BTU (LW6023IVSM)",
        price: 560,
        promo_price: null,
        stock: 13,
        category: "WINDOW_AC",
        subcategory: "dual_inverter",
        btu: 6000,
        voltage: "115V / 15 Amp",
        coverage: "Up to 260 sq. ft. (AHAM) • Up to 220 sq. ft. (Oahu)",
        noise_level: "44 / 54 dB",
        dehumidification: "1.4 Pts/Hr",
        idealRoom: "Small Bedroom / Home Office",
        plugType: "Standard 115V (NEMA 5-15P)",
        hecoMonthly: "~$32 / mo",
        image_url: "/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp",
        specialBadge: "15.5 CEER • 44dB Quiet"
    },
    {
        id: 2,
        name: "LG Dual Inverter 8,000 BTU (LW8022IVSM)",
        price: 595,
        promo_price: null,
        stock: 0,
        category: "WINDOW_AC",
        subcategory: "dual_inverter",
        btu: 8000,
        voltage: "115V / 15 Amp",
        coverage: "Up to 350 sq. ft. (AHAM) • Up to 280 sq. ft. (Oahu)",
        noise_level: "44 / 54 dB",
        dehumidification: "2.5 Pts/Hr",
        idealRoom: "Master Bedroom / Nursery",
        plugType: "Standard 115V (NEMA 5-15P)",
        hecoMonthly: "~$38 / mo",
        image_url: "/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp",
        specialBadge: "★ #1 Oahu Bedroom Seller"
    },
    {
        id: 3,
        name: "LG Dual Inverter 10,000 BTU (LW1022IVSM)",
        price: 650,
        promo_price: null,
        stock: 11,
        category: "WINDOW_AC",
        subcategory: "dual_inverter",
        btu: 10000,
        voltage: "115V / 15 Amp",
        coverage: "Up to 450 sq. ft. (AHAM) • Up to 330 sq. ft. (Oahu)",
        noise_level: "44 / 58 dB",
        dehumidification: "2.9 Pts/Hr",
        idealRoom: "Large Master Suite / Studio",
        plugType: "Standard 115V (NEMA 5-15P)",
        hecoMonthly: "~$44 / mo",
        image_url: "/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp",
        specialBadge: "ENERGY STAR® Certified • 115V"
    },
    {
        id: 4,
        name: "LG Dual Inverter 12,000 BTU (LW1222IVSM)",
        price: 745,
        promo_price: null,
        stock: 19,
        category: "WINDOW_AC",
        subcategory: "dual_inverter",
        btu: 12000,
        voltage: "115V / 15 Amp",
        coverage: "Up to 550 sq. ft. (AHAM) • Up to 380 sq. ft. (Oahu)",
        noise_level: "44 / 58 dB",
        dehumidification: "3.8 Pts/Hr",
        idealRoom: "Studio / Open Living Area",
        plugType: "Standard 115V (NEMA 5-15P)",
        hecoMonthly: "~$48 / mo",
        image_url: "/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp",
        specialBadge: "Gold Fin™ Salt Protection"
    },
    {
        id: 5,
        name: "LG Dual Inverter 14,000 BTU (LW1522FVSM)",
        price: 785,
        promo_price: null,
        stock: 40,
        category: "WINDOW_AC",
        subcategory: "dual_inverter",
        btu: 14000,
        voltage: "115V / 15 Amp",
        coverage: "Up to 700 sq. ft. (AHAM) • Up to 450 sq. ft. (Oahu)",
        noise_level: "44 / 58 dB",
        dehumidification: "4.2 Pts/Hr",
        idealRoom: "Living Area / Dining Room",
        plugType: "Standard 115V (NEMA 5-15P)",
        hecoMonthly: "~$58 / mo",
        image_url: "/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp",
        specialBadge: "Maximum 115V Cooling"
    },
    {
        id: 6,
        name: "LG Dual Inverter 18,000 BTU (LW1822IVSM)",
        price: 925,
        promo_price: null,
        stock: 6,
        category: "WINDOW_AC",
        subcategory: "dual_inverter",
        btu: 18000,
        voltage: "208/230V / 15 Amp",
        coverage: "Up to 1,000 sq. ft. (AHAM) • Up to 600 sq. ft. (Oahu)",
        noise_level: "44 / 59 dB",
        dehumidification: "4.2 Pts/Hr",
        idealRoom: "Open Concept / Vaulted Ceilings",
        plugType: "208/230V 15A (NEMA 6-15P)",
        hecoMonthly: "~$68 / mo",
        image_url: "/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp",
        specialBadge: "500 CFM High-Velocity Throw"
    },
    {
        id: 7,
        name: "LG Dual Inverter 23,500 BTU (LW2422IVSM)",
        price: 1025,
        promo_price: null,
        stock: 11,
        category: "WINDOW_AC",
        subcategory: "dual_inverter",
        btu: 23500,
        voltage: "208/230V / 15 Amp",
        coverage: "Up to 1,440 sq. ft. (AHAM) • Up to 800 sq. ft. (Oahu)",
        noise_level: "53 / 62 dB",
        dehumidification: "5.6 Pts/Hr",
        idealRoom: "Whole-Home Open Layout",
        plugType: "208/230V 15A (NEMA 6-15P)",
        hecoMonthly: "~$82 / mo",
        image_url: "/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp",
        specialBadge: "Flagship 23,500 BTU Cooling"
    }
];

export default function LgDualInverterGuidePage() {
    const { items: cartItems, addToCart, openCart, syncInventory } = useCart();
    const [activeFaq, setActiveFaq] = useState<number | null>(0);
    const [selectedFilter, setSelectedFilter] = useState<'all' | '115v' | '230v' | 'bedroom' | 'living'>('all');
    const [allModels, setAllModels] = useState<GuideModel[]>(INITIAL_GUIDE_MODELS);
    const [guideFulfillment, setGuideFulfillment] = useState<'pickup' | 'delivery'>('pickup');
    const [expressLoadingId, setExpressLoadingId] = useState<number | null>(null);
    const [expressError, setExpressError] = useState<{ id: number; message: string } | null>(null);
    const cardAbVariant = useAbVariant('exp_card_express_cta');
    const fulfillAbVariant = useAbVariant('exp_quickshop_fulfillment');
    const isPromo = isCampaignActive();
    const resolveGuideActivePrice = (p: Product) =>
        isPromo && p.promo_price && p.promo_price > 0 && p.promo_price < p.price ? p.promo_price : p.price;

    useEffect(() => {
        const resetLoading = () => setExpressLoadingId(null);
        window.addEventListener('pageshow', resetLoading);
        return () => window.removeEventListener('pageshow', resetLoading);
    }, []);

    useEffect(() => {
        let isMounted = true;
        const syncLiveModels = (force = false) => {
            fetchLiveCatalogProducts(force)
                .then((liveProducts) => {
                    if (!isMounted || !Array.isArray(liveProducts)) return;
                    const liveMap = new Map(liveProducts.map((p) => [p.id, p]));
                    setAllModels(
                        INITIAL_GUIDE_MODELS.map((m) => {
                            const live = liveMap.get(m.id);
                            if (!live) return m;
                            return {
                                ...m,
                                price: live.price,
                                promo_price: live.promo_price ?? null,
                                stock: resolveSellableStock(live as any, m.stock),
                                coverage: live.coverage || m.coverage,
                                noise_level: live.noise_level || m.noise_level,
                                dehumidification: live.dehumidification || m.dehumidification,
                            };
                        })
                    );
                })
                .catch(() => {});
        };
        syncLiveModels(false);
        const onRefresh = () => syncLiveModels(true);
        window.addEventListener('ahac:inventory-refresh', onRefresh);
        return () => {
            isMounted = false;
            window.removeEventListener('ahac:inventory-refresh', onRefresh);
        };
    }, []);

    const [sortMode, setSortMode] = useState<'popular' | 'btu'>('popular');
    const POPULAR_DUAL_INV_RANK: Record<number, number> = {
        5: 1, // 14,000 BTU Max 115V ($785, #1 Living Room Seller)
        3: 2, // 10,000 BTU 115V ($650, Master Bedroom Best Seller)
        1: 3, // 6,000 BTU 115V ($560, Quietest Bedroom)
        4: 4, // 12,000 BTU 115V ($745)
        6: 5, // 18,000 BTU 230V ($925)
        7: 6, // 23,500 BTU 230V ($1,025)
        2: 7, // 8,000 BTU 115V ($595)
    };

    const filteredModels = allModels
        .filter(m => {
            if (selectedFilter === '115v') return m.voltage?.includes('115V');
            if (selectedFilter === '230v') return m.voltage?.includes('230V');
            if (selectedFilter === 'bedroom') return (m.btu || 0) <= 10000;
            if (selectedFilter === 'living') return (m.btu || 0) >= 12000;
            return true;
        })
        .sort((a, b) => {
            const aInStock = a.stock > 0 ? 1 : 0;
            const bInStock = b.stock > 0 ? 1 : 0;
            if (aInStock !== bInStock) return bInStock - aInStock;
            if (sortMode === 'popular') {
                return (POPULAR_DUAL_INV_RANK[a.id] ?? 99) - (POPULAR_DUAL_INV_RANK[b.id] ?? 99);
            }
            return (a.btu || 0) - (b.btu || 0);
        });

    const handleBuy = (product: Product) => {
        if (product.stock <= 0) return;
        const activePrice = resolveGuideActivePrice(product);
        trackFunnelEvent('add_to_cart_guide', {
            product_id: product.id,
            product_name: product.name,
            price: activePrice,
            btu: product.btu,
            fulfillment: guideFulfillment,
        });
        addToCart(
            {
                ...product,
                price: activePrice,
            },
            { fulfillmentMode: guideFulfillment }
        );
        openCart();
    };

    const faqItems = [
        {
            q: "How does LG Dual Inverter technology cut HECO electricity bills by 40%?",
            a: "Standard window ACs run single-speed rotary compressors that constantly turn on at 100% capacity and abruptly shut off. This causes massive power spikes and temperature swings. LG's Dual Inverter compressor uses twin rotaries that continuously vary speed to maintain exact room temperature, consuming up to 40% less electricity."
        },
        {
            q: "Which LG Dual Inverter model can plug into a standard household wall outlet?",
            a: "The 6,000 BTU, 8,000 BTU, 10,000 BTU, 12,000 BTU, and 14,000 BTU models all operate on standard 115-Volt / 15-Amp circuits (NEMA 5-15P plug). Only the 18,000 BTU and 23,500 BTU Dual Inverter models require a dedicated 208/230V 15-Amp circuit (NEMA 6-15P plug)."
        },
        {
            q: "Can Affordable Home AC install these units in Oahu jalousie windows?",
            a: "Yes! Our specialist technicians perform custom jalousie louver retrofits across all 22 Oahu municipalities. We safely remove only the necessary glass louvers, precision-fit custom clear acrylic baffles, and anchor exterior cantilever brackets so your window structure is securely preserved."
        },
        {
            q: "How do I claim the $45 Hawaii Energy cash rebate?",
            a: "All ENERGY STAR® certified models in this guide qualify for the $45 cash rebate. Affordable Home AC provides you with our official pre-approved rebate application form PDF with your purchase."
        },
        {
            q: "Where is your warehouse located for local pickup?",
            a: "Our central warehouse is located at 94-150 Leoleo St. #203 in Waipahu. Warehouse pickup is free and available by appointment (subject to scheduling & inventory availability). We also offer $50 Flat Oahu Delivery directly to your doorstep."
        }
    ];

    const jsonLdData = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "HVACBusiness",
                "@id": "https://www.affordablehome-ac.com/shop/lg-dual-inverter-guide#localbusiness",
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
                "@id": "https://www.affordablehome-ac.com/shop/lg-dual-inverter-guide#collection",
                "url": "https://www.affordablehome-ac.com/shop/lg-dual-inverter-guide",
                "name": "Complete Oahu LG Dual Inverter Window AC Sizing & Buyer Guide (6,000–23,500 BTU)",
                "description": "Compare all 7 factory-sealed LG Dual Inverter Window Air Conditioners ($560–$1,025) warehoused locally in Waipahu, Oahu with $45 Hawaii Energy rebates.",
                "mainEntity": {
                                "@type": "ItemList",
                                "name": "Complete Oahu LG Dual Inverter Window AC Sizing & Buyer Guide (6,000–23,500 BTU) — Canonical Models",
                                "numberOfItems": 7,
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
                                                                "name": "LG Dual Inverter 8,000 BTU (LW8022IVSM)",
                                                                "url": "https://www.affordablehome-ac.com/shop/2-lg-dual-inverter-8-000-btu-lw8022ivsm"
                                                },
                                                {
                                                                "@type": "ListItem",
                                                                "position": 3,
                                                                "name": "LG Dual Inverter 10,000 BTU (LW1022IVSM)",
                                                                "url": "https://www.affordablehome-ac.com/shop/3-lg-dual-inverter-10-000-btu-lw1022ivsm"
                                                },
                                                {
                                                                "@type": "ListItem",
                                                                "position": 4,
                                                                "name": "LG Dual Inverter 12,000 BTU (LW1222IVSM)",
                                                                "url": "https://www.affordablehome-ac.com/shop/4-lg-dual-inverter-12-000-btu-lw1222ivsm"
                                                },
                                                {
                                                                "@type": "ListItem",
                                                                "position": 5,
                                                                "name": "LG Dual Inverter 14,000 BTU (LW1522FVSM)",
                                                                "url": "https://www.affordablehome-ac.com/shop/5-lg-dual-inverter-14-000-btu-lw1522fvsm"
                                                },
                                                {
                                                                "@type": "ListItem",
                                                                "position": 6,
                                                                "name": "LG Dual Inverter 18,000 BTU (LW1822IVSM)",
                                                                "url": "https://www.affordablehome-ac.com/shop/6-lg-dual-inverter-18-000-btu-lw1822ivsm"
                                                },
                                                {
                                                                "@type": "ListItem",
                                                                "position": 7,
                                                                "name": "LG Dual Inverter 23,500 BTU (LW2422IVSM)",
                                                                "url": "https://www.affordablehome-ac.com/shop/7-lg-dual-inverter-23-500-btu-lw2422ivsm"
                                                }
                                ]
                }
},
            {
                "@type": "BreadcrumbList",
                "itemListElement": [
                    {
                        "@type": "ListItem",
                        "position": 1,
                        "name": "Home",
                        "item": "https://www.affordablehome-ac.com"
                    },
                    {
                        "@type": "ListItem",
                        "position": 2,
                        "name": "Shop",
                        "item": "https://www.affordablehome-ac.com/shop"
                    },
                    {
                        "@type": "ListItem",
                        "position": 3,
                        "name": "LG Dual Inverter Guide",
                        "item": "https://www.affordablehome-ac.com/shop/lg-dual-inverter-guide"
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
                <div className="text-center max-w-4xl mx-auto space-y-4 mb-14">
                    <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-mono uppercase tracking-widest">
                        <Warehouse className="size-3.5" />
                        Live Waipahu Warehouse Inventory &bull; Instant Oahu Pickup or $50 Delivery
                    </div>
                    <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-header font-black tracking-tight uppercase leading-[0.95] text-white">
                        Oahu <span className="text-primary">LG Dual Inverter</span> Buyer&apos;s Guide
                    </h1>
                    <p className="text-slate-300 font-header font-bold text-base sm:text-lg uppercase tracking-wide text-cyan-400">
                        6,000 to 23,500 BTU Models Compared &bull; 40% HECO Electric Savings
                    </p>
                    <p className="text-slate-400 text-sm sm:text-base md:text-lg max-w-2xl mx-auto font-normal leading-relaxed">
                        Compare every LG Dual Inverter model in stock at our Waipahu warehouse. Room square footage, voltage requirements, Hawaiian Electric operating costs, and direct 1-click Stripe ordering. Includes official $45 Hawaii Energy cash rebate PDF.
                    </p>
                    <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center gap-3 pt-2">
                        <a
                            href="#primary-guide-models"
                            className="w-full sm:w-auto px-7 py-3.5 rounded-xl bg-primary hover:bg-cyan-300 text-slate-950 font-header font-black text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-primary/20 transition-all"
                        >
                            <ShoppingCart className="size-4" />
                            <span>Shop In-Stock Dual Inverters ($560+) &darr;</span>
                        </a>
                        <a
                            href="#quick-estimate"
                            className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 font-header font-bold text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-all"
                        >
                            <Calendar className="size-4" />
                            <span>$0 Free Install Estimate &darr;</span>
                        </a>
                        <a
                            href="tel:8084881111"
                            className="w-full sm:w-auto px-5 py-3.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-mono text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all"
                        >
                            <Phone className="size-4 text-cyan-400" />
                            <span>(808) 488-1111</span>
                        </a>
                    </div>

                    <details className="mt-4 max-w-2xl mx-auto rounded-2xl bg-slate-900/90 border border-cyan-500/30 text-left overflow-hidden shadow-xl">
                        <summary className="cursor-pointer list-none px-4 py-2.5 flex items-center justify-between gap-2 text-xs font-header font-bold uppercase tracking-wider text-cyan-300 hover:text-white transition-colors">
                            <span>⚡ Request Instant $0 BTU Sizing, Waipahu Hold or Installation Callback</span>
                            <span className="font-mono text-[11px] text-emerald-400 shrink-0">Open &darr;</span>
                        </summary>
                        <div className="px-3 pb-3 pt-1 border-t border-white/10">
                            <QuickEstimateCapture
                                id="dual-inv-hero-callback"
                                compact
                                defaultService="Window AC Installation"
                                heading="Request $0 LG Dual Inverter Sizing, Hold or Install Callback"
                                subheading="By Appointment First • Enter your name & phone—our Waipahu desk will help pick the right 115V/230V BTU size or confirm jalousie/window installation."
                                contextLabel="LG Dual Inverter Guide Hero Callback"
                            />
                        </div>
                    </details>

                    <div className="pt-2 flex items-center justify-center gap-2 text-[11px] font-mono">
                        <span className="text-slate-400 uppercase">Order Cards By:</span>
                        <button
                            type="button"
                            onClick={() => setSortMode('popular')}
                            className={`px-3 py-1 rounded-full border font-bold transition-all ${
                                sortMode === 'popular'
                                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                                    : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
                            }`}
                        >
                            ★ Most Popular Oahu Picks
                        </button>
                        <button
                            type="button"
                            onClick={() => setSortMode('btu')}
                            className={`px-3 py-1 rounded-full border font-bold transition-all ${
                                sortMode === 'btu'
                                    ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300'
                                    : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
                            }`}
                        >
                            BTU Size (6k &rarr; 23.5k)
                        </button>
                    </div>
                </div>

                {/* Filter Navigation */}
                <div id="primary-guide-models" className="scroll-mt-28 md:scroll-mt-48 flex flex-wrap items-center justify-center gap-2 mb-10">
                    {[
                        { id: 'all', label: 'All Models (6k–23.5k)' },
                        { id: 'bedroom', label: 'Bedrooms (6k–10k)' },
                        { id: 'living', label: 'Living Rooms (12k–23.5k)' },
                        { id: '115v', label: '115V Standard Plugs' },
                        { id: '230v', label: '230V High-Capacity Plugs' },
                    ].map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => setSelectedFilter(tab.id as any)}
                            className={`px-4 py-2 rounded-xl text-xs font-mono font-bold uppercase transition-all ${
                                selectedFilter === tab.id
                                    ? 'bg-primary text-slate-950 shadow-md shadow-primary/20'
                                    : 'bg-white/5 text-slate-400 hover:text-white hover:bg-white/10'
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>

                {/* Synced Fulfillment Mode Toggle (Pickup $0 vs +$50 Oahu Delivery) */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-center gap-2 -mt-5 mb-8">
                    <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-900 border border-white/10 text-[10px] font-header font-black uppercase tracking-wider sm:w-auto">
                        <button
                            type="button"
                            aria-pressed={guideFulfillment === 'pickup'}
                            onClick={() => {
                                setGuideFulfillment('pickup');
                                trackAbCtaClick('exp_quickshop_fulfillment', fulfillAbVariant, 'lg_guide_toggle_pickup');
                            }}
                            className={`py-1.5 px-3 rounded-lg transition-colors ${guideFulfillment === 'pickup' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'}`}
                        >
                            Free Waipahu Pickup ($0)
                        </button>
                        <button
                            type="button"
                            aria-pressed={guideFulfillment === 'delivery'}
                            onClick={() => {
                                setGuideFulfillment('delivery');
                                trackAbCtaClick('exp_quickshop_fulfillment', fulfillAbVariant, 'lg_guide_toggle_delivery');
                            }}
                            className={`py-1.5 px-3 rounded-lg transition-colors ${guideFulfillment === 'delivery' ? 'bg-cyan-400 text-slate-950' : 'text-slate-400 hover:text-white'}`}
                        >
                            +$50 Oahu Delivery
                        </button>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400 text-center">
                        Covers 21 Oahu communities &bull; + 4.712% HI GET at checkout
                    </span>
                </div>

                {/* Model Comparison Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-20">
                    {filteredModels.map(product => {
                        const activePrice = resolveGuideActivePrice(product);
                        const isOutOfStock = product.stock <= 0;
                        const slug = generateProductSlug(product.id, product.name);
                        return (
                            <div 
                                key={product.id}
                                className="p-6 rounded-3xl bg-slate-900/70 border border-white/10 shadow-2xl flex flex-col justify-between relative hover:border-cyan-500/40 transition-all group"
                            >
                                {product.specialBadge && !isOutOfStock && (
                                    <div className="absolute -top-3 left-6 z-10">
                                        <span className="px-3 py-1 rounded-full bg-cyan-500 text-slate-950 text-[10px] font-mono font-black uppercase tracking-wider shadow-lg">
                                            {product.specialBadge}
                                        </span>
                                    </div>
                                )}

                                <div className="space-y-4">
                                    <div className="aspect-[4/3] flex items-center justify-center relative p-4 rounded-2xl bg-black/30 border border-white/5 mt-2">
                                        <Image
                                            src={product.image_url || '/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp'}
                                            alt={product.name}
                                            width={320}
                                            height={220}
                                            quality={72}
                                            className="object-contain drop-shadow-[0_10px_20px_rgba(0,0,0,0.6)] group-hover:scale-105 transition-transform duration-300"
                                            unoptimized={(product.image_url || '').endsWith('.svg')}
                                        />
                                        <div className="absolute top-2 right-2">
                                            {isOutOfStock ? (
                                                <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-400 border border-rose-500/30 text-[10px] font-mono font-bold uppercase">
                                                    Sold Out
                                                </span>
                                            ) : (
                                                <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 text-[10px] font-mono font-bold uppercase">
                                                    {product.stock} In Stock
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    <div>
                                        <div className="text-[11px] font-mono text-cyan-400 uppercase font-bold">
                                            {product.idealRoom} &bull; {product.coverage}
                                        </div>
                                        <Link href={`/shop/${slug}`}>
                                            <h3 className="text-lg font-header font-black uppercase text-white mt-1 hover:text-cyan-400 transition-colors">
                                                {product.name}
                                            </h3>
                                        </Link>
                                    </div>

                                    <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/5 font-mono text-xs space-y-1.5 text-slate-300">
                                        <div className="flex justify-between">
                                            <span className="text-slate-400">Power Plug:</span>
                                            <span className="text-white font-bold">{product.voltage}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-slate-400">Noise Level:</span>
                                            <span className="text-cyan-300 font-bold">{product.noise_level}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-slate-400">HECO Est.:</span>
                                            <span className="text-emerald-400 font-bold">{product.hecoMonthly}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-slate-400">Cash Rebate:</span>
                                            <span className="text-emerald-400 font-bold">$45 Cash PDF</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Price & Buy Button */}
                                <div className="pt-5 border-t border-white/10 mt-4 space-y-3">
                                    <div className="flex items-baseline justify-between">
                                        <div className="flex items-baseline gap-2">
                                            <span className="text-2xl font-black text-white font-mono">
                                                ${activePrice}
                                            </span>
                                            {isPromo && product.promo_price && product.promo_price > 0 && product.price > product.promo_price && (
                                                <span className="text-xs font-mono line-through text-slate-500">
                                                    ${product.price}
                                                </span>
                                            )}
                                        </div>
                                        <span className="text-[11px] font-mono text-emerald-400 font-bold">
                                            Net: ${activePrice - 45} (after rebate)
                                        </span>
                                    </div>

                                    {expressError?.id === product.id && (
                                        <div role="alert" className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/30 text-[11px] text-rose-300 text-center">
                                            {expressError.message}
                                        </div>
                                    )}

                                    {isOutOfStock ? (
                                        product.id === 2 ? (
                                            <div className="space-y-1.5">
                                                <div className="grid grid-cols-2 gap-2">
                                                    <button
                                                        type="button"
                                                        disabled={expressLoadingId !== null}
                                                        onClick={async () => {
                                                            const alt6k = allModels.find((m) => m.id === 1);
                                                            if (!alt6k || resolveSellableStock(alt6k, alt6k.stock || 0) <= 0) {
                                                                window.location.href = '/shop/1-lg-dual-inverter-6-000-btu-lw6023ivsm';
                                                                return;
                                                            }
                                                            setExpressLoadingId(1);
                                                            setExpressError(null);
                                                            try {
                                                                trackAbCtaClick('exp_card_express_cta', cardAbVariant, `lg_guide_alt6k_${guideFulfillment}`);
                                                                trackAbCtaClick('exp_quickshop_fulfillment', fulfillAbVariant, `lg_guide_alt6k_${guideFulfillment}`);
                                                                await startExpressPickupCheckout({
                                                                    product: alt6k,
                                                                    activePrice: resolveGuideActivePrice(alt6k),
                                                                    cartItems,
                                                                    addToCart,
                                                                    syncInventory,
                                                                    fulfillmentMode: guideFulfillment,
                                                                });
                                                            } catch (err: any) {
                                                                setExpressError({ id: 2, message: err?.message || 'Unable to open Express Pickup.' });
                                                                setExpressLoadingId(null);
                                                            }
                                                        }}
                                                        className="py-2.5 px-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500 hover:text-slate-950 border border-emerald-500/35 text-emerald-300 font-header font-black text-[11px] uppercase tracking-wider text-center transition-all disabled:opacity-60"
                                                    >
                                                        Buy 6k ($560)
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={expressLoadingId !== null}
                                                        onClick={async () => {
                                                            const alt10k = allModels.find((m) => m.id === 3);
                                                            if (!alt10k || resolveSellableStock(alt10k, alt10k.stock || 0) <= 0) {
                                                                window.location.href = '/shop/3-lg-dual-inverter-10-000-btu-lw1022ivsm';
                                                                return;
                                                            }
                                                            setExpressLoadingId(3);
                                                            setExpressError(null);
                                                            try {
                                                                trackAbCtaClick('exp_card_express_cta', cardAbVariant, `lg_guide_alt10k_${guideFulfillment}`);
                                                                trackAbCtaClick('exp_quickshop_fulfillment', fulfillAbVariant, `lg_guide_alt10k_${guideFulfillment}`);
                                                                await startExpressPickupCheckout({
                                                                    product: alt10k,
                                                                    activePrice: resolveGuideActivePrice(alt10k),
                                                                    cartItems,
                                                                    addToCart,
                                                                    syncInventory,
                                                                    fulfillmentMode: guideFulfillment,
                                                                });
                                                            } catch (err: any) {
                                                                setExpressError({ id: 2, message: err?.message || 'Unable to open Express Pickup.' });
                                                                setExpressLoadingId(null);
                                                            }
                                                        }}
                                                        className="py-2.5 px-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500 hover:text-slate-950 border border-emerald-500/35 text-emerald-300 font-header font-black text-[11px] uppercase tracking-wider text-center transition-all disabled:opacity-60"
                                                    >
                                                        Buy 10k ($650)
                                                    </button>
                                                </div>
                                                <Link
                                                    href="/shop/11-lg-8-000-btu-lw8024rd"
                                                    className="block py-2 px-2 rounded-xl bg-cyan-500/10 hover:bg-cyan-400 hover:text-slate-950 border border-cyan-500/35 text-cyan-200 font-header font-bold text-[10px] uppercase tracking-wider text-center transition-all"
                                                >
                                                    Or 8k LG Standard ($395 In Stock)
                                                </Link>
                                            </div>
                                        ) : (
                                            <Link
                                                href={`/shop/${slug}`}
                                                className="w-full py-3 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-300 font-header font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 hover:bg-amber-500/30 transition-all"
                                            >
                                                Sold Out — View In-Stock Alternatives
                                            </Link>
                                        )
                                    ) : (
                                        <div className="space-y-2">
                                            <button
                                                type="button"
                                                disabled={expressLoadingId !== null}
                                                onClick={async () => {
                                                    if (expressLoadingId !== null) return;
                                                    setExpressLoadingId(product.id);
                                                    setExpressError(null);
                                                    try {
                                                        trackAbCtaClick('exp_card_express_cta', cardAbVariant, `lg_guide_express_${guideFulfillment}`);
                                                        trackAbCtaClick('exp_quickshop_fulfillment', fulfillAbVariant, `lg_guide_express_${guideFulfillment}`);
                                                        await startExpressPickupCheckout({
                                                            product,
                                                            activePrice,
                                                            cartItems,
                                                            addToCart,
                                                            syncInventory,
                                                            fulfillmentMode: guideFulfillment,
                                                        });
                                                    } catch (err: any) {
                                                        setExpressError({
                                                            id: product.id,
                                                            message: err?.message || 'Unable to open Express Checkout.',
                                                        });
                                                        setExpressLoadingId(null);
                                                    }
                                                }}
                                                className="w-full py-3 px-3 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-slate-950 font-header font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all shadow-md shadow-emerald-500/20 disabled:opacity-60"
                                            >
                                                {expressLoadingId === product.id ? (
                                                    <>
                                                        <Loader2 className="size-3.5 animate-spin shrink-0" />
                                                        <span>Opening Stripe Checkout...</span>
                                                    </>
                                                ) : (
                                                    <>
                                                        <Lock className="size-3.5 shrink-0" />
                                                        <span>
                                                            {guideFulfillment === 'delivery'
                                                                ? `Order +$50 Delivery ($${activePrice}) • Apple Pay`
                                                                : 'Express Pickup ($0) • Apple Pay / Card'}
                                                        </span>
                                                    </>
                                                )}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleBuy(product)}
                                                className="w-full py-2.5 rounded-xl bg-primary/15 hover:bg-primary hover:text-slate-950 border border-primary/40 text-cyan-200 font-header font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all"
                                            >
                                                <ShoppingCart className="size-3.5" />
                                                <span>
                                                    {guideFulfillment === 'delivery'
                                                        ? `Add to Cart (+$50 Delivery • $${activePrice})`
                                                        : `Add to Cart ($0 Pickup • $${activePrice})`}
                                                </span>
                                            </button>
                                        </div>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const prefill = {
                                                service: 'Window AC Installation',
                                                notes: `Quote request for ${product.name} ($${activePrice.toLocaleString()})`,
                                            };
                                            if (focusTopmostLeadCaptureForm({ prefill })) {
                                                return;
                                            }
                                            window.dispatchEvent(new CustomEvent('ahac:prefill-estimate', { detail: prefill }));
                                            const el = document.getElementById('quick-estimate');
                                            if (el) {
                                                el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                                                window.setTimeout(() => {
                                                    el.querySelector<HTMLInputElement>('input[name="name"], input[name="full_name"]')?.focus({ preventScroll: true });
                                                }, 420);
                                            }
                                        }}
                                        className="w-full text-center text-[11px] font-mono text-cyan-300/90 hover:text-cyan-200 transition-colors pt-0.5"
                                    >
                                        + Hold Unit ($0) or Request Oahu Install Quote &uarr;
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* Sizing & BTU Decision Matrix */}
                <div className="p-8 rounded-3xl bg-surface-dark border border-white/10 shadow-2xl mb-20 overflow-x-auto">
                    <h3 className="text-xl font-header font-black uppercase text-white mb-2">
                        Oahu Climate Sizing Matrix (High Humidity &amp; Trade Winds)
                    </h3>
                    <p className="text-slate-400 text-xs mb-6">
                        In Hawaii&apos;s 74%+ humidity, proper BTU sizing ensures effective dehumidification without short-cycling.
                    </p>
                    <table className="w-full text-left text-xs font-mono border-collapse min-w-[700px]">
                        <thead>
                            <tr className="border-b border-white/10 text-slate-400 uppercase">
                                <th className="py-3 px-4">Room Type &amp; Dimensions</th>
                                <th className="py-3 px-4">Square Footage</th>
                                <th className="py-3 px-4 text-cyan-400">Recommended Model</th>
                                <th className="py-3 px-4">Electrical Requirement</th>
                                <th className="py-3 px-4">Waipahu Stock</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5 text-slate-300">
                            {allModels.map((m) => (
                                <tr key={m.id}>
                                    <td className="py-3 px-4 font-bold text-white">{m.idealRoom}</td>
                                    <td className="py-3 px-4">{m.coverage}</td>
                                    <td className="py-3 px-4 text-cyan-400 font-bold">
                                        <Link href={`/shop/${generateProductSlug(m.id, m.name)}`} className="hover:underline hover:text-white transition-colors">
                                            {m.name}
                                        </Link>
                                    </td>
                                    <td className="py-3 px-4">{m.voltage}</td>
                                    <td className={`py-3 px-4 font-bold ${m.stock > 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                                        {m.stock > 0 ? `${m.stock} In Stock` : 'Sold Out'}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {/* FAQ Section */}
                <div className="max-w-3xl mx-auto space-y-4 mb-16">
                    <div className="text-center mb-8">
                        <h3 className="text-2xl font-header font-black uppercase text-white">
                            Frequently Asked Questions
                        </h3>
                        <p className="text-slate-400 text-xs mt-1">Common questions about selecting an LG Dual Inverter for Oahu homes</p>
                    </div>
                    {faqItems.map((faq, index) => (
                        <div 
                            key={index}
                            className="rounded-2xl bg-white/[0.02] border border-white/10 overflow-hidden transition-all"
                        >
                            <button
                                onClick={() => setActiveFaq(activeFaq === index ? null : index)}
                                className="w-full p-4 sm:p-5 text-left flex items-center justify-between gap-4 font-header font-bold text-sm text-white hover:text-cyan-400 transition-colors"
                            >
                                <span>{faq.q}</span>
                                <ChevronDown className={`size-4 shrink-0 transition-transform ${activeFaq === index ? 'rotate-180 text-cyan-400' : 'text-slate-400'}`} />
                            </button>
                            <div className={`px-4 sm:px-5 pb-5 text-xs text-slate-300 leading-relaxed font-sans border-t border-white/5 pt-3 ${activeFaq === index ? 'block' : 'hidden'}`}>
                                    {faq.a}
                                </div>
                        </div>
                    ))}
                </div>

                {/* Bottom Call to Action */}
                <div className="p-8 rounded-3xl bg-slate-900/50 border border-white/10 text-center space-y-4">
                    <h4 className="text-xl font-header font-black uppercase text-white">
                        Need Guidance on LG Window ACs or GE 26&quot; Built-In Wall Units?
                    </h4>
                    <p className="text-slate-400 text-xs sm:text-sm max-w-xl mx-auto">
                        Visit our Waipahu warehouse by appointment, compare our GE 26&quot; Built-In Through-the-Wall models for condos, or call our dispatch team to confirm measurements.
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
                        <button
                            type="button"
                            onClick={() =>
                                focusTopmostLeadCaptureForm({
                                    prefill: { service: 'Window AC Installation' },
                                })
                            }
                            className="px-8 py-3.5 rounded-xl bg-primary text-slate-950 font-header font-bold text-xs uppercase tracking-wider hover:bg-cyan-300 transition-all shadow-lg shadow-primary/20"
                        >
                            Request $0 Install Estimate
                        </button>
                        <Link
                            href="/shop/ge-built-in-wall-ac-oahu"
                            className="px-6 py-3.5 rounded-xl bg-white/5 border border-white/10 text-cyan-400 font-header font-bold text-xs uppercase tracking-wider hover:bg-white/10 transition-all"
                        >
                            Compare GE 26&quot; Built-In Wall ACs
                        </Link>
                        <a 
                            href="tel:808-488-1111"
                            className="px-6 py-3.5 rounded-xl bg-white/5 border border-white/10 text-white font-mono text-xs font-bold hover:bg-white/10 transition-all flex items-center gap-2"
                        >
                            <Phone className="size-3.5 text-cyan-400" />
                            Call Warehouse: (808) 488-1111
                        </a>
                    </div>
                </div>
                <WindowAcQuickShop
                    sectionId="related-waipahu-models"
                    modelIds={[1, 3, 5, 6]}
                    title="In-Stock Waipahu LG Dual Inverter Window Air Conditioners ($560–$1,025)"
                    subheading="Ready for Free Waipahu Warehouse Pickup by appointment or $50 flat-rate Oahu delivery with $45 Hawaii Energy Rebate."
                />

                <ReviewsPavilion variant="compact" />
                <QuickEstimateCapture
                    defaultService='Window AC Installation'
                    heading='Want an LG Dual Inverter Custom-Installed? Request a $0 Free Estimate'
                    contextLabel='Buyer Guide: LG Dual Inverter Guide'
                />

                <OahuEEATAuthorityBar topicTitle="Complete LG Dual Inverter Window AC Oahu Buyer Guide (6,000–23,500 BTU)" />
            </main>

                <BackToTop />
        </div>
    );
}
