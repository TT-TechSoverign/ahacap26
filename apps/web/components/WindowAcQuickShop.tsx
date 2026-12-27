'use client';

import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Warehouse, Truck, ShoppingCart, Check, ArrowRight, Sparkles, Lock, Loader2, Calendar, Phone, X } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { Product } from '@/types/inventory';
import { generateProductSlug, isCampaignActive } from '@/lib/utils';
import { trackAbCtaClick, useAbVariant } from '@/lib/ab-testing';
import { trackFunnelEvent, trackEcommerceEvent, buildGa4EcommerceItem, appendLeadAttribution } from '@/lib/tracking';
import { startExpressPickupCheckout } from '@/lib/express-pickup';
import { useLiveInventorySummary } from '@/lib/use-live-inventory';
import { getProductImages } from '@/lib/product-images';
import { openAncestorDetails } from '@/lib/lead-scroll';

interface WindowAcQuickShopProps {
    cityName?: string;
    title?: string;
    heading?: string;
    subheading?: string;
    modelIds?: number[];
    sectionId?: string;
    estimateHref?: string;
    defaultFulfillment?: 'pickup' | 'delivery';
}

const DEFAULT_IDS = [1, 5, 3, 11]; // Proven in-stock Oahu sellers: $560 6k Dual Inv (ID 1), $785 14k 115V Dual Inv (ID 5), $650 10k Dual Inv (ID 3), $395 8k Standard (ID 11)

const OOS_FALLBACK_MAP: Record<number, number[]> = {
    2: [3, 1, 11, 8],
    10: [7, 9, 6],
    14: [15, 13, 8],
};

type QuickShopCategory = 'featured' | 'bedroom' | 'large' | 'wall';

export function WindowAcQuickShop({ cityName, title, heading, subheading, modelIds, sectionId = 'in-stock-waipahu-models', estimateHref = '#oahu-service-options-summary', defaultFulfillment = 'pickup' }: WindowAcQuickShopProps) {
    const { items: cartItems, addToCart, openCart, syncInventory } = useCart();
    const [addedId, setAddedId] = useState<number | null>(null);
    const [expressLoadingId, setExpressLoadingId] = useState<number | null>(null);
    const [expressError, setExpressError] = useState<{ id: number; message: string } | null>(null);
    const [activeCategory, setActiveCategory] = useState<QuickShopCategory>('featured');
    const [quickFulfillment, setQuickFulfillment] = useState<'pickup' | 'delivery'>(defaultFulfillment);
    const [holdTargetUnit, setHoldTargetUnit] = useState<Product | null>(null);
    const [holdMode, setHoldMode] = useState<'pickup' | 'install'>('pickup');
    const [holdName, setHoldName] = useState('');
    const [holdPhone, setHoldPhone] = useState('');
    const [holdHoneypot, setHoldHoneypot] = useState('');
    const [holdSubmitting, setHoldSubmitting] = useState(false);
    const [holdError, setHoldError] = useState('');
    const [holdSubmittedId, setHoldSubmittedId] = useState<number | null>(null);
    const isPromo = isCampaignActive();
    const { products: allLiveProducts, acModels, inStockAcProducts, inStockAcCount, totalPhysicalAcUnits, minPrice, maxPrice } = useLiveInventorySummary();

    useEffect(() => {
        if (typeof window === 'undefined') return;
        const onPageShow = () => setExpressLoadingId(null);
        window.addEventListener('pageshow', onPageShow);
        return () => window.removeEventListener('pageshow', onPageShow);
    }, []);

    const units = useMemo(() => {
        const byId = new Map<number, Product>(allLiveProducts.map((p) => [p.id, p]));
        const explicitSet = new Set<number>(activeCategory === 'featured' && modelIds ? modelIds : []);
        let targetIds: number[];

        if (activeCategory === 'bedroom') {
            targetIds = [11, 1, 3, 4, 8, 12];
        } else if (activeCategory === 'large') {
            targetIds = [5, 6, 7, 9, 4, 12];
        } else if (activeCategory === 'wall') {
            targetIds = [15, 13, 8, 9, 4];
        } else {
            targetIds = modelIds && modelIds.length > 0 ? modelIds : DEFAULT_IDS;
        }

        const selected: Product[] = [];
        const usedIds = new Set<number>();

        const trySelect = (id: number): boolean => {
            if (usedIds.has(id)) return false;
            const match = byId.get(id);
            if (match && match.stock > 0 && ((match.btu || 0) > 0 || explicitSet.has(id))) {
                selected.push(match);
                usedIds.add(match.id);
                return true;
            }
            return false;
        };

        for (const id of targetIds) {
            if (!trySelect(id)) {
                const fallbacks = OOS_FALLBACK_MAP[id] || [];
                for (const fbId of fallbacks) {
                    if (trySelect(fbId)) break;
                }
            }
            if (selected.length === 4) break;
        }

        if (selected.length < 4) {
            for (const candidate of inStockAcProducts) {
                if (!usedIds.has(candidate.id) && candidate.stock > 0 && (candidate.btu || 0) > 0) {
                    selected.push(candidate);
                    usedIds.add(candidate.id);
                    if (selected.length === 4) break;
                }
            }
        }

        return selected;
    }, [allLiveProducts, inStockAcProducts, modelIds, activeCategory]);

    const isPickupFirstOuterZone = Boolean(
        cityName && [
            'kahaluu', 'kaaawa', 'kaaaawa', 'hauula', 'laie', 'kahuku',
            'waimanalo', 'waianae', 'nanakuli', 'makaha', 'haleiwa', 'waialua', 'north shore', 'north-shore', 'waikiki'
        ].includes(cityName.toLowerCase())
    );
    const cardAbVariant = useAbVariant('exp_card_express_cta');
    const fulfillAbVariant = useAbVariant('exp_quickshop_fulfillment');
    const expressFulfillment: 'pickup' | 'delivery' = isPickupFirstOuterZone ? 'pickup' : quickFulfillment;

    const handleAdd = (product: Product) => {
        if (product.stock <= 0) return;
        const activePrice =
            isPromo && product.promo_price && product.promo_price > 0 && product.promo_price < product.price
                ? product.promo_price
                : product.price;
        trackFunnelEvent('add_to_cart_quick_shop', {
            product_id: product.id,
            product_name: product.name,
            price: activePrice,
            city: cityName || 'oahu',
            category_tab: activeCategory,
        });
        addToCart(
            {
                ...product,
                price: activePrice,
                image_url: getProductImages(product.id)[0] || product.image_url,
            },
            isPickupFirstOuterZone ? { fulfillmentMode: 'pickup' } : { fulfillmentMode: 'delivery' }
        );
        setAddedId(product.id);
        openCart();
        setTimeout(() => setAddedId(null), 2200);
    };

    const handleExpressPickup = async (product: Product) => {
        if (product.stock <= 0 || expressLoadingId !== null) return;
        setExpressLoadingId(product.id);
        setExpressError(null);
        trackAbCtaClick('exp_card_express_cta', cardAbVariant, `quickshop_express_${expressFulfillment}`);
        trackAbCtaClick('exp_quickshop_fulfillment', fulfillAbVariant, `quickshop_express_${expressFulfillment}`);
        try {
            const activePrice =
                isPromo && product.promo_price && product.promo_price > 0 && product.promo_price < product.price
                    ? product.promo_price
                    : product.price;
            await startExpressPickupCheckout({
                product,
                activePrice,
                cartItems,
                syncInventory,
                fulfillmentMode: expressFulfillment,
            });
        } catch (err: any) {
            setExpressError({
                id: product.id,
                message: err?.message || 'Unable to start Express Pickup. Tap Cart / Delivery or call (808) 488-1111.',
            });
            setExpressLoadingId(null);
        }
    };
    const cityQuery = cityName ? `?city=${encodeURIComponent(cityName)}` : '';

    const rawHeading =
        title ||
        heading ||
        (cityName
            ? isPickupFirstOuterZone
                ? `In-Stock Window ACs for ${cityName} — Waipahu Pickup Ready`
                : `In-Stock Window ACs Ready for ${cityName} Delivery or Pickup`
            : 'In-Stock Waipahu Window ACs — Order Online Now');

    const resolvedHeading = rawHeading.replace(/\$395[–\-?]\$(?:1,025|1,200)/g, `$${minPrice}–$${maxPrice.toLocaleString()}`);

    const rawSubheading =
        subheading ||
        (cityName
            ? isPickupFirstOuterZone
                ? `Order brand-new LG & GE Window ACs online for free same-day staging at our central Waipahu warehouse (94-150 Leoleo St #203) or coordinate ${cityName} installation.`
                : `Order brand-new LG & GE Window ACs online for $50 flat delivery to ${cityName} or free pickup at our Waipahu warehouse (94-150 Leoleo St #203).`
            : 'Brand-new factory-sealed LG & GE units in stock at our Waipahu warehouse. Free pickup by appointment or $50 flat Oahu delivery.');

    const resolvedSubheading = rawSubheading.replace(/\$395[–\-?]\$(?:1,025|1,200)/g, `$${minPrice}–$${maxPrice.toLocaleString()}`);

    return (
        <section id={sectionId} className="scroll-mt-28 md:scroll-mt-48 py-12 px-4 sm:px-6 rounded-3xl bg-slate-900/70 border border-white/10 shadow-2xl my-12">
            <div className="max-w-7xl mx-auto space-y-6">
                {/* Crawlable Google SERP Quick-Jump Sitelink Anchor Bar */}
                <nav aria-label="On-Page Quick Jump" className="flex flex-wrap items-center gap-2 pb-4 border-b border-white/10 text-[11px] font-mono">
                    <span className="text-slate-400 uppercase font-bold tracking-wider mr-1">Jump To:</span>
                    <a href={`#${sectionId}`} className="px-2.5 py-1 rounded-lg bg-slate-950/90 hover:bg-primary/15 border border-white/10 text-cyan-400 hover:text-cyan-300 transition-colors">
                        In-Stock Units (${minPrice}–${maxPrice.toLocaleString()})
                    </a>
                    <a href="#oahu-window-ac-comparison-table" className="px-2.5 py-1 rounded-lg bg-slate-950/90 hover:bg-primary/15 border border-white/10 text-cyan-400 hover:text-cyan-300 transition-colors">
                        Oahu Price &amp; BTU Spec Table
                    </a>
                    <a
                        href={estimateHref}
                        onClick={(e) => {
                            if (typeof window === 'undefined') return;
                            const isGenericHref =
                                estimateHref === '#oahu-service-options-summary' ||
                                estimateHref === '#quick-estimate';
                            const explicitTarget = estimateHref.startsWith('#')
                                ? document.getElementById(estimateHref.slice(1))
                                : null;
                            const fallbackTarget =
                                (!isGenericHref ? explicitTarget : null) ||
                                document.querySelector<HTMLElement>('[data-lead-capture="true"]') ||
                                document.getElementById('quick-estimate') ||
                                explicitTarget;
                            if (fallbackTarget) {
                                e.preventDefault();
                                openAncestorDetails(fallbackTarget);
                                window.requestAnimationFrame(() => {
                                    fallbackTarget.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                    window.setTimeout(() => {
                                        fallbackTarget
                                            .querySelector<HTMLInputElement>('input[name="name"], input[name="full_name"], input[name="first_name"], input[type="tel"]')
                                            ?.focus({ preventScroll: true });
                                    }, 320);
                                });
                            }
                        }}
                        className="px-2.5 py-1 rounded-lg bg-slate-950/90 hover:bg-primary/15 border border-white/10 text-cyan-400 hover:text-cyan-300 transition-colors"
                    >
                        $0 Estimate Install &amp; Cleaning
                    </a>
                    <a href="#oahu-window-ac-directory" className="px-2.5 py-1 rounded-lg bg-slate-950/90 hover:bg-primary/15 border border-white/10 text-cyan-400 hover:text-cyan-300 transition-colors">
                        Complete Oahu AC Directory
                    </a>
                </nav>
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                    <div className="space-y-2">
                        <div className="inline-flex flex-wrap items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-mono text-[11px] font-bold uppercase tracking-wider">
                            <Warehouse className="size-3.5" />
                            <span>
                                Live Waipahu Warehouse: {inStockAcCount} AC Models ({totalPhysicalAcUnits} Units) In Stock • $45 Hawaii Energy Rebate
                            </span>
                        </div>
                        <h2 className="text-2xl sm:text-3xl font-header font-black uppercase text-white tracking-tight">
                            {resolvedHeading}
                        </h2>
                        <p className="text-slate-300 text-xs sm:text-sm max-w-2xl leading-relaxed">
                            {resolvedSubheading}
                        </p>
                    </div>
                    <Link
                        href="/shop"
                        prefetch={false}
                        className="inline-flex items-center gap-2 self-start md:self-auto px-5 py-3 rounded-xl bg-primary/15 hover:bg-primary/25 border border-primary/40 text-primary font-header font-bold text-xs uppercase tracking-wider transition-all shrink-0"
                    >
                        <span>View All {inStockAcCount} In-Stock Models (${minPrice}–${maxPrice.toLocaleString()})</span>
                        <ArrowRight className="size-4" />
                    </Link>
                </div>

                {/* Interactive Room & BTU Filter Tabs */}
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-2 border-b border-white/10">
                    {[
                        { id: 'featured', label: '★ Top Oahu Picks ($395+)' },
                        { id: 'bedroom', label: 'Bedrooms & 115V (6k–12k BTU)' },
                        { id: 'large', label: 'Large Living Rooms (14k–23.5k BTU)' },
                        { id: 'wall', label: '26" Thru-Wall Condo Fit (GE & LG)' },
                    ].map((tab) => (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => setActiveCategory(tab.id as QuickShopCategory)}
                            className={`min-h-[38px] px-3.5 py-1.5 rounded-xl font-header font-bold text-[11px] uppercase tracking-wider whitespace-nowrap shrink-0 transition-all border ${
                                activeCategory === tab.id
                                    ? 'bg-primary text-slate-950 border-cyan-400 shadow-md shadow-primary/20'
                                    : 'bg-slate-950/80 text-slate-300 border-white/10 hover:text-white hover:border-primary/40'
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>

                {!isPickupFirstOuterZone && (
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 -mt-2">
                        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-950 border border-white/10 text-[10px] font-header font-black uppercase tracking-wider sm:w-auto">
                            <button
                                type="button"
                                aria-pressed={quickFulfillment === 'pickup'}
                                onClick={() => {
                                    setQuickFulfillment('pickup');
                                    trackAbCtaClick('exp_quickshop_fulfillment', fulfillAbVariant, 'quickshop_toggle_pickup');
                                }}
                                className={`py-1.5 px-3 rounded-lg transition-colors ${quickFulfillment === 'pickup' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'}`}
                            >
                                Free Waipahu Pickup ($0)
                            </button>
                            <button
                                type="button"
                                aria-pressed={quickFulfillment === 'delivery'}
                                onClick={() => {
                                    setQuickFulfillment('delivery');
                                    trackAbCtaClick('exp_quickshop_fulfillment', fulfillAbVariant, 'quickshop_toggle_delivery');
                                }}
                                className={`py-1.5 px-3 rounded-lg transition-colors ${quickFulfillment === 'delivery' ? 'bg-cyan-400 text-slate-950' : 'text-slate-400 hover:text-white'}`}
                            >
                                +$50 {cityName || 'Oahu'} Delivery
                            </button>
                        </div>
                        {fulfillAbVariant === 'B' && (
                            <span className="text-[10px] font-mono text-slate-400">
                                Covers 21 Oahu communities • same checkout, pick your fulfillment first
                            </span>
                        )}
                    </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                    {units.map((unit) => {
                        const slug = generateProductSlug(unit.id, unit.name);
                        const activePrice =
                            isPromo && unit.promo_price && unit.promo_price > 0 && unit.promo_price < unit.price
                                ? unit.promo_price
                                : unit.price;
                        const isAdded = addedId === unit.id;
                        const imgSrc =
                            getProductImages(unit.id)[0] ||
                            unit.image_url ||
                            '/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp';

                        return (
                            <div
                                key={unit.id}
                                className="flex flex-col justify-between p-4 rounded-2xl bg-slate-950/80 border border-white/10 hover:border-primary/40 transition-all group"
                            >
                                <div>
                                    <div className="flex items-center justify-between gap-2 mb-3">
                                        {unit.stock <= 6 ? (
                                            <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-300 font-mono text-[10px] font-bold">
                                                Only {unit.stock} Left Waipahu
                                            </span>
                                        ) : (
                                            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-mono text-[10px] font-bold">
                                                {unit.stock} In Stock Waipahu
                                            </span>
                                        )}
                                        <span className="text-[10px] font-mono text-cyan-400 bg-cyan-950/50 px-2 py-0.5 rounded border border-cyan-800/40">
                                            {unit.voltage?.split('/')[0]?.trim() || '115V'}
                                        </span>
                                    </div>

                                    <Link
                                        href={`/shop/${slug}`}
                                        prefetch={false}
                                        onClick={() => {
                                            trackEcommerceEvent('select_item', {
                                                item_list_id: cityName ? `city_quick_shop_${cityName.toLowerCase().replace(/\s+/g, '_')}` : `quick_shop_${activeCategory}`,
                                                item_list_name: cityName ? `${cityName} Quick Shop` : 'Window AC Quick Shop',
                                                items: [buildGa4EcommerceItem(unit, 1, 0, activePrice)],
                                            });
                                        }}
                                        className="relative block aspect-[16/10] w-full rounded-xl bg-slate-900/90 border border-white/5 overflow-hidden mb-3"
                                    >
                                        <Image
                                            src={imgSrc}
                                            alt={unit.name}
                                            fill
                                            sizes="(max-width: 640px) 85vw, (max-width: 1024px) 45vw, 280px"
                                            quality={70}
                                            className="object-contain p-2.5 group-hover:scale-105 transition-transform duration-300"
                                            unoptimized={imgSrc.endsWith('.svg')}
                                        />
                                    </Link>

                                    <div className="text-[10px] font-mono text-cyan-400 uppercase font-bold">
                                        {unit.btu ? `${unit.btu.toLocaleString()} BTU • ${unit.coverage_oahu || 'Oahu Calibrated'}` : '26" Structural Wall Sleeve • Condo Fit'}
                                    </div>
                                    <Link href={`/shop/${slug}`} prefetch={false}>
                                        <h3 className="text-sm font-header font-black uppercase text-white mt-0.5 line-clamp-2 group-hover:text-primary transition-colors">
                                            {unit.name}
                                        </h3>
                                    </Link>
                                </div>

                                <div className="pt-3 mt-3 border-t border-white/10 space-y-2.5">
                                    <div className="flex items-baseline justify-between">
                                        <div>
                                            <span className="text-xl font-header font-black text-white">${activePrice.toLocaleString()}</span>
                                            <span className="text-[10px] text-slate-400 ml-1">Waipahu Direct</span>
                                        </div>
                                        {(unit.subcategory === 'dual_inverter' || unit.id === 15) && (
                                            <span className="text-[10px] font-mono text-emerald-400 font-bold flex items-center gap-0.5">
                                                <Sparkles className="size-2.5" /> ${(activePrice - 45).toLocaleString()} Net
                                            </span>
                                        )}
                                    </div>

                                    {expressError?.id === unit.id && (
                                        <div role="alert" className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/30 text-[10px] text-rose-300 text-center">
                                            {expressError.message}
                                        </div>
                                    )}

                                    <button
                                        type="button"
                                        onClick={() => handleExpressPickup(unit)}
                                        disabled={expressLoadingId !== null}
                                        className="w-full py-2.5 px-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-slate-950 font-header font-black text-[11px] uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-md shadow-emerald-500/20 active:scale-[0.98] transition-all disabled:opacity-60"
                                    >
                                        {expressLoadingId === unit.id ? (
                                            <>
                                                <Loader2 className="size-3.5 animate-spin shrink-0" />
                                                <span>Opening Pickup...</span>
                                            </>
                                        ) : (
                                            <>
                                                <Lock className="size-3 shrink-0" />
                                                <span>
                                                    {expressFulfillment === 'delivery'
                                                        ? `Express $50 Delivery — $${(isPromo && unit.promo_price && unit.promo_price > 0 && unit.promo_price < unit.price ? unit.promo_price : unit.price).toLocaleString()}`
                                                        : cardAbVariant === 'B'
                                                            ? `Pickup Waipahu — $${(isPromo && unit.promo_price && unit.promo_price > 0 && unit.promo_price < unit.price ? unit.promo_price : unit.price).toLocaleString()}`
                                                            : 'Express Pickup ($0)'}
                                                </span>
                                            </>
                                        )}
                                    </button>

                                    <div className="grid grid-cols-2 gap-2">
                                        <button
                                            type="button"
                                            onClick={() => handleAdd(unit)}
                                            className={`py-2 px-2.5 rounded-xl font-header font-bold text-[10px] uppercase tracking-wider flex items-center justify-center gap-1 transition-all border ${
                                                isAdded
                                                    ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                                                    : 'bg-primary/15 hover:bg-primary/25 border-primary/40 text-cyan-200'
                                            }`}
                                        >
                                            {isAdded ? (
                                                <>
                                                    <Check className="size-3" />
                                                    <span>Added</span>
                                                </>
                                            ) : (
                                                <>
                                                    <ShoppingCart className="size-3 shrink-0" />
                                                    <span>{isPickupFirstOuterZone ? 'Add to Cart' : 'Cart / $50 Delivery'}</span>
                                                </>
                                            )}
                                        </button>
                                        <Link
                                            href={`/shop/${slug}`}
                                            prefetch={false}
                                            className="py-2 px-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 font-header font-bold text-[10px] uppercase tracking-wider text-center transition-colors flex items-center justify-center"
                                        >
                                            3D Fit &amp; Specs
                                        </Link>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setHoldError('');
                                            if (holdTargetUnit?.id === unit.id) {
                                                setHoldTargetUnit(null);
                                                return;
                                            }
                                            setHoldSubmittedId(null);
                                            setHoldMode('pickup');
                                            setHoldTargetUnit(unit);
                                            window.dispatchEvent(
                                                new CustomEvent('ahac:prefill-estimate', {
                                                    detail: {
                                                        service: (unit.subcategory === 'ge' || unit.subcategory === 'casement') ? '26" Thru-The-Wall AC Replacement' : 'Window AC Installation',
                                                        city: cityName || undefined,
                                                        btu: unit.btu,
                                                        notes: `Quote request for ${unit.name} ($${activePrice.toLocaleString()})`,
                                                    },
                                                })
                                            );
                                            window.setTimeout(() => {
                                                const cardEl = document.getElementById(`${sectionId}-card-hold-${unit.id}`);
                                                const el =
                                                    (cardEl && cardEl.offsetParent !== null ? cardEl : null) ||
                                                    document.getElementById(`${sectionId}-inline-hold-bar`);
                                                el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                                                window.setTimeout(() => {
                                                    el?.querySelector<HTMLInputElement>('input[name="full_name"]')?.focus({ preventScroll: true });
                                                }, 200);
                                            }, 60);
                                        }}
                                        className="w-full min-h-[38px] py-2 px-2.5 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 text-cyan-200 font-header font-bold text-[10px] uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors"
                                    >
                                        <Calendar className="size-3 text-cyan-400 shrink-0" />
                                        <span>{holdTargetUnit?.id === unit.id ? 'Close Hold / Quote Form' : 'Hold Unit / $0 Install Est.'}</span>
                                    </button>
                                    {holdTargetUnit?.id === unit.id && (
                                        <div id={`${sectionId}-card-hold-${unit.id}`} className="lg:hidden mt-2 p-3 rounded-2xl bg-slate-950/95 border border-cyan-500/40 shadow-xl space-y-2 text-left">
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
                                            {holdSubmittedId === unit.id ? (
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
                                                                : (unit.subcategory === 'ge' || unit.subcategory === 'casement')
                                                                ? '26" Thru-The-Wall AC Replacement'
                                                                : 'Window AC Installation';
                                                            const rawNotes = holdMode === 'pickup'
                                                                ? `QuickShop Pickup Hold ($0 Upfront) for ${unit.name} ($${activePrice.toLocaleString()})${cityName ? ` — ${cityName}` : ''}`
                                                                : `QuickShop Unit + Oahu Installation $0 Estimate for ${unit.name} ($${activePrice.toLocaleString()})${cityName ? ` — ${cityName}` : ''}`;
                                                            const res = await fetch('/api/v1/leads/', {
                                                                method: 'POST',
                                                                headers: { 'Content-Type': 'application/json' },
                                                                body: JSON.stringify({
                                                                    full_name: holdName.trim() || 'Oahu Homeowner',
                                                                    phone: holdPhone.trim(),
                                                                    city: cityName || (holdMode === 'pickup' ? 'Waipahu' : 'Oahu'),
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
                                                                source: 'quick_shop_inline_hold',
                                                                mode: holdMode,
                                                                product_id: unit.id,
                                                                city: cityName || 'Oahu',
                                                            });
                                                            setHoldSubmittedId(unit.id);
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

                {/* Inline Zero-Scroll 2-Field Hold / $0 Install Callback Bar */}
                {holdTargetUnit && (() => {
                    const targetPrice = isPromo && holdTargetUnit.promo_price && holdTargetUnit.promo_price > 0 && holdTargetUnit.promo_price < holdTargetUnit.price
                        ? holdTargetUnit.promo_price
                        : holdTargetUnit.price;
                    return (
                        <div id={`${sectionId}-inline-hold-bar`} className="hidden lg:block mt-4 p-4 rounded-2xl bg-slate-900/95 border border-cyan-500/40 shadow-xl space-y-3 text-left">
                            <div className="flex items-center justify-between gap-2">
                                <div className="text-xs font-header font-black uppercase tracking-wider text-white">
                                    {holdMode === 'pickup'
                                        ? `Hold ${holdTargetUnit.name} ($${targetPrice.toLocaleString()}) • $0 Upfront`
                                        : `Request $0 Install Estimate for ${holdTargetUnit.name} ($${targetPrice.toLocaleString()})`}
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setHoldTargetUnit(null)}
                                    className="p-1 rounded-lg text-slate-400 hover:text-white"
                                    aria-label="Close hold callback bar"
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
                                                ? `QuickShop Pickup Hold ($0 Upfront) for ${holdTargetUnit.name} ($${targetPrice.toLocaleString()})${cityName ? ` — ${cityName}` : ''}`
                                                : `QuickShop Unit + Oahu Installation $0 Estimate for ${holdTargetUnit.name} ($${targetPrice.toLocaleString()})${cityName ? ` — ${cityName}` : ''}`;
                                            const res = await fetch('/api/v1/leads/', {
                                                method: 'POST',
                                                headers: { 'Content-Type': 'application/json' },
                                                body: JSON.stringify({
                                                    full_name: holdName.trim() || 'Oahu Homeowner',
                                                    phone: holdPhone.trim(),
                                                    city: cityName || (holdMode === 'pickup' ? 'Waipahu' : 'Oahu'),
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
                                                source: 'quick_shop_inline_hold',
                                                mode: holdMode,
                                                product_id: holdTargetUnit.id,
                                                city: cityName || 'Oahu',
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
                    );
                })()}

                {/* Crawlable Direct 16-SKU Model Catalog Strip (Passes SSR PageRank & Direct Anchor Text to All 16 Official PDPs) */}
                <div className="pt-4 border-t border-white/10 space-y-2">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400 font-bold">
                        Complete 16-Model Waipahu Catalog Links (Order Online or Pickup at 94-150 Leoleo St #203):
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
                                    className="inline-flex items-center min-h-[28px] px-2.5 py-1 rounded-lg bg-slate-950/90 hover:bg-primary/15 border border-white/10 hover:border-primary/40 text-[11px] font-mono text-slate-300 hover:text-cyan-300 transition-colors"
                                >
                                    {model.name.startsWith('GE') ? 'GE' : 'LG'} {btuText} ({shortCode}) • ${model.price.toLocaleString()}{!isModelInStock ? ' (Specs)' : ''}
                                </Link>
                            );
                        })}
                        <Link
                            href="/shop/16-ge-rab26a-wall-casement"
                            prefetch={false}
                            className="inline-flex items-center min-h-[28px] px-2.5 py-1 rounded-lg bg-slate-950/90 hover:bg-primary/15 border border-white/10 hover:border-primary/40 text-[11px] font-mono text-slate-300 hover:text-cyan-300 transition-colors"
                        >
                            GE RAB26A 26&quot; Wall Sleeve • $275
                        </Link>
                    </div>
                </div>

                {/* Semantic HTML Comparison Table for Google SERP Rich Table Snippets & Featured Snippets */}
                <div className="pt-5 border-t border-white/10 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <h3 className="text-sm sm:text-base font-header font-black uppercase text-white tracking-wide">
                            Oahu In-Stock LG &amp; GE Window AC Price, BTU &amp; Specification Comparison Table
                        </h3>
                        <span className="text-[11px] font-mono text-emerald-400">
                            {isPickupFirstOuterZone
                                ? '4.9★ (142 Oahu Reviews) • Free Waipahu Door #203 Pickup'
                                : '4.9★ (142 Oahu Reviews) • Free Waipahu Pickup or $50 Delivery'}
                        </span>
                    </div>
                    <div className="overflow-x-auto rounded-2xl border border-white/10 bg-slate-950/90">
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

                {/* Oahu Service & Installation Options Summary Block */}
                <div id="oahu-service-options-summary" className="scroll-mt-28 md:scroll-mt-48 pt-4 border-t border-white/10 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <Link href={`/window-ac-installation${cityQuery}`} prefetch={false} className="p-3 rounded-xl bg-slate-950/70 hover:bg-slate-950 border border-white/10 hover:border-primary/40 transition-colors">
                        <div className="font-header font-bold uppercase text-white">Window &amp; Jalousie AC Installation</div>
                        <div className="text-[11px] text-emerald-400 font-mono mt-0.5">$0 Free In-Home Estimate • Custom Louver &amp; 26&quot; Wall Fit</div>
                    </Link>
                    <Link href={`/ac-cleaning-oahu${cityQuery}`} prefetch={false} className="p-3 rounded-xl bg-slate-950/70 hover:bg-slate-950 border border-white/10 hover:border-primary/40 transition-colors">
                        <div className="font-header font-bold uppercase text-white">Window AC Deep Mold &amp; Coil Cleaning</div>
                        <div className="text-[11px] text-emerald-400 font-mono mt-0.5">$0 Free Estimate • Floor Drop-Cloth Protection</div>
                    </Link>
                    <Link href={`/clean-vs-replace-window-ac${cityQuery}`} prefetch={false} className="p-3 rounded-xl bg-slate-950/70 hover:bg-slate-950 border border-white/10 hover:border-primary/40 transition-colors">
                        <div className="font-header font-bold uppercase text-white">Clean vs. Replace AC Assessment</div>
                        <div className="text-[11px] text-emerald-400 font-mono mt-0.5">$0 Honest Evaluation • Cut HECO Bills 40% + $45 Rebate</div>
                    </Link>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/10 text-xs text-slate-400 font-mono">
                    <span className="inline-flex items-center gap-1.5 text-slate-300">
                        <Warehouse className="size-3.5 text-emerald-400" />
                        Free Waipahu Pickup (94-150 Leoleo St #203, by appt)
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-slate-300">
                        <Truck className="size-3.5 text-cyan-400" />
                        {isPickupFirstOuterZone
                            ? '1-Yr LG / 2-Yr GE Warranty • US-Issued Cards Only'
                            : '$50 Flat Standard Oahu Delivery • US-Issued Cards Only'}
                    </span>
                </div>
            </div>
        </section>
    );
}
