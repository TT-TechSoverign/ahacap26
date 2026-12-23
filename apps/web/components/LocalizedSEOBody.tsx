'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { ThermometerSun, Settings, AlertTriangle, Truck, Package, ShieldCheck, Loader2 } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { INITIAL_CATALOG_PRODUCTS } from '@/lib/catalog-seed';
import { resolveSellableStock, startExpressPickupCheckout } from '@/lib/express-pickup';
import { useLiveInventorySummary } from '@/lib/use-live-inventory';
import { isCampaignActive } from '@/lib/utils';

interface SEOBodyProps {
    city: string;
    regionId: string; // 'central', 'metro', or 'leeward', or 'windward'
}

export default function LocalizedSEOBody({ city, regionId }: SEOBodyProps) {
    const { items: cartItems, addToCart, syncInventory } = useCart();
    const { products: liveCatalog } = useLiveInventorySummary();
    const isOuterPickupOnlyZone = [
        'kahaluu', 'kaaawa', 'kaaaawa', 'hauula', 'laie', 'kahuku',
        'waimanalo', 'waianae', 'nanakuli', 'makaha', 'haleiwa', 'waialua', 'north shore', 'north-shore', 'waikiki'
    ].includes(city.toLowerCase());
    const [tableFulfillment, setTableFulfillment] = useState<'pickup' | 'delivery'>('pickup');
    const [expressLoadingId, setExpressLoadingId] = useState<number | null>(null);
    const [expressError, setExpressError] = useState<string>('');
    const campaignActive = isCampaignActive();

    useEffect(() => {
        const resetLoading = () => setExpressLoadingId(null);
        window.addEventListener('pageshow', resetLoading);
        return () => window.removeEventListener('pageshow', resetLoading);
    }, []);

    const getProd = (productId: number) => {
        const found = liveCatalog.find((item) => item.id === productId) || INITIAL_CATALOG_PRODUCTS.find((item) => item.id === productId);
        if (!found) return undefined;
        const activePrice =
            campaignActive && found.promo_price && found.promo_price > 0 && found.promo_price < found.price
                ? found.promo_price
                : found.price;
        return {
            ...found,
            price: activePrice,
            stock: resolveSellableStock(found as any, Number(found.stock || 0)),
        };
    };

    const handleQuickBuy = async (productId: number) => {
        if (expressLoadingId !== null) return;
        const prod = getProd(productId);
        if (!prod || prod.stock <= 0) return;
        setExpressLoadingId(productId);
        setExpressError('');
        try {
            await startExpressPickupCheckout({
                product: prod,
                activePrice: prod.price,
                fulfillmentMode: isOuterPickupOnlyZone ? 'pickup' : tableFulfillment,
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
    
    // DYNAMIC PERSONALIZATION LOGIC (Anti-Duplicate Content)
    // We alter the HVAC diagnosis narrative based on the micro-climate of the region.
    const getRegionalContext = () => {
        switch(regionId) {
            case 'leeward':
                return {
                    climateChallenge: "intense afternoon sun and dry, relentless heat",
                    techFocus: "high-capacity cooling blocks and UV-resistant chassis designs",
                    benefit: "rapidly pull down temperatures during peak afternoon hours without spiking your HECO bill."
                };
            case 'windward':
                return {
                    climateChallenge: "constant trade winds pushing corrosive salt air and heavy moisture",
                    techFocus: "Gold-Fin anti-corrosion coatings and extreme dehumidification cycles",
                    benefit: "protect your investment from premature rusting and eliminate indoor mold growth."
                };
            case 'metro':
                return {
                    climateChallenge: "urban heat island effects and dense neighborhood spacing",
                    techFocus: "ultra-quiet Dual Inverter compressors and compact high-efficiency systems",
                    benefit: "deliver whisper-quiet operation so you can sleep perfectly without disturbing your neighbors."
                };
            case 'central':
            default:
                return {
                    climateChallenge: "fluctuating upland temperatures and trapped valley humidity",
                    techFocus: "precision variable-speed drives and automated climate sensors",
                    benefit: "maintain a stable, crisp indoor environment while dramatically lowering monthly power consumption."
                };
        }
    };

    const context = getRegionalContext();

    return (
        <section data-version="v28.2" className="relative w-full bg-[#0F172A] py-20 px-6 border-t border-white/5">
            <div className="max-w-5xl mx-auto flex flex-col gap-12">
                
                <div className="text-center mb-4 space-y-4">
                    <h2 id="city-ac-services" className="scroll-mt-28 md:scroll-mt-48 font-header font-black text-3xl md:text-4xl text-white uppercase tracking-tight drop-shadow-lg">
                        Dedicated AC Services for <span className="text-[#00E5FF] drop-shadow-[0_0_15px_rgba(0,229,255,0.5)]">{city}</span> Homes
                    </h2>
                    <nav aria-label={`${city} Page Quick Jump`} className="flex flex-wrap items-center justify-center gap-2 text-[11px] font-mono">
                        <span className="text-slate-400 uppercase font-bold tracking-wider mr-1">Jump To:</span>
                        <a href="#in-stock-waipahu-models" className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-cyan-500/15 border border-white/10 text-cyan-400 transition-colors">
                            In-Stock Units ($395+)
                        </a>
                        <a href="#city-sizing-table" className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-cyan-500/15 border border-white/10 text-cyan-400 transition-colors">
                            {city} BTU Sizing Table
                        </a>
                        <a href="#quick-estimate" className="px-2.5 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 transition-colors">
                            $0 {city} Estimate
                        </a>
                        <a href="#city-faqs" className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-cyan-500/15 border border-white/10 text-cyan-400 transition-colors">
                            {city} FAQs
                        </a>
                        <a href="#city-reviews" className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-cyan-500/15 border border-white/10 text-cyan-400 transition-colors">
                            4.9★ {city} Reviews
                        </a>
                        <a href="#oahu-window-ac-directory" className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-cyan-500/15 border border-white/10 text-cyan-400 transition-colors">
                            Oahu AC Directory
                        </a>
                    </nav>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    {/* Educational Block 1: Hitting Clusters 1, 2 & 3 (Affordability, Local, Oahu Broad) */}
                    <div className="p-8 rounded-sm bg-slate-900 border border-slate-800 hover:border-[#00E5FF]/40 hover:shadow-[0_0_20px_rgba(0,229,255,0.1)] transition-all duration-300 relative overflow-hidden group">
                        <div className="absolute top-0 right-0 w-16 h-16 bg-gradient-to-bl from-[#00E5FF]/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                        <h3 className="font-header font-black text-xl md:text-2xl text-white uppercase mb-6 flex items-center gap-3 tracking-widest relative z-10">
                            <ThermometerSun className="w-6 h-6 text-[#00E5FF]" />
                            Climate Adaptation
                        </h3>
                        <div className="font-sans text-sm md:text-base text-slate-300 leading-relaxed font-light relative z-10 space-y-4">
                            <p>
                                When residents search for reliable, <a href="#quick-estimate" className="font-bold text-[#00E5FF] hover:underline">affordable air conditioning</a> built for the islands, they quickly realize that standard off-the-shelf units won&apos;t survive. 
                            </p>
                            <p>
                                In {city}, your HVAC system is constantly battling <strong>{context.climateChallenge}</strong>. This unique micro-climate forces standard compressors to overwork, leading to high electricity bills and the inevitable need for <Link href={`/ac-repair-oahu?city=${encodeURIComponent(city)}`} prefetch={false} className="font-bold text-[#00E5FF] hover:underline">ac repair near me</Link>.
                            </p>
                            <p>
                                Instead of gambling with unvetted installers, trust the established specialists for <Link href="/" className="font-bold text-[#00E5FF] hover:underline">air conditioning Oahu</Link> relies on.
                            </p>
                        </div>
                    </div>

                    {/* Educational Block 2: Hitting Clusters 4 & 5 (Products, Dual Inverters, Thru-The-Wall) */}
                    <div className="p-8 rounded-sm bg-slate-900 border border-slate-800 hover:border-[#00E5FF]/40 hover:shadow-[0_0_20px_rgba(0,229,255,0.1)] transition-all duration-300 relative overflow-hidden group">
                        <div className="absolute top-0 right-0 w-16 h-16 bg-gradient-to-bl from-[#00E5FF]/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                        <h3 className="font-header font-black text-xl md:text-2xl text-white uppercase mb-6 flex items-center gap-3 tracking-widest relative z-10">
                            <Settings className="w-6 h-6 text-[#00E5FF]" />
                            Specialized Cooling
                        </h3>
                        <div className="font-sans text-sm md:text-base text-slate-300 leading-relaxed font-light relative z-10 space-y-4">
                            <p>
                                At Affordable Home A/C, we don&apos;t just sell boxes from a local <Link href="/shop" className="font-bold text-[#00E5FF] hover:underline">ac shop</Link>; we deploy specialized LG &amp; GE cooling units built for Hawaii&apos;s climate.
                            </p>
                            <p>
                                When island residents look for the most efficient <Link href="/shop" className="font-bold text-[#00E5FF] hover:underline">window ac units Hawaii</Link> has to offer, they trust our dedicated Waipahu warehouse team. Whether you need a whisper-quiet <Link href="/shop/lg-dual-inverter-guide" className="font-bold text-[#00E5FF] hover:underline">dual inverter air conditioner</Link> for a bedroom or living area, or custom <Link href={`/window-ac-installation?city=${encodeURIComponent(city)}`} prefetch={false} className="font-bold text-[#00E5FF] hover:underline">window ac installation Oahu</Link> homes require for jalousie louvers and 26&quot; wall sleeves.
                            </p>
                            <p>
                                We utilize <strong>{context.techFocus}</strong> so your system is equipped to {context.benefit}
                            </p>
                        </div>
                    </div>
                </div>

                {/* Educational Block 3: The Deep Cleaning Necessity (Maintenance Intent) */}
                <div className="p-8 rounded-sm bg-slate-900 border border-slate-800 hover:border-[#00E5FF]/40 hover:shadow-[0_0_20px_rgba(0,229,255,0.1)] transition-all duration-300 relative overflow-hidden group mt-4">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-bl from-[#00E5FF]/5 to-transparent blur-[30px] pointer-events-none transition-opacity duration-300 opacity-50 group-hover:opacity-100" />
                    
                    <h3 className="font-header font-black text-xl md:text-2xl text-white uppercase mb-6 flex items-center gap-3 tracking-widest relative z-10">
                        <AlertTriangle className="w-6 h-6 text-[#00E5FF]" />
                        The Silent Threat: Salt Air & Mold
                    </h3>
                    <div className="font-sans text-sm md:text-base text-slate-300 leading-relaxed font-light relative z-10 space-y-4">
                        <p>
                            Did you know that the humidity in {city} can cause toxic mold to grow deep inside your unit? Combined with silent salt-air corrosion, an unmaintained window AC quickly becomes a health hazard and leads to unexpected breakdowns. 
                        </p>
                        <p>
                            Whether you need urgent <Link href={`/ac-repair-oahu?city=${encodeURIComponent(city)}`} prefetch={false} className="font-bold text-[#00E5FF] hover:underline">air conditioning troubleshooting Oahu</Link> homeowners trust, routine <Link href={`/ac-cleaning-oahu?city=${encodeURIComponent(city)}`} prefetch={false} className="font-bold text-[#00E5FF] hover:underline">affordable window ac cleaning</Link>, or a comprehensive <Link href="/seasonal-ac-maintenance-plans-oahu" className="font-bold text-[#00E5FF] hover:underline">window ac maintenance plan</Link>, our Oahu specialists are ready. 
                        </p>
                        <p>
                            Our <Link href="/clean-vs-replace-window-ac" className="font-bold text-[#00E5FF] hover:underline">clean vs replace guidance</Link> and window AC sanitization protocols clear mold, dust, and salt-air buildup to restore crisp airflow and extend the life of your equipment.
                        </p>
                    </div>
                </div>

                {/* First-Hand Oahu Engineering & BTU Dual-Sizing Matrix (E-E-A-T Information Gain) */}
                <div id="city-sizing-table" className="scroll-mt-28 md:scroll-mt-48 p-6 md:p-8 rounded-2xl bg-slate-900/80 border border-cyan-500/20 shadow-xl mt-2">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 pb-4 border-b border-slate-800">
                        <div>
                            <span className="text-[11px] font-mono uppercase tracking-widest text-cyan-400 block mb-1">
                                Island Microclimate Calibration™ • HECO ~44.2¢/kWh Verified
                            </span>
                            <h3 className="font-header font-black text-xl md:text-2xl text-white uppercase tracking-tight">
                                {city} Window AC Dual-Sizing &amp; In-Stock Model Guide
                            </h3>
                        </div>
                        <div className="flex flex-wrap gap-2.5">
                            <a
                                href="#in-stock-waipahu-models"
                                className="px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-header font-black text-xs uppercase tracking-wider transition-all"
                            >
                                Order Window AC ($395–$1,200) &uarr;
                            </a>
                            <a
                                href="#quick-estimate"
                                onClick={(e) => {
                                    const target = document.getElementById('quick-estimate');
                                    if (target) {
                                        e.preventDefault();
                                        window.dispatchEvent(
                                            new CustomEvent('ahac:prefill-estimate', {
                                                detail: {
                                                    service: 'Window AC Deep Cleaning & Sanitization',
                                                    city,
                                                },
                                            })
                                        );
                                        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
                                        window.setTimeout(() => {
                                            target
                                                .querySelector<HTMLInputElement>('input[name="name"], input[name="full_name"]')
                                                ?.focus({ preventScroll: true });
                                        }, 380);
                                    }
                                }}
                                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-cyan-500/30 text-cyan-300 font-header font-bold text-xs uppercase tracking-wider transition-all"
                            >
                                Request $0 AC Cleaning &darr;
                            </a>
                        </div>
                    </div>

                    {expressError && (
                        <div role="alert" className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-xs font-sans">
                            {expressError}{' '}
                            <a href="tel:8084881111" className="underline font-bold text-white">
                                Call (808) 488-1111
                            </a>
                        </div>
                    )}

                    {/* Mobile Quick-Buy Strip (md:hidden) — avoids hidden column-5 buy buttons inside horizontal table scroll */}
                    <div className="md:hidden mb-5 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-mono uppercase tracking-wider text-cyan-300 font-bold">
                                1-Tap In-Stock {city} Buy
                            </span>
                            {!isOuterPickupOnlyZone ? (
                                <div className="inline-flex rounded-lg bg-slate-950 border border-white/15 p-0.5 text-[9px] font-mono">
                                    <button
                                        type="button"
                                        onClick={() => setTableFulfillment('pickup')}
                                        className={`px-2 py-1 rounded font-bold uppercase transition-colors ${
                                            tableFulfillment === 'pickup' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400'
                                        }`}
                                    >
                                        Pickup $0
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setTableFulfillment('delivery')}
                                        className={`px-2 py-1 rounded font-bold uppercase transition-colors ${
                                            tableFulfillment === 'delivery' ? 'bg-cyan-400 text-slate-950' : 'text-slate-400'
                                        }`}
                                    >
                                        +$50 {city} Deliv.
                                    </button>
                                </div>
                            ) : (
                                <span className="text-[9px] font-mono text-emerald-300 font-bold uppercase">Waipahu Pickup $0</span>
                            )}
                        </div>
                        <div className="grid grid-cols-1 gap-2">
                            {[
                                { id: 11, label: 'LG 8k Std 115V (Budget)', room: 'Bedroom • 150–280 sq ft', rebate: false, href: '/shop/11-lg-8-000-btu-lw8024rd' },
                                { id: 1, label: 'LG 6k Dual Inv (44dB)', room: 'Bedroom • 120–220 sq ft', rebate: true, href: '/shop/1-lg-dual-inverter-6-000-btu-lw6023ivsm' },
                                { id: 3, label: 'LG 10k Dual Inv 115V', room: 'Master • 250–330 sq ft', rebate: true, href: '/shop/3-lg-dual-inverter-10-000-btu-lw1022ivsm' },
                                { id: 5, label: 'LG 14k Max 115V Inv', room: 'Large Room • 350–450 sq ft', rebate: true, href: '/shop/5-lg-dual-inverter-14-000-btu-lw1522fvsm' },
                                { id: 15, label: 'GE 12k 26" Wall R-32', room: 'Condo Sleeve • 250–390 sq ft', rebate: true, href: '/shop/15-ge-12-000-btu-ajcq12axxwa' },
                                { id: 6, label: 'LG 18k Dual Inv 230V', room: 'Open Layout • 500–600 sq ft', rebate: true, href: '/shop/6-lg-dual-inverter-18-000-btu-lw1822ivsm' },
                            ].map((card) => {
                                const prod = getProd(card.id);
                                const price = prod?.price ?? 0;
                                const inStock = (prod?.stock ?? 0) > 0;
                                const activeMode = isOuterPickupOnlyZone ? 'pickup' : tableFulfillment;
                                return (
                                    <div key={card.id} className="rounded-xl bg-slate-950/90 border border-white/10 p-3 flex items-center justify-between gap-2.5">
                                        <div className="min-w-0">
                                            <Link href={card.href} className="text-xs font-header font-black text-white hover:text-cyan-300 truncate block">
                                                {card.label}
                                            </Link>
                                            <div className="text-[10px] font-mono text-slate-400">
                                                {card.room}
                                                {card.rebate && <span className="text-emerald-400 font-bold"> • $45 Rebate</span>}
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            disabled={expressLoadingId !== null || !inStock}
                                            onClick={() => handleQuickBuy(card.id)}
                                            className="px-3 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-header font-black text-[10px] uppercase tracking-wider shrink-0 inline-flex items-center gap-1"
                                        >
                                            {expressLoadingId === card.id && <Loader2 className="size-3 animate-spin" />}
                                            <span>
                                                {!inStock
                                                    ? 'Sold Out'
                                                    : activeMode === 'delivery'
                                                      ? `Buy $${price + 50}`
                                                      : `Buy $${price}`}
                                            </span>
                                        </button>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs md:text-sm font-sans">
                            <thead>
                                <tr className="border-b border-slate-800 text-slate-400 font-mono uppercase text-[11px]">
                                    <th className="py-3 pr-4">Room Type in {city}</th>
                                    <th className="py-3 px-4">Oahu Single-Wall Sq. Ft.</th>
                                    <th className="py-3 px-4">Recommended LG / GE Model</th>
                                    <th className="py-3 px-4">Rebate &amp; HECO Impact</th>
                                    <th className="py-3 pl-4 text-right">
                                        {!isOuterPickupOnlyZone ? (
                                            <div className="inline-flex rounded-lg bg-slate-950 border border-white/15 p-0.5 text-[9px] font-mono">
                                                <button
                                                    type="button"
                                                    onClick={() => setTableFulfillment('pickup')}
                                                    className={`px-2 py-1 rounded font-bold uppercase transition-colors ${
                                                        tableFulfillment === 'pickup' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
                                                    }`}
                                                >
                                                    Pickup $0
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setTableFulfillment('delivery')}
                                                    className={`px-2 py-1 rounded font-bold uppercase transition-colors ${
                                                        tableFulfillment === 'delivery' ? 'bg-cyan-400 text-slate-950' : 'text-slate-400 hover:text-white'
                                                    }`}
                                                >
                                                    +$50 Delivery
                                                </button>
                                            </div>
                                        ) : (
                                            <span>Instant Waipahu Pickup ($0)</span>
                                        )}
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800/70 text-slate-300">
                                <tr>
                                    <td className="py-3.5 pr-4 font-bold text-white">Bedroom / Home Office</td>
                                    <td className="py-3.5 px-4">120 – 280 sq. ft. (6k–8k BTU)</td>
                                    <td className="py-3.5 px-4">
                                        <div className="flex flex-col gap-1">
                                            <Link href="/shop/1-lg-dual-inverter-6-000-btu-lw6023ivsm" className="text-cyan-400 hover:underline font-semibold">
                                                LG LW6023IVSM (6,000 BTU 44dB Dual Inv • ${(getProd(1)?.price ?? 560).toLocaleString()} {(getProd(1)?.stock ?? 1) > 0 ? 'In Stock' : 'Out of Stock'})
                                            </Link>
                                            <Link href="/shop/11-lg-8-000-btu-lw8024rd" className="text-slate-300 hover:underline text-xs font-medium">
                                                + LG LW8024RD (8,000 BTU Standard 115V • ${(getProd(11)?.price ?? 395).toLocaleString()} {(getProd(11)?.stock ?? 1) > 0 ? 'In Stock' : 'Out of Stock'})
                                            </Link>
                                        </div>
                                    </td>
                                    <td className="py-3.5 px-4 text-emerald-400 font-medium">LW6023IVSM: $45 Rebate (44dB) • LW8024RD: $395 Budget</td>
                                    <td className="py-3.5 pl-4 text-right">
                                        <div className="flex flex-col items-end gap-1.5">
                                            <button
                                                type="button"
                                                disabled={expressLoadingId !== null || (getProd(1)?.stock ?? 1) <= 0}
                                                onClick={() => handleQuickBuy(1)}
                                                className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-header font-black text-[11px] uppercase tracking-wider transition-all whitespace-nowrap inline-flex items-center gap-1"
                                            >
                                                {expressLoadingId === 1 && <Loader2 className="size-3 animate-spin" />}
                                                <span>{expressLoadingId === 1 ? 'Opening...' : (getProd(1)?.stock ?? 1) > 0 ? `Buy 6k ($${getProd(1)?.price ?? 560})` : '6k Sold Out'}</span>
                                            </button>
                                            <button
                                                type="button"
                                                disabled={expressLoadingId !== null || (getProd(11)?.stock ?? 1) <= 0}
                                                onClick={() => handleQuickBuy(11)}
                                                className="px-3 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 disabled:opacity-40 border border-cyan-500/30 text-cyan-300 font-header font-bold text-[10px] uppercase tracking-wider transition-all whitespace-nowrap inline-flex items-center gap-1"
                                            >
                                                {expressLoadingId === 11 && <Loader2 className="size-3 animate-spin" />}
                                                <span>{expressLoadingId === 11 ? 'Opening...' : (getProd(11)?.stock ?? 1) > 0 ? `Buy 8k ($${getProd(11)?.price ?? 395})` : '8k Sold Out'}</span>
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                                <tr>
                                    <td className="py-3.5 pr-4 font-bold text-white">Master Bedroom / Living Area (115V)</td>
                                    <td className="py-3.5 px-4">280 – 450 sq. ft. (10k–14k BTU)</td>
                                    <td className="py-3.5 px-4">
                                        <div className="flex flex-col gap-1">
                                            <Link href="/shop/3-lg-dual-inverter-10-000-btu-lw1022ivsm" className="text-cyan-400 hover:underline font-semibold">
                                                LG LW1022IVSM (10,000 BTU 115V • ${(getProd(3)?.price ?? 650).toLocaleString()} {(getProd(3)?.stock ?? 1) > 0 ? 'In Stock' : 'Out of Stock'})
                                            </Link>
                                            <Link href="/shop/5-lg-dual-inverter-14-000-btu-lw1522fvsm" className="text-emerald-400 hover:underline text-xs font-medium">
                                                + LG LW1522FVSM (14,000 BTU Max 115V • ${(getProd(5)?.price ?? 785).toLocaleString()} {(getProd(5)?.stock ?? 1) > 0 ? 'In Stock' : 'Out of Stock'})
                                            </Link>
                                        </div>
                                    </td>
                                    <td className="py-3.5 px-4 text-emerald-400 font-medium">$45 Rebate • Standard 115V Plug</td>
                                    <td className="py-3.5 pl-4 text-right">
                                        <div className="flex flex-col items-end gap-1.5">
                                            <button
                                                type="button"
                                                disabled={expressLoadingId !== null || (getProd(3)?.stock ?? 1) <= 0}
                                                onClick={() => handleQuickBuy(3)}
                                                className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-header font-black text-[11px] uppercase tracking-wider transition-all whitespace-nowrap inline-flex items-center gap-1"
                                            >
                                                {expressLoadingId === 3 && <Loader2 className="size-3 animate-spin" />}
                                                <span>{expressLoadingId === 3 ? 'Opening...' : (getProd(3)?.stock ?? 1) > 0 ? `Buy 10k ($${getProd(3)?.price ?? 650})` : '10k Sold Out'}</span>
                                            </button>
                                            <button
                                                type="button"
                                                disabled={expressLoadingId !== null || (getProd(5)?.stock ?? 1) <= 0}
                                                onClick={() => handleQuickBuy(5)}
                                                className="px-3 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 disabled:opacity-40 border border-cyan-500/30 text-cyan-300 font-header font-bold text-[10px] uppercase tracking-wider transition-all whitespace-nowrap inline-flex items-center gap-1"
                                            >
                                                {expressLoadingId === 5 && <Loader2 className="size-3 animate-spin" />}
                                                <span>{expressLoadingId === 5 ? 'Opening...' : (getProd(5)?.stock ?? 1) > 0 ? `Buy 14k ($${getProd(5)?.price ?? 785})` : '14k Sold Out'}</span>
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                                <tr>
                                    <td className="py-3.5 pr-4 font-bold text-white">26&quot; Condo Thru-the-Wall Sleeve</td>
                                    <td className="py-3.5 px-4">250 – 450 sq. ft. (8.2k–12k BTU)</td>
                                    <td className="py-3.5 px-4">
                                        <Link href="/shop/15-ge-12-000-btu-ajcq12axxwa" className="text-cyan-400 hover:underline font-semibold">
                                            GE AJCQ12AXXWA (R-32 Inverter • ${(getProd(15)?.price ?? 1200).toLocaleString()} {(getProd(15)?.stock ?? 1) > 0 ? 'In Stock' : 'Out of Stock'})
                                        </Link>
                                    </td>
                                    <td className="py-3.5 px-4 text-emerald-400 font-medium">$45 Rebate • True 26&quot; Wall Sleeve Fit</td>
                                    <td className="py-3.5 pl-4 text-right">
                                        <button
                                            type="button"
                                            disabled={expressLoadingId !== null || (getProd(15)?.stock ?? 1) <= 0}
                                            onClick={() => handleQuickBuy(15)}
                                            className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-header font-black text-[11px] uppercase tracking-wider transition-all whitespace-nowrap inline-flex items-center gap-1"
                                        >
                                            {expressLoadingId === 15 && <Loader2 className="size-3 animate-spin" />}
                                            <span>{expressLoadingId === 15 ? 'Opening...' : (getProd(15)?.stock ?? 1) > 0 ? `Buy GE 12k ($${(getProd(15)?.price ?? 1200).toLocaleString()})` : 'GE 12k Sold Out'}</span>
                                        </button>
                                    </td>
                                </tr>
                                <tr>
                                    <td className="py-3.5 pr-4 font-bold text-white">Living Room / Open Layout</td>
                                    <td className="py-3.5 px-4">500 – 1,000+ sq. ft. (18k–23.5k BTU)</td>
                                    <td className="py-3.5 px-4">
                                        <Link href="/shop/6-lg-dual-inverter-18-000-btu-lw1822ivsm" className="text-cyan-400 hover:underline font-semibold">
                                            LG LW1822IVSM (18,000 BTU 230V • ${(getProd(6)?.price ?? 925).toLocaleString()} {(getProd(6)?.stock ?? 1) > 0 ? 'In Stock' : 'Out of Stock'})
                                        </Link>
                                    </td>
                                    <td className="py-3.5 px-4 text-emerald-400 font-medium">$45 Rebate • Heavy Dehumidification</td>
                                    <td className="py-3.5 pl-4 text-right">
                                        <button
                                            type="button"
                                            disabled={expressLoadingId !== null || (getProd(6)?.stock ?? 1) <= 0}
                                            onClick={() => handleQuickBuy(6)}
                                            className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-header font-black text-[11px] uppercase tracking-wider transition-all whitespace-nowrap inline-flex items-center gap-1"
                                        >
                                            {expressLoadingId === 6 && <Loader2 className="size-3 animate-spin" />}
                                            <span>{expressLoadingId === 6 ? 'Opening...' : (getProd(6)?.stock ?? 1) > 0 ? `Buy 18k ($${getProd(6)?.price ?? 925})` : '18k Sold Out'}</span>
                                        </button>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Trust & Standards Section: Reinforcing the Local Entity */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-12 border-t border-slate-800/50 mt-4">
                    <div className="flex flex-col items-center md:items-start text-center md:text-left gap-4 group">
                        <Truck className="w-10 h-10 text-[#00E5FF] opacity-80 group-hover:opacity-100 group-hover:scale-110 transition-all duration-300" strokeWidth={1.5} />
                        <h4 className="font-header font-black text-lg text-white uppercase tracking-widest">Fast Dispatch</h4>
                        <p className="text-sm text-slate-400 font-light leading-relaxed">We maintain a localized fleet ready to service the {city} area with protective floor drop cloths and $0 Free In-Home Estimates.</p>
                    </div>
                    <div className="flex flex-col items-center md:items-start text-center md:text-left gap-4 group">
                        <Package className="w-10 h-10 text-[#00E5FF] opacity-80 group-hover:opacity-100 group-hover:scale-110 transition-all duration-300" strokeWidth={1.5} />
                        <h4 className="font-header font-black text-lg text-white uppercase tracking-widest">Waipahu Warehouse</h4>
                        <p className="text-sm text-slate-400 font-light leading-relaxed">
                            {isOuterPickupOnlyZone
                                ? `16 LG & GE models ($395–$1,200) stocked at 94-150 Leoleo St. #203, Waipahu for free pickup by appointment or full-service ${city} technician installation.`
                                : `16 LG & GE models ($395–$1,200) stocked at 94-150 Leoleo St. #203, Waipahu for free pickup by appointment or $50 ${city} delivery.`}
                        </p>
                    </div>
                    <div className="flex flex-col items-center md:items-start text-center md:text-left gap-4 group">
                        <ShieldCheck className="w-10 h-10 text-[#00E5FF] opacity-80 group-hover:opacity-100 group-hover:scale-110 transition-all duration-300" strokeWidth={1.5} />
                        <h4 className="font-header font-black text-lg text-white uppercase tracking-widest">Trusted Since 2005</h4>
                        <p className="text-sm text-slate-400 font-light leading-relaxed">Waipahu Warehouse Direct &bull; Insured Oahu Cooling Specialists &bull; Est. 2005 (4.9★ across 142 Oahu homeowner reviews).</p>
                    </div>
                </div>

            </div>
        </section>
    );
}
