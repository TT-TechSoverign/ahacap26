import { Metadata } from 'next';
import { INITIAL_CATALOG_PRODUCTS } from '@/lib/catalog-seed';
import { getSellableStock } from '@/lib/product-identifiers';
import { Product } from '@/types/inventory';
import { CheckoutCatalogProvider } from '@/context/CheckoutCatalogContext';

export const dynamic = 'force-dynamic';

const CHECKOUT_OG_IMAGE =
    'https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp';

export const metadata: Metadata = {
    title: {
        absolute: 'Express Waipahu Pickup & Oahu Delivery Checkout | Affordable Home A/C',
    },
    description:
        'Factory-sealed LG & GE Window ACs physically in stock at 94-150 Leoleo St. #203, Waipahu ($395–$1,200). Free Pickup ($0) or $50 Oahu Delivery • (808) 488-1111.',
    openGraph: {
        title: 'Express Waipahu Pickup & Oahu Delivery Checkout | Affordable Home A/C',
        description:
            'Factory-sealed LG & GE Window ACs physically in stock at 94-150 Leoleo St. #203, Waipahu ($395–$1,200). Free Pickup ($0) or $50 Oahu Delivery • (808) 488-1111.',
        url: 'https://www.affordablehome-ac.com/checkout',
        siteName: 'Affordable Home A/C',
        images: [
            {
                url: CHECKOUT_OG_IMAGE,
                width: 1600,
                height: 1000,
                alt: 'In-Stock LG & GE Window Air Conditioners — Affordable Home A/C Waipahu Warehouse',
            },
        ],
        type: 'website',
    },
    twitter: {
        card: 'summary_large_image',
        title: 'Express Waipahu Pickup & Oahu Delivery Checkout | Affordable Home A/C',
        description:
            'Factory-sealed LG & GE Window ACs physically in stock at 94-150 Leoleo St. #203, Waipahu ($395–$1,200). Free Pickup ($0) or $50 Oahu Delivery • (808) 488-1111.',
        images: [CHECKOUT_OG_IMAGE],
    },
    robots: {
        index: false,
        follow: false,
    },
    alternates: {
        canonical: 'https://www.affordablehome-ac.com/checkout',
    },
};

async function fetchServerCheckoutCatalog(): Promise<Product[]> {
    if (process.env.NEXT_PHASE === 'phase-production-build') {
        return INITIAL_CATALOG_PRODUCTS;
    }
    try {
        const baseApi = (process.env.API_INTERNAL_URL || 'http://prod-api:8000').replace(/\/api\/v1\/?$/, '');
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 1500);
        const res = await fetch(`${baseApi}/api/v1/products`, {
            cache: 'no-store',
            signal: ctrl.signal,
        });
        clearTimeout(timer);
        if (!res.ok) return INITIAL_CATALOG_PRODUCTS;
        const liveData = await res.json();
        if (!Array.isArray(liveData) || liveData.length === 0) return INITIAL_CATALOG_PRODUCTS;
        const byId = new Map<number, Product>(liveData.map((p: Product) => [Number(p.id), p]));
        return INITIAL_CATALOG_PRODUCTS.map((seed) => {
            const live = byId.get(seed.id);
            if (!live) return seed;
            return {
                ...seed,
                ...live,
                stock: getSellableStock(live),
                promo_price: live.promo_price ?? undefined,
                discount_percent: live.discount_percent ?? undefined,
            };
        });
    } catch {
        return INITIAL_CATALOG_PRODUCTS;
    }
}

export default async function CheckoutLayout({ children }: { children: React.ReactNode }) {
    const liveProducts = await fetchServerCheckoutCatalog();
    return <CheckoutCatalogProvider products={liveProducts}>{children}</CheckoutCatalogProvider>;
}
