import { NextResponse } from 'next/server';
import { INITIAL_CATALOG_PRODUCTS } from '@/lib/catalog-seed';
import { getSellableStock } from '@/lib/product-identifiers';
import { Product } from '@/types/inventory';

export const dynamic = 'force-dynamic';

function getApiUrl(): string {
    let apiUrl = process.env.API_INTERNAL_URL || 'http://prod-api:8000';
    if (!apiUrl.endsWith('/api/v1')) {
        apiUrl = `${apiUrl}/api/v1`;
    }
    return apiUrl;
}

async function fetchLiveProducts(): Promise<Product[]> {
    if (process.env.NEXT_PHASE === 'phase-production-build') {
        return INITIAL_CATALOG_PRODUCTS;
    }
    try {
        const res = await fetch(`${getApiUrl()}/products`, { cache: 'no-store' });
        if (!res.ok) return INITIAL_CATALOG_PRODUCTS;
        const data = await res.json();
        return Array.isArray(data) && data.length > 0 ? data : INITIAL_CATALOG_PRODUCTS;
    } catch {
        return INITIAL_CATALOG_PRODUCTS;
    }
}

export async function GET() {
    const domain = (process.env.NEXT_PUBLIC_URL || 'https://www.affordablehome-ac.com').replace(/\/$/, '');
    const products = await fetchLiveProducts();
    const inStockModels = products.filter((p) => getSellableStock(p) > 0).length;
    const totalPhysicalUnits = products.reduce((sum, p) => sum + getSellableStock(p), 0);

    const ucpManifest = {
        ucp_version: '2026-01',
        protocol: 'Universal-Commerce-Protocol',
        generated_at: new Date().toISOString(),
        merchant: {
            id: 'affordable-home-ac-oahu',
            name: 'Affordable Home A/C',
            legal_name: 'Affordable Home A/C LLC',
            slogan: 'Waipahu Warehouse Direct • Insured Oahu Cooling Specialists • Est. 2005',
            url: domain,
            telephone: '+1-808-488-1111',
            currency: 'USD',
            tax_region: 'US-HI',
            tax_rate_percent: 4.712,
            aggregate_rating: {
                rating_value: 4.9,
                review_count: 142,
                best_rating: 5,
            },
            warehouse_location: {
                name: 'Affordable Home A/C — Waipahu Distribution Warehouse',
                street_address: '94-150 Leoleo St. #203',
                city: 'Waipahu',
                state: 'HI',
                postal_code: '96797',
                country: 'US',
                island: 'Oahu',
                latitude: 21.3868,
                longitude: -158.0092,
                hours: 'Mon-Fri 08:00-17:00 HST; Sat By Appointment',
            },
        },
        live_inventory_status: {
            total_catalog_skus: products.length,
            in_stock_skus: inStockModels,
            total_physical_units_waipahu: totalPhysicalUnits,
            ac_unit_price_range_usd: { min: 395, max: 1200 },
            hawaii_energy_45_rebate_skus_count: 8,
        },
        capabilities: {
            catalog_discovery: true,
            real_time_inventory: true,
            express_hosted_checkout: true,
            local_warehouse_pickup: true,
            local_island_delivery: true,
            in_home_service_estimate_intake: true,
            supported_payment_methods: ['card', 'apple_pay', 'google_pay'],
        },
        feeds: {
            agentic_catalog_json: `${domain}/.well-known/ai-catalog.json`,
            openai_product_feed_json: `${domain}/openai-product-feed.json`,
            openai_product_feed_jsonl: `${domain}/openai-product-feed.jsonl`,
            shopify_compatible_products_json: `${domain}/products.json`,
            google_merchant_xml: `${domain}/merchant-feed.xml`,
            google_product_reviews_xml: `${domain}/product-reviews-feed.xml`,
            llms_txt: `${domain}/llms.txt`,
            llms_full_txt: `${domain}/llms-full.txt`,
            sitemap_xml: `${domain}/sitemap.xml`,
        },
        checkout: {
            storefront_shop_url: `${domain}/shop`,
            direct_pickup_checkout_url_template: `${domain}/checkout?sku={catalog_id}&qty=1&fulfillment=pickup`,
            direct_delivery_checkout_url_template: `${domain}/checkout?sku={catalog_id}&qty=1&fulfillment=delivery`,
            fulfillment_modes: [
                {
                    id: 'pickup',
                    label: 'Free Waipahu Warehouse Pickup (By Appointment)',
                    price_usd: 0,
                    address: '94-150 Leoleo St. #203, Waipahu, HI 96797',
                },
                {
                    id: 'delivery',
                    label: 'Flat-Rate Oahu Residential Curbside Delivery',
                    price_usd: 50,
                    region: 'US-HI (Oahu Standard Residential Zones)',
                },
            ],
            service_estimates: {
                url: `${domain}/window-ac-installation`,
                cleaning_url: `${domain}/ac-cleaning-oahu`,
                upfront_cost_usd: 0,
                policy: 'By Appointment First — $0 Free In-Home Estimate before any charge or technician dispatch',
            },
        },
    };

    return NextResponse.json(ucpManifest, {
        headers: {
            'Cache-Control': 'public, max-age=0, s-maxage=0, must-revalidate',
            'Access-Control-Allow-Origin': '*',
        },
    });
}
