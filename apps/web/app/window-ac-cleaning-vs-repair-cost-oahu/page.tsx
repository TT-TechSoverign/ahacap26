'use client';

import React from 'react';
import { OahuPillarPageBody, OahuPillarPageProps } from '@/components/OahuPillarPageBody';

const PAGE_DATA: OahuPillarPageProps = {
    "breadcrumbs": [
        {
            "name": "Window AC Cleaning Oahu",
            "href": "/ac-cleaning-oahu"
        },
        {
            "name": "Clean vs. Replace Calculator",
            "href": "/clean-vs-replace-window-ac"
        },
        {
            "name": "Cleaning vs. Repair vs. Replace Matrix"
        }
    ],
    "badge": "Honest Oahu Clean-vs-Replace Guidance • Floor Drop-Cloth Protected • $0 Estimate",
    "h1Main": "Clean, Repair, or Replace?",
    "h1Highlight": "Oahu Window AC Lifespan & ROI Guide",
    "leadParagraph": "When an Oahu window air conditioner starts smelling musty, dripping condensate onto the sill, or blowing lukewarm air, homeowners face a practical question: is it worth paying to deep-clean or repair this machine, or does buying a brand-new Waipahu unit ($395–$1,200) save more money? Because we perform BOTH on-site antimicrobial coil cleaning AND factory-direct LG & GE warehouse sales, our specialists give you unvarnished math with a $0 Free In-Home Estimate.",
    "primaryCta": {
        "label": "Request $0 Clean-vs-Replace Estimate",
        "href": "/clean-vs-replace-window-ac"
    },
    "phoneEventLabel": "Clean Repair Replace Call",
    "table": {
        "id": "oahu-clean-repair-replace-decision-table",
        "eyebrow": "OAHU AGE, SYMPTOM & COST-EFFICIENCY DECISION MATRIX",
        "heading": "When to Deep-Clean vs. Repair vs. Replace Your Window AC",
        "intro": "Evaluate your unit's age, coastal salt exposure, and failure mode using our Waipahu field technician rubric:",
        "caption": "Decision matrix comparing window AC deep cleaning, minor electrical repair, and full unit replacement across Oahu unit ages and symptoms.",
        "columns": [
            "Unit Age & Condition",
            "Primary Symptom",
            "Underlying Oahu Cause",
            "Smartest Financial Move"
        ],
        "rows": [
            {
                "rowHeader": "1–5 Yrs • LG/GE Inverter",
                "serviceAction": {
                    "label": "$0 Deep Clean Est.",
                    "service": "Window AC Deep Cleaning & Sanitization",
                    "notes": "1–5 Yr Inverter Deep Coil & Blower Sanitization ($0 Estimate)"
                },
                "cells": [
                    "Musty odor, weak throw, water drip",
                    "Evaporator biofilm & blower slime (healthy R-32 loop)",
                    "DEEP CLEAN (Restores like-new CFM & CEER)"
                ],
                "highlight": true
            },
            {
                "rowHeader": "2–5 Yrs • Intact Coils",
                "serviceAction": {
                    "label": "$0 Repair Est.",
                    "service": "Window AC Diagnosis/Repair",
                    "notes": "2–5 Yr Window AC Capacitor / Sensor Diagnostic ($0 Estimate)"
                },
                "cells": [
                    "Fan runs, compressor hums or CH thermistor code",
                    "Failed run capacitor or $20 NTC sensor",
                    "MINOR COMPONENT REPAIR (Upfront quote)"
                ],
                "highlight": false
            },
            {
                "rowHeader": "5–8 Yrs • Coastal Kailua / Ewa",
                "productIds": [11, 3],
                "cells": [
                    "Crumbling white condenser fins + loud rattle",
                    "Salt-air galvanic corrosion & rusted fan slinger",
                    "REPLACE ($395–$745 new unit beats repeat fixes)"
                ],
                "highlight": true
            },
            {
                "rowHeader": "Any Age Out of Warranty",
                "productIds": [11, 1],
                "cells": [
                    "Clean coils, compressor runs, 0°F cooling split",
                    "Pinhole refrigerant leak in sealed copper hairpin",
                    "REPLACE (Sealed brazing exceeds new AC cost)"
                ],
                "highlight": true
            },
            {
                "rowHeader": "8–12+ Yrs • Old 9.8 CEER Unit",
                "productIds": [3, 5],
                "cells": [
                    "Still cools, but $110+/mo HECO bill & 60 dB roar",
                    "Obsolete single-speed compressor efficiency",
                    "UPGRADE TO DUAL INVERTER (~9.4-mo HECO payback)"
                ],
                "highlight": false
            }
        ],
        "footnote": "Every cleaning, diagnostic, and replacement appointment includes clean protective floor drop cloths and zero upfront payment barriers."
    },
    "deepDiveEyebrow": "INSIDE OUR ANTIMICROBIAL CLEANING & HONEST TRIAGE",
    "deepDiveHeading": "Why 7 out of 10 'Broken' 3-Year-Old Units Just Need Deep Sanitization",
    "deepDiveIntro": "Hawaii's year-round 74% humidity and trade-wind pollen create a biological blanket inside window ACs twice as fast as on the mainland:",
    "cards": [
        {
            "code": "01",
            "title": "What Mesh Filter Rinsing Misses: The Squirrel-Cage Blower",
            "paragraphs": [
                "Washing the plastic front mesh screen catches lint, but microscopic skin cells, cooking aerosols, and damp spores pass straight through onto the wet evaporator fins and cylindrical blower wheel.",
                "Once sticky dark biofilm coats the curved blower blades, airflow drops by 40%–60%, coils ice over, and musty 'dirty sock' odor fills your bedroom — even though the compressor is 100% healthy!"
            ],
            "bullets": [
                "Foaming coil cleaner lifts impacted grime out of deep aluminum fins",
                "Antimicrobial pan treatment clears algae jelly from condensate channels"
            ]
        },
        {
            "code": "02",
            "title": "Why Sealed-System Freon Recharging Rarely Makes Sense on Window ACs",
            "paragraphs": [
                "Unlike central split systems with service Schrader valves, window air conditioners have factory-pinched hermetic copper tubing holding just 9 to 28 ounces of refrigerant.",
                "When salt air eats a microscopic formicary pit into a copper U-bend, cutting in piercing valves, nitrogen pressure testing, silver-brazing corroded thin-wall tubing, evacuating, and weighing in refrigerant costs more than a brand-new factory-sealed LG unit ($395–$745) with a fresh 1-year warranty."
            ],
            "bullets": [
                "We tell you honestly when a unit has a terminal sealed-system leak",
                "Zero wasted money on temporary 'top-off' leaks that fail in 3 weeks"
            ]
        },
        {
            "code": "03",
            "title": "6-Month Coastal vs. 12-Month Inland Oahu Cleaning Cadence",
            "paragraphs": [
                "Homes within 1.5 miles of surf spray (Kailua, Lanikai, Kaneohe Bay, Hawaii Kai, Ewa Beach, Waianae) accumulate corrosive chloride salts and high-humidity pan slime every 6 months.",
                "Central and upland neighborhoods (Mililani, Waipahu, Pearl City Highlands, Royal Kunia) typically maintain peak Delta-T cooling with an annual 12-month deep coil and slinger-pan wash."
            ],
            "bullets": [
                "Restores 18°F–22°F supply-to-return cooling split",
                "Protects condo neighbors below from clogged pan water leaks"
            ]
        },
        {
            "code": "04",
            "title": "Protective Floor Drop Cloths & By-Appointment-First Care",
            "paragraphs": [
                "Whether our specialist is deep-cleaning your existing LG Dual Inverter or swapping a rusted 12-year-old wall unit for a crisp new GE AJCQ12AXXWA, we treat your interior flooring with white-glove respect.",
                "Technicians lay heavy protective drop cloths under the window or wall sleeve before sliding out any chassis, contain all wash water cleanly, and test cold airflow before tidy wrap-up."
            ],
            "bullets": [
                "$0 Free In-Home Estimate before any work starts",
                "Technicians Brian, Chris, Makoa & Omar rated 4.9★ across 142 Oahu reviews"
            ]
        }
    ],
    "checklist": {
        "eyebrow": "QUICK SELF-CHECK BEFORE CALLING (808) 488-1111",
        "heading": "4 Clues Your Unit Needs Cleaning vs. Replacement",
        "description": "Shine a phone flashlight through your front air discharge vents with the unit turned OFF:",
        "items": [
            "See fuzzy gray/black buildup on the internal fan blades or smell sour mildew on startup? Request Window AC Deep Cleaning.",
            "See ice frost forming on the front copper/aluminum fins after 45 minutes? Turn unit OFF immediately and request coil & airflow service.",
            "Hear the fan blowing strong clean air for 20 minutes, yet the air feels room-temperature (80°F+) on an 8-year-old unit? Plan on a Waipahu replacement ($395+).",
            "See flaky orange rust perforating the bottom metal tray or staining your exterior wall/sill? Replace before water damages interior framing."
        ],
        "relatedLinks": [
            {
                "label": "Request Oahu Window AC Deep Cleaning",
                "href": "/ac-cleaning-oahu"
            },
            {
                "label": "Interactive Clean vs. Replace Tool",
                "href": "/clean-vs-replace-window-ac"
            },
            {
                "label": "Seasonal 6 & 12-Month Maintenance Plans",
                "href": "/seasonal-ac-maintenance-plans-oahu"
            },
            {
                "label": "Window AC Diagnostic Assessment ($0 Est)",
                "href": "/window-ac-diagnostic-assessment-oahu"
            }
        ]
    },
    "faqsHeading": "Window AC Cleaning vs. Repair vs. Replace FAQs",
    "faqs": [
        {
            "q": "How old is too old to spend money repairing a window air conditioner in Hawaii?",
            "a": "On Oahu, once a standard fixed-speed window AC passes 6 to 8 years of salt-air exposure—or if its compressor or sealed copper coils fail—putting repair dollars into it rarely makes financial sense when a brand-new LG 8,000 BTU unit starts at $395 and a 44dB LG Dual Inverter starts at $560 ($515 net after the $45 Hawaii Energy rebate)."
        },
        {
            "q": "How often should a window AC be professionally deep-cleaned on Oahu?",
            "a": "We recommend deep evaporator/condenser coil sanitization and antimicrobial pan treatment every 6 months for coastal homes, pet households, or 12-hour/day sleepers, and every 12 months for inland Oahu bedrooms."
        },
        {
            "q": "Do you charge anything upfront to inspect whether my AC should be cleaned or replaced?",
            "a": "No. You can request a $0 Free In-Home Estimate by appointment with zero upfront checkout payment barriers. Our specialist evaluates your unit's coils, Delta-T cooling split, and chassis condition and gives you honest itemized options."
        },
        {
            "q": "Do your technicians keep messy coil wash water off my bedroom floor?",
            "a": "Yes—100%. Laying clean protective floor drop cloths under the window or wall sleeve is a mandatory step on every Affordable Home A/C cleaning and installation visit."
        }
    ],
    "quickShopModelIds": [
        11,
        1,
        4,
        15
    ],
    "quickShopTitle": "Ready to Replace Instead? Order Factory-New LG & GE Units ($395–$1,200)",
    "quickShopSubheading": "In stock today at our Waipahu warehouse. Free pickup by appointment or $50 flat Oahu delivery.",
    "eeatTopicTitle": "Window AC Cleaning vs. Repair vs. Replacement Decision Guide Oahu ($0 Estimate)",
    "reviewsTitle": "Window AC Deep Cleaning & Honest Assessment Reviews",
    "reviewsSubtitle": "142 verified Oahu reviews highlighting clean drop cloths & zero-pressure advice"
};

export default function PillarRoutePage() {
    return (
        <main className="bg-[#0a0e14] text-white min-h-screen selection:bg-primary selection:text-white pt-[92px] md:pt-[180px] pb-36 lg:pb-24">
            <OahuPillarPageBody {...PAGE_DATA} />
        </main>
    );
}
