'use client';

import React from 'react';
import { OahuPillarPageBody, OahuPillarPageProps } from '@/components/OahuPillarPageBody';

const PAGE_DATA: OahuPillarPageProps = {
    "breadcrumbs": [
        {
            "name": "Shop Window ACs",
            "href": "/shop"
        },
        {
            "name": "Commercial Window ACs Oahu",
            "href": "/commercial-window-ac-oahu"
        },
        {
            "name": "Property Manager & Landlord Supply"
        }
    ],
    "badge": "Tenant-Turnover Ready in Waipahu • Standardized LG & GE SKUs • Itemized Quotes",
    "h1Main": "Oahu Property Manager & Landlord",
    "h1Highlight": "Window AC Supply, Swap & Cleaning Hub",
    "leadParagraph": "When a tenant's bedroom or living-room air conditioner dies during an August heat wave in Honolulu, Makiki, Pearl City, Waipahu, or Kapolei, waiting 3 weeks for mainland freight creates habitability complaints and rent credits. Affordable Home A/C supports Oahu property managers, AOAO resident managers, and independent landlords with local Waipahu warehouse inventory ($395–$1,200), standardized 26-inch condo wall-sleeve replacements, and between-tenant antimicrobial coil sanitization.",
    "primaryCta": {
        "label": "Browse Live Waipahu Warehouse Stock",
        "href": "/shop"
    },
    "phoneEventLabel": "Property Manager Call",
    "table": {
        "id": "oahu-property-manager-sku-standardization-table",
        "eyebrow": "STANDARDIZED FLEET SKUS FOR OAHU RENTALS & CONDOS",
        "heading": "Recommended LG & GE Models by Rental Property Type",
        "intro": "Standardizing across 4 to 5 proven LG and GE chassis sizes lets maintenance teams swap units in minutes without re-cutting window panels or wall sleeves:",
        "caption": "Recommended Waipahu in-stock LG and GE window and built-in AC models for Oahu rentals, walk-ups, condos, and offices.",
        "columns": [
            "Property / Room Type",
            "Recommended SKU",
            "Waipahu Price",
            "Chassis / Electrical",
            "Why Landlords Standardize On It"
        ],
        "rows": [
            {
                "rowHeader": "Walk-Up Bedroom / Tenant-Paid Power",
                "cells": [
                    "LG LW8024RD (8,000 BTU)",
                    "$395",
                    "19.6\"W Top-Mount • 115V",
                    "Lowest upfront cost + Gold Fin salt protection"
                ],
                "highlight": true
            },
            {
                "rowHeader": "Mid-Size Living / Studio Turnover",
                "cells": [
                    "LG LW1217ERSM1 (12,000 BTU)",
                    "$625",
                    "23.6\"W Slide-Out • 115V",
                    "Slide-out serviceability + ThinQ Wi-Fi"
                ],
                "highlight": false
            },
            {
                "rowHeader": "Owner-Occupied / Master Rental",
                "productIds": [1, 4],
                "cells": [
                    "LG LW6023IVSM / LW1222IVSM",
                    "$560 / $745",
                    "44 dB Dual Inverter • 115V",
                    "Zero noise complaints + $45 HI Energy rebate"
                ],
                "highlight": false
            },
            {
                "rowHeader": "Honolulu 26\" Thru-Wall Condo",
                "productIds": [13, 15],
                "cells": [
                    "GE AJCQ08AWJ / AJCQ12AXXWA",
                    "$1,000 / $1,200",
                    "True 26\" Built-In • 115V",
                    "AOAO compliant + 2-Yr Full / 5-Yr Sealed Warranty"
                ],
                "highlight": true
            },
            {
                "rowHeader": "Rusted Condo Wall Sleeve Swap",
                "cells": [
                    "GE RAB26A Galvanized Sleeve",
                    "$275",
                    "15.6\"H x 26\"W x 16.9\"D",
                    "Stops inter-floor water leaks & ceiling claims"
                ],
                "highlight": false
            }
        ],
        "footnote": "Same-day/next-day Waipahu warehouse pickup by appointment (94-150 Leoleo St #203) or $50 flat curbside delivery across 21 covered Oahu residential communities."
    },
    "deepDiveEyebrow": "BUILT FOR OAHU PROPERTY MANAGEMENT WORKFLOWS",
    "deepDiveHeading": "4 Ways We Eliminate Rental AC Headaches",
    "deepDiveIntro": "From single-unit condo landlords on the mainland to portfolio managers overseeing 50+ Oahu doors, our workflow keeps tenants cool and documentation clean:",
    "cards": [
        {
            "code": "01",
            "title": "Same-Week Tenant-Emergency Stock in Waipahu",
            "paragraphs": [
                "Big-box retail shelves routinely sell out of 12,000 BTU 115V units and 26-inch built-in condo chassis every late summer.",
                "Our dedicated Waipahu distribution bay (94-150 Leoleo St. #203) stocks 16 curated LG & GE SKUs so your maintenance tech can pick up a factory-sealed replacement the same day by appointment — or our crew can deliver or install by appointment."
            ],
            "bullets": [
                "Live inventory counts synced directly on affordablehome-ac.com/shop",
                "Instant itemized Stripe receipts with 4.712% Oahu GET broken out cleanly for accounting"
            ]
        },
        {
            "code": "02",
            "title": "AOAO & Resident Manager 26\" Condo Compliance",
            "paragraphs": [
                "Improvised window units stuffed into high-rise wall sleeves trigger immediate AOAO violation letters and downstairs leak liability.",
                "We stock genuine solid-side GE AJCQ Built-In units (backed by GE's 2-Year Full Parts & Labor + 5-Year Sealed System warranty) plus heavy-gauge RAB26A sleeves with RAG13A aluminum grilles."
            ],
            "bullets": [
                "Insured Oahu Cooling Specialists • Est. 2005",
                "Clean floor drop cloths protect tenant flooring from entry to window"
            ]
        },
        {
            "code": "03",
            "title": "Between-Tenant Antimicrobial Coil & Odor Turnovers",
            "paragraphs": [
                "Nothing sours a new lease walkthrough faster than switching on the bedroom AC and blasting the incoming tenant with stale mildew, pet dander, or cooking odors from the prior occupant.",
                "Add a by-appointment Window AC Deep Coil & Blower Sanitization to your turnover checklist to restore crisp airflow and extend equipment life by years."
            ],
            "bullets": [
                "Eradicates 'dirty sock' evaporator odor before move-in inspection",
                "Clears algae-clogged slinger pans before they drip onto new LVP flooring"
            ]
        },
        {
            "code": "04",
            "title": "Direct Phone Coordination With Tenants ($0 Estimate)",
            "paragraphs": [
                "Managing an Oahu rental remotely from the mainland or neighbor islands? Submit a $0 Free In-Home Estimate request with your property address and tenant contact notes.",
                "Our dispatch desk coordinates scheduling directly with your tenant by phone and provides you with a clear itemized quote before any technician work proceeds — zero upfront credit card gate."
            ],
            "bullets": [
                "Transparent Clean-vs-Replace verdict so owners never waste repair funds",
                "Pre-approved $45 Hawaii Energy rebate PDF provided for qualifying HECO accounts"
            ]
        }
    ],
    "checklist": {
        "eyebrow": "PROPERTY MANAGER & LANDLORD FAST-TRACK",
        "heading": "How to Standardize Your Rental Cooling Today",
        "description": "Whether replacing one failed unit or refreshing multiple apartments between leases:",
        "items": [
            "Maintenance tech picking up? Order online at /shop and choose $0 Free Waipahu Warehouse Pickup by appointment.",
            "Need full-service removal & custom jalousie/sleeve installation? Submit a $0 Estimate request with tenant access notes.",
            "Record your unit's model & window dimensions once so future replacements slide into existing brackets/sleeves in half the time.",
            "Schedule 12-month coil & drain-pan sanitization on coastal Kailua, Ewa Beach, and Honolulu rentals to prevent leak claims."
        ],
        "relatedLinks": [
            {
                "label": "Commercial & Office Window ACs Oahu",
                "href": "/commercial-window-ac-oahu"
            },
            {
                "label": "Commercial AC Cleaning (Offices & Multi-Unit)",
                "href": "/commercial-ac-cleaning-oahu"
            },
            {
                "label": "Condo & Townhouse HOA AC Rules Oahu",
                "href": "/condo-townhouse-window-ac-hoa-rules-oahu"
            },
            {
                "label": "GE 26\" Built-In Wall Sleeve Guide",
                "href": "/shop/ge-built-in-wall-ac-oahu"
            }
        ]
    },
    "faqsHeading": "Oahu Property Manager & Landlord Window AC FAQs",
    "faqs": [
        {
            "q": "Do you provide itemized receipts showing Hawaii GET tax for property-management accounting?",
            "a": "Yes. Every online order and service invoice includes a clean, itemized receipt breaking out equipment pricing, optional $50 Oahu delivery, and exact 4.712% Oahu General Excise Tax (GET) for owner statements and Schedule E records."
        },
        {
            "q": "Can an off-island landlord order a replacement AC or schedule an estimate for an Oahu tenant?",
            "a": "Absolutely. Off-island owners and Honolulu property managers routinely coordinate through us. Request a $0 Free In-Home Estimate online or call (808) 488-1111—our dispatch desk contacts your tenant to arrange the window inspection and sends you the itemized quote for approval before work begins."
        },
        {
            "q": "Which model has the longest factory warranty for condo rentals?",
            "a": "Our GE 26-inch Built-In Through-the-Wall series (AJCQ08AWJ $1,000, AJCQ10AWJ $1,100, and AJCQ12AXXWA $1,200) includes an industry-leading 2-Year Full Parts & Labor / 5-Year Sealed System manufacturer warranty, while all LG models include a 1-Year Parts & Labor manufacturer warranty."
        },
        {
            "q": "Can our building maintenance staff pick up multiple units at your Waipahu warehouse?",
            "a": "Yes! Place your order online to reserve live inventory and select Free Waipahu Warehouse Pickup by appointment at 94-150 Leoleo St. #203, Waipahu, HI 96797. Our team stages your cartons upright for fast loading into pickup trucks or cargo vans."
        }
    ],
    "quickShopModelIds": [
        11,
        12,
        13,
        15
    ],
    "quickShopTitle": "Order Tenant-Turnover LG & GE Inventory Online ($395–$1,200)",
    "quickShopSubheading": "Immediate Waipahu warehouse staging by appointment or $50 flat Oahu delivery.",
    "eeatTopicTitle": "Oahu Property Manager, Landlord & Multi-Unit Window AC Supply & Service Guide",
    "reviewsTitle": "Oahu Property Manager, Condo & Homeowner Reviews",
    "reviewsSubtitle": "Trusted across Honolulu, Waipahu, Pearl City, Kapolei, and Kailua since 2005"
};

export default function PillarRoutePage() {
    return (
        <main className="bg-[#0a0e14] text-white min-h-screen selection:bg-primary selection:text-white pt-[92px] md:pt-[180px] pb-36 lg:pb-24">
            <OahuPillarPageBody {...PAGE_DATA} />
        </main>
    );
}
