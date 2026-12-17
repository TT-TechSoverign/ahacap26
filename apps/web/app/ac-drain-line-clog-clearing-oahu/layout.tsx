import { Metadata } from 'next';

export const metadata: Metadata = {
    title: {
        absolute: 'Window AC Drain Clog Clearing Oahu ($0 Estimate) | Affordable Home A/C'
    },
    description: '$0 Free Estimate • (808) 488-1111. Clear clogged Oahu Window AC drain pans & algae slime with floor drop-cloth protection. Fast indoor leak prevention.',
    alternates: {
        canonical: 'https://www.affordablehome-ac.com/ac-drain-line-clog-clearing-oahu',
    },
    openGraph: {
        title: 'Window AC Drain Clog Clearing Oahu ($0 Estimate) | Affordable Home A/C',
        description: '$0 Free Estimate • (808) 488-1111. Clear clogged Oahu Window AC drain pans & algae slime with floor drop-cloth protection. Fast indoor leak prevention.',
        url: 'https://www.affordablehome-ac.com/ac-drain-line-clog-clearing-oahu',
        siteName: 'Affordable Home A/C',
        type: 'website',
        images: [
            {
                url: 'https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/window-ac-maintenance-hero-bg-1.webp',
                width: 1600,
                height: 1000,
                alt: 'AC Drain Line Clog Clearing Oahu Hawaii',
            }
        ]
    },
    twitter: {
        card: 'summary_large_image',
        title: 'Window AC Drain Clog Clearing Oahu ($0 Estimate) | Affordable Home A/C',
        description: '$0 Free Estimate • (808) 488-1111. Clear clogged Oahu Window AC drain pans & algae slime with floor drop-cloth protection. Fast indoor leak prevention.',
        images: ['https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/window-ac-maintenance-hero-bg-1.webp'],
    }
};

const drainLineFaqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": [
        {
            "@type": "Question",
            "name": "What causes AC drain lines to clog so quickly in Hawaii?",
            "acceptedAnswer": {
                "@type": "Answer",
                "text": "Hawaii's warm ambient air combined with constant condensation creates the perfect breeding environment for bacterial slime called zooglea and airborne algae spores. Over 6 to 12 months, this forms a gelatinous plug that blocks the rear condensate drain port, internal slinger channels, or attached drain tubing."
            }
        },
        {
            "@type": "Question",
            "name": "How does Affordable Home A/C clear clogged condensate drains?",
            "acceptedAnswer": {
                "@type": "Answer",
                "text": "We use dual-action extraction: industrial high-vacuum suction from the exterior termination point paired with dedicated condensate line flushing, followed by an antimicrobial pan flush and slow-dissolving drain pan treatment tablets."
            }
        },
        {
            "@type": "Question",
            "name": "Can pouring vinegar down the drain prevent clogs?",
            "acceptedAnswer": {
                "@type": "Answer",
                "text": "A cup of white vinegar every few months can help slow minor bacterial growth, but once a dense algae jelly plug has established, mechanical vacuum extraction and dedicated line flushing are required to prevent overflow."
            }
        },
        {
            "@type": "Question",
            "name": "How quickly can you dispatch for an active water leak?",
            "acceptedAnswer": {
                "@type": "Answer",
                "text": "We prioritize emergency drain overflow calls across Oahu. When an air conditioner is dripping water inside onto drywall, wood flooring, or electronics, call our dispatch desk immediately at (808) 488-1111."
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
            "name": "Window AC Cleaning",
            "item": "https://www.affordablehome-ac.com/ac-cleaning-oahu"
        },
        {
            "@type": "ListItem",
            "position": 3,
            "name": "Window AC Condensate Drain Pan & Line Clearing",
            "item": "https://www.affordablehome-ac.com/ac-drain-line-clog-clearing-oahu"
        }
    ]
};

const pass5RichSchema = {
    "@context": "https://schema.org",
    "@type": "Service",
    "@id": "https://www.affordablehome-ac.com/ac-drain-line-clog-clearing-oahu#service",
    "name": "Window AC Drain Pan & Clog Clearing Oahu ($0 Estimate) | (808) 488-1111",
    "serviceType": "Window AC Drain Pan & Clog Clearing Oahu ($0 Estimate) | (808) 488-1111",
    "url": "https://www.affordablehome-ac.com/ac-drain-line-clog-clearing-oahu",
    "image": [
        "https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp",
        "https://www.affordablehome-ac.com/assets/window-unit-images/ge-units/ge-performance-series-unit-photos-1600x1000/ge-AJCQ12AXXWA-115V-Front-1600x1000.webp",
        "https://www.affordablehome-ac.com/assets/window-unit-images/3d-fit/product_4_fit_cutaway.webp",
        "https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/window-ac-maintenance-hero-bg-1.webp"
    ],
    "description": "$0 Free Estimate • (808) 488-1111. Clear clogged Oahu Window AC drain pans & algae slime with floor drop-cloth protection. Fast indoor leak prevention.",
    "provider": {
        "@type": "HVACBusiness",
        "@id": "https://www.affordablehome-ac.com/ac-drain-line-clog-clearing-oahu#localbusiness",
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

export default function DrainLineClogLayout({ children }: { children: React.ReactNode }) {
    return (
        <>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(drainLineFaqSchema).replace(/</g, '\\u003c') }}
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
