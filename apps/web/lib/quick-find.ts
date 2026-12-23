import { INITIAL_CATALOG_PRODUCTS } from '@/lib/catalog-seed';
import { generateProductSlug, isCampaignActive } from '@/lib/utils';
import { Product } from '@/types/inventory';

export const QUALIFYING_REBATE_IDS = new Set<number>([1, 2, 3, 4, 5, 6, 7, 15]);

export interface QuickFindProductHit {
    id: number;
    name: string;
    mpn: string;
    btu: number;
    activePrice: number;
    basePrice: number;
    isPromo: boolean;
    stock: number;
    voltage: string;
    rebateEligible: boolean;
    href: string;
    imageUrl: string;
}

export interface QuickFindGuideHit {
    title: string;
    subtitle: string;
    href: string;
    badge?: string;
    keywords: string[];
}

export interface QuickFindCityHit {
    name: string;
    slug: string;
    href: string;
}

export interface QuickFindResults {
    products: QuickFindProductHit[];
    guides: QuickFindGuideHit[];
    cities: QuickFindCityHit[];
    totalHits: number;
}

export const DEFAULT_QUICK_FIND_SHORTCUTS: Array<{ label: string; sub: string; href: string }> = [
    { label: 'BTU Room Sizer', sub: 'Instant Oahu sizing', href: '/sizing' },
    { label: 'All In-Stock Units', sub: 'LG & GE $395–$1,200', href: '/shop' },
    { label: '26" Wall Sleeves', sub: 'GE built-in condo fit', href: '/shop/ge-built-in-wall-ac-oahu' },
    { label: '$45 Rebate Models', sub: 'Hawaii Energy eligible', href: '/shop#rebate' },
    { label: 'Window AC Cleaning', sub: 'Coil & mold care ($0 est.)', href: '/ac-cleaning-oahu' },
    { label: 'AC Installation', sub: 'Jalousie & slider ($0 est.)', href: '/window-ac-installation' },
];

const QUICK_FIND_GUIDES: QuickFindGuideHit[] = [
    {
        title: 'Window AC BTU Calculator',
        subtitle: 'Single-wall Hawaii room sizing & live match',
        href: '/sizing',
        badge: 'Tool',
        keywords: ['btu', 'size', 'sizing', 'calculator', 'sq ft', 'sqft', 'square', 'room', 'bedroom', 'living room', 'match'],
    },
    {
        title: '26" Thru-the-Wall Condo Guide (GE)',
        subtitle: 'Fits RAB26A & condo wall sleeves ($1,000–$1,200)',
        href: '/shop/ge-built-in-wall-ac-oahu',
        badge: '26" Wall',
        keywords: ['26', '26"', 'wall', 'sleeve', 'built-in', 'builtin', 'thru', 'through', 'condo', 'rab26a', 'ge', 'ajcq'],
    },
    {
        title: '230V / 208V NEMA 6-15 & 6-20 Guide',
        subtitle: 'High-capacity 18k–23.5k outlet & plug specs',
        href: '/230v-window-ac-outlet-nema-6-15-6-20-oahu',
        badge: '230V',
        keywords: ['230', '230v', '208', '208v', '220', '220v', 'nema', '6-15', '6-20', 'outlet', 'plug', 'dedicated', 'volt'],
    },
    {
        title: 'Small Room 6k–8k BTU Guide',
        subtitle: 'Quiet 115V bedroom units from $395',
        href: '/small-room-window-ac-6000-8000-btu',
        badge: '115V',
        keywords: ['small', 'bedroom', 'office', '6k', '6000', '8k', '8000', 'quiet', 'budget', 'cheap', '395', '560'],
    },
    {
        title: '115V Standard Plug Window ACs',
        subtitle: 'No rewiring needed • 6k to 14k BTU max 115V',
        href: '/low-voltage-window-ac-115v-oahu',
        badge: '115V',
        keywords: ['115', '115v', '110', '110v', '120', '120v', 'standard', 'plug', '5-15', 'regular outlet', 'no rewiring'],
    },
    {
        title: '$45 Hawaii Energy Rebate Lineup',
        subtitle: 'Qualifying LG Dual Inverters & GE AJCQ12AXXWA',
        href: '/shop#rebate',
        badge: '$45',
        keywords: ['rebate', '$45', '45', 'hawaii energy', 'heco', 'energy star', 'inverter', 'savings'],
    },
    {
        title: 'Window AC Deep Cleaning Oahu',
        subtitle: 'Mold, odor, coil & pan sanitization ($0 est.)',
        href: '/ac-cleaning-oahu',
        badge: 'Service',
        keywords: ['clean', 'cleaning', 'mold', 'musty', 'smell', 'odor', 'dirty', 'coil', 'sanitize', 'maintenance', 'service'],
    },
    {
        title: 'Window AC Installation ($0 Est.)',
        subtitle: 'Standard slider, jalousie & 26" wall sleeve',
        href: '/window-ac-installation',
        badge: 'Install',
        keywords: ['install', 'installation', 'mount', 'bracket', 'sleeve', 'estimate', 'quote', 'replace', 'replacement'],
    },
    {
        title: 'Jalousie Window AC Installation',
        subtitle: 'Custom glass louver brackets & sealing',
        href: '/jalousie-window-ac-installation-oahu',
        badge: 'Jalousie',
        keywords: ['jalousie', 'louver', 'louvers', 'glass', 'slat', 'custom', 'bracket', 'install'],
    },
    {
        title: 'Clean vs. Replace Calculator',
        subtitle: 'Compare repair/cleaning vs. new Dual Inverter',
        href: '/clean-vs-replace-window-ac',
        badge: 'Compare',
        keywords: ['clean vs replace', 'replace', 'old', 'worth it', 'heco', 'bill', 'compare', 'upgrade'],
    },
    {
        title: 'Blowing Warm Air Troubleshooting',
        subtitle: 'Why your window AC runs but won’t cool',
        href: '/ac-blowing-warm-air-troubleshooting-oahu',
        badge: 'Symptom',
        keywords: ['warm', 'hot', 'not cooling', 'no cold', 'blowing warm', 'warm air', 'air', 'troubleshoot', 'repair'],
    },
    {
        title: 'AC Dripping Water Inside Repair',
        subtitle: 'Clogged drain pan, tilt angle & leak fixes',
        href: '/ac-dripping-water-inside-house-repair',
        badge: 'Symptom',
        keywords: ['drip', 'dripping', 'water', 'leak', 'leaking', 'drain', 'inside', 'pan', 'wet', 'repair'],
    },
    {
        title: 'AC Freezing Up / Ice on Coils',
        subtitle: 'Airflow restriction & frosted evaporator help',
        href: '/ac-freezing-up-ice-on-coils-hawaii',
        badge: 'Symptom',
        keywords: ['ice', 'frozen', 'freezing', 'frost', 'coil', 'coils', 'iced', 'repair'],
    },
    {
        title: 'AC Tripping Breaker / LCDI Reset',
        subtitle: 'Overloaded 15A circuit & electrical safety',
        href: '/ac-keeps-tripping-breaker-hawaii',
        badge: 'Symptom',
        keywords: ['trip', 'tripping', 'breaker', 'lcdi', 'reset', 'power', 'shut off', 'electrical', 'spark'],
    },
    {
        title: 'Blinking Light & CH Error Codes',
        subtitle: 'Filter light, LG CH codes & flashing panels',
        href: '/blinking-light-error-codes-ac-repair',
        badge: 'Symptom',
        keywords: ['blink', 'blinking', 'flash', 'flashing', 'light', 'error', 'code', 'ch', 'ch05', 'ch10', 'filter'],
    },
    {
        title: 'Window AC Repair & Diagnostics',
        subtitle: 'Honest $0 repair vs. replacement assessment',
        href: '/ac-repair-oahu',
        badge: 'Repair',
        keywords: ['repair', 'fix', 'broken', 'noise', 'noisy', 'loud', 'rattle', 'dead', 'diagnostic', 'troubleshoot'],
    },
];

export const OAHU_QUICK_FIND_CITIES: QuickFindCityHit[] = [
    { name: 'Aiea', slug: 'aiea', href: '/service-areas/aiea' },
    { name: 'Aina Haina', slug: 'aina-haina', href: '/service-areas/aina-haina' },
    { name: 'Ewa Beach', slug: 'ewa-beach', href: '/service-areas/ewa-beach' },
    { name: 'Hawaii Kai', slug: 'hawaii-kai', href: '/service-areas/hawaii-kai' },
    { name: 'Honolulu', slug: 'honolulu', href: '/service-areas/honolulu' },
    { name: 'Kahala', slug: 'kahala', href: '/service-areas/kahala' },
    { name: 'Kahaluu', slug: 'kahaluu', href: '/service-areas/kahaluu' },
    { name: 'Kailua', slug: 'kailua', href: '/service-areas/kailua' },
    { name: 'Kaimuki', slug: 'kaimuki', href: '/service-areas/kaimuki' },
    { name: 'Kalihi', slug: 'kalihi', href: '/service-areas/kalihi' },
    { name: 'Kaneohe', slug: 'kaneohe', href: '/service-areas/kaneohe' },
    { name: 'Kapolei', slug: 'kapolei', href: '/service-areas/kapolei' },
    { name: 'Kunia', slug: 'kunia', href: '/service-areas/kunia' },
    { name: 'Makiki', slug: 'makiki', href: '/service-areas/makiki' },
    { name: 'Manoa', slug: 'manoa', href: '/service-areas/manoa' },
    { name: 'McCully', slug: 'mccully', href: '/service-areas/mccully' },
    { name: 'Mililani', slug: 'mililani', href: '/service-areas/mililani' },
    { name: 'Pearl City', slug: 'pearl-city', href: '/service-areas/pearl-city' },
    { name: 'Salt Lake', slug: 'salt-lake', href: '/service-areas/salt-lake' },
    { name: 'Waikele', slug: 'waikele', href: '/service-areas/waikele' },
    { name: 'Waipahu', slug: 'waipahu', href: '/service-areas/waipahu' },
    { name: 'Waipio Gentry', slug: 'waipio-gentry', href: '/service-areas/waipio-gentry' },
];

export function hasValidPromoPrice(price?: number | null, promoPrice?: number | null): boolean {
    return (
        typeof promoPrice === 'number' &&
        promoPrice > 0 &&
        typeof price === 'number' &&
        price > 0 &&
        promoPrice < price
    );
}

function normalizeTokenQuery(raw: string): string {
    return raw.toLowerCase().replace(/[“”"]/g, ' ').replace(/[^\w\s$+-]/g, ' ').replace(/\s+/g, ' ').trim();
}

function buildProductSearchText(p: Product): { text: string; btuAliases: string[] } {
    const btu = Number(p.btu || 0);
    const btuAliases: string[] = [];
    if (btu >= 1000) {
        const kExact = btu / 1000;
        btuAliases.push(`${btu}`, `${Math.round(kExact)}k`, `${kExact}k`);
        if (btu === 23500) btuAliases.push('24k', '24000');
        if (btu === 14000) btuAliases.push('15k', '15000');
        if (btu === 7600) btuAliases.push('8k', '8000');
        if (btu === 8200) btuAliases.push('8k', '8000');
    }
    const isRebate = QUALIFYING_REBATE_IDS.has(p.id);
    const extraTags: string[] = [];
    if (p.id >= 1 && p.id <= 7) extraTags.push('dual inverter', 'energy star', 'quiet', '44db', 'thinq', 'wifi');
    if (p.id >= 8 && p.id <= 10) extraTags.push('cool and heat', 'heat', 'universal fit', 'wall', 'sleeve');
    if (p.id >= 11 && p.id <= 12) extraTags.push('standard', 'budget', 'cheap', 'value');
    if (p.id >= 13 && p.id <= 15) extraTags.push('26', '26 inch', 'wall sleeve', 'built-in', 'thru-the-wall', 'condo', 'rab26a', 'ge');
    if (p.id === 15) extraTags.push('r-32', 'r32', 'variable speed', 'inverter', 'quiet');
    if (p.id === 16) extraTags.push('sleeve', 'casement', '26', '26 inch', 'condo', 'wall', 'ge', 'rab26a', 'grille');
    if (isRebate) extraTags.push('rebate', '$45', '45', 'hawaii energy', 'heco');
    if ((p.voltage || '').includes('115')) extraTags.push('115v', '110v', '120v', 'standard plug', 'regular outlet');
    if ((p.voltage || '').includes('230') || (p.voltage || '').includes('208')) extraTags.push('230v', '208v', '220v', 'nema');
    if (btu > 0 && btu <= 8200) extraTags.push('bedroom', 'small room', 'office', '150', '200', '250');
    if (btu >= 10000 && btu <= 12000) extraTags.push('master', 'condo', 'studio', '300', '350', '400', '500');
    if (btu >= 14000) extraTags.push('living room', 'large room', 'open', '600', '700', '800', '1000');

    const text = normalizeTokenQuery(
        [
            p.name,
            p.key_spec,
            p.subcategory,
            p.voltage,
            p.coverage,
            p.coverage_aham,
            p.coverage_oahu,
            p.performance_specs,
            p.chassis_type,
            btuAliases.join(' '),
            extraTags.join(' '),
        ]
            .filter(Boolean)
            .join(' ')
    );
    return { text, btuAliases };
}

export function searchQuickFind(rawQuery: string, liveProducts?: Product[]): QuickFindResults {
    const clean = normalizeTokenQuery(rawQuery || '');
    if (!clean) {
        return { products: [], guides: [], cities: [], totalHits: 0 };
    }

    const tokens = clean.split(' ').filter(Boolean);
    const catalog = Array.isArray(liveProducts) && liveProducts.length > 0 ? liveProducts : INITIAL_CATALOG_PRODUCTS;
    const campaignOn = isCampaignActive();

    const scoredProducts: Array<{ score: number; hit: QuickFindProductHit }> = [];
    for (const p of catalog) {
        const { text, btuAliases } = buildProductSearchText(p);
        const mpn = String(p.key_spec || '').toUpperCase();
        const mpnLower = mpn.toLowerCase();
        const allMatch = tokens.every((tok) => {
            if (tok === 'rebate' || tok === '$45' || tok === '45') {
                return QUALIFYING_REBATE_IDS.has(p.id);
            }
            return text.includes(tok);
        });
        if (!allMatch) continue;

        const sellable =
            typeof (p as any).sellable_stock === 'number'
                ? Math.max(0, Number((p as any).sellable_stock))
                : Math.max(0, Number(p.stock ?? 0));
        const isPromo = campaignOn && hasValidPromoPrice(p.price, p.promo_price);
        const activePrice = isPromo ? Number(p.promo_price) : Number(p.price);

        let score = sellable > 0 ? 100 : 10;
        if (mpnLower && (mpnLower === clean || mpnLower.includes(clean))) score += 80;
        if (btuAliases.some((a) => a === clean || tokens.includes(a))) score += 40;
        if (clean.includes('rebate') && QUALIFYING_REBATE_IDS.has(p.id)) score += 35;
        if (p.name.toLowerCase().includes(clean)) score += 25;

        scoredProducts.push({
            score,
            hit: {
                id: p.id,
                name: p.name,
                mpn: mpn || `SKU-${p.id}`,
                btu: Number(p.btu || 0),
                activePrice,
                basePrice: Number(p.price || 0),
                isPromo,
                stock: sellable,
                voltage: p.voltage || '115V',
                rebateEligible: QUALIFYING_REBATE_IDS.has(p.id),
                href: `/shop/${generateProductSlug(p.id, p.name)}`,
                imageUrl:
                    p.image_url ||
                    '/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp',
            },
        });
    }

    scoredProducts.sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return a.hit.activePrice - b.hit.activePrice;
    });

    const scoredGuides: Array<{ score: number; hit: QuickFindGuideHit }> = [];
    for (const g of QUICK_FIND_GUIDES) {
        const hay = normalizeTokenQuery(`${g.title} ${g.subtitle} ${g.keywords.join(' ')}`);
        const allMatch = tokens.every((tok) => hay.includes(tok));
        const anyStrong = !allMatch && tokens.length >= 2 && tokens.filter((tok) => tok.length >= 3 && hay.includes(tok)).length >= Math.ceil(tokens.length * 0.6);
        if (!allMatch && !anyStrong) continue;

        let score = allMatch ? 50 : 20;
        if (normalizeTokenQuery(g.title).includes(clean)) score += 40;
        if (g.keywords.some((k) => normalizeTokenQuery(k) === clean)) score += 30;
        scoredGuides.push({ score, hit: g });
    }
    scoredGuides.sort((a, b) => b.score - a.score);

    const matchedCities = OAHU_QUICK_FIND_CITIES.filter((c) => {
        const hay = `${c.name.toLowerCase()} ${c.slug.replace(/-/g, ' ')}`;
        return tokens.every((tok) => hay.includes(tok));
    }).slice(0, 4);

    const products = scoredProducts.slice(0, 6).map((x) => x.hit);
    const guides = scoredGuides.slice(0, 5).map((x) => x.hit);
    return {
        products,
        guides,
        cities: matchedCities,
        totalHits: products.length + guides.length + matchedCities.length,
    };
}
