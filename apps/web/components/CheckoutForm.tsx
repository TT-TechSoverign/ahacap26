'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useCart } from '../context/CartContext';
import { isCampaignActive } from '../lib/utils';
import { safeStorage } from '../lib/safe-storage';
import { readPendingReservationId, resolveSellableStock } from '../lib/express-pickup';
import { broadcastLiveInventoryRefresh, formatOutOfStockConflict } from '../lib/use-live-inventory';
import { getActiveAbVariantsString } from '../lib/ab-testing';
import { buildGa4EcommerceItem, extractGa4SessionIdentifiers, getActiveAiSearchSource, trackEcommerceEvent, trackFunnelEvent } from '../lib/tracking';
import { Loader2, Lock } from 'lucide-react';

const QUALIFYING_REBATE_IDS = new Set<number>([1, 2, 3, 4, 5, 6, 7, 15]);

interface CheckoutFormProps {
    totalAmount: number;
    items: any[];
    customerEmail?: string;
    fulfillmentMode: 'pickup' | 'delivery';
    onSuccess: () => void;
}

export default function CheckoutForm({ totalAmount, items, customerEmail, fulfillmentMode, onSuccess }: CheckoutFormProps) {
    const { syncInventory, updateQuantity, removeFromCart } = useCart();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        if (typeof window === 'undefined') return;
        const onPageShow = () => setLoading(false);
        window.addEventListener('pageshow', onPageShow);
        return () => window.removeEventListener('pageshow', onPageShow);
    }, []);

    const campaignActive = isCampaignActive();
    const payableItems = items
        .filter((it) => resolveSellableStock(it) > 0)
        .map((it) => {
            const avail = resolveSellableStock(it);
            const activePrice =
                campaignActive && it.promo_price && it.promo_price > 0 && it.promo_price < it.price
                    ? it.promo_price
                    : it.price;
            return {
                ...it,
                stock: avail,
                price: activePrice,
                quantity: Math.min(it.quantity || 1, Math.max(1, avail)),
            };
        });
    const hasPayableItems = payableItems.length > 0;
    const totalUnits = payableItems.reduce((sum, it) => sum + (it.quantity || 1), 0);
    const qualifyingRebateUnits = payableItems.reduce(
        (sum, it) => (QUALIFYING_REBATE_IDS.has(Number(it.id)) ? sum + (it.quantity || 1) : sum),
        0
    );
    const hasInventoryConflict = items.some((it) => resolveSellableStock(it) <= 0 || it.quantity > resolveSellableStock(it));
    const effectiveTotalAmount =
        hasInventoryConflict && hasPayableItems
            ? Number(
                  (
                      (payableItems.reduce((acc, it) => acc + it.price * (it.quantity || 1), 0) +
                          (fulfillmentMode === 'delivery' ? 50 : 0)) *
                      1.04712
                  ).toFixed(2)
              )
            : totalAmount;

    const handleAutoFix = () => {
        for (const it of items) {
            const avail = resolveSellableStock(it);
            if (avail <= 0) {
                removeFromCart(it.id);
            } else if (it.quantity > avail) {
                updateQuantity(it.id, avail);
            }
        }
        setError('');
    };

    const handleCheckout = async () => {
        if (loading || !hasPayableItems) return;
        setLoading(true);
        setError('');
        try {
            if (hasInventoryConflict) {
                handleAutoFix();
            }
            // Extract normalized GA4 identifiers for server-side Measurement Protocol stitching
            const { gaClientId, gaSessionId } = extractGa4SessionIdentifiers();

            const utmSource = safeStorage.getItem('utm_source', 'session') || safeStorage.getItem('utm_source', 'local');
            const utmMedium = safeStorage.getItem('utm_medium', 'session') || safeStorage.getItem('utm_medium', 'local');
            const utmCampaign = safeStorage.getItem('utm_campaign', 'session') || safeStorage.getItem('utm_campaign', 'local');
            const aiSource = getActiveAiSearchSource();
            const previousReservationId = readPendingReservationId();

            const response = await fetch('/create-checkout-session', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ 
                    items: payableItems, 
                    customerEmail, 
                    fulfillmentMode,
                    gaClientId,
                    gaSessionId,
                    utmSource,
                    utmMedium,
                    utmCampaign,
                    aiSource,
                    abVariants: getActiveAbVariantsString(),
                    previousReservationId,
                    cancelOrigin: '/checkout',
                }),
            });

            const data = await response.json().catch(() => null);
            const apiError = data?.error;
            const url = data?.url;
            const reservationId = data?.reservationId;

            if (response.status === 409 || apiError === 'out_of_stock') {
                const oosErr: any = new Error('out_of_stock');
                oosErr.conflictResults = data?.results;
                throw oosErr;
            }
            if (apiError) throw new Error(apiError);
            if (!response.ok || !url) {
                throw new Error('Unable to initialize checkout right now. Please try again or call (808) 488-1111.');
            }

            // Persist pending order snapshot so post-Stripe redirect purchase telemetry has 100% accurate items & totals
            try {
                const ga4Items = payableItems.map((it, idx) => buildGa4EcommerceItem(it, it.quantity || 1, idx, it.price));
                const netSubtotal = Number(
                    payableItems.reduce((acc, it) => acc + it.price * (it.quantity || 1), 0).toFixed(2)
                );
                const shippingFee = fulfillmentMode === 'delivery' ? 50 : 0;
                const shippingTier = fulfillmentMode === 'delivery' ? 'Oahu Flat-Rate $50 Delivery' : 'Waipahu Free Warehouse Pickup';
                trackEcommerceEvent('add_shipping_info', {
                    currency: 'USD',
                    value: netSubtotal,
                    shipping_tier: shippingTier,
                    items: ga4Items,
                });
                safeStorage.setItem(
                    'ahac_pending_order',
                    JSON.stringify({
                        items: ga4Items,
                        rescueItems: payableItems.map((it) => ({ id: Number(it.id), quantity: it.quantity || 1 })),
                        purchasedIds: payableItems.map((it) => Number(it.id)),
                        expressSingleItem: false,
                        reservationId: typeof reservationId === 'string' ? reservationId : undefined,
                        abVariants: getActiveAbVariantsString(),
                        netSubtotal,
                        totalAmount: effectiveTotalAmount,
                        shippingFee,
                        fulfillmentMode,
                        createdAt: Date.now(),
                    }),
                    'local'
                );
            } catch {
                // Non-blocking storage snapshot
            }

            // Allow 90ms for GA4/GTM add_shipping_info beacon & storage write to flush on Mobile Safari before redirect
            await new Promise((resolve) => setTimeout(resolve, 90));

            // Redirect to Stripe Hosted Checkout
            if (typeof window !== 'undefined') {
                window.setTimeout(() => setLoading(false), 8000);
            }
            window.location.href = url;
        } catch (err: any) {
            if (err.message === 'out_of_stock') {
                if (Array.isArray(err?.conflictResults)) {
                    for (const cr of err.conflictResults) {
                        const pid = Number(cr?.product_id);
                        const avail = Math.max(0, Number(cr?.available_stock ?? 0));
                        if (Number.isInteger(pid) && pid >= 1 && (cr?.is_available === false || cr?.valid === false)) {
                            if (avail <= 0) {
                                removeFromCart(pid);
                            } else {
                                updateQuantity(pid, avail);
                            }
                        }
                    }
                }
                setError(
                    formatOutOfStockConflict(
                        err?.conflictResults,
                        'INVENTORY ALERT: An item in your cart was just sold. Click Remove Sold-Out / Clamp Qty below or adjust quantities in your Order Summary to continue.'
                    )
                );
                broadcastLiveInventoryRefresh();
                syncInventory();
            } else {
                setError(err.message || 'Checkout connection failed. Please try again.');
            }
            setLoading(false);
        }
    };

    return (
        <div className="space-y-5">
            <div className="text-center space-y-2 mb-6">
                <p className="text-slate-400 text-xs uppercase tracking-widest font-bold">Total Due Now (Incl. 4.712% HI GET)</p>
                <div className="text-4xl md:text-5xl font-header font-black text-white tracking-tighter shadow-cyan-glow">
                    ${effectiveTotalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
                    <span className="px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-white font-mono text-[10px] font-bold">
                        Apple Pay
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-white font-mono text-[10px] font-bold">
                        Google Pay
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 font-mono text-[10px] font-bold">
                        US Visa • Mastercard • Amex • Discover
                    </span>
                </div>
                {(qualifyingRebateUnits > 0 || (fulfillmentMode === 'delivery' && totalUnits > 1)) && (
                    <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
                        {qualifyingRebateUnits > 0 && (
                            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-mono text-[10px] font-bold">
                                Includes Official ${qualifyingRebateUnits * 45} Hawaii Energy Mail-In Rebate Form{qualifyingRebateUnits > 1 ? ` ($45 × ${qualifyingRebateUnits} Units)` : ''}
                            </span>
                        )}
                        {fulfillmentMode === 'delivery' && totalUnits > 1 && (
                            <span className="px-2.5 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-500/35 text-cyan-200 font-mono text-[10px] font-bold">
                                Single $50 Delivery Fee for All {totalUnits} Units
                            </span>
                        )}
                    </div>
                )}
            </div>

            {hasInventoryConflict && (
                <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-xl text-amber-200 text-xs space-y-2.5 text-center">
                    <p className="font-bold">
                        {hasPayableItems
                            ? 'Sold-out or excess-quantity items are automatically excluded — your in-stock units are ready to pay now.'
                            : 'All items currently in your cart are out of stock at our Waipahu warehouse.'}
                    </p>
                    <button
                        type="button"
                        onClick={handleAutoFix}
                        className="px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-header font-black text-[11px] uppercase tracking-wider transition-all"
                    >
                        Remove Sold-Out / Clamp Qty
                    </button>
                </div>
            )}

            {error && (
                <div role="alert" className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-300 text-xs font-bold text-center">
                    {error}{' '}
                    <a
                        href="tel:8084881111"
                        onClick={() => trackFunnelEvent('click_to_call', { category: 'Phone Conversion', cta_location: 'checkout_error', label: 'Checkout Error Call', phone_number: '808-488-1111' })}
                        className="underline text-white"
                    >
                        Call (808) 488-1111
                    </a>
                </div>
            )}

            <button
                id="checkout-pay-submit-btn"
                type="button"
                onClick={handleCheckout}
                disabled={loading || !hasPayableItems}
                className="w-full py-5 px-4 bg-gradient-to-r from-emerald-400 to-emerald-500 hover:from-emerald-300 hover:to-emerald-400 text-slate-950 font-header font-black uppercase tracking-[0.18em] text-sm rounded-xl shadow-[0_0_30px_rgba(16,185,129,0.35)] hover:scale-[1.02] active:scale-[0.98] transition-all flex flex-col items-center justify-center gap-1 group disabled:opacity-50 disabled:cursor-not-allowed"
            >
                {loading ? (
                    <Loader2 className="size-5 animate-spin text-slate-950" />
                ) : (
                    <>
                        <div className="flex items-center gap-3">
                            <span>Pay Now • Apple Pay / Google Pay / Card</span>
                            <Lock className="size-4 group-hover:translate-x-1 transition-transform" />
                        </div>
                        <span className="text-[10px] font-mono tracking-wider text-slate-900 font-bold">
                            {fulfillmentMode === 'delivery' ? 'Oahu Curbside Delivery Included' : 'Free Waipahu Warehouse Pickup'} • Factory Warranty
                        </span>
                    </>
                )}
            </button>

            <div className="flex flex-col items-center justify-center gap-1 text-slate-400 mt-3">
                <div className="flex items-center gap-2 text-slate-500">
                    <Lock className="size-3.5 text-emerald-400 shrink-0" />
                    <span className="text-[10px] font-mono uppercase tracking-widest text-slate-300 font-bold text-center">
                        256-Bit Stripe SSL • US-Issued Cards (50 US States)
                    </span>
                </div>
                <span className="text-[10px] text-slate-400 text-center leading-relaxed">
                    {fulfillmentMode === 'delivery'
                        ? 'US billing & Oahu street address collected on Stripe (covers 21 Oahu communities; excludes Waikiki, Kahaluu, North Shore/Kahuku, Waianae & Waimanalo — use Free Pickup for those zones; Oahu only).'
                        : 'Fast mobile checkout — only card ZIP & callback phone required for Waipahu pickup (no street address typing).'}
                </span>
            </div>
        </div>
    );
}
