import { NextRequest, NextResponse } from 'next/server';
import { INITIAL_CATALOG_PRODUCTS } from '@/lib/catalog-seed';
import { PRODUCT_IDENTIFIERS, getSellableStock } from '@/lib/product-identifiers';
import { getProductImages } from '@/lib/product-images';
import { generateProductSlug, isCampaignActive } from '@/lib/utils';
import { Product } from '@/types/inventory';

export const dynamic = 'force-dynamic';

const QUALIFYING_REBATE_IDS = new Set<number>([1, 2, 3, 4, 5, 6, 7, 15]);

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

export async function GET(request: NextRequest) {
    const domain = (process.env.NEXT_PUBLIC_URL || 'https://www.affordablehome-ac.com').replace(/\/$/, '');
    const allProducts = await fetchLiveProducts();
    const campaignActive = isCampaignActive();
    const nowIso = new Date().toISOString();

    const rawLimit = Number(request.nextUrl.searchParams.get('limit') || 250);
    const limit = Number.isFinite(rawLimit) ? Math.min(250, Math.max(1, Math.floor(rawLimit))) : 250;
    const rawPage = Number(request.nextUrl.searchParams.get('page') || 1);
    const page = Number.isFinite(rawPage) ? Math.max(1, Math.floor(rawPage)) : 1;
    const offset = (page - 1) * limit;
    const sliced = allProducts.slice(offset, offset + limit);

    const products = sliced.map((product) => {
        const ident = PRODUCT_IDENTIFIERS[product.id];
        const mpn = ident?.mpn || product.key_spec || `AHAC-${product.id}`;
        const gtin = ident?.gtin12 || '';
        const vendor = ident?.brand === 'GE' ? 'GE Appliances' : (product.name.startsWith('GE') ? 'GE Appliances' : 'LG');
        const handle = generateProductSlug(product.id, product.name);
        const stockQty = getSellableStock(product);
        const available = stockQty > 0;
        const basePrice = Number(product.price || 0);
        const hasPromo = Boolean(
            campaignActive && product.promo_price && Number(product.promo_price) > 0 && Number(product.promo_price) < basePrice
        );
        const activePrice = hasPromo ? Number(product.promo_price) : basePrice;
        const isRebateEligible = QUALIFYING_REBATE_IDS.has(product.id);
        const weightLbs = parseFloat(String(product.weight || '0').replace(/[^0-9.]/g, '')) || 0;
        const grams = Math.round(weightLbs * 453.592);

        const rawImages = [
            ...getProductImages(product.id),
            `/assets/window-unit-images/3d-fit/product_${product.id}_fit_cutaway.webp`,
        ];
        const seenSrc = new Set<string>();
        const gallery = rawImages
            .map((img) => {
                const webp = img.replace(/\.svg$/i, '.webp');
                return webp.startsWith('http') ? webp : `${domain}${webp}`;
            })
            .filter((src) => {
                if (seenSrc.has(src)) return false;
                seenSrc.add(src);
                return true;
            })
            .map((src, idx) => ({
                id: product.id * 100 + idx + 1,
                product_id: product.id,
                position: idx + 1,
                src,
                alt: product.name,
                width: 1600,
                height: 1000,
                variant_ids: [] as number[],
                created_at: nowIso,
                updated_at: nowIso,
            }));

        const productType =
            product.id === 16
                ? 'Air Conditioner Wall Sleeves'
                : product.subcategory === 'ge'
                  ? '26-Inch Through-the-Wall Air Conditioners'
                  : 'Window Air Conditioners';

        const tags = [
            vendor,
            mpn,
            'Oahu',
            'Waipahu Warehouse',
            available ? 'In Stock Oahu' : 'Out of Stock',
            ...(product.btu ? [`${product.btu} BTU`] : ['26-Inch Wall Sleeve']),
            ...(product.voltage ? [product.voltage] : []),
            ...(isRebateEligible ? ['$45 Hawaii Energy Rebate Eligible'] : []),
            ...(product.id >= 1 && product.id <= 7 ? ['ENERGY STAR'] : []),
        ];

        const bodyHtml = `<p>${product.name} (MPN: ${mpn}) — ${
            product.btu
                ? `${product.btu.toLocaleString()} BTU, ${product.voltage || '115V'}, AHAM coverage ${product.coverage_aham || product.coverage || ''}, Oahu Island Microclimate calibrated for ${product.coverage_oahu || 'Hawaii homes'}.`
                : 'Heavy-gauge 26" W x 15.6" H x 16.9" D galvanized steel wall sleeve for Honolulu condos.'
        } ${
            available
                ? `Physically in stock at Affordable Home A/C Waipahu Warehouse (${stockQty} units at 94-150 Leoleo St. #203, Waipahu, HI 96797) for free pickup by appointment or $50 flat-rate Oahu residential delivery (21 Oahu communities; excludes Waikiki, Kahaluu, North Shore, Waianae & Waimanalo; no neighbor-island shipping).`
                : 'Currently awaiting next Waipahu container restock; call (808) 488-1111 for in-stock Oahu alternatives.'
        }${isRebateEligible ? ` Qualifies for the $45 Hawaii Energy${product.id <= 7 ? ' ENERGY STAR' : ''} cash rebate.` : ''}</p>`;

        return {
            id: product.id,
            title: product.name.includes(mpn) ? product.name : `${product.name} (${mpn})`,
            handle,
            url: `${domain}/shop/${handle}`,
            checkout_url: available ? `${domain}/checkout?sku=${product.id}&qty=1&fulfillment=pickup` : null,
            delivery_checkout_url: available ? `${domain}/checkout?sku=${product.id}&qty=1&fulfillment=delivery` : null,
            hawaii_energy_rebate_usd: isRebateEligible ? 45 : 0,
            epa_energy_star_id: product.id >= 1 && product.id <= 7 ? ident?.epaEnergyStarId || null : null,
            plug_type: ident?.plugType || null,
            pickup_method: available ? 'buy' : 'not_supported',
            pickup_sla: available ? 'same_day' : 'out_of_stock',
            body_html: bodyHtml,
            published_at: '2026-01-15T00:00:00Z',
            created_at: '2026-01-15T00:00:00Z',
            updated_at: nowIso,
            vendor,
            product_type: productType,
            tags,
            variants: [
                {
                    id: product.id * 1000 + 1,
                    product_id: product.id,
                    title: 'Default Title',
                    option1: 'Default Title',
                    sku: mpn,
                    barcode: gtin || null,
                    price: activePrice.toFixed(2),
                    compare_at_price: hasPromo ? basePrice.toFixed(2) : null,
                    available,
                    inventory_quantity: stockQty,
                    inventory_policy: 'deny',
                    fulfillment_service: 'manual',
                    requires_shipping: true,
                    taxable: true,
                    grams,
                    weight: weightLbs,
                    weight_unit: 'lb',
                    featured_image: gallery[0]?.src || null,
                    position: 1,
                    created_at: '2026-01-15T00:00:00Z',
                    updated_at: nowIso,
                },
            ],
            images: gallery,
            options: [{ name: 'Title', position: 1, values: ['Default Title'] }],
        };
    });

    return NextResponse.json(
        { products },
        {
            headers: {
                'Cache-Control': 'public, max-age=0, s-maxage=0, must-revalidate',
                'Access-Control-Allow-Origin': '*',
            },
        }
    );
}
