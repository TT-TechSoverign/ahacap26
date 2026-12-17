import { Metadata } from 'next';

export const metadata: Metadata = {
    title: {
        absolute: '6,000–10,000 BTU Bedroom Window ACs Oahu ($395+) | Affordable Home A/C'
    },
    description: 'In-Stock 6,000–10,000 BTU LG & GE Bedroom Window ACs ($395–$650) in Waipahu, Oahu. Standard 115V plug, 44dB inverter & $45 Rebate • (808) 488-1111.',
    alternates: {
        canonical: 'https://www.affordablehome-ac.com/small-room-window-ac-6000-8000-btu',
    },
    openGraph: {
        title: '6,000–10,000 BTU Bedroom Window ACs Oahu ($395+) | Affordable Home A/C',
        description: 'In-Stock 6,000–10,000 BTU LG & GE Bedroom Window ACs ($395–$650) in Waipahu, Oahu. Standard 115V plug, 44dB inverter & $45 Rebate • (808) 488-1111.',
        url: 'https://www.affordablehome-ac.com/small-room-window-ac-6000-8000-btu',
        siteName: 'Affordable Home A/C',
        type: 'website',
        images: [
            {
                url: 'https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp',
                width: 1600,
                height: 1000,
                alt: 'Small Room Window AC 6000 to 10000 BTU Oahu',
            }
        ]
    },
    twitter: {
        card: 'summary_large_image',
        title: '6,000–10,000 BTU Bedroom Window ACs Oahu ($395+) | Affordable Home A/C',
        description: 'In-Stock 6,000–10,000 BTU LG & GE Bedroom Window ACs ($395–$650) in Waipahu, Oahu. Standard 115V plug, 44dB inverter & $45 Rebate • (808) 488-1111.',
        images: ['https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp'],
    }
};

const smallRoomFaqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": [
        {
            "@type": "Question",
            "name": "Can a 6,000 or 8,000 BTU window AC plug into a regular wall outlet?",
            "acceptedAnswer": {
                "@type": "Answer",
                "text": "Yes! Both 6,000 and 8,000 BTU units use standard 115-volt 3-prong household plugs (NEMA 5-15P) and draw very low running amps, so they operate safely on standard 15-amp residential circuits without tripping breakers."
            }
        },
        {
            "@type": "Question",
            "name": "What room size does an 8,000 BTU window AC cool in Hawaii?",
            "acceptedAnswer": {
                "@type": "Answer",
                "text": "An 8,000 BTU unit cools bedrooms up to 280 sq. ft. in uninsulated single-wall Hawaii homes with trade-wind or afternoon sun exposure (and up to 350 sq. ft. in insulated AHAM-rated rooms)."
            }
        },
        {
            "@type": "Question",
            "name": "How quiet are the 6,000 and 8,000 BTU LG Dual Inverter & GE models?",
            "acceptedAnswer": {
                "@type": "Answer",
                "text": "In low sleep mode, LG Dual Inverter bedroom models operate at just 44 dB—quieter than a normal conversational whisper—while budget LG Standard (52 dB) and GE 8,200 BTU 26-inch Built-In (54 dB) models provide dependable, steady airflow."
            }
        },
        {
            "@type": "Question",
            "name": "Do these models qualify for the $45 Hawaii Energy cash rebate?",
            "acceptedAnswer": {
                "@type": "Answer",
                "text": "Yes! Qualifying Energy Star certified Dual Inverter window ACs qualify for an official $45 cash rebate from Hawaii Energy. We provide the official pre-approved application form PDF."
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
            "name": "Oahu Window AC Shop",
            "item": "https://www.affordablehome-ac.com/shop"
        },
        {
            "@type": "ListItem",
            "position": 3,
            "name": "Small Room Window ACs (6,000\u20138,000 BTU)",
            "item": "https://www.affordablehome-ac.com/small-room-window-ac-6000-8000-btu"
        }
    ]
};

const pass5RichSchema = {
    "@context": "https://schema.org",
    "@graph": [
        {
            "@type": "CollectionPage",
            "@id": "https://www.affordablehome-ac.com/small-room-window-ac-6000-8000-btu#collection",
            "url": "https://www.affordablehome-ac.com/small-room-window-ac-6000-8000-btu",
            "name": "6,000 & 8,000 BTU Small Bedroom Window ACs Oahu ($395–$1,000)",
            "description": "Compact 115V 6,000, 7,600, 8,000, and 8,200 BTU LG & GE Window Air Conditioners in stock in Waipahu for Oahu bedrooms, dorms, and home offices.",
            "mainEntity": {
                "@type": "ItemList",
                "name": "6,000 & 8,000 BTU Small Bedroom Window ACs Oahu ($395–$1,000) — Canonical Waipahu Models",
                "numberOfItems": 5,
                "itemListElement": [
                    {
                        "@type": "ListItem",
                        "position": 1,
                        "name": "LG 8,000 BTU Standard (LW8024RD)",
                        "url": "https://www.affordablehome-ac.com/shop/11-lg-8-000-btu-lw8024rd"
                    },
                    {
                        "@type": "ListItem",
                        "position": 2,
                        "name": "LG Dual Inverter 6,000 BTU (LW6023IVSM)",
                        "url": "https://www.affordablehome-ac.com/shop/1-lg-dual-inverter-6-000-btu-lw6023ivsm"
                    },
                    {
                        "@type": "ListItem",
                        "position": 3,
                        "name": "LG Dual Inverter 8,000 BTU (LW8022IVSM)",
                        "url": "https://www.affordablehome-ac.com/shop/2-lg-dual-inverter-8-000-btu-lw8022ivsm"
                    },
                    {
                        "@type": "ListItem",
                        "position": 4,
                        "name": "LG 7,600 BTU Cool + Heat (LW8023HRSM)",
                        "url": "https://www.affordablehome-ac.com/shop/8-lg-7-600-btu-lw8023hrsm"
                    },
                    {
                        "@type": "ListItem",
                        "position": 5,
                        "name": "GE 8,200 BTU 26\" Built-In (AJCQ08AWJ)",
                        "url": "https://www.affordablehome-ac.com/shop/13-ge-8-200-btu-ajcq08awj"
                    }
                ]
            }
        },
        {
            "@type": "HVACBusiness",
            "@id": "https://www.affordablehome-ac.com/small-room-window-ac-6000-8000-btu#localbusiness",
            "parentOrganization": {
                "@id": "https://www.affordablehome-ac.com/#hvacbusiness"
            },
            "name": "Affordable Home A/C",
            "image": "https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp",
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
            },
            "aggregateRating": {
                "@type": "AggregateRating",
                "ratingValue": "4.9",
                "reviewCount": "142",
                "bestRating": "5",
                "worstRating": "1"
            }
        }
    ]
};

export default function SmallRoomAcLayout({ children }: { children: React.ReactNode }) {
    return (
        <>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(smallRoomFaqSchema).replace(/</g, '\\u003c') }}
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
