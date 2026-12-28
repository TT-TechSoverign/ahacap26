'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useCart } from '../context/CartContext';
import { Warehouse, ShieldCheck, Leaf, ArrowRight, ShoppingCart, Check, Zap, Sparkles, SlidersHorizontal, Lock, Loader2, Calendar, Phone, X } from 'lucide-react';
import { generateProductSlug, isCampaignActive } from '@/lib/utils';
import { Product } from '../types/inventory';
import { startExpressPickupCheckout } from '@/lib/express-pickup';
import { useLiveInventorySummary } from '@/lib/use-live-inventory';
import { getProductImages } from '@/lib/product-images';
import { PRODUCT_IDENTIFIERS } from '@/lib/product-identifiers';
import { trackAbCtaClick, useAbVariant } from '@/lib/ab-testing';
import { buildGa4EcommerceItem, trackEcommerceEvent, trackFunnelEvent, appendLeadAttribution } from '@/lib/tracking';

type FeaturedTabId = 'bestsellers' | 'dual_inverter' | 'bedroom_115v' | 'large_wall';

interface TabConfig {
    id: FeaturedTabId;
    label: string;
    shortLabel: string;
    title: string;
    subtitle: string;
    ctaText: (count: number) => string;
    ctaHref: string;
    priorityIds: number[];
    filterFn: (p: Product) => boolean;
}

const FEATURED_TABS: TabConfig[] = [
    {
        id: 'bestsellers',
        label: 'Top In-Stock Bestsellers',
        shortLabel: 'Bestsellers',
        title: 'Featured Oahu In-Stock Bestsellers',
        subtitle:
            'Our most-requested in-stock Waipahu units across LG Dual Inverter ($45 Rebate), LG Standard ($395+), and GE Thru-The-Wall series—ready for same-day pickup or $50 flat-rate delivery.',
        ctaText: (count) => `Explore All ${count} In-Stock Models`,
        ctaHref: '/shop',
        // Curated proven in-stock sellers: 6k Dual Inverter ($560), 14k 115V Dual Inverter ($785, 42 in stock), 10k Dual Inverter ($650), 8k Standard Value ($395)
        priorityIds: [1, 5, 3, 11, 6, 7, 15, 12, 8, 9, 13, 4],
        filterFn: () => true,
    },
    {
        id: 'dual_inverter',
        label: 'LG Dual Inverter ($45 Rebate)',
        shortLabel: 'Dual Inverter',
        title: 'In-Stock LG Dual Inverter Units ($45 Rebate)',
        subtitle:
            'Whisper-quiet 44dB variable-speed Dual Inverter units in stock at our Waipahu warehouse. Every model in this view qualifies for the $45 Hawaii Energy cash rebate (official rebate PDF included).',
        ctaText: () => 'Shop All LG Dual Inverters',
        ctaHref: '/shop/lg-dual-inverter-guide',
        priorityIds: [1, 5, 3, 6, 7, 4],
        filterFn: (p) => p.subcategory === 'dual_inverter',
    },
    {
        id: 'bedroom_115v',
        label: 'Bedrooms & 115V Plug (6k–12k)',
        shortLabel: 'Bedrooms (115V)',
        title: 'In-Stock Bedroom & Standard 115V Window ACs',
        subtitle:
            'Plug-and-play 115V / 15A units (6,000–12,000 BTU) engineered for Oahu bedrooms, studios, and home offices—zero 230V electrical rewiring required.',
        ctaText: () => 'View All Bedroom & 115V Units',
        ctaHref: '/small-room-window-ac-6000-8000-btu',
        priorityIds: [1, 11, 3, 4, 8, 12, 13, 15],
        filterFn: (p) => (p.btu || 0) <= 12000 && Boolean(p.voltage?.includes('115V')),
    },
    {
        id: 'large_wall',
        label: 'Large Room & 26" Wall Units',
        shortLabel: 'Large & 26" Wall',
        title: 'In-Stock Large Room (14k–23.5k BTU) & 26" Wall Units',
        subtitle:
            'High-capacity cooling for open Oahu living rooms plus true 26" built-in replacements (GE AJCQ & LG Universal Fit Cool+Heat) for Honolulu condos and townhomes.',
        ctaText: () => 'View Large Room & 26" Wall Catalog',
        ctaHref: '/shop/large-room-window-ac-oahu',
        priorityIds: [5, 6, 7, 15, 9, 13, 8],
        filterFn: (p) =>
            (p.btu || 0) >= 14000 ||
            p.subcategory === 'ge' ||
            p.subcategory === 'universal_fit',
    },
];

function formatSeriesBadge(product: Product): string {
    switch (product.subcategory) {
        case 'dual_inverter':
            return 'LG DUAL INVERTER';
        case 'base':
            return 'LG STANDARD SERIES';
        case 'universal_fit':
            return 'LG UNIVERSAL FIT • COOL + HEAT';
        case 'ge':
            return 'GE BUILT-IN • 26" SLEEVE';
        default:
            return 'WINDOW AC';
    }
}

export function HomeFeaturedInventory() {
    const { items: cartItems, addToCart, openCart, syncInventory } = useCart();
    const [addedId, setAddedId] = useState<number | null>(null);
    const [expressLoadingId, setExpressLoadingId] = useState<number | null>(null);
    const [expressError, setExpressError] = useState<{ id: number; message: string } | null>(null);
    const [activeTab, setActiveTab] = useState<FeaturedTabId>('bestsellers');
    const [holdTargetUnit, setHoldTargetUnit] = useState<Product | null>(null);
    const [holdMode, setHoldMode] = useState<'pickup' | 'install'>('pickup');
    const [holdName, setHoldName] = useState('');
    const [holdPhone, setHoldPhone] = useState('');
    const [holdHoneypot, setHoldHoneypot] = useState('');
    const [holdSubmitting, setHoldSubmitting] = useState(false);
    const [holdError, setHoldError] = useState('');
    const [holdSubmittedId, setHoldSubmittedId] = useState<number | null>(null);
    const isPromo = isCampaignActive();

    const {
        acModels,
        inStockAcProducts,
        inStockAcCount,
        totalPhysicalAcUnits,
        minPrice,
        maxPrice,
    } = useLiveInventorySummary();

    const currentTabConfig = useMemo(
        () => FEATURED_TABS.find((t) => t.id === activeTab) || FEATURED_TABS[0],
        [activeTab]
    );

    // Strictly select up to 4 IN-STOCK cooling units matching the active tab in priority order
    const displayedUnits = useMemo(() => {
        const matchingInStock = inStockAcProducts.filter(currentTabConfig.filterFn);
        const byId = new Map<number, Product>(matchingInStock.map((p) => [p.id, p]));
        const selected: Product[] = [];
        const usedIds = new Set<number>();

        for (const id of currentTabConfig.priorityIds) {
            const match = byId.get(id);
            if (match && match.stock > 0 && (match.btu || 0) > 0) {
                selected.push(match);
                usedIds.add(match.id);
                if (selected.length === 4) break;
            }
        }

        if (selected.length < 4) {
            for (const item of matchingInStock) {
                if (!usedIds.has(item.id) && item.stock > 0 && (item.btu || 0) > 0) {
                    selected.push(item);
                    usedIds.add(item.id);
                    if (selected.length === 4) break;
                }
            }
        }

        return selected;
    }, [inStockAcProducts, currentTabConfig]);

    const resolveHomeActivePrice = (p: Product) =>
        isPromo && p.promo_price && p.promo_price > 0 && p.promo_price < p.price ? p.promo_price : p.price;
    const cardAbVariant = useAbVariant('exp_card_express_cta');
    const fulfillAbVariant = useAbVariant('exp_quickshop_fulfillment');
    const [homeFulfillment, setHomeFulfillment] = useState<'pickup' | 'delivery'>('pickup');
    const [homeQty, setHomeQty] = useState<number>(1);

    const handleQuickAdd = (product: Product, e: React.MouseEvent) => {
        e.preventDefault();
        if (product.stock <= 0) return;
        const clampedQty = Math.max(1, Math.min(homeQty, product.stock));
        const activePrice = resolveHomeActivePrice(product);
        trackFunnelEvent('add_to_cart_home_featured', {
            product_id: product.id,
            product_name: product.name,
            price: activePrice,
            quantity: clampedQty,
            category_tab: activeTab,
            fulfillment: homeFulfillment,
        });
        addToCart(
            {
                ...product,
                price: activePrice,
                image_url: getProductImages(product.id)[0] || product.image_url,
            },
            { quantity: clampedQty, fulfillmentMode: homeFulfillment }
        );
        setAddedId(product.id);
        openCart();
        setTimeout(() => setAddedId(null), 2500);
    };

    useEffect(() => {
        if (typeof window === 'undefined') return;
        const onPageShow = () => setExpressLoadingId(null);
        window.addEventListener('pageshow', onPageShow);
        return () => window.removeEventListener('pageshow', onPageShow);
    }, []);

    const handleExpressPickup = async (product: Product, e: React.MouseEvent) => {
        e.preventDefault();
        if (product.stock <= 0 || expressLoadingId !== null) return;
        const clampedQty = Math.max(1, Math.min(homeQty, product.stock));
        trackAbCtaClick('exp_card_express_cta', cardAbVariant, `home_featured_express_${homeFulfillment}`);
        trackAbCtaClick('exp_quickshop_fulfillment', fulfillAbVariant, `home_featured_express_${homeFulfillment}`);
        const activePrice = resolveHomeActivePrice(product);
        setExpressLoadingId(product.id);
        setExpressError(null);
        try {
            await startExpressPickupCheckout({
                product,
                activePrice,
                quantity: clampedQty,
                cartItems,
                addToCart,
                syncInventory,
                fulfillmentMode: homeFulfillment,
            });
        } catch (err: any) {
            setExpressError({
                id: product.id,
                message: err?.message || 'Unable to start Express Checkout. Tap Cart / Delivery or call (808) 488-1111.',
            });
            setExpressLoadingId(null);
        }
    };

    return (
        <section id="in-stock-waipahu-models" className="scroll-mt-28 md:scroll-mt-48 relative py-16 px-4 bg-slate-950/80 border-t border-slate-800/80">
            {/* Subtle island ambient gradient */}
            <div className="absolute inset-0 bg-gradient-to-b from-primary/5 via-transparent to-transparent pointer-events-none" />

            <div className="max-w-7xl mx-auto relative z-10">
                {/* Crawlable Google SERP Quick-Jump Sitelink Anchor Bar */}
                <nav aria-label="Homepage Quick Jump" className="flex flex-wrap items-center gap-2 pb-5 mb-6 border-b border-white/10 text-[11px] font-mono">
                    <span className="text-slate-400 uppercase font-bold tracking-wider mr-1">Jump To:</span>
                    <a href="#in-stock-waipahu-models" className="px-2.5 py-1 rounded-lg bg-slate-900/90 hover:bg-primary/15 border border-white/10 text-cyan-400 hover:text-cyan-300 transition-colors">
                        In-Stock Waipahu Units (${minPrice}–${maxPrice.toLocaleString()})
                    </a>
                    <a href="#oahu-window-ac-comparison-table" className="px-2.5 py-1 rounded-lg bg-slate-900/90 hover:bg-primary/15 border border-white/10 text-cyan-400 hover:text-cyan-300 transition-colors">
                        Oahu Price &amp; BTU Spec Table
                    </a>
                    <a href="#oahu-window-ac-directory" className="px-2.5 py-1 rounded-lg bg-slate-900/90 hover:bg-primary/15 border border-white/10 text-cyan-400 hover:text-cyan-300 transition-colors">
                        Complete Oahu AC Directory
                    </a>
                    <a href="#quick-estimate" className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 hover:text-emerald-200 font-bold transition-colors">
                        $0 Free Estimate Form
                    </a>
                </nav>

                {/* Header */}
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
                    <div className="space-y-3">
                        <div className="inline-flex flex-wrap items-center gap-2 px-3.5 py-1 bg-emerald-500/10 border border-emerald-500/30 rounded-full text-emerald-400 font-mono text-[11px] font-bold uppercase tracking-wider">
                            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                            <span>
                                Waipahu Warehouse Live: {inStockAcCount} AC Models ({totalPhysicalAcUnits} Units) In Stock • ${minPrice}–${maxPrice.toLocaleString()}
                            </span>
                        </div>
                        <h2 className="text-2xl sm:text-3xl lg:text-4xl font-header font-black text-white uppercase tracking-tight">
                            {currentTabConfig.title}
                        </h2>
                        <p className="font-sans text-sm sm:text-base text-slate-300 max-w-3xl">
                            {currentTabConfig.subtitle}
                        </p>
                    </div>

                    <Link
                        href={currentTabConfig.ctaHref}
                        className="inline-flex items-center gap-2 self-start lg:self-auto px-5 py-3 bg-primary/10 hover:bg-primary/20 border border-primary/30 hover:border-primary/60 text-primary font-header font-bold text-xs uppercase tracking-wider rounded-xl transition-all group shrink-0"
                    >
                        <span>{currentTabConfig.ctaText(inStockAcCount)}</span>
                        <ArrowRight className="size-4 group-hover:translate-x-1 transition-transform" />
                    </Link>
                </div>

                {/* Dynamic Category / Room-Size Filter Tabs (Swipeable on Mobile, Centered/Left on Desktop) */}
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-4 mb-6 border-b border-white/10">
                    <span className="hidden md:inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-slate-400 mr-1 shrink-0">
                        <SlidersHorizontal className="size-3.5 text-cyan-400" />
                        Filter View:
                    </span>
                    {FEATURED_TABS.map((tab) => {
                        const isActive = activeTab === tab.id;
                        const matchingCount = inStockAcProducts.filter(tab.filterFn).length;
                        return (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setActiveTab(tab.id)}
                                className={`min-h-[44px] px-4 py-2 rounded-xl font-header font-bold text-xs uppercase tracking-wider transition-all shrink-0 flex items-center gap-2 border ${
                                    isActive
                                        ? 'bg-cyan-500 text-slate-950 border-cyan-400 shadow-[0_0_20px_rgba(6,182,212,0.3)]'
                                        : 'bg-slate-900/80 hover:bg-slate-800 text-slate-300 border-white/10 hover:border-cyan-500/40'
                                }`}
                            >
                                <span className="sm:hidden">{tab.shortLabel}</span>
                                <span className="hidden sm:inline">{tab.label}</span>
                                <span
                                    className={`px-1.5 py-0.5 rounded-md font-mono text-[10px] font-bold ${
                                        isActive
                                            ? 'bg-slate-950/20 text-slate-950'
                                            : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/20'
                                    }`}
                                >
                                    {matchingCount} In Stock
                                </span>
                            </button>
                        );
                    })}
                </div>

                {/* Fulfillment Mode Toggle (Synced to Express Checkout & Cart) */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 -mt-2 mb-5">
                    <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-900 border border-white/10 text-[10px] font-header font-black uppercase tracking-wider sm:w-auto">
                        <button
                            type="button"
                            aria-pressed={homeFulfillment === 'pickup'}
                            onClick={() => {
                                setHomeFulfillment('pickup');
                                trackAbCtaClick('exp_quickshop_fulfillment', fulfillAbVariant, 'home_toggle_pickup');
                            }}
                            className={`py-1.5 px-3 rounded-lg transition-colors ${homeFulfillment === 'pickup' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'}`}
                        >
                            Free Waipahu Pickup ($0)
                        </button>
                        <button
                            type="button"
                            aria-pressed={homeFulfillment === 'delivery'}
                            onClick={() => {
                                setHomeFulfillment('delivery');
                                trackAbCtaClick('exp_quickshop_fulfillment', fulfillAbVariant, 'home_toggle_delivery');
                            }}
                            className={`py-1.5 px-3 rounded-lg transition-colors ${homeFulfillment === 'delivery' ? 'bg-cyan-400 text-slate-950' : 'text-slate-400 hover:text-white'}`}
                        >
                            +$50 Oahu Delivery
                        </button>
                    </div>
                    <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-900 border border-white/10 text-[10px] font-mono w-fit">
                        <span className="px-2 text-slate-400 font-bold uppercase">Qty:</span>
                        {[1, 2, 3].map((q) => (
                            <button
                                key={q}
                                type="button"
                                aria-pressed={homeQty === q}
                                onClick={() => setHomeQty(q)}
                                className={`px-2.5 py-1 rounded-lg font-black transition-colors ${homeQty === q ? 'bg-primary text-slate-950' : 'text-slate-300 hover:text-white'}`}
                            >
                                {q}
                            </button>
                        ))}
                    </div>
                    <span className="text-[10px] font-mono text-slate-400">
                        Covers 21 Oahu communities &bull; + 4.712% HI GET{homeQty >= 2 && homeFulfillment === 'delivery' ? ' • 1 Flat $50 Delivery' : ''}
                    </span>
                </div>

                {/* 4-Card Responsive Grid (Strictly In-Stock Units Only) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                    {displayedUnits.map((product) => {
                        const slug = generateProductSlug(product.id, product.name);
                        const activeUnitPrice = resolveHomeActivePrice(product);
                        const isLgInverter = product.subcategory === 'dual_inverter';
                        const isGeBuiltIn = product.subcategory === 'ge';
                        const isUniversalHeat = product.subcategory === 'universal_fit';
                        const isAdded = addedId === product.id;
                        const primaryPhoto = getProductImages(product.id)[0] || product.image_url;
                        const specTagline =
                            product.performance_specs ||
                            PRODUCT_IDENTIFIERS[product.id]?.catalystBadge ||
                            'Factory-Sealed Waipahu Inventory';

                        return (
                            <div
                                key={product.id}
                                className="group relative bg-slate-900/70 border border-white/10 hover:border-primary/40 rounded-3xl p-5 flex flex-col justify-between transition-all duration-300 hover:shadow-[0_0_30px_rgba(0,174,239,0.15)] hover:-translate-y-1 backdrop-blur-md"
                            >
                                {/* Top Badges */}
                                <div className="space-y-2 mb-3">
                                    <div className="flex items-center justify-between gap-2">
                                        {product.stock <= 6 ? (
                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-amber-500/15 border border-amber-500/35 text-amber-300 font-mono text-[10px] font-bold rounded-full">
                                                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                                                Only {product.stock} Left Waipahu
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-mono text-[10px] font-bold rounded-full">
                                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                                                {product.stock} In Stock Waipahu
                                            </span>
                                        )}
                                        <span className="inline-flex items-center gap-1 text-[11px] font-mono text-cyan-400 bg-cyan-950/40 px-2 py-0.5 rounded border border-cyan-800/40">
                                            {product.voltage?.split('/')[0]?.trim() || '115V'}
                                        </span>
                                    </div>

                                    {(isLgInverter || product.id === 15) ? (
                                        <div className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-950/60 border border-emerald-500/30 text-emerald-300 text-[10px] font-semibold rounded-md">
                                            <Leaf className="size-3 text-emerald-400 shrink-0" />
                                            <span>$45 Hawaii Energy Rebate</span>
                                        </div>
                                    ) : isGeBuiltIn ? (
                                        <div className="inline-flex items-center gap-1 px-2 py-0.5 bg-cyan-950/60 border border-cyan-500/30 text-cyan-300 text-[10px] font-semibold rounded-md">
                                            <ShieldCheck className="size-3 text-cyan-400 shrink-0" />
                                            <span>True 26&quot; Wall Fit • 2-Yr Full Warranty</span>
                                        </div>
                                    ) : isUniversalHeat ? (
                                        <div className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-950/60 border border-amber-500/30 text-amber-300 text-[10px] font-semibold rounded-md">
                                            <Sparkles className="size-3 text-amber-400 shrink-0" />
                                            <span>Dual-Climate Cool + Heat • 26&quot; Fit</span>
                                        </div>
                                    ) : (
                                        <div className="inline-flex items-center gap-1 px-2 py-0.5 bg-slate-800/80 border border-white/10 text-slate-300 text-[10px] font-semibold rounded-md">
                                            <Warehouse className="size-3 text-cyan-400 shrink-0" />
                                            <span>Gold Fin™ Anti-Corrosion • 115V Plug</span>
                                        </div>
                                    )}
                                </div>

                                {/* Product Image */}
                                <Link
                                    href={`/shop/${slug}`}
                                    prefetch={false}
                                    onClick={() => {
                                        trackEcommerceEvent('select_item', {
                                            item_list_id: `home_featured_${activeTab}`,
                                            item_list_name: `Homepage Featured: ${currentTabConfig.shortLabel}`,
                                            items: [buildGa4EcommerceItem(product, 1, 0, activeUnitPrice)],
                                        });
                                    }}
                                    className="block relative aspect-[16/10] w-full rounded-2xl overflow-hidden bg-slate-950/60 border border-white/5 mb-4 group-hover:border-primary/20 transition-colors"
                                >
                                    <Image
                                        src={primaryPhoto}
                                        alt={product.name}
                                        fill
                                        sizes="(max-width: 640px) 85vw, (max-width: 1024px) 45vw, 280px"
                                        quality={70}
                                        className="object-contain p-3 group-hover:scale-105 transition-transform duration-500"
                                        unoptimized={primaryPhoto.endsWith('.svg')}
                                    />
                                </Link>

                                {/* Product Info */}
                                <div className="space-y-3 flex-1 flex flex-col justify-between">
                                    <div>
                                        <div className="text-[10px] font-mono uppercase text-cyan-400/90 font-semibold tracking-wider">
                                            {product.btu?.toLocaleString()} BTU • {formatSeriesBadge(product)}
                                        </div>
                                        <Link href={`/shop/${slug}`} prefetch={false} className="hover:text-primary transition-colors">
                                            <h3 className="font-header font-black text-white text-base leading-snug line-clamp-2 mt-1">
                                                {product.name}
                                            </h3>
                                        </Link>
                                    </div>

                                    {/* Dual-Sizing Island Architecture Badge */}
                                    <div className="bg-slate-950/70 border border-white/5 rounded-xl p-2.5 space-y-1 text-[11px]">
                                        <div className="flex items-center justify-between text-slate-400">
                                            <span>AHAM Certified:</span>
                                            <span className="font-semibold text-slate-200">{product.coverage_aham}</span>
                                        </div>
                                        <div className="flex items-center justify-between text-cyan-300 font-semibold border-t border-white/5 pt-1">
                                            <span className="flex items-center gap-1">
                                                <Zap className="size-3 text-cyan-400" />
                                                <span>Island Calibrated™:</span>
                                            </span>
                                            <span className="text-cyan-200">{product.coverage_oahu}</span>
                                        </div>
                                    </div>

                                    {/* Pricing & Key Spec */}
                                    <div className="pt-2 border-t border-white/5">
                                        <div className="flex items-baseline justify-between mb-1">
                                            <div>
                                                <span className="text-xl font-header font-black text-white">
                                                    ${activeUnitPrice.toLocaleString()}
                                                </span>
                                                {(isLgInverter || product.id === 15) ? (
                                                    <span className="text-[10px] font-mono font-bold text-emerald-400 ml-1.5">
                                                        (${(activeUnitPrice - 45).toLocaleString()} net)
                                                    </span>
                                                ) : (
                                                    <span className="text-[10px] text-slate-400 ml-1.5">+ 4.712% GET</span>
                                                )}
                                            </div>
                                            {product.ceer_rating && product.ceer_rating !== 'N/A' && (
                                                <span className="text-[10px] font-mono text-emerald-400 bg-emerald-950/40 px-2 py-0.5 rounded border border-emerald-800/40">
                                                    CEER {product.ceer_rating}
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-[11px] text-slate-300 line-clamp-1" title={specTagline}>
                                            {specTagline}
                                        </p>
                                    </div>

                                    {/* Action Buttons */}
                                    <div className="space-y-2 pt-2">
                                        {expressError?.id === product.id && (
                                            <div role="alert" className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/30 text-[10px] text-rose-300 text-center">
                                                {expressError.message}
                                            </div>
                                        )}
                                        <button
                                            type="button"
                                            onClick={(e) => handleExpressPickup(product, e)}
                                            disabled={expressLoadingId !== null}
                                            className="w-full py-2.5 px-3 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-slate-950 font-header font-black text-xs uppercase tracking-wider rounded-xl transition-all flex items-center justify-center gap-1.5 shadow-md shadow-emerald-500/20 active:scale-[0.98] disabled:opacity-60"
                                        >
                                            {expressLoadingId === product.id ? (
                                                <>
                                                    <Loader2 className="size-3.5 animate-spin shrink-0" />
                                                    <span>Opening Checkout...</span>
                                                </>
                                            ) : (
                                                <>
                                                    <Lock className="size-3.5 shrink-0" />
                                                    <span>
                                                        {homeFulfillment === 'delivery'
                                                            ? `Order ${Math.min(homeQty, product.stock) > 1 ? `${Math.min(homeQty, product.stock)}x ` : ''}+$50 Delivery — $${(resolveHomeActivePrice(product) * Math.min(homeQty, product.stock)).toLocaleString()}`
                                                            : cardAbVariant === 'B'
                                                                ? `Pickup ${Math.min(homeQty, product.stock) > 1 ? `${Math.min(homeQty, product.stock)}x ` : ''}Waipahu — $${(resolveHomeActivePrice(product) * Math.min(homeQty, product.stock)).toLocaleString()}`
                                                                : Math.min(homeQty, product.stock) > 1
                                                                ? `Express Pickup (${Math.min(homeQty, product.stock)}) ($0)`
                                                                : 'Express Pickup ($0)'}
                                                    </span>
                                                </>
                                            )}
                                        </button>
                                        <div className="grid grid-cols-2 gap-2">
                                            <button
                                                type="button"
                                                onClick={(e) => handleQuickAdd(product, e)}
                                                className={`px-2.5 py-2 font-header font-bold text-[11px] uppercase tracking-wider rounded-xl transition-all flex items-center justify-center gap-1 border ${
                                                    isAdded
                                                        ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                                                        : 'bg-primary/15 hover:bg-primary/25 border-primary/40 text-cyan-200'
                                                }`}
                                            >
                                                {isAdded ? (
                                                    <>
                                                        <Check className="size-3" />
                                                        <span>Added!</span>
                                                    </>
                                                ) : (
                                                    <>
                                                        <ShoppingCart className="size-3 shrink-0" />
                                                        <span>Cart / $50 Delivery</span>
                                                    </>
                                                )}
                                            </button>
                                            <Link
                                                href={`/shop/${slug}`}
                                                prefetch={false}
                                                className="px-2.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-header font-bold text-[11px] uppercase tracking-wider rounded-xl transition-colors text-center border border-white/10 flex items-center justify-center"
                                            >
                                                3D Fit &amp; Specs
                                            </Link>
                                        </div>
                                    </div>
                                        <a
                                            href="#quick-estimate"
                                            onClick={(e) => {
                                                e.preventDefault();
                                                setHoldError('');
                                                if (holdTargetUnit?.id === product.id) {
                                                    setHoldTargetUnit(null);
                                                    return;
                                                }
                                                setHoldSubmittedId(null);
                                                setHoldMode('pickup');
                                                setHoldTargetUnit(product);
                                                window.dispatchEvent(
                                                    new CustomEvent('ahac:prefill-estimate', {
                                                        detail: {
                                                            service: isGeBuiltIn ? '26" Thru-The-Wall AC Replacement' : 'Window AC Installation',
                                                            btu: product.btu,
                                                            notes: `Quote request for ${product.name} ($${activeUnitPrice.toLocaleString()})`,
                                                        },
                                                    })
                                                );
                                                window.setTimeout(() => {
                                                    const cardEl = document.getElementById(`home-card-hold-${product.id}`);
                                                    const el =
                                                        cardEl && cardEl.offsetParent !== null
                                                            ? cardEl
                                                            : document.getElementById('home-featured-inline-hold-bar');
                                                    el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                                                    window.setTimeout(() => {
                                                        el?.querySelector<HTMLInputElement>('input[name="full_name"]')?.focus({ preventScroll: true });
                                                    }, 200);
                                                }, 60);
                                            }}
                                            className="mt-1.5 w-full min-h-[38px] py-2 px-2.5 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 text-cyan-200 font-header font-bold text-[10px] uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors"
                                        >
                                            <Calendar className="size-3 text-cyan-400 shrink-0" />
                                            <span>{holdTargetUnit?.id === product.id ? 'Close Hold / Quote Form' : 'Hold Unit / $0 Install Est.'}</span>
                                        </a>
                                        {holdTargetUnit?.id === product.id && (
                                            <div id={`home-card-hold-${product.id}`} className="lg:hidden mt-2.5 p-3 rounded-2xl bg-slate-950/95 border border-cyan-500/40 shadow-xl space-y-2 text-left">
                                                <div className="grid grid-cols-2 gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => setHoldMode('pickup')}
                                                        className={`py-1.5 px-2 rounded-lg text-[10px] font-header font-bold uppercase border transition-all ${
                                                            holdMode === 'pickup'
                                                                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                                                                : 'bg-slate-900 border-white/10 text-slate-400 hover:text-white'
                                                        }`}
                                                    >
                                                        Hold Pickup ($0)
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setHoldMode('install')}
                                                        className={`py-1.5 px-2 rounded-lg text-[10px] font-header font-bold uppercase border transition-all ${
                                                            holdMode === 'install'
                                                                ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                                                                : 'bg-slate-900 border-white/10 text-slate-400 hover:text-white'
                                                        }`}
                                                    >
                                                        Unit + Install ($0)
                                                    </button>
                                                </div>
                                                {holdSubmittedId === product.id ? (
                                                    <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-[11px] text-emerald-200">
                                                        <strong className="text-white">Request Received!</strong> Waipahu dispatch will call you shortly • <a href="tel:8084881111" className="underline font-mono font-bold text-cyan-300">(808) 488-1111</a>
                                                    </div>
                                                ) : (
                                                    <form
                                                        onSubmit={async (ev) => {
                                                            ev.preventDefault();
                                                            setHoldError('');
                                                            if (holdPhone.replace(/\D/g, '').length < 7) {
                                                                setHoldError('Enter a valid 7- to 10-digit phone number or call (808) 488-1111.');
                                                                return;
                                                            }
                                                            setHoldSubmitting(true);
                                                            try {
                                                                const svc = holdMode === 'pickup'
                                                                    ? 'Waipahu Warehouse Pickup Inquiry'
                                                                    : (product.subcategory === 'ge' || product.subcategory === 'casement')
                                                                    ? '26" Thru-The-Wall AC Replacement'
                                                                    : 'Window AC Installation';
                                                                const rawNotes = holdMode === 'pickup'
                                                                    ? `Homepage Pickup Hold ($0 Upfront) for ${product.name} ($${activeUnitPrice.toLocaleString()})`
                                                                    : `Homepage Unit + Oahu Installation $0 Estimate for ${product.name} ($${activeUnitPrice.toLocaleString()})`;
                                                                const res = await fetch('/api/v1/leads/', {
                                                                    method: 'POST',
                                                                    headers: { 'Content-Type': 'application/json' },
                                                                    body: JSON.stringify({
                                                                        full_name: holdName.trim() || 'Oahu Homeowner',
                                                                        phone: holdPhone.trim(),
                                                                        city: holdMode === 'pickup' ? 'Waipahu' : 'Oahu',
                                                                        service_type: svc,
                                                                        notes: appendLeadAttribution(rawNotes),
                                                                        ahac_fax_ext_confirm: holdHoneypot,
                                                                    }),
                                                                });
                                                                if (!res.ok) {
                                                                    const errJson = await res.json().catch(() => null);
                                                                    throw new Error(
                                                                        typeof errJson?.detail === 'string'
                                                                            ? errJson.detail
                                                                            : Array.isArray(errJson?.detail)
                                                                              ? 'Please enter a valid 7- to 10-digit phone number or call (808) 488-1111.'
                                                                              : 'Unable to send request right now.'
                                                                    );
                                                                }
                                                                trackFunnelEvent('generate_lead', {
                                                                    source: 'home_featured_inline_hold',
                                                                    mode: holdMode,
                                                                    product_id: product.id,
                                                                });
                                                                setHoldSubmittedId(product.id);
                                                            } catch (err: any) {
                                                                setHoldError(err?.message || 'Connection error — call (808) 488-1111.');
                                                            } finally {
                                                                setHoldSubmitting(false);
                                                            }
                                                        }}
                                                        className="space-y-1.5"
                                                    >
                                                        <input
                                                            type="text"
                                                            name="full_name"
                                                            autoComplete="name"
                                                            required
                                                            placeholder="Your Name *"
                                                            value={holdName}
                                                            onChange={(e) => setHoldName(e.target.value)}
                                                            className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/15 text-white text-base focus:border-cyan-400 focus:outline-none"
                                                        />
                                                        <input
                                                            type="tel"
                                                            name="phone"
                                                            autoComplete="tel"
                                                            inputMode="tel"
                                                            required
                                                            placeholder="Phone (808 or US Mobile) *"
                                                            value={holdPhone}
                                                            onChange={(e) => setHoldPhone(e.target.value)}
                                                            className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/15 text-white text-base focus:border-cyan-400 focus:outline-none"
                                                        />
                                                        <button
                                                            type="submit"
                                                            disabled={holdSubmitting}
                                                            className="w-full py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-header font-black uppercase text-xs tracking-wider flex items-center justify-center gap-1.5 disabled:opacity-60"
                                                        >
                                                            {holdSubmitting ? <Loader2 className="size-3.5 animate-spin" /> : <Phone className="size-3.5" />}
                                                            <span>{holdSubmitting ? 'Sending...' : holdMode === 'pickup' ? 'Request $0 Hold' : 'Request $0 Est.'}</span>
                                                        </button>
                                                        {holdError && (
                                                            <div role="alert" className="p-2 rounded-xl bg-red-500/15 border border-red-500/35 text-red-200 text-[11px]">
                                                                {holdError} <a href="tel:8084881111" className="underline font-bold text-white">(808) 488-1111</a>
                                                            </div>
                                                        )}
                                                    </form>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {/* Inline Zero-Scroll 2-Field Hold / $0 Install Callback Bar on Homepage (Desktop Full-Width Row) */}
                    {holdTargetUnit && (
                        <div id="home-featured-inline-hold-bar" className="hidden lg:block mt-4 p-4 rounded-2xl bg-slate-900/95 border border-cyan-500/40 shadow-xl space-y-3 text-left">
                            <div className="flex items-center justify-between gap-2">
                                <div className="text-xs font-header font-black uppercase tracking-wider text-white">
                                    {holdMode === 'pickup'
                                        ? `Hold ${holdTargetUnit.name} ($${resolveHomeActivePrice(holdTargetUnit).toLocaleString()}) • $0 Upfront`
                                        : `Request $0 Install Estimate for ${holdTargetUnit.name} ($${resolveHomeActivePrice(holdTargetUnit).toLocaleString()})`}
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setHoldTargetUnit(null)}
                                    className="p-1 rounded-lg text-slate-400 hover:text-white"
                                    aria-label="Close homepage hold callback bar"
                                >
                                    <X className="size-4" />
                                </button>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                <button
                                    type="button"
                                    onClick={() => setHoldMode('pickup')}
                                    className={`py-2 px-2.5 rounded-xl text-[10px] font-header font-bold uppercase border transition-all ${
                                        holdMode === 'pickup'
                                            ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                                            : 'bg-slate-950 border-white/10 text-slate-400 hover:text-white'
                                    }`}
                                >
                                    Hold for Waipahu Pickup ($0)
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setHoldMode('install')}
                                    className={`py-2 px-2.5 rounded-xl text-[10px] font-header font-bold uppercase border transition-all ${
                                        holdMode === 'install'
                                            ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                                            : 'bg-slate-950 border-white/10 text-slate-400 hover:text-white'
                                    }`}
                                >
                                    Unit + Oahu Install ($0 Est.)
                                </button>
                            </div>
                            {holdSubmittedId === holdTargetUnit.id ? (
                                <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-xs text-emerald-200 flex items-center justify-between gap-2">
                                    <span>
                                        <strong className="text-white">Request Received!</strong> Waipahu dispatch will call you shortly to confirm your {holdMode === 'pickup' ? 'pickup hold' : '$0 in-home estimate'}.
                                    </span>
                                    <a href="tel:8084881111" className="font-mono font-bold text-cyan-300 underline shrink-0">(808) 488-1111</a>
                                </div>
                            ) : (
                                <form
                                    onSubmit={async (e) => {
                                        e.preventDefault();
                                        setHoldError('');
                                        if (holdPhone.replace(/\D/g, '').length < 7) {
                                            setHoldError('Please enter a valid 7- to 10-digit phone number or call (808) 488-1111.');
                                            return;
                                        }
                                        setHoldSubmitting(true);
                                        try {
                                            const svc = holdMode === 'pickup'
                                                ? 'Waipahu Warehouse Pickup Inquiry'
                                                : (holdTargetUnit.subcategory === 'ge' || holdTargetUnit.subcategory === 'casement')
                                                ? '26" Thru-The-Wall AC Replacement'
                                                : 'Window AC Installation';
                                            const rawNotes = holdMode === 'pickup'
                                                ? `Homepage Pickup Hold ($0 Upfront) for ${holdTargetUnit.name} ($${resolveHomeActivePrice(holdTargetUnit).toLocaleString()})`
                                                : `Homepage Unit + Oahu Installation $0 Estimate for ${holdTargetUnit.name} ($${resolveHomeActivePrice(holdTargetUnit).toLocaleString()})`;
                                            const res = await fetch('/api/v1/leads/', {
                                                method: 'POST',
                                                headers: { 'Content-Type': 'application/json' },
                                                body: JSON.stringify({
                                                    full_name: holdName.trim() || 'Oahu Homeowner',
                                                    phone: holdPhone.trim(),
                                                    city: holdMode === 'pickup' ? 'Waipahu' : 'Oahu',
                                                    service_type: svc,
                                                    notes: appendLeadAttribution(rawNotes),
                                                    ahac_fax_ext_confirm: holdHoneypot,
                                                }),
                                            });
                                            if (!res.ok) {
                                                const errJson = await res.json().catch(() => null);
                                                throw new Error(
                                                    typeof errJson?.detail === 'string'
                                                        ? errJson.detail
                                                        : Array.isArray(errJson?.detail)
                                                          ? 'Please enter a valid 7- to 10-digit phone number or call (808) 488-1111.'
                                                          : 'Unable to send request right now.'
                                                );
                                            }
                                            trackFunnelEvent('generate_lead', {
                                                source: 'home_featured_inline_hold',
                                                mode: holdMode,
                                                product_id: holdTargetUnit.id,
                                            });
                                            setHoldSubmittedId(holdTargetUnit.id);
                                        } catch (err: any) {
                                            setHoldError(err?.message || 'Connection error — please call Waipahu dispatch at (808) 488-1111.');
                                        } finally {
                                            setHoldSubmitting(false);
                                        }
                                    }}
                                    className="space-y-2"
                                >
                                    <input
                                        type="text"
                                        name="ahac_fax_ext_confirm"
                                        value={holdHoneypot}
                                        onChange={(e) => setHoldHoneypot(e.target.value)}
                                        tabIndex={-1}
                                        autoComplete="new-password"
                                        aria-hidden="true"
                                        className="hidden"
                                    />
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                        <input
                                            type="text"
                                            name="full_name"
                                            autoComplete="name"
                                            required
                                            placeholder="Your Name *"
                                            value={holdName}
                                            onChange={(e) => setHoldName(e.target.value)}
                                            className="px-3 py-2.5 rounded-xl bg-slate-950 border border-white/15 text-white text-base sm:text-xs focus:border-cyan-400 focus:outline-none"
                                        />
                                        <input
                                            type="tel"
                                            name="phone"
                                            autoComplete="tel"
                                            inputMode="tel"
                                            required
                                            placeholder="Phone (808 or US Mobile) *"
                                            value={holdPhone}
                                            onChange={(e) => setHoldPhone(e.target.value)}
                                            className="px-3 py-2.5 rounded-xl bg-slate-950 border border-white/15 text-white text-base sm:text-xs focus:border-cyan-400 focus:outline-none"
                                        />
                                        <button
                                            type="submit"
                                            disabled={holdSubmitting}
                                            className="py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-header font-black uppercase text-xs tracking-wider flex items-center justify-center gap-1.5 disabled:opacity-60"
                                        >
                                            {holdSubmitting ? <Loader2 className="size-3.5 animate-spin" /> : <Phone className="size-3.5" />}
                                            <span>{holdSubmitting ? 'Sending...' : holdMode === 'pickup' ? 'Request $0 Hold' : 'Request $0 Est.'}</span>
                                        </button>
                                    </div>
                                    {holdError && (
                                        <div role="alert" className="p-2 rounded-xl bg-red-500/15 border border-red-500/35 text-red-200 text-[11px]">
                                            {holdError}{' '}
                                            <a href="tel:8084881111" className="underline font-bold text-white">(808) 488-1111</a>
                                        </div>
                                    )}
                                </form>
                            )}
                        </div>
                    )}

                    {/* Crawlable Complete 16-SKU Model Catalog Links (Click Depth = 1 from Homepage to All 16 Official PDPs) */}
                    <div className="mt-8 pt-6 border-t border-white/10 space-y-2.5">
                        <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400 font-bold">
                            Complete 16-Model Waipahu Catalog — Click Any LG or GE Model for Full Specs, 3D Window Fit &amp; Online Ordering:
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {acModels.map((model) => {
                                const modelSlug = generateProductSlug(model.id, model.name);
                                const shortCode = model.key_spec || model.name.match(/\(([^)]+)\)/)?.[1] || `ID-${model.id}`;
                                const btuText = model.btu ? `${(model.btu / 1000).toFixed(model.btu % 1000 === 0 ? 0 : 1)}k BTU` : '26" Fit';
                                const isModelInStock = (model.stock || 0) > 0;
                                return (
                                    <Link
                                        key={model.id}
                                        href={`/shop/${modelSlug}`}
                                        prefetch={false}
                                        className="inline-flex items-center min-h-[28px] px-2.5 py-1 rounded-lg bg-slate-900/90 hover:bg-primary/15 border border-white/10 hover:border-primary/40 text-[11px] font-mono text-slate-300 hover:text-cyan-300 transition-colors"
                                    >
                                        {model.name.startsWith('GE') ? 'GE' : 'LG'} {btuText} ({shortCode}) • ${model.price.toLocaleString()}{!isModelInStock ? ' (Specs)' : ''}
                                    </Link>
                                );
                            })}
                        <Link
                            href="/shop/16-ge-rab26a-wall-casement"
                            prefetch={false}
                            className="inline-flex items-center min-h-[28px] px-2.5 py-1 rounded-lg bg-slate-900/90 hover:bg-primary/15 border border-white/10 hover:border-primary/40 text-[11px] font-mono text-slate-300 hover:text-cyan-300 transition-colors"
                        >
                            GE RAB26A 26&quot; Wall Sleeve • $275
                        </Link>
                    </div>
                </div>

                {/* Semantic HTML Comparison Table for Google SERP Rich Table Snippets & Featured Snippets */}
                <div className="mt-6 pt-6 border-t border-white/10 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <h3 className="text-sm sm:text-base font-header font-black uppercase text-white tracking-wide">
                            Oahu In-Stock LG &amp; GE Window AC Price, BTU &amp; Specification Comparison Table
                        </h3>
                        <span className="text-[11px] font-mono text-emerald-400">
                            4.9★ (142 Oahu Reviews) • Free Waipahu Pickup or $50 Delivery
                        </span>
                    </div>
                    <div className="overflow-x-auto rounded-2xl border border-white/10 bg-slate-900/90">
                        <table id="oahu-window-ac-comparison-table" className="scroll-mt-28 md:scroll-mt-48 w-full text-left border-collapse text-xs">
                            <caption className="sr-only">
                                Complete comparison of in-stock LG Dual Inverter, LG Cool+Heat, LG Standard, and GE 26-Inch Built-In Window Air Conditioners ($395 to $1,200) at Affordable Home A/C in Waipahu, Oahu.
                            </caption>
                            <thead>
                                <tr className="border-b border-white/10 bg-white/[0.03] font-mono text-[10px] uppercase tracking-wider text-slate-400">
                                    <th scope="col" className="py-2.5 px-3">Model &amp; MPN</th>
                                    <th scope="col" className="py-2.5 px-3">Cooling BTU</th>
                                    <th scope="col" className="py-2.5 px-3">Oahu Room Size (AHAM)</th>
                                    <th scope="col" className="py-2.5 px-3">Voltage / Circuit</th>
                                    <th scope="col" className="py-2.5 px-3">Noise / Efficiency</th>
                                    <th scope="col" className="py-2.5 px-3">Waipahu Price &amp; Rebate</th>
                                    <th scope="col" className="py-2.5 px-3">Stock &amp; Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5 font-sans text-slate-200">
                                {inStockAcProducts.map((model) => {
                                    const modelSlug = generateProductSlug(model.id, model.name);
                                    const hasRebate = model.subcategory === 'dual_inverter' || model.id === 15;
                                    return (
                                        <tr key={model.id} className="hover:bg-white/[0.02] transition-colors">
                                            <td className="py-2 px-3 font-bold text-white">
                                                <Link href={`/shop/${modelSlug}`} prefetch={false} className="hover:text-primary underline decoration-white/20">
                                                    {model.name}
                                                </Link>
                                            </td>
                                            <td className="py-2 px-3 font-mono text-cyan-400 whitespace-nowrap">
                                                {model.btu ? `${model.btu.toLocaleString()} BTU` : '26" Sleeve'}
                                            </td>
                                            <td className="py-2 px-3 text-slate-300">
                                                {model.coverage_oahu || 'Oahu Calibrated'} <span className="text-slate-400 text-[11px]">({model.coverage_aham || model.coverage})</span>
                                            </td>
                                            <td className="py-2 px-3 font-mono text-[11px] text-slate-300 whitespace-nowrap">
                                                {model.voltage || '115V / 15A'}
                                            </td>
                                            <td className="py-2 px-3 font-mono text-[11px] text-slate-300 whitespace-nowrap">
                                                {model.noise_level || '44 dB'} • {model.ceer_rating ? `${model.ceer_rating} CEER` : 'R-32'}
                                            </td>
                                            <td className="py-2 px-3 font-mono whitespace-nowrap">
                                                <span className="font-bold text-white">${model.price.toLocaleString()}</span>
                                                {hasRebate && (
                                                    <span className="ml-1.5 text-[10px] text-emerald-400 font-bold">(-$45 Rebate)</span>
                                                )}
                                            </td>
                                            <td className="py-2 px-3 font-mono text-[11px] whitespace-nowrap">
                                                <Link href={`/shop/${modelSlug}`} prefetch={false} className="text-emerald-400 hover:text-cyan-300 font-bold">
                                                    {model.stock} In Stock &rarr;
                                                </Link>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Bottom Trust Assurance */}
                <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-4 text-center">
                    <div className="bg-slate-900/50 border border-white/5 rounded-2xl p-4 flex items-center justify-center gap-3">
                        <Warehouse className="size-5 text-cyan-400 shrink-0" />
                        <span className="text-xs text-slate-300 font-medium">
                            Same-Day Waipahu Pickup or $50 Delivery
                        </span>
                    </div>
                    <div className="bg-slate-900/50 border border-white/5 rounded-2xl p-4 flex items-center justify-center gap-3">
                        <ShieldCheck className="size-5 text-emerald-400 shrink-0" />
                        <span className="text-xs text-slate-300 font-medium">
                            1-Yr LG &amp; 2-Yr GE Factory Warranty • Factory-Sealed Stock
                        </span>
                    </div>
                    <div className="bg-slate-900/50 border border-white/5 rounded-2xl p-4 flex items-center justify-center gap-3">
                        <Leaf className="size-5 text-amber-400 shrink-0" />
                        <span className="text-xs text-slate-300 font-medium">
                            $45 Hawaii Energy Rebate on 8 Qualifying Inverter Models
                        </span>
                    </div>
                </div>
            </div>
        </section>
    );
}
