export interface FAQItem {
    q: string;
    a: string;
}

const QUALIFYING_REBATE_IDS = new Set<number>([1, 2, 3, 4, 5, 6, 7, 15]);
const GE_BUILTIN_AC_IDS = new Set<number>([13, 14, 15]);

export function getProductFaqs(productName: string, productId?: number): FAQItem[] {
    const isGeName = /^GE\b/i.test(productName);
    const isSleeve = productId === 16 || /RAB26A|Casement|Wall\s+Sleeve/i.test(productName);
    const isGeBuiltInAc = productId ? GE_BUILTIN_AC_IDS.has(productId) : (isGeName && !isSleeve);
    const isRebateEligible = productId
        ? QUALIFYING_REBATE_IDS.has(productId)
        : /Dual Inverter|AJCQ12AXXWA/i.test(productName);

    const isGeR32Inverter = productId === 15 || /AJCQ12AXXWA/i.test(productName);
    const rebateAnswer = isRebateEligible
        ? (isGeR32Inverter
            ? `Yes! The ${productName} is a high-efficiency variable-speed R-32 inverter model that qualifies for the $45 Hawaii Energy cash rebate on Oahu. We include our official pre-approved Hawaii Energy rebate application PDF and itemized receipt with your order.`
            : `Yes! The ${productName} is an ENERGY STAR® certified variable-speed Dual Inverter model that qualifies for the $45 Hawaii Energy cash rebate on Oahu. We include our official pre-approved Hawaii Energy rebate application PDF and itemized receipt with your order.`)
        : `No — the ${productName} is a non-inverter / standard SKU and is not eligible for the $45 inverter rebate. If you want the $45 Hawaii Energy cash rebate, see our 7 ENERGY STAR® LG Dual Inverter models ($560–$1,025) or the GE AJCQ12AXXWA 12,000 BTU R-32 Built-In Inverter ($1,200).`;

    const mountingQuestion = (isGeBuiltInAc || isSleeve)
        ? `Is the ${productName} engineered for 26-inch Honolulu condo and apartment through-the-wall sleeves?`
        : `Can the ${productName} be installed in Hawaii jalousie louvers or horizontal sliding windows?`;

    const isId13 = productId === 13 || /AJCQ08AWJ/i.test(productName);
    const mountingAnswer = isSleeve
        ? `Yes! The ${productName} is a heavy-gauge galvanized steel 26-inch structural through-the-wall sleeve with exterior grille, engineered for permanent concrete or wood wall openings in Oahu condos, townhomes, and apartments ($0 Free In-Home Estimate with floor drop-cloth protection).`
        : isGeBuiltInAc
        ? `Yes! Unlike side-vented window ACs that overheat inside enclosed walls, the ${productName} is a true solid-side, rear-breathing 26-inch built-in chassis engineered specifically for permanent through-the-wall sleeves (including the GE RAB26A). Our Oahu technicians lay protective floor drop cloths on every replacement.${isId13 ? ' It also serves as a direct cool-only drop-in replacement for older GE AJEQ08AWJ 26-inch wall-sleeve installations on Oahu.' : ''}`
        : `Yes! Our Oahu installation specialists custom-measure your opening, remove necessary jalousie glass slats or fabricate vertical slider filler panels, install exterior support brackets when needed, and lay protective floor drop cloths under every window.`;

    const warrantyAnswer = isSleeve
        ? `The ${productName} is brand-new, factory-sealed, and backed by GE Appliances manufacturer warranty coverage against structural manufacturing defects, supported locally by our Waipahu warehouse team (94-150 Leoleo St #203). Completed warehouse equipment sales are final.`
        : isGeBuiltInAc
        ? `The ${productName} is brand-new, factory-sealed, and backed by an upgraded GE Appliances 2-Year Full Parts & Labor plus 5-Year Sealed Refrigerant System manufacturer warranty, with local Oahu support from our Waipahu team (94-150 Leoleo St #203). Completed warehouse equipment sales are final.`
        : `The ${productName} is brand-new, factory-sealed, and backed by an LG 1-Year Parts & Labor manufacturer warranty (plus 10-year compressor coverage on LG Dual Inverter models), with local Oahu support from our Waipahu team (94-150 Leoleo St #203). Completed warehouse equipment sales are final.`;

    return [
        {
            q: `Is the ${productName} physically in stock on Oahu right now without waiting for mainland shipping?`,
            a: `Affordable Home A/C stocks factory-sealed LG and GE units directly at our central Waipahu warehouse (94-150 Leoleo St. #203, Waipahu, HI 96797) so Oahu homeowners do not have to wait weeks for mainland ocean freight. Check the live real-time Waipahu unit counter at the top of this page or call (808) 488-1111 to reserve same-day pickup by appointment or $50 Oahu delivery.`
        },
        {
            q: `Does Affordable Home A/C deliver and install the ${productName} near me?`,
            a: `Yes, we offer professional installation by appointment ($0 Free In-Home Estimate) across all 22 Oahu communities and flat-rate $50 delivery across our 21 covered Oahu residential communities, including Waipahu, Honolulu, Kapolei, Ewa Beach, Kailua, Kaneohe, Mililani, Pearl City, Aiea, and Hawaii Kai.`
        },
        {
            q: `Can I pick up the ${productName} directly at your Waipahu warehouse?`,
            a: `Yes, free ($0) local pickup by appointment is available at our central Waipahu warehouse (94-150 Leoleo St #203). Select Waipahu warehouse pickup at checkout and our dispatch team will coordinate your loading window.`
        },
        {
            q: `Does the ${productName} qualify for the $45 Hawaii Energy Cash Rebate?`,
            a: rebateAnswer
        },
        {
            q: `How does Island Microclimate Calibration™ sizing differ from the AHAM mainland rating on the ${productName}?`,
            a: `Mainland AHAM square-footage ratings assume R-19 insulated drywall and milder mainland heat. Our Island Microclimate Calibration™ adjusts room sizing for Oahu's uninsulated single-wall redwood construction, jalousie louver solar gain, and tropical humidity—while variable-speed inverter technology helps reduce monthly HECO (~44.2¢/kWh) electric bills by up to 40%.`
        },
        {
            q: mountingQuestion,
            a: mountingAnswer
        },
        {
            q: `What is the warranty and support policy for the ${productName}?`,
            a: warrantyAnswer
        }
    ];
}
