import { NextResponse } from 'next/server';
import { INITIAL_CATALOG_PRODUCTS } from '@/lib/catalog-seed';
import { PRODUCT_IDENTIFIERS, getSellableStock } from '@/lib/product-identifiers';
import { generateProductSlug, isCampaignActive } from '@/lib/utils';
import { Product } from '@/types/inventory';

export const dynamic = 'force-dynamic';

const QUALIFYING_REBATE_IDS = new Set<number>([1, 2, 3, 4, 5, 6, 7, 15]);
const QUALIFYING_REBATE_MPNS = [
    'LW6023IVSM',
    'LW8022IVSM',
    'LW1022IVSM',
    'LW1222IVSM',
    'LW1522FVSM',
    'LW1822IVSM',
    'LW2422IVSM',
    'AJCQ12AXXWA',
];

function getApiUrl(): string {
    let apiUrl = process.env.API_INTERNAL_URL || 'http://prod-api:8000';
    if (!apiUrl.endsWith('/api/v1')) {
        apiUrl = `${apiUrl}/api/v1`;
    }
    return apiUrl;
}

function mergeWithCanonicalSeed(liveData: Product[]): Product[] {
    const byId = new Map<number, Product>(liveData.map((p) => [Number(p.id), p]));
    return INITIAL_CATALOG_PRODUCTS.map((seed) => {
        const live = byId.get(seed.id);
        if (!live) return seed;
        return {
            ...seed,
            ...live,
            coverage_aham: live.coverage_aham || seed.coverage_aham,
            coverage_oahu: live.coverage_oahu || seed.coverage_oahu,
            sizing_notes: live.sizing_notes || seed.sizing_notes,
            ceer_rating: live.ceer_rating || seed.ceer_rating,
            noise_level: live.noise_level || seed.noise_level,
            dehumidification: live.dehumidification || seed.dehumidification,
            dimensions: live.dimensions || seed.dimensions,
            weight: live.weight || seed.weight,
            shipping_weight: live.shipping_weight || seed.shipping_weight,
            min_window_width: live.min_window_width || seed.min_window_width,
            max_window_width: live.max_window_width || seed.max_window_width,
            min_window_height: live.min_window_height || seed.min_window_height,
            chassis_type: live.chassis_type || seed.chassis_type,
            warranty: live.warranty || seed.warranty,
            image_url: live.image_url || seed.image_url,
        };
    });
}

async function fetchLiveProducts(): Promise<Product[]> {
    if (process.env.NEXT_PHASE === 'phase-production-build') {
        return INITIAL_CATALOG_PRODUCTS;
    }
    try {
        const res = await fetch(`${getApiUrl()}/products`, { cache: 'no-store' });
        if (!res.ok) return INITIAL_CATALOG_PRODUCTS;
        const data = await res.json();
        return Array.isArray(data) && data.length > 0 ? mergeWithCanonicalSeed(data) : INITIAL_CATALOG_PRODUCTS;
    } catch {
        return INITIAL_CATALOG_PRODUCTS;
    }
}

export async function GET() {
    const domain = (process.env.NEXT_PUBLIC_URL || 'https://www.affordablehome-ac.com').replace(/\/$/, '');
    const products = await fetchLiveProducts();
    const campaignActive = isCampaignActive();
    const inStockModels = products.filter((p) => getSellableStock(p) > 0).length;
    const totalPhysicalUnits = products.reduce((sum, p) => sum + getSellableStock(p), 0);
    const acUnits = products.filter((p) => p.id !== 16);
    const inStockAcSkus = acUnits.filter((p) => getSellableStock(p) > 0).length;
    const inStockAcUnits = acUnits.reduce((sum, p) => sum + getSellableStock(p), 0);
    const sleeveProduct = products.find((p) => p.id === 16);
    const sleeveUnits = sleeveProduct ? getSellableStock(sleeveProduct) : 0;

    const resolveActivePrice = (p: Product): number => {
        const base = Number(p.price || 0);
        return Boolean(campaignActive && p.promo_price && Number(p.promo_price) > 0 && Number(p.promo_price) < base)
            ? Number(p.promo_price)
            : base;
    };
    const acPrices = acUnits.map(resolveActivePrice).filter((v) => v > 0);
    const inventorySummary = {
        total_catalog_skus: products.length,
        in_stock_skus: inStockModels,
        in_stock_ac_skus: inStockAcSkus,
        total_physical_units_waipahu: totalPhysicalUnits,
        in_stock_ac_units: inStockAcUnits,
        in_stock_wall_sleeve_units: sleeveUnits,
        ac_unit_price_range_usd: {
            min: acPrices.length > 0 ? Math.min(...acPrices) : 395,
            max: acPrices.length > 0 ? Math.max(...acPrices) : 1200,
        },
        wall_sleeve_price_usd: sleeveProduct ? resolveActivePrice(sleeveProduct) : 275,
        hawaii_energy_45_rebate_skus_count: 8,
        qualifying_hawaii_energy_45_rebate_mpns: QUALIFYING_REBATE_MPNS,
    };

    const catalogItems = products.map((product) => {
        const ident = PRODUCT_IDENTIFIERS[product.id];
        const mpn = ident?.mpn || product.key_spec || `AHAC-${product.id}`;
        const gtin = ident?.gtin12 || null;
        const stockQty = getSellableStock(product);
        const basePrice = Number(product.price || 0);
        const hasPromo = Boolean(
            campaignActive && product.promo_price && Number(product.promo_price) > 0 && Number(product.promo_price) < basePrice
        );
        const activePrice = hasPromo ? Number(product.promo_price) : basePrice;
        const slug = generateProductSlug(product.id, product.name);
        const rebateEligible = QUALIFYING_REBATE_IDS.has(product.id);
        return {
            catalog_id: product.id,
            mpn,
            gtin,
            title: product.name,
            btu: product.btu || 0,
            voltage: product.voltage || 'N/A',
            price_usd: activePrice,
            regular_price_usd: basePrice,
            hawaii_energy_rebate_eligible: rebateEligible,
            hawaii_energy_rebate_usd: rebateEligible ? 45 : 0,
            epa_energy_star_certified: Boolean(ident?.epaEnergyStarId),
            epa_energy_star_id: ident?.epaEnergyStarId || null,
            sellable_stock: stockQty,
            availability: stockQty > 0 ? 'in_stock' : 'out_of_stock',
            pdp_url: `${domain}/shop/${slug}`,
            pickup_checkout_url: stockQty > 0 ? `${domain}/checkout?sku=${product.id}&qty=1&fulfillment=pickup` : null,
            delivery_checkout_url: stockQty > 0 ? `${domain}/checkout?sku=${product.id}&qty=1&fulfillment=delivery` : null,
        };
    });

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
            return_and_warranty_policy: {
                all_sales_final: true,
                warranty: '1-Yr LG / 2-Yr GE Factory Manufacturer Warranty',
                policy_url: `${domain}/window-ac-warranty-waipahu`,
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
        catalog_summary: inventorySummary,
        live_inventory_status: inventorySummary,
        capabilities: {
            catalog_discovery: true,
            real_time_inventory: true,
            express_hosted_checkout: true,
            local_warehouse_pickup: true,
            local_island_delivery: true,
            in_home_service_estimate_intake: true,
            supported_payment_methods: ['card', 'apple_pay', 'google_pay'],
        },
        endpoints: {
            products_api: `${domain}/api/v1/products`,
            product_detail_api_template: `${domain}/api/v1/products/{catalog_id}`,
            inventory_validate_api: `${domain}/api/v1/products/validate`,
            service_lead_booking_api: `${domain}/api/v1/leads/`,
            preorder_queue_api: `${domain}/api/v1/preorders`,
        },
        feeds: {
            a2a_agent_card_json: `${domain}/.well-known/agent-card.json`,
            mcp_server_card: `${domain}/.well-known/mcp/server-card.json`,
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
            tax_policy: {
                rate_percent: 4.712,
                jurisdiction: 'US-HI (Oahu General Excise Tax)',
                applies_to: ['equipment', 'local_delivery'],
            },
            fulfillment_modes: [
                {
                    id: 'pickup',
                    label: 'Free Waipahu Warehouse Pickup (By Appointment)',
                    price_usd: 0,
                    address: '94-150 Leoleo St. #203, Waipahu, HI 96797',
                    sla: 'Same-day / 24-business-hour coordinator staging at Door #203',
                },
                {
                    id: 'delivery',
                    label: 'Flat-Rate Oahu Residential Curbside Delivery',
                    price_usd: 50,
                    region: 'US-HI (21 Covered Oahu Residential Communities)',
                    sla: '1–3 business days across 21 primary Oahu residential communities; excludes Waikiki Resort Zone, Kahaluu, North Shore (Haleiwa/Waialua/Kahuku/Laie/Hauula/Kaaawa), Waianae Coast & Waimanalo (use Free Waipahu Pickup or $0 Install Estimate); Oahu-only (no neighbor-island or mainland shipping)',
                    excluded_delivery_zones: [
                        'Waikiki Resort Zone',
                        'Kahaluu',
                        'Waimanalo',
                        'North Shore (Haleiwa, Waialua, Kahuku, Laie, Hauula, Kaaawa)',
                        'Waianae Coast (Waianae, Nanakuli, Maili, Makaha)',
                    ],
                },
            ],
            service_estimates: {
                url: `${domain}/window-ac-installation`,
                cleaning_url: `${domain}/ac-cleaning-oahu`,
                clean_vs_replace_url: `${domain}/clean-vs-replace-window-ac`,
                repair_url: `${domain}/ac-repair-oahu`,
                sizing_calculator_url: `${domain}/sizing`,
                contact_url: `${domain}/contact`,
                upfront_cost_usd: 0,
                policy: 'By Appointment First — $0 Free In-Home Estimate before any charge or technician dispatch',
            },
        },
        service_booking: {
            method: 'POST',
            endpoint: `${domain}/api/v1/leads/`,
            upfront_payment_required: false,
            required_fields: ['phone'],
            phone_policy: 'Accepts 808 Hawaii numbers or any US 10-digit mobile area code for Oahu properties, military PCS families, and landlords.',
            recommended_fields: ['first_name', 'city', 'service_type', 'notes'],
            canonical_service_types: [
                'Window AC Installation',
                'Jalousie Window AC Installation',
                '26" Thru-The-Wall AC Replacement',
                'Window AC Deep Cleaning',
                'Window AC Clean-vs-Replace Assessment',
                'Window AC Diagnosis/Repair',
                'Waipahu Warehouse Pickup Inquiry',
            ],
        },
        catalog_items: catalogItems,
    };

    return NextResponse.json(ucpManifest, {
        headers: {
            'Cache-Control': 'public, max-age=0, s-maxage=0, must-revalidate',
            'Access-Control-Allow-Origin': '*',
        },
    });
}
