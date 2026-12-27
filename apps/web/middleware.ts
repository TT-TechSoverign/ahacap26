import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// 1-to-1 Mapping of legacy WooCommerce product IDs to Next.js product slugs
// Guarantees direct high-intent conversion for legacy add-to-cart clicks
const LEGACY_ID_TO_SLUG: Record<string, string> = {
    // 6,000 BTU
    '2463': '1-lg-dual-inverter-6-000-btu-lw6023ivsm',
    '2436': '1-lg-dual-inverter-6-000-btu-lw6023ivsm',
    // 8,000 BTU
    '3700': '2-lg-dual-inverter-8-000-btu-lw8022ivsm',
    '2846': '2-lg-dual-inverter-8-000-btu-lw8022ivsm',
    '2454': '2-lg-dual-inverter-8-000-btu-lw8022ivsm',
    // 10,000 BTU
    '3512': '3-lg-dual-inverter-10-000-btu-lw1022ivsm',
    // 12,000 BTU
    '2853': '4-lg-dual-inverter-12-000-btu-lw1222ivsm',
    // 14,000 BTU
    '2923': '5-lg-dual-inverter-14-000-btu-lw1522fvsm',
    '2922': '5-lg-dual-inverter-14-000-btu-lw1522fvsm',
    // 18,000 BTU
    '2427': '6-lg-dual-inverter-18-000-btu-lw1822ivsm',
    // 23,500 BTU
    '2909': '7-lg-dual-inverter-23-500-btu-lw2422ivsm',
    '2924': '7-lg-dual-inverter-23-500-btu-lw2422ivsm',
    // Universal Fit / Warehouse
    '2900': 'oahu-window-ac-warehouse',
};

// Canonical 16-SKU /shop/[slug] map + 12 static /shop/* buyer guides so MPN / non-ID links
// (e.g. /shop/lw1222ivsm?utm_source=chatgpt.com) 301-redirect in Middleware WITH query params intact.
const CANONICAL_SHOP_GUIDES = new Set<string>([
    '10000-12000-btu-window-ac-oahu',
    '26-inch-wall-sleeve-ac-dimensions-rab26a-oahu',
    'ge-built-in-wall-ac-oahu',
    'in-stock-lg-window-ac-oahu',
    'large-room-window-ac-oahu',
    'lg-cool-and-heat-window-ac-hawaii',
    'lg-dual-inverter-8000-btu-oahu',
    'lg-dual-inverter-guide',
    'lg-standard-budget-window-ac-oahu',
    'lg-vs-ge-window-ac-hawaii',
    'oahu-window-ac-warehouse',
    'window-ac-plug-guide',
]);

const CANONICAL_PRODUCT_SLUGS_BY_ID: Record<number, { slug: string; mpn: string }> = {
    1: { slug: '1-lg-dual-inverter-6-000-btu-lw6023ivsm', mpn: 'lw6023ivsm' },
    2: { slug: '2-lg-dual-inverter-8-000-btu-lw8022ivsm', mpn: 'lw8022ivsm' },
    3: { slug: '3-lg-dual-inverter-10-000-btu-lw1022ivsm', mpn: 'lw1022ivsm' },
    4: { slug: '4-lg-dual-inverter-12-000-btu-lw1222ivsm', mpn: 'lw1222ivsm' },
    5: { slug: '5-lg-dual-inverter-14-000-btu-lw1522fvsm', mpn: 'lw1522fvsm' },
    6: { slug: '6-lg-dual-inverter-18-000-btu-lw1822ivsm', mpn: 'lw1822ivsm' },
    7: { slug: '7-lg-dual-inverter-23-500-btu-lw2422ivsm', mpn: 'lw2422ivsm' },
    8: { slug: '8-lg-7-600-btu-lw8023hrsm', mpn: 'lw8023hrsm' },
    9: { slug: '9-lg-18-000-btu-lw1823hrsm', mpn: 'lw1823hrsm' },
    10: { slug: '10-lg-23-000-btu-lw2423hrsm', mpn: 'lw2423hrsm' },
    11: { slug: '11-lg-8-000-btu-lw8024rd', mpn: 'lw8024rd' },
    12: { slug: '12-lg-12-000-btu-lw1217ersm1', mpn: 'lw1217ersm1' },
    13: { slug: '13-ge-8-200-btu-ajcq08awj', mpn: 'ajcq08awj' },
    14: { slug: '14-ge-10-000-btu-ajcq10awj', mpn: 'ajcq10awj' },
    15: { slug: '15-ge-12-000-btu-ajcq12axxwa', mpn: 'ajcq12axxwa' },
    16: { slug: '16-ge-rab26a-wall-casement', mpn: 'rab26a' },
};

const CANONICAL_PRODUCT_SLUG_SET = new Set<string>(
    Object.values(CANONICAL_PRODUCT_SLUGS_BY_ID).map((entry) => entry.slug)
);

const ALIAS_PRODUCT_SLUGS_BY_MPN: Record<string, string> = {
    ajeq08awj: '13-ge-8-200-btu-ajcq08awj',
    ajeq10awj: '14-ge-10-000-btu-ajcq10awj',
    ajeq12awj: '15-ge-12-000-btu-ajcq12axxwa',
};

function resolveNonCanonicalShopProductSlug(shopChildSlug: string): string | null {
    if (!shopChildSlug || CANONICAL_SHOP_GUIDES.has(shopChildSlug) || CANONICAL_PRODUCT_SLUG_SET.has(shopChildSlug)) {
        return null;
    }
    const idPrefixMatch = shopChildSlug.match(/^(\d+)(?:-|$)/);
    if (idPrefixMatch) {
        const pid = Number(idPrefixMatch[1]);
        if (CANONICAL_PRODUCT_SLUGS_BY_ID[pid]) {
            return CANONICAL_PRODUCT_SLUGS_BY_ID[pid].slug;
        }
    }
    const stripped = shopChildSlug.replace(/^\d+-/, '');
    const alphaNum = stripped.replace(/[^a-z0-9]/g, '');
    for (const entry of Object.values(CANONICAL_PRODUCT_SLUGS_BY_ID)) {
        const nameOnly = entry.slug.replace(/^\d+-/, '');
        if (stripped === nameOnly) {
            return entry.slug;
        }
        if (alphaNum.length >= 5 && (alphaNum === entry.mpn || alphaNum.includes(entry.mpn))) {
            return entry.slug;
        }
    }
    if (alphaNum.length >= 5) {
        for (const [alias, targetSlug] of Object.entries(ALIAS_PRODUCT_SLUGS_BY_MPN)) {
            if (alphaNum === alias || alphaNum.includes(alias)) {
                return targetSlug;
            }
        }
    }
    return null;
}

// Known WooCommerce & WordPress tracking/faceted navigation parameters to aggressively prune via 301
const WOOCOMMERCE_BLOAT_PARAMS = [
    'add-to-cart',
    'product_orderby',
    'product_view',
    'product_order',
    'product_count',
    'paged',
    'min_price',
    'max_price',
    'orderby',
    'filtering',
    'filter_btu',
    'replytocom',
    'p',
    'page_id',
    'attachment_id',
    'cat',
    'tag',
    'author',
    'feed',
    'v',
];

export function middleware(request: NextRequest) {
    // 0. Block automated Next-Action scanner probes (zero Server Actions exist in apps/web)
    if (request.headers.has('next-action')) {
        return new NextResponse('Bad Request', {
            status: 400,
            headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' },
        });
    }

    const url = request.nextUrl.clone();

    // 1. Decode percent-encodings safely
    let rawPath = url.pathname;
    try {
        rawPath = decodeURIComponent(url.pathname);
    } catch {
        // use raw pathname if malformed URI
    }

    // 2. Normalize backslashes, collapse duplicate consecutive slashes (e.g. //checkout -> /checkout) & trailing slash normalization
    const hasBackslashes = rawPath.includes('\\');
    const slashNormalized = hasBackslashes ? rawPath.replace(/\\/g, '/') : rawPath;
    const hasDuplicateSlashes = /\/{2,}/.test(slashNormalized);
    let cleanPath = hasDuplicateSlashes ? slashNormalized.replace(/\/{2,}/g, '/') : slashNormalized;
    const hasTrailingSlash = cleanPath.length > 1 && cleanPath.endsWith('/');
    if (hasTrailingSlash) {
        cleanPath = cleanPath.slice(0, -1);
    }
    const pathLower = cleanPath.toLowerCase();

    // Helper: Build a clean 301 Permanent Redirect response with zero bloat params, zero hash fragments, and strict same-origin guard
    const makePermanentRedirect = (destPath: string) => {
        // Strip any accidental hash fragments & normalize leading slashes so protocol-relative //host or /\host can never form
        const sanitizedDest = ('/' + destPath.split('#')[0].replace(/\\/g, '/').replace(/^\/+/, ''));
        const cleanDest = sanitizedDest.length > 1 && sanitizedDest.endsWith('/') ? sanitizedDest.slice(0, -1) : sanitizedDest;

        // Safeguard against infinite redirect loop
        const hasBloat = WOOCOMMERCE_BLOAT_PARAMS.some(p => url.searchParams.has(p));
        if (cleanDest === rawPath && !hasBackslashes && !hasTrailingSlash && !hasDuplicateSlashes && !hasBloat) {
            return NextResponse.next();
        }

        const targetUrl = new URL(cleanDest, request.url);
        if (targetUrl.origin !== request.nextUrl.origin) {
            return NextResponse.redirect(new URL('/', request.url), 301);
        }

        // Strip bloat query parameters
        WOOCOMMERCE_BLOAT_PARAMS.forEach(p => url.searchParams.delete(p));

        // Append surviving query parameters (e.g. ?gclid, ?utm_source, ?utm_campaign)
        url.searchParams.forEach((value, key) => {
            targetUrl.searchParams.set(key, value);
        });

        const res = NextResponse.redirect(targetUrl, 301);
        res.headers.set('Cache-Control', 'public, max-age=31536000, immutable');
        return res;
    };

    // 2b. Global Legacy WooCommerce ?add-to-cart=<id> Direct Product Slug Resolution
    const globalAddToCartId = url.searchParams.get('add-to-cart');
    if (globalAddToCartId && LEGACY_ID_TO_SLUG[globalAddToCartId]) {
        return makePermanentRedirect(`/shop/${LEGACY_ID_TO_SLUG[globalAddToCartId]}`);
    }

    // 3. Exact Root / Index Normalization, Retired KHON2 Portal, Malformed tel: Crawler Paths & WordPress Pagination / Feed Stripping
    if (pathLower.startsWith('/tel:') || pathLower.includes('/tel:')) {
        return makePermanentRedirect('/contact');
    }
    if (
        pathLower === '/index.html' ||
        pathLower === '/index.php' ||
        pathLower.startsWith('/index.html') ||
        pathLower === "/'" ||
        pathLower === '/"' ||
        pathLower === '/khon2' ||
        pathLower.startsWith('/khon2/') ||
        pathLower === '/khon'
    ) {
        return makePermanentRedirect('/');
    }
    if (pathLower === '/ai.txt') {
        return makePermanentRedirect('/llms.txt');
    }
    if (pathLower === '/portfolio' || pathLower.startsWith('/portfolio/')) {
        return makePermanentRedirect('/reviews');
    }
    if (pathLower.startsWith('/assets/minisplitacphotos/')) {
        return makePermanentRedirect('/shop');
    }
    if (pathLower.startsWith('/assets/yelpphotos/')) {
        return makePermanentRedirect('/reviews');
    }
    if (/\/page\/\d+$/.test(pathLower)) {
        const stripped = cleanPath.replace(/\/page\/\d+$/i, '') || '/';
        return makePermanentRedirect(stripped);
    }
    if (pathLower.endsWith('/feed') || pathLower.endsWith('/feed/rss') || pathLower.endsWith('/feed/atom')) {
        const stripped = cleanPath.replace(/\/feed(\/(rss|atom))?$/i, '') || '/';
        return makePermanentRedirect(stripped);
    }

    // 4. Outdated & Short Product Slug Redirects
    const SHORT_SLUG_REDIRECTS: Record<string, string> = {
        '/shop/1-lg-dual-inverter-6-000-btu': '/shop/1-lg-dual-inverter-6-000-btu-lw6023ivsm',
        '/shop/2-lg-dual-inverter-8-000-btu': '/shop/2-lg-dual-inverter-8-000-btu-lw8022ivsm',
        '/shop/3-lg-dual-inverter-10-000-btu': '/shop/3-lg-dual-inverter-10-000-btu-lw1022ivsm',
        '/shop/4-lg-dual-inverter-12-000-btu': '/shop/4-lg-dual-inverter-12-000-btu-lw1222ivsm',
        '/shop/5-lg-dual-inverter-14-000-btu': '/shop/5-lg-dual-inverter-14-000-btu-lw1522fvsm',
        '/shop/5-lg-dual-inverter-14-000-btu-lw1522ivsm': '/shop/5-lg-dual-inverter-14-000-btu-lw1522fvsm',
        '/shop/6-lg-dual-inverter-18-000-btu': '/shop/6-lg-dual-inverter-18-000-btu-lw1822ivsm',
        '/shop/9-lg-dual-inverter-18-000-btu-lw1822ivsm': '/shop/6-lg-dual-inverter-18-000-btu-lw1822ivsm',
        '/shop/7-lg-dual-inverter-23-500-btu': '/shop/7-lg-dual-inverter-23-500-btu-lw2422ivsm',
        '/shop/10-lg-dual-inverter-23-500-btu-lw2422ivsm': '/shop/7-lg-dual-inverter-23-500-btu-lw2422ivsm',
        '/shop/8-lg-7-600-btu': '/shop/8-lg-7-600-btu-lw8023hrsm',
        '/shop/8-lg-dual-inverter-cool-heat-8-000-btu-lw8023hrsm': '/shop/8-lg-7-600-btu-lw8023hrsm',
        '/shop/9-lg-18-000-btu': '/shop/9-lg-18-000-btu-lw1823hrsm',
        '/shop/10-lg-23-000-btu': '/shop/10-lg-23-000-btu-lw2423hrsm',
        '/shop/11-lg-8-000-btu': '/shop/11-lg-8-000-btu-lw8024rd',
        '/shop/11-lg-standard-8-000-btu-lw8024rd': '/shop/11-lg-8-000-btu-lw8024rd',
        '/shop/12-lg-12-000-btu': '/shop/12-lg-12-000-btu-lw1217ersm1',
        '/shop/13-ge-8-200-btu': '/shop/13-ge-8-200-btu-ajcq08awj',
        '/shop/14-ge-10-000-btu': '/shop/14-ge-10-000-btu-ajcq10awj',
        '/shop/15-ge-12-000-btu': '/shop/15-ge-12-000-btu-ajcq12axxwa',
        '/shop/15-ge-12-000-btu-ajcq12awj': '/shop/15-ge-12-000-btu-ajcq12axxwa',
        '/shop/16-ge-rab26a': '/shop/16-ge-rab26a-wall-casement',
        '/shop/16-ge-26-inch-wall-sleeve-rab26a': '/shop/16-ge-rab26a-wall-casement',
    };
    if (SHORT_SLUG_REDIRECTS[pathLower]) {
        return makePermanentRedirect(SHORT_SLUG_REDIRECTS[pathLower]);
    }

    if (pathLower === '/checkout/success') {
        if (url.searchParams.has('session_id') && !url.searchParams.has('success')) {
            url.searchParams.set('success', 'true');
        }
        return makePermanentRedirect('/checkout');
    }

    // Decommissioned & Consolidated Canonical Routes (301 Permanent Redirects)
    const CONSOLIDATED_REDIRECTS: Record<string, string> = {
        '/ac-diagnostic-service-175-flat-rate': '/window-ac-diagnostic-assessment-oahu',
        '/window-ac-deep-cleaning-chemical-overhaul': '/clean-vs-replace-window-ac',
        '/window_ac_maintenance': '/clean-vs-replace-window-ac',
        '/ac-maintenance-service-contract-oahu': '/seasonal-ac-maintenance-plans-oahu',
        '/hawaii-energy-ac-rebates-oahu': '/hawaii-energy-rebate',
        '/thru-the-wall-ac-replacement-oahu': '/shop/ge-built-in-wall-ac-oahu',
        '/waipahu-ac-warehouse-pickup': '/window-ac-warehouse-pickup-waipahu',
        '/oahu-curbside-ac-delivery': '/window-ac-delivery-service-oahu',
        '/central-ac': '/shop',
        '/mini_split_ac': '/shop',
        '/ductless-mini-split-installation-oahu': '/window-ac-installation',
        '/mini-split-estimate': '/sizing',
        '/mini-split-installation-cost-oahu': '/shop',
        '/mini_split_ac_maintenance': '/ac-cleaning-oahu',
        '/premium-mini-split-deep-cleaning-oahu': '/ac-cleaning-oahu',
        '/mini-split-remote-control-not-working': '/ac-repair-oahu',
        '/window-ac-vs-mini-split-oahu': '/shop/lg-dual-inverter-guide',
        '/window-ac-installation-oahu': '/window-ac-installation',
        '/window ac-window-ac-installation-oahu': '/window-ac-installation',
        '/ac-deep-cleaning-service-oahu': '/ac-cleaning-oahu',
        '/maintenance': '/ac-cleaning-oahu',
        '/ac-repair': '/ac-repair-oahu',
        '/large-room-window-ac-18000-24000-btu': '/shop/large-room-window-ac-oahu',
        '/same-day-window-ac-pickup-oahu': '/window-ac-warehouse-pickup-waipahu',
        '/standard-window-ac-brackets-mounting-oahu': '/ac-brackets-exterior-security-mounting-oahu',
        '/appointment': '/contact',
        '/get-in-touch': '/contact',
        '/locations': '/window-ac-warehouse-pickup-waipahu',
        '/condo-window-ac-installation-honolulu': '/high-rise-condo-ac-rules-honolulu',
        '/mold-ac-cleaning-oahu': '/ac-mold-removal-cleaning-oahu',
        '/ac-smells-musty-oahu': '/ac-smells-musty-mildew-hawaii',
        '/ac-blowing-warm-air-oahu': '/ac-blowing-warm-air-troubleshooting-oahu',
        '/ac-leaking-water-inside-oahu': '/ac-dripping-water-inside-house-repair',
        '/single-wall-home-cooling-oahu': '/single-wall-construction-ac-cooling-hawaii',
        '/115v-vs-230v-window-ac-oahu': '/shop/window-ac-plug-guide',
        '/contact.html': '/contact',
        '/contacts': '/contact',
        '/contact-us': '/contact',
        '/install': '/window-ac-installation',
        '/installation': '/window-ac-installation',
        '/cleaning': '/ac-cleaning-oahu',
        '/clean': '/ac-cleaning-oahu',
        '/repair': '/ac-repair-oahu',
        '/diagnostic': '/ac-repair-oahu',
        '/rebate': '/hawaii-energy-rebate',
        '/rebates': '/hawaii-energy-rebate',
        '/pickup': '/window-ac-warehouse-pickup-waipahu',
        '/warehouse': '/window-ac-warehouse-pickup-waipahu',
        '/delivery': '/window-ac-delivery-service-oahu',
        '/warranty': '/window-ac-warranty-waipahu',
        '/jalousie': '/jalousie-window-ac-installation-oahu',
        '/condo': '/high-rise-condo-ac-rules-honolulu',
        '/services': '/shop',
        '/products': '/shop',
        '/products-and-services': '/shop',
        '/about': '/reviews',
        '/about-us': '/reviews',
        '/pages/about-us': '/reviews',
        '/pages/our-story': '/reviews',
        '/pages/team': '/reviews',
        '/pages/contact': '/contact',
        '/pages/contact-us': '/contact',
        '/testimonials': '/reviews',
        '/customer-reviews': '/reviews',
        '/our-team': '/reviews',
        '/leadership': '/reviews',
        '/staff': '/reviews',
        '/team': '/reviews',
        '/people': '/reviews',
        '/meet-the-team': '/reviews',
        '/assets/specsheets/lg-dual-inverter': '/shop/lg-dual-inverter-guide',
        '/assets/specsheets/lg-universal-fit': '/shop/lg-cool-and-heat-window-ac-hawaii',
        '/null': '/shop',
        '/shop/null': '/shop',
        '/my-account': '/shop',
        '/financing': '/shop',
        '/financing-options': '/shop',
        '/payment-plans': '/shop',
        '/www2affordablehomeac': '/',
        '/window-ac-estimate': '/sizing',
        '/complete-installation-package': '/window-ac-installation',
        '/complete-installation-package-2': '/window-ac-installation',
        '/gallery': '/reviews',
        '/hometest': '/',
        '/embed': '/',
        // Oahu Sub-Neighborhood & Regional Alias 301 Redirects to Canonical City Pages
        '/service-areas/waikiki': '/service-areas/honolulu',
        '/service-areas/ala-moana': '/service-areas/honolulu',
        '/service-areas/kakaako': '/service-areas/honolulu',
        '/service-areas/downtown-honolulu': '/service-areas/honolulu',
        '/service-areas/makakilo': '/service-areas/kapolei',
        '/service-areas/ko-olina': '/service-areas/kapolei',
        '/service-areas/hoopili': '/service-areas/kapolei',
        '/service-areas/royal-kunia': '/service-areas/kunia',
        '/service-areas/wahiawa': '/service-areas/mililani',
        '/service-areas/schofield': '/service-areas/mililani',
        '/service-areas/pearl-harbor': '/service-areas/pearl-city',
        '/service-areas/hickam': '/service-areas/salt-lake',
        '/service-areas/waianae': '/service-areas/kapolei',
        '/service-areas/nanakuli': '/service-areas/kapolei',
        '/service-areas/maili': '/service-areas/kapolei',
        '/service-areas/haleiwa': '/service-areas/mililani',
        '/service-areas/waialua': '/service-areas/mililani',
        '/service-areas/waimanalo': '/service-areas/kailua',
        '/service-areas/hauula': '/service-areas/kaneohe',
        '/service-areas/laie': '/service-areas/kaneohe',
        '/service-areas/kahuku': '/service-areas/kaneohe',
    };
    if (CONSOLIDATED_REDIRECTS[pathLower]) {
        return makePermanentRedirect(CONSOLIDATED_REDIRECTS[pathLower]);
    }
    if (pathLower.startsWith('/pages/')) {
        if (pathLower.includes('contact')) return makePermanentRedirect('/contact');
        if (pathLower.includes('warranty') || pathLower.includes('return')) return makePermanentRedirect('/window-ac-warranty-waipahu');
        if (pathLower.includes('ship') || pathLower.includes('deliver')) return makePermanentRedirect('/window-ac-delivery-service-oahu');
        if (pathLower.includes('rebate')) return makePermanentRedirect('/hawaii-energy-rebate');
        return makePermanentRedirect('/shop');
    }

    // 4a-0. Non-canonical /shop/<mpn-or-partial-slug> -> 301 to canonical /shop/<id>-<slug> WITH query params (?utm_source=chatgpt.com, ?srsltid=, ?gclid=) preserved
    if (pathLower.startsWith('/shop/')) {
        const rest = pathLower.slice('/shop/'.length);
        if (rest && !rest.includes('/')) {
            const resolvedProductSlug = resolveNonCanonicalShopProductSlug(rest);
            if (resolvedProductSlug) {
                return makePermanentRedirect(`/shop/${resolvedProductSlug}`);
            }
        }
    }

    // 4a. Legacy Synthetic AI Feed Spec Sheet URLs -> 301 Redirect to Real Factory Spec Sheet PDFs
    const legacySpecMatch = pathLower.match(/^\/assets\/specs\/spec_product_(\d+)\.pdf$/);
    if (legacySpecMatch) {
        const LEGACY_SPEC_PDF_MAP: Record<string, string> = {
            '1': '/assets/specsheets/lg-dual-inverter%2Bwifi/LW6023IVSM_spec_sheet-1.pdf',
            '2': '/assets/specsheets/lg-dual-inverter%2Bwifi/LW8022IVSM-Spec-Sheet.pdf',
            '3': '/assets/specsheets/lg-dual-inverter%2Bwifi/LW1022IVSM-Spec-Sheet.pdf',
            '4': '/assets/specsheets/lg-dual-inverter%2Bwifi/LW1222IVSM-Spec-Sheet.pdf',
            '5': '/assets/specsheets/lg-dual-inverter%2Bwifi/LW1522FVSM-Spec-Sheet.pdf',
            '6': '/assets/specsheets/lg-dual-inverter%2Bwifi/LW1822IVSM-Spec-Sheet-1.pdf',
            '7': '/assets/specsheets/lg-dual-inverter%2Bwifi/LW2422IVSM-Spec-Sheet-1.pdf',
            '8': '/assets/specsheets/lg-universal-fit%2Bwifi/LW8023HRSM_spec_sheet.pdf',
            '9': '/assets/specsheets/lg-universal-fit%2Bwifi/LW1823HRSM_spec_sheet.pdf',
            '10': '/assets/specsheets/lg-universal-fit%2Bwifi/LW2423HRSM_spec_sheet.pdf',
            '11': '/assets/specsheets/lg-base/LW8024RD-Spec-Sheet.pdf',
            '12': '/assets/specsheets/lg-base/LW1217ERSM1-Spec-Sheet.pdf',
            '13': '/assets/specsheets/ge/GE-AJCQ08AWJ-spec-sheet.pdf',
            '14': '/assets/specsheets/ge/GE-AJCQ10AWJ-spec-sheet.pdf',
            '15': '/assets/specsheets/ge/GE-AJCQ12AXXWA-spec-sheet.pdf',
            '16': '/assets/specsheets/ge/GE-RAB26A-spec-sheet.pdf',
        };
        return makePermanentRedirect(LEGACY_SPEC_PDF_MAP[legacySpecMatch[1]] || '/shop');
    }

    // 4b. Legacy WordPress Product Spec Sheet PDFs & Model/Gallery Images -> 301 Redirect to Matching Canonical PDPs & Shop
    if (pathLower.startsWith('/wp-content/uploads/')) {
        if (pathLower.includes('lw2422') || pathLower.includes('lw2217') || pathLower.includes('2423') || pathLower.includes('24k-windowac')) {
            return makePermanentRedirect('/shop/7-lg-dual-inverter-23-500-btu-lw2422ivsm');
        }
        if (pathLower.includes('lw1823')) {
            return makePermanentRedirect('/shop/9-lg-18-000-btu-lw1823hrsm');
        }
        if (pathLower.includes('lw1822') || pathLower.includes('1823') || pathLower.includes('18k-windowac')) {
            return makePermanentRedirect('/shop/6-lg-dual-inverter-18-000-btu-lw1822ivsm');
        }
        if (pathLower.includes('lw1522') || pathLower.includes('14k-windowac')) {
            return makePermanentRedirect('/shop/5-lg-dual-inverter-14-000-btu-lw1522fvsm');
        }
        if (pathLower.includes('lw1222')) {
            return makePermanentRedirect('/shop/4-lg-dual-inverter-12-000-btu-lw1222ivsm');
        }
        if (pathLower.includes('lw1217')) {
            return makePermanentRedirect('/shop/12-lg-12-000-btu-lw1217ersm1');
        }
        if (pathLower.includes('lw1022') || pathLower.includes('10k-windowac')) {
            return makePermanentRedirect('/shop/3-lg-dual-inverter-10-000-btu-lw1022ivsm');
        }
        if (pathLower.includes('lw8023')) {
            return makePermanentRedirect('/shop/8-lg-7-600-btu-lw8023hrsm');
        }
        if (pathLower.includes('lw8022') || pathLower.includes('lw8021')) {
            return makePermanentRedirect('/shop/2-lg-dual-inverter-8-000-btu-lw8022ivsm');
        }
        if (pathLower.includes('lw8024')) {
            return makePermanentRedirect('/shop/11-lg-8-000-btu-lw8024rd');
        }
        if (pathLower.includes('lw6023') || pathLower.includes('lw6017')) {
            return makePermanentRedirect('/shop/1-lg-dual-inverter-6-000-btu-lw6023ivsm');
        }
        if (pathLower.includes('ajcq12')) {
            return makePermanentRedirect('/shop/15-ge-12-000-btu-ajcq12axxwa');
        }
        if (pathLower.includes('ajcq10')) {
            return makePermanentRedirect('/shop/14-ge-10-000-btu-ajcq10awj');
        }
        if (pathLower.includes('ajcq08')) {
            return makePermanentRedirect('/shop/13-ge-8-200-btu-ajcq08awj');
        }
        if (pathLower.includes('rab26') || pathLower.includes('wallcase')) {
            return makePermanentRedirect('/shop/16-ge-rab26a-wall-casement');
        }
        if (pathLower.includes('ge_series') || pathLower.includes('-ttw-')) {
            return makePermanentRedirect('/shop/ge-built-in-wall-ac-oahu');
        }
        if (pathLower.includes('installation-kit')) {
            return makePermanentRedirect('/window-ac-installation');
        }
        if (pathLower.includes('filter-check')) {
            return makePermanentRedirect('/clean-air-filter-replacement-hawaii');
        }
        if (pathLower.includes('favicon')) {
            return makePermanentRedirect('/icon-192.png');
        }
        if (pathLower.endsWith('.pdf')) {
            return makePermanentRedirect('/shop');
        }
        if (/\.(?:avif|webp|jpe?g|png)$/i.test(pathLower)) {
            return makePermanentRedirect('/shop');
        }
    }

    // 5. Legacy Route Detection & Decommissioning
    const deadDebrisPrefixes = [
        '/wp-content/',
        '/wp-admin',
        '/wp-login.php',
        '/wp-json/',
        '/xmlrpc.php',
        '/author/',
        '/element_category/',
        '/fusion_tb_category/',
        '/media/',
    ];

    if (deadDebrisPrefixes.some(prefix => pathLower.startsWith(prefix))) {
        return new NextResponse(
            '<!DOCTYPE html><html><head><title>410 Gone</title><meta name="robots" content="noindex, nofollow"/></head><body><h1>410 - Resource Permanently Removed</h1><p>This legacy URL has been permanently removed.</p><p><a href="/">Return to Affordable Home A/C</a></p></body></html>',
            {
                status: 410,
                statusText: 'Gone',
                headers: {
                    'Content-Type': 'text/html; charset=utf-8',
                    'Cache-Control': 'public, max-age=31536000, immutable',
                    'X-Robots-Tag': 'noindex, nofollow',
                }
            }
        );
    }

    if (pathLower.startsWith('/catalogsearch')) {
        return makePermanentRedirect('/shop');
    }
    if (pathLower.startsWith('/project-category')) {
        return makePermanentRedirect('/reviews');
    }

    const legacyPrefixes = [
        '/product/',
        '/product-category/',
        '/product-tag/',
        '/contact-us',
        '/why-buy-lg',
        '/cart',
        '/installations',
        '/make-an-appointment',
        '/cleaning-and-maintenance',
    ];

    const isLegacy = legacyPrefixes.some(prefix => pathLower === prefix.replace(/\/$/, '') || pathLower.startsWith(prefix));

    if (isLegacy) {
        let destination = '/shop';

        // High-Intent add-to-cart parameter detection
        const addToCartId = url.searchParams.get('add-to-cart');
        if (addToCartId && LEGACY_ID_TO_SLUG[addToCartId]) {
            const targetSlug = LEGACY_ID_TO_SLUG[addToCartId];
            destination = targetSlug.startsWith('oahu-') ? `/shop/${targetSlug}` : `/shop/${targetSlug}`;
            return makePermanentRedirect(destination);
        }

        // Specific legacy page mappings
        if (pathLower === '/why-buy-lg') {
            return makePermanentRedirect('/shop/lg-dual-inverter-guide');
        }
        if (pathLower === '/make-an-appointment' || pathLower === '/contact-us') {
            return makePermanentRedirect('/contact');
        }
        if (pathLower === '/cleaning-and-maintenance') {
            return makePermanentRedirect('/ac-cleaning-oahu');
        }
        if (pathLower === '/cart') {
            return makePermanentRedirect('/shop');
        }
        if (pathLower === '/installations') {
            return makePermanentRedirect('/window-ac-installation');
        }

        // Product URLs: /product/...
        if (pathLower.startsWith('/product/')) {
            const productSlug = pathLower.replace('/product/', '');
            if (productSlug.includes('rab26') || productSlug.includes('wall-sleeve')) {
                destination = '/shop/16-ge-rab26a-wall-casement';
            } else if (productSlug.includes('ajcq12')) {
                destination = '/shop/15-ge-12-000-btu-ajcq12axxwa';
            } else if (productSlug.includes('ajcq10')) {
                destination = '/shop/14-ge-10-000-btu-ajcq10awj';
            } else if (productSlug.includes('ajcq08')) {
                destination = '/shop/13-ge-8-200-btu-ajcq08awj';
            } else if (productSlug.includes('2421') || productSlug.includes('23000') || productSlug.includes('23500') || productSlug.includes('2422') || productSlug.includes('2423')) {
                destination = '/shop/7-lg-dual-inverter-23-500-btu-lw2422ivsm';
            } else if (productSlug.includes('1823')) {
                destination = '/shop/9-lg-18-000-btu-lw1823hrsm';
            } else if (productSlug.includes('1822') || productSlug.includes('18000')) {
                destination = '/shop/6-lg-dual-inverter-18-000-btu-lw1822ivsm';
            } else if (productSlug.includes('1522') || productSlug.includes('14000')) {
                destination = '/shop/5-lg-dual-inverter-14-000-btu-lw1522fvsm';
            } else if (productSlug.includes('1217')) {
                destination = '/shop/12-lg-12-000-btu-lw1217ersm1';
            } else if (productSlug.includes('1222') || productSlug.includes('12000')) {
                destination = '/shop/4-lg-dual-inverter-12-000-btu-lw1222ivsm';
            } else if (productSlug.includes('1022') || productSlug.includes('10000')) {
                destination = '/shop/3-lg-dual-inverter-10-000-btu-lw1022ivsm';
            } else if (productSlug.includes('8024')) {
                destination = '/shop/11-lg-8-000-btu-lw8024rd';
            } else if (productSlug.includes('8023') || productSlug.includes('7500') || productSlug.includes('7600')) {
                destination = '/shop/8-lg-7-600-btu-lw8023hrsm';
            } else if (productSlug.includes('8022') || productSlug.includes('8021')) {
                destination = '/shop/2-lg-dual-inverter-8-000-btu-lw8022ivsm';
            } else if (productSlug.includes('8000')) {
                destination = '/shop/lg-dual-inverter-8000-btu-oahu';
            } else if (productSlug.includes('6023') || productSlug.includes('6000')) {
                destination = '/shop/1-lg-dual-inverter-6-000-btu-lw6023ivsm';
            } else {
                destination = '/shop';
            }
            return makePermanentRedirect(destination);
        }

        // Product Tag URLs: /product-tag/...
        if (pathLower.startsWith('/product-tag/')) {
            const tag = pathLower.replace('/product-tag/', '').split('/')[0];
            if (['18000', '23000', '23500', '24000'].includes(tag)) {
                destination = '/shop/large-room-window-ac-oahu';
            } else if (tag === '6000') {
                destination = '/shop/1-lg-dual-inverter-6-000-btu-lw6023ivsm';
            } else if (tag === '7500' || tag === '7600') {
                destination = '/shop/8-lg-7-600-btu-lw8023hrsm';
            } else if (tag === '8000') {
                destination = '/shop/lg-dual-inverter-8000-btu-oahu';
            } else if (tag === '10000') {
                destination = '/shop/3-lg-dual-inverter-10-000-btu-lw1022ivsm';
            } else if (tag === '12000') {
                destination = '/shop/4-lg-dual-inverter-12-000-btu-lw1222ivsm';
            } else if (tag === '14000' || tag === '15000') {
                destination = '/shop/5-lg-dual-inverter-14-000-btu-lw1522fvsm';
            } else if (['dual-inverter', 'btu', 'wifi'].includes(tag)) {
                destination = '/shop/lg-dual-inverter-guide';
            } else if (tag === 'lg') {
                destination = '/shop/in-stock-lg-window-ac-oahu';
            } else if (tag === 'ge' || tag === 'wall' || tag === 'built-in') {
                destination = '/shop/ge-built-in-wall-ac-oahu';
            } else if (tag === 'universal-fit') {
                destination = '/shop/oahu-window-ac-warehouse';
            } else {
                destination = '/shop';
            }
            return makePermanentRedirect(destination);
        }

        // Product Category URLs: /product-category/...
        if (pathLower.startsWith('/product-category/')) {
            const cat = pathLower.replace('/product-category/', '');
            if (cat.includes('dual-inverter-wifi') || cat.includes('wifi-enabled') || cat.includes('dual-inverter')) {
                destination = '/shop/lg-dual-inverter-guide';
            } else if (cat.includes('universal-fit') || cat.includes('cool-and-heat') || cat.includes('heat')) {
                destination = '/shop/lg-cool-and-heat-window-ac-hawaii';
            } else if (cat.includes('base') || cat.includes('standard')) {
                destination = '/shop/lg-standard-budget-window-ac-oahu';
            } else if (cat.includes('ge') || cat.includes('wall')) {
                destination = '/shop/ge-built-in-wall-ac-oahu';
            } else if (cat === 'lg' || cat.startsWith('lg/')) {
                destination = '/shop/in-stock-lg-window-ac-oahu';
            } else {
                destination = '/shop';
            }
            return makePermanentRedirect(destination);
        }

        // Service / Maintenance fallbacks
        if (pathLower.includes('repair')) {
            destination = '/ac-repair-oahu';
            return makePermanentRedirect(destination);
        }
        if (pathLower.includes('cleaning') || pathLower.includes('maintenance')) {
            destination = '/ac-cleaning-oahu';
            return makePermanentRedirect(destination);
        }

        // General WordPress debris: /wp-content/, /author/, etc.
        return makePermanentRedirect('/service-areas');
    }

    // 6. Trailing, Backslash, Duplicate Slash & Uppercase Canonicalization for Valid Static/Dynamic Pages
    // (e.g. //checkout -> /checkout, /shop/ -> /shop, /Shop?srsltid=... -> /shop?srsltid=...)
    const hasUppercasePagePath = cleanPath !== pathLower && !pathLower.startsWith('/assets/');
    if (hasBackslashes || hasTrailingSlash || hasDuplicateSlashes || hasUppercasePagePath) {
        return makePermanentRedirect(pathLower || '/');
    }

    // 7. Prune WooCommerce Bloat Params on Otherwise Valid Pages
    if (WOOCOMMERCE_BLOAT_PARAMS.some(param => url.searchParams.has(param))) {
        return makePermanentRedirect(pathLower || '/');
    }

    const response = NextResponse.next();

    // 8. X-Robots-Tag: noindex for Internal/Secure Routes, Parameterized Filter/Prefill URLs & All Staging Traffic
    // (Note: srsltid, gclid, gbraid, wbraid, fbclid, msclkid & utm_* remain indexable so Google Merchant StoreBot & AdsBot validate <link rel="canonical"> cleanly)
    const host = request.headers.get('host') || '';
    const isStagingHost = host.includes('staging') || host.includes('localhost');
    const noIndexPaths = [
        '/admin',
        '/checkout',
        '/create-checkout-session',
        '/maintenance',
        '/dev-os',
    ];
    const noIndexParams = [
        'q',
        'category',
        'capacity',
        'voltage',
        'mount',
        'sort',
        'service',
        'model',
        'notes',
        'city',
        'unit',
        'tier',
        'btu',
        'window',
        'symptom',
        'sku',
        'items',
        'qty',
        'pid',
        'canceled',
        'cancelled',
        'success',
        'session_id',
        'fulfillment',
        'release_hold',
        'preorder_confirmed',
        'preorder_cancelled',
        'preorder_settled',
        'preorder_balance_pending',
        'ab',
        '_t',
        '_rsc',
    ];
    const isPrivateRoute = noIndexPaths.some(path => pathLower === path || pathLower.startsWith(`${path}/`));
    const hasAbParam = Array.from(url.searchParams.keys()).some(k => k === 'ab' || k.startsWith('ab_'));
    const hasNoIndexParam = hasAbParam || noIndexParams.some(param => url.searchParams.has(param));

    if (isStagingHost || isPrivateRoute) {
        response.headers.set('X-Robots-Tag', 'noindex, nofollow');
    } else if (hasNoIndexParam) {
        response.headers.set('X-Robots-Tag', 'noindex, follow');
    }

    // 9. Conditional HTTP Caching Protocol (Zero-Cache for Admin/Checkout/Staging/Transactional Params; Immutable 1yr for Static Assets; Short Revalidation for Live Inventory; Long SWR for Static Guides)
    const transactionalParams = [
        'sku',
        'items',
        'qty',
        'pid',
        'fulfillment',
        'canceled',
        'cancelled',
        'success',
        'session_id',
        'release_hold',
        'preorder_confirmed',
        'preorder_cancelled',
        'preorder_settled',
        'preorder_balance_pending',
        'ab',
    ];
    const hasTransactionalParam = hasAbParam || transactionalParams.some(param => url.searchParams.has(param));
    const isShopInventoryRoute = pathLower === '/shop' || pathLower.startsWith('/shop/');
    const isLiveInventoryRoute = pathLower === '/';
    if (pathLower.startsWith('/assets/')) {
        response.headers.set('Cache-Control', 'public, max-age=31536000, immutable');
    } else if (isPrivateRoute || isStagingHost || hasTransactionalParam) {
        response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
        response.headers.set('Pragma', 'no-cache');
        response.headers.set('Expires', '0');
    } else if (isShopInventoryRoute) {
        response.headers.set('Cache-Control', 'private, no-cache, no-store, max-age=0, must-revalidate');
    } else if (isLiveInventoryRoute) {
        response.headers.set('Cache-Control', 'public, max-age=0, s-maxage=15, stale-while-revalidate=60');
    } else {
        response.headers.set('Cache-Control', 'public, max-age=0, s-maxage=300, stale-while-revalidate=600');
    }

    return response;
}

export const config = {
    matcher: [
        '/assets/specs/:path*',
        '/assets/specsheets/lg-dual-inverter',
        '/assets/specsheets/lg-universal-fit',
        '/assets/minisplitacphotos/:path*',
        '/assets/yelpphotos/:path*',
        /*
         * Match all request paths except for the ones starting with:
         * - api (API routes)
         * - assets (static public fonts, SVGs, WebP photos, PDFs)
         * - .well-known (Chrome SERP traffic-advice & standard well-known manifests)
         * - _next/static (static files)
         * - _next/image (image optimization files)
         * - favicon.ico, sitemap.xml, robots.txt, XML feeds (static/feed files)
         */
        '/((?!api|assets|\\.well-known|_next/static|_next/image|favicon\\.ico|favicon-48x48\\.png|favicon-96x96\\.png|icon\\.png|icon-192\\.png|icon-512\\.png|apple-touch-icon\\.png|manifest\\.json|sitemap\\.xml|sitemap_index\\.xml|sitemap-index\\.xml|sitemap_products_1\\.xml|robots\\.txt|llms\\.txt|llms-full\\.txt|openai-product-feed\\.json|openai-product-feed\\.jsonl|ai-catalog\\.json|products\\.json|merchant-feed\\.xml|product-reviews-feed\\.xml).*)',
    ],
};
