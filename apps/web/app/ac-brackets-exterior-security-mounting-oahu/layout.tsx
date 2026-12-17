import { Metadata } from 'next';

export const metadata: Metadata = {
    title: {
        absolute: 'Window AC Exterior Support Brackets Oahu ($0 Est.) | Affordable Home A/C'
    },
    description: '$0 Free Estimate • (808) 488-1111. Heavy-duty exterior Window AC support brackets & mounting across Oahu for 6,000–23,500 BTU LG & GE units. Zero sill damage.',
    alternates: {
        canonical: 'https://www.affordablehome-ac.com/ac-brackets-exterior-security-mounting-oahu',
    },
    openGraph: {
        title: 'Window AC Exterior Support Brackets Oahu ($0 Est.) | Affordable Home A/C',
        description: '$0 Free Estimate • (808) 488-1111. Heavy-duty exterior Window AC support brackets & mounting across Oahu for 6,000–23,500 BTU LG & GE units. Zero sill damage.',
        url: 'https://www.affordablehome-ac.com/ac-brackets-exterior-security-mounting-oahu',
        siteName: 'Affordable Home A/C',
        type: 'website',
        images: [
            {
                url: 'https://www.affordablehome-ac.com/assets/window-unit-images/3d-fit/product_4_fit_cutaway.webp',
                width: 1600,
                height: 1000,
                alt: 'AC Exterior Support Brackets Oahu',
            }
        ]
    },
    twitter: {
        card: 'summary_large_image',
        title: 'Window AC Exterior Support Brackets Oahu ($0 Est.) | Affordable Home A/C',
        description: '$0 Free Estimate • (808) 488-1111. Heavy-duty exterior Window AC support brackets & mounting across Oahu for 6,000–23,500 BTU LG & GE units. Zero sill damage.',
        images: ['https://www.affordablehome-ac.com/assets/window-unit-images/3d-fit/product_4_fit_cutaway.webp'],
    }
};

const acBracketsFaqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": [
        {
            "@type": "Question",
            "name": "Why are standard exterior support brackets necessary for window ACs?",
            "acceptedAnswer": {
                "@type": "Answer",
                "text": "Window air conditioners weigh between 50 and 140 lbs, with over 70% of the weight hanging outside the window. Standard exterior support brackets anchor to the exterior wall sill to bear this cantilever load, preventing your window frame or vinyl sill from warping, cracking, or collapsing."
            }
        },
        {
            "@type": "Question",
            "name": "Are exterior window AC brackets required for second-story installations?",
            "acceptedAnswer": {
                "@type": "Answer",
                "text": "Yes. On second-story installations, exterior support brackets are essential for safety, ensuring the unit cannot tip backwards or shift during severe trade wind storms."
            }
        },
        {
            "@type": "Question",
            "name": "Are brackets included with installation?",
            "acceptedAnswer": {
                "@type": "Answer",
                "text": "Standard window AC installation covers standard mounting. Heavy-duty standard exterior support brackets and custom sill anchoring hardware are available as an additional cost option depending on window frame and exterior wall construction."
            }
        },
        {
            "@type": "Question",
            "name": "Will bracket installation damage my window sill?",
            "acceptedAnswer": {
                "@type": "Answer",
                "text": "Our technicians use rubber-dampened foot pads and precision mounting screws that distribute the weight without crushing wooden sills or puncturing vinyl water channels."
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
            "name": "Window AC Installation",
            "item": "https://www.affordablehome-ac.com/window-ac-installation"
        },
        {
            "@type": "ListItem",
            "position": 3,
            "name": "Exterior Window AC Support Brackets",
            "item": "https://www.affordablehome-ac.com/ac-brackets-exterior-security-mounting-oahu"
        }
    ]
};

const pass5RichSchema = {
    "@context": "https://schema.org",
    "@type": "Service",
    "@id": "https://www.affordablehome-ac.com/ac-brackets-exterior-security-mounting-oahu#service",
    "name": "Exterior Window AC Support Brackets Oahu ($0 Estimate) | (808) 488-1111",
    "serviceType": "Exterior Window AC Support Brackets Oahu ($0 Estimate) | (808) 488-1111",
    "url": "https://www.affordablehome-ac.com/ac-brackets-exterior-security-mounting-oahu",
    "image": [
        "https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp",
        "https://www.affordablehome-ac.com/assets/window-unit-images/ge-units/ge-performance-series-unit-photos-1600x1000/ge-AJCQ12AXXWA-115V-Front-1600x1000.webp",
        "https://www.affordablehome-ac.com/assets/window-unit-images/3d-fit/product_4_fit_cutaway.webp",
        "https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/window-ac-maintenance-hero-bg-1.webp"
    ],
    "description": "$0 Free Estimate • (808) 488-1111. Heavy-duty exterior Window AC support brackets & mounting across Oahu for 6,000–23,500 BTU LG & GE units. Zero sill damage.",
    "provider": {
        "@type": "HVACBusiness",
        "@id": "https://www.affordablehome-ac.com/ac-brackets-exterior-security-mounting-oahu#localbusiness",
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

export default function AcBracketsLayout({ children }: { children: React.ReactNode }) {
    return (
        <>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(acBracketsFaqSchema).replace(/</g, '\\u003c') }}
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
