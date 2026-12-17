import { Metadata } from 'next';

export const metadata: Metadata = {
    title: {
        absolute: 'Window AC Mold Cleaning Oahu ($0 Free Estimate) | Affordable Home A/C'
    },
    description: '$0 Free Estimate • (808) 488-1111. Clinical Oahu Window AC black mold removal, blower wheel scrub & antimicrobial coil sanitization with floor drop cloths.',
    alternates: {
        canonical: 'https://www.affordablehome-ac.com/ac-mold-removal-cleaning-oahu',
    },
    openGraph: {
        title: 'Window AC Mold Cleaning Oahu ($0 Free Estimate) | Affordable Home A/C',
        description: '$0 Free Estimate • (808) 488-1111. Clinical Oahu Window AC black mold removal, blower wheel scrub & antimicrobial coil sanitization with floor drop cloths.',
        url: 'https://www.affordablehome-ac.com/ac-mold-removal-cleaning-oahu',
        siteName: 'Affordable Home A/C',
        type: 'website',
        images: [
            {
                url: 'https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/window-ac-maintenance-hero-bg-1.webp',
                width: 1600,
                height: 1000,
                alt: 'AC Mold Removal Cleaning Oahu',
            }
        ]
    },
    twitter: {
        card: 'summary_large_image',
        title: 'Window AC Mold Cleaning Oahu ($0 Free Estimate) | Affordable Home A/C',
        description: '$0 Free Estimate • (808) 488-1111. Clinical Oahu Window AC black mold removal, blower wheel scrub & antimicrobial coil sanitization with floor drop cloths.',
        images: ['https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/window-ac-maintenance-hero-bg-1.webp'],
    }
};

const acMoldFaqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": [
        {
            "@type": "Question",
            "name": "How does mold grow inside my air conditioner in Hawaii?",
            "acceptedAnswer": {
                "@type": "Answer",
                "text": "Oahu's year-round 80%+ humidity combined with dark, damp indoor evaporator coils creates the ideal breeding ground for mold spores like Cladosporium and Aspergillus. Over months, spores colonize the cylindrical blower wheel and drip pan, blowing microscopic allergens into your home every time the unit runs."
            }
        },
        {
            "@type": "Question",
            "name": "What is the best solution for mold inside a Window AC?",
            "acceptedAnswer": {
                "@type": "Answer",
                "text": "For lightly soiled newer window units, routine filter washing, surface coil sanitization, and drain pan treatment keep mold away. For older window units with heavy black mold caked inside the sealed Styrofoam air channels, upgrading to a brand-new factory-sealed LG Dual Inverter ($560+ with a $45 Hawaii Energy rebate) is the cleanest and most economical long-term solution."
            }
        },
        {
            "@type": "Question",
            "name": "Will the service process make a water mess on my walls or floor?",
            "acceptedAnswer": {
                "@type": "Answer",
                "text": "Zero water mess. Our technicians lay protective floor drop cloths directly under the window opening during service or unit replacement, keeping your home spotless."
            }
        },
        {
            "@type": "Question",
            "name": "How often should Oahu homeowners clean their AC filters and coils?",
            "acceptedAnswer": {
                "@type": "Answer",
                "text": "In humid island microclimates like Kaneohe, Kailua, Manoa, and coastal Ewa Beach, we recommend washing slide-out filters every 2–4 weeks and scheduling seasonal maintenance every 6 to 12 months."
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
            "name": "Window AC Mold & Mildew Deep Cleaning",
            "item": "https://www.affordablehome-ac.com/ac-mold-removal-cleaning-oahu"
        }
    ]
};

const pass5RichSchema = {
    "@context": "https://schema.org",
    "@type": "Service",
    "@id": "https://www.affordablehome-ac.com/ac-mold-removal-cleaning-oahu#service",
    "name": "Window AC Mold Removal & Deep Cleaning Oahu ($0 Estimate) | (808) 488-1111",
    "serviceType": "Window AC Mold Removal & Deep Cleaning Oahu ($0 Estimate) | (808) 488-1111",
    "url": "https://www.affordablehome-ac.com/ac-mold-removal-cleaning-oahu",
    "image": [
        "https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp",
        "https://www.affordablehome-ac.com/assets/window-unit-images/ge-units/ge-performance-series-unit-photos-1600x1000/ge-AJCQ12AXXWA-115V-Front-1600x1000.webp",
        "https://www.affordablehome-ac.com/assets/window-unit-images/3d-fit/product_4_fit_cutaway.webp",
        "https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/window-ac-maintenance-hero-bg-1.webp"
    ],
    "description": "$0 Free Estimate • (808) 488-1111. Clinical Oahu Window AC black mold removal, blower wheel scrub & antimicrobial coil sanitization with floor drop cloths.",
    "provider": {
        "@type": "HVACBusiness",
        "@id": "https://www.affordablehome-ac.com/ac-mold-removal-cleaning-oahu#localbusiness",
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

export default function AcMoldRemovalLayout({ children }: { children: React.ReactNode }) {
    return (
        <>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(acMoldFaqSchema) }}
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
