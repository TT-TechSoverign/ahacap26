import React from 'react';
import { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { 
    CheckCircle2, 
    Truck, 
    ShieldCheck, 
    Clock, 
    Zap, 
    PackageCheck, 
    ChevronRight, 
    PhoneCall, 
    HelpCircle, 
    CalendarCheck, 
    MapPin, 
    Warehouse, 
    AlertTriangle, 
    Sparkles, 
    Timer, 
    ShoppingBag, 
    ExternalLink 
} from 'lucide-react';
import { WarehouseInventoryGrid } from './inventory-grid';
import { OahuEEATAuthorityBar } from '@/components/OahuEEATAuthorityBar';
import { QuickEstimateCapture } from '@/components/QuickEstimateCapture';
import { ReviewsPavilion } from '@/components/ReviewsPavilion';

export const metadata: Metadata = {
    title: {
        absolute: 'Oahu AC Warehouse Waipahu: In-Stock LG & GE ($395+) | Affordable Home A/C'
    },
    description: 'In-Stock LG Dual Inverter & GE 26" Window ACs ($395–$1,200) at our Waipahu warehouse. Free pickup, $50 Oahu delivery & $45 Rebate • (808) 488-1111.',
    keywords: [
        'in stock window ac oahu',
        'window ac warehouse waipahu',
        'buy window ac honolulu',
        'same day ac pickup hawaii',
        'lg dual inverter window ac oahu',
        'ge built in wall ac oahu',
        'in stock ac delivery hawaii',
        'oahu air conditioning inventory'
    ],
    openGraph: {
        title: 'Oahu AC Warehouse Waipahu: In-Stock LG & GE ($395+) | Affordable Home A/C',
        description: 'In-Stock LG Dual Inverter & GE 26" Window ACs ($395–$1,200) at our Waipahu warehouse. Free pickup, $50 Oahu delivery & $45 Rebate • (808) 488-1111.',
        url: 'https://www.affordablehome-ac.com/shop/oahu-window-ac-warehouse',
        siteName: 'Affordable Home A/C',
        locale: 'en_US',
        type: 'website',
        images: [
            {
                url: 'https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp',
                width: 1600,
                height: 1000,
                alt: 'In-Stock LG Dual Inverter & GE Window ACs Waipahu Warehouse Oahu'
            }
        ]
    },
    twitter: {
        card: 'summary_large_image',
        title: 'Oahu AC Warehouse Waipahu: In-Stock LG & GE ($395+) | Affordable Home A/C',
        description: 'In-Stock LG Dual Inverter & GE 26" Window ACs ($395–$1,200) at our Waipahu warehouse. Free pickup, $50 Oahu delivery & $45 Rebate • (808) 488-1111.',
        images: ['https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp']
    },
    alternates: {
        canonical: 'https://www.affordablehome-ac.com/shop/oahu-window-ac-warehouse'
    }
};

export default function OahuWindowAcWarehousePage() {
    const warehouseFaqs = [
        {
            q: "How does Waipahu warehouse pickup work?",
            a: "When you place an order online or reserve by phone, our dispatch team confirms your unit's serial number and schedules a designated pickup window at our Waipahu staging facility. Because our warehouse operates an active commercial loading bay, all pickups are arranged by appointment to ensure your unit is pre-staged, inspected, and loaded directly into your vehicle in under 5 minutes."
        },
        {
            q: "How fast is the $50 island-wide flat rate delivery?",
            a: "We deliver across standard Oahu residential zones—from Honolulu, Aiea, and Pearl City to Kapolei, Ewa Beach, Mililani, Kailua, and Kaneohe—for a flat $50 (excluding Waialua/North Shore, Waianae, Waikiki, and Waimanalo; free Waipahu warehouse pickup is available for all areas). Once your order is placed, our logistics coordinator reaches out to confirm your delivery date and safe placement location."
        },
        {
            q: "What is the advantage of purchasing directly from your Oahu warehouse?",
            a: "When ordering from the mainland, transit across the ocean can take weeks. By purchasing directly from our Waipahu warehouse, your unit is factory-sealed in our local inventory, pre-inspected, and backed by authentic local Hawaii warranty support. You can pick it up immediately by appointment or have it delivered directly to your door anywhere in our Oahu delivery zones."
        },
        {
            q: "How do I claim the $45 Hawaii Energy cash rebate?",
            a: "Every qualifying ENERGY STAR certified LG Dual Inverter unit and the GE R-32 Variable Speed Inverter (AJCQ12AXXWA) purchased from our warehouse comes with our official Hawaii Energy $45 Cash Rebate Form PDF. Simply submit your proof of purchase to Hawaii Energy and receive a $45 check back in the mail, reducing your effective equipment investment even further."
        },
        {
            q: "Can you install the window AC for me as well?",
            a: "Yes! If you prefer a turnkey professional installation—including custom weather-sealed acrylic jalousie filler panels, corrosion-resistant outdoor support brackets, floor drop cloths, and trade-wind vibration isolation—our specialist Oahu window AC technicians provide dedicated installation appointments across Oahu with a $0 Free In-Home Estimate (By Appointment First, zero upfront deposit)."
        },
        {
            q: "What warranty and power requirements do these units carry?",
            a: "All LG window air conditioners come with a 1-Year LG Parts & Labor Manufacturer Warranty, while GE Built-In AJCQ models carry a 2-Year Full / 5-Year Sealed System Manufacturer Warranty. Units from 6,000 BTU to 14,000 BTU operate on standard 115V residential wall outlets (15A circuit, NEMA 5-15P). High-capacity 18,000 BTU and 23,500 BTU LG models require 208/230V dedicated circuits (15A NEMA 6-15P on Dual Inverters; 20A NEMA 6-20P on Cool+Heat models)."
        }
    ];

    const jsonLd = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "ItemPage",
                "@id": "https://www.affordablehome-ac.com/shop/oahu-window-ac-warehouse#webpage",
                "url": "https://www.affordablehome-ac.com/shop/oahu-window-ac-warehouse",
                "name": "In-Stock Oahu Window AC Warehouse | Waipahu Local Inventory",
                "description": "16 LG & GE Window ACs ($395–$1,200) in Waipahu, Oahu. Free pickup, $50 Oahu delivery & qualifying $45 Rebate • (808) 488-1111.",
                "breadcrumb": {
                    "@type": "BreadcrumbList",
                    "itemListElement": [
                        { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://www.affordablehome-ac.com" },
                        { "@type": "ListItem", "position": 2, "name": "Shop", "item": "https://www.affordablehome-ac.com/shop" },
                        { "@type": "ListItem", "position": 3, "name": "Oahu AC Warehouse", "item": "https://www.affordablehome-ac.com/shop/oahu-window-ac-warehouse" }
                    ]
                }
            },
            {
                "@type": "HVACBusiness",
                "@id": "https://www.affordablehome-ac.com/shop/oahu-window-ac-warehouse#localbusiness",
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
                "@id": "https://www.affordablehome-ac.com/shop/oahu-window-ac-warehouse#collection",
                "url": "https://www.affordablehome-ac.com/shop/oahu-window-ac-warehouse",
                "name": "In-Stock Oahu Window AC Warehouse Catalog (16 LG & GE Models in Waipahu)",
                "description": "All 16 factory-sealed LG Dual Inverter, LG Cool+Heat, LG Standard, and GE 26-inch Built-In Window ACs ($395–$1,200) at 94-150 Leoleo St #203, Waipahu, HI 96797.",
                "mainEntity": {
                                "@type": "ItemList",
                                "name": "In-Stock Oahu Window AC Warehouse Catalog (16 LG & GE Models in Waipahu) — Canonical Models",
                                "numberOfItems": 16,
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
                                                },
                                                {
                                                                "@type": "ListItem",
                                                                "position": 8,
                                                                "name": "LG 7,600 BTU Cool + Heat (LW8023HRSM)",
                                                                "url": "https://www.affordablehome-ac.com/shop/8-lg-7-600-btu-lw8023hrsm"
                                                },
                                                {
                                                                "@type": "ListItem",
                                                                "position": 9,
                                                                "name": "LG 18,000 BTU Cool + Heat (LW1823HRSM)",
                                                                "url": "https://www.affordablehome-ac.com/shop/9-lg-18-000-btu-lw1823hrsm"
                                                },
                                                {
                                                                "@type": "ListItem",
                                                                "position": 10,
                                                                "name": "LG 23,000 BTU Cool + Heat (LW2423HRSM)",
                                                                "url": "https://www.affordablehome-ac.com/shop/10-lg-23-000-btu-lw2423hrsm"
                                                },
                                                {
                                                                "@type": "ListItem",
                                                                "position": 11,
                                                                "name": "LG 8,000 BTU Standard (LW8024RD)",
                                                                "url": "https://www.affordablehome-ac.com/shop/11-lg-8-000-btu-lw8024rd"
                                                },
                                                {
                                                                "@type": "ListItem",
                                                                "position": 12,
                                                                "name": "LG 12,000 BTU Standard WiFi (LW1217ERSM1)",
                                                                "url": "https://www.affordablehome-ac.com/shop/12-lg-12-000-btu-lw1217ersm1"
                                                },
                                                {
                                                                "@type": "ListItem",
                                                                "position": 13,
                                                                "name": "GE 8,200 BTU 26\" Built-In (AJCQ08AWJ)",
                                                                "url": "https://www.affordablehome-ac.com/shop/13-ge-8-200-btu-ajcq08awj"
                                                },
                                                {
                                                                "@type": "ListItem",
                                                                "position": 14,
                                                                "name": "GE 10,000 BTU 26\" Built-In (AJCQ10AWJ)",
                                                                "url": "https://www.affordablehome-ac.com/shop/14-ge-10-000-btu-ajcq10awj"
                                                },
                                                {
                                                                "@type": "ListItem",
                                                                "position": 15,
                                                                "name": "GE 12,000 BTU R-32 Inverter 26\" Built-In (AJCQ12AXXWA)",
                                                                "url": "https://www.affordablehome-ac.com/shop/15-ge-12-000-btu-ajcq12axxwa"
                                                },
                                                {
                                                                "@type": "ListItem",
                                                                "position": 16,
                                                                "name": "GE RAB26A 26\" Wall Casement Sleeve",
                                                                "url": "https://www.affordablehome-ac.com/shop/16-ge-rab26a-wall-casement"
                                                }
                                ]
                }
},
            {
                "@type": "FAQPage",
                "mainEntity": warehouseFaqs.map(faq => ({
                    "@type": "Question",
                    "name": faq.q,
                    "acceptedAnswer": {
                        "@type": "Answer",
                        "text": faq.a
                    }
                }))
            }
        ]
    };

    return (
        <main className="min-h-screen bg-slate-950 text-slate-100 selection:bg-emerald-500/30 pt-[96px] md:pt-[180px]">
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
            />

            {/* Top Breadcrumb Header */}
            <div className="border-b border-slate-800 bg-slate-900/90 backdrop-blur-md sticky top-[72px] md:top-[168px] z-30">
                <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between text-xs text-slate-400">
                    <nav className="flex items-center space-x-2">
                        <Link href="/" className="hover:text-emerald-400 transition-colors">Home</Link>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-600" />
                        <Link href="/shop" className="hover:text-emerald-400 transition-colors">Shop</Link>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-600" />
                        <span className="text-emerald-400 font-medium">Oahu AC Warehouse</span>
                    </nav>
                    <div className="flex items-center gap-2">
                        <a
                            href="#warehouse-inventory"
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 transition-all"
                        >
                            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping inline-block" />
                            <span>Shop Live Inventory ($395–$1,200) &darr;</span>
                        </a>
                    </div>
                </div>
            </div>

            {/* Hero Section: Local Waipahu Inventory */}
            <section className="relative overflow-hidden py-14 md:py-20 px-4 border-b border-slate-800 bg-gradient-to-b from-slate-900 via-slate-950 to-slate-950">
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-emerald-500/10 via-transparent to-transparent pointer-events-none" />
                <div className="max-w-6xl mx-auto text-center relative z-10">
                    <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs md:text-sm font-semibold mb-6">
                        <Timer className="w-4 h-4 text-amber-400" />
                        <span>Local Waipahu Inventory • Rapid Oahu Availability</span>
                    </div>

                    <h1 className="text-3xl md:text-5xl lg:text-6xl font-extrabold tracking-tight text-white max-w-4xl mx-auto leading-tight md:leading-[1.15]">
                        In-Stock Oahu Window AC Warehouse <br />
                        <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400">
                            Local Waipahu Inventory. Zero Mainland Delay.
                        </span>
                    </h1>

                    <p className="mt-6 text-base md:text-lg text-slate-300 max-w-3xl mx-auto leading-relaxed">
                        Get dependable cooling on Oahu without waiting weeks on mainland transit. 
                        We physically stock genuine factory-sealed <strong className="text-white">LG Dual Inverter</strong> &amp; <strong className="text-white">GE 26&quot; Built-In</strong> window air conditioners ($395–$1,200) right here at Door #203 in Waipahu.
                    </p>

                    <div className="mt-6 flex flex-col sm:flex-row flex-wrap items-center justify-center gap-3">
                        <a
                            href="#warehouse-inventory"
                            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-xs sm:text-sm uppercase tracking-wider transition-all shadow-lg shadow-emerald-500/20"
                        >
                            <ShoppingBag className="w-4 h-4" />
                            <span>Order Live Waipahu Stock ($395+) &darr;</span>
                        </a>
                        <a
                            href="tel:808-488-1111"
                            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-white font-mono text-xs sm:text-sm font-bold transition-all"
                        >
                            <PhoneCall className="w-4 h-4 text-cyan-400" />
                            <span>Warehouse Desk: (808) 488-1111</span>
                        </a>
                    </div>

                    {/* Frame-1 Collapsible 2-Field Waipahu Unit Hold & Pickup Callback */}
                    <details className="group max-w-2xl mx-auto mt-4 rounded-2xl bg-slate-900/90 border border-emerald-500/30 p-3.5 sm:p-4 text-left shadow-xl">
                        <summary className="cursor-pointer list-none flex items-center justify-between gap-2 text-xs font-bold uppercase tracking-wider text-emerald-300">
                            <span>⚡ Reserve a Unit for Waipahu Pickup or Ask Window Fit ($0 Upfront)</span>
                            <span className="text-[10px] font-mono text-cyan-300 group-open:hidden">Open &darr;</span>
                            <span className="text-[10px] font-mono text-slate-400 hidden group-open:inline">Hide &uarr;</span>
                        </summary>
                        <div className="mt-3">
                            <QuickEstimateCapture
                                id="warehouse-hero-callback"
                                compact
                                defaultService="Waipahu Warehouse Pickup Inquiry"
                                heading="Hold a Waipahu Unit or Request $0 Installation Estimate"
                                subheading="By Appointment First • Enter your name & phone — our Door #203 Waipahu team confirms live shelf availability & staging."
                                contextLabel="Waipahu Warehouse Hero Callback"
                            />
                        </div>
                    </details>

                    {/* Dual Fulfillment Pillars */}
                    <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-4 max-w-3xl mx-auto text-left">
                        <div className="p-5 rounded-2xl bg-slate-900/90 border border-emerald-500/30 shadow-lg shadow-emerald-950/20">
                            <div className="flex items-start gap-4">
                                <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center shrink-0">
                                    <Warehouse className="w-6 h-6 text-emerald-400" />
                                </div>
                                <div>
                                    <div className="text-xs uppercase font-bold tracking-wider text-emerald-400">Option 1: Free Pickup</div>
                                    <h3 className="text-lg font-bold text-white mt-0.5">Waipahu Warehouse Pickup</h3>
                                    <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                                        Conveniently pre-staged & loaded into your vehicle in under 5 minutes. 
                                        <span className="text-slate-400 block mt-1">★ By appointment to ensure rapid loading bay access & availability.</span>
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div className="p-5 rounded-2xl bg-slate-900/90 border border-cyan-500/30 shadow-lg shadow-cyan-950/20">
                            <div className="flex items-start gap-4">
                                <div className="w-12 h-12 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center shrink-0">
                                    <Truck className="w-6 h-6 text-cyan-400" />
                                </div>
                                <div>
                                    <div className="text-xs uppercase font-bold tracking-wider text-cyan-400">Option 2: Doorstep Drop</div>
                                    <h3 className="text-lg font-bold text-white mt-0.5">$50 Oahu Delivery</h3>
                                    <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                                        Flat-rate delivery to standard Oahu residential zones—Honolulu, Pearl City, Kapolei, Ewa Beach, Mililani, Kailua, and Kaneohe (excluding North Shore, Waianae, Waikiki, and Waimanalo).
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Trust Badges Bar */}
                    <div className="mt-8 flex flex-wrap items-center justify-center gap-6 text-xs text-slate-400 border-t border-slate-800/80 pt-6">
                        <div className="flex items-center gap-2">
                            <Sparkles className="w-4 h-4 text-emerald-400" />
                            <span><strong>$45 Hawaii Energy Rebate</strong> Form on Qualifying Inverter Models</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <ShieldCheck className="w-4 h-4 text-emerald-400" />
                            <span>1-Yr LG &amp; 2-Yr/5-Yr GE Manufacturer Warranty</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <Zap className="w-4 h-4 text-emerald-400" />
                            <span>Up to 40% Energy Savings vs Standard ACs</span>
                        </div>
                    </div>
                </div>
            </section>

            {/* Interactive Live Inventory Showcase (Elevated Above Static Comparison Table for Immediate Frame-1/2 Purchasing) */}
            <section id="warehouse-inventory" className="py-12 md:py-16 px-4 scroll-mt-28 md:scroll-mt-48">
                <div className="max-w-7xl mx-auto">
                    <div className="text-center max-w-3xl mx-auto mb-10">
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-semibold uppercase tracking-wider mb-3">
                            <Warehouse className="w-3.5 h-3.5" />
                            <span>Waipahu Warehouse Catalog</span>
                        </div>
                        <h2 className="text-3xl md:text-4xl font-black text-white">
                            Current In-Stock LG &amp; GE Window AC Inventory ($395–$1,200)
                        </h2>
                        <p className="text-slate-400 text-sm md:text-base mt-2">
                            Select your unit size across all 16 LG Dual Inverter, LG Universal Fit Cool+Heat, LG Standard, and GE 26&quot; Built-In models. Qualifying ENERGY STAR® inverter models include the $45 Hawaii Energy cash rebate form.
                        </p>
                    </div>

                    {/* Client Component with Filters & Cart Mechanics */}
                    <WarehouseInventoryGrid />
                </div>
            </section>

            {/* Why Local Oahu Warehouse Matters */}
            <section className="py-14 px-4 bg-slate-900/40 border-t border-b border-slate-800">
                <div className="max-w-5xl mx-auto">
                    <div className="text-center mb-10">
                        <h2 className="text-2xl md:text-3xl font-extrabold text-white">
                            Why Local Waipahu Warehouse Inventory Matters
                        </h2>
                        <p className="text-sm md:text-base text-slate-400 mt-2">
                            The benefits of purchasing in-stock equipment directly on Oahu.
                        </p>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm border border-slate-800 rounded-xl overflow-hidden bg-slate-900/60">
                            <thead className="bg-slate-800/80 text-xs font-bold uppercase tracking-wider text-slate-300 border-b border-slate-700">
                                <tr>
                                    <th className="py-3.5 px-4">Fulfillment & Service</th>
                                    <th className="py-3.5 px-4 text-slate-400">Standard Mainland Online Orders</th>
                                    <th className="py-3.5 px-4 text-emerald-400 bg-emerald-500/10 border-l border-r border-emerald-500/30">
                                        Affordable Home AC Waipahu Warehouse
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800 text-slate-300">
                                <tr>
                                    <td className="py-3.5 px-4 font-semibold text-white">Transit Time to Oahu</td>
                                    <td className="py-3.5 px-4 text-slate-400">Typically 2 to 4 weeks mainland ocean transit</td>
                                    <td className="py-3.5 px-4 text-emerald-300 font-semibold bg-emerald-500/5 border-l border-r border-emerald-500/20">
                                        In-Stock in Waipahu (Same-Day / Next-Day Scheduled Pickup or Delivery)
                                    </td>
                                </tr>
                                <tr>
                                    <td className="py-3.5 px-4 font-semibold text-white">Inventory Handling</td>
                                    <td className="py-3.5 px-4 text-slate-400">Multi-stage long-distance freight transit</td>
                                    <td className="py-3.5 px-4 text-emerald-300 font-semibold bg-emerald-500/5 border-l border-r border-emerald-500/20">
                                        Stored in our local Waipahu facility, factory-sealed & verified
                                    </td>
                                </tr>
                                <tr>
                                    <td className="py-3.5 px-4 font-semibold text-white">Returns & Exchanges</td>
                                    <td className="py-3.5 px-4 text-slate-400">Complex return shipping and long transit delays</td>
                                    <td className="py-3.5 px-4 text-emerald-300 font-semibold bg-emerald-500/5 border-l border-r border-emerald-500/20">
                                        Direct local Hawaii support & prompt on-island service
                                    </td>
                                </tr>
                                <tr>
                                    <td className="py-3.5 px-4 font-semibold text-white">Hawaii Energy $45 Rebate</td>
                                    <td className="py-3.5 px-4 text-slate-400">Customer must locate and navigate forms independently</td>
                                    <td className="py-3.5 px-4 text-emerald-300 font-semibold bg-emerald-500/5 border-l border-r border-emerald-500/20">
                                        Official $45 Hawaii Energy Rebate Form included with every qualifying Inverter model
                                    </td>
                                </tr>
                                <tr>
                                    <td className="py-3.5 px-4 font-semibold text-white">Professional Installation</td>
                                    <td className="py-3.5 px-4 text-slate-400">Customer arranges third-party installer or self-installs</td>
                                    <td className="py-3.5 px-4 text-emerald-300 font-semibold bg-emerald-500/5 border-l border-r border-emerald-500/20">
                                        Optional turnkey installation by Oahu window AC specialists
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </section>

            {/* Professional Installation Add-on Banner */}
            <section className="py-12 px-4 bg-gradient-to-r from-slate-900 via-slate-900 to-slate-950 border-t border-b border-slate-800">
                <div className="max-w-5xl mx-auto flex flex-col md:flex-row items-center justify-between gap-8">
                    <div className="space-y-3 text-center md:text-left">
                        <span className="inline-block px-3 py-1 bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 rounded-full text-xs font-bold uppercase tracking-wider">
                            Insured Oahu Window AC Workmanship
                        </span>
                        <h3 className="text-2xl font-black text-white">
                            Need Professional Window AC Installation on Oahu?
                        </h3>
                        <p className="text-sm text-slate-300 max-w-xl">
                            Have jalousie louvers, sliding windows, or second-story height? 
                            Our specialist technicians provide custom weatherized Plexiglas louver cutouts, heavy-duty brackets, and precision vibration dampening.
                        </p>
                    </div>

                    <div className="flex flex-col sm:flex-row items-center gap-4 shrink-0">
                        <Link
                            href="/window-ac-installation"
                            className="w-full sm:w-auto px-6 py-3.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl text-sm transition-all duration-200 shadow-lg shadow-emerald-500/20 text-center flex items-center justify-center gap-2"
                        >
                            <span>Explore Installation Options</span>
                            <ChevronRight className="w-4 h-4" />
                        </Link>
                        <a
                            href="tel:808-488-1111"
                            className="w-full sm:w-auto px-5 py-3.5 bg-slate-800 hover:bg-slate-700 text-white font-semibold rounded-xl text-sm border border-slate-700 transition-colors text-center flex items-center justify-center gap-2"
                        >
                            <PhoneCall className="w-4 h-4 text-emerald-400" />
                            <span>(808) 488-1111</span>
                        </a>
                    </div>
                </div>
            </section>

            {/* Comprehensive Warehouse FAQs */}
            <section className="py-16 px-4 bg-slate-900/30">
                <div className="max-w-4xl mx-auto">
                    <div className="text-center mb-12">
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-800 border border-slate-700 text-slate-300 text-xs font-medium uppercase tracking-wider mb-2">
                            <HelpCircle className="w-3.5 h-3.5 text-emerald-400" />
                            <span>Frequently Asked Questions</span>
                        </div>
                        <h2 className="text-2xl md:text-3xl font-extrabold text-white">
                            Everything You Need to Know About Oahu Warehouse Orders
                        </h2>
                    </div>

                    <div className="space-y-4">
                        {warehouseFaqs.map((faq, idx) => (
                            <div
                                key={idx}
                                className="p-6 rounded-2xl bg-slate-900/80 border border-slate-800 hover:border-slate-700 transition-colors"
                            >
                                <h3 className="text-base md:text-lg font-bold text-white flex items-start gap-3">
                                    <span className="text-emerald-400 font-mono font-black text-sm mt-0.5">0{idx + 1}.</span>
                                    <span>{faq.q}</span>
                                </h3>
                                <p className="mt-3 text-sm text-slate-300 leading-relaxed pl-7">
                                    {faq.a}
                                </p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Warehouse Bottom Staging Banner */}
            <section className="py-12 px-4 border-t border-slate-800 bg-slate-950">
                <div className="max-w-5xl mx-auto rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950/40 p-8 md:p-12 border border-emerald-500/20 text-center relative overflow-hidden">
                    <div className="relative z-10 max-w-2xl mx-auto">
                        <MapPin className="w-10 h-10 text-emerald-400 mx-auto mb-4" />
                        <h2 className="text-2xl md:text-3xl font-black text-white">
                            Ready to Cool Your Home Tonight?
                        </h2>
                        <p className="mt-3 text-sm md:text-base text-slate-300 leading-relaxed">
                            Pick up your brand-new LG Dual Inverter or GE 26&quot; Built-In AC at our Waipahu warehouse by appointment, 
                            or select $50 flat island delivery at checkout.
                        </p>
                        <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-4">
                            <a
                                href="#warehouse-inventory"
                                className="w-full sm:w-auto px-8 py-4 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl text-sm transition-all duration-200 shadow-xl shadow-emerald-500/20"
                            >
                                Browse In-Stock Units
                            </a>
                            <a
                                href="tel:808-488-1111"
                                className="w-full sm:w-auto px-8 py-4 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl text-sm border border-slate-700 transition-colors flex items-center justify-center gap-2"
                            >
                                <PhoneCall className="w-4 h-4 text-emerald-400" />
                                <span>Speak with Warehouse: (808) 488-1111</span>
                            </a>
                        </div>
                    </div>
                </div>
                <div className="max-w-5xl mx-auto mt-8">
                    <ReviewsPavilion variant="compact" />
                <QuickEstimateCapture
                    defaultService='Waipahu Warehouse Pickup Inquiry'
                    heading='Questions on Waipahu Pickup or Oahu Installation? Request a $0 Callback'
                    contextLabel='Hub: Oahu Window AC Warehouse'
                />

                <OahuEEATAuthorityBar topicTitle="In-Stock Oahu LG & GE Window AC Warehouse Inventory & Fulfillment Guide" />
                </div>
            </section>
        </main>
    );
}
