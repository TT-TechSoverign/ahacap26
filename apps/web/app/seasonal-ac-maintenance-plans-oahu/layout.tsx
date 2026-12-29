import { Metadata } from 'next';

export const metadata: Metadata = {
    title: {
        absolute: 'Seasonal Window AC Cleaning Oahu ($0 Estimate) | Affordable Home A/C'
    },
    description: '$0 Free Estimate • (808) 488-1111. Keep your Oahu Window AC ice-cold year-round with 6- and 12-month deep coil cleaning, antimicrobial pan care & amp checks.',
    alternates: {
        canonical: 'https://www.affordablehome-ac.com/seasonal-ac-maintenance-plans-oahu',
    },
    openGraph: {
        title: 'Seasonal Window AC Cleaning Oahu ($0 Estimate) | Affordable Home A/C',
        description: '$0 Free Estimate • (808) 488-1111. Keep your Oahu Window AC ice-cold year-round with 6- and 12-month deep coil cleaning, antimicrobial pan care & amp checks.',
        url: 'https://www.affordablehome-ac.com/seasonal-ac-maintenance-plans-oahu',
        siteName: 'Affordable Home A/C',
        type: 'website',
        images: [
            {
                url: 'https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/window-ac-maintenance-hero-bg-1.webp',
                width: 1600,
                height: 1000,
                alt: 'Seasonal AC Maintenance Plans Oahu Hawaii',
            }
        ]
    },
    twitter: {
        card: 'summary_large_image',
        title: 'Seasonal Window AC Cleaning Oahu ($0 Estimate) | Affordable Home A/C',
        description: '$0 Free Estimate • (808) 488-1111. Keep your Oahu Window AC ice-cold year-round with 6- and 12-month deep coil cleaning, antimicrobial pan care & amp checks.',
        images: ['https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/window-ac-maintenance-hero-bg-1.webp'],
    }
};

const seasonalPlanFaqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": [
        {
            "@type": "Question",
            "name": "How often does an air conditioner need maintenance on Oahu?",
            "acceptedAnswer": {
                "@type": "Answer",
                "text": "Because Oahu combines high humidity (often 80%+) with airborne sea salt particles, units degrade much faster than on the mainland. We recommend servicing living areas every 6 months and bedroom units at least once a year."
            }
        },
        {
            "@type": "Question",
            "name": "Will regular maintenance lower my HECO electricity bill?",
            "acceptedAnswer": {
                "@type": "Answer",
                "text": "Absolutely. A 1/16-inch layer of dirt and mold on your evaporator coil forces your compressor to run 30% longer to achieve the same cooling effect. At HECO's ~44.2¢/kWh residential rate, regular cleanings can save $40 to $90 every single month."
            }
        },
        {
            "@type": "Question",
            "name": "Are there restrictive long-term auto-renewal contracts?",
            "acceptedAnswer": {
                "@type": "Answer",
                "text": "Zero restrictive contracts. We provide on-demand seasonal Window AC maintenance and filter/coil care whenever you are ready. We also offer automated courtesy email or phone reminders when your seasonal window approaches."
            }
        },
        {
            "@type": "Question",
            "name": "What brands and equipment do you maintain?",
            "acceptedAnswer": {
                "@type": "Answer",
                "text": "We service and replace all residential and commercial Window Air Conditioner units across Oahu, specializing in LG Dual Inverter and GE high-efficiency models."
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
            "name": "Seasonal Window AC Coil Cleaning Plans",
            "item": "https://www.affordablehome-ac.com/seasonal-ac-maintenance-plans-oahu"
        }
    ]
};

const pass5RichSchema = {
    "@context": "https://schema.org",
    "@type": "Service",
    "@id": "https://www.affordablehome-ac.com/seasonal-ac-maintenance-plans-oahu#service",
    "name": "Seasonal Window AC Cleaning & Maintenance Oahu ($0 Estimate) | (808) 488-1111",
    "serviceType": "Seasonal Window AC Cleaning & Maintenance Oahu ($0 Estimate) | (808) 488-1111",
    "url": "https://www.affordablehome-ac.com/seasonal-ac-maintenance-plans-oahu",
    "image": [
        "https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp",
        "https://www.affordablehome-ac.com/assets/window-unit-images/ge-units/ge-performance-series-unit-photos-1600x1000/ge-AJCQ12AXXWA-115V-Front-1600x1000.webp",
        "https://www.affordablehome-ac.com/assets/window-unit-images/3d-fit/product_4_fit_cutaway.webp",
        "https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/window-ac-maintenance-hero-bg-1.webp"
    ],
    "description": "$0 Free Estimate • (808) 488-1111. Keep your Oahu Window AC ice-cold year-round with 6- and 12-month deep coil cleaning, antimicrobial pan care & amp checks.",
    "provider": {
        "@type": "HVACBusiness",
        "@id": "https://www.affordablehome-ac.com/seasonal-ac-maintenance-plans-oahu#localbusiness",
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

export default function SeasonalMaintenanceLayout({ children }: { children: React.ReactNode }) {
    return (
        <>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(seasonalPlanFaqSchema) }}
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
