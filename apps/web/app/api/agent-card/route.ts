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
        if (!Array.isArray(data) || data.length === 0) return INITIAL_CATALOG_PRODUCTS;
        const byId = new Map<number, Product>(data.map((p: Product) => [Number(p.id), p]));
        return INITIAL_CATALOG_PRODUCTS.map((seed) => ({ ...seed, ...(byId.get(seed.id) || {}) }));
    } catch {
        return INITIAL_CATALOG_PRODUCTS;
    }
}

/**
 * Official Google Agent2Agent (A2A) v1.0 Protocol Discovery Manifest
 * Served at /.well-known/agent-card.json and /.well-known/agent.json
 */
export async function GET() {
    const domain = (process.env.NEXT_PUBLIC_URL || 'https://www.affordablehome-ac.com').replace(/\/$/, '');
    const products = await fetchLiveProducts();
    const acUnits = products.filter((p) => p.id !== 16);
    const inStockAcSkus = acUnits.filter((p) => getSellableStock(p) > 0).length;
    const totalSellableUnits = products.reduce((sum, p) => sum + getSellableStock(p), 0);

    const agentCard = {
        name: 'Affordable Home A/C — Oahu Window AC Commerce & Dispatch Agent',
        description: `Official Oahu, Hawaii Window Air Conditioner merchant & service agent (Waipahu Warehouse Direct • Insured Oahu Cooling Specialists • Est. 2005). Provides real-time Waipahu warehouse stock across 16 factory-sealed LG Dual Inverter, LG Cool+Heat, LG Standard, and GE 26-inch Built-In Thru-the-Wall SKUs ($395–$1,200 AC units; ${inStockAcSkus} AC models / ${totalSellableUnits} physical units available right now), 1-click pickup ($0) and Oahu delivery ($50) checkout URLs, Island Microclimate BTU & 3D window/wall-sleeve fit sizing, and zero-upfront-cost ($0) By-Appointment-First Window AC installation, Hawaiian jalousie retrofit, and antimicrobial deep coil cleaning appointment intake.`,
        version: '1.0.0',
        provider: {
            organization: 'Affordable Home A/C LLC',
            url: domain,
        },
        documentationUrl: `${domain}/llms-full.txt`,
        mcp_server_card: `${domain}/.well-known/mcp/server-card.json`,
        iconUrl: `${domain}/assets/AFORDABLE_LOGO_2026_500x500_blkblugrn.png`,
        supportedInterfaces: [
            {
                url: `${domain}/.well-known/ucp`,
                protocolBinding: 'HTTP+JSON',
                protocolVersion: '1.0',
            },
            {
                url: `${domain}/.well-known/mcp/server-card.json`,
                protocolBinding: 'HTTP+JSON',
                protocolVersion: '1.0',
            },
            {
                url: `${domain}/api/v1/products`,
                protocolBinding: 'HTTP+JSON',
                protocolVersion: '1.0',
            },
            {
                url: `${domain}/api/v1/leads/`,
                protocolBinding: 'HTTP+JSON',
                protocolVersion: '1.0',
            },
        ],
        capabilities: {
            streaming: false,
            pushNotifications: false,
            extendedAgentCard: false,
        },
        defaultInputModes: ['text/plain', 'application/json'],
        defaultOutputModes: ['application/json'],
        skills: [
            {
                id: 'oahu-window-ac-inventory-checkout',
                name: 'Live Waipahu Window AC Inventory & Direct Oahu Checkout',
                description:
                    'Queries live on-island LG & GE Window AC and 26-inch Thru-the-Wall AC stock, verified US EPA ENERGY STAR certifications, $45 Hawaii Energy cash rebate eligibility (8 inverter SKUs), and direct Byte-0 SSR checkout links for $0 Waipahu Door #203 pickup or $50 flat-rate Oahu delivery.',
                tags: ['window-ac', 'oahu', 'hawaii', 'lg-dual-inverter', 'ge-wall-ac', 'inventory', 'ecommerce', 'ucp'],
                examples: [
                    'Which 115V LG Dual Inverter window air conditioners are physically in stock in Waipahu right now?',
                    'Generate a direct Waipahu pickup checkout link for the 14,000 BTU LG Dual Inverter LW1522FVSM.',
                    'Which 26-inch through-the-wall AC fits a Honolulu condo GE RAB26A wall sleeve and qualifies for the $45 Hawaii Energy rebate?',
                ],
            },
            {
                id: 'oahu-island-btu-and-window-fit-sizing',
                name: 'Oahu Island Microclimate BTU & Window/Sleeve Fit Calibration',
                description:
                    'Matches room square footage, single-wall redwood / jalousie heat gain, 115V vs 230V plug availability, and window sash vs 26-inch condo wall-sleeve dimensions against all 16 Waipahu catalog models.',
                tags: ['btu-sizing', 'window-dimensions', 'jalousie', 'wall-sleeve', '115v', '230v', 'heco-savings'],
                examples: [
                    'What BTU window AC do I need for a 380 sq ft single-wall Honolulu living room with only a 115V standard outlet?',
                    'Will an LG Dual Inverter fit a 24-inch wide by 14-inch tall window opening?',
                ],
            },
            {
                id: 'window-ac-installation-estimate-request',
                name: 'Request $0 Free In-Home Window AC Installation Estimate',
                description:
                    'Submits a zero-upfront-cost By-Appointment-First Oahu Window AC installation, Hawaiian jalousie glass louver retrofit, or 26-inch condo wall-sleeve replacement request via POST /api/v1/leads/ (accepts 808 or any US 10-digit mobile area code).',
                tags: ['window-ac-installation', 'jalousie-installation', 'free-estimate', 'oahu-service', 'lead-intake'],
                examples: [
                    'Request a $0 free in-home jalousie window AC installation estimate in Kailua.',
                    'Schedule a callback to bundle an in-stock 12,000 BTU LG Dual Inverter with Honolulu condo installation.',
                ],
            },
            {
                id: 'window-ac-deep-cleaning-estimate-request',
                name: 'Request $0 Window AC Deep Coil Cleaning & Clean-vs-Replace Assessment',
                description:
                    'Submits a zero-upfront-cost Oahu Window AC evaporator/condenser coil cleaning, mold sanitization, condensate drain clearing, or honest clean-vs-replace diagnostic request with floor drop-cloth protection.',
                tags: ['ac-cleaning', 'mold-sanitization', 'coil-cleaning', 'clean-vs-replace', 'oahu'],
                examples: [
                    'Request Window AC deep coil and mold cleaning for two bedroom units in Mililani.',
                    'My window AC is blowing warm air and dripping water inside — request a $0 clean-vs-replace assessment.',
                ],
            },
        ],
    };

    return NextResponse.json(agentCard, {
        headers: {
            'Cache-Control': 'public, max-age=0, s-maxage=0, must-revalidate',
            'Access-Control-Allow-Origin': '*',
        },
    });
}
