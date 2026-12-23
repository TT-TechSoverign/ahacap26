'use client';

import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useCart } from '../context/CartContext';
import { focusTopmostLeadCaptureForm } from '../lib/lead-scroll';
import { isCampaignActive } from '../lib/utils';
import { getProductImages } from '../lib/product-images';
import { INITIAL_CATALOG_PRODUCTS } from '../lib/catalog-seed';
import { broadcastLiveInventoryRefresh, fetchLiveCatalogProducts, formatOutOfStockConflict } from '../lib/use-live-inventory';
import { safeStorage } from '../lib/safe-storage';
import { readPendingReservationId, resolveSellableStock } from '../lib/express-pickup';
import { getActiveAbVariantsString, trackAbCtaClick, useAbVariant } from '../lib/ab-testing';
import { expandBareOahuZipToTown } from '../lib/oahu-zip-coverage';
import { OahuZipCheck } from './OahuZipCheck';
import { appendLeadAttribution, buildGa4EcommerceItem, extractGa4SessionIdentifiers, getActiveAiSearchSource, trackEcommerceEvent, trackFunnelEvent } from '../lib/tracking';
import { ShoppingCart, X, Snowflake, AlertCircle, Warehouse, Truck, Trash2, AlertTriangle, Loader2, Lock, Phone, Calendar, ArrowRight, CheckCircle2 } from 'lucide-react';

const QUALIFYING_REBATE_CART_IDS = new Set<number>([1, 2, 3, 4, 5, 6, 7, 15]);

function cn(...inputs: (string | undefined)[]) {
    return twMerge(clsx(inputs));
}

export default function CartDrawer() {
    const { items, isOpen, fulfillmentMode, setFulfillmentMode, closeCart, addToCart, removeFromCart, updateQuantity, cartTotal, syncInventory } = useCart();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [liveCatalog, setLiveCatalog] = useState(INITIAL_CATALOG_PRODUCTS);
    const [showHoldForm, setShowHoldForm] = useState(false);
    const [holdMode, setHoldMode] = useState<'pickup' | 'install'>('pickup');
    const [holdName, setHoldName] = useState('');
    const [holdPhone, setHoldPhone] = useState('');
    const [holdCity, setHoldCity] = useState('');
    const [holdFaxTrap, setHoldFaxTrap] = useState('');
    const [holdSubmitting, setHoldSubmitting] = useState(false);
    const [holdSuccess, setHoldSuccess] = useState(false);
    const [holdError, setHoldError] = useState<string | null>(null);
    const leadAbVariant = useAbVariant('exp_lead_cta_copy');

    useEffect(() => {
        if (typeof window === 'undefined') return;
        const onPageShow = () => setLoading(false);
        window.addEventListener('pageshow', onPageShow);
        const onPrefill = (ev: Event) => {
            const detail = (ev as CustomEvent)?.detail;
            if (detail?.city && typeof detail.city === 'string') {
                setHoldCity(detail.city);
            }
        };
        const onInventoryRefresh = () => {
            fetchLiveCatalogProducts(true)
                .then((live) => setLiveCatalog(live))
                .catch(() => {});
        };
        window.addEventListener('ahac:prefill-estimate', onPrefill);
        window.addEventListener('ahac:inventory-refresh', onInventoryRefresh);
        return () => {
            window.removeEventListener('pageshow', onPageShow);
            window.removeEventListener('ahac:prefill-estimate', onPrefill);
            window.removeEventListener('ahac:inventory-refresh', onInventoryRefresh);
        };
    }, []);

    // Sync Inventory / Reset state & Body Scroll Lock
    useEffect(() => {
        if (isOpen) {
            syncInventory();
            fetchLiveCatalogProducts(true)
                .then((live) => setLiveCatalog(live))
                .catch(() => {});
            document.body.style.overflow = 'hidden';

            // GA4 + GTM E-Commerce view_cart dispatch
            if (items.length > 0) {
                const activeFlag = isCampaignActive();
                const viewItems = items.map((item, index) => {
                    const activeUnitPrice =
                        activeFlag && item.promo_price && item.promo_price > 0 && item.promo_price < item.price
                            ? item.promo_price
                            : item.price;
                    return buildGa4EcommerceItem(item, item.quantity, index, activeUnitPrice);
                });
                const viewTotal = viewItems.reduce((sum, gi) => sum + gi.price * gi.quantity, 0);
                trackEcommerceEvent('view_cart', {
                    currency: 'USD',
                    value: Number(viewTotal.toFixed(2)),
                    items: viewItems,
                });
            }

            const handleKeyDown = (e: KeyboardEvent) => {
                if (e.key === 'Escape') closeCart();
            };
            window.addEventListener('keydown', handleKeyDown);
            return () => {
                window.removeEventListener('keydown', handleKeyDown);
                document.body.style.overflow = '';
            };
        } else {
            // Slight delay to allow animation to finish before resetting state logic
            const tm = setTimeout(() => {
                setError('');
                setShowHoldForm(false);
                setHoldError(null);
            }, 300);
            return () => clearTimeout(tm);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isOpen]);

    const campaignActive = isCampaignActive();
    const liveCatalogById = new Map(liveCatalog.map((p) => [p.id, p]));
    const getCartItemSellable = (item: any) => {
        const catalogEntry = liveCatalogById.get(item.id);
        const catalogSellable = catalogEntry
            ? resolveSellableStock(catalogEntry, catalogEntry.stock || 0)
            : resolveSellableStock(item, item.stock || 0);
        if (typeof item?.sellable_stock === 'number' && !Number.isNaN(item.sellable_stock)) {
            return Math.max(0, Math.min(catalogSellable, Number(item.sellable_stock)));
        }
        return catalogSellable;
    };
    const payableItems = items
        .filter((item) => getCartItemSellable(item) > 0)
        .map((item) => {
            const avail = getCartItemSellable(item);
            const clampedQty = Math.min(item.quantity || 1, Math.max(1, avail));
            const activePrice =
                campaignActive && item.promo_price && item.promo_price > 0 && item.promo_price < item.price
                    ? item.promo_price
                    : item.price;
            return { ...item, stock: avail, price: activePrice, quantity: clampedQty };
        });
    const hasPayableItems = payableItems.length > 0;
    const hasIssue = items.some((item) => getCartItemSellable(item) < item.quantity || getCartItemSellable(item) <= 0);
    const hasOos8kBedroom = items.some((item) => item.id === 2 && getCartItemSellable(item) <= 0);
    const hasOos23kLarge = items.some((item) => item.id === 10 && getCartItemSellable(item) <= 0);
    const oosWallSleeveItem = items.find(
        (item) => (item.id === 13 || item.id === 14 || item.id === 15) && getCartItemSellable(item) <= 0
    );

    const pruneStaleCartItems = () => {
        items.forEach((i) => {
            const avail = getCartItemSellable(i);
            if (avail <= 0) {
                removeFromCart(i.id);
            } else if (i.quantity > avail) {
                updateQuantity(i.id, avail);
            }
        });
    };

    const handleSwapOosReplacement = (oosId: number, replacementId: number) => {
        const replacement =
            liveCatalog.find((p) => p.id === replacementId) ||
            INITIAL_CATALOG_PRODUCTS.find((p) => p.id === replacementId);
        const replacementSellable = replacement ? resolveSellableStock(replacement, replacement.stock || 0) : 0;
        if (!replacement || replacementSellable <= 0) {
            setError('That replacement unit was just claimed — please select another in-stock model.');
            return;
        }
        removeFromCart(oosId);
        addToCart({
            ...replacement,
            stock: replacementSellable,
            image_url: getProductImages(replacement.id)[0] || replacement.image_url,
        });
        syncInventory();
    };

    const handleFullReviewPage = () => {
        if (!hasPayableItems) return;
        if (hasIssue) {
            pruneStaleCartItems();
        }
        closeCart();
        window.location.href = `/checkout?fulfillment=${fulfillmentMode}`;
    };

    const handleInDrawerHoldSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (holdSubmitting) return;
        const trimmedName = holdName.trim();
        const digits = holdPhone.replace(/\D/g, '');
        if (!trimmedName || digits.length < 7) {
            setHoldError('Please enter your name and a valid 10-digit phone number.');
            return;
        }
        setHoldSubmitting(true);
        setHoldError(null);
        trackAbCtaClick('exp_lead_cta_copy', leadAbVariant, `cart_drawer_hold_${holdMode}`);
        const resolvedHoldCity = expandBareOahuZipToTown(holdCity.trim()) || (holdMode === 'pickup' ? 'Waipahu' : 'Oahu');
        const sourceItems = hasPayableItems ? payableItems : items;
        const modelSummary = sourceItems
            .map((it) => `${it.quantity || 1}x ${it.name} ($${it.price.toLocaleString()})`)
            .join(', ');
        const nameParts = trimmedName.split(/\s+/);
        const firstName = nameParts[0] || 'Customer';
        const lastName = nameParts.slice(1).join(' ') || 'Inquiry';
        const selectedService =
            holdMode === 'pickup' ? 'Waipahu Warehouse Pickup Inquiry' : 'Window AC Installation';
        try {
            const res = await fetch('/api/v1/leads/', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    first_name: firstName,
                    last_name: lastName,
                    phone: holdPhone.trim(),
                    email: '',
                    address: '',
                    city: resolvedHoldCity,
                    zip: '',
                    service_type: selectedService,
                    urgency: 'standard',
                    notes: appendLeadAttribution(
                        `Source: Cart Drawer Inline Hold/Quote | Mode: ${holdMode === 'pickup' ? 'Waipahu Pickup Hold ($0 Upfront)' : 'Unit + Oahu Installation ($0 Estimate)'} | Cart Items: ${modelSummary || 'Window AC Inquiry'}`
                    ),
                    ahac_fax_ext_confirm: holdFaxTrap,
                }),
            });
            if (!res.ok) {
                let detail = 'Unable to submit right now. Please call our Waipahu desk at (808) 488-1111.';
                try {
                    const body = await res.json();
                    if (typeof body?.detail === 'string') {
                        detail = body.detail;
                    } else if (Array.isArray(body?.detail) && body.detail.length > 0) {
                        const firstMsg = body.detail[0]?.msg;
                        if (typeof firstMsg === 'string') detail = firstMsg;
                    }
                } catch {
                    // Fallback error text
                }
                setHoldError(detail);
                return;
            }
            trackFunnelEvent('generate_lead', {
                service_category: selectedService,
                city: resolvedHoldCity,
                form_name: 'Cart Drawer Inline Hold & Quote',
                cart_mode: holdMode,
            });
            setHoldSuccess(true);
        } catch {
            setHoldError('Network connection interrupted. Please try again or call (808) 488-1111.');
        } finally {
            setHoldSubmitting(false);
        }
    };

    const handleCartEstimate = () => {
        const sourceItems = hasPayableItems ? payableItems : items;
        const modelSummary = sourceItems
            .map((it) => `${it.name} ($${it.price.toLocaleString()})`)
            .join(', ');
        closeCart();
        if (typeof window === 'undefined') return;
        const prefillPayload = {
            service: holdMode === 'pickup' ? 'Waipahu Warehouse Pickup Inquiry' : 'Window AC Installation',
            notes: modelSummary
                ? `Quote request for ${modelSummary}`
                : 'Window AC installation / sizing inquiry',
        };
        window.setTimeout(() => {
            if (!focusTopmostLeadCaptureForm({ prefill: prefillPayload })) {
                const firstModel = sourceItems[0]?.name || '';
                const targetSvc = holdMode === 'pickup' ? 'pickup' : 'installation';
                const notesParam = modelSummary ? `&notes=${encodeURIComponent(`Cart Quote: ${modelSummary}`)}` : '';
                window.location.href = `/contact?service=${targetSvc}${firstModel ? `&model=${encodeURIComponent(firstModel)}` : ''}${notesParam}`;
            }
        }, 90);
    };

    const handleExpressStripeCheckout = async () => {
        if (loading || !hasPayableItems) return;
        setLoading(true);
        setError('');
        try {
            if (hasIssue) {
                pruneStaleCartItems();
            }
            const { gaClientId, gaSessionId } = extractGa4SessionIdentifiers();
            const utmSource = safeStorage.getItem('utm_source', 'session') || safeStorage.getItem('utm_source', 'local');
            const utmMedium = safeStorage.getItem('utm_medium', 'session') || safeStorage.getItem('utm_medium', 'local');
            const utmCampaign = safeStorage.getItem('utm_campaign', 'session') || safeStorage.getItem('utm_campaign', 'local');
            const aiSource = getActiveAiSearchSource();
            const previousReservationId = readPendingReservationId();
            const cancelOrigin =
                typeof window !== 'undefined' && window.location.pathname === '/shop' && payableItems.length === 1
                    ? '/shop'
                    : '/checkout';

            const ga4Items = payableItems.map((it, idx) => buildGa4EcommerceItem(it, it.quantity || 1, idx, it.price));
            trackEcommerceEvent('begin_checkout', {
                currency: 'USD',
                value: Number(validTotal.toFixed(2)),
                items: ga4Items,
            });

            const response = await fetch('/create-checkout-session', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    items: payableItems,
                    fulfillmentMode,
                    gaClientId,
                    gaSessionId,
                    utmSource,
                    utmMedium,
                    utmCampaign,
                    aiSource,
                    abVariants: getActiveAbVariantsString(),
                    previousReservationId,
                    cancelOrigin,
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

            try {
                const shippingFee = fulfillmentMode === 'delivery' ? 50 : 0;
                const shippingTier = fulfillmentMode === 'delivery' ? 'Oahu Flat-Rate $50 Delivery' : 'Waipahu Free Warehouse Pickup';
                trackEcommerceEvent('add_shipping_info', {
                    currency: 'USD',
                    value: Number(validTotal.toFixed(2)),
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
                        netSubtotal: Number(validTotal.toFixed(2)),
                        totalAmount: Number(expressFinalTotal.toFixed(2)),
                        shippingFee,
                        fulfillmentMode,
                        createdAt: Date.now(),
                    }),
                    'local'
                );
            } catch {
                // Non-blocking storage snapshot
            }

            await new Promise((resolve) => setTimeout(resolve, 90));
            if (typeof window !== 'undefined') {
                window.setTimeout(() => setLoading(false), 8000);
            }
            window.location.href = url;
        } catch (err: any) {
            if (err.message === 'out_of_stock') {
                setError(
                    formatOutOfStockConflict(
                        err?.conflictResults,
                        'INVENTORY ALERT: An item in your cart was just sold. Availability has been refreshed below.'
                    )
                );
                broadcastLiveInventoryRefresh();
                fetchLiveCatalogProducts(true)
                    .then((live) => setLiveCatalog(live))
                    .catch(() => {});
                syncInventory();
            } else {
                setError(err.message || 'Express checkout connection failed. Please try again.');
            }
            setLoading(false);
        }
    };

    const validTotal = payableItems.reduce((acc, item) => acc + item.price * item.quantity, 0);
    const expressDeliveryFee = hasPayableItems && fulfillmentMode === 'delivery' ? 50 : 0;
    const expressTaxableSubtotal = validTotal + expressDeliveryFee;
    const expressTaxAmount = expressTaxableSubtotal * 0.04712;
    const expressFinalTotal = expressTaxableSubtotal + expressTaxAmount;
    const qualifyingRebateUnits = payableItems.reduce(
        (sum, item) => (QUALIFYING_REBATE_CART_IDS.has(Number(item.id)) ? sum + (item.quantity || 1) : sum),
        0
    );

    return (
        <AnimatePresence>
            {isOpen && (
                <div className="fixed inset-0 z-[9999] flex justify-end isolate" key="cart-portal">
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={closeCart}
                        className="absolute inset-0 bg-black/80 backdrop-blur-md"
                        key="backdrop"
                    />

                    {/* Drawer Panel */}
                    <motion.div
                        initial={{ x: '100%' }}
                        animate={{ x: 0 }}
                        exit={{ x: '100%' }}
                        transition={{ type: 'spring', damping: 28, stiffness: 300, mass: 0.8 }}
                        className="relative z-10 w-full max-w-md bg-slate-950 h-[100dvh] shadow-[0_0_50px_rgba(6,182,212,0.2)] flex flex-col border-l border-cyan-500/20"
                        key="panel"
                    >
                        <div className="flex items-center justify-between px-4 py-3.5 sm:p-6 border-b border-cyan-500/10 bg-slate-900/50 backdrop-blur-xl">
                            <h2 className="text-white text-lg sm:text-2xl font-header font-black uppercase tracking-widest flex items-center gap-2.5 sm:gap-3 drop-shadow-[0_0_10px_rgba(6,182,212,0.5)]">
                                <ShoppingCart className="size-5 sm:size-6 text-cyan-400 animate-pulse-slow" />
                                Cart
                            </h2>
                            <button
                                onClick={closeCart}
                                className="size-9 sm:size-10 flex items-center justify-center rounded-full bg-slate-800 hover:bg-cyan-500/20 text-slate-400 hover:text-cyan-400 transition-all active:scale-90"
                                aria-label="Close Cart"
                            >
                                <X className="size-5 sm:size-6" />
                            </button>
                        </div>


                        {/* Items List */}
                        <div className="flex-1 overflow-y-auto overscroll-contain touch-pan-y p-3.5 sm:p-6 space-y-3 sm:space-y-4 scrollbar-thin scrollbar-track-slate-900 scrollbar-thumb-cyan-900">
                            {items.length === 0 ? (
                                <div className="h-full flex flex-col items-center justify-center text-slate-600 space-y-6 px-2">
                                    <div className="size-24 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center shadow-inner">
                                        <ShoppingCart className="size-16 opacity-20 text-cyan-500" />
                                    </div>
                                    <div className="text-center space-y-2">
                                        <p className="font-header font-bold uppercase tracking-[0.2em] text-lg text-slate-300">Your Cart Is Empty</p>
                                        <p className="text-xs text-slate-400 font-sans max-w-xs leading-relaxed">
                                            Explore our in-stock Waipahu warehouse LG Dual Inverter &amp; GE Window ACs ($395–$1,200) with $0 warehouse pickup or $50 flat Oahu delivery.
                                        </p>
                                    </div>
                                    <div className="w-full space-y-2.5">
                                        <Link
                                            href="/shop"
                                            onClick={closeCart}
                                            className="w-full py-3.5 px-6 bg-primary hover:bg-cyan-300 text-slate-950 rounded-xl transition-all font-header font-black uppercase tracking-wider text-xs flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(0,174,239,0.25)]"
                                        >
                                            <Warehouse className="size-4" />
                                            <span>Shop In-Stock Window ACs</span>
                                        </Link>
                                        <Link
                                            href="/sizing"
                                            onClick={closeCart}
                                            className="w-full py-3 px-6 bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10 rounded-xl transition-all font-header font-bold uppercase tracking-wider text-xs flex items-center justify-center gap-2"
                                        >
                                            <Snowflake className="size-3.5 text-cyan-400" />
                                            <span>Run Oahu BTU Sizing Calculator</span>
                                        </Link>
                                    </div>
                                </div>
                            ) : (
                                <AnimatePresence mode="popLayout">
                                    {items.map((item) => {
                                        const itemSellable = getCartItemSellable(item);
                                        const isSoldOutItem = itemSellable <= 0;
                                        const isExcessQtyItem = itemSellable > 0 && item.quantity > itemSellable;
                                        const canonicalThumb = getProductImages(item.id)?.[0];
                                        const rawThumb =
                                            !item.image_url || /\.svg$/i.test(item.image_url)
                                                ? canonicalThumb || item.image_url
                                                : item.image_url;
                                        const thumbSrc = (rawThumb || '/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp').replace(/\.(png|jpg|jpeg)$/i, '.webp');
                                        return (
                                        <motion.div
                                            key={item.id}
                                            layout
                                            initial={{ opacity: 0, x: 20 }}
                                            animate={{ opacity: 1, x: 0 }}
                                            exit={{ opacity: 0, x: -100 }}
                                            className={`group relative flex gap-3.5 sm:gap-4 bg-slate-900/80 border p-3.5 sm:p-4 rounded-xl transition-colors shadow-lg shadow-black/20 ${isSoldOutItem ? 'border-red-500/50 bg-red-950/10' : isExcessQtyItem ? 'border-amber-500/45 bg-amber-950/10' : 'border-white/5 hover:border-cyan-500/30'}`}
                                        >
                                            {/* Glow Effect */}
                                            <div className="absolute inset-0 bg-gradient-to-r from-cyan-500/0 to-cyan-500/0 group-hover:from-cyan-500/5 group-hover:to-transparent rounded-xl transition-all duration-500" />

                                            <div className="relative size-20 shrink-0 bg-black/40 rounded-lg flex items-center justify-center text-slate-600 border border-white/5 overflow-hidden p-1.5">
                                                <Snowflake className="size-8 z-0 text-slate-700" />
                                                <img
                                                    src={thumbSrc}
                                                    alt={item.name}
                                                    className="absolute inset-0 w-full h-full object-contain p-1.5 z-10"
                                                    onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
                                                />
                                            </div>

                                            <div className="flex-1 relative z-10 pr-6">
                                                <h4 className="text-slate-200 font-bold leading-tight mb-1 line-clamp-2 text-xs sm:text-sm">{item.name}</h4>
                                                <div className="flex items-baseline gap-2">
                                                    {(isCampaignActive() && item.promo_price && item.promo_price > 0 && item.promo_price < item.price) ? (
                                                        <div className="flex items-center gap-1.5">
                                                            <span className="text-xs text-red-500 line-through font-bold opacity-60">
                                                                ${item.price.toLocaleString()}
                                                            </span>
                                                            <span className="font-header font-black text-lg tracking-wide text-cyan-400 shadow-cyan-glow">
                                                                ${item.promo_price.toLocaleString()}
                                                            </span>
                                                        </div>
                                                    ) : (
                                                        <span className={`font-header font-black text-lg tracking-wide ${isSoldOutItem ? 'text-red-500 line-through opacity-60' : 'text-cyan-400 shadow-cyan-glow'}`}>
                                                            ${item.price.toLocaleString()}
                                                        </span>
                                                    )}
                                                    <span className="text-[10px] text-slate-500 font-mono uppercase">USD</span>
                                                </div>

                                                <div className="flex items-center gap-3 mt-2.5 sm:mt-3">
                                                    <div className={`flex items-center gap-1.5 rounded-lg px-1.5 py-0.5 border ${isSoldOutItem ? 'bg-red-500/20 border-red-500 ring-1 ring-red-500/50' : isExcessQtyItem ? 'bg-amber-500/15 border-amber-400/60' : 'bg-black/40 border-white/10'}`}>
                                                        <button
                                                            type="button"
                                                            onClick={() => updateQuantity(item.id, item.quantity - 1)}
                                                            className="size-7 flex items-center justify-center rounded text-slate-300 hover:text-white hover:bg-white/10 font-mono font-bold text-xs transition-colors"
                                                            aria-label="Decrease quantity"
                                                        >
                                                            -
                                                        </button>
                                                        <span className={`font-mono text-xs font-bold min-w-[1.25rem] text-center ${isSoldOutItem ? 'text-red-200' : isExcessQtyItem ? 'text-amber-200' : 'text-white'}`}>
                                                            {item.quantity}
                                                        </span>
                                                        <button
                                                            type="button"
                                                            onClick={() => updateQuantity(item.id, item.quantity + 1)}
                                                            disabled={item.quantity >= Math.max(1, itemSellable)}
                                                            className="size-7 flex items-center justify-center rounded text-slate-300 hover:text-white hover:bg-white/10 disabled:opacity-30 font-mono font-bold text-xs transition-colors"
                                                            aria-label="Increase quantity"
                                                        >
                                                            +
                                                        </button>
                                                    </div>

                                                    {isSoldOutItem ? (
                                                        <span className="text-red-500 font-bold uppercase text-[10px] tracking-wider flex items-center gap-1 animate-pulse">
                                                            <AlertCircle className="size-3" />
                                                            Sold Out
                                                        </span>
                                                    ) : isExcessQtyItem ? (
                                                        <span className="text-amber-400 font-bold uppercase text-[10px] tracking-wider flex items-center gap-1">
                                                            <AlertCircle className="size-3" />
                                                            Only {itemSellable} Left
                                                        </span>
                                                    ) : (
                                                        <span className="text-amber-500/90 font-bold uppercase text-[10px] tracking-wider flex items-center gap-1">
                                                            <Warehouse className="size-2.5" />
                                                            Pickup / $50 Delivery
                                                        </span>
                                                    )}
                                                </div>
                                            </div>

                                            <button
                                                onClick={() => removeFromCart(item.id)}
                                                className="absolute top-2 right-2 z-20 size-11 flex items-center justify-center rounded-full text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-all opacity-100 md:opacity-0 md:group-hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-red-500/50"
                                                aria-label={`Remove ${item.name}`}
                                            >
                                                <Trash2 className="size-5" />
                                            </button>
                                        </motion.div>
                                        );
                                    })}
                                </AnimatePresence>
                            )}
                        </div>

                        {/* Footer / Express Checkout (Thumb Zone — scrollable when Hold/$0 Quote opens under mobile virtual keyboard) */}
                        {(items.length > 0) && (
                            <div 
                                id="cart-drawer-footer"
                                data-cart-drawer="true"
                                style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 0.85rem)' }}
                                className="max-h-[62dvh] sm:max-h-[72dvh] overflow-y-auto overscroll-contain touch-pan-y p-3.5 sm:p-5 border-t border-cyan-500/15 bg-slate-900/95 backdrop-blur-xl space-y-2.5 sm:space-y-3 shadow-[0_-10px_40px_rgba(0,0,0,0.5)] z-20"
                            >
                                <div className="space-y-3">
                                    {/* Inline 1-Tap Fulfillment Toggle */}
                                    <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-950 border border-white/10">
                                        <button
                                            type="button"
                                            onClick={() => setFulfillmentMode('pickup')}
                                            className={cn(
                                                "py-2 px-2 rounded-lg text-[10px] font-header font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all",
                                                fulfillmentMode === 'pickup'
                                                    ? "bg-emerald-500 text-slate-950 shadow-[0_0_15px_rgba(16,185,129,0.3)]"
                                                    : "text-slate-400 hover:text-white"
                                            )}
                                        >
                                            <Warehouse className="size-3.5 shrink-0" />
                                            <span>Waipahu Pickup ($0)</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setFulfillmentMode('delivery')}
                                            className={cn(
                                                "py-2 px-2 rounded-lg text-[10px] font-header font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all",
                                                fulfillmentMode === 'delivery'
                                                    ? "bg-cyan-400 text-slate-950 shadow-[0_0_15px_rgba(34,211,238,0.3)]"
                                                    : "text-slate-400 hover:text-white"
                                            )}
                                        >
                                            <Truck className="size-3.5 shrink-0" />
                                            <span>Oahu Delivery ($50)</span>
                                        </button>
                                    </div>
                                    {fulfillmentMode === 'delivery' && (
                                        <OahuZipCheck onSwitchToPickup={() => setFulfillmentMode('pickup')} />
                                    )}
                                    {fulfillmentMode === 'delivery' && (
                                        <div className="px-2.5 py-1.5 rounded-lg bg-cyan-500/10 border border-cyan-500/25 text-[10px] text-slate-300 leading-snug">
                                            <strong className="text-cyan-300">21 Oahu Communities Covered:</strong> Excludes <strong className="text-amber-300">Waikiki, Kahaluu, North Shore/Kahuku, Waianae &amp; Waimanalo</strong> (select Free Waipahu Pickup or $0 Install Est. for those areas; Oahu only).
                                        </div>
                                    )}

                                    {/* Live Itemized Breakdown */}
                                    <div className="space-y-1 bg-slate-950/60 border border-white/5 rounded-xl px-3.5 py-2">
                                        <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                                            <span>
                                                Equipment ({payableItems.reduce((sum, i) => sum + i.quantity, 0)}{' '}
                                                {payableItems.reduce((sum, i) => sum + i.quantity, 0) === 1 ? 'Unit' : 'Units'})
                                            </span>
                                            <span className="text-slate-200 font-bold">${validTotal.toLocaleString()}</span>
                                        </div>
                                        <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                                            <span>{fulfillmentMode === 'delivery' ? 'Flat-Rate Oahu Delivery' : 'Waipahu Pickup (By Appt)'} + 4.712% Tax</span>
                                            <span className="text-cyan-300 font-bold">
                                                {expressDeliveryFee > 0 ? `+$50.00 + $${expressTaxAmount.toFixed(2)}` : `$0 + $${expressTaxAmount.toFixed(2)}`}
                                            </span>
                                        </div>
                                        {qualifyingRebateUnits > 0 && (
                                            <div className="flex items-center justify-between text-[10px] font-mono text-emerald-400 pt-0.5">
                                                <span>Hawaii Energy Cash Rebate Form Included</span>
                                                <span className="font-bold">${qualifyingRebateUnits * 45} Mail-In Rebate</span>
                                            </div>
                                        )}
                                        <div className="flex items-baseline justify-between pt-1.5 border-t border-white/10">
                                            <span className="text-[11px] font-header font-black uppercase tracking-wider text-white">
                                                Total {hasIssue && hasPayableItems && '(In-Stock Only)'}
                                            </span>
                                            <span className={`text-xl sm:text-2xl font-header font-black tracking-tight ${hasIssue ? 'text-amber-500' : 'text-white'}`}>
                                                ${expressFinalTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                            </span>
                                        </div>
                                    </div>

                                    {/* Inventory Status Notice (Non-Blocking When In-Stock Items Remain) */}
                                    {hasIssue && (
                                        <motion.div
                                            initial={{ opacity: 0, y: 10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            className={`p-3 rounded-xl relative overflow-hidden group space-y-2 ${
                                                hasPayableItems
                                                    ? 'bg-amber-500/10 border border-amber-500/30'
                                                    : 'bg-red-500/10 border border-red-500/20'
                                            }`}
                                        >
                                            <div className="flex items-start gap-2.5 relative z-10">
                                                <AlertTriangle
                                                    className={`size-4 shrink-0 mt-0.5 ${
                                                        hasPayableItems ? 'text-amber-400' : 'text-red-500 animate-bounce'
                                                    }`}
                                                />
                                                <p className="text-slate-200 text-[11px] font-bold leading-snug">
                                                    {hasPayableItems
                                                        ? 'Sold-out or excess-quantity items are automatically excluded — your in-stock units are ready to check out now.'
                                                        : 'The selected unit in your cart is currently sold out at Waipahu.'}
                                                </p>
                                            </div>
                                            {hasOos8kBedroom ? (
                                                <div className="relative z-10 space-y-1.5 pt-0.5">
                                                    <div className="grid grid-cols-2 gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => handleSwapOosReplacement(2, 1)}
                                                            className="py-2 px-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-lg font-header font-black uppercase tracking-wider text-[10px] transition-all"
                                                        >
                                                            Swap to 6k ($560)
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleSwapOosReplacement(2, 3)}
                                                            className="py-2 px-2 bg-cyan-400 hover:bg-cyan-300 text-slate-950 rounded-lg font-header font-black uppercase tracking-wider text-[10px] transition-all"
                                                        >
                                                            Swap to 10k ($650)
                                                        </button>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleSwapOosReplacement(2, 11)}
                                                        className="w-full py-1.5 px-2 bg-white/10 hover:bg-white/15 border border-cyan-500/35 text-cyan-200 rounded-lg font-header font-bold uppercase tracking-wider text-[10px] transition-all"
                                                    >
                                                        Or Swap to 8k LG Standard ($395)
                                                    </button>
                                                </div>
                                            ) : hasOos23kLarge ? (
                                                <div className="relative z-10 grid grid-cols-2 gap-1.5 pt-0.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleSwapOosReplacement(10, 7)}
                                                        className="py-2 px-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-lg font-header font-black uppercase tracking-wider text-[10px] transition-all"
                                                    >
                                                        23.5k Inv ($1,025)
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleSwapOosReplacement(10, 9)}
                                                        className="py-2 px-2 bg-cyan-400 hover:bg-cyan-300 text-slate-950 rounded-lg font-header font-black uppercase tracking-wider text-[10px] transition-all"
                                                    >
                                                        18k Heat ($925)
                                                    </button>
                                                </div>
                                            ) : oosWallSleeveItem ? (
                                                <div className="relative z-10 grid grid-cols-2 gap-1.5 pt-0.5">
                                                    {oosWallSleeveItem.id !== 15 && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleSwapOosReplacement(oosWallSleeveItem.id, 15)}
                                                            className="py-2 px-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-lg font-header font-black uppercase tracking-wider text-[10px] transition-all"
                                                        >
                                                            GE 12k R-32 ($1,200)
                                                        </button>
                                                    )}
                                                    {oosWallSleeveItem.id !== 13 && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleSwapOosReplacement(oosWallSleeveItem.id, 13)}
                                                            className="py-2 px-2 bg-cyan-400 hover:bg-cyan-300 text-slate-950 rounded-lg font-header font-black uppercase tracking-wider text-[10px] transition-all"
                                                        >
                                                            GE 8.2k 26&quot; (${(liveCatalog.find((p) => p.id === 13)?.price ?? 1000).toLocaleString()})
                                                        </button>
                                                    )}
                                                </div>
                                            ) : (
                                                <button
                                                    type="button"
                                                    onClick={pruneStaleCartItems}
                                                    className="relative z-10 w-full py-2 px-3 bg-white/10 hover:bg-white/15 border border-white/20 rounded-lg text-slate-200 font-header font-black uppercase tracking-wider text-[10px] transition-all"
                                                >
                                                    Remove Sold-Out / Clamp Qty
                                                </button>
                                            )}
                                        </motion.div>
                                    )}

                                    {error && (
                                        <div role="alert" className="p-2.5 bg-red-500/10 border border-red-500/20 rounded-lg text-red-300 text-xs font-bold text-center">
                                            {error}{' '}
                                            <a href="tel:8084881111" className="underline text-white">
                                                Call (808) 488-1111
                                            </a>
                                        </div>
                                    )}

                                    {/* 1-Tap Express Stripe Checkout CTA */}
                                    <div className="text-center text-[10px] text-slate-300 font-sans leading-tight px-1">
                                        <span>
                                            {fulfillmentMode === 'delivery'
                                                ? 'Coordinator confirms $50 Oahu delivery within 24 hrs.'
                                                : 'Coordinator confirms staged Door #203 Waipahu pickup within 24 hrs.'}{' '}
                                        </span>
                                        <span className="text-cyan-300/90">
                                            Need install? Add a <strong>$0 Estimate</strong> on receipt or tap <strong>Hold / $0 Quote</strong>.
                                        </span>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={handleExpressStripeCheckout}
                                        disabled={loading || !hasPayableItems}
                                        className={`w-full min-h-[56px] py-2 px-3 text-slate-950 font-header font-black uppercase tracking-wider text-xs sm:text-sm rounded-xl hover:scale-[1.01] active:scale-[0.98] transition-all flex flex-col items-center justify-center gap-0.5 group disabled:opacity-50 disabled:cursor-not-allowed ${!hasPayableItems ? 'bg-slate-800 text-slate-400 cursor-not-allowed border border-white/5' : 'bg-gradient-to-r from-emerald-400 via-cyan-400 to-primary shadow-[0_0_28px_rgba(16,185,129,0.35)]'}`}
                                    >
                                        {loading ? (
                                            <div className="flex items-center gap-2 text-slate-950">
                                                <Loader2 className="size-4 animate-spin" />
                                                <span>Opening Secure Stripe Checkout...</span>
                                            </div>
                                        ) : !hasPayableItems ? (
                                            <div className="flex items-center gap-2">
                                                <span className="text-slate-400">Select In-Stock Unit</span>
                                                <Lock className="size-4 text-slate-500" />
                                            </div>
                                        ) : (
                                            <>
                                                <div className="flex items-center gap-2">
                                                    <Lock className="size-3.5 shrink-0" />
                                                    <span>Express Pay • Apple Pay / Google Pay / Card</span>
                                                </div>
                                                <span className="text-[9px] font-mono tracking-wider text-slate-900 font-bold">
                                                    {fulfillmentMode === 'delivery' ? '$50 Oahu Delivery Included' : 'Free Waipahu Pickup'} • 1-Yr LG / 2-Yr GE Warranty
                                                </span>
                                            </>
                                        )}
                                    </button>

                                    {/* Secondary Actions: Full Order Review + Free Sizing Help */}
                                    <div className="grid grid-cols-3 gap-1.5 pt-0.5">
                                        <button
                                            type="button"
                                            onClick={handleFullReviewPage}
                                            disabled={!hasPayableItems}
                                            className="py-2 px-2 bg-white/5 hover:bg-white/10 text-slate-200 font-bold text-[10px] uppercase tracking-wider rounded-lg border border-white/10 text-center flex items-center justify-center gap-1 active:scale-95 transition-all disabled:opacity-40"
                                        >
                                            <span>Full Review</span>
                                            <ArrowRight className="size-3 text-cyan-400 shrink-0" />
                                        </button>
                                        <a 
                                            href="tel:808-488-1111"
                                            onClick={() => trackFunnelEvent('click_to_call', { category: 'Phone Conversion', cta_location: 'cart_drawer', label: 'Cart Drawer Call', phone_number: '808-488-1111' })}
                                            className="py-2 px-2 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 font-bold text-[10px] uppercase tracking-wider rounded-lg border border-emerald-500/25 text-center flex items-center justify-center gap-1 active:scale-95 transition-all"
                                        >
                                            <Phone className="size-3 text-emerald-400 shrink-0" />
                                            <span>(808) 488-1111</span>
                                        </a>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setShowHoldForm((prev) => {
                                                    const next = !prev;
                                                    if (next) {
                                                        setHoldMode(fulfillmentMode === 'delivery' ? 'install' : 'pickup');
                                                    }
                                                    if (next && typeof window !== 'undefined') {
                                                        window.setTimeout(() => {
                                                            const formEl = document.getElementById('cart-drawer-hold-form');
                                                            formEl?.scrollIntoView({ behavior: 'smooth', block: 'end' });
                                                            formEl
                                                                ?.querySelector<HTMLInputElement>('input[name="full_name"]')
                                                                ?.focus({ preventScroll: true });
                                                        }, 80);
                                                    }
                                                    return next;
                                                });
                                                setHoldSuccess(false);
                                                setHoldError(null);
                                            }}
                                            aria-expanded={showHoldForm}
                                            className={`py-2 px-2 font-bold text-[10px] uppercase tracking-wider rounded-lg border text-center flex items-center justify-center gap-1 active:scale-95 transition-all ${
                                                showHoldForm
                                                    ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/50'
                                                    : 'bg-slate-800 hover:bg-slate-700 text-cyan-200 border-cyan-500/30'
                                            }`}
                                        >
                                                <Calendar className="size-3 text-cyan-400 shrink-0" />
                                                <span>Hold / $0 Quote</span>
                                            </button>
                                        </div>

                                    {showHoldForm && (
                                        <div id="cart-drawer-hold-form" className="p-3 rounded-xl bg-slate-900/95 border border-cyan-500/35 space-y-2.5">
                                            {holdSuccess ? (
                                                <div className="text-center py-2 space-y-1.5">
                                                    <div className="inline-flex items-center gap-1.5 text-emerald-400 font-header font-black text-xs uppercase">
                                                        <CheckCircle2 className="size-4 shrink-0" />
                                                        <span>Inquiry Received — We&apos;ll Be in Touch!</span>
                                                    </div>
                                                    <p className="text-[11px] text-slate-300 font-sans leading-snug">
                                                        Mahalo! Our Waipahu team received your cart request and will call{' '}
                                                        <strong className="text-white">{holdPhone}</strong> first before any charge.
                                                    </p>
                                                </div>
                                            ) : (
                                                <form onSubmit={handleInDrawerHoldSubmit} className="space-y-2">
                                                    <div className="flex items-center justify-between gap-2">
                                                        <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-cyan-300">
                                                            $0 Zero-Pay Callback • Hold Cart Unit
                                                        </span>
                                                        <button
                                                            type="button"
                                                            onClick={handleCartEstimate}
                                                            className="text-[10px] font-mono text-slate-400 hover:text-cyan-300 underline"
                                                        >
                                                            Full Form &rarr;
                                                        </button>
                                                    </div>
                                                    <div className="grid grid-cols-2 gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => setHoldMode('pickup')}
                                                            className={`py-1.5 px-2 rounded-lg text-[10px] font-header font-bold uppercase border transition-all ${
                                                                holdMode === 'pickup'
                                                                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                                                                    : 'bg-slate-950 border-white/10 text-slate-400'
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
                                                                    : 'bg-slate-950 border-white/10 text-slate-400'
                                                            }`}
                                                        >
                                                            Unit + Install ($0 Est)
                                                        </button>
                                                    </div>
                                                    <input
                                                        type="text"
                                                        name="ahac_fax_ext_confirm"
                                                        value={holdFaxTrap}
                                                        onChange={(e) => setHoldFaxTrap(e.target.value)}
                                                        tabIndex={-1}
                                                        autoComplete="new-password"
                                                        aria-hidden="true"
                                                        className="hidden"
                                                    />
                                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                                        <input
                                                            type="text"
                                                            name="full_name"
                                                            required
                                                            value={holdName}
                                                            onChange={(e) => setHoldName(e.target.value)}
                                                            placeholder="Your Name *"
                                                            autoComplete="name"
                                                            className="w-full px-2.5 py-2 rounded-lg bg-slate-950 border border-white/15 text-base sm:text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                                                        />
                                                        <input
                                                            type="tel"
                                                            name="phone"
                                                            required
                                                            value={holdPhone}
                                                            onChange={(e) => setHoldPhone(e.target.value)}
                                                            placeholder="Phone (808 or US Mobile) *"
                                                            autoComplete="tel"
                                                            inputMode="tel"
                                                            className="w-full px-2.5 py-2 rounded-lg bg-slate-950 border border-white/15 text-base sm:text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                                                        />
                                                    </div>
                                                    {holdMode === 'install' && (
                                                        <input
                                                            type="text"
                                                            name="oahu_neighborhood"
                                                            value={holdCity}
                                                            onChange={(e) => setHoldCity(e.target.value)}
                                                            placeholder="Oahu Neighborhood (e.g. Honolulu, Kailua)"
                                                            autoComplete="off"
                                                            className="w-full px-2.5 py-2 rounded-lg bg-slate-950 border border-white/15 text-base sm:text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                                                        />
                                                    )}
                                                    {holdError && (
                                                        <div role="alert" className="p-2 rounded-lg bg-red-500/15 border border-red-500/40 text-red-200 text-[11px] leading-snug">
                                                            {holdError}{' '}
                                                            <a href="tel:8084881111" className="underline font-bold text-white">
                                                                (808) 488-1111
                                                            </a>
                                                        </div>
                                                    )}
                                                    <button
                                                        type="submit"
                                                        disabled={holdSubmitting}
                                                        className="w-full py-2.5 px-3 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-header font-black text-[11px] uppercase tracking-wider transition-all disabled:opacity-60"
                                                    >
                                                        {holdSubmitting
                                                            ? 'Sending Request...'
                                                            : holdMode === 'pickup'
                                                            ? 'Request $0 Pickup Hold Callback'
                                                            : 'Request $0 Unit + Install Estimate'}
                                                    </button>
                                                </form>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
}
