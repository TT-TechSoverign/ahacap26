'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
    ArrowRight,
    CheckCircle2,
    ChevronDown,
    Loader2,
    Lock,
    ShieldCheck,
    Warehouse,
    Wrench,
} from 'lucide-react';
import { Breadcrumb } from '@/components/Breadcrumb';
import { BackToTop } from '@/components/BackToTop';
import { TrackedPhoneLink } from '@/components/TrackedPhoneLink';
import { WindowAcQuickShop } from '@/components/WindowAcQuickShop';
import { QuickEstimateCapture } from '@/components/QuickEstimateCapture';
import { focusTopmostLeadCaptureForm } from '@/lib/lead-scroll';
import { useCart } from '@/context/CartContext';
import { trackAbCtaClick, useAbVariant } from '@/lib/ab-testing';
import { resolveSellableStock, startExpressPickupCheckout } from '@/lib/express-pickup';
import { useLiveInventorySummary } from '@/lib/use-live-inventory';
import { isCampaignActive } from '@/lib/utils';
import { hasValidPromoPrice } from '@/lib/quick-find';
import { OahuEEATAuthorityBar } from '@/components/OahuEEATAuthorityBar';
import { ReviewsPavilion } from '@/components/ReviewsPavilion';

export interface PillarBreadcrumbItem {
    name: string;
    href?: string;
}

export interface PillarTableData {
    id: string;
    eyebrow: string;
    heading: string;
    intro: string;
    caption: string;
    columns: string[];
    rows: {
        rowHeader: string;
        rowHref?: string;
        productIds?: number[];
        serviceAction?: { label: string; service: string; notes?: string };
        cells: string[];
        highlight?: boolean;
    }[];
    footnote?: string;
}

const PILLAR_MPN_TO_PDP_SLUG: Array<[string, string]> = [
    ['LW6023IVSM', '/shop/1-lg-dual-inverter-6-000-btu-lw6023ivsm'],
    ['LW8022IVSM', '/shop/2-lg-dual-inverter-8-000-btu-lw8022ivsm'],
    ['LW1022IVSM', '/shop/3-lg-dual-inverter-10-000-btu-lw1022ivsm'],
    ['LW1222IVSM', '/shop/4-lg-dual-inverter-12-000-btu-lw1222ivsm'],
    ['LW1522FVSM', '/shop/5-lg-dual-inverter-14-000-btu-lw1522fvsm'],
    ['LW1822IVSM', '/shop/6-lg-dual-inverter-18-000-btu-lw1822ivsm'],
    ['LW2422IVSM', '/shop/7-lg-dual-inverter-23-500-btu-lw2422ivsm'],
    ['LW8023HRSM', '/shop/8-lg-7-600-btu-lw8023hrsm'],
    ['LW1823HRSM', '/shop/9-lg-18-000-btu-lw1823hrsm'],
    ['LW2423HRSM', '/shop/10-lg-23-000-btu-lw2423hrsm'],
    ['LW8024RD', '/shop/11-lg-8-000-btu-lw8024rd'],
    ['LW1217ERSM1', '/shop/12-lg-12-000-btu-lw1217ersm1'],
    ['AJCQ08AWJ', '/shop/13-ge-8-200-btu-ajcq08awj'],
    ['AJCQ10AWJ', '/shop/14-ge-10-000-btu-ajcq10awj'],
    ['AJCQ12AXXWA', '/shop/15-ge-12-000-btu-ajcq12axxwa'],
    ['RAB26A', '/shop/16-ge-rab26a-wall-casement'],
];

function resolvePillarRowPdpHref(rowHeader: string, explicitHref?: string): string | null {
    if (explicitHref) return explicitHref;
    const upper = (rowHeader || '').toUpperCase();
    for (const [mpn, href] of PILLAR_MPN_TO_PDP_SLUG) {
        if (upper.includes(mpn)) return href;
    }
    return null;
}

function resolvePillarRowProductId(rowHeader: string, explicitHref?: string): number | null {
    const href = resolvePillarRowPdpHref(rowHeader, explicitHref);
    if (!href) return null;
    const m = href.match(/\/shop\/(\d+)-/);
    return m ? Number(m[1]) : null;
}

function resolvePillarRowProductIds(row: {
    rowHeader: string;
    rowHref?: string;
    productIds?: number[];
    cells: string[];
}): number[] {
    if (Array.isArray(row.productIds) && row.productIds.length > 0) {
        return row.productIds.filter((id) => Number.isInteger(id) && id >= 1 && id <= 16);
    }
    const single = resolvePillarRowProductId(row.rowHeader, row.rowHref);
    if (single !== null) return [single];
    const joinedCells = (row.cells || []).join(' ').toUpperCase();
    const found: number[] = [];
    for (const [mpn, href] of PILLAR_MPN_TO_PDP_SLUG) {
        if (joinedCells.includes(mpn)) {
            const m = href.match(/\/shop\/(\d+)-/);
            if (m) {
                const pid = Number(m[1]);
                if (!found.includes(pid)) found.push(pid);
            }
        }
    }
    return found.slice(0, 2);
}

export interface PillarSectionCard {
    code: string;
    title: string;
    paragraphs: string[];
    bullets?: string[];
}

export interface PillarChecklistBox {
    eyebrow: string;
    heading: string;
    description: string;
    items: string[];
    relatedLinks: { label: string; href: string }[];
}

export interface PillarFaqItem {
    q: string;
    a: string;
}

export interface OahuPillarPageProps {
    breadcrumbs: PillarBreadcrumbItem[];
    badge: string;
    h1Main: string;
    h1Highlight: string;
    leadParagraph: string;
    primaryCta: { label: string; href: string };
    phoneEventLabel: string;
    table: PillarTableData;
    deepDiveEyebrow: string;
    deepDiveHeading: string;
    deepDiveIntro: string;
    cards: PillarSectionCard[];
    checklist: PillarChecklistBox;
    faqsHeading: string;
    faqs: PillarFaqItem[];
    quickShopModelIds: number[];
    quickShopTitle: string;
    quickShopSubheading: string;
    eeatTopicTitle: string;
    reviewsTitle: string;
    reviewsSubtitle: string;
}

export function OahuPillarPageBody({
    breadcrumbs,
    badge,
    h1Main,
    h1Highlight,
    leadParagraph,
    primaryCta,
    phoneEventLabel,
    table,
    deepDiveEyebrow,
    deepDiveHeading,
    deepDiveIntro,
    cards,
    checklist,
    faqsHeading,
    faqs,
    quickShopModelIds,
    quickShopTitle,
    quickShopSubheading,
    eeatTopicTitle,
    reviewsTitle,
    reviewsSubtitle,
}: OahuPillarPageProps) {
    const [openFaq, setOpenFaq] = useState<number | null>(0);
    const { items: cartItems, addToCart, syncInventory } = useCart();
    const { products: liveProducts } = useLiveInventorySummary();
    const [tableExpressId, setTableExpressId] = useState<number | null>(null);
    const [tableExpressError, setTableExpressError] = useState<string | null>(null);
    const [tableFulfillment, setTableFulfillment] = useState<'pickup' | 'delivery'>('pickup');
    const cardAbVariant = useAbVariant('exp_card_express_cta');
    const fulfillAbVariant = useAbVariant('exp_quickshop_fulfillment');
    const hasBuyableTableRows = table.rows.some((r) => resolvePillarRowProductIds(r).length > 0);
    const hasActionableTableRows = hasBuyableTableRows || table.rows.some((r) => Boolean(r.serviceAction));
    const campaignActive = isCampaignActive();

    useEffect(() => {
        const onPageShow = () => setTableExpressId(null);
        window.addEventListener('pageshow', onPageShow);
        return () => window.removeEventListener('pageshow', onPageShow);
    }, []);

    return (
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
            <div className="mb-6">
                <Breadcrumb items={breadcrumbs} />
            </div>

            {/* Hero */}
            <section className="text-center mb-12 sm:mb-16">
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 font-mono text-[11px] font-bold uppercase tracking-wider mb-6">
                    <Warehouse className="size-3.5 shrink-0" />
                    <span>{badge}</span>
                </div>

                <h1 className="text-3xl sm:text-5xl lg:text-6xl font-header font-black uppercase tracking-tight text-white mb-6 leading-tight">
                    {h1Main} <span className="text-primary italic">{h1Highlight}</span>
                </h1>

                <p className="max-w-3xl mx-auto text-slate-300 text-sm sm:text-base leading-relaxed mb-6">
                    {leadParagraph}
                </p>

                <nav
                    aria-label="Guide Quick Jump"
                    className="flex flex-wrap items-center justify-center gap-2 mb-8 text-[11px] font-mono"
                >
                    <a
                        href="#in-stock-waipahu-models"
                        className="px-3 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 font-bold transition-colors"
                    >
                        Order In-Stock Units ($395+) &darr;
                    </a>
                    <a
                        href={`#${table.id}`}
                        className="px-3 py-1 rounded-lg bg-white/5 hover:bg-primary/15 border border-white/10 text-cyan-400 transition-colors"
                    >
                        Comparison &amp; Spec Table
                    </a>
                    <a
                        href="#oahu-engineering-analysis"
                        className="px-3 py-1 rounded-lg bg-white/5 hover:bg-primary/15 border border-white/10 text-cyan-400 transition-colors"
                    >
                        Oahu Technical Breakdown
                    </a>
                    <a
                        href="#oahu-field-checklist"
                        className="px-3 py-1 rounded-lg bg-white/5 hover:bg-primary/15 border border-white/10 text-cyan-400 transition-colors"
                    >
                        Buyer &amp; Homeowner Checklist
                    </a>
                    <a
                        href="#guide-faqs"
                        className="px-3 py-1 rounded-lg bg-white/5 hover:bg-primary/15 border border-white/10 text-cyan-400 transition-colors"
                    >
                        Expert FAQs
                    </a>
                    <a
                        href="#quick-estimate"
                        className="px-3 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 transition-colors"
                    >
                        $0 Free Estimate Form
                    </a>
                </nav>

                {(() => {
                    const isEstimatePrimary = /(?:estimate|install|book|assess|quote|clean)/i.test(primaryCta.label);
                    const hasExplicitRouteHref = Boolean(primaryCta.href && primaryCta.href.startsWith('/') && !primaryCta.href.startsWith('/#'));
                    const primaryInPageHref = isEstimatePrimary ? '#quick-estimate' : '#in-stock-waipahu-models';
                    const secondaryInPageHref = isEstimatePrimary ? '#in-stock-waipahu-models' : '#quick-estimate';
                    const secondaryLabel = isEstimatePrimary
                        ? 'Order In-Stock ACs ($395+) ↓'
                        : 'Request $0 Free Estimate ↓';
                    return (
                        <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center gap-3">
                            <a
                                href={primaryInPageHref}
                                onClick={(e) => {
                                    if (primaryInPageHref === '#quick-estimate' && focusTopmostLeadCaptureForm({ explicitId: 'pillar-hero-callback' })) {
                                        e.preventDefault();
                                    }
                                }}
                                className="w-full sm:w-auto px-7 py-4 rounded-xl bg-primary text-slate-950 font-header font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 hover:bg-cyan-300 transition-all shadow-lg shadow-primary/20 hover:scale-[1.02]"
                            >
                                <span>{primaryCta.label}</span>
                                <ArrowRight className="size-4" />
                            </a>
                            <a
                                href={secondaryInPageHref}
                                onClick={(e) => {
                                    if (secondaryInPageHref === '#quick-estimate' && focusTopmostLeadCaptureForm({ explicitId: 'pillar-hero-callback' })) {
                                        e.preventDefault();
                                    }
                                }}
                                className="w-full sm:w-auto px-6 py-4 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 font-header font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-all"
                            >
                                <span>{secondaryLabel}</span>
                            </a>
                            {hasExplicitRouteHref && (
                                <Link
                                    href={primaryCta.href}
                                    prefetch={false}
                                    className="w-full sm:w-auto px-5 py-4 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-cyan-500/30 text-cyan-300 font-header font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all"
                                >
                                    <span>{isEstimatePrimary ? 'Full Service Hub' : 'Full 16-Model Shop'}</span>
                                    <ArrowRight className="size-3.5" />
                                </Link>
                            )}
                            <TrackedPhoneLink
                                phone="8084881111"
                                display="(808) 488-1111"
                                eventLabel={phoneEventLabel}
                                className="w-full sm:w-auto px-6 py-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-header font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-all"
                            />
                        </div>
                    );
                })()}

                {(() => {
                    const isServiceFirstPillar =
                        primaryCta.href.startsWith('/contact') ||
                        primaryCta.href.startsWith('#quick-estimate') ||
                        primaryCta.href.includes('installation') ||
                        primaryCta.href.includes('cleaning') ||
                        primaryCta.href.includes('repair') ||
                        primaryCta.href.includes('clean-vs-replace');
                    return (
                        <details
                            open={isServiceFirstPillar}
                            className="mt-4 max-w-2xl mx-auto rounded-2xl bg-slate-900/85 border border-cyan-500/30 text-left overflow-hidden shadow-lg"
                        >
                            <summary className="cursor-pointer list-none px-4 py-2.5 flex items-center justify-between gap-2 text-xs font-header font-bold uppercase tracking-wider text-cyan-300 hover:text-white transition-colors">
                                <span>⚡ Request Instant $0 Oahu Callback or Unit Hold Right Here</span>
                                <span className="font-mono text-[11px] text-emerald-400 shrink-0">
                                    {isServiceFirstPillar ? '2-Field Callback' : 'Open ↓'}
                                </span>
                            </summary>
                            <div className="px-3 pb-3 pt-1 border-t border-white/10">
                                <QuickEstimateCapture
                                    id="pillar-hero-callback"
                                    compact
                                    defaultService={
                                        eeatTopicTitle.toLowerCase().includes('clean') && eeatTopicTitle.toLowerCase().includes('replace')
                                            ? 'Window AC Clean-vs-Replace Assessment'
                                            : eeatTopicTitle.toLowerCase().includes('clean')
                                              ? 'Window AC Deep Cleaning & Sanitization'
                                              : eeatTopicTitle.toLowerCase().includes('repair') || eeatTopicTitle.toLowerCase().includes('diagnos') || eeatTopicTitle.toLowerCase().includes('troubleshoot')
                                                ? 'Window AC Diagnosis/Repair'
                                                : eeatTopicTitle.toLowerCase().includes('pickup') || eeatTopicTitle.toLowerCase().includes('warehouse')
                                                  ? 'Waipahu Warehouse Pickup Inquiry'
                                                  : eeatTopicTitle.toLowerCase().includes('sleeve') || eeatTopicTitle.toLowerCase().includes('26')
                                                    ? '26" Thru-The-Wall AC Replacement'
                                                    : 'Window AC Installation'
                                    }
                                    heading="Request $0 Oahu Sizing, Hold or Estimate Callback"
                                    subheading="By Appointment First • Enter your name & phone—our Waipahu desk will call you back before any charge."
                                    contextLabel={`Pillar Hero Instant Callback: ${eeatTopicTitle}`}
                                />
                            </div>
                        </details>
                    );
                })()}
            </section>

            <div className="mb-16">
                <WindowAcQuickShop
                    modelIds={quickShopModelIds}
                    title={quickShopTitle}
                    subheading={quickShopSubheading}
                    estimateHref="#quick-estimate"
                />
            </div>

            {/* Semantic Comparison / Engineering Table */}
            <section className="mb-16 rounded-3xl bg-slate-900/80 border border-white/10 p-6 sm:p-8">
                <span className="font-mono text-[10px] text-primary uppercase tracking-[0.28em] font-bold block mb-2">
                    {table.eyebrow}
                </span>
                <h2 className="text-2xl sm:text-3xl font-header font-black uppercase text-white tracking-tight mb-3">
                    {table.heading}
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed mb-6">
                    {table.intro}
                </p>

                {hasBuyableTableRows && (
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                        <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                            1-Tap Stripe Checkout (Apple Pay / Google Pay / Card):
                        </span>
                        <div className="inline-flex rounded-lg bg-slate-950 border border-white/15 p-0.5 text-[10px] font-mono">
                            <button
                                type="button"
                                onClick={() => {
                                    setTableFulfillment('pickup');
                                    trackAbCtaClick('exp_quickshop_fulfillment', fulfillAbVariant, 'pillar_table_toggle_pickup');
                                }}
                                className={`px-2.5 py-1 rounded font-bold uppercase transition-colors ${
                                    tableFulfillment === 'pickup' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
                                }`}
                            >
                                Free Waipahu Pickup ($0)
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setTableFulfillment('delivery');
                                    trackAbCtaClick('exp_quickshop_fulfillment', fulfillAbVariant, 'pillar_table_toggle_delivery');
                                }}
                                className={`px-2.5 py-1 rounded font-bold uppercase transition-colors ${
                                    tableFulfillment === 'delivery' ? 'bg-cyan-400 text-slate-950' : 'text-slate-400 hover:text-white'
                                }`}
                            >
                                +$50 Oahu Delivery
                            </button>
                        </div>
                    </div>
                )}

                {tableExpressError && (
                    <div role="alert" className="mb-3 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-xs">
                        {tableExpressError}{' '}
                        <a href="tel:8084881111" className="underline font-bold text-white">
                            Call (808) 488-1111
                        </a>
                    </div>
                )}
                <div className="overflow-x-auto rounded-2xl border border-white/10 bg-slate-950/90">
                    <table id={table.id} className="scroll-mt-28 md:scroll-mt-48 w-full text-left border-collapse text-xs">
                        <caption className="sr-only">{table.caption}</caption>
                        <thead>
                            <tr className="border-b border-white/10 bg-white/[0.04] font-mono text-[10px] uppercase tracking-wider text-slate-400">
                                {table.columns.map((col, idx) => (
                                    <th key={idx} scope="col" className="py-3 px-4">
                                        {col}
                                    </th>
                                ))}
                                {hasActionableTableRows && (
                                    <th scope="col" className="py-3 px-4 whitespace-nowrap">
                                        1-Tap Order / Hold / Quote
                                    </th>
                                )}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5 text-slate-200">
                            {table.rows.map((row, rIdx) => {
                                const rowPids = resolvePillarRowProductIds(row);
                                const rowPid = rowPids[0] ?? null;
                                const rowProds = rowPids
                                    .map((pid) => liveProducts.find((p) => p.id === pid))
                                    .filter((p): p is NonNullable<typeof p> => Boolean(p))
                                    .map((p) => ({
                                        prod: p,
                                        sellable: resolveSellableStock(p as any, Number(p.stock || 0)),
                                        price: campaignActive && hasValidPromoPrice(p.price, p.promo_price) ? Number(p.promo_price) : Number(p.price),
                                    }));
                                const buyableRowProds = rowProds.filter((x) => x.sellable > 0);
                                return (
                                <tr
                                    key={rIdx}
                                    className={row.highlight ? 'bg-cyan-500/[0.06]' : 'hover:bg-white/[0.02]'}
                                >
                                    <th scope="row" className="py-3 px-4 font-bold text-white whitespace-nowrap">
                                        {(() => {
                                            const pdpHref = resolvePillarRowPdpHref(row.rowHeader, row.rowHref);
                                            return pdpHref ? (
                                                <Link href={pdpHref} className="hover:text-cyan-300 underline decoration-white/25 hover:decoration-cyan-300 underline-offset-2 transition-colors">
                                                    {row.rowHeader}
                                                </Link>
                                            ) : (
                                                row.rowHeader
                                            );
                                        })()}
                                    </th>
                                    {row.cells.map((cell, cIdx) => (
                                        <td
                                            key={cIdx}
                                            className={`py-3 px-4 ${
                                                cIdx === 0 ? 'font-mono text-cyan-300' : 'text-slate-200'
                                            }`}
                                        >
                                            {cell}
                                        </td>
                                    ))}
                                    {hasActionableTableRows && (
                                        <td className="py-2.5 px-4 whitespace-nowrap">
                                            {buyableRowProds.length > 0 ? (
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    {buyableRowProds.map(({ prod: rp, price: rPrice }) => (
                                                        <button
                                                            key={rp.id}
                                                            type="button"
                                                            disabled={tableExpressId !== null}
                                                            onClick={async () => {
                                                                setTableExpressError(null);
                                                                setTableExpressId(rp.id);
                                                                trackAbCtaClick('exp_card_express_cta', cardAbVariant, `pillar_table_express_${tableFulfillment}`);
                                                                trackAbCtaClick('exp_quickshop_fulfillment', fulfillAbVariant, `pillar_table_express_${tableFulfillment}`);
                                                                try {
                                                                    await startExpressPickupCheckout({
                                                                        product: rp,
                                                                        activePrice: rPrice,
                                                                        fulfillmentMode: tableFulfillment,
                                                                        cartItems,
                                                                        addToCart,
                                                                        syncInventory,
                                                                    });
                                                                } catch (err: any) {
                                                                    setTableExpressError(
                                                                        err?.message || 'Unable to open Express Checkout. Call (808) 488-1111.'
                                                                    );
                                                                    setTableExpressId(null);
                                                                }
                                                            }}
                                                            className="px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-header font-black text-[10px] uppercase tracking-wider inline-flex items-center gap-1 disabled:opacity-60"
                                                        >
                                                            {tableExpressId === rp.id ? (
                                                                <Loader2 className="size-3 animate-spin" />
                                                            ) : (
                                                                <Lock className="size-3" />
                                                            )}
                                                            <span>
                                                                {buyableRowProds.length > 1
                                                                    ? `${rp.key_spec || `${Math.round((rp.btu || 0) / 1000)}k`} $${tableFulfillment === 'delivery' ? (rPrice + 50).toLocaleString() : rPrice.toLocaleString()}`
                                                                    : tableFulfillment === 'delivery'
                                                                      ? `+$50 Deliv. $${(rPrice + 50).toLocaleString()}`
                                                                      : `Pickup $${rPrice.toLocaleString()}`}
                                                            </span>
                                                        </button>
                                                    ))}
                                                </div>
                                            ) : row.serviceAction ? (
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        focusTopmostLeadCaptureForm({
                                                            explicitId: 'pillar-hero-callback',
                                                            prefill: {
                                                                service: row.serviceAction!.service,
                                                                notes: row.serviceAction!.notes || `${row.rowHeader} inquiry`,
                                                            },
                                                        })
                                                    }
                                                    className="px-2.5 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-200 font-header font-bold text-[10px] uppercase tracking-wider transition-colors"
                                                >
                                                    {row.serviceAction.label}
                                                </button>
                                            ) : rowPid ? (
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        focusTopmostLeadCaptureForm({
                                                            prefill: {
                                                                service: 'Waipahu Warehouse Pickup Inquiry',
                                                                notes: `Restock / in-stock alternative request for ${row.rowHeader}`,
                                                            },
                                                        })
                                                    }
                                                    className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-300 font-header font-bold text-[10px] uppercase tracking-wider"
                                                >
                                                    $0 Stock Alert
                                                </button>
                                            ) : (
                                                <span className="text-slate-500 text-[10px] font-mono">—</span>
                                            )}
                                        </td>
                                    )}
                                </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>

                {table.footnote && (
                    <p className="text-[11px] text-slate-400 font-mono mt-4 leading-relaxed">
                        {table.footnote}
                    </p>
                )}
            </section>

            {/* 4-Card Oahu Engineering Deep-Dive */}
            <section id="oahu-engineering-analysis" className="scroll-mt-28 md:scroll-mt-48 mb-16">
                <div className="text-center mb-10">
                    <span className="font-mono text-xs text-primary uppercase font-bold tracking-wider block mb-2">
                        {deepDiveEyebrow}
                    </span>
                    <h2 className="text-2xl sm:text-4xl font-header font-black uppercase text-white tracking-tight mb-3">
                        {deepDiveHeading}
                    </h2>
                    <p className="max-w-3xl mx-auto text-xs sm:text-sm text-slate-300 leading-relaxed">
                        {deepDiveIntro}
                    </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {cards.map((card, idx) => (
                        <article
                            key={idx}
                            className="p-6 rounded-2xl bg-surface-dark border border-white/10 hover:border-primary/40 transition-all space-y-3"
                        >
                            <div className="flex items-center gap-3">
                                <div className="size-8 rounded-lg bg-primary/10 border border-primary/30 flex items-center justify-center text-primary font-mono font-bold text-xs shrink-0">
                                    {card.code}
                                </div>
                                <h3 className="font-header font-bold text-base uppercase text-white">
                                    {card.title}
                                </h3>
                            </div>
                            {card.paragraphs.map((p, pIdx) => (
                                <p key={pIdx} className="text-xs sm:text-sm text-slate-300 font-sans leading-relaxed">
                                    {p}
                                </p>
                            ))}
                            {card.bullets && card.bullets.length > 0 && (
                                <ul className="space-y-1.5 pt-1 text-xs text-slate-200">
                                    {card.bullets.map((b, bIdx) => (
                                        <li key={bIdx} className="flex items-start gap-2">
                                            <CheckCircle2 className="size-3.5 text-emerald-400 shrink-0 mt-0.5" />
                                            <span>{b}</span>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </article>
                    ))}
                </div>
            </section>

            {/* Oahu Field Checklist & Related Canonical Hubs */}
            <section
                id="oahu-field-checklist"
                className="scroll-mt-28 md:scroll-mt-48 mb-16 p-6 sm:p-8 rounded-3xl bg-slate-900/80 border border-white/10"
            >
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                    <div className="lg:col-span-7 space-y-4">
                        <div className="inline-flex items-center gap-2 text-emerald-400 font-mono text-[10px] uppercase tracking-[0.25em] font-bold">
                            <ShieldCheck className="size-4" />
                            <span>{checklist.eyebrow}</span>
                        </div>
                        <h2 className="text-2xl sm:text-3xl font-header font-black uppercase text-white tracking-tight">
                            {checklist.heading}
                        </h2>
                        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                            {checklist.description}
                        </p>
                        <ul className="space-y-2.5 pt-1">
                            {checklist.items.map((item, idx) => (
                                <li key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-200">
                                    <CheckCircle2 className="size-4 text-primary shrink-0 mt-0.5" />
                                    <span>{item}</span>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div className="lg:col-span-5 p-6 rounded-2xl bg-white/[0.02] border border-white/10 space-y-4">
                        <div className="flex items-center gap-2 text-cyan-400 font-header font-bold text-sm uppercase">
                            <Wrench className="size-4" />
                            <span>Related Oahu Cooling Guides</span>
                        </div>
                        <p className="text-xs text-slate-400 leading-relaxed">
                             Waipahu Warehouse Direct &bull; Insured Oahu Cooling Specialists &bull; Est. 2005. Explore connected sizing, installation, and fulfillment guides:
                        </p>
                        <div className="space-y-2">
                            {checklist.relatedLinks.map((rl, idx) => (
                                <Link
                                    key={idx}
                                    href={rl.href}
                                    prefetch={false}
                                    className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-slate-950/70 hover:bg-primary/15 border border-white/10 hover:border-primary/40 text-xs font-semibold text-white hover:text-cyan-300 transition-all"
                                >
                                    <span>{rl.label}</span>
                                    <ArrowRight className="size-3.5 shrink-0 text-cyan-400" />
                                </Link>
                            ))}
                        </div>
                    </div>
                </div>
            </section>

            <QuickEstimateCapture
                compact
                defaultService={
                    eeatTopicTitle.toLowerCase().includes('clean') && eeatTopicTitle.toLowerCase().includes('replace')
                        ? 'Window AC Clean-vs-Replace Assessment'
                        : eeatTopicTitle.toLowerCase().includes('clean')
                          ? 'Window AC Deep Cleaning & Sanitization'
                          : eeatTopicTitle.toLowerCase().includes('repair') || eeatTopicTitle.toLowerCase().includes('diagnos') || eeatTopicTitle.toLowerCase().includes('troubleshoot')
                              ? 'Window AC Diagnosis/Repair'
                              : eeatTopicTitle.toLowerCase().includes('pickup') || eeatTopicTitle.toLowerCase().includes('warehouse')
                                  ? 'Waipahu Warehouse Pickup Inquiry'
                                  : eeatTopicTitle.toLowerCase().includes('sleeve') || eeatTopicTitle.toLowerCase().includes('26')
                                      ? '26" Thru-The-Wall AC Replacement'
                                      : 'Window AC Installation'
                }
                contextLabel={`Pillar Guide: ${h1Main}`}
            />

            {/* FAQs */}
            <section id="guide-faqs" className="scroll-mt-28 md:scroll-mt-48 mb-16">
                <div className="text-center mb-8">
                    <h2 className="text-2xl sm:text-3xl font-header font-black uppercase text-white tracking-tight">
                        {faqsHeading}
                    </h2>
                </div>

                <div className="space-y-3 max-w-3xl mx-auto">
                    {faqs.map((faq, idx) => (
                        <div
                            key={idx}
                            className="rounded-xl bg-white/[0.02] border border-white/10 overflow-hidden"
                        >
                            <button
                                onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                                className="w-full p-4 sm:p-5 text-left flex items-center justify-between gap-4 font-header font-bold text-sm text-white hover:text-primary transition-colors"
                            >
                                <span>{faq.q}</span>
                                <ChevronDown
                                    className={`size-4 shrink-0 transition-transform ${
                                        openFaq === idx ? 'rotate-180 text-primary' : 'text-slate-400'
                                    }`}
                                />
                            </button>
                            <div
                                className={`px-4 sm:px-5 pb-5 text-xs sm:text-sm text-slate-300 leading-relaxed font-sans border-t border-white/5 pt-3 ${
                                    openFaq === idx ? 'block' : 'hidden'
                                }`}
                            >
                                {faq.a}
                            </div>
                        </div>
                    ))}
                </div>
            </section>

            <OahuEEATAuthorityBar topicTitle={eeatTopicTitle} />

            <ReviewsPavilion
                variant="compact"
                title={reviewsTitle}
                subtitle={reviewsSubtitle}
            />

            <BackToTop />
        </div>
    );
}
