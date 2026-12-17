import { Metadata } from 'next';

export const metadata: Metadata = {
    title: {
        absolute: 'Window AC Frozen Coils & Ice Oahu ($0 Estimate) | Affordable Home A/C'
    },
    description: '$0 Free Estimate • (808) 488-1111. Is your Oahu Window AC frozen with ice on the coils? Fast thaw steps, deep airflow coil wash & in-stock LG/GE units ($395+).',
    alternates: {
        canonical: 'https://www.affordablehome-ac.com/ac-freezing-up-ice-on-coils-hawaii',
    },
    openGraph: {
        title: 'Window AC Frozen Coils & Ice Oahu ($0 Estimate) | Affordable Home A/C',
        description: '$0 Free Estimate • (808) 488-1111. Is your Oahu Window AC frozen with ice on the coils? Fast thaw steps, deep airflow coil wash & in-stock LG/GE units ($395+).',
        url: 'https://www.affordablehome-ac.com/ac-freezing-up-ice-on-coils-hawaii',
        siteName: 'Affordable Home A/C',
        type: 'website',
        images: [
            {
                url: 'https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/window-ac-maintenance-hero-bg-1.webp',
                width: 1600,
                height: 1000,
                alt: 'AC Freezing Up Ice on Coils Hawaii',
            }
        ]
    },
    twitter: {
        card: 'summary_large_image',
        title: 'Window AC Frozen Coils & Ice Oahu ($0 Estimate) | Affordable Home A/C',
        description: '$0 Free Estimate • (808) 488-1111. Is your Oahu Window AC frozen with ice on the coils? Fast thaw steps, deep airflow coil wash & in-stock LG/GE units ($395+).',
        images: ['https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/window-ac-maintenance-hero-bg-1.webp'],
    }
};

const freezingFaqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": [
        {
            "@type": "Question",
            "name": "Why should I never scrape ice off the AC coils with a tool?",
            "acceptedAnswer": {
                "@type": "Answer",
                "text": "The aluminum cooling fins and copper refrigerant tubes inside your air conditioner are extremely delicate (often only 0.028 inches thick). Using a knife, screwdriver, or ice pick will instantly puncture the pressurized copper tube, releasing toxic refrigerant gas and turning an inexpensive repair into a total coil replacement."
            }
        },
        {
            "@type": "Question",
            "name": "How long does it take for a frozen AC coil to completely thaw?",
            "acceptedAnswer": {
                "@type": "Answer",
                "text": "Depending on ice thickness, running the system in 'FAN ONLY' mode takes between 2 to 5 hours to safely melt the ice block. Turning the unit completely off takes longer (4 to 8 hours). Always keep towels beneath the unit to catch the water."
            }
        },
        {
            "@type": "Question",
            "name": "Will my AC work normally again after it thaws out?",
            "acceptedAnswer": {
                "@type": "Answer",
                "text": "Rarely without fixing the underlying issue. Melting the ice temporarily clears the physical blockage, but as soon as the compressor kicks back on, the underlying root cause (low refrigerant leak or dirty coils) will cause ice to reform within 30 to 90 minutes. Professional diagnosis is necessary to prevent compressor motor burnout."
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
            "name": "Window AC Freezing Up & Iced Coils Fix",
            "item": "https://www.affordablehome-ac.com/ac-freezing-up-ice-on-coils-hawaii"
        }
    ]
};

const pass5RichSchema = {
    "@context": "https://schema.org",
    "@type": "Service",
    "@id": "https://www.affordablehome-ac.com/ac-freezing-up-ice-on-coils-hawaii#service",
    "name": "Window AC Freezing Up & Ice on Coils Oahu ($0 Estimate) | (808) 488-1111",
    "serviceType": "Window AC Freezing Up & Ice on Coils Oahu ($0 Estimate) | (808) 488-1111",
    "url": "https://www.affordablehome-ac.com/ac-freezing-up-ice-on-coils-hawaii",
    "image": [
        "https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp",
        "https://www.affordablehome-ac.com/assets/window-unit-images/ge-units/ge-performance-series-unit-photos-1600x1000/ge-AJCQ12AXXWA-115V-Front-1600x1000.webp",
        "https://www.affordablehome-ac.com/assets/window-unit-images/3d-fit/product_4_fit_cutaway.webp",
        "https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/window-ac-maintenance-hero-bg-1.webp"
    ],
    "description": "$0 Free Estimate • (808) 488-1111. Is your Oahu Window AC frozen with ice on the coils? Fast thaw steps, deep airflow coil wash & in-stock LG/GE units ($395+).",
    "provider": {
        "@type": "HVACBusiness",
        "@id": "https://www.affordablehome-ac.com/ac-freezing-up-ice-on-coils-hawaii#localbusiness",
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

export default function AcFreezingUpLayout({ children }: { children: React.ReactNode }) {
    return (
        <>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(freezingFaqSchema) }}
            />
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
            />
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(pass5RichSchema) }}
            />
            {children}
        </>
    );
}
