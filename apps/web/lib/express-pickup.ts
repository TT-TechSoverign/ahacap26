'use client';

import { CartItem, Product } from '@/types/inventory';
import { getProductImages } from '@/lib/product-images';
import { safeStorage } from '@/lib/safe-storage';
import {
    buildGa4EcommerceItem,
    extractGa4SessionIdentifiers,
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

interface StartExpressPickupParams {
    product: Product;
    activePrice: number;
    cartItems: CartItem[];
    addToCart: (product: Product, options?: { openDrawer?: boolean }) => void;
    syncInventory?: () => Promise<void> | void;
}

export async function startExpressPickupCheckout({
    product,
    activePrice,
    cartItems,
    addToCart,
    syncInventory,
}: StartExpressPickupParams): Promise<void> {
    if ((product.stock ?? 0) <= 0) {
        throw new Error('This model is currently out of stock.');
    }

    const resolvedImage = getProductImages(product.id)[0] || product.image_url;
    const resolvedProduct: Product = {
        ...product,
        price: activePrice,
        image_url: resolvedImage,
    };

    const existingMatch = cartItems.find((ci) => ci.id === product.id);
    if (!existingMatch) {
        addToCart(resolvedProduct, { openDrawer: false });
    }

    const clampedQty = Math.min(existingMatch?.quantity || 1, Math.max(1, resolvedProduct.stock || 1));
    const checkoutItems = [{ ...resolvedProduct, quantity: clampedQty }];

    const subtotal = checkoutItems.reduce((acc, it) => acc + it.price * (it.quantity || 1), 0);
    const totalWithTax = Number((subtotal * 1.04712).toFixed(2));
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

    try {
        const response = await fetch('/create-checkout-session', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                items: checkoutItems,
                fulfillmentMode: 'pickup',
                gaClientId,
                gaSessionId,
                utmSource,
                utmMedium,
                utmCampaign,
            }),
        });

        const { url, error: apiError } = await response.json();
        if (apiError) throw new Error(apiError);
        if (!url) throw new Error('Checkout URL missing');

        try {
            trackEcommerceEvent('add_shipping_info', {
                currency: 'USD',
                value: totalWithTax,
                shipping_tier: 'Waipahu Free Warehouse Pickup',
                items: ga4Items,
            });
            safeStorage.setItem(
                'ahac_pending_order',
                JSON.stringify({
                    items: ga4Items,
                    totalAmount: totalWithTax,
                    shippingFee: 0,
                    fulfillmentMode: 'pickup',
                    createdAt: Date.now(),
                }),
                'local'
            );
        } catch {
            // Non-blocking storage snapshot
        }

        await new Promise((resolve) => setTimeout(resolve, 90));
        window.location.href = url;
    } catch (err: any) {
        if (err?.message === 'out_of_stock') {
            if (syncInventory) {
                syncInventory();
            }
            throw new Error('Stock just updated — refreshing live Waipahu count.');
        }
        throw new Error(
            err?.message || 'Unable to open Express Pickup. Please tap Cart / Delivery or call (808) 488-1111.'
        );
    }
}
