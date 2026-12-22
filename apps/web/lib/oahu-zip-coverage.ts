export type OahuZipCoverageStatus =
    | 'covered_delivery'
    | 'pickup_only_oahu'
    | 'neighbor_island'
    | 'mainland'
    | 'incomplete';

export interface OahuZipCoverageResult {
    zip: string;
    status: OahuZipCoverageStatus;
    town: string;
    headline: string;
    detail: string;
    allowDeliveryCheckout: boolean;
}

const COVERED_OAHU_DELIVERY_ZIPS: Record<string, { town: string; advisory?: string }> = {
    '96701': { town: 'Aiea' },
    '96706': { town: 'Ewa Beach' },
    '96707': { town: 'Kapolei' },
    '96709': { town: 'Kapolei' },
    '96734': { town: 'Kailua' },
    '96744': {
        town: 'Kaneohe',
        advisory: 'Kaneohe residential addresses covered ($50); north of Heeia / Kahaluu uses Free Waipahu Pickup ($0).',
    },
    '96759': { town: 'Kunia' },
    '96782': { town: 'Pearl City' },
    '96786': { town: 'Wahiawa / Kunia' },
    '96789': { town: 'Mililani' },
    '96797': { town: 'Waipahu / Waikele / Waipio' },
    '96813': { town: 'Honolulu (Downtown / Kakaako)' },
    '96814': { town: 'Honolulu (Ala Moana / Makiki)' },
    '96816': { town: 'Honolulu (Kaimuki / Kahala)' },
    '96817': { town: 'Honolulu (Nuuanu / Liliha)' },
    '96818': { town: 'Honolulu (Salt Lake / Aliamanu)' },
    '96819': { town: 'Honolulu (Kalihi / Moanalua)' },
    '96821': { town: 'Honolulu (Aina Haina / East Honolulu)' },
    '96822': { town: 'Honolulu (Manoa / Makiki)' },
    '96825': { town: 'Hawaii Kai' },
    '96826': { town: 'Honolulu (McCully / Moiliili)' },
    '96853': { town: 'JBPHH Hickam', advisory: 'Base gate / residential curbside handoff coordinated by phone.' },
    '96857': { town: 'Schofield Barracks', advisory: 'Base gate / residential curbside handoff coordinated by phone.' },
    '96858': { town: 'Fort Shafter', advisory: 'Base gate / residential curbside handoff coordinated by phone.' },
    '96859': { town: 'Tripler', advisory: 'Curbside handoff coordinated by phone.' },
    '96860': { town: 'JBPHH Pearl Harbor', advisory: 'Base gate / residential curbside handoff coordinated by phone.' },
    '96861': { town: 'Camp H.M. Smith', advisory: 'Base gate / residential curbside handoff coordinated by phone.' },
    '96863': { town: 'MCBH Kaneohe Bay', advisory: 'Base gate / residential curbside handoff coordinated by phone.' },
};

const PICKUP_ONLY_OAHU_ZIPS: Record<string, { town: string; reason: string }> = {
    '96815': {
        town: 'Waikiki',
        reason: 'Waikiki high-rise loading zones are excluded from $50 curbside drop-off — choose Free Waipahu Pickup ($0) or request a $0 In-Home Installation Estimate.',
    },
    '96830': {
        town: 'Waikiki',
        reason: 'Waikiki is excluded from $50 curbside drop-off — choose Free Waipahu Pickup ($0) or request a $0 Installation Estimate.',
    },
    '96712': {
        town: 'Haleiwa (North Shore)',
        reason: 'North Shore is outside our $50 curbside delivery zone — choose Free Waipahu Pickup ($0) at 94-150 Leoleo St. #203.',
    },
    '96791': {
        town: 'Waialua (North Shore)',
        reason: 'North Shore is outside our $50 curbside delivery zone — choose Free Waipahu Pickup ($0) at 94-150 Leoleo St. #203.',
    },
    '96731': {
        town: 'Kahuku (North Shore)',
        reason: 'Kahuku / North Shore is outside our $50 curbside delivery zone — choose Free Waipahu Pickup ($0) at 94-150 Leoleo St. #203.',
    },
    '96762': {
        town: 'Laie (North Shore)',
        reason: 'Laie / North Shore is outside our $50 curbside delivery zone — choose Free Waipahu Pickup ($0) at 94-150 Leoleo St. #203.',
    },
    '96717': {
        town: 'Hauula',
        reason: 'Hauula is outside our $50 curbside delivery zone — choose Free Waipahu Pickup ($0) at 94-150 Leoleo St. #203.',
    },
    '96730': {
        town: 'Kaaawa',
        reason: 'Kaaawa is outside our $50 curbside delivery zone — choose Free Waipahu Pickup ($0) at 94-150 Leoleo St. #203.',
    },
    '96792': {
        town: 'Waianae / Nanakuli / Makaha',
        reason: 'Waianae Coast is outside our $50 curbside delivery zone — choose Free Waipahu Pickup ($0) at 94-150 Leoleo St. #203 (just ~25 min via H-1).',
    },
    '96795': {
        town: 'Waimanalo',
        reason: 'Waimanalo is outside our $50 curbside delivery zone — choose Free Waipahu Pickup ($0) or call (808) 488-1111 for an installation quote.',
    },
};

export function checkOahuDeliveryZip(rawInput: string): OahuZipCoverageResult {
    const digits = (rawInput || '').replace(/\D/g, '').slice(0, 5);
    if (digits.length < 5) {
        return {
            zip: digits,
            status: 'incomplete',
            town: '',
            headline: 'Enter 5-digit Oahu delivery ZIP to confirm $50 coverage',
            detail: 'Covers 21 Oahu residential communities from Hawaii Kai & Kailua to Kapolei & Mililani.',
            allowDeliveryCheckout: true,
        };
    }

    const covered = COVERED_OAHU_DELIVERY_ZIPS[digits];
    if (covered) {
        return {
            zip: digits,
            status: 'covered_delivery',
            town: covered.town,
            headline: `${covered.town} (${digits}) Covered — $50 Flat Curbside Delivery`,
            detail:
                covered.advisory ||
                'Dispatch calls (808) 488-1111 after checkout to confirm your preferred Oahu delivery window.',
            allowDeliveryCheckout: true,
        };
    }

    const pickupOnly = PICKUP_ONLY_OAHU_ZIPS[digits];
    if (pickupOnly) {
        return {
            zip: digits,
            status: 'pickup_only_oahu',
            town: pickupOnly.town,
            headline: `${pickupOnly.town} (${digits}) — Free Waipahu Pickup ($0) Zone`,
            detail: pickupOnly.reason,
            allowDeliveryCheckout: false,
        };
    }

    if (digits.startsWith('968')) {
        return {
            zip: digits,
            status: 'covered_delivery',
            town: 'Honolulu',
            headline: `Honolulu (${digits}) Covered — Enter Physical Street Address at Checkout`,
            detail: 'PO Boxes cannot receive AC freight; enter a covered Honolulu residential street address (excludes Waikiki 96815).',
            allowDeliveryCheckout: true,
        };
    }

    if (digits.startsWith('967')) {
        return {
            zip: digits,
            status: 'neighbor_island',
            town: 'Neighbor Island (HI)',
            headline: `ZIP ${digits} is Neighbor Island — Oahu Local Warehouse Only`,
            detail: 'We do not ship inter-island; switch to Free Waipahu Pickup ($0) if picking up on Oahu or coordinating your own Young Brothers barge forwarder.',
            allowDeliveryCheckout: false,
        };
    }

    return {
        zip: digits,
        status: 'mainland',
        town: 'Outside Hawaii',
        headline: `ZIP ${digits} is Outside Oahu — Enter Oahu Property ZIP (967xx/968xx)`,
        detail: 'Buying for an Oahu home, tenant, or family member? Enter the Oahu delivery property ZIP on Stripe or switch to Free Waipahu Pickup ($0).',
        allowDeliveryCheckout: false,
    };
}

/**
 * Expands a bare 5-digit Oahu ZIP typed into a Neighborhood/City field (e.g. "96734" -> "Kailua (96734)").
 */
export function expandBareOahuZipToTown(rawCity: string): string {
    const trimmed = (rawCity || '').trim();
    if (!/^\d{5}$/.test(trimmed)) return rawCity;
    const covered = COVERED_OAHU_DELIVERY_ZIPS[trimmed];
    if (covered) return `${covered.town} (${trimmed})`;
    const pickupOnly = PICKUP_ONLY_OAHU_ZIPS[trimmed];
    if (pickupOnly) return `${pickupOnly.town} (${trimmed})`;
    return rawCity;
}
