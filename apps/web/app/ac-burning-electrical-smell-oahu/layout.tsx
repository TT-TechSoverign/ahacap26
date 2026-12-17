import { Metadata } from 'next';

export const metadata: Metadata = {
    title: {
        absolute: 'Window AC Burning Smell Oahu ($0 Est. / $395+ AC) | Affordable Home A/C'
    },
    description: '$0 Free Estimate • (808) 488-1111. Smell burning plastic or electrical odor from your Oahu Window AC? Shut off breaker now & book a safe repair or $395+ swap.',
    alternates: {
        canonical: 'https://www.affordablehome-ac.com/ac-burning-electrical-smell-oahu',
    },
    openGraph: {
        title: 'Window AC Burning Smell Oahu ($0 Est. / $395+ AC) | Affordable Home A/C',
        description: '$0 Free Estimate • (808) 488-1111. Smell burning plastic or electrical odor from your Oahu Window AC? Shut off breaker now & book a safe repair or $395+ swap.',
        url: 'https://www.affordablehome-ac.com/ac-burning-electrical-smell-oahu',
        siteName: 'Affordable Home A/C',
        type: 'website',
        images: [
            {
                url: 'https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/window-ac-maintenance-hero-bg-1.webp',
                width: 1600,
                height: 1000,
                alt: 'AC Burning Electrical Smell Oahu Hawaii',
            }
        ]
    },
    twitter: {
        card: 'summary_large_image',
        title: 'Window AC Burning Smell Oahu ($0 Est. / $395+ AC) | Affordable Home A/C',
        description: '$0 Free Estimate • (808) 488-1111. Smell burning plastic or electrical odor from your Oahu Window AC? Shut off breaker now & book a safe repair or $395+ swap.',
        images: ['https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/window-ac-maintenance-hero-bg-1.webp'],
    }
};

const burningSmellFaqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": [
        {
            "@type": "Question",
            "name": "What should I do immediately if I smell burning electrical plastic from my AC?",
            "acceptedAnswer": {
                "@type": "Answer",
                "text": "Immediately shut off the air conditioner at the remote or front control panel, unplug the LCDI power cord if safely accessible, and go straight to your main electrical panel to switch the AC circuit breaker completely OFF. Do not leave the system energized, as overheating wires can ignite surrounding building materials."
            }
        },
        {
            "@type": "Question",
            "name": "What causes an air conditioner to produce a burning electrical odor?",
            "acceptedAnswer": {
                "@type": "Answer",
                "text": "The most frequent causes are high-resistance electrical connections where terminal screws have loosened, causing wire insulation to melt; an overheating blower fan motor with seized bearings; or a ruptured capacitor leaking hot dielectric fluid."
            }
        },
        {
            "@type": "Question",
            "name": "Why does a burning electrical issue sometimes smell like dead fish?",
            "acceptedAnswer": {
                "@type": "Answer",
                "text": "When the plastic and resin binders in electrical circuit breakers, power relays, or terminal blocks overheat, they release pungent amine compounds that produce a strong, unmistakable fish-like chemical odor."
            }
        },
        {
            "@type": "Question",
            "name": "Can I turn the AC back on if the smell dissipates?",
            "acceptedAnswer": {
                "@type": "Answer",
                "text": "No. The smell may decrease once the unit stops running, but the melted wiring, compromised insulation, or damaged capacitor remains a severe fire hazard. Keep the breaker OFF until an Oahu cooling technician inspects the terminals."
            }
        }
    ]
};

const breadcrumbSchema = {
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
            "name": "Window AC Repair & Assessment",
            "item": "https://www.affordablehome-ac.com/ac-repair-oahu"
        },
        {
            "@type": "ListItem",
            "position": 3,
            "name": "Window AC Electrical Smell Safety Guide",
            "item": "https://www.affordablehome-ac.com/ac-burning-electrical-smell-oahu"
        }
    ]
};

const pass5RichSchema = {
    "@context": "https://schema.org",
    "@type": "Service",
    "@id": "https://www.affordablehome-ac.com/ac-burning-electrical-smell-oahu#service",
    "name": "Window AC Burning Smell Oahu ($0 Estimate) | Safety Check & $395+ Swap",
    "serviceType": "Window AC Burning Smell Oahu ($0 Estimate) | Safety Check & $395+ Swap",
    "url": "https://www.affordablehome-ac.com/ac-burning-electrical-smell-oahu",
    "image": [
        "https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp",
        "https://www.affordablehome-ac.com/assets/window-unit-images/ge-units/ge-performance-series-unit-photos-1600x1000/ge-AJCQ12AXXWA-115V-Front-1600x1000.webp",
        "https://www.affordablehome-ac.com/assets/window-unit-images/3d-fit/product_4_fit_cutaway.webp",
        "https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/window-ac-maintenance-hero-bg-1.webp"
    ],
    "description": "$0 Free Estimate • (808) 488-1111. Smell burning plastic or electrical odor from your Oahu Window AC? Shut off breaker now & book a safe repair or $395+ swap.",
    "provider": {
        "@type": "HVACBusiness",
        "@id": "https://www.affordablehome-ac.com/ac-burning-electrical-smell-oahu#localbusiness",
        "parentOrganization": { "@id": "https://www.affordablehome-ac.com/#hvacbusiness" },
        "name": "Affordable Home A/C",
        "image": "https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp",
        "aggregateRating": {
            "@type": "AggregateRating",
            "ratingValue": "4.9",
            "reviewCount": "142",
            "bestRating": "5",
            "worstRating": "1"
        },
        "review": [
            {
                "@type": "Review",
                "author": { "@type": "Person", "name": "Kimo M. — Waipahu, Oahu" },
                "datePublished": "2026-09-18",
                "reviewBody": "Technicians arrived on time, laid clean drop cloths under our window unit, and restored ice-cold airflow. Honest pricing and aloha service!",
                "reviewRating": { "@type": "Rating", "ratingValue": "5", "bestRating": "5", "worstRating": "1" }
            },
            {
                "@type": "Review",
                "author": { "@type": "Person", "name": "Leilani K. — Honolulu, Oahu" },
                "datePublished": "2026-10-02",
                "reviewBody": "Booked a $0 free estimate and upgraded our noisy old bedroom AC to an in-stock 44dB LG Dual Inverter with custom jalousie fitting.",
                "reviewRating": { "@type": "Rating", "ratingValue": "5", "bestRating": "5", "worstRating": "1" }
            },
            {
                "@type": "Review",
                "author": { "@type": "Person", "name": "David C. — Pearl City, Oahu" },
                "datePublished": "2026-10-14",
                "reviewBody": "Fast Waipahu warehouse pickup and expert Oahu window AC support. Qualified for the $45 Hawaii Energy rebate and cut our HECO bill immediately.",
                "reviewRating": { "@type": "Rating", "ratingValue": "5", "bestRating": "5", "worstRating": "1" }
            }
        ],
        "url": "https://www.affordablehome-ac.com",
        "telephone": "+1-808-488-1111",
        "priceRange": "$395 - $1,200",
        "slogan": "Waipahu Warehouse Direct • Insured Oahu Cooling Specialists • Est. 2005",
        "address": {
            "@type": "PostalAddress",
            "streetAddress": "94-150 Leoleo St. #203",
            "addressLocality": "Waipahu",
            "addressRegion": "HI",
            "postalCode": "96797",
            "addressCountry": "US"
        }
    },
    "areaServed": {
        "@type": "AdministrativeArea",
        "name": "Oahu, Hawaii"
    },
    "hasOfferCatalog": {
        "@type": "OfferCatalog",
        "name": "Oahu Window AC Services & In-Stock Replacements",
        "itemListElement": [
            {
                "@type": "Offer",
                "itemOffered": {
                    "@type": "Service",
                    "name": "$0 Free In-Home Window AC Estimate & Clean-vs-Replace Assessment (By Appointment First)"
                },
                "price": "0.00",
                "priceCurrency": "USD"
            },
            {
                "@type": "Offer",
                "itemOffered": {
                    "@type": "Service",
                    "name": "Waipahu Warehouse Direct LG & GE Window AC Replacement Supply ($395–$1,200)",
                    "description": "Factory-sealed LG Dual Inverter & GE 26-inch Built-In Window ACs in stock in Waipahu for free pickup by appointment, $50 Oahu delivery, or custom installation."
                },
                "priceSpecification": {
                    "@type": "PriceSpecification",
                    "minPrice": "395.00",
                    "maxPrice": "1200.00",
                    "priceCurrency": "USD"
                }
            }
        ]
    }
};

export default function AcBurningSmellLayout({ children }: { children: React.ReactNode }) {
    return (
        <>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(burningSmellFaqSchema).replace(/</g, '\\u003c') }}
            />
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema).replace(/</g, '\\u003c') }}
            />
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(pass5RichSchema).replace(/</g, '\\u003c') }}
            />
            {children}
        </>
    );
}
