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
    HelpCircle, 
    Info, 
    Wind,
    DollarSign,
    CheckCircle2,
    Layers,
    Clock,
    Phone,
    Lock,
    Loader2,
    Calendar
} from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { Product } from '@/types/inventory';
import { resolveSellableStock, startExpressPickupCheckout } from '@/lib/express-pickup';
import { fetchLiveCatalogProducts } from '@/lib/use-live-inventory';
import { trackAbCtaClick, useAbVariant } from '@/lib/ab-testing';
import { focusTopmostLeadCaptureForm } from '@/lib/lead-scroll';
import { BackToTop } from '@/components/BackToTop';
import { trackFunnelEvent } from '@/lib/tracking';
import { isCampaignActive } from '@/lib/utils';
import { WindowAcQuickShop } from '@/components/WindowAcQuickShop';

import { OahuEEATAuthorityBar } from '@/components/OahuEEATAuthorityBar';
import { QuickEstimateCapture } from '@/components/QuickEstimateCapture';
import { ReviewsPavilion } from '@/components/ReviewsPavilion';

const INITIAL_UNIT_14K: Product = {
    id: 5,
    name: "LG Dual Inverter 14,000 BTU (LW1522FVSM)",
    price: 785,
    promo_price: null,
    stock: 40,
    category: "WINDOW_AC",
    subcategory: "dual_inverter",
    btu: 14000,
    voltage: "115V / 15 Amp",
    coverage: "Up to 700 sq. ft. AHAM (Up to 450 sq. ft. Oahu)",
    noise_level: "44 / 58 dB",
    dehumidification: "4.2 Pts/Hr",
    performance_specs: "Max 115V Standard Plug • 14.7 CEER • Dual Inverter",
    key_spec: "LW1522FVSM",
    dimensions: '16.8" H x 26.0" W x 28.1" D',
    weight: "98 lbs",
    warranty: "1 YEAR LIMITED",
    image_url: "/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp"
};

const INITIAL_UNIT_18K: Product = {
    id: 6,
    name: "LG Dual Inverter 18,000 BTU (LW1822IVSM)",
    price: 925,
    promo_price: null,
    stock: 6,
    category: "WINDOW_AC",
    subcategory: "dual_inverter",
    btu: 18000,
    voltage: "208/230V / 15 Amp",
    coverage: "Up to 1,000 sq. ft. AHAM (Up to 600 sq. ft. Oahu)",
    noise_level: "44 / 59 dB",
    dehumidification: "4.2 Pts/Hr",
    performance_specs: "500 CFM High-Velocity • 14.7 CEER • Dual Inverter",
    key_spec: "LW1822IVSM",
    dimensions: '17.7" H x 26.0" W x 30.7" D',
    weight: "112 lbs",
    warranty: "1 YEAR LIMITED",
    image_url: "/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp"
};

const INITIAL_UNIT_23K: Product = {
    id: 7,
    name: "LG Dual Inverter 23,500 BTU (LW2422IVSM)",
    price: 1025,
    promo_price: null,
    stock: 13,
    category: "WINDOW_AC",
    subcategory: "dual_inverter",
    btu: 23500,
    voltage: "208/230V / 15 Amp",
    coverage: "Up to 1,440 sq. ft. AHAM (Up to 800 sq. ft. Oahu)",
    noise_level: "53 / 62 dB",
    dehumidification: "5.6 Pts/Hr",
    performance_specs: "Flagship 23,500 BTU • 14.5 CEER • 5.6 Pts/Hr Extraction",
    key_spec: "LW2422IVSM",
    dimensions: '17.7" H x 26.0" W x 30.7" D',
    weight: "112 lbs",
    warranty: "1 YEAR LIMITED",
    image_url: "/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp"
};

export default function LargeRoomWindowAcPage() {
    const { items: cartItems, addToCart, openCart, syncInventory } = useCart();
    const [activeFaq, setActiveFaq] = useState<number | null>(0);
    const [selectedUnit, setSelectedUnit] = useState<'14k' | '18k' | '23k'>('14k');
    const [unit14k, setUnit14k] = useState<Product>(INITIAL_UNIT_14K);
    const [unit18k, setUnit18k] = useState<Product>(INITIAL_UNIT_18K);
    const [unit23k, setUnit23k] = useState<Product>(INITIAL_UNIT_23K);
    const [unit18kCoolHeat, setUnit18kCoolHeat] = useState<{ stock: number; price: number }>({ stock: 10, price: 925 });
    const [expressLoading, setExpressLoading] = useState(false);
    const [expressError, setExpressError] = useState('');
    const [largeFulfillment, setLargeFulfillment] = useState<'pickup' | 'delivery'>('pickup');
    const cardAbVariant = useAbVariant('exp_card_express_cta');
    const fulfillAbVariant = useAbVariant('exp_quickshop_fulfillment');
    const isPromo = isCampaignActive();

    useEffect(() => {
        const resetLoading = () => setExpressLoading(false);
        window.addEventListener('pageshow', resetLoading);
        return () => window.removeEventListener('pageshow', resetLoading);
    }, []);

    useEffect(() => {
        let isMounted = true;
        const syncLargeUnits = (force = false) => {
            fetchLiveCatalogProducts(force)
                .then((liveProducts) => {
                    if (!isMounted || !Array.isArray(liveProducts)) return;
                    const live14 = liveProducts.find((p) => p.id === 5);
                    const live18 = liveProducts.find((p) => p.id === 6);
                    const live23 = liveProducts.find((p) => p.id === 7);
                    const live9 = liveProducts.find((p) => p.id === 9);
                    if (live14) {
                        setUnit14k((prev) => ({
                            ...prev,
                            price: live14.price,
                            promo_price: live14.promo_price ?? prev.promo_price,
                            stock: resolveSellableStock(live14 as any, prev.stock),
                        }));
                    }
                    if (live9) {
                        setUnit18kCoolHeat({
                            stock: resolveSellableStock(live9 as any, 10),
                            price: (isPromo && live9.promo_price) ? live9.promo_price : live9.price,
                        });
                    }
                    if (live18) {
                        setUnit18k((prev) => ({
                            ...prev,
                            price: live18.price,
                            promo_price: live18.promo_price ?? prev.promo_price,
                            stock: resolveSellableStock(live18 as any, prev.stock),
                        }));
                    }
                    if (live23) {
                        setUnit23k((prev) => ({
                            ...prev,
                            price: live23.price,
                            promo_price: live23.promo_price ?? prev.promo_price,
                            stock: resolveSellableStock(live23 as any, prev.stock),
                        }));
                    }
                })
                .catch(() => {});
        };
        syncLargeUnits(false);
        const onRefresh = () => syncLargeUnits(true);
        window.addEventListener('ahac:inventory-refresh', onRefresh);
        return () => {
            isMounted = false;
            window.removeEventListener('ahac:inventory-refresh', onRefresh);
        };
    }, []);

    const activeUnit = selectedUnit === '14k' ? unit14k : selectedUnit === '18k' ? unit18k : unit23k;
    const hasValidPromoPrice = Boolean(isPromo && activeUnit.promo_price && activeUnit.promo_price > 0 && activeUnit.promo_price < activeUnit.price);
    const activePrice = hasValidPromoPrice ? activeUnit.promo_price! : activeUnit.price;
    const isOutOfStock = activeUnit.stock <= 0;

    const handleBuyNow = (product: Product) => {
        if (product.stock <= 0) return;
        const pHasPromo = Boolean(isPromo && product.promo_price && product.promo_price > 0 && product.promo_price < product.price);
        const pPrice = pHasPromo ? product.promo_price! : product.price;
        trackFunnelEvent('add_to_cart_high_capacity', {
            product_id: product.id,
            product_name: product.name,
            price: pPrice,
            btu: product.btu
        });
        addToCart(
            {
                ...product,
                price: pPrice,
            },
            { fulfillmentMode: largeFulfillment }
        );
        openCart();
    };

    const faqItems = [
        {
            q: "How do the 18,000 BTU and 23,500 BTU LG Dual Inverters cool large open-concept rooms?",
            a: "An in-stock LG Dual Inverter 18k ($925) or 23.5k ($1,025) delivers high-volume cooling with up to 500 CFM air throw and variable-speed twin-rotary compression, cooling entire living areas, open floor plans, and high-ceiling spaces up to 1,440 sq ft while cutting HECO electricity consumption by up to 40%."
        },
        {
            q: "What type of electrical outlet do the 18,000 and 23,500 BTU units require?",
            a: "Both the 18k (LW1822IVSM) and 23.5k (LW2422IVSM) Dual Inverter units operate on a dedicated 208/230V 15-Amp circuit using a NEMA 6-15P tandem plug (and are also compatible with 208/230V 20-Amp NEMA 6-20R receptacles). If you need confirmation, review our visual 115V vs 230V Plug Guide or our technicians can assess it on-site."
        },
        {
            q: "Do large 112 lb window units require an exterior support bracket?",
            a: "Yes, for 112 lb Slide In-Out chassis units, a heavy-duty exterior support bracket is strongly recommended to relieve structural load from your window sill and framing. Our specialist technicians evaluate your wall construction on-site during installation ($0 upfront estimate)."
        },
        {
            q: "How fast can I get one of these units on Oahu?",
            a: "Our 18,000 BTU and 23,500 BTU models are in stock now at our Waipahu Central Warehouse (94-150 Leoleo St. #203). You can select Free Waipahu Warehouse Pickup (by appointment, subject to scheduling & inventory availability) OR $50 Flat Delivery across Honolulu, Metro, Central, Windward, and West Oahu."
        },
        {
            q: "Do these high-capacity models qualify for the Hawaii Energy cash rebate?",
            a: "Yes! Both ENERGY STAR® rated LG Dual Inverters qualify for the official $45 Hawaii Energy cash rebate. Every purchase includes our pre-approved official Hawaii Energy application form PDF ready to submit."
        }
    ];

    const jsonLdData = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "HVACBusiness",
                "@id": "https://www.affordablehome-ac.com/shop/large-room-window-ac-oahu#localbusiness",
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
                "@id": "https://www.affordablehome-ac.com/shop/large-room-window-ac-oahu#collection",
                "url": "https://www.affordablehome-ac.com/shop/large-room-window-ac-oahu",
                "name": "Large Room 14,000–23,500 BTU Window Air Conditioners Oahu ($785–$1,025)",
                "description": "High-velocity 14,000 BTU (115V) and 18,000–23,500 BTU (208/230V) LG Dual Inverter & Cool+Heat Window ACs in stock in Waipahu, Oahu.",
                "mainEntity": {
                                "@type": "ItemList",
                                "name": "Large Room 14,000–23,500 BTU Window Air Conditioners Oahu ($785–$1,025) — Canonical Models",
                                "numberOfItems": 5,
                                "itemListElement": [
                                                {
                                                                "@type": "ListItem",
                                                                "position": 1,
                                                                "name": "LG Dual Inverter 14,000 BTU (LW1522FVSM)",
                                                                "url": "https://www.affordablehome-ac.com/shop/5-lg-dual-inverter-14-000-btu-lw1522fvsm"
                                                },
                                                {
                                                                "@type": "ListItem",
                                                                "position": 2,
                                                                "name": "LG Dual Inverter 18,000 BTU (LW1822IVSM)",
                                                                "url": "https://www.affordablehome-ac.com/shop/6-lg-dual-inverter-18-000-btu-lw1822ivsm"
                                                },
                                                {
                                                                "@type": "ListItem",
                                                                "position": 3,
                                                                "name": "LG Dual Inverter 23,500 BTU (LW2422IVSM)",
                                                                "url": "https://www.affordablehome-ac.com/shop/7-lg-dual-inverter-23-500-btu-lw2422ivsm"
                                                },
                                                {
                                                                "@type": "ListItem",
                                                                "position": 4,
                                                                "name": "LG 18,000 BTU Cool + Heat (LW1823HRSM)",
                                                                "url": "https://www.affordablehome-ac.com/shop/9-lg-18-000-btu-lw1823hrsm"
                                                },
                                                {
                                                                "@type": "ListItem",
                                                                "position": 5,
                                                                "name": "LG 23,000 BTU Cool + Heat (LW2423HRSM)",
                                                                "url": "https://www.affordablehome-ac.com/shop/10-lg-23-000-btu-lw2423hrsm"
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
                        "name": "Large Room Window AC Oahu",
                        "item": "https://www.affordablehome-ac.com/shop/large-room-window-ac-oahu"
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
                        {unit14k.stock + unit18k.stock + unit23k.stock} High-Capacity Units In Stock &bull; Waipahu Warehouse
                    </div>
                    <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-header font-black tracking-tight uppercase leading-[0.95] text-white">
                        Large Room <span className="text-primary">Window AC</span> Oahu
                    </h1>
                    <p className="text-slate-300 font-header font-bold text-base sm:text-lg uppercase tracking-wide text-cyan-400">
                        14,000 BTU (115V Plug), 18,000 BTU &amp; 23,500 BTU LG Dual Inverters
                    </p>
                    <p className="text-slate-400 text-sm sm:text-base md:text-lg max-w-2xl mx-auto font-normal leading-relaxed">
                        Cool open living rooms, vaulted ceilings, and whole floorplans with our max-115V 14,000 BTU ($785) or heavy-duty 208/230V 18k–23.5k LG Dual Inverters ($925–$1,025). In stock for free Waipahu pickup by appointment or $50 island delivery, plus $45 Hawaii Energy cash rebate.
                    </p>
                    <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center gap-3 pt-2">
                        <a
                            href="#primary-guide-models"
                            className="w-full sm:w-auto px-7 py-3.5 rounded-xl bg-primary hover:bg-cyan-300 text-slate-950 font-header font-black text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-primary/20 transition-all"
                        >
                            <ShoppingCart className="size-4" />
                            <span>Shop 14k (115V), 18k &amp; 23.5k ($785+) &darr;</span>
                        </a>
                        <a
                            href="#quick-estimate"
                            className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 font-header font-bold text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-all"
                        >
                            <Calendar className="size-4" />
                            <span>$0 Circuit &amp; Install Estimate &darr;</span>
                        </a>
                        <a
                            href="tel:8084881111"
                            onClick={() => trackFunnelEvent('click_to_call', { cta_location: 'large_room_hero', label: 'Large Room Hero Call' })}
                            className="w-full sm:w-auto px-5 py-3.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-mono text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all"
                        >
                            <Phone className="size-4 text-cyan-400" />
                            <span>(808) 488-1111</span>
                        </a>
                    </div>
                    <details className="mt-3 max-w-2xl mx-auto rounded-2xl bg-slate-900/85 border border-cyan-500/30 text-left overflow-hidden shadow-lg">
                        <summary className="cursor-pointer list-none px-4 py-2.5 flex items-center justify-between gap-2 text-xs font-header font-bold uppercase tracking-wider text-cyan-300 hover:text-white transition-colors">
                            <span>⚡ Request Instant $0 Large-Room Sizing, 115V/230V Check or Hold</span>
                            <span className="font-mono text-[11px] text-emerald-400 shrink-0">Open &darr;</span>
                        </summary>
                        <div className="px-3 pb-3 pt-1 border-t border-white/10">
                            <QuickEstimateCapture
                                id="large-room-hero-callback"
                                compact
                                defaultService="Window AC Installation"
                                heading="Request $0 Large-Room Sizing, Hold or Install Callback"
                                subheading="By Appointment First • Leave your phone number and our Waipahu coordinator will verify your 115V or 230V outlet and window opening."
                                contextLabel="Large Room Guide Hero Callback"
                            />
                        </div>
                    </details>
                </div>

                {/* ROI Highlight Card: Open-Concept Efficiency */}
                <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-br from-cyan-950/40 via-slate-900/60 to-slate-950 border border-cyan-500/20 shadow-2xl mb-16 relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-80 h-80 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none"></div>
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-center">
                        <div className="lg:col-span-2 space-y-3">
                            <div className="inline-flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-widest text-emerald-400">
                                <DollarSign className="size-4" /> The Oahu Open-Concept Cost Reality
                            </div>
                            <h2 className="text-xl sm:text-2xl font-header font-black uppercase text-white">
                                Cool Your Entire Open Living Room for $925–$1,025
                            </h2>
                            <p className="text-slate-300 text-sm leading-relaxed">
                                Our heavy-duty 18,000 &amp; 23,500 BTU LG Dual Inverters pull 4.2 to 5.6 pints of moisture per hour, circulate air up to 40 feet across open floor plans, and slash cooling energy by up to 40% under Hawaiian Electric&apos;s ~44.2¢/kWh baseline.
                            </p>
                        </div>
                        <div className="p-5 rounded-2xl bg-black/40 border border-white/10 space-y-2 text-center font-mono">
                            <div className="text-xs text-slate-400 uppercase">HECO Power Reduction</div>
                            <div className="text-3xl sm:text-4xl font-black text-emerald-400">Up to 40%</div>
                            <div className="text-[11px] text-slate-400">Lower Electricity Use vs Standard Rotary Units</div>
                            <div className="pt-2">
                                <Link 
                                    href="/shop/window-ac-plug-guide" 
                                    className="text-xs text-cyan-400 hover:text-cyan-300 underline inline-flex items-center gap-1 font-sans font-medium"
                                >
                                    Check 230V Plug Compatibility <ArrowRight className="size-3" />
                                </Link>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Model Selector Tabs */}
                <div id="primary-guide-models" className="scroll-mt-28 md:scroll-mt-48 flex justify-center mb-8">
                    <div className="inline-flex flex-wrap justify-center p-1.5 rounded-2xl bg-white/5 border border-white/10 gap-2">
                        <button
                            onClick={() => setSelectedUnit('14k')}
                            className={`px-5 py-2.5 rounded-xl font-header font-bold text-xs sm:text-sm uppercase tracking-wide transition-all ${
                                selectedUnit === '14k'
                                    ? 'bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/20'
                                    : 'text-slate-300 hover:text-white'
                            }`}
                        >
                            14,000 BTU (115V Plug • $785) &bull; {unit14k.stock > 0 ? `${unit14k.stock} in Stock` : 'Sold Out'}
                        </button>
                        <button
                            onClick={() => setSelectedUnit('18k')}
                            className={`px-5 py-2.5 rounded-xl font-header font-bold text-xs sm:text-sm uppercase tracking-wide transition-all ${
                                selectedUnit === '18k'
                                    ? 'bg-primary text-slate-950 shadow-lg shadow-primary/20'
                                    : 'text-slate-400 hover:text-white'
                            }`}
                        >
                            18,000 BTU (230V • $925) &bull; {unit18k.stock > 0 ? `${unit18k.stock} in Stock` : 'Sold Out'}
                        </button>
                        <button
                            onClick={() => setSelectedUnit('23k')}
                            className={`px-5 py-2.5 rounded-xl font-header font-bold text-xs sm:text-sm uppercase tracking-wide transition-all ${
                                selectedUnit === '23k'
                                    ? 'bg-primary text-slate-950 shadow-lg shadow-primary/20'
                                    : 'text-slate-400 hover:text-white'
                            }`}
                        >
                            23,500 BTU (230V • $1,025) &bull; {unit23k.stock > 0 ? `${unit23k.stock} in Stock` : 'Sold Out'}
                        </button>
                    </div>
                </div>

                {/* Product Detail Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-start mb-20">
                    {/* Visual Card */}
                    <div className="p-6 sm:p-8 rounded-3xl bg-slate-900/60 border border-white/10 shadow-2xl relative">
                        <div className="absolute top-4 left-4 z-10">
                            {isOutOfStock ? (
                                <span className="px-3 py-1 rounded-full bg-rose-500/20 border border-rose-500/40 text-rose-400 text-xs font-mono font-bold uppercase tracking-wider">
                                    Sold Out &bull; 14k &amp; 18k In Stock
                                </span>
                            ) : (
                                <span className="px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 text-xs font-mono font-bold uppercase tracking-wider">
                                    In Stock &bull; Waipahu Warehouse
                                </span>
                            )}
                        </div>
                        <div className="absolute top-4 right-4 z-10">
                            <span className="px-3 py-1 rounded-full bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 text-xs font-mono font-bold uppercase tracking-wider">
                                {selectedUnit === '14k' ? '115V • Standard 3-Prong' : '208/230V • NEMA 6-15P'}
                            </span>
                        </div>
                        
                        <div className="aspect-[16/10] sm:aspect-[4/3] flex items-center justify-center relative my-4 sm:my-6">
                            <Image
                                src={activeUnit.image_url!}
                                alt={activeUnit.name}
                                width={600}
                                height={450}
                                sizes="(max-width: 768px) 90vw, 600px"
                                quality={75}
                                className="object-contain max-h-full drop-shadow-[0_20px_40px_rgba(0,0,0,0.8)]"
                                priority
                                unoptimized={(activeUnit.image_url || '').endsWith('.svg')}
                            />
                        </div>

                        {/* Specs Matrix */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-white/10 font-mono text-xs">
                            <div className="p-3 rounded-xl bg-white/[0.03] border border-white/5 text-center">
                                <div className="text-slate-400 text-[10px] uppercase">Cooling Power</div>
                                <div className="text-white font-bold text-sm mt-0.5">{selectedUnit === '14k' ? '14,000 BTU' : selectedUnit === '18k' ? '18,000 BTU' : '23,500 BTU'}</div>
                            </div>
                            <div className="p-3 rounded-xl bg-white/[0.03] border border-white/5 text-center">
                                <div className="text-slate-400 text-[10px] uppercase">Voltage</div>
                                <div className="text-cyan-400 font-bold text-sm mt-0.5">{selectedUnit === '14k' ? '115V / 15A' : '208/230V'}</div>
                            </div>
                            <div className="p-3 rounded-xl bg-white/[0.03] border border-white/5 text-center">
                                <div className="text-slate-400 text-[10px] uppercase">Moisture Out</div>
                                <div className="text-white font-bold text-sm mt-0.5">{selectedUnit === '23k' ? '5.6 Pts/Hr' : '4.2 Pts/Hr'}</div>
                            </div>
                            <div className="p-3 rounded-xl bg-white/[0.03] border border-white/5 text-center">
                                <div className="text-slate-400 text-[10px] uppercase">HI Energy Rebate</div>
                                <div className="text-emerald-400 font-bold text-sm mt-0.5">$45 Cash</div>
                            </div>
                        </div>
                    </div>

                    {/* Order & Value Column */}
                    <div className="space-y-6">
                        <div>
                            <div className="text-xs font-mono text-cyan-400 uppercase tracking-widest font-bold mb-1">
                                {selectedUnit === '14k'
                                    ? 'LW1522FVSM • Max Cooling on Standard 115V Wall Outlet'
                                    : selectedUnit === '18k'
                                      ? 'LW1822IVSM • Open Floor Plan Titan'
                                      : 'LW2422IVSM • Whole Home Titan Cooling'}
                            </div>
                            <h2 className="text-2xl sm:text-3xl font-header font-black uppercase text-white">
                                {activeUnit.name}
                            </h2>
                            <p className="text-slate-400 text-sm mt-2 leading-relaxed">
                                {selectedUnit === '14k'
                                    ? 'Our #1 Oahu living-room seller for homes without a 230V outlet. Plugs directly into any standard 115V 15-Amp household receptacle while delivering 14,000 BTU of whisper-quiet 44 dB Dual Inverter cooling across up to 450 sq. ft. (Oahu single-wall) / 700 sq. ft. (AHAM).'
                                    : selectedUnit === '18k' 
                                      ? 'Engineered for vaulted ceilings and open living-dining areas. Maximum vertical airflow momentum eliminates hot pockets, while LG Dual Inverter technology variable compressor speed saves up to 40% on electricity.'
                                      : 'Our most powerful window AC. Delivers industrial-grade 23,500 BTU cooling and rapid moisture extraction (5.6 pts/hr) for large residential spaces, high solar-heat-load living rooms, and multi-room layouts.'
                                }
                            </p>
                        </div>

                        {/* Pricing & Promo Box */}
                        <div className="p-6 rounded-2xl bg-white/[0.03] border border-white/10 space-y-4">
                            <div className="flex items-baseline justify-between">
                                <div>
                                    <div className="text-xs font-mono text-slate-400 uppercase">Waipahu Warehouse Direct Price</div>
                                    <div className="flex items-baseline gap-3 mt-1">
                                        <span className="text-3xl sm:text-4xl font-black text-white font-mono">
                                            ${activePrice}
                                        </span>
                                        {hasValidPromoPrice && (
                                            <span className="text-sm font-mono line-through text-slate-500">
                                                ${activeUnit.price}
                                            </span>
                                        )}
                                    </div>
                                    <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                                        + 4.712% HI GET tax ({largeFulfillment === 'delivery' ? '+ $50 Oahu Delivery' : '$0 Waipahu Pickup'})
                                    </div>
                                </div>
                                <div className={`text-right font-mono text-xs ${isOutOfStock ? 'text-rose-400' : 'text-emerald-400'}`}>
                                    <span className="block font-bold">{isOutOfStock ? 'Currently Sold Out' : `In Stock (${activeUnit.stock} Available)`}</span>
                                    <span className="text-slate-400 text-[11px]">{isOutOfStock ? '18,000 BTU In Stock Now' : 'Ready for Pickup/Delivery'}</span>
                                </div>
                            </div>

                            {/* Hawaii Energy Rebate Callout */}
                            <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-between">
                                <div className="flex items-center gap-2.5">
                                    <CheckCircle2 className="size-4 text-emerald-400 shrink-0" />
                                    <div className="text-xs text-emerald-200">
                                        <strong>$45 Hawaii Energy Cash Rebate</strong> eligible (${activePrice - 45} net after mail-in rebate).
                                    </div>
                                </div>
                                <Link 
                                    href="/hawaii-energy-rebate"
                                    className="text-[11px] font-mono text-emerald-400 underline shrink-0 hover:text-emerald-300 ml-2"
                                >
                                    Rebate Guide &rarr;
                                </Link>
                            </div>

                            {/* Action Buttons */}
                            <div className="space-y-3 pt-2">
                                {isOutOfStock ? (
                                    <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-3">
                                        <div className="text-xs font-mono font-bold text-amber-300 uppercase">
                                            ⚡ Temporarily Sold Out — Pick Up an In-Stock Heavy-Duty Unit Today:
                                        </div>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                            <button
                                                onClick={() => setSelectedUnit('18k')}
                                                className="p-3 rounded-xl bg-slate-900/90 border border-emerald-500/40 hover:border-emerald-400 text-left transition-all"
                                            >
                                                <div className="text-[10px] font-mono text-emerald-400 font-bold uppercase">{unit18k.stock} In Stock • 208/230V</div>
                                                <div className="text-xs font-bold text-white mt-0.5">LG 18,000 BTU Dual Inverter</div>
                                                <div className="text-xs font-mono text-cyan-400 font-bold mt-1">${(isPromo && unit18k.promo_price) ? unit18k.promo_price : unit18k.price} • Switch to 18k →</div>
                                            </button>
                                            <Link
                                                href="/shop/9-lg-18-000-btu-lw1823hrsm"
                                                className="p-3 rounded-xl bg-slate-900/90 border border-cyan-500/40 hover:border-cyan-400 text-left transition-all block"
                                            >
                                                <div className="text-[10px] font-mono text-emerald-400 font-bold uppercase">
                                                    {unit18kCoolHeat.stock > 0 ? `${unit18kCoolHeat.stock} In Stock` : 'Check Stock'} • 18,000 BTU
                                                </div>
                                                <div className="text-xs font-bold text-white mt-0.5">LG 18,000 BTU Cool+Heat Unit</div>
                                                <div className="text-xs font-mono text-cyan-400 font-bold mt-1">${unit18kCoolHeat.price} • View Unit →</div>
                                            </Link>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="space-y-2">
                                        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-950 border border-white/10 text-[10px] font-mono">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setLargeFulfillment('pickup');
                                                    trackAbCtaClick('exp_quickshop_fulfillment', fulfillAbVariant, 'large_room_toggle_pickup');
                                                }}
                                                className={`py-1.5 px-2 rounded-lg font-bold uppercase transition-colors ${
                                                    largeFulfillment === 'pickup' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
                                                }`}
                                            >
                                                Free Waipahu Pickup ($0)
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setLargeFulfillment('delivery');
                                                    trackAbCtaClick('exp_quickshop_fulfillment', fulfillAbVariant, 'large_room_toggle_delivery');
                                                }}
                                                className={`py-1.5 px-2 rounded-lg font-bold uppercase transition-colors ${
                                                    largeFulfillment === 'delivery' ? 'bg-cyan-400 text-slate-950' : 'text-slate-400 hover:text-white'
                                                }`}
                                            >
                                                +$50 Oahu Delivery
                                            </button>
                                        </div>
                                        {expressError && (
                                            <div role="alert" className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 text-center">
                                                {expressError}
                                            </div>
                                        )}
                                        <button
                                            type="button"
                                            disabled={expressLoading}
                                            onClick={async () => {
                                                if (expressLoading) return;
                                                setExpressLoading(true);
                                                setExpressError('');
                                                trackAbCtaClick('exp_card_express_cta', cardAbVariant, `large_room_express_${largeFulfillment}`);
                                                trackAbCtaClick('exp_quickshop_fulfillment', fulfillAbVariant, `large_room_express_${largeFulfillment}`);
                                                try {
                                                    await startExpressPickupCheckout({
                                                        product: activeUnit,
                                                        activePrice,
                                                        fulfillmentMode: largeFulfillment,
                                                        cartItems,
                                                        addToCart,
                                                        syncInventory,
                                                    });
                                                } catch (err: any) {
                                                    setExpressError(err?.message || 'Unable to open Express Checkout.');
                                                    setExpressLoading(false);
                                                }
                                            }}
                                            className="w-full py-4 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-slate-950 font-header font-black text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-all shadow-lg shadow-emerald-500/20 hover:scale-[1.01] disabled:opacity-60"
                                        >
                                            {expressLoading ? (
                                                <>
                                                    <Loader2 className="size-4 animate-spin" />
                                                    <span>Opening Stripe Checkout...</span>
                                                </>
                                            ) : (
                                                <>
                                                    <Lock className="size-4" />
                                                    <span>
                                                        {largeFulfillment === 'delivery'
                                                            ? `Express Delivery ($${activePrice} + $50) • Card / Apple Pay`
                                                            : 'Express Pickup ($0) • Apple Pay / Card'}
                                                    </span>
                                                </>
                                            )}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleBuyNow(activeUnit)}
                                            className="w-full py-3 rounded-xl bg-primary/15 hover:bg-primary hover:text-slate-950 border border-primary/40 text-cyan-200 font-header font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all"
                                        >
                                            <ShoppingCart className="size-3.5" />
                                            <span>
                                                Add to Cart ({largeFulfillment === 'delivery' ? '+$50 Oahu Delivery' : 'Free Waipahu Pickup'} • ${activePrice})
                                            </span>
                                        </button>
                                    </div>
                                )}
                                
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-center text-xs font-mono">
                                    <div className="p-2.5 rounded-lg bg-white/5 border border-white/5 text-slate-300 flex items-center justify-center gap-1.5">
                                        <Warehouse className="size-3.5 text-cyan-400" />
                                        Free Waipahu Pickup (by appt)
                                    </div>
                                    <div className="p-2.5 rounded-lg bg-white/5 border border-white/5 text-slate-300 flex items-center justify-center gap-1.5">
                                        <Truck className="size-3.5 text-cyan-400" />
                                        $50 Flat Island Delivery
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Optional Installation Add-On Bridge */}
                        <div className="p-5 rounded-2xl bg-cyan-950/30 border border-cyan-500/20 space-y-3">
                            <div className="flex items-center justify-between">
                                <span className="font-header font-bold text-xs uppercase tracking-wide text-cyan-300 flex items-center gap-1.5">
                                    <Wrench className="size-3.5" /> Need Professional Installation?
                                </span>
                                <span className="text-[11px] font-mono font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded">
                                    $0 Upfront Deposit
                                </span>
                            </div>
                            <p className="text-xs text-slate-300 leading-relaxed">
                                Our specialist technicians provide cantilever exterior bracket anchoring, laser 3/8&quot; trade-wind slope leveling, and custom window retrofits. Pay the technician only after installation is complete and cooling cold.
                            </p>
                            <button
                                type="button"
                                onClick={() => {
                                    focusTopmostLeadCaptureForm({
                                        prefill: {
                                            service: 'Window AC Installation',
                                            notes: `Large Room Install & Circuit Check: ${activeUnit.name} ($${activePrice})`,
                                        },
                                    });
                                }}
                                className="inline-flex items-center gap-1 text-xs font-mono text-cyan-400 hover:text-cyan-300 font-bold"
                            >
                                Request $0 Installation &amp; Circuit Estimate <ArrowRight className="size-3" />
                            </button>
                        </div>
                    </div>
                </div>

                {/* Technical Comparison Table */}
                <div className="p-6 sm:p-8 rounded-3xl bg-surface-dark border border-white/10 shadow-2xl mb-20 overflow-x-auto">
                    <h3 className="text-xl font-header font-black uppercase text-white mb-6">
                        High-Capacity LG Dual Inverter Specifications
                    </h3>
                    <table className="w-full text-left text-xs font-mono border-collapse min-w-[680px]">
                        <thead>
                            <tr className="border-b border-white/10 text-slate-400 uppercase">
                                <th className="py-3 px-4">Feature / Specification</th>
                                <th className="py-3 px-4 text-emerald-400">14,000 BTU 115V (LW1522FVSM)</th>
                                <th className="py-3 px-4 text-cyan-400">18,000 BTU (LW1822IVSM)</th>
                                <th className="py-3 px-4 text-cyan-400">23,500 BTU (LW2422IVSM)</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5 text-slate-300">
                            <tr>
                                <td className="py-3 px-4 font-bold text-white">Cooling Square Footage</td>
                                <td className="py-3 px-4">Up to 700 sq. ft. (450 sq. ft. Oahu)</td>
                                <td className="py-3 px-4">Up to 1,000 sq. ft. (600 sq. ft. Oahu)</td>
                                <td className="py-3 px-4">Up to 1,440 sq. ft. (800 sq. ft. Oahu)</td>
                            </tr>
                            <tr>
                                <td className="py-3 px-4 font-bold text-white">Electrical Circuit</td>
                                <td className="py-3 px-4 text-emerald-300 font-bold">Standard 115V / 15A (NEMA 5-15P)</td>
                                <td className="py-3 px-4 text-cyan-300">208/230V / 15 Amp (NEMA 6-15P)</td>
                                <td className="py-3 px-4 text-cyan-300">208/230V / 15 Amp (NEMA 6-15P)</td>
                            </tr>
                            <tr>
                                <td className="py-3 px-4 font-bold text-white">Dehumidification Capacity</td>
                                <td className="py-3 px-4">4.2 Pints / Hour</td>
                                <td className="py-3 px-4">4.2 Pints / Hour</td>
                                <td className="py-3 px-4">5.6 Pints / Hour</td>
                            </tr>
                            <tr>
                                <td className="py-3 px-4 font-bold text-white">Unit Weight</td>
                                <td className="py-3 px-4">85 lbs</td>
                                <td className="py-3 px-4">112 lbs</td>
                                <td className="py-3 px-4">112 lbs</td>
                            </tr>
                            <tr>
                                <td className="py-3 px-4 font-bold text-white">Smart WiFi Control</td>
                                <td className="py-3 px-4">LG ThinQ® &amp; Voice Compatible</td>
                                <td className="py-3 px-4">LG ThinQ® &amp; Voice Compatible</td>
                                <td className="py-3 px-4">LG ThinQ® &amp; Voice Compatible</td>
                            </tr>
                            <tr>
                                <td className="py-3 px-4 font-bold text-white">Hawaii Energy Cash Rebate</td>
                                <td className="py-3 px-4 text-emerald-400 font-bold">$45 Cash Rebate (PDF Included)</td>
                                <td className="py-3 px-4 text-emerald-400 font-bold">$45 Cash Rebate (PDF Included)</td>
                                <td className="py-3 px-4 text-emerald-400 font-bold">$45 Cash Rebate (PDF Included)</td>
                            </tr>
                            <tr>
                                <td className="py-3 px-4 font-bold text-white">Waipahu Warehouse Stock</td>
                                <td className="py-3 px-4 text-emerald-400 font-bold">{unit14k.stock > 0 ? `${unit14k.stock} Units Available` : 'Sold Out'}</td>
                                <td className="py-3 px-4 text-emerald-400 font-bold">{unit18k.stock > 0 ? `${unit18k.stock} Units Available` : 'Sold Out'}</td>
                                <td className={`py-3 px-4 font-bold ${unit23k.stock > 0 ? 'text-emerald-400' : 'text-rose-400'}`}>{unit23k.stock > 0 ? `${unit23k.stock} Units Available` : 'Sold Out (18k In Stock)'}</td>
                            </tr>
                        </tbody>
                    </table>
                </div>

                {/* FAQ Accordion */}
                <div className="max-w-3xl mx-auto space-y-4 mb-16">
                    <div className="text-center mb-8">
                        <h3 className="text-2xl font-header font-black uppercase text-white">
                            Frequently Asked Questions
                        </h3>
                        <p className="text-slate-400 text-xs mt-1">Everything you need to know about heavy-duty Oahu window ACs</p>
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

                {/* Bottom Trust & Dispatch Banner */}
                <div className="p-8 rounded-3xl bg-slate-900/50 border border-white/10 text-center space-y-4">
                    <h4 className="text-xl font-header font-black uppercase text-white">
                        Ready for Heavy-Duty Cooling in Your Oahu Home?
                    </h4>
                    <p className="text-slate-400 text-xs sm:text-sm max-w-xl mx-auto">
                        Pick up your unit today at our Waipahu warehouse (by appointment) or have it delivered across Honolulu, Metro, Central, Windward, and West Oahu for $50 flat.
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
                        <button
                            type="button"
                            disabled={expressLoading || isOutOfStock}
                            onClick={async () => {
                                if (expressLoading || isOutOfStock) return;
                                setExpressLoading(true);
                                setExpressError('');
                                trackAbCtaClick('exp_card_express_cta', cardAbVariant, `large_room_bottom_${largeFulfillment}`);
                                trackAbCtaClick('exp_quickshop_fulfillment', fulfillAbVariant, `large_room_bottom_${largeFulfillment}`);
                                try {
                                    await startExpressPickupCheckout({
                                        product: activeUnit,
                                        activePrice,
                                        fulfillmentMode: largeFulfillment,
                                        cartItems,
                                        addToCart,
                                        syncInventory,
                                    });
                                } catch (err: any) {
                                    setExpressError(err?.message || 'Unable to open Express Checkout.');
                                    setExpressLoading(false);
                                }
                            }}
                            className="px-8 py-3.5 rounded-xl bg-emerald-500 text-slate-950 font-header font-black text-xs uppercase tracking-wider hover:bg-emerald-400 transition-all shadow-lg shadow-emerald-500/20 disabled:opacity-60 inline-flex items-center gap-2"
                        >
                            {expressLoading ? <Loader2 className="size-4 animate-spin" /> : <Lock className="size-4" />}
                            <span>
                                {largeFulfillment === 'delivery'
                                    ? `Express Delivery ${(activeUnit.btu || 14000).toLocaleString()} BTU ($${activePrice} + $50)`
                                    : `Express Pickup ${(activeUnit.btu || 14000).toLocaleString()} BTU ($${activePrice})`}
                            </span>
                        </button>
                        <a 
                            href="tel:808-488-1111"
                            onClick={() => trackFunnelEvent('click_to_call', { cta_location: 'large_room_bottom', label: 'Large Room Bottom Call' })}
                            className="px-6 py-3.5 rounded-xl bg-white/5 border border-white/10 text-white font-mono text-xs font-bold hover:bg-white/10 transition-all flex items-center gap-2"
                        >
                            <Phone className="size-3.5 text-cyan-400" />
                            Call Warehouse: (808) 488-1111
                        </a>
                    </div>
                </div>
                <WindowAcQuickShop
                    sectionId="related-waipahu-models"
                    modelIds={[5, 6, 7, 9]}
                    defaultFulfillment={largeFulfillment}
                    estimateHref="#quick-estimate"
                    title="In-Stock High-Capacity Window ACs (14,000 – 23,500 BTU)"
                    subheading="Heavy-duty 115V (14k $785) & 230V (18k–23.5k $925–$1,025) LG Dual Inverter & Cool+Heat units in stock at our Waipahu warehouse."
                />
<ReviewsPavilion variant="compact" />
                <QuickEstimateCapture
                    compact
                    defaultService='Window AC Installation'
                    heading='Request a $0 Large-Room 14k–23.5k BTU Circuit & Mounting Estimate'
                    contextLabel='Buyer Guide: Large Room Window AC'
                />

                <OahuEEATAuthorityBar topicTitle="14,000 to 23,500 BTU Large Room Window AC Oahu Buying & Sizing Guide" />
            </main>

                <BackToTop />
        </div>
    );
}
