import { Metadata } from 'next';

export const metadata: Metadata = {
    title: {
        absolute: 'Black Mold in Window AC Oahu ($0 Free Estimate) | Affordable Home A/C'
    },
    description: '$0 Free Estimate • (808) 488-1111. Stop black mold spores & musty odors blowing from your Oahu Window AC. Deep coil & blower sanitization or new LG/GE ($395+).',
    alternates: {
        canonical: 'https://www.affordablehome-ac.com/black-mold-in-ac-health-risks-hawaii',
    },
    openGraph: {
        title: 'Black Mold in Window AC Oahu ($0 Free Estimate) | Affordable Home A/C',
        description: '$0 Free Estimate • (808) 488-1111. Stop black mold spores & musty odors blowing from your Oahu Window AC. Deep coil & blower sanitization or new LG/GE ($395+).',
        url: 'https://www.affordablehome-ac.com/black-mold-in-ac-health-risks-hawaii',
        siteName: 'Affordable Home A/C',
        type: 'website',
        images: [
            {
                url: 'https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/window-ac-maintenance-hero-bg-1.webp',
                width: 1600,
                height: 1000,
                alt: 'Black Mold in AC Health Risks Hawaii Oahu',
            }
        ]
    },
    twitter: {
        card: 'summary_large_image',
        title: 'Black Mold in Window AC Oahu ($0 Free Estimate) | Affordable Home A/C',
        description: '$0 Free Estimate • (808) 488-1111. Stop black mold spores & musty odors blowing from your Oahu Window AC. Deep coil & blower sanitization or new LG/GE ($395+).',
        images: ['https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/window-ac-maintenance-hero-bg-1.webp'],
    }
};

const blackMoldFaqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": [
        {
            "@type": "Question",
            "name": "What are the health risks of black mold inside an air conditioner?",
            "acceptedAnswer": {
                "@type": "Answer",
                "text": "When mold colonies establish inside your AC blower wheel, mycotoxins and millions of microscopic spores are propelled into the room. This can cause persistent coughing, wheezing, watery eyes, sinus infections, chronic fatigue, and severe asthma attacks in sensitive individuals."
            }
        },
        {
            "@type": "Question",
            "name": "How do I know if black spots on my AC vents are mold?",
            "acceptedAnswer": {
                "@type": "Answer",
                "text": "Common HVAC molds in Oahu include Cladosporium, Penicillium, and Aspergillus. If you see black, dark green, or fuzzy speckles coating the air outlet louvers, inside the fan barrel, or along the bottom edge of the plastic chassis, active colonization has taken place."
            }
        },
        {
            "@type": "Question",
            "name": "Why does mold love Hawaii air conditioners so much?",
            "acceptedAnswer": {
                "@type": "Answer",
                "text": "Our year-round high humidity (often 75% to 85%), combined with dark, damp indoor coils during cooling cycles and tropical ambient warmth, creates an ideal incubator. Units left uncleaned for over 12 months in windward or coastal areas almost universally harbor mold."
            }
        },
        {
            "@type": "Question",
            "name": "How does Affordable Home A/C safely resolve moldy Window ACs?",
            "acceptedAnswer": {
                "@type": "Answer",
                "text": "For lightly soiled newer window units, we provide on-site coil and filter sanitization with floor drop cloths to protect your home. For older window units with deep black mold colonization inside the sealed air channels, we supply and install brand-new, spore-free LG Dual Inverter and GE window units directly from our Waipahu warehouse."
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
            "name": "Window AC Mold & Spore Remediation",
            "item": "https://www.affordablehome-ac.com/black-mold-in-ac-health-risks-hawaii"
        }
    ]
};

const pass5RichSchema = {
    "@context": "https://schema.org",
    "@type": "Service",
    "@id": "https://www.affordablehome-ac.com/black-mold-in-ac-health-risks-hawaii#service",
    "name": "Black Mold in Window AC Hawaii ($0 Estimate) | Deep Sanitization Oahu",
    "serviceType": "Black Mold in Window AC Hawaii ($0 Estimate) | Deep Sanitization Oahu",
    "url": "https://www.affordablehome-ac.com/black-mold-in-ac-health-risks-hawaii",
    "image": [
        "https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp",
        "https://www.affordablehome-ac.com/assets/window-unit-images/ge-units/ge-performance-series-unit-photos-1600x1000/ge-AJCQ12AXXWA-115V-Front-1600x1000.webp",
        "https://www.affordablehome-ac.com/assets/window-unit-images/3d-fit/product_4_fit_cutaway.webp",
        "https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/window-ac-maintenance-hero-bg-1.webp"
    ],
    "description": "$0 Free Estimate • (808) 488-1111. Stop black mold spores & musty odors blowing from your Oahu Window AC. Deep coil & blower sanitization or new LG/GE ($395+).",
    "provider": {
        "@type": "HVACBusiness",
        "@id": "https://www.affordablehome-ac.com/black-mold-in-ac-health-risks-hawaii#localbusiness",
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

export default function BlackMoldAcLayout({ children }: { children: React.ReactNode }) {
    return (
        <>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(blackMoldFaqSchema).replace(/</g, '\\u003c') }}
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
