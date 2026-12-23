'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Clock, Loader2, Lock, ShieldCheck, Sparkles, Truck, Warehouse } from 'lucide-react';
import { appendLeadAttribution, trackFunnelEvent } from '@/lib/tracking';
import { expandBareOahuZipToTown } from '@/lib/oahu-zip-coverage';
import { INITIAL_CATALOG_PRODUCTS } from '@/lib/catalog-seed';
import { resolveSellableStock, startExpressPickupCheckout } from '@/lib/express-pickup';
import { useLiveInventorySummary } from '@/lib/use-live-inventory';
import { generateProductSlug, isCampaignActive } from '@/lib/utils';
import { hasValidPromoPrice, QUALIFYING_REBATE_IDS } from '@/lib/quick-find';

function getPreorderAlternativeIds(productId: number): number[] {
    if (productId === 2) return [1, 3, 11];
    if (productId === 10) return [7, 9];
    if ([13, 14, 15].includes(productId)) return [15, 13, 8].filter((id) => id !== productId);
    return [1, 3, 4, 11].filter((id) => id !== productId);
}

interface PreorderPriorityCardProps {
    productId: number;
    productName: string;
    unitPrice: number;
    defaultExpanded?: boolean;
}

export function PreorderPriorityCard({ productId, productName, unitPrice, defaultExpanded = true }: PreorderPriorityCardProps) {
    const { products: liveCatalog } = useLiveInventorySummary();
    const [altFulfillment, setAltFulfillment] = useState<'pickup' | 'delivery'>('pickup');
    const [altLoadingId, setAltLoadingId] = useState<number | null>(null);
    const [altError, setAltError] = useState<string>('');
    const [expanded, setExpanded] = useState(defaultExpanded);

    const inStockAlternatives = useMemo(() => {
        const campaignOn = isCampaignActive();
        const targetIds = getPreorderAlternativeIds(productId);
        return targetIds
            .map((id) => liveCatalog.find((p) => p.id === id) || INITIAL_CATALOG_PRODUCTS.find((p) => p.id === id))
            .filter((p): p is NonNullable<typeof p> => Boolean(p))
            .map((p) => {
                const isPromo = campaignOn && hasValidPromoPrice(p.price, p.promo_price);
                return {
                    ...p,
                    activePrice: isPromo ? Number(p.promo_price) : Number(p.price),
                    stock: resolveSellableStock(p as any, Number(p.stock || 0)),
                    rebateEligible: QUALIFYING_REBATE_IDS.has(p.id),
                };
            })
            .filter((p) => p.stock > 0);
    }, [liveCatalog, productId]);

    useEffect(() => {
        const resetLoading = () => setAltLoadingId(null);
        window.addEventListener('pageshow', resetLoading);
        return () => window.removeEventListener('pageshow', resetLoading);
    }, []);
    const [preferredTier, setPreferredTier] = useState<'deposit_priority' | 'free_waitlist'>('deposit_priority');
    const [fulfillmentMode, setFulfillmentMode] = useState<'pickup' | 'delivery'>('pickup');
    const [quantity, setQuantity] = useState(1);
    const [customerName, setCustomerName] = useState('');
    const [customerEmail, setCustomerEmail] = useState('');
    const [customerPhone, setCustomerPhone] = useState('');
    const [city, setCity] = useState('');
    const [notes, setNotes] = useState('');
    const [honeypot, setHoneypot] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');
    const [result, setResult] = useState<{ publicCode: string; queuePosition: number } | null>(null);
    const [summary, setSummary] = useState<{ total_queued_requests: number; next_eta_note: string } | null>(null);

    useEffect(() => {
        if (typeof window === 'undefined') return;
        const onExpand = () => setExpanded(true);
        window.addEventListener('ahac:expand-preorder', onExpand);
        return () => window.removeEventListener('ahac:expand-preorder', onExpand);
    }, []);

    useEffect(() => {
        let active = true;
        fetch(`/api/v1/preorders/summary/${productId}`, { cache: 'no-store' })
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => {
                if (active && d) setSummary(d);
            })
            .catch(() => {});
        return () => {
            active = false;
        };
    }, [productId]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrorMsg('');
        if (customerName.trim().length < 2) {
            setErrorMsg('Please enter your name (at least 2 characters) or call (808) 488-1111.');
            return;
        }
        if (customerPhone.replace(/\D/g, '').length < 7) {
            setErrorMsg('Please enter a valid 10-digit phone number (e.g. 808-222-3456) or call (808) 488-1111.');
            return;
        }
        if (customerEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(customerEmail.trim())) {
            setErrorMsg('Please enter a valid email address (e.g. name@email.com) or call (808) 488-1111.');
            return;
        }
        setSubmitting(true);
        try {
            const res = await fetch('/api/v1/preorders', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    product_id: productId,
                    quantity,
                    customer_name: customerName.trim(),
                    customer_email: customerEmail.trim(),
                    customer_phone: customerPhone.trim(),
                    city: expandBareOahuZipToTown(city.trim()) || 'Oahu',
                    fulfillment_mode: fulfillmentMode,
                    preferred_tier: preferredTier,
                    notes: appendLeadAttribution(notes, 1150),
                    website_url: honeypot,
                    ahac_fax_ext_confirm: honeypot,
                }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                const safeDetail =
                    typeof data?.detail === 'string'
                        ? data.detail
                        : Array.isArray(data?.detail)
                        ? String(data.detail[0]?.msg || 'Please verify your phone number and email address, or call (808) 488-1111.')
                        : 'Unable to register queue spot right now.';
                setErrorMsg(safeDetail);
                return;
            }
            setResult({
                publicCode: data.public_code || 'PO-CONFIRMED',
                queuePosition: Number(data.queue_position || 1),
            });
            trackFunnelEvent('generate_lead', {
                category: 'Incoming Shipment Priority Queue',
                product_id: productId,
                product_name: productName,
                preferred_tier: preferredTier,
                fulfillment_mode: fulfillmentMode,
                quantity,
            });
        } catch {
            setErrorMsg('Network connection error while reserving your queue spot.');
        } finally {
            setSubmitting(false);
        }
    };

    if (result) {
        return (
            <div className="rounded-2xl border border-cyan-500/40 bg-slate-900/95 p-5 text-left space-y-3 shadow-[0_0_30px_rgba(6,182,212,0.18)]">
                <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-header font-black uppercase tracking-wider text-emerald-400">
                        <CheckCircle2 className="size-4 shrink-0" />
                        Incoming-Shipment Spot Registered ($0 Charged Today)
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-500/30 text-[10px] font-mono font-bold text-cyan-300">
                        Ref: {result.publicCode}
                    </span>
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">
                    You are currently <strong className="text-white">Queue Spot #{result.queuePosition}</strong> for{' '}
                    <strong className="text-cyan-300">{productName}</strong> ({quantity} unit{quantity > 1 ? 's' : ''}).
                    {preferredTier === 'deposit_priority'
                        ? ' Our Waipahu receiving team will verify incoming container ETA first and send your secure priority deposit link — no payment is processed until we confirm availability.'
                        : ' You are on the free restock alert list and will be notified once incoming stock clears Tier-1 reservations.'}
                </p>
            </div>
        );
    }

    return (
        <div className="rounded-2xl border border-cyan-500/35 bg-gradient-to-br from-cyan-950/35 via-slate-900/95 to-slate-950 p-4 sm:p-5 text-left space-y-3.5 shadow-[0_0_25px_rgba(6,182,212,0.12)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                    <Clock className="size-4 text-cyan-400 shrink-0" />
                    <span className="font-header font-black text-xs uppercase tracking-wider text-white">
                        Incoming Shipment Priority Queue • $0 Charged Today
                    </span>
                </div>
                <span className="text-[10px] font-mono font-bold text-cyan-300 bg-cyan-500/10 border border-cyan-500/25 px-2.5 py-0.5 rounded-full">
                    {summary?.next_eta_note
                        ? summary.next_eta_note
                        : 'Confirm-First Priority Hold'}
                </span>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
                Want this exact <strong className="text-white">{productName}</strong> (${unitPrice.toLocaleString()}) from our next Waipahu shipment? Join the{' '}
                <strong className="text-cyan-300">Priority Incoming-Stock Queue</strong> for <strong className="text-emerald-400">$0 today</strong> — our warehouse confirms incoming ETA first before sending any optional priority deposit link, so you never wait on unconfirmed charges or refunds.
            </p>

            {inStockAlternatives.length > 0 && (
                <div className="rounded-xl bg-emerald-950/35 border border-emerald-500/35 p-3 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[10px] font-mono font-black uppercase tracking-wider text-emerald-300">
                            Need Cooling Today? In-Stock Waipahu Alternatives
                        </span>
                        <div className="inline-flex rounded-lg bg-slate-950 border border-white/15 p-0.5 text-[9px] font-mono">
                            <button
                                type="button"
                                onClick={() => setAltFulfillment('pickup')}
                                className={`px-2 py-0.5 rounded font-bold uppercase ${
                                    altFulfillment === 'pickup' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400'
                                }`}
                            >
                                Pickup ($0)
                            </button>
                            <button
                                type="button"
                                onClick={() => setAltFulfillment('delivery')}
                                className={`px-2 py-0.5 rounded font-bold uppercase ${
                                    altFulfillment === 'delivery' ? 'bg-cyan-400 text-slate-950' : 'text-slate-400'
                                }`}
                            >
                                +$50 Delivery
                            </button>
                        </div>
                    </div>
                    {altError && (
                        <div role="alert" className="text-[10px] text-rose-200 bg-rose-500/10 border border-rose-500/30 rounded-lg p-2">
                            {altError}{' '}
                            <a href="tel:8084881111" className="underline font-bold text-white">(808) 488-1111</a>
                        </div>
                    )}
                    <div className="grid grid-cols-1 gap-1.5">
                        {inStockAlternatives.map((alt) => (
                            <div key={alt.id} className="flex items-center justify-between gap-2 rounded-lg bg-slate-950/85 border border-white/10 px-2.5 py-2">
                                <div className="min-w-0">
                                    <Link
                                        href={`/shop/${generateProductSlug(alt.id, alt.name)}`}
                                        className="text-[11px] font-header font-black text-white hover:text-cyan-300 truncate block"
                                    >
                                        {alt.name}
                                    </Link>
                                    <div className="text-[9px] font-mono text-slate-400">
                                        {alt.stock} in Waipahu • {alt.voltage}
                                        {alt.rebateEligible && <span className="text-emerald-400 font-bold"> • $45 Rebate</span>}
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    disabled={altLoadingId !== null}
                                    onClick={async () => {
                                        if (altLoadingId !== null) return;
                                        setAltLoadingId(alt.id);
                                        setAltError('');
                                        try {
                                            await startExpressPickupCheckout({
                                                product: alt,
                                                activePrice: alt.activePrice,
                                                fulfillmentMode: altFulfillment,
                                            });
                                        } catch (err: any) {
                                            setAltError(err?.message || 'Unable to open Express Checkout.');
                                            setAltLoadingId(null);
                                        }
                                    }}
                                    className="px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-header font-black text-[10px] uppercase tracking-wider shrink-0 inline-flex items-center gap-1"
                                >
                                    {altLoadingId === alt.id ? (
                                        <Loader2 className="size-3 animate-spin" />
                                    ) : (
                                        <Lock className="size-3" />
                                    )}
                                    <span>
                                        {altFulfillment === 'delivery'
                                            ? `Buy $${alt.activePrice + 50}`
                                            : `Buy $${alt.activePrice}`}
                                    </span>
                                </button>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {!expanded ? (
                <button
                    type="button"
                    onClick={() => setExpanded(true)}
                    className="w-full h-12 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-header font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg transition-all active:scale-[0.99]"
                >
                    <Sparkles className="size-4 shrink-0" />
                    <span>Reserve Next Shipment Spot ($0 Today)</span>
                </button>
            ) : (
                <form onSubmit={handleSubmit} className="space-y-3 pt-1">
                    {/* Autofill-safe Honeypot */}
                    <input
                        type="text"
                        name="ahac_fax_ext_confirm"
                        value={honeypot}
                        onChange={(e) => setHoneypot(e.target.value)}
                        tabIndex={-1}
                        autoComplete="new-password"
                        style={{ display: 'none' }}
                        aria-hidden="true"
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <button
                            type="button"
                            onClick={() => setPreferredTier('deposit_priority')}
                            className={`p-3 rounded-xl border text-left transition-all ${
                                preferredTier === 'deposit_priority'
                                    ? 'bg-cyan-500/15 border-cyan-400 text-white shadow-sm'
                                    : 'bg-slate-900/70 border-white/10 text-slate-400 hover:border-white/25'
                            }`}
                        >
                            <div className="text-[11px] font-header font-black uppercase text-cyan-300 flex items-center gap-1.5">
                                <ShieldCheck className="size-3.5" />
                                Tier-1 Priority Deposit Hold
                            </div>
                            <div className="text-[10px] text-slate-300 mt-1">
                                $0 today. Warehouse confirms ETA first, then sends deposit link to lock #1 shipment priority.
                            </div>
                        </button>
                        <button
                            type="button"
                            onClick={() => setPreferredTier('free_waitlist')}
                            className={`p-3 rounded-xl border text-left transition-all ${
                                preferredTier === 'free_waitlist'
                                    ? 'bg-emerald-500/15 border-emerald-400 text-white shadow-sm'
                                    : 'bg-slate-900/70 border-white/10 text-slate-400 hover:border-white/25'
                            }`}
                        >
                            <div className="text-[11px] font-header font-black uppercase text-emerald-300">
                                Tier-2 Free Restock Alert
                            </div>
                            <div className="text-[10px] text-slate-300 mt-1">
                                $0 waitlist alert when remaining units arrive at Waipahu after Tier-1 priority holds.
                            </div>
                        </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        <div>
                            <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Qty</label>
                            <select
                                value={quantity}
                                onChange={(e) => setQuantity(Number(e.target.value))}
                                className="w-full h-10 rounded-lg bg-slate-950 border border-white/15 px-2.5 text-base sm:text-xs text-white"
                            >
                                {[1, 2, 3, 4, 5].map((n) => (
                                    <option key={n} value={n}>
                                        {n} Unit{n > 1 ? 's' : ''}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div className="col-span-1 sm:col-span-2">
                            <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Fulfillment</label>
                            <div className="grid grid-cols-2 gap-1.5">
                                <button
                                    type="button"
                                    onClick={() => setFulfillmentMode('pickup')}
                                    className={`h-10 rounded-lg border text-[11px] font-bold flex items-center justify-center gap-1.5 ${
                                        fulfillmentMode === 'pickup'
                                            ? 'bg-cyan-500/20 border-cyan-400 text-white'
                                            : 'bg-slate-950 border-white/15 text-slate-400'
                                    }`}
                                >
                                    <Warehouse className="size-3.5" />
                                    Waipahu ($0)
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setFulfillmentMode('delivery')}
                                    className={`h-10 rounded-lg border text-[11px] font-bold flex items-center justify-center gap-1.5 ${
                                        fulfillmentMode === 'delivery'
                                            ? 'bg-cyan-500/20 border-cyan-400 text-white'
                                            : 'bg-slate-950 border-white/15 text-slate-400'
                                    }`}
                                >
                                    <Truck className="size-3.5" />
                                    Delivery ($50)
                                </button>
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                            type="text"
                            required
                            autoComplete="name"
                            placeholder="Full Name *"
                            value={customerName}
                            onChange={(e) => setCustomerName(e.target.value)}
                            className="h-10 rounded-lg bg-slate-950 border border-white/15 px-3 text-base sm:text-xs text-white placeholder-slate-500"
                        />
                        <input
                            type="tel"
                            required
                            autoComplete="tel"
                            inputMode="tel"
                            placeholder="Phone (808) *"
                            value={customerPhone}
                            onChange={(e) => setCustomerPhone(e.target.value)}
                            className="h-10 rounded-lg bg-slate-950 border border-white/15 px-3 text-base sm:text-xs text-white placeholder-slate-500"
                        />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                            type="email"
                            required
                            autoComplete="email"
                            inputMode="email"
                            placeholder="Email Address *"
                            value={customerEmail}
                            onChange={(e) => setCustomerEmail(e.target.value)}
                            className="h-10 rounded-lg bg-slate-950 border border-white/15 px-3 text-base sm:text-xs text-white placeholder-slate-500"
                        />
                        <input
                            type="text"
                            name="oahu_neighborhood"
                            autoComplete="off"
                            placeholder="Oahu Neighborhood (e.g. Kailua, Pearl City)"
                            value={city}
                            onChange={(e) => setCity(e.target.value)}
                            className="h-10 rounded-lg bg-slate-950 border border-white/15 px-3 text-base sm:text-xs text-white placeholder-slate-500"
                        />
                    </div>

                    <input
                        type="text"
                        maxLength={1000}
                        placeholder="Optional notes (timeline, installation needed, wall sleeve / jalousie fit...)"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        className="w-full h-10 rounded-lg bg-slate-950 border border-white/15 px-3 text-base sm:text-xs text-white placeholder-slate-500"
                    />

                    {errorMsg && (
                        <div role="alert" className="rounded-lg bg-red-500/10 border border-red-500/30 p-3 text-xs text-red-300 space-y-1">
                            <div className="font-bold">{errorMsg}</div>
                            <div>
                                Or call Waipahu Dispatch directly at{' '}
                                <a href="tel:8084881111" className="underline font-bold text-white">
                                    (808) 488-1111
                                </a>{' '}
                                to reserve your incoming unit.
                            </div>
                        </div>
                    )}

                    <div className="flex items-center gap-2 pt-1">
                        <button
                            type="button"
                            onClick={() => setExpanded(false)}
                            className="px-3.5 h-11 rounded-xl border border-white/15 text-xs font-bold text-slate-400 hover:text-white"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={submitting}
                            className="flex-1 h-11 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-header font-black text-xs uppercase tracking-wider shadow-lg transition-all"
                        >
                            {submitting ? 'Registering Queue Spot...' : 'Confirm $0 Queue Request'}
                        </button>
                    </div>
                </form>
            )}
        </div>
    );
}
