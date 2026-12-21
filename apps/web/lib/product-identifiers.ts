export interface ProductIdentifier {
    id: number;
    gtin12: string;
    mpn: string;
    brand: string;
    catalystBadge: string;
    plugType: '115V' | '230V' | 'N/A';
    bestFor: string;
    epaEnergyStarId?: string;
    epaMostEfficient?: boolean;
}

export const PRODUCT_IDENTIFIERS: Record<number, ProductIdentifier> = {
    1: {
        id: 1,
        gtin12: '048231606752',
        mpn: 'LW6023IVSM',
        brand: 'LG',
        catalystBadge: '🏆 #1 Oahu Bestseller • Standard 115V Plug',
        plugType: '115V',
        bestFor: 'Bedrooms & Home Offices (Up to 250 sq. ft. AHAM • 100–180 sq. ft. Island)',
        epaEnergyStarId: '2687059',
        epaMostEfficient: true,
    },
    2: {
        id: 2,
        gtin12: '048231605861',
        mpn: 'LW8022IVSM',
        brand: 'LG',
        catalystBadge: '⚡ 8,000 BTU Dual Inverter • Whisper-Quiet 44 dB • 115V Plug',
        plugType: '115V',
        bestFor: 'Master Bedrooms & Nurseries (Up to 350 sq. ft. AHAM • 150–250 sq. ft. Island)',
        epaEnergyStarId: '2668624',
    },
    3: {
        id: 3,
        gtin12: '048231605878',
        mpn: 'LW1022IVSM',
        brand: 'LG',
        catalystBadge: '🌿 ENERGY STAR® Certified 15.0 CEER • Master Bedroom Champion',
        plugType: '115V',
        bestFor: 'Master Suites & Studios (Up to 450 sq. ft. AHAM • 200–320 sq. ft. Island)',
        epaEnergyStarId: '2668629',
    },
    4: {
        id: 4,
        gtin12: '048231605885',
        mpn: 'LW1222IVSM',
        brand: 'LG',
        catalystBadge: '❄️ High-Yield Master Suite • 115V Plug • Gold Fin™ Salt Shield',
        plugType: '115V',
        bestFor: 'Master Suites & Living Areas (Up to 550 sq. ft. AHAM • 250–380 sq. ft. Island)',
        epaEnergyStarId: '2668630',
    },
    5: {
        id: 5,
        gtin12: '048231607421',
        mpn: 'LW1522FVSM',
        brand: 'LG',
        catalystBadge: '🚀 Highest 115V Capacity on Oahu • Max Airflow (No 230V Rewire!)',
        plugType: '115V',
        bestFor: 'Living Rooms & Large Master Suites (Up to 700 sq. ft. AHAM • 350–500 sq. ft. Island)',
        epaEnergyStarId: '3360621',
    },
    6: {
        id: 6,
        gtin12: '048231605908',
        mpn: 'LW1822IVSM',
        brand: 'LG',
        catalystBadge: '⚡ Open-Concept Living Room Titan • 230V High-Torque Power',
        plugType: '230V',
        bestFor: 'Vaulted Living Areas & Great Rooms (Up to 1,000 sq. ft. AHAM • 500–750 sq. ft. Island)',
        epaEnergyStarId: '2687060',
    },
    7: {
        id: 7,
        gtin12: '048231605915',
        mpn: 'LW2422IVSM',
        brand: 'LG',
        catalystBadge: '🌊 Commercial & Whole-Floor Titan • 23,500 BTU Ice-Cold Output',
        plugType: '230V',
        bestFor: 'Whole Floors & Commercial Open Plans (Up to 1,500 sq. ft. AHAM • 750–1,200 sq. ft. Island)',
        epaEnergyStarId: '2668626',
        epaMostEfficient: true,
    },
    8: {
        id: 8,
        gtin12: '048231606448',
        mpn: 'LW8023HRSM',
        brand: 'LG',
        catalystBadge: '☀️ All-Season Dual-Climate • 7,600 BTU Cool + 3,850 BTU Heat',
        plugType: '115V',
        bestFor: 'Bedrooms & Studios Needing Heating (Up to 330 sq. ft. AHAM • 120–220 sq. ft. Island)'
    },
    9: {
        id: 9,
        gtin12: '048231606462',
        mpn: 'LW1823HRSM',
        brand: 'LG',
        catalystBadge: '☀️ Large Room Dual-Climate • 18,000 Cool + 12,000 Heat',
        plugType: '230V',
        bestFor: 'Open Living Areas Needing Year-Round Climate (Up to 1,000 sq. ft. AHAM • 500–750 sq. ft. Island)'
    },
    10: {
        id: 10,
        gtin12: '048231606479',
        mpn: 'LW2423HRSM',
        brand: 'LG',
        catalystBadge: '☀️ Titan Dual-Climate • 23,000 Cool + 12,000 Heat',
        plugType: '230V',
        bestFor: 'Commercial & Whole Floor All-Weather (Up to 1,400 sq. ft. AHAM • 700–1,150 sq. ft. Island)'
    },
    11: {
        id: 11,
        gtin12: '048231606950',
        mpn: 'LW8024RD',
        brand: 'LG',
        catalystBadge: '💰 Best Value Island Workhorse • 8,000 BTU 10.9 CEER ($395 Waipahu Price)',
        plugType: '115V',
        bestFor: 'Standard Bedroom Budget Replacement (Up to 350 sq. ft. AHAM • 150–250 sq. ft. Island)'
    },
    12: {
        id: 12,
        gtin12: '048231606578',
        mpn: 'LW1217ERSM1',
        brand: 'LG',
        catalystBadge: '💰 High-BTU Value Champion • 12,000 BTU on Standard 115V',
        plugType: '115V',
        bestFor: 'Master Bedrooms on Budget (Up to 550 sq. ft. AHAM • 250–380 sq. ft. Island)'
    },
    13: {
        id: 13,
        gtin12: '084691845119',
        mpn: 'AJCQ08AWJ',
        brand: 'GE Appliances',
        catalystBadge: '🏢 Solid-Side Wall Sleeve Fit • High Reliability',
        plugType: '115V',
        bestFor: 'Apartment Wall Sleeves (Up to 350 sq. ft. AHAM • 150–250 sq. ft. Island)'
    },
    14: {
        id: 14,
        gtin12: '084691845126',
        mpn: 'AJCQ10AWJ',
        brand: 'GE Appliances',
        catalystBadge: '🏢 26" Wall Sleeve Universal Fit • High-Velocity Airflow',
        plugType: '115V',
        bestFor: 'Deep Room Wall Sleeves (Up to 450 sq. ft. AHAM • 220–320 sq. ft. Island)'
    },
    15: {
        id: 15,
        gtin12: '084691985242',
        mpn: 'AJCQ12AXXWA',
        brand: 'GE Appliances',
        catalystBadge: '🏢 26" Wall Sleeve Powerhouse • Variable Speed Inverter • SmartHQ™ WiFi',
        plugType: '115V',
        bestFor: 'Large Living Space Wall Sleeves (Up to 550 sq. ft. AHAM • 280–400 sq. ft. Island)'
    },
    16: {
        id: 16,
        gtin12: '084691147824',
        mpn: 'RAB26A',
        brand: 'GE Appliances',
        catalystBadge: '🛠️ Architect-Grade Galvanized Steel Wall Sleeve with Grille',
        plugType: 'N/A',
        bestFor: 'Universal 26" Wall Sleeve Standard (New Installations & Replacements)'
    }
};

export const PRODUCT_SPEC_PDF_PATHS: Record<number, string> = {
    1: '/assets/specsheets/lg-dual-inverter+wifi/LW6023IVSM_spec_sheet-1.pdf',
    2: '/assets/specsheets/lg-dual-inverter+wifi/LW8022IVSM-Spec-Sheet.pdf',
    3: '/assets/specsheets/lg-dual-inverter+wifi/LW1022IVSM-Spec-Sheet.pdf',
    4: '/assets/specsheets/lg-dual-inverter+wifi/LW1222IVSM-Spec-Sheet.pdf',
    5: '/assets/specsheets/lg-dual-inverter+wifi/LW1522FVSM-Spec-Sheet.pdf',
    6: '/assets/specsheets/lg-dual-inverter+wifi/LW1822IVSM-Spec-Sheet-1.pdf',
    7: '/assets/specsheets/lg-dual-inverter+wifi/LW2422IVSM-Spec-Sheet-1.pdf',
    8: '/assets/specsheets/lg-universal-fit+wifi/LW8023HRSM_spec_sheet.pdf',
    9: '/assets/specsheets/lg-universal-fit+wifi/LW1823HRSM_spec_sheet.pdf',
    10: '/assets/specsheets/lg-universal-fit+wifi/LW2423HRSM_spec_sheet.pdf',
    11: '/assets/specsheets/lg-base/LW8024RD-Spec-Sheet.pdf',
    12: '/assets/specsheets/lg-base/LW1217ERSM1-Spec-Sheet.pdf',
    13: '/assets/specsheets/ge/GE-AJCQ08AWJ-spec-sheet.pdf',
    14: '/assets/specsheets/ge/GE-AJCQ10AWJ-spec-sheet.pdf',
    15: '/assets/specsheets/ge/GE-AJCQ12AXXWA-spec-sheet.pdf',
    16: '/assets/specsheets/ge/GE-RAB26A-spec-sheet.pdf',
};

export function getProductSpecPdfPath(id: number): string {
    return (PRODUCT_SPEC_PDF_PATHS[id] || PRODUCT_SPEC_PDF_PATHS[4]).replace(/\+/g, '%2B');
}

export function getSellableStock(product?: { stock?: number | null; sellable_stock?: number | null } | null): number {
    if (!product) return 0;
    const raw = typeof product.sellable_stock === 'number' ? product.sellable_stock : Number(product.stock ?? 0);
    return Number.isFinite(raw) ? Math.max(0, raw) : 0;
}

export function getProductIdentifier(id: number): ProductIdentifier | undefined {
    return PRODUCT_IDENTIFIERS[id];
}
