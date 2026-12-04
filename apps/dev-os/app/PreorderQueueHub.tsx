'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
    Warehouse,
    RefreshCw,
    ShieldCheck,
    Clock,
    DollarSign,
    Copy,
    Check,
    ExternalLink,
    Truck,
    AlertCircle,
    CheckCircle2,
    Send,
    X,
    Layers,
    Sparkles
} from 'lucide-react';

interface SkuSummary {
    product_id: number;
    name: string;
    physical_stock: number;
    active_checkout_holds: number;
    sellable_stock: number;
    tier1_deposit_units: number;
    tier2_waitlist_units: number;
    active_requests: number;
}

interface PreorderItem {
    id: number;
    public_code: string;
    product_id: number;
    product_name: string;
    quantity: number;
    customer_name: string;
    customer_email: string;
    customer_phone: string;
    city: string;
    fulfillment_mode: 'pickup' | 'delivery';
    preferred_tier: 'deposit_priority' | 'free_waitlist';
    queue_tier: number;
    queue_position: number | null;
    status: 'REQUESTED' | 'AWAITING_DEPOSIT' | 'DEPOSIT_PAID' | 'READY_FOR_PICKUP' | 'COMPLETED' | 'CANCELLED';
    unit_price_cents: number;
    subtotal_cents: number;
    tax_cents: number;
    delivery_cents: number;
    total_cents: number;
    deposit_option: string | null;
    deposit_cents: number;
    deposit_paid_cents: number;
    balance_due_cents: number;
    stock_allocated: boolean;
    eta_note: string;
    notes: string;
    stripe_deposit_url: string | null;
    stripe_balance_url: string | null;
    approved_at: string | null;
    deposit_paid_at: string | null;
    created_at: string | null;
}

interface PreorderQueueHubProps {
    onLog?: (msg: string) => void;
}

type DepositChoice = '50' | '100' | '25pct' | 'full' | 'custom';
type DeliveryChoice = 'preview_dev' | 'send_customer' | 'link_only';

function fmtUsd(cents: number): string {
    return `$${((cents || 0) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function PreorderQueueHub({ onLog }: PreorderQueueHubProps) {
    const [loading, setLoading] = useState<boolean>(true);
    const [ceoAlertsLive, setCeoAlertsLive] = useState<boolean>(false);
    const [stagedInbox, setStagedInbox] = useState<string>('Developer Sandbox Inbox');
    const [skuSummaries, setSkuSummaries] = useState<SkuSummary[]>([]);
    const [entries, setEntries] = useState<PreorderItem[]>([]);
    const [statusFilter, setStatusFilter] = useState<'ACTIVE' | 'ALL' | 'TIER1' | 'COMPLETED'>('ACTIVE');
    const [feedback, setFeedback] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);
    const [copiedCode, setCopiedCode] = useState<string | null>(null);

    // Per-row interactive approval controls
    const [selectedDepositOpt, setSelectedDepositOpt] = useState<Record<number, DepositChoice>>({});
    const [customDollars, setCustomDollars] = useState<Record<number, string>>({});
    const [etaDrafts, setEtaDrafts] = useState<Record<number, string>>({});
    const [deliveryModes, setDeliveryModes] = useState<Record<number, DeliveryChoice>>({});
    const [deductFlags, setDeductFlags] = useState<Record<number, boolean>>({});
    const [busyId, setBusyId] = useState<number | null>(null);

    const fetchQueue = useCallback(async () => {
        setLoading(true);
        try {
            const res = await fetch('/api/v1/preorders/admin/queue', { cache: 'no-store' });
            if (!res.ok) {
                throw new Error(`HTTP ${res.status}`);
            }
            const data = await res.json();
            setCeoAlertsLive(Boolean(data.ceo_alerts_live));
            if (data.staged_inbox) setStagedInbox(data.staged_inbox);
            setSkuSummaries(data.sku_summaries || []);
            const rows: PreorderItem[] = data.entries || [];
            setEntries(rows);
            setEtaDrafts(prev => {
                const next = { ...prev };
                rows.forEach(r => {
                    if (next[r.id] === undefined) {
                        next[r.id] = r.eta_note || 'Incoming Waipahu Container — Est. 10–14 Days';
                    }
                });
                return next;
            });
        } catch (err: any) {
            setFeedback({ type: 'error', message: `Failed to load Pre-Order Queue: ${err.message}` });
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchQueue();
    }, [fetchQueue]);

    const handleCopy = (label: string, url: string) => {
        navigator.clipboard.writeText(url);
        setCopiedCode(label);
        onLog?.(`Copied Stripe link for ${label}`);
        setTimeout(() => setCopiedCode(null), 2200);
    };

    const previewDepositCents = (row: PreorderItem): number => {
        const opt = selectedDepositOpt[row.id] || '100';
        const qty = Math.max(1, row.quantity || 1);
        let raw = 10000 * qty;
        if (opt === '50') raw = 5000 * qty;
        else if (opt === '100') raw = 10000 * qty;
        else if (opt === '25pct') raw = Math.round(row.total_cents * 0.25);
        else if (opt === 'full') raw = row.total_cents;
        else if (opt === 'custom') {
            const parsed = parseFloat(customDollars[row.id] || '100');
            raw = Number.isFinite(parsed) && parsed >= 10 ? Math.round(parsed * 100) : 10000;
        }
        return Math.max(50, Math.min(row.total_cents, raw));
    };

    const handleConfirmDeposit = async (row: PreorderItem) => {
        setBusyId(row.id);
        setFeedback(null);
        const opt = selectedDepositOpt[row.id] || '100';
        const mode = deliveryModes[row.id] || 'preview_dev';
        const eta = etaDrafts[row.id] || '';
        const customVal = opt === 'custom' ? parseFloat(customDollars[row.id] || '100') : undefined;
        try {
            const res = await fetch(`/api/v1/preorders/admin/${row.id}/confirm-deposit`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    deposit_option: opt,
                    custom_deposit_dollars: customVal,
                    eta_note: eta,
                    delivery_mode: mode,
                }),
            });
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.detail || `HTTP ${res.status}`);
            }
            const msg =
                mode === 'preview_dev'
                    ? `Confirmed ${row.public_code}: Stripe deposit link generated & routed strictly to ${stagedInbox} for preview.`
                    : mode === 'send_customer'
                    ? `Confirmed ${row.public_code}: Stripe deposit link emailed live to ${row.customer_email}.`
                    : `Confirmed ${row.public_code}: Stripe deposit link generated (copy below — no email sent).`;
            setFeedback({ type: 'success', message: msg });
            onLog?.(`✅ ${msg}`);
            await fetchQueue();
        } catch (err: any) {
            setFeedback({ type: 'error', message: `Confirm deposit failed: ${err.message}` });
        } finally {
            setBusyId(null);
        }
    };

    const handleAllocateArrival = async (row: PreorderItem) => {
        setBusyId(row.id);
        setFeedback(null);
        const mode = deliveryModes[row.id] || 'preview_dev';
        const deduct = deductFlags[row.id] !== undefined ? deductFlags[row.id] : true;
        const eta = etaDrafts[row.id] || 'Arrived at Waipahu Warehouse — Ready for Scheduling';
        try {
            const res = await fetch(`/api/v1/preorders/admin/${row.id}/allocate-stock`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    deduct_from_stock: deduct,
                    eta_note: eta,
                    delivery_mode: mode,
                }),
            });
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.detail || `HTTP ${res.status}`);
            }
            const msg = `Allocated ${row.public_code} (${row.product_name}) — status updated to ${data.entry?.status}.`;
            setFeedback({ type: 'success', message: msg });
            onLog?.(`📦 ${msg}`);
            await fetchQueue();
        } catch (err: any) {
            setFeedback({ type: 'error', message: `Stock allocation failed: ${err.message}` });
        } finally {
            setBusyId(null);
        }
    };

    const handleStatusPatch = async (row: PreorderItem, nextStatus: PreorderItem['status']) => {
        setBusyId(row.id);
        setFeedback(null);
        try {
            const res = await fetch(`/api/v1/preorders/admin/${row.id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: nextStatus, eta_note: etaDrafts[row.id] }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.detail || `HTTP ${res.status}`);
            setFeedback({ type: 'info', message: `Updated ${row.public_code} status to ${nextStatus}.` });
            onLog?.(`Updated ${row.public_code} -> ${nextStatus}`);
            await fetchQueue();
        } catch (err: any) {
            setFeedback({ type: 'error', message: `Update failed: ${err.message}` });
        } finally {
            setBusyId(null);
        }
    };

    const filteredEntries = entries.filter(e => {
        if (statusFilter === 'ACTIVE') return !['COMPLETED', 'CANCELLED'].includes(e.status);
        if (statusFilter === 'TIER1') return e.queue_tier === 1 && !['COMPLETED', 'CANCELLED'].includes(e.status);
        if (statusFilter === 'COMPLETED') return ['COMPLETED', 'CANCELLED'].includes(e.status);
        return true;
    });

    const activeCount = entries.filter(e => !['COMPLETED', 'CANCELLED'].includes(e.status)).length;
    const tier1Count = entries.filter(e => e.queue_tier === 1 && !['COMPLETED', 'CANCELLED'].includes(e.status)).length;
    const totalActiveHolds = skuSummaries.reduce((s, k) => s + (k.active_checkout_holds || 0), 0);

    return (
        <div className="mx-auto max-w-7xl space-y-6 pb-16">
            {/* Top Header & Staged Isolation Shield Banner */}
            <div className="rounded-2xl border border-cyan-500/30 bg-slate-900/90 p-6 shadow-2xl backdrop-blur-xl">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800 pb-5">
                    <div className="flex items-start gap-4">
                        <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-cyan-500/40 bg-cyan-500/10 text-cyan-400">
                            <Layers className="size-6" />
                        </div>
                        <div>
                            <div className="flex flex-wrap items-center gap-2">
                                <h2 className="font-mono text-lg font-black tracking-wider text-white">
                                    ZERO-REFUND CHECKOUT HOLD &amp; TWO-TIER FIFO PRE-ORDER HUB
                                </h2>
                                <span
                                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-mono font-bold uppercase ${
                                        ceoAlertsLive
                                            ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                                            : 'border border-amber-500/40 bg-amber-500/15 text-amber-300'
                                    }`}
                                >
                                    {ceoAlertsLive ? 'CEO Alerts Live' : `Staged Sandbox (${stagedInbox} Only)`}
                                </span>
                            </div>
                            <p className="mt-1 text-xs text-slate-400">
                                Customers pay <strong className="text-white">$0 upfront</strong> to join the incoming-shipment queue. Confirm container ETA first, then send a{' '}
                                <strong className="text-cyan-300">$50 / $100 / 25% / Full / Custom</strong> Stripe link (2.9% card lock). Paid deposits auto-promote to{' '}
                                <strong className="text-emerald-300">Tier-1 Priority FIFO</strong> ahead of free waitlist requests.
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                        <button
                            onClick={fetchQueue}
                            disabled={loading}
                            className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-mono font-bold text-slate-200 hover:border-cyan-500/50 hover:text-white transition disabled:opacity-50"
                        >
                            <RefreshCw className={`size-3.5 text-cyan-400 ${loading ? 'animate-spin' : ''}`} />
                            <span>Refresh Queue</span>
                        </button>
                    </div>
                </div>

                {/* Live KPI Strip */}
                <div className="mt-5 grid grid-cols-2 md:grid-cols-4 gap-3">
                    <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
                        <div className="text-[10px] font-mono uppercase text-slate-400">Active Queue Requests</div>
                        <div className="mt-1 font-mono text-2xl font-black text-white">{activeCount}</div>
                        <div className="text-[11px] text-slate-500">$0 charged until ETA confirmed</div>
                    </div>
                    <div className="rounded-xl border border-emerald-500/25 bg-emerald-950/20 p-3.5">
                        <div className="text-[10px] font-mono uppercase text-emerald-300">Tier-1 Priority (Deposit Paid)</div>
                        <div className="mt-1 font-mono text-2xl font-black text-emerald-400">{tier1Count}</div>
                        <div className="text-[11px] text-emerald-200/60">First allocation on container arrival</div>
                    </div>
                    <div className="rounded-xl border border-cyan-500/25 bg-cyan-950/20 p-3.5">
                        <div className="text-[10px] font-mono uppercase text-cyan-300">Active 30-Min Checkout Holds</div>
                        <div className="mt-1 font-mono text-2xl font-black text-cyan-400">{totalActiveHolds}</div>
                        <div className="text-[11px] text-cyan-200/60">Blocks last-unit double-payment</div>
                    </div>
                    <div className="rounded-xl border border-amber-500/25 bg-amber-950/20 p-3.5">
                        <div className="text-[10px] font-mono uppercase text-amber-300">CEO / Admin Shield</div>
                        <div className="mt-1 font-mono text-sm font-black text-amber-300">
                            {ceoAlertsLive ? 'LIVE TO /ADMIN' : 'ZERO CEO EMAILS'}
                        </div>
                        <div className="text-[11px] text-amber-200/60">Default delivery: Preview to Dev Inbox</div>
                    </div>
                </div>
            </div>

            {feedback && (
                <div
                    className={`flex items-center justify-between rounded-xl border p-3.5 text-xs ${
                        feedback.type === 'success'
                            ? 'border-emerald-500/40 bg-emerald-950/50 text-emerald-200'
                            : feedback.type === 'error'
                            ? 'border-rose-500/40 bg-rose-950/50 text-rose-200'
                            : 'border-cyan-500/40 bg-cyan-950/50 text-cyan-200'
                    }`}
                >
                    <div className="flex items-center gap-2">
                        {feedback.type === 'error' ? <AlertCircle className="size-4 shrink-0" /> : <CheckCircle2 className="size-4 shrink-0" />}
                        <span>{feedback.message}</span>
                    </div>
                    <button onClick={() => setFeedback(null)} className="text-slate-400 hover:text-white">
                        <X className="size-4" />
                    </button>
                </div>
            )}

            {/* Low-Stock / Active-Hold / Queued SKU Radar */}
            {skuSummaries.length > 0 && (
                <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
                    <h3 className="mb-3 flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-slate-300">
                        <Warehouse className="size-4 text-cyan-400" />
                        Low-Stock, Soft-Hold &amp; Incoming Queue Radar
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                        {skuSummaries.map(s => (
                            <div key={s.product_id} className="rounded-xl border border-slate-800 bg-slate-950/80 p-3.5 text-xs">
                                <div className="font-bold text-white truncate" title={s.name}>
                                    #{s.product_id} • {s.name}
                                </div>
                                <div className="mt-2 flex flex-wrap items-center gap-2 font-mono text-[11px]">
                                    <span className="rounded bg-slate-800 px-2 py-0.5 text-slate-200">
                                        Physical: <strong>{s.physical_stock}</strong>
                                    </span>
                                    <span className="rounded bg-cyan-950/70 border border-cyan-500/30 px-2 py-0.5 text-cyan-300">
                                        30m Holds: <strong>{s.active_checkout_holds}</strong>
                                    </span>
                                    <span className="rounded bg-emerald-950/70 border border-emerald-500/30 px-2 py-0.5 text-emerald-300">
                                        Tier-1 Units: <strong>{s.tier1_deposit_units}</strong>
                                    </span>
                                    <span className="rounded bg-amber-950/70 border border-amber-500/30 px-2 py-0.5 text-amber-300">
                                        Waitlist: <strong>{s.tier2_waitlist_units}</strong>
                                    </span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Queue Filter Tabs & Entries List */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                        {(['ACTIVE', 'TIER1', 'COMPLETED', 'ALL'] as const).map(tab => (
                            <button
                                key={tab}
                                onClick={() => setStatusFilter(tab)}
                                className={`rounded-lg px-3 py-1.5 font-mono text-xs font-bold transition ${
                                    statusFilter === tab
                                        ? 'bg-cyan-500 text-slate-950'
                                        : 'border border-slate-800 bg-slate-950 text-slate-300 hover:bg-slate-800'
                                }`}
                            >
                                {tab === 'ACTIVE'
                                    ? `Active Queue (${activeCount})`
                                    : tab === 'TIER1'
                                    ? `Tier-1 Paid (${tier1Count})`
                                    : tab === 'COMPLETED'
                                    ? 'Completed / Cancelled'
                                    : `All (${entries.length})`}
                            </button>
                        ))}
                    </div>
                    <span className="text-[11px] font-mono text-slate-400">
                        Sorted automatically: Product &rarr; Tier-1 Paid FIFO &rarr; Tier-2 Request FIFO
                    </span>
                </div>

                {loading ? (
                    <div className="py-12 text-center font-mono text-xs text-slate-400">Loading Pre-Order Queue...</div>
                ) : filteredEntries.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-800 py-12 text-center text-xs text-slate-400">
                        No pre-order or waitlist entries match this filter yet. Visit any Out-of-Stock Window AC PDP to submit a staged test request.
                    </div>
                ) : (
                    <div className="space-y-4">
                        {filteredEntries.map(row => {
                            const depPreviewCents = previewDepositCents(row);
                            const opt = selectedDepositOpt[row.id] || '100';
                            const mode = deliveryModes[row.id] || 'preview_dev';
                            const isBusy = busyId === row.id;

                            return (
                                <div
                                    key={row.id}
                                    className={`rounded-2xl border p-4 transition ${
                                        row.queue_tier === 1
                                            ? 'border-emerald-500/40 bg-emerald-950/15'
                                            : 'border-slate-800 bg-slate-950/80'
                                    }`}
                                >
                                    {/* Top Row: Queue Position, Tier Badge, Customer & Totals */}
                                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
                                        <div className="space-y-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                                {row.queue_position !== null && (
                                                    <span className="rounded-lg bg-cyan-500 px-2.5 py-0.5 font-mono text-xs font-black text-slate-950">
                                                        SPOT #{row.queue_position}
                                                    </span>
                                                )}
                                                <span
                                                    className={`rounded-lg px-2.5 py-0.5 font-mono text-[11px] font-bold ${
                                                        row.queue_tier === 1
                                                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                                            : 'bg-slate-800 text-slate-300'
                                                    }`}
                                                >
                                                    {row.queue_tier === 1 ? 'TIER-1 • DEPOSIT PAID PRIORITY' : 'TIER-2 • UNPAID REQUEST'}
                                                </span>
                                                <span className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-[11px] text-cyan-300">
                                                    {row.public_code}
                                                </span>
                                                <span className="rounded-lg bg-slate-800/90 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-300">
                                                    {row.status}
                                                </span>
                                            </div>
                                            <div className="text-sm font-bold text-white">
                                                {row.product_name} <span className="font-mono text-xs text-cyan-400">× {row.quantity}</span>
                                            </div>
                                            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
                                                <span className="text-slate-200 font-medium">{row.customer_name}</span>
                                                <span>•</span>
                                                <span>{row.customer_phone}</span>
                                                <span>•</span>
                                                <span>{row.customer_email}</span>
                                                <span>•</span>
                                                <span className="inline-flex items-center gap-1 text-cyan-300">
                                                    {row.fulfillment_mode === 'delivery' ? <Truck className="size-3" /> : <Warehouse className="size-3" />}
                                                    {row.fulfillment_mode === 'delivery' ? `Oahu Delivery (${row.city})` : `Waipahu Pickup (${row.city})`}
                                                </span>
                                            </div>
                                            {row.notes && (
                                                <div className="text-[11px] text-slate-400 italic">Note: &ldquo;{row.notes}&rdquo;</div>
                                            )}
                                        </div>

                                        <div className="flex flex-wrap items-center gap-3 font-mono text-xs shrink-0">
                                            <div className="rounded-xl border border-slate-800 bg-slate-900 px-3 py-2">
                                                <div className="text-[10px] text-slate-400">Locked Total (w/ GET)</div>
                                                <div className="text-sm font-black text-white">{fmtUsd(row.total_cents)}</div>
                                            </div>
                                            <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/30 px-3 py-2">
                                                <div className="text-[10px] text-emerald-300">Deposit Paid</div>
                                                <div className="text-sm font-black text-emerald-400">{fmtUsd(row.deposit_paid_cents)}</div>
                                            </div>
                                            <div className="rounded-xl border border-amber-500/30 bg-amber-950/30 px-3 py-2">
                                                <div className="text-[10px] text-amber-300">Balance at Arrival</div>
                                                <div className="text-sm font-black text-amber-300">{fmtUsd(row.balance_due_cents)}</div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Interactive Action Deck for Active Rows */}
                                    {!['COMPLETED', 'CANCELLED'].includes(row.status) && (
                                        <div className="mt-3 grid grid-cols-1 xl:grid-cols-12 gap-3 items-end">
                                            {/* ETA Note Input */}
                                            <div className="xl:col-span-4">
                                                <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">
                                                    Confirmed Container ETA / Warehouse Note
                                                </label>
                                                <input
                                                    type="text"
                                                    value={etaDrafts[row.id] ?? ''}
                                                    onChange={e => setEtaDrafts(prev => ({ ...prev, [row.id]: e.target.value }))}
                                                    placeholder="e.g. Incoming LG Shipment Arriving Dec 18 at Waipahu"
                                                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white focus:border-cyan-500 focus:outline-none"
                                                />
                                            </div>

                                            {/* Configurable Deposit Selector */}
                                            <div className="xl:col-span-4">
                                                <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">
                                                    Deposit Tier ({row.preferred_tier === 'deposit_priority' ? 'Customer Requested Deposit Hold' : 'Customer Joined Free Waitlist'})
                                                </label>
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    {(
                                                        [
                                                            { id: '50', label: '$50/ea' },
                                                            { id: '100', label: '$100/ea' },
                                                            { id: '25pct', label: '25%' },
                                                            { id: 'full', label: 'Full' },
                                                            { id: 'custom', label: 'Custom' },
                                                        ] as const
                                                    ).map(choice => (
                                                        <button
                                                            key={choice.id}
                                                            type="button"
                                                            onClick={() => setSelectedDepositOpt(prev => ({ ...prev, [row.id]: choice.id }))}
                                                            className={`rounded-lg px-2.5 py-1.5 font-mono text-[11px] font-bold transition ${
                                                                opt === choice.id
                                                                    ? 'bg-cyan-500 text-slate-950'
                                                                    : 'border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                                                            }`}
                                                        >
                                                            {choice.label}
                                                        </button>
                                                    ))}
                                                    {opt === 'custom' && (
                                                        <input
                                                            type="number"
                                                            min={10}
                                                            max={15000}
                                                            step="1"
                                                            value={customDollars[row.id] ?? '150'}
                                                            onChange={e => setCustomDollars(prev => ({ ...prev, [row.id]: e.target.value }))}
                                                            className="w-20 rounded-lg border border-cyan-500/50 bg-slate-900 px-2 py-1 font-mono text-xs text-white"
                                                            placeholder="$"
                                                        />
                                                    )}
                                                </div>
                                            </div>

                                            {/* Delivery Mode & Trigger Buttons */}
                                            <div className="xl:col-span-4 flex flex-wrap items-center justify-end gap-2">
                                                <select
                                                    value={mode}
                                                    onChange={e => setDeliveryModes(prev => ({ ...prev, [row.id]: e.target.value as DeliveryChoice }))}
                                                    className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-[11px] text-slate-200 focus:border-cyan-500 focus:outline-none"
                                                >
                                                    <option value="preview_dev">Preview Email to My Inbox Only</option>
                                                    <option value="send_customer">Send Live Email to Customer</option>
                                                    <option value="link_only">Generate Stripe Link Only (No Email)</option>
                                                </select>

                                                {row.status !== 'DEPOSIT_PAID' && row.status !== 'READY_FOR_PICKUP' && (
                                                    <button
                                                        type="button"
                                                        disabled={isBusy}
                                                        onClick={() => handleConfirmDeposit(row)}
                                                        className="flex items-center gap-1.5 rounded-xl bg-cyan-500 px-3 py-1.5 font-mono text-xs font-bold text-slate-950 hover:bg-cyan-400 transition disabled:opacity-50"
                                                    >
                                                        <Send className="size-3.5" />
                                                        <span>Confirm ETA &amp; Link ({fmtUsd(depPreviewCents)})</span>
                                                    </button>
                                                )}

                                                {(row.status === 'DEPOSIT_PAID' || row.status === 'AWAITING_DEPOSIT' || row.status === 'READY_FOR_PICKUP') && (
                                                    <div className="flex items-center gap-2">
                                                        <label className="flex items-center gap-1 text-[11px] font-mono text-slate-300 cursor-pointer">
                                                            <input
                                                                type="checkbox"
                                                                checked={deductFlags[row.id] !== undefined ? deductFlags[row.id] : true}
                                                                onChange={e => setDeductFlags(prev => ({ ...prev, [row.id]: e.target.checked }))}
                                                                className="rounded border-slate-600"
                                                            />
                                                            <span>Deduct Stock</span>
                                                        </label>
                                                        <button
                                                            type="button"
                                                            disabled={isBusy}
                                                            onClick={() => handleAllocateArrival(row)}
                                                            className="flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-1.5 font-mono text-xs font-bold text-slate-950 hover:bg-emerald-400 transition disabled:opacity-50"
                                                        >
                                                            <Sparkles className="size-3.5" />
                                                            <span>Unit Arrived • Send Balance Link</span>
                                                        </button>
                                                    </div>
                                                )}

                                                <button
                                                    type="button"
                                                    disabled={isBusy}
                                                    onClick={() => handleStatusPatch(row, 'CANCELLED')}
                                                    className="rounded-lg border border-slate-800 px-2.5 py-1.5 font-mono text-[11px] text-slate-400 hover:border-rose-500/40 hover:text-rose-300"
                                                >
                                                    Cancel
                                                </button>
                                            </div>
                                        </div>
                                    )}

                                    {/* Generated Stripe Links Bar */}
                                    {(row.stripe_deposit_url || row.stripe_balance_url) && (
                                        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-800/70 pt-2.5 text-[11px] font-mono">
                                            {row.stripe_deposit_url && (
                                                <div className="flex items-center gap-1.5 rounded-lg border border-cyan-500/30 bg-cyan-950/30 px-2.5 py-1 text-cyan-300">
                                                    <DollarSign className="size-3" />
                                                    <span>Deposit Link ({fmtUsd(row.deposit_cents)}):</span>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleCopy(`${row.public_code}-DEP`, row.stripe_deposit_url!)}
                                                        className="inline-flex items-center gap-1 rounded bg-cyan-500/20 px-1.5 py-0.5 text-white hover:bg-cyan-500/30"
                                                    >
                                                        {copiedCode === `${row.public_code}-DEP` ? <Check className="size-3" /> : <Copy className="size-3" />}
                                                        <span>{copiedCode === `${row.public_code}-DEP` ? 'Copied' : 'Copy'}</span>
                                                    </button>
                                                    <a
                                                        href={row.stripe_deposit_url}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="inline-flex items-center gap-0.5 text-cyan-300 hover:text-white"
                                                    >
                                                        <ExternalLink className="size-3" />
                                                    </a>
                                                </div>
                                            )}
                                            {row.stripe_balance_url && (
                                                <div className="flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-950/30 px-2.5 py-1 text-emerald-300">
                                                    <ShieldCheck className="size-3" />
                                                    <span>Balance Link ({fmtUsd(row.balance_due_cents)}):</span>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleCopy(`${row.public_code}-BAL`, row.stripe_balance_url!)}
                                                        className="inline-flex items-center gap-1 rounded bg-emerald-500/20 px-1.5 py-0.5 text-white hover:bg-emerald-500/30"
                                                    >
                                                        {copiedCode === `${row.public_code}-BAL` ? <Check className="size-3" /> : <Copy className="size-3" />}
                                                        <span>{copiedCode === `${row.public_code}-BAL` ? 'Copied' : 'Copy'}</span>
                                                    </button>
                                                    <a
                                                        href={row.stripe_balance_url}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="inline-flex items-center gap-0.5 text-emerald-300 hover:text-white"
                                                    >
                                                        <ExternalLink className="size-3" />
                                                    </a>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
}
