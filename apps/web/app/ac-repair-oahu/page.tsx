'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { 
    Wrench, 
    AlertTriangle, 
    Clock, 
    Phone, 
    CheckCircle2, 
    Snowflake, 
    Droplets, 
    Zap, 
    ChevronDown, 
    RotateCcw,
    Gauge
} from 'lucide-react';
import { BackToTop } from '@/components/BackToTop';
import { appendLeadAttribution, trackFunnelEvent } from '@/lib/tracking';
import { getActiveAbVariantsString, trackAbCtaClick, useAbVariant } from '@/lib/ab-testing';
import { expandBareOahuZipToTown } from '@/lib/oahu-zip-coverage';
import { WindowAcQuickShop } from '@/components/WindowAcQuickShop';

import { OahuEEATAuthorityBar } from '@/components/OahuEEATAuthorityBar';
import { ReviewsPavilion } from '@/components/ReviewsPavilion';

export default function AcRepairOahuPage() {
    const leadAbVariant = useAbVariant('exp_lead_cta_copy');
    const [selectedSymptom, setSelectedSymptom] = useState<string>('warm_air');
    const [equipmentType, setEquipmentType] = useState<string>('window_ac');
    const [unitAge, setUnitAge] = useState<string>('under_5');
    const [activeFaq, setActiveFaq] = useState<number | null>(0);

    // Form state
    const [fullName, setFullName] = useState('');
    const [phone, setPhone] = useState('');
    const [email, setEmail] = useState('');
    const [city, setCity] = useState('');
    const [address, setAddress] = useState('');
    const [notes, setNotes] = useState('');
    const [websiteUrl, setWebsiteUrl] = useState('');
    const [urgency, setUrgency] = useState<'ASAP' | 'flexible'>('ASAP');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isSuccess, setIsSuccess] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);

    useEffect(() => {
        if (typeof window === 'undefined') return;
        const params = new URLSearchParams(window.location.search);
        const cityParam = params.get('city');
        const symptomParam = params.get('symptom');
        const notesParam = params.get('notes');
        if (cityParam) setCity(cityParam);
        if (symptomParam && ['warm_air', 'leaking', 'electrical', 'noise'].includes(symptomParam)) {
            setSelectedSymptom(symptomParam);
        }
        if (notesParam) setNotes(notesParam);

        const handlePrefill = (ev: Event) => {
            const detail = (ev as CustomEvent<{ notes?: string; city?: string }>).detail;
            if (!detail) return;
            if (detail.city && detail.city.trim()) setCity(detail.city.trim());
            if (detail.notes) setNotes(detail.notes);
            setIsSuccess(false);
        };
        window.addEventListener('ahac:prefill-estimate', handlePrefill);
        return () => window.removeEventListener('ahac:prefill-estimate', handlePrefill);
    }, []);

    const symptoms = [
        { id: 'warm_air', label: 'Blowing Warm Air / Not Cooling', icon: Snowflake, advice: 'Likely failed capacitor, thermostat sensor issue, or clogged condenser coil.' },
        { id: 'leaking', label: 'Water Leaking Inside / On Sill', icon: Droplets, advice: 'Improper window pitch, clogged drain pan channel, or frozen evaporator coils.' },
        { id: 'electrical', label: 'Tripped Breaker / Won\'t Turn On', icon: Zap, advice: 'LCDI plug trip, electrical short circuit, control board malfunction, or blown fuse.' },
        { id: 'noise', label: 'Loud Rattling / Screeching Noise', icon: AlertTriangle, advice: 'Worn blower wheel bearings, loose fan blade, or compressor mechanical wear.' },
    ];

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (isSubmitting) return;
        setSubmitError(null);
        if (phone.replace(/\D/g, '').length < 7) {
            setSubmitError('Please enter a valid 10-digit phone number (e.g. 808-222-3456) so dispatch can call you back.');
            return;
        }
        setIsSubmitting(true);
        trackAbCtaClick('exp_lead_cta_copy', leadAbVariant, 'ac_repair_oahu_form_submit');
        try {
            const nameParts = fullName.trim().split(/\s+/);
            const firstName = nameParts[0] || 'Customer';
            const lastName = nameParts.slice(1).join(' ') || 'Oahu';
            const resolvedCity = expandBareOahuZipToTown(city.trim()) || 'Oahu';
            const abTag = getActiveAbVariantsString();

            const payload = {
                first_name: firstName,
                last_name: lastName,
                email: email.trim(),
                phone: phone.trim(),
                address: address.trim() || `${resolvedCity}, HI`,
                city: resolvedCity,
                zip: '',
                service_type: 'Window AC Diagnosis/Repair',
                urgency,
                notes: appendLeadAttribution(
                    `Symptom: ${selectedSymptom.toUpperCase()} | Equipment: ${equipmentType.toUpperCase()} | Estimated Age: ${unitAge} Years | Customer Notes: ${notes.trim() || 'None'}${abTag ? ` | [AB:${abTag}]` : ''}`
                ),
                ahac_fax_ext_confirm: websiteUrl,
            };

            const res = await fetch('/api/v1/leads/', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });

            if (!res.ok) {
                let errDetail = 'Unable to submit right now. Please check your phone number or call dispatch at (808) 488-1111.';
                try {
                    const errBody = await res.json();
                    if (typeof errBody?.detail === 'string') {
                        errDetail = errBody.detail;
                    } else if (Array.isArray(errBody?.detail)) {
                        errDetail = String(errBody.detail[0]?.msg || 'Please enter a valid 10-digit phone number or call Waipahu dispatch at (808) 488-1111.');
                    }
                } catch {
                    // Fallback message
                }
                setSubmitError(errDetail);
                return;
            }
            trackFunnelEvent('ac_repair_lead', {
                symptom: selectedSymptom,
                equipment_type: equipmentType,
                unit_age: unitAge,
                city,
            });
            trackFunnelEvent('generate_lead', {
                lead_type: 'Window AC Diagnosis/Repair',
                form_name: 'AC Repair Oahu Triage',
                symptom: selectedSymptom,
                city,
            });
            setSubmitError(null);
            setIsSuccess(true);
        } catch (err) {
            console.error('Lead submission error', err);
            setSubmitError('Connection interrupted. Please retry or call Waipahu dispatch directly at (808) 488-1111.');
        } finally {
            setIsSubmitting(false);
        }
    };

    const faqItems = [
        {
            q: "How quickly can a technician be scheduled for Window AC repair on Oahu?",
            a: "We schedule diagnostic appointments based on our earliest technician availability across all 22 Oahu municipalities. Requesting service through this form allows our dispatch team to coordinate a convenient appointment window with zero upfront deposit required."
        },
        {
            q: "How much is the diagnostic service fee?",
            a: "We provide a $0 Free Clean-vs-Replace Assessment and custom itemized quote that covers on-site technician dispatch, travel time, and a comprehensive electrical and mechanical troubleshooting evaluation. You receive an upfront, itemized repair or replacement recommendation before any physical work begins."
        },
        {
            q: "What if my Window AC unit is too old or expensive to repair?",
            a: "If your compressor is grounded/seized or your unit is over 5–7 years old with extensive salt-air coil corrosion, repair costs can exceed the value of the unit. Because Affordable Home AC maintains its own Waipahu warehouse, we can immediately offer in-stock LG Dual Inverter and GE Built-In window AC replacements ($395–$1,200) with same-day/next-day pickup by appointment or $50 flat Oahu delivery."
        },
        {
            q: "Do you service both window-mounted and through-the-wall AC units?",
            a: "Yes. Our technicians service and replace both standard/jalousie-mounted LG Dual Inverter window air conditioners and 26-inch GE Built-In through-the-wall chassis across Honolulu, Pearl City, Waipahu, Kailua, and all Oahu."
        }
    ];

    const jsonLdData = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "Service",
                "@id": "https://www.affordablehome-ac.com/ac-repair-oahu#service",
                "url": "https://www.affordablehome-ac.com/ac-repair-oahu",
                "image": [
                    "https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp",
                    "https://www.affordablehome-ac.com/assets/window-unit-images/ge-units/ge-performance-series-unit-photos-1600x1000/ge-AJCQ12AXXWA-115V-Front-1600x1000.webp",
                    "https://www.affordablehome-ac.com/assets/window-unit-images/3d-fit/product_4_fit_cutaway.webp",
                    "https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/window-ac-maintenance-hero-bg-1.webp"
                ],
                "name": "Window AC Repair & Diagnostics Oahu",
                "serviceType": "Window AC Repair & Troubleshooting",
                "provider": {
                    "@type": "HVACBusiness",
                    "@id": "https://www.affordablehome-ac.com/ac-repair-oahu#localbusiness",
        "parentOrganization": { "@id": "https://www.affordablehome-ac.com/#hvacbusiness" },
                    "name": "Affordable Home A/C",
                    "image": [
                        "https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp",
                        "https://www.affordablehome-ac.com/assets/window-unit-images/ge-units/ge-performance-series-unit-photos-1600x1000/ge-AJCQ12AXXWA-115V-Front-1600x1000.webp",
                        "https://www.affordablehome-ac.com/assets/window-unit-images/3d-fit/product_4_fit_cutaway.webp",
                        "https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/window-ac-maintenance-hero-bg-1.webp"
                    ],
                    "telephone": "+1-808-488-1111",
                    "priceRange": "$395 - $1,200",
                    "slogan": "Waipahu Warehouse Direct • Insured Oahu Cooling Specialists • Est. 2005",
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
                    "address": {
                        "@type": "PostalAddress",
                        "streetAddress": "94-150 Leoleo St. #203",
                        "addressLocality": "Waipahu",
                        "addressRegion": "HI",
                        "postalCode": "96797",
                        "addressCountry": "US"
                    }
                },
                "areaServed": "Oahu, Hawaii",
                "description": "Local Oahu cooling specialists providing diagnostic troubleshooting, repair, and replacement for window and through-the-wall air conditioners ($0 Free Clean-vs-Replace Assessment) across Honolulu, Waipahu, and all Oahu.",
                "hasOfferCatalog": {
                    "@type": "OfferCatalog",
                    "name": "Oahu Window AC Repair, Diagnostics & In-Stock Replacements",
                    "itemListElement": [
                        {
                            "@type": "Offer",
                            "itemOffered": {
                                "@type": "Service",
                                "name": "$0 Free Clean-vs-Replace Window AC Diagnostic Estimate (By Appointment First)"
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
            },
            {
                "@type": "BreadcrumbList",
                "itemListElement": [
                    { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://www.affordablehome-ac.com" },
                    { "@type": "ListItem", "position": 2, "name": "Window AC Repair Oahu", "item": "https://www.affordablehome-ac.com/ac-repair-oahu" }
                ]
            },
            {
                "@type": "FAQPage",
                "mainEntity": faqItems.map(item => ({
                    "@type": "Question",
                    "name": item.q,
                    "acceptedAnswer": {
                        "@type": "Answer",
                        "text": item.a
                    }
                }))
            }
        ]
    };

    return (
        <div className="min-h-screen bg-background-dark text-slate-100 font-sans selection:bg-primary/30">
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdData) }}
            />

            <main className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 pt-[96px] md:pt-[180px] pb-24">
                {/* Hero Header */}
                <div className="text-center max-w-4xl mx-auto space-y-4 mb-14">
                    <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 text-xs font-mono uppercase tracking-widest">
                        <Clock className="size-3.5" />
                        Prompt Diagnostic Scheduling &bull; Waipahu Warehouse Direct
                    </div>
                    <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-header font-black tracking-tight uppercase leading-[0.95] text-white">
                        Professional <span className="text-primary">Window AC Repair</span> Oahu
                    </h1>
                    <p className="text-slate-300 font-header font-bold text-base sm:text-lg uppercase tracking-wide text-cyan-400">
                        Window &amp; Through-the-Wall AC Diagnostic Troubleshooting
                    </p>
                    <p className="text-slate-400 text-sm sm:text-base md:text-lg max-w-2xl mx-auto font-normal leading-relaxed">
                        Accurate diagnostic inspection for window and through-the-wall AC units across Honolulu, Pearl City, Waipahu, and all Oahu. Zero upfront deposit and upfront itemized estimates.
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-3 pt-3">
                        <a
                            href="#repair-contact-fields"
                            className="px-6 py-3.5 rounded-xl bg-primary hover:bg-cyan-300 text-slate-950 font-header font-black text-xs sm:text-sm uppercase tracking-wider transition-all shadow-lg shadow-primary/25 flex items-center gap-2"
                        >
                            <Wrench className="size-4" />
                            <span>Request $0 Repair / Swap Callback &darr;</span>
                        </a>
                        <a
                            href="#in-stock-waipahu-models"
                            className="px-6 py-3.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 font-header font-bold text-xs sm:text-sm uppercase tracking-wider transition-all flex items-center gap-2"
                        >
                            <Snowflake className="size-4 text-emerald-400" />
                            <span>Shop In-Stock Replacements ($395+) &darr;</span>
                        </a>
                        <a
                            href="tel:808-488-1111"
                            className="px-5 py-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-white font-mono text-xs font-bold transition-all flex items-center gap-2"
                        >
                            <Phone className="size-4 text-cyan-400" />
                            <span>Call (808) 488-1111</span>
                        </a>
                    </div>
                </div>

                {/* Main Interactive Triage & Dispatch Section */}
                <div id="repair-triage-form" className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start mb-20 scroll-mt-28 md:scroll-mt-[192px]">
                    {/* Diagnostic Selector (Left 7 Cols — order-2 on mobile so callback form is immediately reachable) */}
                    <div className="order-2 lg:order-1 lg:col-span-7 space-y-6">
                        {/* Step 1: Symptom Selector */}
                        <div className="p-6 sm:p-8 rounded-3xl bg-slate-900/60 border border-white/10 shadow-2xl space-y-4">
                            <div className="flex items-center justify-between">
                                <label className="text-xs font-mono uppercase tracking-widest text-cyan-400 font-bold flex items-center gap-1.5">
                                    <Gauge className="size-4" /> 1. Select Primary System Symptom
                                </label>
                                <span className="text-xs font-mono text-slate-400">Diagnostic Triage</span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {symptoms.map(s => {
                                    const Icon = s.icon;
                                    const isSelected = selectedSymptom === s.id;
                                    return (
                                        <button
                                            key={s.id}
                                            type="button"
                                            onClick={() => setSelectedSymptom(s.id)}
                                            className={`p-4 rounded-2xl border text-left transition-all flex flex-col justify-between ${
                                                isSelected
                                                    ? 'bg-cyan-500/10 border-cyan-400 ring-1 ring-cyan-400'
                                                    : 'bg-white/[0.02] border-white/10 hover:border-white/20'
                                            }`}
                                        >
                                            <div className="flex items-center gap-2 mb-2">
                                                <Icon className={`size-4 ${isSelected ? 'text-cyan-400' : 'text-slate-400'}`} />
                                                <span className="font-header font-bold text-xs uppercase text-white">{s.label}</span>
                                            </div>
                                            <p className="text-[11px] text-slate-400 leading-relaxed font-sans">{s.advice}</p>
                                        </button>
                                    );
                                })}
                            </div>
                            <div className="lg:hidden pt-1">
                                <a
                                    href="#repair-contact-fields"
                                    className="w-full py-2.5 px-4 rounded-xl bg-primary/15 hover:bg-primary/25 border border-primary/40 text-cyan-300 font-header font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all"
                                >
                                    <span>Jump Back Up to Callback Form ($0 Deposit) &uarr;</span>
                                </a>
                            </div>
                        </div>

                        {/* Step 2: Equipment & Age */}
                        <div className="p-6 sm:p-8 rounded-3xl bg-slate-900/60 border border-white/10 shadow-2xl space-y-4">
                            <label className="text-xs font-mono uppercase tracking-widest text-cyan-400 font-bold flex items-center gap-1.5">
                                <Wrench className="size-4" /> 2. Mounting Type &amp; Approximate Age
                            </label>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <button
                                    type="button"
                                    onClick={() => setEquipmentType('window_ac')}
                                    className={`p-4 rounded-2xl border text-left transition-all ${
                                        equipmentType === 'window_ac'
                                            ? 'bg-cyan-500/10 border-cyan-400 ring-1 ring-cyan-400'
                                            : 'bg-white/[0.02] border-white/10 hover:border-white/20'
                                    }`}
                                >
                                    <div className="font-header font-bold text-xs uppercase text-white">Standard / Jalousie Window AC</div>
                                    <div className="text-[11px] text-slate-400 mt-1">Mounted in a standard sash, slider, or jalousie window</div>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setEquipmentType('thru_wall')}
                                    className={`p-4 rounded-2xl border text-left transition-all ${
                                        equipmentType === 'thru_wall'
                                            ? 'bg-purple-500/10 border-purple-400 ring-1 ring-purple-400'
                                            : 'bg-white/[0.02] border-white/10 hover:border-white/20'
                                    }`}
                                >
                                    <div className="font-header font-bold text-xs uppercase text-white">Through-the-Wall Sleeve AC</div>
                                    <div className="text-[11px] text-slate-400 mt-1">Slide-out chassis inside a 26&quot; metal wall sleeve</div>
                                </button>
                            </div>

                            <div className="pt-2">
                                <label className="text-[11px] font-mono text-slate-400 uppercase block mb-2">Estimated System Age</label>
                                <div className="grid grid-cols-3 gap-2 font-mono text-xs">
                                    {[
                                        { id: 'under_5', label: 'Under 5 Years' },
                                        { id: '5_to_8', label: '5 to 8 Years' },
                                        { id: '8_plus', label: '8+ Years Old' }
                                    ].map(a => (
                                        <button
                                            key={a.id}
                                            type="button"
                                            onClick={() => setUnitAge(a.id)}
                                            className={`py-2 px-3 rounded-xl border text-center transition-all ${
                                                unitAge === a.id
                                                    ? 'bg-primary/20 border-primary text-cyan-300 font-bold'
                                                    : 'bg-white/[0.02] border-white/10 text-slate-400 hover:text-white'
                                            }`}
                                        >
                                            {a.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* Repair vs Replace Gateway Banner */}
                        {unitAge === '8_plus' && (
                            <div className="p-6 rounded-3xl bg-gradient-to-r from-amber-950/40 via-slate-900/60 to-slate-950 border border-amber-500/30 space-y-2">
                                <div className="inline-flex items-center gap-1.5 text-amber-400 font-mono text-xs font-bold uppercase">
                                    <RotateCcw className="size-3.5" /> Repair vs. Replace Advisory
                                </div>
                                <p className="text-xs text-slate-300 leading-relaxed">
                                    Because your window AC is over 8 years old, compressor replacement or severe coil leak repairs often cost more than a brand-new unit. We provide an honest $0 Clean-vs-Replace recommendation and direct Waipahu warehouse pricing ($395–$1,200, plus $45 Hawaii Energy rebate on qualifying LG &amp; GE inverters) if replacement makes more sense.
                                </p>
                            </div>
                        )}
                    </div>

                    {/* Dispatch Intake Form (Right 5 Cols — order-1 on mobile) */}
                    <div id="repair-contact-fields" data-lead-capture="true" className="order-1 lg:order-2 lg:col-span-5 scroll-mt-28 md:scroll-mt-[192px]">
                        <div className="p-6 sm:p-8 rounded-3xl bg-slate-900/90 border border-white/10 shadow-2xl relative sticky top-24 md:top-[184px]">
                            <div className="border-b border-white/10 pb-4 mb-4">
                                <div className="inline-flex items-center gap-1 text-[10px] font-mono font-bold uppercase text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded mb-2">
                                    Zero Upfront Deposit
                                </div>
                                <h3 className="text-xl font-header font-black uppercase text-white">
                                    Request $0 Diagnostic Callback
                                </h3>
                                <p className="text-slate-400 text-xs mt-1">
                                    $0 Free Assessment &bull; Zero upfront charge &bull; We call first to confirm scope.
                                </p>
                            </div>

                            {isSuccess ? (
                                <div className="py-8 text-center space-y-4 font-mono">
                                    <div className="size-12 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto">
                                        <CheckCircle2 className="size-6" />
                                    </div>
                                    <div className="text-sm text-white font-bold uppercase">Inquiry Received &mdash; We&apos;ll Be in Touch!</div>
                                    <p className="text-xs text-slate-300">
                                        Mahalo! Our Oahu dispatch team has received your diagnostic inquiry for {city.trim() || 'Oahu'} and will contact you shortly to discuss next steps.
                                    </p>
                                    <div className="pt-3 flex flex-col gap-2">
                                        <Link
                                            href="/shop"
                                            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-header font-black uppercase tracking-wider"
                                        >
                                            Browse In-Stock Waipahu Units ($395+) &rarr;
                                        </Link>
                                        <a 
                                            href="tel:808-488-1111" 
                                            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 text-cyan-400 hover:bg-white/15 text-xs font-bold"
                                        >
                                            <Phone className="size-3.5" /> Call Dispatch Now: (808) 488-1111
                                        </a>
                                    </div>
                                </div>
                            ) : (
                                <form onSubmit={handleSubmit} className="space-y-3.5">
                                    <input type="text" name="ahac_fax_ext_confirm" value={websiteUrl} onChange={e => setWebsiteUrl(e.target.value)} tabIndex={-1} autoComplete="new-password" aria-hidden="true" style={{ display: 'none' }} />
                                    <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-950 border border-white/10 text-[10px] font-mono">
                                        <button
                                            type="button"
                                            onClick={() => setUrgency('ASAP')}
                                            className={`py-1.5 px-2 rounded-lg font-bold uppercase transition-colors ${
                                                urgency === 'ASAP' ? 'bg-primary text-slate-950' : 'text-slate-400 hover:text-white'
                                            }`}
                                        >
                                            ASAP — AC Down
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setUrgency('flexible')}
                                            className={`py-1.5 px-2 rounded-lg font-bold uppercase transition-colors ${
                                                urgency === 'flexible' ? 'bg-primary text-slate-950' : 'text-slate-400 hover:text-white'
                                            }`}
                                        >
                                            Flexible This Week
                                        </button>
                                    </div>
                                    <div className="lg:hidden space-y-1.5">
                                        <label className="text-[10px] font-mono text-cyan-300 uppercase block">1-Tap Symptom:</label>
                                        <div className="grid grid-cols-2 gap-1.5">
                                            {[
                                                { id: 'warm_air', short: 'Blowing Warm Air' },
                                                { id: 'leaking', short: 'Leaking Water' },
                                                { id: 'electrical', short: 'Won\'t Turn On' },
                                                { id: 'noise', short: 'Loud Noise' },
                                            ].map((sp) => (
                                                <button
                                                    key={sp.id}
                                                    type="button"
                                                    onClick={() => setSelectedSymptom(sp.id)}
                                                    className={`py-2 px-2 rounded-lg text-[11px] font-header font-bold uppercase border transition-all ${
                                                        selectedSymptom === sp.id
                                                            ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                                                            : 'bg-white/5 text-slate-300 border-white/10'
                                                    }`}
                                                >
                                                    {sp.short}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                    <div>
                                        <label className="text-[11px] font-mono text-slate-400 uppercase block mb-1">Your Full Name *</label>
                                        <input
                                            type="text"
                                            name="full_name"
                                            autoComplete="name"
                                            required
                                            value={fullName}
                                            onChange={e => setFullName(e.target.value)}
                                            placeholder="e.g. Keanu Silva"
                                            className="w-full px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-base sm:text-xs placeholder:text-slate-600 focus:outline-none focus:border-cyan-400"
                                        />
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div>
                                            <label className="text-[11px] font-mono text-slate-400 uppercase block mb-1">Phone Number *</label>
                                            <input
                                                type="tel"
                                                name="phone"
                                                autoComplete="tel"
                                                inputMode="tel"
                                                required
                                                value={phone}
                                                onChange={e => setPhone(e.target.value)}
                                                placeholder="(808) 222-3456"
                                                className="w-full px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-base sm:text-xs placeholder:text-slate-600 focus:outline-none focus:border-cyan-400"
                                            />
                                        </div>
                                        <div>
                                            <label className="text-[11px] font-mono text-slate-400 uppercase block mb-1">Oahu City / Area</label>
                                            <input
                                                type="text"
                                                name="oahu_neighborhood"
                                                autoComplete="off"
                                                value={city}
                                                onChange={e => setCity(e.target.value)}
                                                placeholder="e.g. Pearl City"
                                                className="w-full px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-base sm:text-xs placeholder:text-slate-600 focus:outline-none focus:border-cyan-400"
                                            />
                                        </div>
                                    </div>

                                    {submitError && (
                                        <div role="alert" className="p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-red-200 text-xs leading-relaxed">
                                            {submitError}{' '}
                                            <a href="tel:8084881111" className="underline font-bold text-white">Call (808) 488-1111</a>
                                        </div>
                                    )}

                                    <button
                                        type="submit"
                                        disabled={isSubmitting}
                                        className="w-full py-3.5 rounded-xl bg-primary text-slate-950 font-header font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 hover:bg-cyan-300 transition-all shadow-lg shadow-primary/20 disabled:opacity-50"
                                    >
                                        {isSubmitting
                                            ? 'Dispatching...'
                                            : leadAbVariant === 'B'
                                              ? 'Get My $0 Oahu Quote →'
                                              : 'Request $0 Clean-vs-Replace Callback'}
                                    </button>

                                    <details className="rounded-xl bg-white/[0.03] border border-white/10 px-3 py-2">
                                        <summary className="cursor-pointer text-[11px] font-mono text-cyan-300 hover:text-white select-none">
                                            + Add Email, Street Address or Error Code Details (Optional)
                                        </summary>
                                        <div className="space-y-3 pt-3">
                                            <div>
                                                <label className="text-[11px] font-mono text-slate-400 uppercase block mb-1">Email Address (Optional)</label>
                                                <input
                                                    type="email"
                                                    name="email"
                                                    autoComplete="email"
                                                    inputMode="email"
                                                    value={email}
                                                    onChange={e => setEmail(e.target.value)}
                                                    placeholder="name@email.com (optional)"
                                                    className="w-full px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-base sm:text-xs placeholder:text-slate-600 focus:outline-none focus:border-cyan-400"
                                                />
                                            </div>

                                            <div>
                                                <label className="text-[11px] font-mono text-slate-400 uppercase block mb-1">Street Address (Optional)</label>
                                                <input
                                                    type="text"
                                                    name="address"
                                                    autoComplete="off"
                                                    value={address}
                                                    onChange={e => setAddress(e.target.value)}
                                                    placeholder="e.g. 94-150 Leoleo St. #203"
                                                    className="w-full px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-base sm:text-xs placeholder:text-slate-600 focus:outline-none focus:border-cyan-400"
                                                />
                                            </div>

                                            <div>
                                                <label className="text-[11px] font-mono text-slate-400 uppercase block mb-1">Describe Issue (Optional)</label>
                                                <textarea
                                                    rows={2}
                                                    value={notes}
                                                    onChange={e => setNotes(e.target.value)}
                                                    placeholder="Unit makes a humming sound, error code CH05 on screen..."
                                                    className="w-full px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-white text-base sm:text-xs placeholder:text-slate-600 focus:outline-none focus:border-cyan-400"
                                                />
                                            </div>
                                        </div>
                                    </details>

                                    <div className="text-[10px] font-mono text-slate-400 text-center leading-relaxed">
                                        Waipahu Warehouse Direct &bull; Insured Oahu Cooling Specialists
                                    </div>
                                </form>
                            )}
                        </div>
                    </div>
                </div>

                <div id="in-stock-replacements" className="mb-16 scroll-mt-28 md:scroll-mt-[192px]">
                    <WindowAcQuickShop
                        modelIds={[11, 1, 3, 5]}
                        estimateHref="#repair-contact-fields"
                        title="Old AC Beyond Repair? Order an In-Stock Replacement Today ($395–$1,200)"
                        subheading="Skip expensive compressor or sealed-system repairs on older window units. Order a brand-new factory-sealed LG or GE Window AC online for Free Waipahu Pickup ($0) or $50 flat Oahu delivery."
                    />
                </div>

                {/* Common Oahu Failure Modes Breakdown */}
                <div className="p-8 rounded-3xl bg-surface-dark border border-white/10 shadow-2xl mb-20">
                    <h2 className="text-xl font-header font-black uppercase text-white mb-4">Why Window Air Conditioners Fail on Oahu</h2>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 font-mono text-xs">
                        <div className="p-5 rounded-2xl bg-white/[0.02] border border-white/5 space-y-2">
                            <div className="text-cyan-400 font-bold uppercase flex items-center gap-1.5">
                                <Droplets className="size-4" /> Salt-Air Corrosion
                            </div>
                            <p className="text-slate-300 font-sans leading-relaxed text-[11px]">
                                Coastal trade winds carry airborne salt across the island, rapidly oxidizing aluminum condenser fins and pitting copper tubing, resulting in pinhole micro-leaks.
                            </p>
                        </div>
                        <div className="p-5 rounded-2xl bg-white/[0.02] border border-white/5 space-y-2">
                            <div className="text-cyan-400 font-bold uppercase flex items-center gap-1.5">
                                <Clock className="size-4" /> Control Board &amp; Capacitor Wear
                            </div>
                            <p className="text-slate-300 font-sans leading-relaxed text-[11px]">
                                High ambient heat and humidity place heavy thermal loads on start/run capacitors and inverter control boards during peak summer cooling cycles.
                            </p>
                        </div>
                        <div className="p-5 rounded-2xl bg-white/[0.02] border border-white/5 space-y-2">
                            <div className="text-cyan-400 font-bold uppercase flex items-center gap-1.5">
                                <AlertTriangle className="size-4" /> Algae Drain Pan Blockages
                            </div>
                            <p className="text-slate-300 font-sans leading-relaxed text-[11px]">
                                Warm 74%+ relative humidity incubates thick algae biofilm inside window AC slinger pans and drain channels, causing water to back up and drip indoors.
                            </p>
                        </div>
                    </div>
                </div>

                {/* FAQ Accordion */}
                <div className="max-w-3xl mx-auto space-y-4 mb-16">
                    <div className="text-center mb-8">
                        <h2 className="text-2xl font-header font-black uppercase text-white">Window AC Repair Frequently Asked Questions</h2>
                        <p className="text-slate-400 text-xs mt-1">Fast answers to common Oahu cooling emergencies</p>
                    </div>
                    {faqItems.map((faq, index) => (
                        <div 
                            key={index}
                            className="rounded-2xl bg-white/[0.02] border border-white/10 overflow-hidden transition-all"
                        >
                            <button
                                onClick={() => setActiveFaq(activeFaq === index ? null : index)}
                                className="w-full p-4 sm:p-5 text-left flex items-center justify-between gap-4 font-header font-bold text-sm text-white hover:text-cyan-400 transition-colors"
                            >
                                <span>{faq.q}</span>
                                <ChevronDown className={`size-4 shrink-0 transition-transform ${activeFaq === index ? 'rotate-180 text-cyan-400' : 'text-slate-400'}`} />
                            </button>
                            <div className={`px-4 sm:px-5 pb-5 text-xs text-slate-300 leading-relaxed font-sans border-t border-white/5 pt-3 ${activeFaq === index ? 'block' : 'hidden'}`}>
                                    {faq.a}
                                </div>
                        </div>
                    ))}
                </div>

                {/* Bottom Help Banner */}
                <div className="p-8 rounded-3xl bg-slate-900/50 border border-white/10 text-center space-y-4">
                    <h4 className="text-xl font-header font-black uppercase text-white">
                        Need Phone Assistance with Your Oahu Window AC?
                    </h4>
                    <p className="text-slate-400 text-xs sm:text-sm max-w-xl mx-auto">
                        Speak directly with our local Waipahu dispatch team for real-time scheduling and technician availability.
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
                        <a 
                            href="tel:808-488-1111"
                            className="px-8 py-3.5 rounded-xl bg-primary text-slate-950 font-header font-bold text-xs uppercase tracking-wider hover:bg-cyan-300 transition-all shadow-lg shadow-primary/20 flex items-center gap-2"
                        >
                            <Phone className="size-4" />
                            Call Dispatch: (808) 488-1111
                        </a>
                        <a 
                            href="#in-stock-waipahu-models"
                            className="px-6 py-3.5 rounded-xl bg-white/5 border border-white/10 text-white font-mono text-xs font-bold hover:bg-white/10 transition-all"
                        >
                            Browse In-Stock Replacements &uarr;
                        </a>
                    </div>
                </div>
                {/* Contextual Oahu Window AC Diagnostic & Symptom Solvers */}
                <section aria-label="Oahu Window AC Diagnostic & Symptom Troubleshooting Guides" className="max-w-6xl mx-auto my-12 pt-8 border-t border-white/10">
                    <div className="text-center mb-6">
                        <span className="text-cyan-400 font-mono text-[10px] uppercase tracking-[0.25em] block mb-1.5">
                            OAHU BENCH &amp; ON-SITE DIAGNOSTICS
                        </span>
                        <h2 className="text-xl sm:text-2xl font-header font-black uppercase text-white">
                            Window AC Symptom &amp; <span className="text-primary">Diagnostic Triage Guides</span>
                        </h2>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                        {[
                            { title: '$0 Window AC Diagnostic Assessment', sub: '4-Point Amp, Delta-T & Sealed-System Test', href: '/window-ac-diagnostic-assessment-oahu' },
                            { title: 'Cleaning vs Repair vs Replace Cost', sub: 'When to Sanitize vs Swap ($395+ New)', href: '/window-ac-cleaning-vs-repair-cost-oahu' },
                            { title: 'Blowing Warm Air Troubleshooting', sub: 'Capacitor, Overload & Inverter Board Checks', href: '/ac-blowing-warm-air-troubleshooting-oahu' },
                            { title: 'Frozen Coils & Ice Buildup Fix', sub: 'Blocked Blower Airflow vs Low Charge', href: '/ac-freezing-up-ice-on-coils-hawaii' },
                            { title: 'Dripping Water Inside House Fix', sub: 'Algae Drain Pan & 3/8" Pitch Calibration', href: '/ac-dripping-water-inside-house-repair' },
                            { title: 'Tripping Breaker or LCDI Plug', sub: '15A Circuit Load & Ground-Fault Tests', href: '/ac-keeps-tripping-breaker-hawaii' },
                            { title: 'LG / GE Blinking CH Error Codes', sub: 'CH05, CH21, Thermistor & Filter Reset', href: '/blinking-light-error-codes-ac-repair' },
                            { title: '230V NEMA 6-15 & 6-20 Receptacles', sub: 'Verify 208/230V High-BTU Wall Circuits', href: '/230v-window-ac-outlet-nema-6-15-6-20-oahu' },
                        ].map((g) => (
                            <Link
                                key={g.href}
                                href={g.href}
                                className="p-4 rounded-2xl bg-slate-900/60 hover:bg-cyan-500/10 border border-white/10 hover:border-cyan-400/40 transition-all group"
                            >
                                <div className="font-header font-bold text-xs sm:text-sm uppercase text-white group-hover:text-cyan-300 transition-colors">
                                    {g.title} &rarr;
                                </div>
                                <div className="text-[11px] font-mono text-slate-400 mt-1">
                                    {g.sub}
                                </div>
                            </Link>
                        ))}
                    </div>
                </section>

<ReviewsPavilion variant="compact" />
                <OahuEEATAuthorityBar topicTitle="Oahu Window AC Repair, Troubleshooting & Clean-vs-Replace Guide ($395+ New ACs)" />
            </main>

                <BackToTop />
        </div>
    );
}
