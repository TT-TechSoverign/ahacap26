import { NextResponse } from 'next/server';
import { INITIAL_CATALOG_PRODUCTS } from '@/lib/catalog-seed';
import { getSellableStock } from '@/lib/product-identifiers';
import { Product } from '@/types/inventory';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

async function fetchLiveProducts(): Promise<Product[]> {
    const apiBase = process.env.INTERNAL_API_URL || process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000';
    try {
        const res = await fetch(`${apiBase.replace(/\/$/, '')}/api/v1/products`, {
            cache: 'no-store',
            signal: AbortSignal.timeout(3500),
        });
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
    const inStockModels = products.filter((p) => getSellableStock(p) > 0);
    const totalUnits = products.reduce((sum, p) => sum + getSellableStock(p), 0);

    const serverCard = {
        schema_version: '1.0',
        name: 'affordable-home-ac-oahu',
        title: 'Affordable Home A/C — Waipahu Warehouse Direct (Oahu, Hawaii)',
        description: `Official Oahu LG Dual Inverter & GE 26" Built-In Window AC catalog (${inStockModels.length}/${products.length} SKUs in stock, ${totalUnits} units at 94-150 Leoleo St. #203, Waipahu, HI 96797, $395–$1,200) and $0 By-Appointment-First installation, jalousie retrofit, and deep coil cleaning intake.`,
        version: '2.8.0',
        homepage: domain,
        provider: {
            organization: 'Affordable Home A/C',
            url: domain,
            telephone: '+1-808-488-1111',
            location: '94-150 Leoleo St. #203, Waipahu, HI 96797',
        },
        discovery: {
            ucp_url: `${domain}/.well-known/ucp`,
            a2a_agent_card_url: `${domain}/.well-known/agent-card.json`,
            openai_product_feed_url: `${domain}/openai-product-feed.json`,
            shopify_products_json_url: `${domain}/products.json`,
            google_merchant_xml_url: `${domain}/merchant-feed.xml`,
            google_product_reviews_xml_url: `${domain}/product-reviews-feed.xml`,
            llms_txt_url: `${domain}/llms.txt`,
            llms_full_txt_url: `${domain}/llms-full.txt`,
        },
        resources: [
            {
                uri: `${domain}/api/v1/products`,
                name: 'Live Waipahu Window AC Inventory (JSON)',
                mimeType: 'application/json',
                description: 'Real-time 16-SKU LG & GE Window AC stock, sellable_stock, dimensions, BTU coverage, and pricing ($395–$1,200).',
            },
            {
                uri: `${domain}/.well-known/ucp`,
                name: 'Universal Commerce Protocol Manifest',
                mimeType: 'application/json',
                description: 'Full catalog_items, SSR checkout URLs, 21 covered $50 Oahu delivery communities, excluded pickup-only zones, and $0 service_booking schema.',
            },
        ],
        tools_http: [
            {
                name: 'get_live_oahu_window_ac_inventory',
                method: 'GET',
                endpoint: `${domain}/api/v1/products`,
                description: 'Returns live Waipahu warehouse stock and specifications across all 16 LG & GE Window AC models.',
            },
            {
                name: 'request_free_oahu_window_ac_estimate',
                method: 'POST',
                endpoint: `${domain}/api/v1/leads/`,
                description: 'Submits a $0 By-Appointment-First Oahu Window AC installation, cleaning, repair, or Waipahu pickup hold request. Accepts 808 or any US 10-digit mobile area code.',
                required_fields: ['phone'],
                optional_fields: ['first_name', 'city', 'service_type', 'notes'],
            },
        ],
    };

    return NextResponse.json(serverCard, {
        headers: {
            'Cache-Control': 'public, max-age=0, s-maxage=0, must-revalidate',
            'Access-Control-Allow-Origin': '*',
        },
    });
}
