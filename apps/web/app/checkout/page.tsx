'use client';

import { motion } from 'framer-motion';
import Link from 'next/link';
import { useState, useRef, useMemo, Suspense } from 'react';
import { EditableText } from '../../components/EditableText';
import CheckoutWrapper from '../../components/CheckoutForm';
import { QuickEstimateCapture } from '../../components/QuickEstimateCapture';
import { PreorderPriorityCard } from '../../components/PreorderPriorityCard';
import { OahuZipCheck } from '../../components/OahuZipCheck';
import { useCart } from '../../context/CartContext';

import { useSearchParams, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import Image from 'next/image';
import { getProductImages } from '../../lib/product-images';
import { PRODUCT_IDENTIFIERS } from '../../lib/product-identifiers';
import { generateProductSlug, isCampaignActive } from '../../lib/utils';
import { getActiveAbVariantsString } from '../../lib/ab-testing';
import { safeStorage } from '../../lib/safe-storage';
import { INITIAL_CATALOG_PRODUCTS } from '../../lib/catalog-seed';
import { useCheckoutServerCatalog } from '../../context/CheckoutCatalogContext';
import {
    broadcastLiveInventoryRefresh,
    fetchLiveCatalogProducts,
    formatOutOfStockConflict,
    invalidateLiveInventoryCache,
} from '../../lib/use-live-inventory';
import { readPendingReservationId, resolveSellableStock, startExpressPickupCheckout } from '../../lib/express-pickup';
import { Product } from '../../types/inventory';
import {
    buildGa4EcommerceItem,
    extractGa4SessionIdentifiers,
    getActiveAiSearchSource,
    trackEcommerceEvent,
    trackFunnelEvent,
    Ga4EcommerceItem,
} from '../../lib/tracking';

import { 
    CheckCircle, Info, Star, Calendar, Truck, Warehouse, AlertTriangle, MapPin, Ban, CreditCard, ArrowRight, ArrowLeft, Snowflake, Lock, ShieldCheck, FileText, Phone, ShoppingCart, Trash2, Loader2 
} from 'lucide-react';

function CheckoutTopHeader() {
    return (
        <header className="fixed top-0 inset-x-0 z-50 bg-[#060a12] border-b border-white/10 shadow-xl">
            <div className="max-w-7xl mx-auto px-4 md:px-8 h-16 md:h-20 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                    <Link
                        href="/shop"
                        className="inline-flex items-center gap-2 text-slate-300 hover:text-cyan-400 text-xs font-header font-black uppercase tracking-wider transition-colors"
                    >
                        <ArrowLeft className="size-4 text-cyan-400 shrink-0" />
                        <span>Continue Shopping</span>
                    </Link>
                    <span className="hidden md:inline text-slate-600">•</span>
                    <span className="hidden md:inline text-[11px] font-header font-black uppercase tracking-widest text-white">
                        Affordable Home A/C <span className="text-cyan-400 font-mono text-[10px]">Waipahu, Oahu</span>
                    </span>
                </div>

                <div className="hidden sm:flex items-center gap-2 text-[10px] font-mono uppercase tracking-widest text-emerald-400 bg-emerald-500/10 border border-emerald-500/25 px-3 py-1.5 rounded-full">
                    <Lock className="size-3.5 shrink-0" />
                    <span>256-Bit Stripe SSL • Apple Pay &amp; Google Pay Ready</span>
                </div>

                <a
                    href="tel:8084881111"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-cyan-300 text-xs font-mono font-bold transition-colors"
                >
                    <Phone className="size-3.5 text-emerald-400 shrink-0" />
                    <span>(808) 488-1111</span>
                </a>
            </div>
        </header>
    );
}

const QUALIFYING_REBATE_IDS = new Set<number>([1, 2, 3, 4, 5, 6, 7, 15]);
const QUALIFYING_REBATE_MPNS = ['LW6023IVSM', 'LW8022IVSM', 'LW1022IVSM', 'LW1222IVSM', 'LW1522FVSM', 'LW1822IVSM', 'LW2422IVSM', 'AJCQ12AXXWA'];
const WALL_SLEEVE_SKU_IDS = new Set<number>([13, 14, 15, 16]);
const CHECKOUT_OOS_REPLACEMENT_IDS: Record<number, number[]> = {
    2: [1, 3, 11],
    10: [7, 9],
};

function resolveCatalogSkuToken(rawToken: string | null | undefined): number {
    const cleaned = String(rawToken || '').trim();
    if (!cleaned) return 0;
    const directNum = Number(cleaned);
    if (Number.isInteger(directNum) && directNum >= 1 && directNum <= 16) return directNum;
    const slugPrefixMatch = cleaned.match(/^(\d{1,2})-/);
    if (slugPrefixMatch) {
        const prefixId = Number(slugPrefixMatch[1]);
        if (prefixId >= 1 && prefixId <= 16) return prefixId;
    }
    const upper = cleaned.toUpperCase().replace(/[^A-Z0-9]/g, '');
    for (const [idKey, ident] of Object.entries(PRODUCT_IDENTIFIERS)) {
        const mpnClean = String(ident?.mpn || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (mpnClean && mpnClean === upper) return Number(idKey);
    }
    return 0;
}

function parseUrlCheckoutEntries(params: { get: (k: string) => string | null }): Array<{ id: number; quantity: number }> {
    const itemsParam = (params.get('items') || '').trim();
    if (itemsParam) {
        const parsedMulti = itemsParam
            .split(',')
            .map((pair) => {
                const [rawId, rawQty] = pair.split(':');
                return {
                    id: resolveCatalogSkuToken(rawId),
                    quantity: Math.min(20, Math.max(1, Number(rawQty || 1) || 1)),
                };
            })
            .filter((entry) => Number.isInteger(entry.id) && entry.id >= 1 && entry.id <= 16);
        if (parsedMulti.length > 0) return parsedMulti;
    }
    const skuParam = resolveCatalogSkuToken(params.get('sku') || params.get('pid') || params.get('id'));
    const qtyParam = Math.min(20, Math.max(1, Number(params.get('qty') || 1) || 1));
    if (Number.isInteger(skuParam) && skuParam >= 1 && skuParam <= 16) {
        return [{ id: skuParam, quantity: qtyParam }];
    }
    return [];
}

function checkItemsQualifyForRebate(gaItems: Ga4EcommerceItem[], cartItems: { id: number; name?: string }[]): boolean {
    for (const gi of gaItems) {
        const numId = Number(gi.item_id);
        if (Number.isInteger(numId) && QUALIFYING_REBATE_IDS.has(numId)) return true;
        const upper = `${gi.item_id || ''} ${gi.item_name || ''} ${gi.item_variant || ''}`.toUpperCase();
        if (QUALIFYING_REBATE_MPNS.some((mpn) => upper.includes(mpn))) return true;
    }
    for (const ci of cartItems) {
        if (QUALIFYING_REBATE_IDS.has(Number(ci.id))) return true;
    }
    return false;
}

function CheckoutContent({
    serverSearchParams,
}: {
    serverSearchParams?: Record<string, string | string[] | undefined>;
}) {
    const serverCatalog = useCheckoutServerCatalog();
    const { items, isCartHydrated, fulfillmentMode, setFulfillmentMode, addToCart, clearCart, removePurchasedItems, cartTotal, syncInventory, updateQuantity, removeFromCart } = useCart();
    const rawClientSearchParams = useSearchParams();
    const clientSearchQueryString = rawClientSearchParams?.toString() || '';
    const searchParams = useMemo(
        () => ({
            get: (k: string): string | null => {
                const clientVal = rawClientSearchParams?.get(k);
                if (clientVal !== null && clientVal !== undefined) return clientVal;
                const srvVal = serverSearchParams?.[k];
                if (Array.isArray(srvVal)) return srvVal[0] ?? null;
                return typeof srvVal === 'string' ? srvVal : null;
            },
            toString: (): string => clientSearchQueryString,
        }),
        [rawClientSearchParams, clientSearchQueryString, serverSearchParams]
    );
    const router = useRouter();
    const initialUrlFulfillment = searchParams.get('fulfillment');
    const isSuccessReturn = searchParams.get('success') === 'true';
    const urlSessionId = (searchParams.get('session_id') || '').trim();
    const [step, setStep] = useState<'shipping' | 'payment' | 'success'>('shipping');
    const [email, setEmail] = useState('');
    const [fulfillment, setFulfillmentState] = useState<'pickup' | 'delivery'>(
        initialUrlFulfillment === 'delivery'
            ? 'delivery'
            : initialUrlFulfillment === 'pickup'
              ? 'pickup'
              : fulfillmentMode || 'pickup'
    );
    const [confirmedSessionId, setConfirmedSessionId] = useState<string>('');
    const [confirmedOrderRef, setConfirmedOrderRef] = useState<string>('');
    const [confirmedPurchasedItemsLabel, setConfirmedPurchasedItemsLabel] = useState<string>('');
    const [confirmedHasWallSleeveSku, setConfirmedHasWallSleeveSku] = useState<boolean>(false);
    const [postOrderWindowType, setPostOrderWindowType] = useState<'jalousie' | 'slider' | 'wall_sleeve'>('jalousie');
    const [postOrderScopeFlags, setPostOrderScopeFlags] = useState<string[]>([]);
    const [postOrderOneTapLoading, setPostOrderOneTapLoading] = useState<boolean>(false);
    const [postOrderOneTapError, setPostOrderOneTapError] = useState<string>('');
    const [postOrderOneTapSuccess, setPostOrderOneTapSuccess] = useState<{ leadId?: number; orderId?: string; alreadyRequested?: boolean } | null>(null);
    const [useManualPostOrderPhone, setUseManualPostOrderPhone] = useState<boolean>(false);
    const [hasRebateEligibleOrder, setHasRebateEligibleOrder] = useState<boolean>(false);
    const [confirmedRebateUnits, setConfirmedRebateUnits] = useState<number>(1);
    const [showPostOrderInstallForm, setShowPostOrderInstallForm] = useState<boolean>(true);
    const [liveCatalog, setLiveCatalog] = useState<Product[]>(serverCatalog);
    const [rescuedEntries, setRescuedEntries] = useState<Array<{ id: number; quantity: number }>>([]);
    const [rescueLoading, setRescueLoading] = useState<boolean>(false);
    const [rescueError, setRescueError] = useState<string>('');
    const [addedDeepLinkIds, setAddedDeepLinkIds] = useState<number[]>([]);
    const [deepLinkCleared, setDeepLinkCleared] = useState<boolean>(false);
    const [deepLinkEditedEntries, setDeepLinkEditedEntries] = useState<Array<{ id: number; quantity: number }> | null>(null);
    const hasTrackedBeginCheckoutRef = useRef(false);
    const hasInitialSyncedRef = useRef(false);
    const handledSuccessSessionRef = useRef<string>('');
    const appliedUrlFulfillmentRef = useRef<string | null>(null);

    const isCanceledReturn = searchParams.get('canceled') === 'true' || /^(?:true|1|yes)$/i.test(searchParams.get('canceled') || searchParams.get('cancelled') || '');
    const urlRequestedEntries = parseUrlCheckoutEntries(searchParams);
    const [showRescueCallbackForm, setShowRescueCallbackForm] = useState<boolean>(isCanceledReturn);

    useEffect(() => {
        if (isCanceledReturn) {
            setShowRescueCallbackForm(true);
        }
    }, [isCanceledReturn]);

    const setFulfillment = (next: 'pickup' | 'delivery') => {
        const clean = next === 'delivery' ? 'delivery' : 'pickup';
        setFulfillmentState(clean);
        setFulfillmentMode(clean);
        if (typeof window !== 'undefined' && window.location.search.includes('fulfillment=')) {
            try {
                const nextUrl = new URL(window.location.href);
                nextUrl.searchParams.set('fulfillment', clean);
                window.history.replaceState({}, '', `${nextUrl.pathname}${nextUrl.search}`);
            } catch {
                // ignore URL rewrite failure
            }
        }
    };

    useEffect(() => {
        if (typeof window === 'undefined') return;
        const onPageShow = () => setRescueLoading(false);
        window.addEventListener('pageshow', onPageShow);
        return () => window.removeEventListener('pageshow', onPageShow);
    }, []);

    useEffect(() => {
        if (!isCartHydrated || hasInitialSyncedRef.current) return;
        hasInitialSyncedRef.current = true;
        if (searchParams.get('success') !== 'true') {
            const hasPendingReleaseHold = Boolean(searchParams.get('release_hold'));
            if (!hasPendingReleaseHold) {
                syncInventory();
                fetchLiveCatalogProducts()
                    .then((fresh) => setLiveCatalog(fresh))
                    .catch(() => {});
            }
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isCartHydrated]);

    useEffect(() => {
        if (initialUrlFulfillment === 'delivery' || initialUrlFulfillment === 'pickup') {
            if (appliedUrlFulfillmentRef.current !== initialUrlFulfillment) {
                appliedUrlFulfillmentRef.current = initialUrlFulfillment;
                setFulfillmentState(initialUrlFulfillment);
                setFulfillmentMode(initialUrlFulfillment);
            }
        } else if (appliedUrlFulfillmentRef.current === null && (fulfillmentMode === 'delivery' || fulfillmentMode === 'pickup')) {
            setFulfillmentState(fulfillmentMode);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [initialUrlFulfillment]);

    // Release soft-hold & hydrate Saved Order Rescue Card when returning from Stripe via Back / Cancel
    useEffect(() => {
        if (typeof window === 'undefined' || searchParams.get('success') === 'true') return;
        const params = new URLSearchParams(window.location.search);
        const releaseHold = params.get('release_hold');
        let pendingHoldToRelease = '';

        try {
            const rawPending = safeStorage.getItem('ahac_pending_order', 'local');
            if (rawPending) {
                const parsed = JSON.parse(rawPending);
                const ageMs = Date.now() - Number(parsed?.createdAt || 0);
                if (isCanceledReturn && typeof parsed?.reservationId === 'string' && /^RSV-[A-Z0-9]{4,32}$/i.test(parsed.reservationId)) {
                    pendingHoldToRelease = parsed.reservationId.trim();
                    delete parsed.reservationId;
                    safeStorage.setItem('ahac_pending_order', JSON.stringify(parsed), 'local');
                }
                if (ageMs >= 0 && ageMs <= 2 * 60 * 60 * 1000) {
                    if (!params.get('fulfillment') && (parsed?.fulfillmentMode === 'delivery' || parsed?.fulfillmentMode === 'pickup')) {
                        setFulfillmentState(parsed.fulfillmentMode);
                    }
                    if (Array.isArray(parsed?.rescueItems) && parsed.rescueItems.length > 0) {
                        const validRescue = parsed.rescueItems
                            .map((ri: any) => ({ id: Number(ri?.id), quantity: Math.max(1, Number(ri?.quantity || 1)) }))
                            .filter((ri: { id: number }) => Number.isInteger(ri.id) && ri.id >= 1);
                        if (validRescue.length > 0) {
                            setRescuedEntries(validRescue);
                        }
                    } else if (Array.isArray(parsed?.purchasedIds) && parsed.purchasedIds.length > 0) {
                        const fallbackRescue = parsed.purchasedIds
                            .map((pid: any) => ({ id: Number(pid), quantity: 1 }))
                            .filter((ri: { id: number }) => Number.isInteger(ri.id) && ri.id >= 1);
                        if (fallbackRescue.length > 0) {
                            setRescuedEntries(fallbackRescue);
                        }
                    }
                }
            }
        } catch {
            // Ignore malformed storage
        }

        const parsedFromWindow = parseUrlCheckoutEntries(params);
        if (parsedFromWindow.length > 0) {
            // Explicit URL ?sku= / ?items= always takes priority on fresh AI/Merchant deep-links
            setRescuedEntries((prev) => (!isCanceledReturn || prev.length === 0 ? parsedFromWindow : prev));
        }

        const holdId = releaseHold && /^RSV-[A-Z0-9]{4,32}$/i.test(releaseHold) ? releaseHold : pendingHoldToRelease;
        if (holdId || isCanceledReturn) {
            if (releaseHold) {
                params.delete('release_hold');
                const nextQs = params.toString();
                window.history.replaceState({}, '', `${window.location.pathname}${nextQs ? `?${nextQs}` : ''}${window.location.hash}`);
            }
            fetch('/api/v1/products/release-reservation', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ reservation_id: holdId || '' }),
            })
                .catch(() => {})
                .finally(() => {
                    invalidateLiveInventoryCache();
                    fetchLiveCatalogProducts(true)
                        .then((fresh) => setLiveCatalog(fresh))
                        .catch(() => {});
                    syncInventory();
                });
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [rawClientSearchParams, isCanceledReturn]);

    const payableItems = items
        .filter((it) => resolveSellableStock(it) > 0 && it.quantity > 0)
        .map((it) => ({
            ...it,
            quantity: Math.min(it.quantity, Math.max(1, resolveSellableStock(it, it.quantity))),
        }));
    const payableSubtotal = payableItems.reduce((acc, it) => {
        const unitPrice = isCampaignActive() && it.promo_price && it.promo_price > 0 && it.promo_price < it.price ? it.promo_price : it.price;
        return acc + unitPrice * it.quantity;
    }, 0);
    const totalPayableUnits = payableItems.reduce((sum, it) => sum + (it.quantity || 1), 0);
    const payableRebateUnits = payableItems.reduce(
        (sum, it) => (QUALIFYING_REBATE_IDS.has(Number(it.id)) ? sum + (it.quantity || 1) : sum),
        0
    );
    const deliveryFee = payableItems.length > 0 && fulfillment === 'delivery' ? 50 : 0;
    const subtotal = payableSubtotal + deliveryFee;
    const taxAmount = subtotal * 0.04712; // 4.712% HI Tax
    const finalTotal = subtotal + taxAmount;

    const handleSuccess = () => {
        const rawSessionId = (searchParams.get('session_id') || '').trim();
        // Never fabricate fake order confirmations, fire unverified GA4 purchase events, or wipe cart without a real Stripe Checkout session_id
        if (!/^cs_(?:live|test)_[A-Za-z0-9]{16,128}$/.test(rawSessionId)) {
            router.replace('/checkout');
            return;
        }
        const sessionId = rawSessionId;
        if (handledSuccessSessionRef.current === sessionId) {
            setStep('success');
            return;
        }
        handledSuccessSessionRef.current = sessionId;
        const urlFulfillment = searchParams.get('fulfillment');
        if (urlFulfillment === 'delivery' || urlFulfillment === 'pickup') {
            setFulfillment(urlFulfillment);
        }
        setConfirmedSessionId(sessionId);

        let pendingPurchasedIds: number[] = [];
        let pendingIsExpressSingle = false;
        let pendingAbVariants = '';
        let localPurchaseItems: Ga4EcommerceItem[] = [];
        let localNetRevenue = payableSubtotal;
        let localShipping = urlFulfillment === 'delivery' ? 50 : (urlFulfillment === 'pickup' ? 0 : deliveryFee);
        let localTax = taxAmount;

        if (typeof window !== 'undefined') {
            try {
                const pendingRaw = safeStorage.getItem('ahac_pending_order', 'local');
                if (pendingRaw) {
                    const parsed = JSON.parse(pendingRaw);
                    if (Array.isArray(parsed?.purchasedIds)) {
                        pendingPurchasedIds = parsed.purchasedIds
                            .map((n: any) => Number(n))
                            .filter((n: number) => Number.isFinite(n) && n > 0);
                        if (pendingPurchasedIds.some((pid) => WALL_SLEEVE_SKU_IDS.has(pid))) {
                            setConfirmedHasWallSleeveSku(true);
                            setPostOrderWindowType('wall_sleeve');
                        }
                    }
                    pendingIsExpressSingle = Boolean(parsed?.expressSingleItem);
                    if (typeof parsed?.abVariants === 'string' && parsed.abVariants) {
                        pendingAbVariants = parsed.abVariants;
                    }
                    if (Array.isArray(parsed?.items) && parsed.items.length > 0) {
                        localPurchaseItems = parsed.items;
                        const localLabel = parsed.items
                            .map((gi: Ga4EcommerceItem) => `${gi.quantity || 1}x ${gi.item_name || 'Window AC'}`)
                            .join(', ');
                        if (localLabel) {
                            setConfirmedPurchasedItemsLabel(localLabel);
                        }
                        if (typeof parsed.shippingFee === 'number') {
                            localShipping = parsed.shippingFee;
                        }
                        if (typeof parsed.netSubtotal === 'number' && parsed.netSubtotal > 0) {
                            localNetRevenue = parsed.netSubtotal;
                            localTax = Math.max(0, (localNetRevenue + localShipping) * 0.04712);
                        } else if (typeof parsed.totalAmount === 'number' && parsed.totalAmount > 0) {
                            const preTax = parsed.totalAmount / 1.04712;
                            localTax = Math.max(0, parsed.totalAmount - preTax);
                            localNetRevenue = Math.max(0, preTax - localShipping);
                        }
                    }
                }
            } catch {
                // Non-blocking storage parse
            }

            const purchaseGuardKey = `ahac_purchased_${sessionId}`;
            const rebateGuardKey = `ahac_rebate_${sessionId}`;
            const orderRefGuardKey = `ahac_order_ref_${sessionId}`;
            const cachedRef = safeStorage.getItem(orderRefGuardKey, 'local');
            if (cachedRef) {
                setConfirmedOrderRef(cachedRef);
            }
            const countRebateUnits = (arr: Ga4EcommerceItem[]): number =>
                arr.reduce((sum, gi) => {
                    const numId = Number(gi.item_id);
                    const upper = `${gi.item_id || ''} ${gi.item_name || ''} ${gi.item_variant || ''}`.toUpperCase();
                    const matches =
                        (Number.isInteger(numId) && QUALIFYING_REBATE_IDS.has(numId)) ||
                        QUALIFYING_REBATE_MPNS.some((mpn) => upper.includes(mpn));
                    return matches ? sum + Math.max(1, Number(gi.quantity || 1)) : sum;
                }, 0);

            if (safeStorage.getItem(purchaseGuardKey, 'local') === '1') {
                setHasRebateEligibleOrder(safeStorage.getItem(rebateGuardKey, 'local') === '1');
                const localCnt = countRebateUnits(localPurchaseItems);
                if (localCnt > 0) setConfirmedRebateUnits(localCnt);
            } else if (localPurchaseItems.length > 0) {
                setHasRebateEligibleOrder(checkItemsQualifyForRebate(localPurchaseItems, []));
                const localCnt = countRebateUnits(localPurchaseItems);
                if (localCnt > 0) setConfirmedRebateUnits(localCnt);
            }

            // Always verify paid status + hydrate real ORD-XXXXXX reference & canonical net equipment revenue via zero-PII API
            // Retries transient 404/409/429/5xx race windows while detached Stripe webhook or instant redirect settles,
            // and throws after retries so .catch() guarantees local cart cleanup, GA4 purchase, & unit-name prefill.
            const fetchCheckoutSummaryWithRetry = async () => {
                const delaysMs = [0, 700, 1600];
                for (let attempt = 0; attempt < delaysMs.length; attempt++) {
                    if (delaysMs[attempt] > 0) {
                        await new Promise((resolve) => setTimeout(resolve, delaysMs[attempt]));
                    }
                    const r = await fetch(`/api/v1/orders/checkout-summary?session_id=${encodeURIComponent(sessionId)}`, {
                        cache: 'no-store',
                    });
                    if (r.ok) {
                        const data = await r.json();
                        if (data && data.payment_status === 'paid') {
                            return data;
                        }
                    }
                    if (r.status === 400) {
                        break;
                    }
                }
                throw new Error('checkout_summary_unavailable');
            };

            fetchCheckoutSummaryWithRetry()
                .then((summary) => {
                    if (!summary || summary.payment_status !== 'paid') throw new Error('checkout_not_paid');
                    if (typeof summary.order_id === 'string' && summary.order_id.trim()) {
                        setConfirmedOrderRef(summary.order_id.trim());
                        safeStorage.setItem(orderRefGuardKey, summary.order_id.trim(), 'local');
                    }
                    const serverQualifies = Boolean(summary.qualifies_for_rebate);
                    setHasRebateEligibleOrder(serverQualifies);
                    safeStorage.setItem(rebateGuardKey, serverQualifies ? '1' : '0', 'local');
                    if (summary.fulfillment_mode === 'delivery' || summary.fulfillment_mode === 'pickup') {
                        setFulfillment(summary.fulfillment_mode);
                    }

                    const serverItems: Ga4EcommerceItem[] =
                        Array.isArray(summary.items) && summary.items.length > 0
                            ? summary.items
                            : localPurchaseItems;
                    const srvRebateCnt = countRebateUnits(serverItems);
                    if (srvRebateCnt > 0) {
                        setConfirmedRebateUnits(srvRebateCnt);
                    }
                    if (serverItems.length > 0) {
                        const srvLabel = serverItems
                            .map((gi) => `${gi.quantity || 1}x ${gi.item_name || 'Window AC'}`)
                            .join(', ');
                        if (srvLabel) {
                            setConfirmedPurchasedItemsLabel(srvLabel);
                        }
                    }
                    const serverIds = serverItems
                        .map((gi) => Number(gi.item_id))
                        .filter((n) => Number.isFinite(n) && n > 0);
                    if (serverIds.some((pid) => WALL_SLEEVE_SKU_IDS.has(pid))) {
                        setConfirmedHasWallSleeveSku(true);
                        setPostOrderWindowType('wall_sleeve');
                    }
                    const idsToPrune = serverIds.length > 0 ? serverIds : pendingPurchasedIds;
                    if (idsToPrune.length > 0) {
                        removePurchasedItems(idsToPrune);
                    } else if (!pendingIsExpressSingle) {
                        clearCart();
                    }

                    if (safeStorage.getItem(purchaseGuardKey, 'local') !== '1') {
                        const netEquipmentValue =
                            typeof summary.net_value === 'number' && summary.net_value > 0
                                ? summary.net_value
                                : typeof summary.value === 'number'
                                ? Math.max(0, summary.value - Number(summary.tax || 0) - Number(summary.shipping || 0))
                                : localNetRevenue;
                        trackEcommerceEvent('purchase', {
                            transaction_id: sessionId,
                            currency: 'USD',
                            value: Number(netEquipmentValue.toFixed(2)),
                            tax: Number((typeof summary.tax === 'number' ? summary.tax : localTax).toFixed(2)),
                            shipping: Number((typeof summary.shipping === 'number' ? summary.shipping : localShipping).toFixed(2)),
                            ab_variants: pendingAbVariants,
                            items: serverItems,
                        });
                        safeStorage.setItem(purchaseGuardKey, '1', 'local');
                        safeStorage.removeItem('ahac_pending_order', 'local');
                    }
                })
                .catch(() => {
                    // Offline/network fallback: prune only known purchased IDs & fire local net-revenue snapshot once
                    if (pendingPurchasedIds.length > 0) {
                        removePurchasedItems(pendingPurchasedIds);
                    } else if (!pendingIsExpressSingle) {
                        clearCart();
                    }
                    if (localPurchaseItems.length > 0 && localNetRevenue > 0 && safeStorage.getItem(purchaseGuardKey, 'local') !== '1') {
                        const qualifies = checkItemsQualifyForRebate(localPurchaseItems, []);
                        setHasRebateEligibleOrder(qualifies);
                        safeStorage.setItem(rebateGuardKey, qualifies ? '1' : '0', 'local');
                        trackEcommerceEvent('purchase', {
                            transaction_id: sessionId,
                            currency: 'USD',
                            value: Number(localNetRevenue.toFixed(2)),
                            tax: Number(localTax.toFixed(2)),
                            shipping: Number(localShipping.toFixed(2)),
                            ab_variants: pendingAbVariants,
                            items: localPurchaseItems,
                        });
                        safeStorage.setItem(purchaseGuardKey, '1', 'local');
                        safeStorage.removeItem('ahac_pending_order', 'local');
                    }
                });
        }

        setStep('success');
    };

    // Track begin_checkout (once per checkout visit, skipped on Stripe success return)
    useEffect(() => {
        if (
            items.length > 0 &&
            !isSuccessReturn &&
            !hasTrackedBeginCheckoutRef.current &&
            typeof window !== 'undefined'
        ) {
            hasTrackedBeginCheckoutRef.current = true;
            trackEcommerceEvent('begin_checkout', {
                currency: 'USD',
                value: Number(payableSubtotal.toFixed(2)),
                items: payableItems.map((item, index) => {
                    const activeUnitPrice =
                        isCampaignActive() && item.promo_price && item.promo_price > 0 && item.promo_price < item.price
                            ? item.promo_price
                            : item.price;
                    return buildGa4EcommerceItem(item, item.quantity, index, activeUnitPrice);
                }),
            });
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [items, cartTotal, isSuccessReturn]);

    useEffect(() => {
        if (isSuccessReturn) {
            handleSuccess();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isSuccessReturn, urlSessionId]);

    if (step === 'success') {
        const displayRef =
            confirmedOrderRef ||
            (confirmedSessionId || searchParams.get('session_id') || 'AHAC-VERIFIED').slice(-12).toUpperCase();
        return (
            <main className="min-h-screen bg-[#0f172a] pt-24 md:pt-28 pb-16 px-4 md:px-8 flex items-center justify-center">
                <CheckoutTopHeader />
                <div className="max-w-lg w-full text-center space-y-6 p-6 sm:p-8 border border-cyan-500/20 rounded-2xl bg-slate-900/50 backdrop-blur shadow-[0_0_50px_rgba(6,182,212,0.1)]">
                    <div className="relative">
                        <div className="absolute inset-0 bg-cyan-500/20 blur-xl rounded-full" />
                        <motion.div
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            transition={{ type: 'spring', delay: 0.2 }}
                            className="relative size-20 bg-slate-900 border-2 border-cyan-500 rounded-full flex items-center justify-center mx-auto"
                        >
                            <CheckCircle className="size-10 text-cyan-400" />
                        </motion.div>
                    </div>

                    <div className="space-y-2">
                        <h1 className="text-white font-header font-black uppercase text-3xl tracking-wide drop-shadow-lg">
                            Order <span className="text-cyan-400">Confirmed</span>
                        </h1>
                        <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
                            Mahalo for your order! Your itemized receipt and fulfillment instructions have been sent to your email.
                        </p>
                    </div>

                    <div className="bg-[#0a0e14]/80 backdrop-blur-2xl border border-primary/30 p-4 rounded-xl text-left space-y-2.5 relative overflow-hidden group">
                        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-transparent opacity-50"></div>
                        <h4 className="text-primary font-header font-black uppercase text-xs tracking-widest flex items-center gap-2 relative z-10">
                            <Info className="size-4 animate-pulse shrink-0" />
                            <span>
                                {fulfillment === 'delivery'
                                    ? 'Oahu Standard-Zone Delivery ($50 Flat Rate)'
                                    : <EditableText contentKey="logistics.pickup.label" />
                                }
                            </span>
                        </h4>
                        <p className="text-slate-300 text-[11px] leading-relaxed uppercase font-bold tracking-tight relative z-10">
                            {fulfillment === 'pickup'
                                ? <EditableText contentKey="logistics.pickup.process" />
                                : <EditableText contentKey="logistics.delivery.coverage" />
                            }
                        </p>
                        {fulfillment === 'pickup' && (
                            <div className="pt-2 border-t border-white/10 space-y-1 text-[11px] text-slate-300 relative z-10">
                                <p className="font-mono text-[10px] text-emerald-300 uppercase tracking-wider font-bold">
                                    Pickup Hours: Mon–Fri 8:00 AM – 5:00 PM HST &bull; Sat By Appointment &bull; Sun Closed
                                </p>
                                <p className="text-[11px] text-amber-300/95 font-medium">
                                    Active distribution hub — please wait for our coordinator&apos;s call/text with your Door #203 pickup window before arriving.
                                </p>
                            </div>
                        )}
                        <div className="pt-2 border-t border-white/10 text-[11px] text-slate-400 font-sans flex flex-col sm:flex-row sm:items-center justify-between gap-2 relative z-10">
                            <span>Waipahu Warehouse: <strong className="text-white">94-150 Leoleo St. #203, Waipahu, HI 96797</strong></span>
                            <a
                                href="tel:8084881111"
                                className="inline-flex items-center gap-1 text-cyan-400 hover:text-white font-mono font-bold shrink-0"
                            >
                                <Phone className="size-3" /> (808) 488-1111
                            </a>
                        </div>
                    </div>

                    {/* Post-Purchase Next Steps: Qualifying $45 Rebate Form & $0 Installation Estimate */}
                    <div className={`grid grid-cols-1 ${hasRebateEligibleOrder ? 'sm:grid-cols-2' : ''} gap-3 text-left`}>
                        {hasRebateEligibleOrder && (
                            <a
                                href="/assets/he-rebate-form/Affordable-Home-AC-WINDOW-AC-PURCHASE-APP-V4-12.24.24.pdf"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-3.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 transition-all flex flex-col justify-between gap-2"
                            >
                                <div className="flex items-center gap-1.5 text-emerald-400 font-mono text-[10px] font-bold uppercase">
                                    <FileText className="size-3.5 shrink-0" />
                                    <span>
                                        {confirmedRebateUnits > 1
                                            ? `$${confirmedRebateUnits * 45} Cash Rebate PDF ($45 × ${confirmedRebateUnits} Units)`
                                            : '$45 Cash Rebate PDF'}
                                    </span>
                                </div>
                                <span className="text-white font-header font-bold text-xs uppercase">Download Hawaii Energy Rebate Form &rarr;</span>
                            </a>
                        )}
                        <button
                            type="button"
                            onClick={() => setShowPostOrderInstallForm((prev) => !prev)}
                            aria-expanded={showPostOrderInstallForm}
                            className="p-3.5 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 transition-all flex flex-col justify-between gap-2 text-left"
                        >
                            <div className="flex items-center gap-1.5 text-cyan-400 font-mono text-[10px] font-bold uppercase">
                                <Calendar className="size-3.5 shrink-0" />
                                <span>Need Installation? ($0 Free Estimate)</span>
                            </div>
                            <span className="text-white font-header font-bold text-xs uppercase">
                                {showPostOrderInstallForm ? 'Hide Inline Estimate Form ↑' : 'Request $0 Install Estimate Here ↓'}
                            </span>
                        </button>
                    </div>

                    {showPostOrderInstallForm && (
                        <div className="text-left space-y-2.5">
                            {postOrderOneTapSuccess ? (
                                <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/35 text-center space-y-2">
                                    <CheckCircle className="size-6 text-emerald-400 mx-auto" />
                                    <div className="text-xs font-header font-black uppercase tracking-wider text-emerald-300">
                                        {postOrderOneTapSuccess.alreadyRequested
                                            ? '$0 Installation Callback Already Requested'
                                            : '$0 Installation Callback Requested — Zero Typing Needed!'}
                                    </div>
                                    <p className="text-[11px] text-slate-200 leading-relaxed">
                                        Mahalo! We matched your verified order info (<strong className="text-white">{postOrderOneTapSuccess.orderId || displayRef}</strong>
                                        {postOrderOneTapSuccess.leadId ? ` • Ref #${postOrderOneTapSuccess.leadId}` : ''}) and our Waipahu coordinator will call with installation estimate availability.
                                    </p>
                                </div>
                            ) : (
                                <>
                                    <div className="p-3 rounded-xl bg-slate-950/80 border border-cyan-500/25 space-y-2.5">
                                        <div className="space-y-1.5">
                                            <div className="text-[10px] font-mono uppercase tracking-wider text-cyan-300 font-bold">
                                                1-Tap Opening Type (Optional — Helps Dispatch Prepare Brackets/Sleeve):
                                            </div>
                                            <div className="grid grid-cols-3 gap-1.5">
                                                {([
                                                    { id: 'jalousie', label: 'Jalousie Louvers' },
                                                    { id: 'slider', label: 'Slider / Hung' },
                                                    { id: 'wall_sleeve', label: '26" Wall Sleeve' },
                                                ] as const).map((opt) => (
                                                    <button
                                                        key={opt.id}
                                                        type="button"
                                                        onClick={() => setPostOrderWindowType(opt.id)}
                                                        className={`py-2 px-2 rounded-lg text-[10px] font-mono font-bold uppercase transition-all ${
                                                            postOrderWindowType === opt.id
                                                                ? 'bg-cyan-400 text-slate-950 shadow-sm'
                                                                : 'bg-white/5 text-slate-300 hover:bg-white/10 border border-white/10'
                                                        }`}
                                                    >
                                                        {opt.label}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>

                                        <div className="space-y-1.5">
                                            <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400 font-bold">
                                                Scope Chips (Optional — Tap All That Apply):
                                            </div>
                                            <div className="flex flex-wrap gap-1.5">
                                                {(['Replacing Old AC', 'Condo / AOAO', 'Upstairs / 2nd+ Floor'] as const).map((flag) => {
                                                    const active = postOrderScopeFlags.includes(flag);
                                                    return (
                                                        <button
                                                            key={flag}
                                                            type="button"
                                                            aria-pressed={active}
                                                            onClick={() =>
                                                                setPostOrderScopeFlags((prev) =>
                                                                    prev.includes(flag) ? prev.filter((x) => x !== flag) : [...prev, flag]
                                                                )
                                                            }
                                                            className={`px-2.5 py-1.5 rounded-lg text-[10px] font-mono font-bold transition-all border ${
                                                                active
                                                                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                                                                    : 'bg-white/5 border-white/10 text-slate-300 hover:border-white/25'
                                                            }`}
                                                        >
                                                            {active ? '✓ ' : '+ '}{flag}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>

                                        {(confirmedSessionId || urlSessionId) && !useManualPostOrderPhone && (
                                            <div className="space-y-2 pt-1">
                                                {postOrderOneTapError && (
                                                    <div role="alert" className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-[11px] text-rose-200">
                                                        {postOrderOneTapError}{' '}
                                                        <a href="tel:8084881111" className="underline font-bold text-white">(808) 488-1111</a>
                                                    </div>
                                                )}
                                                <button
                                                    type="button"
                                                    disabled={postOrderOneTapLoading}
                                                    onClick={async () => {
                                                        const sid = (confirmedSessionId || urlSessionId || '').trim();
                                                        if (!sid || postOrderOneTapLoading) return;
                                                        setPostOrderOneTapLoading(true);
                                                        setPostOrderOneTapError('');
                                                        try {
                                                            const res = await fetch('/api/v1/orders/post-purchase-install', {
                                                                method: 'POST',
                                                                headers: { 'Content-Type': 'application/json' },
                                                                body: JSON.stringify({
                                                                    session_id: sid,
                                                                    opening_type: postOrderWindowType,
                                                                    scope_flags: postOrderScopeFlags,
                                                                    ab_tag: getActiveAbVariantsString(),
                                                                }),
                                                            });
                                                            const body = await res.json().catch(() => ({}));
                                                            if (res.status === 422) {
                                                                setUseManualPostOrderPhone(true);
                                                                setPostOrderOneTapError(
                                                                    typeof body?.detail === 'string'
                                                                        ? body.detail
                                                                        : 'Please enter your best Oahu phone number below so dispatch can reach you.'
                                                                );
                                                                return;
                                                            }
                                                            if (!res.ok) {
                                                                setPostOrderOneTapError(
                                                                    typeof body?.detail === 'string'
                                                                        ? body.detail
                                                                        : 'Unable to submit right now. Call Waipahu dispatch at (808) 488-1111.'
                                                                );
                                                                return;
                                                            }
                                                            setPostOrderOneTapSuccess({
                                                                leadId: body?.lead_id,
                                                                orderId: body?.order_id,
                                                                alreadyRequested: Boolean(body?.already_requested),
                                                            });
                                                            trackFunnelEvent('generate_lead', {
                                                                lead_type: body?.service_type || 'Window AC Installation',
                                                                form_name: 'Post-Order 1-Tap Install Callback',
                                                                currency: 'USD',
                                                                value: 0,
                                                            });
                                                        } catch {
                                                            setPostOrderOneTapError('Network error — please try again or call (808) 488-1111.');
                                                        } finally {
                                                            setPostOrderOneTapLoading(false);
                                                        }
                                                    }}
                                                    className="w-full py-3.5 px-4 rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:opacity-60 text-slate-950 font-header font-black uppercase text-xs tracking-wider shadow-lg transition-all flex items-center justify-center gap-2"
                                                >
                                                    {postOrderOneTapLoading ? (
                                                        <>
                                                            <Loader2 className="size-4 animate-spin" />
                                                            <span>Submitting Request...</span>
                                                        </>
                                                    ) : (
                                                        <span>Request $0 Installation Callback Using My Order Info &rarr;</span>
                                                    )}
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setUseManualPostOrderPhone(true)}
                                                    className="w-full text-center text-[10px] font-mono text-slate-400 hover:text-cyan-300 underline"
                                                >
                                                    Use a different callback phone number
                                                </button>
                                            </div>
                                        )}
                                    </div>

                                    {(!(confirmedSessionId || urlSessionId) || useManualPostOrderPhone) && (
                                        <>
                                            {postOrderOneTapError && useManualPostOrderPhone && (
                                                <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200">
                                                    {postOrderOneTapError}
                                                </div>
                                            )}
                                            <QuickEstimateCapture
                                                id="post-order-install-estimate"
                                                compact
                                                hideServiceSelector
                                                submitLabel="Request $0 Installation Estimate"
                                                defaultService={
                                                    postOrderWindowType === 'wall_sleeve' || confirmedHasWallSleeveSku
                                                        ? '26" Thru-The-Wall AC Replacement'
                                                        : 'Window AC Installation'
                                                }
                                                defaultNotes={`[Post-Order Install Request] Paid Online Order (${displayRef}${confirmedPurchasedItemsLabel ? ` — Units: ${confirmedPurchasedItemsLabel}` : ''}) | Opening: ${postOrderWindowType === 'wall_sleeve' ? '26-Inch Condo Wall Sleeve' : postOrderWindowType === 'jalousie' ? 'Hawaiian Jalousie Louvers' : 'Slider / Double-Hung Window'} | Scope: ${postOrderScopeFlags.join(', ') || 'None specified'} — Requesting $0 Free In-Home Installation Estimate`}
                                                heading="Request $0 Free Installation Estimate for Your New Unit"
                                                subheading="By Appointment First • Enter only your name & phone—our coordinator will match your paid order and call with installation availability."
                                                contextLabel="Post-Purchase Order Confirmed Receipt"
                                            />
                                        </>
                                    )}
                                </>
                            )}
                            <div className="text-center mt-1">
                                <Link
                                    href="/window-ac-installation?unit=purchased"
                                    className="text-[11px] font-mono text-cyan-400 hover:underline"
                                >
                                    View Jalousie, Slider &amp; 26&quot; Condo Wall Installation Guide &rarr;
                                </Link>
                            </div>
                        </div>
                    )}

                    <div className="bg-[#05070a] rounded-xl border border-white/5 p-3 font-mono text-xs text-slate-500">
                        <p className="uppercase tracking-widest text-[9px] mb-1 opacity-60 text-center">Order Reference ID</p>
                        <p className="text-primary text-center font-black">{displayRef}</p>
                    </div>

                    <Link href="/shop" className="block w-full py-4 bg-white/5 hover:bg-primary border border-white/10 hover:border-primary text-white hover:text-slate-950 font-header font-black uppercase tracking-[0.2em] text-xs rounded-xl transition-all shadow-lg active:scale-95 text-center">
                        Return to Shop
                    </Link>
                </div>
            </main>
        );
    }

    const baseRescuedEntries =
        !isCanceledReturn && urlRequestedEntries.length > 0
            ? urlRequestedEntries
            : rescuedEntries.length > 0
              ? rescuedEntries
              : urlRequestedEntries;

    const effectiveRescuedEntries = deepLinkCleared
        ? []
        : deepLinkEditedEntries !== null
          ? deepLinkEditedEntries
          : baseRescuedEntries;

    const syncDeepLinkUrlEntries = (nextEntries: Array<{ id: number; quantity: number }>) => {
        if (typeof window === 'undefined') return;
        try {
            const nextUrl = new URL(window.location.href);
            nextUrl.searchParams.delete('sku');
            nextUrl.searchParams.delete('pid');
            nextUrl.searchParams.delete('id');
            nextUrl.searchParams.delete('model');
            nextUrl.searchParams.delete('qty');
            nextUrl.searchParams.delete('items');
            if (nextEntries.length === 1) {
                nextUrl.searchParams.set('sku', String(nextEntries[0].id));
                nextUrl.searchParams.set('qty', String(nextEntries[0].quantity));
            } else if (nextEntries.length > 1) {
                nextUrl.searchParams.set('items', nextEntries.map((e) => `${e.id}:${e.quantity}`).join(','));
            }
            const qs = nextUrl.searchParams.toString();
            window.history.replaceState({}, '', `${nextUrl.pathname}${qs ? `?${qs}` : ''}`);
        } catch {
            // ignore history update failure
        }
    };

    const updateRescuedQuantity = (productId: number, nextQty: number, maxStock: number) => {
        const clamped = Math.max(1, Math.min(nextQty, Math.max(1, maxStock)));
        const nextList = effectiveRescuedEntries.map((entry) =>
            entry.id === productId ? { ...entry, quantity: clamped } : entry
        );
        setDeepLinkEditedEntries(nextList);
        setRescuedEntries(nextList);
        syncDeepLinkUrlEntries(nextList);
    };

    const removeRescuedItem = (productId: number) => {
        const nextList = effectiveRescuedEntries.filter((entry) => entry.id !== productId);
        if (nextList.length === 0) {
            setDeepLinkCleared(true);
            setDeepLinkEditedEntries([]);
            setRescuedEntries([]);
        } else {
            setDeepLinkEditedEntries(nextList);
            setRescuedEntries(nextList);
        }
        syncDeepLinkUrlEntries(nextList);
    };

    if (items.length === 0 && !searchParams.get('success')) {
        const rescuedProducts = effectiveRescuedEntries
            .map((entry) => {
                const match =
                    liveCatalog.find((p) => p.id === entry.id) ||
                    INITIAL_CATALOG_PRODUCTS.find((p) => p.id === entry.id);
                if (!match) return null;
                const avail = resolveSellableStock(match);
                const unitPrice =
                    isCampaignActive() && match.promo_price && match.promo_price > 0 && match.promo_price < match.price ? match.promo_price : match.price;
                const qty = avail > 0 ? Math.min(entry.quantity, avail) : entry.quantity;
                return { product: match, avail, unitPrice, quantity: qty };
            })
            .filter(Boolean) as Array<{ product: Product; avail: number; unitPrice: number; quantity: number }>;

        if ((isCanceledReturn || rescuedProducts.length > 0) && rescuedProducts.length > 0) {
            const inStockRescued = rescuedProducts.filter((r) => r.avail > 0);
            const oosRescued = rescuedProducts.filter((r) => r.avail <= 0);
            const rescueEquipSubtotal = inStockRescued.reduce((acc, r) => acc + r.unitPrice * r.quantity, 0);
            const rescueTotalUnits = inStockRescued.reduce((sum, r) => sum + (r.quantity || 1), 0);
            const rescueRebateUnits = inStockRescued.reduce(
                (sum, r) => (QUALIFYING_REBATE_IDS.has(Number(r.product.id)) ? sum + (r.quantity || 1) : sum),
                0
            );
            const rescueShipping = inStockRescued.length > 0 && fulfillment === 'delivery' ? 50 : 0;
            const rescueTax = (rescueEquipSubtotal + rescueShipping) * 0.04712;
            const rescueFinalTotal = rescueEquipSubtotal + rescueShipping + rescueTax;
            const rescueSummaryNames = rescuedProducts.map((r) => `${r.quantity}x ${r.product.name}`).join(', ');
            const oosReplacementProducts =
                inStockRescued.length === 0 && oosRescued.length > 0
                    ? Array.from(
                          new Set(
                              oosRescued.flatMap(
                                  (r) => CHECKOUT_OOS_REPLACEMENT_IDS[r.product.id] || [1, 3, 5]
                              )
                          )
                      )
                          .map(
                              (altId) =>
                                  liveCatalog.find((p) => p.id === altId) ||
                                  INITIAL_CATALOG_PRODUCTS.find((p) => p.id === altId)
                          )
                          .filter((p): p is Product => Boolean(p && resolveSellableStock(p) > 0))
                    : [];

            return (
                <main className="min-h-screen bg-[#0a0e14] pt-24 md:pt-28 pb-16 px-4 md:px-8 flex items-center justify-center">
                    <CheckoutTopHeader />
                    <div className="max-w-xl w-full space-y-5 p-5 sm:p-7 border border-cyan-500/30 rounded-3xl bg-slate-900/80 backdrop-blur shadow-2xl">
                        <div className={`p-3.5 rounded-2xl flex items-start gap-2.5 text-left ${isCanceledReturn || inStockRescued.length === 0 ? 'bg-amber-500/10 border border-amber-500/35' : 'bg-emerald-500/10 border border-emerald-500/35'}`}>
                            <AlertTriangle className={`size-4 shrink-0 mt-0.5 ${isCanceledReturn || inStockRescued.length === 0 ? 'text-amber-400' : 'text-emerald-400'}`} />
                            <div className={`text-xs leading-relaxed ${isCanceledReturn || inStockRescued.length === 0 ? 'text-amber-100' : 'text-emerald-100'}`}>
                                <strong className="text-white uppercase font-header tracking-wide">
                                    {inStockRescued.length === 0
                                        ? 'Temporarily Out of Stock at Waipahu — Instant In-Stock Oahu Equivalents Below:'
                                        : isCanceledReturn
                                          ? 'Checkout Paused — Zero Charge Made:'
                                          : 'Express Waipahu Order Ready — Zero Charge Yet:'}
                                </strong>{' '}
                                {inStockRescued.length === 0 ? (
                                    <>
                                        This model is awaiting our next Waipahu container arrival. Tap an <strong>In-Stock Oahu Replacement</strong> below for immediate pickup/delivery, or join our <strong>$0 Upfront Priority Queue</strong>.
                                    </>
                                ) : (
                                    <>
                                        {isCanceledReturn
                                            ? 'Your selected Window AC unit is still saved below. Switch between '
                                            : 'Your selected Window AC unit is staged below. Choose '}
                                        <strong>Free Waipahu Pickup ($0)</strong> or <strong>Oahu Delivery ($50)</strong>, continue to 1-tap Apple Pay / Google Pay / Card checkout, or request a <strong>$0 Waipahu Pickup Hold / Fit Callback</strong>.
                                    </>
                                )}
                            </div>
                        </div>

                        <div className="space-y-2.5">
                            {rescuedProducts.map(({ product: prod, avail, unitPrice, quantity }) => {
                                const thumb = getProductImages(prod.id)?.[0] || prod.image_url;
                                const mpnCode = PRODUCT_IDENTIFIERS[prod.id]?.mpn || prod.key_spec || `AHAC-${prod.id}`;
                                const pdpHref = `/shop/${generateProductSlug(prod.id, prod.name)}`;
                                const qualifiesRebate = QUALIFYING_REBATE_IDS.has(prod.id);
                                return (
                                    <div key={`rescue-${prod.id}`} className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-black/35 border border-white/10">
                                        <div className="flex items-center gap-3 min-w-0">
                                            {thumb && (
                                                <Link href={pdpHref} className="size-14 rounded-xl bg-[#05070a] border border-white/10 relative overflow-hidden shrink-0 block hover:border-cyan-400/50 transition-colors">
                                                    <Image src={thumb} alt={prod.name} fill sizes="(max-width: 640px) 15vw, 56px" className="object-contain p-1.5" />
                                                </Link>
                                            )}
                                            <div className="min-w-0 text-left space-y-0.5">
                                                <Link href={pdpHref} className="text-xs sm:text-sm font-header font-black text-white hover:text-cyan-300 uppercase line-clamp-1 transition-colors block">
                                                    {prod.name}
                                                </Link>
                                                <div className="text-[11px] font-mono text-cyan-300 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                                                    <span>MPN: {mpnCode}</span>
                                                    <span>&bull;</span>
                                                    <span>{quantity} &times; ${unitPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                                    <span>&bull;</span>
                                                    {avail > 0 ? (
                                                        <span className="text-emerald-400">{avail} In Stock Waipahu</span>
                                                    ) : (
                                                        <span className="text-red-400">Temporarily Out of Stock</span>
                                                    )}
                                                </div>
                                                <div className="text-[10px] font-mono text-slate-400 flex flex-wrap items-center gap-x-2">
                                                    {prod.btu ? <span>{prod.btu.toLocaleString('en-US')} BTU • {prod.voltage || '115V'}</span> : <span>26&quot; Galvanized Wall Sleeve</span>}
                                                    {qualifiesRebate && <span className="text-emerald-300 font-bold">• $45 Hawaii Energy Rebate Eligible (${unitPrice - 45} Net)</span>}
                                                    <Link href={pdpHref} className="text-cyan-400 hover:underline">
                                                        View Specs &amp; Dimensions &rarr;
                                                    </Link>
                                                </div>
                                            </div>
                                        </div>
                                        <div className="flex flex-col items-end gap-1.5 shrink-0">
                                            <div className="font-header font-black text-white text-sm">
                                                ${(unitPrice * quantity).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                            </div>
                                            <div className="inline-flex items-center gap-1">
                                                {avail > 1 && (
                                                    <div className="inline-flex items-center rounded-lg bg-slate-950 border border-white/15 text-[11px] font-mono">
                                                        <button
                                                            type="button"
                                                            aria-label={`Decrease quantity for ${prod.name}`}
                                                            disabled={quantity <= 1}
                                                            onClick={() => updateRescuedQuantity(prod.id, quantity - 1, avail)}
                                                            className="px-2 py-0.5 text-slate-300 hover:text-white disabled:opacity-35"
                                                        >
                                                            &minus;
                                                        </button>
                                                        <span className="px-1.5 text-white font-bold">{quantity}</span>
                                                        <button
                                                            type="button"
                                                            aria-label={`Increase quantity for ${prod.name}`}
                                                            disabled={quantity >= avail}
                                                            onClick={() => updateRescuedQuantity(prod.id, quantity + 1, avail)}
                                                            className="px-2 py-0.5 text-slate-300 hover:text-white disabled:opacity-35"
                                                        >
                                                            +
                                                        </button>
                                                    </div>
                                                )}
                                                <button
                                                    type="button"
                                                    aria-label={`Remove ${prod.name}`}
                                                    onClick={() => removeRescuedItem(prod.id)}
                                                    className="p-1 rounded-lg bg-white/5 hover:bg-red-500/20 border border-white/10 text-slate-400 hover:text-red-300 transition-colors"
                                                >
                                                    <Trash2 className="size-3.5" />
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {inStockRescued.length > 0 && (
                            <>
                                <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-slate-950 border border-white/10">
                                    <button
                                        type="button"
                                        onClick={() => setFulfillment('pickup')}
                                        className={`py-2.5 px-3 rounded-xl text-[11px] font-header font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all ${
                                            fulfillment === 'pickup'
                                                ? 'bg-emerald-500 text-slate-950 shadow-[0_0_15px_rgba(16,185,129,0.3)]'
                                                : 'text-slate-400 hover:text-white'
                                        }`}
                                    >
                                        <Warehouse className="size-4 shrink-0" />
                                        <span>Free Pickup ($0)</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setFulfillment('delivery')}
                                        className={`py-2.5 px-3 rounded-xl text-[11px] font-header font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all ${
                                            fulfillment === 'delivery'
                                                ? 'bg-cyan-400 text-slate-950 shadow-[0_0_15px_rgba(34,211,238,0.3)]'
                                                : 'text-slate-400 hover:text-white'
                                        }`}
                                    >
                                        <Truck className="size-4 shrink-0" />
                                        <span>Oahu Delivery ($50)</span>
                                    </button>
                                </div>

                                {fulfillment === 'delivery' && (
                                    <div className="px-3 py-2 rounded-xl bg-cyan-500/10 border border-cyan-500/25 text-[11px] text-slate-200 leading-snug">
                                        <strong className="text-cyan-300">Oahu Delivery Zone Coverage:</strong> Covers 21 primary Oahu communities (Honolulu, Waipahu, Kapolei, Ewa Beach, Mililani, Pearl City, Aiea, Kailua, Kaneohe, Hawaii Kai, Kaimuki, Manoa, Kahala &amp; more). <strong className="text-amber-300">Excludes Waikiki, Kahaluu, North Shore/Waialua/Kahuku, Waianae Coast &amp; Waimanalo</strong> — choose Free Waipahu Pickup ($0) or $0 Install Estimate for those areas (Oahu only).
                                    </div>
                                )}

                                <div className="px-3.5 py-3 rounded-xl bg-black/35 border border-white/10 text-xs font-mono space-y-1.5">
                                    <div className="flex items-center justify-between text-slate-300">
                                        <span>Equipment Subtotal (USD)</span>
                                        <span>${rescueEquipSubtotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                    </div>
                                    <div className="flex items-center justify-between text-slate-300">
                                        <span>
                                            {fulfillment === 'delivery'
                                                ? 'Oahu Flat-Rate Residential Delivery'
                                                : 'Waipahu Pickup (94-150 Leoleo St. #203, Waipahu, HI 96797)'}
                                        </span>
                                        <span className={fulfillment === 'pickup' ? 'text-emerald-400 font-bold' : ''}>
                                            {fulfillment === 'delivery' ? '$50.00' : 'FREE ($0.00)'}
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between text-slate-400">
                                        <span>Hawaii State GET Tax (4.712%)</span>
                                        <span>${rescueTax.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                    </div>
                                    {fulfillment === 'delivery' && rescueTotalUnits >= 2 && (
                                        <div className="flex items-center justify-between text-cyan-300 text-[10px]">
                                            <span>Multi-Unit Delivery Savings</span>
                                            <span className="font-bold">1 Flat $50 Oahu Delivery Fee Covers All {rescueTotalUnits} Units</span>
                                        </div>
                                    )}
                                    {rescueRebateUnits > 0 && (
                                        <div className="flex items-center justify-between text-emerald-400 text-[10px]">
                                            <span>Hawaii Energy Mail-In Rebate PDF Included</span>
                                            <span className="font-bold">
                                                ${rescueRebateUnits * 45} Mail-In Rebate{rescueRebateUnits > 1 ? ` ($45 × ${rescueRebateUnits})` : ''}
                                            </span>
                                        </div>
                                    )}
                                    <div className="flex items-center justify-between pt-1.5 border-t border-white/10">
                                        <span className="text-white font-bold uppercase">Total Due at Checkout</span>
                                        <span className="text-lg font-header font-black text-white">
                                            ${rescueFinalTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD
                                        </span>
                                    </div>
                                    <div className="text-[10px] text-slate-400 pt-1 border-t border-white/5">
                                        Factory-Sealed Brand-New Unit &bull; 1-Yr LG / 2-Yr GE Manufacturer Warranty &bull; All Sales Final
                                    </div>
                                </div>

                                {rescueError && (
                                    <div role="alert" className="p-3 rounded-xl bg-red-500/15 border border-red-500/35 text-red-200 text-xs text-center">
                                        {rescueError}
                                    </div>
                                )}

                                <button
                                    type="button"
                                    disabled={rescueLoading}
                                    onClick={async () => {
                                        setRescueError('');
                                        setRescueLoading(true);
                                        try {
                                            if (inStockRescued.length === 1) {
                                                await startExpressPickupCheckout({
                                                    product: inStockRescued[0].product,
                                                    activePrice: inStockRescued[0].unitPrice,
                                                    quantity: inStockRescued[0].quantity,
                                                    fulfillmentMode: fulfillment,
                                                    cancelOrigin: '/checkout',
                                                    syncInventory,
                                                });
                                                window.setTimeout(() => setRescueLoading(false), 8000);
                                            } else {
                                                const { gaClientId, gaSessionId } = extractGa4SessionIdentifiers();
                                                const utmSource = safeStorage.getItem('utm_source', 'session') || safeStorage.getItem('utm_source', 'local');
                                                const utmMedium = safeStorage.getItem('utm_medium', 'session') || safeStorage.getItem('utm_medium', 'local');
                                                const utmCampaign = safeStorage.getItem('utm_campaign', 'session') || safeStorage.getItem('utm_campaign', 'local');
                                                const aiSource = getActiveAiSearchSource();
                                                const previousReservationId = readPendingReservationId();
                                                const ga4Items = inStockRescued.map((r, idx) =>
                                                    buildGa4EcommerceItem(r.product, r.quantity, idx, r.unitPrice)
                                                );
                                                trackEcommerceEvent('begin_checkout', {
                                                    currency: 'USD',
                                                    value: Number(rescueEquipSubtotal.toFixed(2)),
                                                    items: ga4Items,
                                                });
                                                const res = await fetch('/create-checkout-session', {
                                                    method: 'POST',
                                                    headers: { 'Content-Type': 'application/json' },
                                                    body: JSON.stringify({
                                                        items: inStockRescued.map((r) => ({
                                                            id: r.product.id,
                                                            name: r.product.name,
                                                            price: r.unitPrice,
                                                            quantity: r.quantity,
                                                        })),
                                                        fulfillmentMode: fulfillment,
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
                                                const data = await res.json().catch(() => null);
                                                if (res.status === 409 || data?.error === 'out_of_stock') {
                                                    const conflictMsg = formatOutOfStockConflict(
                                                        data?.results,
                                                        'INVENTORY ALERT: One of these units was just claimed. Live Waipahu stock has been refreshed.'
                                                    );
                                                    broadcastLiveInventoryRefresh();
                                                    fetchLiveCatalogProducts(true)
                                                        .then((fresh) => setLiveCatalog(fresh))
                                                        .catch(() => {});
                                                    syncInventory();
                                                    throw new Error(conflictMsg);
                                                }
                                                if (!res.ok || !data?.url) {
                                                    throw new Error(data?.error || 'Unable to start multi-item checkout. Call (808) 488-1111.');
                                                }
                                                try {
                                                    const shippingFee = fulfillment === 'delivery' ? 50 : 0;
                                                    const shippingTier =
                                                        fulfillment === 'delivery'
                                                            ? 'Oahu Flat-Rate $50 Delivery'
                                                            : 'Waipahu Free Warehouse Pickup';
                                                    trackEcommerceEvent('add_shipping_info', {
                                                        currency: 'USD',
                                                        value: Number(rescueEquipSubtotal.toFixed(2)),
                                                        shipping_tier: shippingTier,
                                                        items: ga4Items,
                                                    });
                                                    safeStorage.setItem(
                                                        'ahac_pending_order',
                                                        JSON.stringify({
                                                            items: ga4Items,
                                                            rescueItems: inStockRescued.map((r) => ({
                                                                id: Number(r.product.id),
                                                                quantity: r.quantity,
                                                            })),
                                                            purchasedIds: inStockRescued.map((r) => Number(r.product.id)),
                                                            expressSingleItem: false,
                                                            reservationId:
                                                                typeof data?.reservationId === 'string'
                                                                    ? data.reservationId
                                                                    : undefined,
                        abVariants: getActiveAbVariantsString(),
                                                            netSubtotal: Number(rescueEquipSubtotal.toFixed(2)),
                                                            totalAmount: Number(rescueFinalTotal.toFixed(2)),
                                                            shippingFee,
                                                            fulfillmentMode: fulfillment,
                                                            createdAt: Date.now(),
                                                        }),
                                                        'local'
                                                    );
                                                } catch {
                                                    // Non-blocking storage snapshot
                                                }
                                                await new Promise((resolve) => setTimeout(resolve, 90));
                                                window.setTimeout(() => setRescueLoading(false), 8000);
                                                window.location.href = data.url;
                                            }
                                        } catch (err: any) {
                                            setRescueError(err?.message || 'Unable to resume checkout. Please try again or call (808) 488-1111.');
                                            setRescueLoading(false);
                                        }
                                    }}
                                    className="w-full py-4 px-5 rounded-xl bg-gradient-to-r from-emerald-400 via-cyan-400 to-primary text-slate-950 font-header font-black uppercase tracking-wider text-xs sm:text-sm flex items-center justify-center gap-2 shadow-[0_0_28px_rgba(16,185,129,0.35)] disabled:opacity-60 transition-all"
                                >
                                    {rescueLoading ? (
                                        <>
                                            <Loader2 className="size-4 animate-spin" />
                                            <span>Opening Secure Stripe Checkout...</span>
                                        </>
                                    ) : (
                                        <>
                                            <Lock className="size-4 shrink-0" />
                                            <span>
                                                {isCanceledReturn ? 'Resume' : 'Continue to'} {fulfillment === 'delivery' ? 'Oahu Delivery' : 'Waipahu Pickup'} Checkout ($
                                                {rescueFinalTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })})
                                            </span>
                                        </>
                                    )}
                                </button>
                            </>
                        )}

                        {inStockRescued.length === 0 && oosReplacementProducts.length > 0 && (
                            <div className="space-y-2.5 p-3.5 rounded-2xl bg-emerald-950/35 border border-emerald-500/30 text-left">
                                <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-emerald-300">
                                    In-Stock Waipahu Alternatives Ready Today (1-Tap Express Checkout):
                                </div>
                                <div className="space-y-2">
                                    {oosReplacementProducts.map((altProd) => {
                                        const altPrice =
                                            isCampaignActive() && altProd.promo_price && altProd.promo_price > 0 && altProd.promo_price < altProd.price
                                                ? altProd.promo_price
                                                : altProd.price;
                                        const altAvail = resolveSellableStock(altProd);
                                        return (
                                            <div key={`oos-alt-${altProd.id}`} className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-black/40 border border-white/10">
                                                <div className="min-w-0">
                                                    <div className="text-xs font-header font-black text-white uppercase truncate">{altProd.name}</div>
                                                    <div className="text-[10px] font-mono text-emerald-300">
                                                        ${altPrice.toLocaleString()} &bull; {altAvail} In Stock Waipahu
                                                        {QUALIFYING_REBATE_IDS.has(altProd.id) ? ` • $${altPrice - 45} Net After $45 Rebate` : ''}
                                                    </div>
                                                </div>
                                                <button
                                                    type="button"
                                                    disabled={rescueLoading}
                                                    onClick={async () => {
                                                        setRescueError('');
                                                        setRescueLoading(true);
                                                        try {
                                                            await startExpressPickupCheckout({
                                                                product: altProd,
                                                                activePrice: altPrice,
                                                                quantity: 1,
                                                                fulfillmentMode: fulfillment,
                                                                cancelOrigin: '/checkout',
                                                                syncInventory,
                                                            });
                                                        } catch (err: any) {
                                                            setRescueError(err?.message || 'Unable to start Express Checkout. Call (808) 488-1111.');
                                                            setRescueLoading(false);
                                                        }
                                                    }}
                                                    className="px-3 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-header font-black text-[11px] uppercase tracking-wider shrink-0 transition-all"
                                                >
                                                    Buy (${altPrice})
                                                </button>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {inStockRescued.length === 0 && oosRescued.length > 0 && (
                            <PreorderPriorityCard
                                productId={oosRescued[0].product.id}
                                productName={oosRescued[0].product.name}
                                unitPrice={oosRescued[0].unitPrice}
                            />
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            {inStockRescued.length > 0 && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        inStockRescued.forEach((r) =>
                                            addToCart(r.product, { openDrawer: false, quantity: r.quantity, fulfillmentMode: fulfillment })
                                        );
                                        setDeepLinkCleared(true);
                                        syncDeepLinkUrlEntries([]);
                                    }}
                                    className="py-2.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 font-header font-bold uppercase text-[11px] tracking-wider flex items-center justify-center gap-1.5"
                                >
                                    <ShoppingCart className="size-3.5 text-cyan-400" />
                                    <span>Move to Cart</span>
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => setShowRescueCallbackForm((prev) => !prev)}
                                className="py-2.5 px-3 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-cyan-200 font-header font-bold uppercase text-[11px] tracking-wider flex items-center justify-center gap-1.5"
                            >
                                <Calendar className="size-3.5 text-cyan-400" />
                                <span>{showRescueCallbackForm ? 'Hide $0 Hold Form' : '$0 Hold / Fit Est.'}</span>
                            </button>
                            <a
                                href="tel:8084881111"
                                onClick={() => trackFunnelEvent('click_to_call', { category: 'Checkout Conversion', cta_location: 'checkout_deeplink_card', phone_number: '808-488-1111' })}
                                className="py-2.5 px-3 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 font-mono font-bold text-[11px] flex items-center justify-center gap-1.5"
                            >
                                <Phone className="size-3.5 text-emerald-400" />
                                <span>(808) 488-1111</span>
                            </a>
                        </div>

                        {showRescueCallbackForm && (
                            <div className="pt-1 text-left">
                                <QuickEstimateCapture
                                    compact
                                    submitLabel="Hold Unit at Waipahu / Call Me ($0 Upfront)"
                                    defaultService={
                                        rescuedProducts.some((r) => WALL_SLEEVE_SKU_IDS.has(r.product.id))
                                            ? '26" Thru-The-Wall AC Replacement'
                                            : 'Waipahu Warehouse Pickup Inquiry'
                                    }
                                    defaultNotes={`[Checkout Paused Rescue — Waipahu Pickup Hold] Units: ${rescueSummaryNames} — Requesting $0 Waipahu Pickup Hold / Window Fit Callback`}
                                    heading="Hold This Unit at Waipahu ($0 Upfront) or Check Window Fit"
                                    subheading="Waipahu Desk: Mon–Fri 8am–5pm HST (after 5pm or weekend? Leave your Name & Phone below to hold this unit for 8:00 AM callback—zero online payment required)."
                                    contextLabel="Checkout Paused Rescue Form"
                                />
                            </div>
                        )}

                        <div className="text-center pt-1">
                            <Link href="/shop" className="text-[11px] font-mono text-slate-400 hover:text-cyan-300 underline">
                                &larr; Browse All 16 Waipahu Window AC Models
                            </Link>
                        </div>
                    </div>
                </main>
            );
        }

        return (
            <main className="min-h-screen bg-[#0a0e14] pt-24 md:pt-28 pb-16 px-4 md:px-8 flex items-center justify-center">
                <CheckoutTopHeader />
                <div className="max-w-md w-full text-center space-y-6 p-8 border border-white/10 rounded-3xl bg-slate-900/60 backdrop-blur shadow-2xl">
                    <div className="size-20 rounded-full bg-slate-950 border border-white/10 flex items-center justify-center mx-auto text-cyan-400">
                        <ShoppingCart className="size-9 opacity-60" />
                    </div>
                    <div className="space-y-2">
                        <h1 className="text-2xl font-header font-black uppercase text-white tracking-tight">Your Cart Is Empty</h1>
                        <p className="text-xs text-slate-400 font-sans leading-relaxed">
                            Select an in-stock LG Dual Inverter or GE Built-In Window AC ($395–$1,200) from our Waipahu warehouse to begin checkout.
                        </p>
                    </div>
                    <div className="space-y-3">
                        <Link
                            href="/shop"
                            className="w-full py-3.5 px-6 bg-primary hover:bg-cyan-300 text-slate-950 font-header font-black uppercase tracking-wider text-xs rounded-xl transition-all flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(0,174,239,0.3)]"
                        >
                            <Warehouse className="size-4" />
                            <span>Shop In-Stock Window ACs</span>
                        </Link>
                        <Link
                            href="/sizing"
                            className="w-full py-3 px-6 bg-white/5 hover:bg-white/10 border border-white/10 text-white font-header font-bold uppercase tracking-wider text-xs rounded-xl transition-all flex items-center justify-center gap-2"
                        >
                            <Snowflake className="size-4 text-cyan-400" />
                            <span>Run Oahu BTU Sizing Calculator</span>
                        </Link>
                    </div>
                </div>
            </main>
        );
    }

    return (
        <main className="min-h-screen bg-[#0a0e14] pb-12 px-4 md:px-8 pt-24 md:pt-28">
            <CheckoutTopHeader />

            <div className="max-w-7xl mx-auto space-y-6 md:space-y-8">

                {/* Header */}
                <motion.div
                    initial={{ opacity: 0, y: -20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex flex-col md:flex-row items-center justify-between gap-6"
                >
                    <div className="space-y-2 text-center md:text-left">
                        <span className="text-red-500 font-header font-black uppercase tracking-[0.6em] text-[10px] block animate-pulse">
                            YES I&apos;M <span className="italic">HOT!</span>
                        </span>
                        <h1 className="text-4xl md:text-6xl font-header font-black text-white uppercase tracking-tighter drop-shadow-[0_0_30px_rgba(6,182,212,0.5)] leading-none">
                            Checkout
                        </h1>
                    </div>
                    <div className="flex items-center gap-2 text-emerald-400 bg-emerald-500/10 border border-emerald-500/25 px-3.5 py-1.5 rounded-full font-mono font-bold text-[10px] uppercase tracking-wider">
                        <Lock className="size-3.5 shrink-0" />
                        <span>1-Step Express Stripe Checkout • Apple Pay / Google Pay / US Card</span>
                    </div>
                </motion.div>

                {/* Express AI / Merchant Deep-Link Banner when persistent cart items also exist (never silently drop ?sku=!) */}
                {!isCanceledReturn && urlRequestedEntries.length > 0 && (() => {
                    const pendingDeepLinks = urlRequestedEntries
                        .filter((ue) => !items.some((ci) => ci.id === ue.id) && !addedDeepLinkIds.includes(ue.id))
                        .map((ue) => {
                            const prod =
                                liveCatalog.find((p) => p.id === ue.id) ||
                                INITIAL_CATALOG_PRODUCTS.find((p) => p.id === ue.id);
                            if (!prod) return null;
                            const avail = resolveSellableStock(prod);
                            const unitPrice =
                                isCampaignActive() && prod.promo_price && prod.promo_price > 0 && prod.promo_price < prod.price
                                    ? prod.promo_price
                                    : prod.price;
                            return { product: prod, avail, unitPrice, quantity: avail > 0 ? Math.min(ue.quantity, avail) : ue.quantity };
                        })
                        .filter(Boolean) as Array<{ product: Product; avail: number; unitPrice: number; quantity: number }>;
                    if (pendingDeepLinks.length === 0) return null;
                    const primaryDl = pendingDeepLinks[0];
                    const dlShip = fulfillment === 'delivery' ? 50 : 0;
                    const dlTotal = (primaryDl.unitPrice * primaryDl.quantity + dlShip) * 1.04712;
                    return (
                        <div className="p-4 rounded-2xl bg-emerald-950/70 border border-emerald-400/45 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs shadow-xl">
                            <div className="space-y-1">
                                <div className="text-[10px] font-mono uppercase tracking-wider text-emerald-300 font-bold">
                                    Selected Model Ready ({primaryDl.avail > 0 ? `${primaryDl.avail} In Stock Waipahu` : 'Temporarily Out of Stock'})
                                </div>
                                <div className="text-sm font-header font-black text-white uppercase">
                                    {primaryDl.quantity} &times; {primaryDl.product.name} (${primaryDl.unitPrice.toLocaleString()})
                                </div>
                                <div className="text-[11px] text-slate-300">
                                    You also have {items.length} saved item{items.length > 1 ? 's' : ''} in your cart below. Buy this selected unit directly or add it to your cart:
                                </div>
                            </div>
                            {primaryDl.avail > 0 && (
                                <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
                                    <button
                                        type="button"
                                        disabled={rescueLoading}
                                        onClick={async () => {
                                            setRescueError(null);
                                            setRescueLoading(true);
                                            try {
                                                await startExpressPickupCheckout({
                                                    product: primaryDl.product,
                                                    activePrice: primaryDl.unitPrice,
                                                    quantity: primaryDl.quantity,
                                                    fulfillmentMode: fulfillment,
                                                    cancelOrigin: '/checkout',
                                                    syncInventory,
                                                });
                                                window.setTimeout(() => setRescueLoading(false), 8000);
                                            } catch (err: any) {
                                                setRescueLoading(false);
                                                setRescueError(
                                                    err?.message || 'Unable to start checkout right now. Please call (808) 488-1111.'
                                                );
                                            }
                                        }}
                                        className="flex-1 sm:flex-initial px-4 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-header font-black text-[11px] uppercase tracking-wider transition-all"
                                    >
                                        Buy This Model Only (${dlTotal.toFixed(2)})
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            pendingDeepLinks.forEach((dl) => {
                                                if (dl.avail > 0) {
                                                    addToCart(dl.product, { openDrawer: false, quantity: dl.quantity, fulfillmentMode: fulfillment });
                                                }
                                            });
                                            setAddedDeepLinkIds((prev) => [...prev, ...pendingDeepLinks.map((d) => d.product.id)]);
                                        }}
                                        className="flex-1 sm:flex-initial px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-header font-bold text-[11px] uppercase tracking-wider transition-all"
                                    >
                                        + Add to Cart
                                    </button>
                                    {rescueError && (
                                        <p role="alert" className="w-full text-[11px] text-amber-200 font-semibold pt-1">
                                            {rescueError}
                                        </p>
                                    )}
                                </div>
                            )}
                        </div>
                    );
                })()}

                {/* Paused Checkout Reassurance Banner (when persistent cart items exist, including Express single-SKU rescue) */}
                {isCanceledReturn && (() => {
                    const missingExpressRescue = effectiveRescuedEntries
                        .filter((re) => !items.some((ci) => ci.id === re.id))
                        .map((re) => {
                            const prod =
                                liveCatalog.find((p) => p.id === re.id) ||
                                INITIAL_CATALOG_PRODUCTS.find((p) => p.id === re.id);
                            return prod && resolveSellableStock(prod) > 0
                                ? { product: prod, quantity: Math.min(re.quantity, resolveSellableStock(prod)) }
                                : null;
                        })
                        .filter(Boolean) as Array<{ product: Product; quantity: number }>;
                    const activeSummaryNames = [
                        ...items.map((ci) => `${ci.quantity}x ${ci.name}`),
                        ...missingExpressRescue.map((mr) => `${mr.quantity}x ${mr.product.name}`),
                    ].join(', ');
                    return (
                        <div className="space-y-3">
                            <div className="p-4 rounded-2xl bg-amber-950/60 border border-amber-500/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
                                <div className="flex items-start gap-2.5 text-amber-100">
                                    <AlertTriangle className="size-4 text-amber-400 shrink-0 mt-0.5" />
                                    <span>
                                        <strong className="text-white uppercase font-header tracking-wide">Checkout Paused — Zero Charge Made:</strong>{' '}
                                        Your cart items remain saved below. Switch between Free Waipahu Pickup ($0) and Oahu Delivery ($50), tap Pay Now when ready, request a $0 Waipahu Pickup Hold below, or call <a href="tel:8084881111" className="text-cyan-300 font-bold underline">(808) 488-1111</a>.
                                    </span>
                                </div>
                                {missingExpressRescue.length > 0 && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            missingExpressRescue.forEach((mr) =>
                                                addToCart(mr.product, { openDrawer: false, quantity: mr.quantity, fulfillmentMode: fulfillment })
                                            );
                                        }}
                                        className="px-3.5 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-header font-black text-[11px] uppercase tracking-wider shrink-0 transition-all"
                                    >
                                        + Add Paused {missingExpressRescue[0].product.name.split('(')[0].trim()} to Cart
                                    </button>
                                )}
                            </div>
                            <QuickEstimateCapture
                                id="paused-cart-hold-capture"
                                compact
                                submitLabel="Hold My Order / Call Me ($0 Upfront)"
                                defaultService="Waipahu Warehouse Pickup Inquiry"
                                defaultNotes={`[Checkout Paused Rescue — Waipahu Pickup Hold] Units: ${activeSummaryNames || 'Window AC'} — Requesting $0 Waipahu Pickup Hold / Fit Callback`}
                                heading="Prefer a $0 Upfront Waipahu Pickup Hold or Window Fit Callback?"
                                subheading="Enter only your name & phone—our Waipahu desk will call to confirm Door #203 pickup hours, vehicle box fit, or jalousie/wall-sleeve installation."
                                contextLabel="Checkout Paused Rescue Form"
                            />
                        </div>
                    );
                })()}

                {/* Mobile Above-Fold Visible Itemized Cart & Direct 1-Tap Pay Now Bar */}
                <div className="lg:hidden space-y-2.5 p-3.5 rounded-2xl bg-slate-900/95 border border-emerald-500/30 shadow-lg">
                    <div className="space-y-2">
                        {items.map((item) => {
                            const thumb = item.image_url || getProductImages(item.id)?.[0];
                            const unitPrice =
                                isCampaignActive() && item.promo_price && item.promo_price > 0 && item.promo_price < item.price
                                    ? item.promo_price
                                    : item.price;
                            return (
                                <div
                                    key={`mob-top-${item.id}`}
                                    className="flex items-center justify-between gap-2.5 p-2 rounded-xl bg-black/30 border border-white/10"
                                >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        {thumb && (
                                            <div className="size-10 rounded-lg bg-[#05070a] border border-white/10 relative overflow-hidden shrink-0">
                                                <Image
                                                    src={thumb}
                                                    alt={item.name}
                                                    fill
                                                    sizes="(max-width: 640px) 12vw, 40px"
                                                    className="object-contain p-1"
                                                />
                                            </div>
                                        )}
                                        <div className="min-w-0">
                                            <div className="text-[11px] font-header font-bold text-white truncate">
                                                {item.name}
                                            </div>
                                            <div className="text-[10px] font-mono text-cyan-300">
                                                ${(unitPrice * item.quantity).toLocaleString()} {item.quantity > 1 ? `(${item.quantity} × $${unitPrice.toLocaleString()})` : ''}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-1.5 shrink-0">
                                        <div className="flex items-center gap-0.5 rounded-lg bg-slate-900 border border-white/10 px-1 py-0.5">
                                            <button
                                                type="button"
                                                onClick={() => updateQuantity(item.id, item.quantity - 1)}
                                                className="size-8 sm:size-6 flex items-center justify-center rounded text-slate-300 hover:text-white font-mono font-bold text-xs"
                                                aria-label={`Decrease ${item.name} quantity`}
                                            >
                                                -
                                            </button>
                                            <span className="font-mono text-[11px] font-bold text-white min-w-[1.25rem] text-center">
                                                {item.quantity}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => updateQuantity(item.id, item.quantity + 1)}
                                                disabled={item.quantity >= resolveSellableStock(item, 1)}
                                                className="size-8 sm:size-6 flex items-center justify-center rounded text-slate-300 hover:text-white disabled:opacity-30 font-mono font-bold text-xs"
                                                aria-label={`Increase ${item.name} quantity`}
                                            >
                                                +
                                            </button>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => removeFromCart(item.id)}
                                            className="p-1.5 text-slate-400 hover:text-red-400 rounded-lg transition-colors"
                                            aria-label={`Remove ${item.name}`}
                                        >
                                            <Trash2 className="size-3.5" />
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-950 border border-white/10 text-[10px] font-mono">
                        <button
                            type="button"
                            onClick={() => setFulfillment('pickup')}
                            className={`py-1.5 px-2 rounded-lg font-bold uppercase transition-colors ${
                                fulfillment === 'pickup' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
                            }`}
                        >
                            Free Pickup ($0)
                        </button>
                        <button
                            type="button"
                            onClick={() => setFulfillment('delivery')}
                            className={`py-1.5 px-2 rounded-lg font-bold uppercase transition-colors ${
                                fulfillment === 'delivery' ? 'bg-cyan-400 text-slate-950' : 'text-slate-400 hover:text-white'
                            }`}
                        >
                            +$50 Oahu Delivery
                        </button>
                    </div>
                    <div className="flex items-center justify-between gap-3 pt-1 border-t border-white/10">
                        <div>
                            <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-wider text-emerald-300 font-bold">
                                <span>{fulfillment === 'delivery' ? '$50 Oahu Delivery' : 'Free Waipahu Pickup'}</span>
                                <a href="#checkout-payment-card" className="underline text-cyan-300 hover:text-white">
                                    Summary &darr;
                                </a>
                            </div>
                            <div className="text-xl font-header font-black text-white">
                                ${finalTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}{' '}
                                <span className="text-[10px] font-mono text-slate-400 font-normal">incl. tax</span>
                            </div>
                            {(payableRebateUnits > 0 || (fulfillment === 'delivery' && totalPayableUnits >= 2)) && (
                                <div className="text-[10px] font-mono text-emerald-400 font-bold leading-tight mt-0.5">
                                    {payableRebateUnits > 0 && (
                                        <span>
                                            ${payableRebateUnits * 45} Mail-In Rebate{payableRebateUnits > 1 ? ` ($45 × ${payableRebateUnits})` : ''}
                                        </span>
                                    )}
                                    {payableRebateUnits > 0 && fulfillment === 'delivery' && totalPayableUnits >= 2 && ' • '}
                                    {fulfillment === 'delivery' && totalPayableUnits >= 2 && (
                                        <span className="text-cyan-300">1 Flat $50 Fee ({totalPayableUnits} Units)</span>
                                    )}
                                </div>
                            )}
                        </div>
                        <button
                            type="button"
                            onClick={() => {
                                const submitBtn = document.getElementById('checkout-pay-submit-btn') as HTMLButtonElement | null;
                                if (submitBtn && !submitBtn.disabled) {
                                    submitBtn.click();
                                } else {
                                    document.getElementById('checkout-payment-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                }
                            }}
                            className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 font-header font-black text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-[0_0_20px_rgba(16,185,129,0.3)] shrink-0 transition-all"
                        >
                            <Lock className="size-3.5" />
                            <span>Pay Now</span>
                        </button>
                    </div>
                </div>

                <div className="flex flex-col lg:grid lg:grid-cols-12 gap-8">

                    {/* LEFT COLUMN - FORMS (Bento Grid) */}
                    <div className="contents lg:block lg:col-span-8 lg:space-y-6">



                        {/* 2. Fulfillment Selector Card */}
                        <motion.div
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: 0.2 }}
                            className="bg-[#0f131a] border border-cyan-500/20 bg-cyan-900/5 p-4 md:p-8 rounded-2xl shadow-xl relative overflow-hidden group ring-1 ring-white/5 order-1 lg:order-none"
                        >
                            <div className="absolute top-0 right-0 p-4 opacity-[0.03] group-hover:opacity-10 transition-all duration-700 group-hover:scale-110">
                                <Truck className="size-32 text-cyan-400" />
                            </div>

                            <h2 className="text-lg md:text-xl font-header font-black text-white uppercase tracking-widest mb-6 md:mb-8 flex items-center gap-3 md:gap-4">
                                <span className="flex items-center justify-center size-8 md:size-10 rounded-xl bg-cyan-400/10 text-cyan-400 text-xs md:text-sm font-black border border-cyan-400/20 shadow-[0_0_15px_rgba(6,182,212,0.1)]">01</span>
                                Fulfillment Selection
                            </h2>

                            <div className="relative z-10 grid grid-cols-2 gap-2.5 md:gap-4">
                                <button
                                    type="button"
                                    onClick={() => setFulfillment('pickup')}
                                    className={`p-3.5 md:p-8 rounded-2xl md:rounded-3xl border transition-all duration-500 text-center flex flex-col items-center justify-center space-y-2.5 md:space-y-6 group/btn relative overflow-hidden ${fulfillment === 'pickup' ? 'bg-emerald-500/10 border-emerald-500 shadow-[0_0_40px_rgba(16,185,129,0.2)] ring-1 ring-emerald-500/30' : 'bg-[#05070a] border-white/5 hover:border-emerald-500/30'}`}
                                >
                                    <div className={`p-2.5 md:p-4 rounded-xl md:rounded-2xl transition-colors ${fulfillment === 'pickup' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-white/5 text-slate-500 group-hover/btn:text-emerald-400 group-hover/btn:bg-emerald-500/10'}`}>
                                        <Warehouse className="size-6 md:size-9 group-hover/btn:scale-110 transition-transform" />
                                    </div>
                                    <div className="space-y-1 md:space-y-2 relative z-10 w-full">
                                        <div className="flex justify-center">
                                            <span className={`text-[9px] md:text-[10px] font-black uppercase tracking-[0.15em] md:tracking-[0.2em] px-2.5 md:px-3 py-1 md:py-1.5 rounded-full ${fulfillment === 'pickup' ? 'bg-emerald-500 text-[#05070a]' : 'bg-white/5 text-slate-400'}`}>FREE PICKUP</span>
                                        </div>
                                        <h3 className={`text-sm md:text-lg font-header font-black uppercase tracking-wider transition-colors mt-1 ${fulfillment === 'pickup' ? 'text-white' : 'text-slate-400'}`}>Waipahu Center</h3>
                                        <p className="hidden md:block text-[10px] text-slate-500 leading-relaxed uppercase tracking-widest font-bold group-hover/btn:text-slate-400 transition-colors">
                                            <EditableText contentKey="logistics.pickup.pricing_notice" />
                                        </p>
                                    </div>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setFulfillment('delivery')}
                                    className={`p-3.5 md:p-8 rounded-2xl md:rounded-3xl border transition-all duration-500 text-center flex flex-col items-center justify-center space-y-2.5 md:space-y-6 group/btn relative overflow-hidden ${fulfillment === 'delivery' ? 'bg-emerald-500/10 border-emerald-500 shadow-[0_0_40px_rgba(16,185,129,0.2)] ring-1 ring-emerald-500/30' : 'bg-[#05070a] border-white/5 hover:border-emerald-500/30'}`}
                                >
                                    <div className={`p-2.5 md:p-4 rounded-xl md:rounded-2xl transition-colors ${fulfillment === 'delivery' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-white/5 text-slate-500 group-hover/btn:text-emerald-400 group-hover/btn:bg-emerald-500/10'}`}>
                                        <Truck className="size-6 md:size-9 group-hover/btn:scale-110 transition-transform" />
                                    </div>
                                    <div className="space-y-1 md:space-y-2 relative z-10 w-full">
                                        <div className="flex justify-center">
                                            <span className={`text-[9px] md:text-[10px] font-black uppercase tracking-[0.15em] md:tracking-[0.2em] px-2.5 md:px-3 py-1 md:py-1.5 rounded-full ${fulfillment === 'delivery' ? 'bg-emerald-500 text-[#05070a]' : 'bg-white/5 text-slate-400'}`}>$50 FLAT RATE</span>
                                        </div>
                                        <h3 className={`text-sm md:text-lg font-header font-black uppercase tracking-wider transition-colors mt-1 ${fulfillment === 'delivery' ? 'text-white' : 'text-slate-400'}`}>Oahu Delivery</h3>
                                        <p className="hidden md:block text-[10px] text-slate-500 leading-relaxed uppercase tracking-widest font-bold group-hover/btn:text-slate-400 transition-colors">
                                            <EditableText contentKey="logistics.delivery.coverage" />
                                        </p>
                                    </div>
                                </button>
                            </div>

                            {fulfillment === 'pickup' && (
                                <motion.div
                                    initial={{ opacity: 0, height: 0 }}
                                    animate={{ opacity: 1, height: 'auto' }}
                                    className="mt-4 md:mt-6 p-3.5 md:p-4 rounded-xl border border-emerald-500/25 bg-emerald-500/5 text-slate-200"
                                >
                                    <div className="flex gap-3 items-start">
                                        <CheckCircle className="text-emerald-400 size-4 shrink-0 mt-0.5" />
                                        <p className="text-[11px] leading-relaxed">
                                            <strong className="text-white">Staged Waipahu Pickup (94-150 Leoleo St. #203):</strong> Same-day Mon–Fri pickup available by appointment — after payment, our Waipahu coordinator calls during office hours (8:00 AM HST next business morning for evening/weekend orders) so your factory-sealed unit is staged for 5-min loading at Door #203.
                                        </p>
                                    </div>
                                </motion.div>
                            )}

                            {fulfillment === 'delivery' && (
                                <div className="mt-6 md:mt-8 space-y-4 relative z-10 p-4 md:p-6 border border-white/5 bg-black/20 rounded-2xl ring-1 ring-white/5">
                                    <div className="flex items-start gap-3 p-3.5 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-left">
                                        <MapPin className="size-4 text-cyan-400 shrink-0 mt-0.5" />
                                        <div className="space-y-1">
                                            <p className="text-xs font-bold text-white uppercase tracking-wider">
                                                Oahu Delivery Address Collected on Next Screen
                                            </p>
                                            <p className="text-[11px] text-slate-300 leading-relaxed">
                                                Your Oahu street address and phone number are securely collected once inside Stripe Checkout (or 1-tap via Apple Pay / Google Pay).
                                            </p>
                                        </div>
                                    </div>

                                    <OahuZipCheck onSwitchToPickup={() => setFulfillment('pickup')} />

                                    <div className="p-4 md:p-5 bg-amber-500/5 border border-amber-500/20 rounded-xl">
                                        <h4 className="text-amber-300 font-black uppercase text-[10px] tracking-[0.16em] mb-2 flex items-center gap-2.5">
                                            <MapPin className="size-4 text-amber-400 shrink-0" />
                                            <span className="truncate"><EditableText contentKey="logistics.delivery.exclusions_label" /></span>
                                        </h4>
                                        <p className="text-[10px] text-slate-300 font-semibold leading-relaxed ml-1">
                                            <EditableText contentKey="logistics.delivery.exclusions" />
                                        </p>
                                    </div>
                                </div>
                            )}
                        </motion.div>

                        {/* 3. Payment Card (Elevated to order-2 on mobile so Pay Now CTA is immediately reachable) */}
                        <motion.div
                            id="checkout-payment-card"
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: 0.3 }}
                            className="scroll-mt-24 bg-[#0f131a] border border-emerald-500/30 bg-emerald-900/5 p-4 md:p-8 rounded-2xl shadow-xl relative overflow-hidden transition-all duration-700 ring-1 ring-emerald-500/30 order-2 lg:order-none"
                        >
                            <div className="absolute top-0 right-0 p-4 opacity-[0.03] group-hover:opacity-10 transition-all duration-700 group-hover:scale-110">
                                <CreditCard className="size-32 text-emerald-500" />
                            </div>

                            <h2 className="text-lg md:text-xl font-header font-black text-white uppercase tracking-widest mb-6 md:mb-8 flex items-center gap-3 md:gap-4">
                                <span className="flex items-center justify-center size-8 md:size-10 rounded-xl bg-emerald-500/10 text-emerald-400 text-xs md:text-sm font-black border border-emerald-500/20 shadow-[0_0_15px_rgba(16,185,129,0.1)]">02</span>
                                Secure Payment — US-Issued Cards Only (50 US States)
                            </h2>

                            <div className="relative z-10">
                                <CheckoutWrapper
                                    totalAmount={finalTotal}
                                    items={items}
                                    customerEmail={email}
                                    fulfillmentMode={fulfillment}
                                    onSuccess={handleSuccess}
                                />
                            </div>
                        </motion.div>

                    </div>

                    {/* RIGHT COLUMN - SUMMARY (Sticky) */}
                    <div className="lg:col-span-4 order-3 lg:order-none">
                        <div className="sticky top-24 md:top-28 space-y-4 md:space-y-6">
                            <motion.div
                                initial={{ opacity: 0, x: 20 }}
                                animate={{ opacity: 1, x: 0 }}
                                className="bg-[#0f131a] border border-white/5 p-4 md:p-8 rounded-2xl shadow-2xl relative overflow-hidden"
                            >
                                <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-transparent opacity-50"></div>
                                <h3 className="text-base md:text-lg font-header font-black text-white uppercase tracking-widest mb-4 md:mb-6 border-b border-white/5 pb-3 md:pb-4 relative z-10">
                                    Order Summary
                                </h3>

                                <div className="space-y-4 md:space-y-5 mb-6 md:mb-8 max-h-[340px] overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-white/10 relative z-10">
                                    {items.map(item => (
                                        <div key={item.id} className="flex gap-3 md:gap-4 group/item bg-black/25 border border-white/5 rounded-xl p-2.5">
                                            <div className="size-12 md:size-14 bg-[#05070a] rounded-xl flex items-center justify-center border border-white/5 group-hover/item:border-primary/30 transition-colors relative overflow-hidden shrink-0">
                                                {item.image_url || getProductImages(item.id)?.[0] ? (
                                                    <Image
                                                        src={getProductImages(item.id)?.[0] || item.image_url}
                                                        alt={item.name}
                                                        fill
                                                        sizes="(max-width: 640px) 15vw, 56px"
                                                        className="object-contain p-1"
                                                    />
                                                ) : (
                                                    <Snowflake className="text-slate-700 group-hover/item:text-primary transition-colors size-6" />
                                                )}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-start justify-between gap-2">
                                                    <h4 className="text-[10px] md:text-xs font-black text-white/90 line-clamp-1 uppercase tracking-tighter group-hover/item:text-white transition-colors">{item.name}</h4>
                                                    <button
                                                        type="button"
                                                        onClick={() => removeFromCart(item.id)}
                                                        className="text-slate-500 hover:text-red-400 p-0.5 rounded transition-colors shrink-0"
                                                        aria-label={`Remove ${item.name}`}
                                                        title="Remove item"
                                                    >
                                                        <Trash2 className="size-3.5" />
                                                    </button>
                                                </div>
                                                <div className="flex items-center justify-between mt-1.5 gap-2">
                                                    <div className="flex items-center gap-1 rounded-lg bg-slate-900 border border-white/10 px-1 py-0.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => updateQuantity(item.id, item.quantity - 1)}
                                                            className="size-8 sm:size-6 flex items-center justify-center rounded text-slate-300 hover:text-white hover:bg-white/10 font-mono font-bold text-xs transition-colors"
                                                            aria-label="Decrease quantity"
                                                        >
                                                            -
                                                        </button>
                                                        <span className="font-mono text-[11px] font-bold text-white min-w-[1.25rem] text-center">
                                                            {item.quantity}
                                                        </span>
                                                        <button
                                                            type="button"
                                                            onClick={() => updateQuantity(item.id, item.quantity + 1)}
                                                            disabled={item.quantity >= resolveSellableStock(item, 1)}
                                                            className="size-8 sm:size-6 flex items-center justify-center rounded text-slate-300 hover:text-white hover:bg-white/10 disabled:opacity-30 font-mono font-bold text-xs transition-colors"
                                                            aria-label="Increase quantity"
                                                        >
                                                            +
                                                        </button>
                                                    </div>
                                                    {(isCampaignActive() && item.promo_price && item.promo_price > 0 && item.promo_price < item.price) ? (
                                                        <div className="flex items-center gap-1.5">
                                                            <span className="text-[10px] text-red-500 line-through font-bold opacity-60">
                                                                ${(item.price * item.quantity).toLocaleString()}
                                                            </span>
                                                            <span className="text-primary font-header font-black text-xs">
                                                                ${(item.promo_price * item.quantity).toLocaleString()}
                                                            </span>
                                                        </div>
                                                    ) : (
                                                        <span className="text-primary font-header font-black text-xs">${(item.price * item.quantity).toLocaleString()}</span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                <div className="space-y-2 md:space-y-3 pt-4 md:pt-6 border-t border-white/10 relative z-10">
                                    <div className="flex justify-between text-[10px] md:text-[11px] text-slate-500 uppercase font-black tracking-widest">
                                        <span>Subtotal</span>
                                        <span className="text-white/80">${payableSubtotal.toLocaleString()}</span>
                                    </div>
                                    <div className="flex justify-between text-[10px] md:text-[11px] text-slate-500 uppercase font-black tracking-widest">
                                        <span>Fulfillment</span>
                                        <span className={fulfillment === 'delivery' ? 'text-cyan-400' : 'text-emerald-400'}>
                                            {fulfillment === 'delivery' ? `$${deliveryFee.toFixed(2)}` : 'FREE PICKUP'}
                                        </span>
                                    </div>
                                    <div className="flex justify-between text-[10px] md:text-[11px] text-slate-500 uppercase font-black tracking-widest">
                                        <span>HI State Tax (4.712%)</span>
                                        <span className="text-white/80">${taxAmount.toFixed(2)}</span>
                                    </div>
                                    {fulfillment === 'delivery' && totalPayableUnits >= 2 && (
                                        <div className="flex justify-between items-center gap-2 text-[10px] font-mono text-cyan-300">
                                            <span>Multi-Unit Delivery</span>
                                            <span className="font-bold text-right">1 Flat $50 Oahu Delivery Fee Covers All {totalPayableUnits} Units</span>
                                        </div>
                                    )}
                                    {payableRebateUnits > 0 && (
                                        <div className="flex justify-between items-center gap-2 text-[10px] font-mono text-emerald-400">
                                            <span>Hawaii Energy Mail-In Rebate PDF Included</span>
                                            <span className="font-bold text-right">
                                                ${payableRebateUnits * 45} Mail-In Rebate{payableRebateUnits > 1 ? ` ($45 × ${payableRebateUnits})` : ''}
                                            </span>
                                        </div>
                                    )}
                                </div>

                                <div className="mt-6 md:mt-8 pt-6 md:pt-8 border-t border-white/10 flex justify-between items-end relative z-10">
                                    <span className="text-[10px] md:text-xs font-black text-slate-400 uppercase tracking-[0.3em]">Total</span>
                                    <span className="text-3xl md:text-4xl font-header font-black text-white tracking-tighter drop-shadow-[0_0_20px_rgba(0,174,239,0.3)]">
                                        ${finalTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </span>
                                </div>
                            </motion.div>

                            <div className="p-4 md:p-6 rounded-3xl border border-cyan-500/30 bg-gradient-to-b from-slate-900/90 to-slate-950/90 flex flex-col items-center text-center space-y-3 shadow-xl relative overflow-hidden">
                                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-cyan-500/10 via-transparent to-transparent opacity-60"></div>
                                <div className="p-2.5 rounded-xl bg-cyan-950/60 text-cyan-400 border border-cyan-500/40 shadow-inner relative z-10">
                                    <ShieldCheck className="size-6" />
                                </div>
                                <div className="relative z-10 space-y-1.5">
                                    <h4 className="text-white font-header font-black uppercase text-[11px] md:text-xs tracking-[0.25em]">Waipahu Warehouse Verified</h4>
                                    <p className="text-cyan-400 font-bold uppercase text-[9px] md:text-[10px] tracking-wider flex items-center justify-center gap-1.5">
                                        <span>1-Yr LG / 2-Yr GE Warranty</span>
                                        <span className="text-slate-600">•</span>
                                        <span>Factory Sealed</span>
                                        <span className="text-slate-600">•</span>
                                        <span>Free In-Store Pickup</span>
                                    </p>
                                    <p className="text-slate-400 text-[10px] leading-relaxed max-w-[260px] mx-auto pt-2 border-t border-white/10 mt-2">
                                        All AC units are brand-new, factory-sealed, and backed by a 1-year LG or 2-year GE manufacturer warranty. Questions? Call Waipahu Dispatch: <a href="tel:8084881111" className="text-cyan-300 font-bold hover:underline">(808) 488-1111</a>
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>

                </div>
            </div>
        </main>
    );
}

export default function CheckoutPage({
    searchParams: serverSearchParams,
}: {
    searchParams?: Record<string, string | string[] | undefined>;
}) {
    return (
        <Suspense fallback={
            <div className="min-h-screen bg-[#0a0e14] pt-24 pb-12 px-4 md:px-8 flex items-center justify-center">
                <div className="text-primary font-header font-black uppercase tracking-[0.3em] animate-pulse">Initializing Secure Tunnel...</div>
            </div>
        }>
            <CheckoutContent serverSearchParams={serverSearchParams} />
        </Suspense>
    );
}
