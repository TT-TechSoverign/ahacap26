'use client';

import React, { createContext, useContext, useEffect, useRef, useState } from 'react';

import { CartItem, Product } from '../types/inventory';
import { isCampaignActive } from '../lib/utils';
import { safeStorage } from '../lib/safe-storage';
import { buildGa4EcommerceItem, trackEcommerceEvent } from '../lib/tracking';

interface CartContextType {
    items: CartItem[];
    isOpen: boolean;
    fulfillmentMode: 'pickup' | 'delivery';
    setFulfillmentMode: (mode: 'pickup' | 'delivery') => void;
    openCart: () => void;
    closeCart: () => void;
    addToCart: (product: Product, options?: { openDrawer?: boolean; quantity?: number; fulfillmentMode?: 'pickup' | 'delivery' }) => void;
    removeFromCart: (id: number) => void;
    removePurchasedItems: (ids: number[]) => void;
    updateQuantity: (id: number, quantity: number) => void;
    clearCart: () => void;
    cartTotal: number;
    cartCount: number;
    isCartHydrated: boolean;
    syncInventory: () => Promise<void>;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

function hasValidItemPromo(item: { price: number; promo_price?: number | null }, campaignActive: boolean): boolean {
    return (
        campaignActive &&
        typeof item.promo_price === 'number' &&
        item.promo_price > 0 &&
        item.promo_price < item.price
    );
}

export function CartProvider({ children }: { children: React.ReactNode }) {
    const [items, setItems] = useState<CartItem[]>([]);
    const [isCartHydrated, setIsCartHydrated] = useState(false);
    const [isOpen, setIsOpen] = useState(false);
    const [fulfillmentMode, setFulfillmentModeState] = useState<'pickup' | 'delivery'>('pickup');
    const itemsRef = useRef<CartItem[]>([]);
    const isHydratedRef = useRef(false);
    const syncSeqRef = useRef(0);

    const commitItems = (updater: CartItem[] | ((prev: CartItem[]) => CartItem[])) => {
        const syncNext = typeof updater === 'function' ? updater(itemsRef.current) : updater;
        itemsRef.current = syncNext;
        setItems((prev) => {
            const next = typeof updater === 'function' ? updater(prev) : updater;
            itemsRef.current = next;
            return next;
        });
    };

    // Capture and persist multi-session UTM, ad-click (gclid/fbclid), and AI/search referrer attribution (30-day TTL)
    useEffect(() => {
        try {
            if (typeof window !== 'undefined') {
                const TTL_MS = 30 * 24 * 60 * 60 * 1000;
                const savedTs = Number(safeStorage.getItem('utm_ts', 'local') || 0);
                if (savedTs > 0 && Date.now() - savedTs > TTL_MS) {
                    safeStorage.removeItem('utm_source', 'local');
                    safeStorage.removeItem('utm_medium', 'local');
                    safeStorage.removeItem('utm_campaign', 'local');
                    safeStorage.removeItem('utm_ts', 'local');
                }

                const params = new URLSearchParams(window.location.search);
                let utmSource = params.get('utm_source');
                let utmMedium = params.get('utm_medium');
                let utmCampaign = params.get('utm_campaign');

                if (utmSource && !utmMedium) {
                    const srcLower = utmSource.toLowerCase();
                    if (
                        srcLower.includes('chatgpt') ||
                        srcLower.includes('openai') ||
                        srcLower.includes('perplexity') ||
                        srcLower.includes('claude') ||
                        srcLower.includes('gemini') ||
                        srcLower.includes('copilot') ||
                        srcLower.includes('you.com') ||
                        srcLower.includes('meta.ai')
                    ) {
                        utmMedium = 'ai_referral';
                    }
                }

                if (!utmSource) {
                    if (params.get('gclid') || params.get('gbraid') || params.get('wbraid')) {
                        utmSource = 'google';
                        utmMedium = utmMedium || 'cpc';
                    } else if (params.get('srsltid')) {
                        utmSource = 'google';
                        utmMedium = utmMedium || 'shopping_organic';
                    } else if (params.get('msclkid')) {
                        utmSource = 'bing';
                        utmMedium = utmMedium || 'cpc';
                    } else if (params.get('fbclid')) {
                        utmSource = 'meta';
                        utmMedium = utmMedium || 'paid_social';
                    } else if (document.referrer) {
                        try {
                            const refHost = new URL(document.referrer).hostname.toLowerCase();
                            if (refHost && !refHost.includes('affordablehome-ac.com') && !refHost.includes('stripe.com') && !refHost.includes('localhost')) {
                                if (refHost.includes('chatgpt.com') || refHost.includes('openai.com')) {
                                    utmSource = 'chatgpt.com';
                                    utmMedium = 'ai_referral';
                                } else if (refHost.includes('perplexity.ai')) {
                                    utmSource = 'perplexity.ai';
                                    utmMedium = 'ai_referral';
                                } else if (refHost.includes('claude.ai')) {
                                    utmSource = 'claude.ai';
                                    utmMedium = 'ai_referral';
                                } else if (refHost.includes('gemini.google.com')) {
                                    utmSource = 'gemini.google.com';
                                    utmMedium = 'ai_referral';
                                } else if (refHost.includes('google.')) {
                                    utmSource = 'google';
                                    utmMedium = 'organic';
                                } else if (refHost.includes('bing.')) {
                                    utmSource = 'bing';
                                    utmMedium = 'organic';
                                } else if (refHost.includes('instagram.com')) {
                                    utmSource = 'instagram';
                                    utmMedium = 'social';
                                } else if (refHost.includes('facebook.com')) {
                                    utmSource = 'facebook';
                                    utmMedium = 'social';
                                } else {
                                    utmSource = refHost.slice(0, 80);
                                    utmMedium = 'referral';
                                }
                            }
                        } catch {
                            // Ignore malformed referrer URLs
                        }
                    }
                }

                const clickIdEntry = (['gclid', 'gbraid', 'wbraid', 'srsltid', 'msclkid', 'fbclid'] as const)
                    .map((key) => [key, params.get(key)] as const)
                    .find(([, val]) => Boolean(val && val.trim()));
                if (clickIdEntry && clickIdEntry[1]) {
                    const formattedClickId = `${clickIdEntry[0]}=${clickIdEntry[1].trim().slice(0, 120)}`;
                    safeStorage.setItem('ahac_click_id', formattedClickId, 'session');
                    safeStorage.setItem('ahac_click_id', formattedClickId, 'local');
                }
                if (!safeStorage.getItem('ahac_landing_page', 'session')) {
                    safeStorage.setItem('ahac_landing_page', (window.location.pathname || '/').slice(0, 120), 'session');
                }

                const hasExistingLocal = Boolean(safeStorage.getItem('utm_source', 'local'));
                const hasExplicitQuery = Boolean(
                    params.get('utm_source') ||
                    params.get('gclid') ||
                    params.get('gbraid') ||
                    params.get('wbraid') ||
                    params.get('srsltid') ||
                    params.get('msclkid') ||
                    params.get('fbclid')
                );

                if (utmSource && (hasExplicitQuery || !hasExistingLocal)) {
                    const cleanSrc = utmSource.slice(0, 120);
                    safeStorage.setItem('utm_source', cleanSrc, 'session');
                    safeStorage.setItem('utm_source', cleanSrc, 'local');
                    safeStorage.setItem('utm_ts', String(Date.now()), 'local');
                    if (hasExplicitQuery && !utmMedium) {
                        safeStorage.removeItem('utm_medium', 'session');
                        safeStorage.removeItem('utm_medium', 'local');
                    }
                    if (hasExplicitQuery && !utmCampaign) {
                        safeStorage.removeItem('utm_campaign', 'session');
                        safeStorage.removeItem('utm_campaign', 'local');
                    }
                }
                if (utmMedium && (hasExplicitQuery || !hasExistingLocal)) {
                    const cleanMed = utmMedium.slice(0, 120);
                    safeStorage.setItem('utm_medium', cleanMed, 'session');
                    safeStorage.setItem('utm_medium', cleanMed, 'local');
                }
                if (utmCampaign && (hasExplicitQuery || !hasExistingLocal)) {
                    const cleanCamp = utmCampaign.slice(0, 120);
                    safeStorage.setItem('utm_campaign', cleanCamp, 'session');
                    safeStorage.setItem('utm_campaign', cleanCamp, 'local');
                }
            }
        } catch (e) {
            // Silently ignore in restricted private browsing environments
        }
    }, []);

    // Load from LocalStorage (Exception-Proof) and strip stale/self-equal promo prices
    useEffect(() => {
        try {
            const savedMode = safeStorage.getItem('ahac_fulfillment_mode', 'local');
            if (savedMode === 'delivery' || savedMode === 'pickup') {
                setFulfillmentModeState(savedMode);
            }
            const saved = safeStorage.getItem('ahac_cart', 'local');
            if (saved) {
                const parsed: CartItem[] = JSON.parse(saved);
                const campaignActive = isCampaignActive();
                const sanitized = Array.isArray(parsed)
                    ? parsed.map(item =>
                        hasValidItemPromo(item, campaignActive)
                            ? item
                            : { ...item, promo_price: null, discount_percent: null }
                    )
                    : [];
                commitItems(sanitized);
            }
        } catch (e) {
            console.warn("Storage restricted or failed to parse cart:", e);
        } finally {
            isHydratedRef.current = true;
            setIsCartHydrated(true);
        }
    }, []);

    // Save to LocalStorage (Exception-Proof; strictly gated on post-hydration so Commit #1 never clobbers ahac_cart with [])
    useEffect(() => {
        if (!isHydratedRef.current) return;
        try {
            safeStorage.setItem('ahac_cart', JSON.stringify(items), 'local');
        } catch (e) {
            // Silently ignore in restricted private browsing environments
        }
    }, [items]);

    const setFulfillmentMode = (mode: 'pickup' | 'delivery') => {
        const cleanMode = mode === 'delivery' ? 'delivery' : 'pickup';
        setFulfillmentModeState(cleanMode);
        try {
            safeStorage.setItem('ahac_fulfillment_mode', cleanMode, 'local');
        } catch {
            // Ignore storage errors
        }
    };

    const openCart = () => setIsOpen(true);
    const closeCart = () => setIsOpen(false);

    const addToCart = (product: Product, options?: { openDrawer?: boolean; quantity?: number; fulfillmentMode?: 'pickup' | 'delivery' }) => {
        const sellable = typeof product.sellable_stock === 'number' && !Number.isNaN(product.sellable_stock)
            ? Math.max(0, product.sellable_stock)
            : typeof product.stock === 'number'
            ? Math.max(0, product.stock)
            : 0;
        if (sellable <= 0) {
            return;
        }
        const addQty = Math.min(Math.max(1, Math.floor(options?.quantity ?? 1)), sellable);
        if (options?.fulfillmentMode === 'delivery' || options?.fulfillmentMode === 'pickup') {
            setFulfillmentMode(options.fulfillmentMode);
        }

        const campaignActive = isCampaignActive();
        const validPromo = hasValidItemPromo(product, campaignActive);
        const normalizedProduct: Product = validPromo
            ? product
            : { ...product, promo_price: null, discount_percent: null };

        commitItems(current => {
            const existing = current.find(item => item.id === normalizedProduct.id);
            if (existing) {
                const nextQty = Math.min(existing.quantity + addQty, sellable);
                return current.map(item =>
                    item.id === normalizedProduct.id
                        ? {
                            ...item,
                            price: normalizedProduct.price,
                            promo_price: normalizedProduct.promo_price,
                            discount_percent: normalizedProduct.discount_percent,
                            stock: sellable,
                            sellable_stock: sellable,
                            quantity: nextQty,
                        }
                        : item
                );
            }
            return [...current, { ...normalizedProduct, stock: sellable, sellable_stock: sellable, quantity: addQty }];
        });

        // GA4 + GTM E-Commerce add_to_cart dispatch
        const activePrice = validPromo && normalizedProduct.promo_price ? normalizedProduct.promo_price : normalizedProduct.price;
        trackEcommerceEvent('add_to_cart', {
            currency: 'USD',
            value: activePrice * addQty,
            items: [buildGa4EcommerceItem(normalizedProduct, addQty, 0, activePrice)],
        });

        if (options?.openDrawer !== false) {
            setIsOpen(true);
        }
    };

    const removeFromCart = (id: number) => {
        const itemToRemove = itemsRef.current.find(item => item.id === id);
        commitItems(current => current.filter(item => item.id !== id));

        // GA4 + GTM E-Commerce remove_from_cart dispatch
        if (itemToRemove) {
            const activePrice = hasValidItemPromo(itemToRemove, isCampaignActive()) && itemToRemove.promo_price
                ? itemToRemove.promo_price
                : itemToRemove.price;
            trackEcommerceEvent('remove_from_cart', {
                currency: 'USD',
                value: activePrice * itemToRemove.quantity,
                items: [buildGa4EcommerceItem(itemToRemove, itemToRemove.quantity, 0, activePrice)],
            });
        }
    };

    const updateQuantity = (id: number, quantity: number) => {
        if (quantity <= 0) {
            removeFromCart(id);
            return;
        }
        commitItems(current =>
            current.map(item => {
                if (item.id !== id) return item;
                const sellableCap =
                    typeof item.sellable_stock === 'number' && !Number.isNaN(item.sellable_stock)
                        ? item.sellable_stock
                        : item.stock;
                const maxStock = sellableCap && sellableCap > 0 ? sellableCap : quantity;
                return { ...item, quantity: Math.min(quantity, maxStock) };
            })
        );
    };

    const removePurchasedItems = (ids: number[]) => {
        if (!Array.isArray(ids) || ids.length === 0) return;
        const idSet = new Set(ids.map((n) => Number(n)).filter((n) => Number.isFinite(n)));
        if (idSet.size === 0) return;
        commitItems((current) => current.filter((item) => !idSet.has(Number(item.id))));
    };

    const clearCart = () => {
        commitItems([]);
    };

    const cartTotal = items.reduce((total, item) => {
        const sellableCap =
            typeof item.sellable_stock === 'number' && !Number.isNaN(item.sellable_stock)
                ? item.sellable_stock
                : item.stock;
        if (sellableCap !== undefined && sellableCap <= 0) return total;
        const activePrice = hasValidItemPromo(item, isCampaignActive()) && item.promo_price
            ? item.promo_price
            : item.price;
        return total + (activePrice * item.quantity);
    }, 0);
    const cartCount = items.reduce((count, item) => count + item.quantity, 0);

    const syncInventory = async () => {
        const snapshot = itemsRef.current;
        if (snapshot.length === 0) return;
        const seq = ++syncSeqRef.current;
        try {
            const payload = {
                items: snapshot.map(item => ({
                    product_id: item.id,
                    requested_quantity: item.quantity
                }))
            };
            const res = await fetch('/api/v1/products/validate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                cache: 'no-store',
                body: JSON.stringify(payload)
            });
            if (seq !== syncSeqRef.current) return;
            if (res.ok) {
                const data = await res.json();
                if (seq !== syncSeqRef.current) return;
                const campaignActive = isCampaignActive();
                commitItems(current => current.map(item => {
                    const validation = data.results?.find((r: any) => r.product_id === item.id);
                    if (validation) {
                        const availStock = typeof validation.available_stock === 'number' ? validation.available_stock : item.stock;
                        const basePrice = typeof validation.original_price === 'number' && validation.original_price > 0
                            ? validation.original_price
                            : validation.price;
                        const activePromo = campaignActive && typeof validation.promo_price === 'number' && validation.promo_price > 0 && validation.promo_price < basePrice
                            ? validation.promo_price
                            : null;
                        return { 
                            ...item, 
                            name: validation.name || item.name,
                            stock: availStock,
                            sellable_stock: availStock,
                            reserved_stock: typeof validation.reserved_stock === 'number' ? validation.reserved_stock : item.reserved_stock,
                            price: basePrice,
                            promo_price: activePromo,
                            discount_percent: activePromo ? item.discount_percent : null,
                            quantity: availStock > 0 ? Math.min(item.quantity, availStock) : item.quantity,
                        };
                    }
                    return hasValidItemPromo(item, campaignActive) ? item : { ...item, promo_price: null, discount_percent: null };
                }));
            }
        } catch (error) {
            console.error("Failed to sync inventory", error);
        }
    };

    return (
        <CartContext.Provider value={{
            items, isOpen, fulfillmentMode, setFulfillmentMode, openCart, closeCart, addToCart, removeFromCart, removePurchasedItems, updateQuantity, clearCart, cartTotal, cartCount, isCartHydrated, syncInventory
        }}>
            {children}
        </CartContext.Provider>
    );
}

export function useCart() {
    const context = useContext(CartContext);
    if (context === undefined) {
        throw new Error('useCart must be used within a CartProvider');
    }
    return context;
}
