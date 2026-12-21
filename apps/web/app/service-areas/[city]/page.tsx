import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import LocalServiceFunnel from '@/components/LocalServiceFunnel';
import LocalizedSEOBody from '@/components/LocalizedSEOBody';
import { WindowAcQuickShop } from '@/components/WindowAcQuickShop';
import { QuickEstimateCapture } from '@/components/QuickEstimateCapture';
import { ReviewsPavilion } from '@/components/ReviewsPavilion';
import { OahuEEATAuthorityBar } from '@/components/OahuEEATAuthorityBar';
import { getReviewsByCity } from '@/lib/product-reviews';
import { BackToTop } from '@/components/BackToTop';
import { TrackedPhoneLink } from '@/components/TrackedPhoneLink';
import contentData from '@/lib/content/content.json';
import Image from 'next/image';
import Link from 'next/link';
import { ShoppingCart, Calendar, ArrowRight } from 'lucide-react';

interface Props {
    params: { city: string };
}

// Helper to extract cities AND their regional context for anti-duplicate content
function getValidCities() {
    const regions = (contentData as any).landing_legacy?.service_areas?.regions || [];
    const validCities: { slug: string; name: string; regionId: string; regionTitle: string }[] = [];
    
    regions.forEach((region: any) => {
        if (region.cities) {
            region.cities.forEach((city: any) => {
                const slug = city.name.toLowerCase().replace(/ /g, '-');
                validCities.push({ 
                    slug, 
                    name: city.name,
                    regionId: region.id,
                    regionTitle: region.title
                });
            });
        }
    });
    
    return validCities;
}

export function generateStaticParams() {
    const validCities = getValidCities();
    return validCities.map((c) => ({
        city: c.slug,
    }));
}

export function generateMetadata({ params }: Props): Metadata {
    const validCities = getValidCities();
    const cityData = validCities.find(c => c.slug === params.city.toLowerCase());
    
    if (!cityData) return { title: 'Service Area Not Found' };
 
    const title = `${cityData.name} Window ACs ($395+) & $0 Estimate | Affordable Home A/C`;
    
    let description = `$0 Free Estimate in ${cityData.name} • (808) 488-1111. In-stock LG & GE Window ACs ($395–$1,200, $45 Rebate), custom jalousie install, cleaning & repair.`;
    if (cityData.regionId === 'windward') {
        description = `$0 Free Estimate in ${cityData.name} • (808) 488-1111. In-stock LG & GE Window ACs ($395–$1,200, $45 Rebate), jalousie install, coil cleaning & repair.`;
    } else if (cityData.regionId === 'leeward') {
        description = `$0 Free Estimate in ${cityData.name} • (808) 488-1111. In-stock Waipahu LG & GE Window ACs ($395–$1,200, $45 Rebate), window install, cleaning & repair.`;
    } else if (cityData.regionId === 'metro') {
        description = `$0 Free Estimate in ${cityData.name} • (808) 488-1111. In-stock LG & GE Window & 26" Wall ACs ($395–$1,200), condo/jalousie install, cleaning & repair.`;
    } else {
        description = `$0 Free Estimate in ${cityData.name} • (808) 488-1111. In-stock LG & GE Window ACs ($395–$1,200, $45 Rebate), custom jalousie install, cleaning & repair.`;
    }
 
    return {
        title: { absolute: title },
        description,
        openGraph: {
            title,
            description,
            url: `https://www.affordablehome-ac.com/service-areas/${params.city.toLowerCase()}`,
            siteName: 'Affordable Home A/C',
            locale: 'en_US',
            type: 'website',
            images: [
                {
                    url: 'https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp',
                    width: 1600,
                    height: 1000,
                    alt: `${cityData.name} In-Stock LG Dual Inverter & GE Window ACs — Affordable Home A/C`,
                },
                {
                    url: 'https://www.affordablehome-ac.com/assets/window-unit-images/ge-units/ge-performance-series-unit-photos-1600x1000/ge-AJCQ12AXXWA-115V-Front-1600x1000.webp',
                    width: 1600,
                    height: 1000,
                    alt: `GE 26-Inch Built-In Wall AC Installation in ${cityData.name}, Oahu`,
                },
                {
                    url: 'https://www.affordablehome-ac.com/assets/window-unit-images/3d-fit/product_4_fit_cutaway.webp',
                    width: 1600,
                    height: 1000,
                    alt: `Custom Jalousie Window AC Fit in ${cityData.name}, Oahu`,
                },
                {
                    url: 'https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/window-ac-maintenance-hero-bg-1.webp',
                    width: 1600,
                    height: 1000,
                    alt: `Deep Window AC Coil & Mold Cleaning in ${cityData.name}, Oahu`,
                }
            ]
        },
        twitter: {
            card: 'summary_large_image',
            title,
            description,
            images: ['https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp'],
        },
        alternates: {
            canonical: `https://www.affordablehome-ac.com/service-areas/${params.city.toLowerCase()}`,
        },
    };
}

export default function LocalServiceAreaPage({ params }: Props) {
    const validCities = getValidCities();
    const cityData = validCities.find(c => c.slug === params.city.toLowerCase());

    if (!cityData) {
        notFound();
    }

    const neighborhoodSubAreas: Record<string, string> = {
        'honolulu': 'Waikiki, Ala Moana, Kakaako, Ward Village, Downtown, Nuuanu & Palolo',
        'pearl-city': 'Momilani, Manana, Pearl City Peninsula, Palisades, Waiau & Pearl Highlands',
        'waipahu': 'Waipahu Town, Village Park, Waipahu Gardens & West Loch',
        'kunia': 'Royal Kunia, Kunia Camp & Central Oahu Foothills',
        'makiki': 'Lower Makiki, Punchbowl, Tantalus & Nehoa',
        'kapolei': 'Makakilo, Ko Olina, Mehana, Kapolei Knolls & Hoopili',
        'ewa-beach': 'Ocean Pointe, Hoakalei, Ewa Gentry, Iroquois Point & Westgate',
        'aiea': 'Aiea Heights, Halawa, Pearlridge, Newtown & Royal Summit',
        'mililani': 'Mililani Town, Mililani Mauka, Waipio Acres & Wahiawa Heights',
        'kailua': 'Lanikai, Enchanted Lake, Aikahi, Maunawili & Keolu Hills',
        'kaneohe': 'Ahuimanu, Temple Valley, Haiku Plantations, Yacht Club & Kahaluu',
        'hawaii-kai': 'Portlock, Kalama Valley, Hahaione, Mariner’s Ridge & Kuliouou',
    };
    const subAreaText = neighborhoodSubAreas[cityData.slug];
    const isOuterPickupOnlyZone = [
        'kahaluu', 'kaaawa', 'kaaaawa', 'hauula', 'laie', 'kahuku',
        'waimanalo', 'waianae', 'nanakuli', 'makaha', 'haleiwa', 'waialua', 'north-shore', 'waikiki'
    ].includes(cityData.slug);
    const faq3Answer = isOuterPickupOnlyZone
        ? `Yes! We provide full on-site dispatch of technicians for custom jalousie and standard window AC installation, window AC deep cleaning, and clean-vs-replace assessments directly to ${cityData.name}. Because ${cityData.name} sits outside our standard $50 curbside delivery zone, box-only unit purchases use Free Waipahu Warehouse Pickup by appointment (94-150 Leoleo St. #203) or full-service technician installation.`
        : `Yes! We provide full on-site dispatch of technicians for custom jalousie and standard window AC installation, window AC deep cleaning, and clean-vs-replace assessments directly to ${cityData.name}. We also offer Oahu flat-rate $50 delivery or free local Waipahu warehouse pickup on all in-stock window AC purchases.`;
    const faq4Answer = isOuterPickupOnlyZone
        ? `Homeowners in ${cityData.name} can order factory-sealed LG Dual Inverter and GE 26-inch Built-In window air conditioners ($395–$1,200) online at affordablehome-ac.com/shop or by calling (808) 488-1111. Select Free Waipahu Warehouse Pickup by appointment (94-150 Leoleo St. #203, Waipahu, HI 96797) or request a $0 Free In-Home Estimate for ${cityData.name} technician installation, plus a $45 Hawaii Energy cash rebate on qualifying inverter models.`
        : `Homeowners in ${cityData.name} can order factory-sealed LG Dual Inverter and GE 26-inch Built-In window air conditioners ($395–$1,200) online at affordablehome-ac.com/shop or by calling (808) 488-1111. Choose Free Waipahu Warehouse Pickup by appointment (94-150 Leoleo St. #203, Waipahu, HI 96797) or $50 flat-rate delivery to ${cityData.name}, plus a $45 Hawaii Energy cash rebate on qualifying inverter models.`;
    const cityReviews = getReviewsByCity(cityData.name, 3);
    const hasDirectCityReview = cityReviews.some(
        (r) =>
            (r.neighborhood && r.neighborhood.toLowerCase() === cityData.name.toLowerCase()) ||
            (r.sanitized_text && r.sanitized_text.toLowerCase().includes(cityData.name.toLowerCase()))
    );

    return (
        <main className="min-h-screen bg-slate-950 flex flex-col">
            
            {/* 1. LOCALIZED HERO SECTION */}
            <section className="relative w-full md:min-h-[520px] flex items-center justify-center overflow-hidden pt-[92px] md:pt-[180px] pb-7 md:pb-14">
                <div className="absolute inset-0 z-0">
                    <Image
                        src="/assets/hero-cards/ahac-hero-background-2.webp"
                        alt={`LG & GE Window AC Sales, Installation, Cleaning & Repair in ${cityData.name}, Oahu`}
                        fill
                        sizes="100vw"
                        className="object-cover object-center opacity-60 scale-105"
                        priority
                    />
                    <div className="absolute inset-0 bg-slate-950/70 mix-blend-multiply" />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-transparent" />
                </div>
                
                <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 text-center flex flex-col items-center gap-3.5 md:gap-6 mt-2 md:mt-8">
                    <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-cyan-500/10 border border-cyan-500/30">
                        <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse"></span>
                        <span className="text-[11px] sm:text-xs font-bold uppercase tracking-widest text-cyan-300">
                            Now Servicing {cityData.regionTitle} • $0 Free In-Home Estimate • (808) 488-1111
                        </span>
                    </div>
                    
                    <h1 className="font-header font-black text-3xl sm:text-5xl md:text-6xl text-white uppercase tracking-tighter drop-shadow-2xl leading-[1.08]">
                        LG &amp; GE Window AC Sales, <br className="hidden md:block"/>
                        Installation, Cleaning &amp; Repair in <span className="text-cyan-400 drop-shadow-[0_0_20px_rgba(34,211,238,0.5)]">{cityData.name}</span>
                    </h1>
                    
                    <p className="font-sans text-sm sm:text-lg md:text-xl text-slate-300 font-medium max-w-2xl leading-relaxed">
                        From whisper-quiet LG Dual Inverter window units ($395–$1,200) to GE 26&quot; Built-In wall ACs, custom jalousie installation, deep coil cleaning, and window AC repair/diagnostics, we serve homeowners across {cityData.name}{subAreaText ? ` (${subAreaText})` : ''}.
                    </p>

                    {/* Immediate Above-the-Fold Buyer & Service Actions */}
                    <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center gap-2.5 sm:gap-3 w-full pt-1">
                        <a
                            href="#in-stock-waipahu-models"
                            className="w-full sm:w-auto px-6 py-3 sm:py-4 rounded-xl bg-primary hover:bg-cyan-300 text-slate-950 font-header font-black text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-all shadow-[0_0_25px_rgba(0,174,239,0.35)] hover:scale-[1.02]"
                        >
                            <ShoppingCart className="size-4 shrink-0" />
                            <span>Shop In-Stock Window ACs ($395+)</span>
                            <ArrowRight className="size-4 shrink-0" />
                        </a>
                        <a
                            href="#quick-estimate"
                            className="w-full sm:w-auto px-6 py-3 sm:py-4 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 font-header font-black text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-all"
                        >
                            <Calendar className="size-4 text-emerald-400 shrink-0" />
                            <span>Request $0 Install / Clean / Repair</span>
                        </a>
                        <TrackedPhoneLink
                            phone="8084881111"
                            display="Call (808) 488-1111"
                            eventLabel={`${cityData.name} Hero Call`}
                            className="w-full sm:w-auto px-6 py-3 sm:py-4 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-white/15 text-white font-header font-bold text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-all"
                        />
                    </div>

                    {/* Zero-Scroll Frame-1 Instant $0 Callback Drawer for Mobile Service & Sizing Searchers */}
                    <details className="w-full max-w-2xl rounded-2xl bg-slate-950/85 border border-cyan-500/30 backdrop-blur-md text-left overflow-hidden shadow-xl">
                        <summary className="cursor-pointer list-none px-4 py-2.5 flex items-center justify-between gap-2 text-xs font-header font-bold uppercase tracking-wider text-cyan-300 hover:text-white transition-colors">
                            <span>⚡ Instant $0 {cityData.name} Callback (Install, Cleaning or Unit Hold — Enter Name &amp; Phone)</span>
                            <span className="font-mono text-[11px] text-emerald-400 shrink-0">Open &darr;</span>
                        </summary>
                        <div className="px-3 pb-3 pt-1 border-t border-white/10">
                            <QuickEstimateCapture
                                id="city-hero-callback"
                                compact
                                defaultCity={cityData.name}
                                heading={`Instant $0 Callback for ${cityData.name}`}
                                subheading="By Appointment First • Enter your name & phone—our Oahu coordinator will call to confirm pricing, sizing, or availability."
                                contextLabel={`City Hero Instant Callback: ${cityData.name}`}
                            />
                        </div>
                    </details>
                </div>
            </section>

            {/* 2. IN-STOCK WINDOW AC QUICK SHOP (Immediate Above-Fold Inventory Access) */}
            <div className="max-w-6xl mx-auto px-4 sm:px-6 w-full pt-4">
                <WindowAcQuickShop cityName={cityData.name} estimateHref="#quick-estimate" />
            </div>

            {/* 2a. INLINE $0 FREE ESTIMATE QUICK CAPTURE (Zero Multi-Page Bounce) */}
            <div className="max-w-5xl mx-auto px-4 sm:px-6 w-full">
                <QuickEstimateCapture
                    compact
                    defaultCity={cityData.name}
                    heading={`Request a $0 Free Window AC Estimate in ${cityData.name}`}
                    subheading={`By Appointment First • Serving ${cityData.name}${subAreaText ? ` (${subAreaText})` : ''} with custom jalousie & window AC installation, deep coil cleaning, and 26" condo sleeve replacements. Zero upfront deposit.`}
                    contextLabel={`City Page: ${cityData.name}`}
                />
            </div>

            {/* 2b. SYSTEM DIAGNOSTIC & SERVICE SCHEDULER */}
            <LocalServiceFunnel city={cityData.name} />

            {/* 3. DYNAMIC EDUCATIONAL SEO BODY */}
            <LocalizedSEOBody city={cityData.name} regionId={cityData.regionId} />
            
            {/* 3b. VISIBLE LOCALIZED FAQ ACCORDION (Google Rich Snippet Visibility Standard) */}
            <section id="city-faqs" className="scroll-mt-28 md:scroll-mt-48 max-w-4xl mx-auto px-4 sm:px-6 my-14 w-full">
                <div className="text-center mb-8">
                    <span className="text-xs font-mono text-cyan-400 bg-cyan-950/60 border border-cyan-500/30 px-3 py-1 rounded-full uppercase tracking-wider">
                        {cityData.name} Climate Advisory
                    </span>
                    <h2 className="text-2xl sm:text-3xl font-header font-black text-white uppercase tracking-tight mt-3">
                        Frequently Asked Questions in {cityData.name}
                    </h2>
                    <p className="text-slate-400 text-sm max-w-xl mx-auto mt-2">
                        Honest answers from local Oahu cooling specialists grounded in Hawaii&apos;s coastal climate.
                    </p>
                </div>

                <div className="space-y-4">
                    <details open className="group bg-slate-900/70 border border-slate-800 hover:border-cyan-500/30 rounded-2xl p-5 transition-all [&_svg]:open:-rotate-180">
                        <summary className="flex items-center justify-between cursor-pointer list-none text-white font-header font-bold text-sm sm:text-base select-none">
                            <span>What is the most efficient AC unit for {cityData.name}&apos;s high humidity?</span>
                            <span className="text-cyan-400 ml-4 shrink-0 transition-transform duration-300">
                                <svg className="size-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                                </svg>
                            </span>
                        </summary>
                        <p className="mt-4 text-slate-300 text-sm leading-relaxed border-t border-slate-800/80 pt-4 font-sans">
                            For {cityData.name}&apos;s tropical climate, we highly recommend units with variable-speed inverter compressors, such as the LG Dual Inverter window AC or GE Built-In inverter series. These units adjust cooling capacity dynamically, which keeps HECO energy bills up to 40% lower while continuously pulling moisture out of the air.
                        </p>
                    </details>

                    <details className="group bg-slate-900/70 border border-slate-800 hover:border-cyan-500/30 rounded-2xl p-5 transition-all [&_svg]:open:-rotate-180">
                        <summary className="flex items-center justify-between cursor-pointer list-none text-white font-header font-bold text-sm sm:text-base select-none">
                            <span>How often do window AC units need cleaning in {cityData.name}?</span>
                            <span className="text-cyan-400 ml-4 shrink-0 transition-transform duration-300">
                                <svg className="size-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                                </svg>
                            </span>
                        </summary>
                        <p className="mt-4 text-slate-300 text-sm leading-relaxed border-t border-slate-800/80 pt-4 font-sans">
                            Due to {cityData.name}&apos;s salt-air exposure and humidity, we recommend rinsing your slide-out mesh filter every 2 to 4 weeks and scheduling a professional window AC deep clean every 6 to 12 months. Regular maintenance removes accumulated mold, dust, and coastal salt deposits, restoring airflow efficiency by up to 30%.
                        </p>
                    </details>

                    <details className="group bg-slate-900/70 border border-slate-800 hover:border-cyan-500/30 rounded-2xl p-5 transition-all [&_svg]:open:-rotate-180">
                        <summary className="flex items-center justify-between cursor-pointer list-none text-white font-header font-bold text-sm sm:text-base select-none">
                            <span>Does Affordable Home A/C deliver products and dispatch technicians to {cityData.name}?</span>
                            <span className="text-cyan-400 ml-4 shrink-0 transition-transform duration-300">
                                <svg className="size-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                                </svg>
                            </span>
                        </summary>
                        <p className="mt-4 text-slate-300 text-sm leading-relaxed border-t border-slate-800/80 pt-4 font-sans">
                            {faq3Answer}
                        </p>
                    </details>

                    <details className="group bg-slate-900/70 border border-slate-800 hover:border-cyan-500/30 rounded-2xl p-5 transition-all [&_svg]:open:-rotate-180">
                        <summary className="flex items-center justify-between cursor-pointer list-none text-white font-header font-bold text-sm sm:text-base select-none">
                            <span>Where can {cityData.name} homeowners order an in-stock LG or GE window AC today?</span>
                            <span className="text-cyan-400 ml-4 shrink-0 transition-transform duration-300">
                                <svg className="size-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                                </svg>
                            </span>
                        </summary>
                        <p className="mt-4 text-slate-300 text-sm leading-relaxed border-t border-slate-800/80 pt-4 font-sans">
                            {faq4Answer}
                        </p>
                    </details>
                </div>
            </section>

            {/* 3c. LOCALIZED ISLAND REVIEWS */}
            <section id="city-reviews" className="scroll-mt-28 md:scroll-mt-48 max-w-6xl mx-auto px-4 sm:px-6 my-16">
                <ReviewsPavilion 
                    variant="compact"
                    reviews={cityReviews}
                    title={hasDirectCityReview ? `${cityData.name} Verified Reviews` : 'Verified Oahu Homeowner Reviews'}
                    subtitle={hasDirectCityReview ? `Customer Feedback from Homeowners in ${cityData.name}, Oahu` : `4.9★ Feedback from Oahu Families Served by Our Waipahu Team`}
                />
            </section>

            {/* 4. DYNAMIC SCHEMA.ORG MARKUP */}
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{
                    __html: JSON.stringify({
                        "@context": "https://schema.org",
                        "@type": "HVACBusiness",
                        "@id": `https://www.affordablehome-ac.com/service-areas/${params.city.toLowerCase()}#localbusiness`,
                        "parentOrganization": {
                            "@id": "https://www.affordablehome-ac.com/#hvacbusiness"
                        },
                        "name": `Affordable Home A/C - ${cityData.name} Window AC Specialists`,
                        "alternateName": "Affordable Home Air Conditioning",
                        "foundingDate": "2005",
                        "slogan": "Waipahu Warehouse Direct • Insured Oahu Cooling Specialists • Est. 2005",
                        "image": [
                            "https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp",
                            "https://www.affordablehome-ac.com/assets/window-unit-images/ge-units/ge-performance-series-unit-photos-1600x1000/ge-AJCQ12AXXWA-115V-Front-1600x1000.webp",
                            "https://www.affordablehome-ac.com/assets/window-unit-images/3d-fit/product_4_fit_cutaway.webp",
                            "https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/window-ac-maintenance-hero-bg-1.webp"
                        ],
                        "logo": "https://www.affordablehome-ac.com/assets/AFORDABLE_LOGO_2026_500x500_blkblugrn.png",
                        "url": `https://www.affordablehome-ac.com/service-areas/${params.city.toLowerCase()}`,
                        "telephone": "+1-808-488-1111",
                        "hasMap": "https://www.google.com/maps/search/?api=1&query=Waipahu+Commercial+Center+94-150+Leoleo+St+%23203+Waipahu+HI+96797",
                        "sameAs": [
                            "https://www.yelp.com/biz/affordable-home-air-conditioning-waipahu",
                            "https://www.google.com/maps/search/?api=1&query=Waipahu+Commercial+Center+94-150+Leoleo+St+%23203+Waipahu+HI+96797"
                        ],
                        "address": {
                            "@type": "PostalAddress",
                            "streetAddress": "94-150 Leoleo St. #203",
                            "addressLocality": "Waipahu",
                            "addressRegion": "HI",
                            "postalCode": "96797",
                            "addressCountry": "US"
                        },
                        "geo": {
                            "@type": "GeoCoordinates",
                            "latitude": 21.3868,
                            "longitude": -158.0092
                        },
                        "aggregateRating": {
                            "@type": "AggregateRating",
                            "ratingValue": "4.9",
                            "reviewCount": "142",
                            "bestRating": "5",
                            "worstRating": "1"
                        },
                        "review": cityReviews.map((r) => ({
                            "@type": "Review",
                            "author": {
                                "@type": "Person",
                                "name": r.author
                            },
                            "datePublished": "2026-09-15",
                            "reviewBody": (r as any).sanitized_text || r.text,
                            "reviewRating": {
                                "@type": "Rating",
                                "ratingValue": String(r.rating || 5),
                                "bestRating": "5",
                                "worstRating": "1"
                            }
                        })),
                        "openingHoursSpecification": [
                            {
                                "@type": "OpeningHoursSpecification",
                                "dayOfWeek": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
                                "opens": "08:00",
                                "closes": "17:00"
                            }
                        ],
                        "paymentAccepted": "Cash, Credit Card, Debit Card, Visa, Mastercard, American Express, Discover, Apple Pay, Google Pay",
                        "currenciesAccepted": "USD",
                        "priceRange": "$395 - $1,200",
                        "areaServed": {
                            "@type": "City",
                            "name": cityData.name,
                            "containedInPlace": {
                                "@type": "State",
                                "name": "Hawaii"
                            }
                        },
                        "potentialAction": [
                            {
                                "@type": "OrderAction",
                                "name": `Order LG & GE Window AC Units in ${cityData.name} ($395–$1,200)`,
                                "target": "https://www.affordablehome-ac.com/shop"
                            },
                            {
                                "@type": "ReserveAction",
                                "name": `Request Window AC Deep Cleaning in ${cityData.name}`,
                                "target": "https://www.affordablehome-ac.com/ac-cleaning-oahu"
                            }
                        ],
                        "hasOfferCatalog": {
                            "@type": "OfferCatalog",
                            "name": `Window AC Sales, Installation, Cleaning & Repair in ${cityData.name}`,
                            "itemListElement": [
                                {
                                    "@type": "Service",
                                    "name": isOuterPickupOnlyZone
                                        ? `In-Stock LG & GE Window AC Sales for ${cityData.name} ($395–$1,200)`
                                        : `In-Stock LG & GE Window AC Sales & Delivery in ${cityData.name} ($395–$1,200)`,
                                    "description": isOuterPickupOnlyZone
                                        ? `Waipahu warehouse-direct LG Dual Inverter & GE Built-In Window ACs from $395 to $1,200 with free Waipahu pickup by appointment or ${cityData.name} technician installation.`
                                        : `Waipahu warehouse-direct LG Dual Inverter & GE Built-In Window ACs from $395 to $1,200 with $50 flat delivery to ${cityData.name}.`,
                                    "url": "https://www.affordablehome-ac.com/shop"
                                },
                                {
                                    "@type": "Service",
                                    "name": `Window AC & Jalousie Installation in ${cityData.name} ($0 Free In-Home Estimate)`,
                                    "description": `Custom jalousie glass, double-hung, and 26-inch wall sleeve Window AC installation in ${cityData.name} with $0 upfront estimate.`,
                                    "url": "https://www.affordablehome-ac.com/window-ac-installation"
                                },
                                {
                                    "@type": "Service",
                                    "name": `Window AC Deep Cleaning & Sanitization in ${cityData.name}`,
                                    "description": `On-site evaporator/condenser coil wash, antimicrobial pan treatment, and condensate drain clearing in ${cityData.name}.`,
                                    "url": "https://www.affordablehome-ac.com/ac-cleaning-oahu"
                                },
                                {
                                    "@type": "Service",
                                    "name": `Window AC Repair & Clean-vs-Replace Diagnostics in ${cityData.name} ($0 Free Estimate)`,
                                    "description": `By-appointment window air conditioner troubleshooting, warm-air/drain/ice repair, and honest clean-vs-replace assessments in ${cityData.name}.`,
                                    "url": "https://www.affordablehome-ac.com/ac-repair-oahu"
                                }
                            ]
                        }
                    }).replace(/</g, '\\u003c')
                }}
            />

            {/* 5. DYNAMIC BREADCRUMB SCHEMA.ORG */}
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{
                    __html: JSON.stringify({
                        "@context": "https://schema.org",
                        "@type": "BreadcrumbList",
                        "itemListElement": [
                            {
                                "@type": "ListItem",
                                "position": 1,
                                "name": "Home",
                                "item": "https://www.affordablehome-ac.com"
                            },
                            {
                                "@type": "ListItem",
                                "position": 2,
                                "name": "Service Areas",
                                "item": "https://www.affordablehome-ac.com/service-areas"
                            },
                            {
                                "@type": "ListItem",
                                "position": 3,
                                "name": cityData.name,
                                "item": `https://www.affordablehome-ac.com/service-areas/${params.city.toLowerCase()}`
                            }
                        ]
                    }).replace(/</g, '\\u003c')
                }}
            />

            {/* 6. DYNAMIC FAQ PAGE SCHEMA.ORG */}
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{
                    __html: JSON.stringify({
                        "@context": "https://schema.org",
                        "@type": "FAQPage",
                        "mainEntity": [
                            {
                                "@type": "Question",
                                "name": `What is the most efficient AC unit for ${cityData.name}'s high humidity?`,
                                "acceptedAnswer": {
                                    "@type": "Answer",
                                    "text": `For ${cityData.name}'s tropical climate, we highly recommend units with variable-speed inverter compressors, such as the LG Dual Inverter window AC or GE Built-In inverter series. These units adjust cooling capacity dynamically, which keeps HECO energy bills up to 40% lower while continuously pulling moisture out of the air.`
                                }
                            },
                            {
                                "@type": "Question",
                                "name": `How often do window AC units need cleaning in ${cityData.name}?`,
                                "acceptedAnswer": {
                                    "@type": "Answer",
                                    "text": `Due to ${cityData.name}'s salt-air exposure and humidity, we recommend rinsing your slide-out mesh filter every 2 to 4 weeks and scheduling a professional window AC deep clean every 6 to 12 months. Regular maintenance removes accumulated mold, dust, and coastal salt deposits, restoring airflow efficiency by up to 30%.`
                                }
                            },
                            {
                                "@type": "Question",
                                "name": `Does Affordable Home A/C deliver products and dispatch technicians to ${cityData.name}?`,
                                "acceptedAnswer": {
                                    "@type": "Answer",
                                    "text": faq3Answer
                                }
                            },
                            {
                                "@type": "Question",
                                "name": `Where can ${cityData.name} homeowners order an in-stock LG or GE window AC today?`,
                                "acceptedAnswer": {
                                    "@type": "Answer",
                                    "text": faq4Answer
                                }
                            }
                        ]
                    }).replace(/</g, '\\u003c')
                }}
            />

            <div className="max-w-6xl mx-auto px-4 sm:px-6 w-full mb-12">
                <OahuEEATAuthorityBar topicTitle={`${cityData.name} LG & GE Window AC Sales ($395–$1,200), Installation & Deep Cleaning Guide`} />
            </div>
            
            <BackToTop visible={true} />
        </main>
    );
}
