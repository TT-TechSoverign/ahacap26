'use client';

import { CartItem, Product } from '@/types/inventory';
import { getProductImages } from '@/lib/product-images';
import { getActiveAbVariantsString } from '@/lib/ab-testing';
import { safeStorage } from '@/lib/safe-storage';
import { broadcastLiveInventoryRefresh, formatOutOfStockConflict } from '@/lib/use-live-inventory';
import {
    buildGa4EcommerceItem,
    extractGa4SessionIdentifiers,
    getActiveAiSearchSource,
    trackEcommerceEvent,
} from '@/lib/tracking';

export function resolveSellableStock(raw: { stock?: number | null; sellable_stock?: number | null }, fallback = 0): number {
    if (typeof raw?.sellable_stock === 'number' && !Number.isNaN(raw.sellable_stock)) {
        return Math.max(0, Number(raw.sellable_stock));
    }
    if (typeof raw?.stock === 'number' && !Number.isNaN(raw.stock)) {
        return Math.max(0, Number(raw.stock));
    }
    return Math.max(0, fallback);
}

export function readPendingReservationId(): string | undefined {
    try {
        const raw = safeStorage.getItem('ahac_pending_order', 'local');
        if (!raw) return undefined;
        const parsed = JSON.parse(raw);
        const rsv = typeof parsed?.reservationId === 'string' ? parsed.reservationId.trim() : '';
        return /^RSV-[A-Z0-9]{4,32}$/i.test(rsv) ? rsv.toUpperCase() : undefined;
    } catch {
        return undefined;
    }
}

interface StartExpressPickupParams {
    product: Product;
    activePrice: number;
    cartItems?: CartItem[];
    addToCart?: (product: Product, options?: { openDrawer?: boolean; quantity?: number; fulfillmentMode?: 'pickup' | 'delivery' }) => void;
    syncInventory?: () => Promise<void> | void;
    fulfillmentMode?: 'pickup' | 'delivery';
    quantity?: number;
    cancelOrigin?: string;
}

let expressCheckoutInFlight = false;
if (typeof window !== 'undefined') {
    window.addEventListener('pageshow', () => {
        expressCheckoutInFlight = false;
    });
}

export async function startExpressPickupCheckout({
    product,
    activePrice,
    syncInventory,
    fulfillmentMode = 'pickup',
    quantity = 1,
    cancelOrigin,
}: StartExpressPickupParams): Promise<void> {
    if (expressCheckoutInFlight) {
        return;
    }
    const sellable = resolveSellableStock(product);
    if (sellable <= 0) {
        throw new Error('This model is currently out of stock at our Waipahu warehouse.');
    }
    expressCheckoutInFlight = true;

    const resolvedImage = getProductImages(product.id)[0] || product.image_url;
    const resolvedProduct: Product = {
        ...product,
        price: activePrice,
        image_url: resolvedImage,
    };

    // Never override explicit 1-tap quantity with leftover cartItems quantity (prevents 2x/3x total surprise)
    // and never mutate ahac_cart during single-SKU Express Checkout so unpurchased cart items remain intact!
    const clampedQty = Math.min(Math.max(1, Math.floor(quantity || 1)), sellable);
    const checkoutItems = [{ ...resolvedProduct, quantity: clampedQty }];

    const subtotal = checkoutItems.reduce((acc, it) => acc + it.price * (it.quantity || 1), 0);
    const shippingFee = fulfillmentMode === 'delivery' ? 50 : 0;
    const totalWithTax = Number(((subtotal + shippingFee) * 1.04712).toFixed(2));
    const ga4Items = checkoutItems.map((it, idx) =>
        buildGa4EcommerceItem(it, it.quantity || 1, idx, it.price)
    );

    trackEcommerceEvent('begin_checkout', {
        currency: 'USD',
        value: Number(subtotal.toFixed(2)),
        items: ga4Items,
    });

    const { gaClientId, gaSessionId } = extractGa4SessionIdentifiers();
    const utmSource = safeStorage.getItem('utm_source', 'session') || safeStorage.getItem('utm_source', 'local');
    const utmMedium = safeStorage.getItem('utm_medium', 'session') || safeStorage.getItem('utm_medium', 'local');
    const utmCampaign = safeStorage.getItem('utm_campaign', 'session') || safeStorage.getItem('utm_campaign', 'local');
    const aiSource = getActiveAiSearchSource();
    const abVariants = getActiveAbVariantsString();
    const previousReservationId = readPendingReservationId();
    const resolvedCancelOrigin =
        cancelOrigin === '/shop' || cancelOrigin === '/checkout'
            ? cancelOrigin
            : typeof window !== 'undefined' && window.location.pathname === '/shop'
                ? '/shop'
                : '/checkout';

    try {
        const response = await fetch('/create-checkout-session', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                items: checkoutItems,
                fulfillmentMode: fulfillmentMode || 'pickup',
                gaClientId,
                gaSessionId,
                utmSource,
                utmMedium,
                utmCampaign,
                aiSource,
                abVariants,
                previousReservationId,
                cancelOrigin: resolvedCancelOrigin,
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
            throw new Error('Unable to initialize Express Checkout right now. Please try again or call (808) 488-1111.');
        }

        try {
            const shippingTier =
                fulfillmentMode === 'delivery'
                    ? 'Oahu Flat-Rate $50 Delivery'
                    : 'Waipahu Free Warehouse Pickup';
            trackEcommerceEvent('add_shipping_info', {
                currency: 'USD',
                value: Number(subtotal.toFixed(2)),
                shipping_tier: shippingTier,
                items: ga4Items,
            });
            safeStorage.setItem(
                'ahac_pending_order',
                JSON.stringify({
                    items: ga4Items,
                    rescueItems: [{ id: resolvedProduct.id, quantity: clampedQty }],
                    purchasedIds: [resolvedProduct.id],
                    expressSingleItem: true,
                    reservationId: typeof reservationId === 'string' ? reservationId : undefined,
                    netSubtotal: Number(subtotal.toFixed(2)),
                    totalAmount: totalWithTax,
                    shippingFee,
                    fulfillmentMode,
                    abVariants,
                    createdAt: Date.now(),
                }),
                'local'
            );
        } catch {
            // Non-blocking storage snapshot
        }

        await new Promise((resolve) => setTimeout(resolve, 90));
        if (typeof window !== 'undefined') {
            window.setTimeout(() => {
                expressCheckoutInFlight = false;
            }, 8000);
        }
        window.location.href = url;
    } catch (err: any) {
        expressCheckoutInFlight = false;
        if (err?.message === 'out_of_stock') {
            broadcastLiveInventoryRefresh();
            if (syncInventory) {
                syncInventory();
            }
            throw new Error(
                formatOutOfStockConflict(
                    err?.conflictResults,
                    'Stock just updated at our Waipahu warehouse — refreshing live count.'
                )
            );
        }
        throw new Error(
            err?.message || 'Unable to open Express Checkout. Please try again or call (808) 488-1111.'
        );
    }
}
