'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { 
    Droplets, 
    AlertTriangle, 
    Wrench, 
    CheckCircle2, 
    Clock, 
    Phone, 
    Calendar, 
    ArrowRight, 
    ChevronDown, 
    Sparkles, 
    ShieldCheck, 
    Home,
    FileText
} from 'lucide-react';
import { Breadcrumb } from '@/components/Breadcrumb';
import { BackToTop } from '@/components/BackToTop';
import { TrackedPhoneLink } from '@/components/TrackedPhoneLink';
import { ReviewsPavilion } from '@/components/ReviewsPavilion';
import { appendLeadAttribution, trackFunnelEvent } from '@/lib/tracking';
import { getActiveAbVariantsString, trackAbCtaClick, useAbVariant } from '@/lib/ab-testing';
import { expandBareOahuZipToTown } from '@/lib/oahu-zip-coverage';
import { WindowAcQuickShop } from '@/components/WindowAcQuickShop';

import { OahuEEATAuthorityBar } from '@/components/OahuEEATAuthorityBar';

const LEAK_CAUSES = [
    {
        title: "Algae Slime Drain Line Blockage",
        freq: "Over 65% of Oahu Leaks",
        desc: "Hawaii's tropical 74%+ humidity and airborne spore counts cause thick, gelatinous algae biofilm to incubate inside the gravity drain hose. Condensate cannot flow out, so water backs up and pours down interior drywall.",
        fix: "Commercial vacuum extraction, dedicated drain line flushing, and anti-algae pan treatment."
    },
    {
        title: "Improper Mounting Pitch",
        freq: "Common on Older Installations",
        desc: "Window air conditioners require an exact 3/8-inch backward tilt toward the exterior so condensed moisture flows cleanly to the rear drain port. If an installer mounted the unit flat or tilted forward, gravity forces water onto your interior window sill and floor.",
        fix: "Precision laser leveling, exterior support bracket realignment, and weather seal reinforcement."
    },
    {
        title: "Cracked or Warped Condensate Pan",
        freq: "Aged Units (6+ Years)",
        desc: "Years of heat cycles and vibration can cause hairline cracks in the plastic condensate pan beneath the evaporator coil, allowing droplets to seep through the bottom casing.",
        fix: "Marine epoxy sealant repair or factory drain pan replacement."
    },
    {
        title: "Coil Ice Thaw Overflow",
        freq: "Refrigerant or Airflow Issues",
        desc: "When frozen coils melt suddenly after the unit is powered down, the volume of water overwhelms the drain pan channel and spills over the sides.",
        fix: "Deep evaporator coil cleaning, drain pan clearing, and honest clean-vs-replace evaluation."
    }
];

const FAQS = [
    {
        q: "What should I do right now if water is pouring from my AC?",
        a: "Immediately turn off the air conditioner at the remote and flip the circuit breaker off. Unplug electronics located beneath the unit, place buckets or thick towels beneath the leak, and wipe down wet drywall to prevent mold and bubbling paint."
    },
    {
        q: "How do you clear a window AC drain clog on Oahu?",
        a: "Our technicians inspect the rear drain port, flush and clear blocked condensate channels using commercial vacuum extraction, verify the 3/8-inch exterior tilt pitch, and sanitize the drain pan to prevent recurring algae buildup."
    },
    {
        q: "Can I pour bleach into my window AC drain pan myself?",
        a: "We strongly advise against bleach. Bleach fumes are corrosive to aluminum coil fins, can degrade rubber gaskets, and if splashed on paint or upholstery causes permanent discoloration. Our technicians use specialized non-corrosive HVAC pan tablets and enzyme cleaners."
    }
];

export default function AcDrippingWaterPage() {
    const [openFaq, setOpenFaq] = useState<number | null>(0);

    // Form state
    const leadAbVariant = useAbVariant('exp_lead_cta_copy');
    const [fullName, setFullName] = useState('');
    const [phone, setPhone] = useState('');
    const [email, setEmail] = useState('');
    const [city, setCity] = useState('');
    const [leakLocation, setLeakLocation] = useState('window_ac_sill');
    const [notes, setNotes] = useState('');
    const [websiteUrl, setWebsiteUrl] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isSuccess, setIsSuccess] = useState(false);
    const [submitError, setSubmitError] = useState('');

    useEffect(() => {
        if (typeof window === 'undefined') return;
        const params = new URLSearchParams(window.location.search);
        const cityParam = params.get('city');
        if (cityParam) setCity(cityParam);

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

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (isSubmitting) return;
        setSubmitError('');
        if (phone.replace(/\D/g, '').length < 7) {
            setSubmitError('Please enter a valid 10-digit phone number (e.g. 808-222-3456) so dispatch can call you back.');
            return;
        }
        setIsSubmitting(true);
        trackAbCtaClick('exp_lead_cta_copy', leadAbVariant, 'water_leak_form_submit');
        try {
            const resolvedCity = expandBareOahuZipToTown(city.trim()) || 'Oahu';
            const abTag = getActiveAbVariantsString();
            const nameParts = fullName.trim().split(/\s+/);
            const payload = {
                first_name: nameParts[0] || 'Customer',
                last_name: nameParts.slice(1).join(' ') || 'Oahu',
                email: email.trim(),
                phone: phone.trim(),
                address: resolvedCity,
                city: resolvedCity,
                zip: '',
                service_type: 'Window AC Diagnostic (Water Leak)',
                urgency: 'high',
                notes: appendLeadAttribution(
                    `Symptom: WATER LEAKING INSIDE | Location: ${leakLocation.toUpperCase()} | Notes: ${notes.trim() || 'None'}${abTag ? ` | [AB:${abTag}]` : ''}`
                ),
                ahac_fax_ext_confirm: websiteUrl,
            };

            const res = await fetch('/api/v1/leads/', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            if (!res.ok) {
                const errBody = await res.json().catch(() => ({}));
                throw new Error(
                    typeof errBody?.detail === 'string'
                        ? errBody.detail
                        : Array.isArray(errBody?.detail)
                          ? String(errBody.detail[0]?.msg || 'Please verify your name and phone number, or call (808) 488-1111.')
                          : 'Unable to submit online right now. Please call (808) 488-1111 directly for immediate assistance.'
                );
            }
            trackFunnelEvent('symptom_water_leak_lead', {
                leak_location: leakLocation,
                city: resolvedCity,
            });
            trackFunnelEvent('generate_lead', {
                currency: 'USD',
                value: 0,
                lead_type: 'symptom_water_leak',
                form_name: 'ac_dripping_water_form',
                city: resolvedCity,
            });
            setIsSuccess(true);
        } catch (err: any) {
            setSubmitError(err?.message || 'Unable to submit online right now. Please call (808) 488-1111 directly for immediate assistance.');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <main className="bg-[#0a0e14] text-white min-h-screen selection:bg-primary selection:text-white pt-[92px] md:pt-[180px] pb-36 lg:pb-24">
            <div className="max-w-5xl mx-auto px-4 sm:px-6">
                
                {/* Breadcrumb */}
                <div className="mb-6">
                    <Breadcrumb items={[{ name: 'AC Dripping Water Inside House Repair' }]} />
                </div>

                {/* Hero */}
                <section className="text-center mb-12 sm:mb-16">
                    <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 font-mono text-[11px] font-bold uppercase tracking-wider mb-6">
                        <Droplets className="size-3.5" />
                        <span>Fast Leak Resolution &bull; Stop Window Sill &amp; Drywall Damage</span>
                    </div>

                    <h1 className="text-3xl sm:text-5xl lg:text-6xl font-header font-black uppercase tracking-tight text-white mb-6 leading-tight">
                        AC Dripping Water Inside House <span className="text-primary italic">Repair Oahu</span>
                    </h1>

                    <p className="max-w-3xl mx-auto text-slate-300 text-sm sm:text-base leading-relaxed mb-8">
                        Water pooling on your window sill or dripping down your interior wall? Don&apos;t let algae-clogged drain pans and improper tilt pitch rot your home&apos;s framing. Request a drain clearing and pitch-leveling service with our Oahu window AC specialists.
                    </p>

                    <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                        <a 
                            href="#leak-form"
                            className="w-full sm:w-auto px-8 py-4 rounded-xl bg-primary text-slate-950 font-header font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 hover:bg-cyan-300 transition-all shadow-lg shadow-primary/20 hover:scale-[1.02]"
                        >
                            <Calendar className="size-4" />
                            Request Drain Clearing Dispatch
                        </a>
                        <a href="#in-stock-waipahu-models" className="w-full sm:w-auto px-6 py-4 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-emerald-300 font-header font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-all">
                            <span>In-Stock $395+ New AC Swaps &darr;</span>
                        </a>
                        <TrackedPhoneLink 
                            phone="8084881111"
                            display="Call Hotline: (808) 488-1111"
                            eventLabel="Water Leak Page Call"
                            className="w-full sm:w-auto px-8 py-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-header font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-all"
                        />
                    </div>
                </section>

                {/* Lead Form (Elevated immediately below Hero for active water-leak emergencies) */}
                <section id="leak-form" data-lead-capture="true" className="mb-14 p-6 sm:p-10 rounded-3xl bg-surface-dark border border-primary/30 shadow-2xl relative overflow-hidden scroll-mt-28 md:scroll-mt-[192px]">
                    <div className="max-w-2xl mx-auto text-center mb-6">
                        <span className="font-mono text-[10px] text-primary uppercase tracking-[0.3em] font-bold block mb-2">
                            RAPID DISPATCH QUEUE &bull; $0 UPFRONT ESTIMATE
                        </span>
                        <h2 className="text-2xl sm:text-4xl font-header font-black uppercase text-white tracking-tight mb-2">
                            Request Water Leak &amp; Drain Service
                        </h2>
                        <p className="text-xs sm:text-sm text-slate-300 font-sans">
                            Fast appointment dispatch anywhere on Oahu. Zero upfront fee.
                        </p>
                    </div>

                    {isSuccess ? (
                        <div className="p-8 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-center max-w-lg mx-auto">
                            <CheckCircle2 className="size-12 text-emerald-400 mx-auto mb-3" />
                            <h3 className="font-header font-black text-xl uppercase text-white mb-2">Inquiry Received &mdash; We&apos;ll Be in Touch!</h3>
                            <p className="text-xs text-slate-300 leading-relaxed mb-4">
                                Mahalo! Our Oahu dispatch team has received your water-leak inquiry and will reach out shortly.
                            </p>
                            <div className="flex flex-col gap-2.5 items-center">
                                <Link href="/shop" className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-header font-black text-xs uppercase tracking-wider">
                                    Browse In-Stock Waipahu Units ($395+) &rarr;
                                </Link>
                                <a href="tel:8084881111" className="font-mono text-[11px] text-emerald-400 hover:underline">
                                    Call (808) 488-1111 for urgent phone assistance.
                                </a>
                            </div>
                        </div>
                    ) : (
                        <form onSubmit={handleSubmit} className="max-w-lg mx-auto space-y-4">
                            <input type="text" name="ahac_fax_ext_confirm" value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} tabIndex={-1} autoComplete="new-password" aria-hidden="true" style={{ display: 'none' }} />
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-mono text-slate-300 mb-1">Full Name *</label>
                                    <input 
                                        type="text"
                                        name="full_name"
                                        autoComplete="name"
                                        required
                                        value={fullName}
                                        onChange={(e) => setFullName(e.target.value)}
                                        placeholder="e.g. Rachel Chun"
                                        className="w-full px-4 py-3 rounded-xl bg-slate-900 border border-white/10 text-white text-base sm:text-xs focus:border-primary focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-mono text-slate-300 mb-1">Phone Number *</label>
                                    <input 
                                        type="tel"
                                        name="phone"
                                        autoComplete="tel"
                                        inputMode="tel"
                                        required
                                        value={phone}
                                        onChange={(e) => setPhone(e.target.value)}
                                        placeholder="(808) 222-3456"
                                        className="w-full px-4 py-3 rounded-xl bg-slate-900 border border-white/10 text-white text-base sm:text-xs focus:border-primary focus:outline-none"
                                    />
                                </div>
                            </div>

                            {submitError && (
                                <div role="alert" className="p-3.5 rounded-xl bg-red-500/15 border border-red-500/40 text-red-200 text-xs font-sans text-center">
                                    {submitError}{' '}
                                    <a href="tel:8084881111" className="underline font-bold text-white">Call (808) 488-1111</a>
                                </div>
                            )}

                            <button
                                type="submit"
                                disabled={isSubmitting}
                                className="w-full py-4 rounded-xl bg-primary text-slate-950 font-header font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 hover:bg-cyan-300 transition-all shadow-lg shadow-primary/20 disabled:opacity-50"
                            >
                                {isSubmitting
                                    ? 'Submitting...'
                                    : leadAbVariant === 'B'
                                      ? 'Get My $0 Oahu Quote →'
                                      : 'Request Leak Service Dispatch ($0 Upfront)'}
                            </button>

                            <details className="rounded-xl bg-slate-900/70 border border-white/10 px-3.5 py-2.5 text-left">
                                <summary className="cursor-pointer list-none text-[11px] font-mono text-cyan-300 hover:text-white flex items-center justify-between">
                                    <span>+ Add Neighborhood, Email, Leak Location or Notes (Optional)</span>
                                    <span className="text-slate-400">Expand &darr;</span>
                                </summary>
                                <div className="pt-3 space-y-3">
                                    <div>
                                        <label className="block text-xs font-mono text-slate-300 mb-1">Oahu Neighborhood</label>
                                        <input 
                                            type="text"
                                            name="oahu_neighborhood"
                                            autoComplete="off"
                                            value={city}
                                            onChange={(e) => setCity(e.target.value)}
                                            placeholder="e.g. Honolulu, Ewa Beach"
                                            className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-white/10 text-white text-base sm:text-xs focus:border-primary focus:outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-mono text-slate-300 mb-1">Email Address (Optional)</label>
                                        <input 
                                            type="email"
                                            name="email"
                                            autoComplete="email"
                                            inputMode="email"
                                            value={email}
                                            onChange={(e) => setEmail(e.target.value)}
                                            placeholder="name@email.com (optional)"
                                            className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-white/10 text-white text-base sm:text-xs focus:border-primary focus:outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-mono text-slate-300 mb-1">Where Is the Water Leaking?</label>
                                        <select 
                                            value={leakLocation}
                                            onChange={(e) => setLeakLocation(e.target.value)}
                                            className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-white/10 text-white text-base sm:text-xs focus:border-primary focus:outline-none"
                                        >
                                            <option value="window_ac_sill">Window AC (Dripping onto interior window sill / floor)</option>
                                            <option value="wall_sleeve">Thru-the-Wall Sleeve AC (Leaking inside wall frame)</option>
                                            <option value="condo_lanai">Exterior Drain (Overflowing onto lanai / walkway)</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-mono text-slate-300 mb-1">Details (Optional)</label>
                                        <textarea 
                                            rows={2}
                                            value={notes}
                                            onChange={(e) => setNotes(e.target.value)}
                                            placeholder="Is it a steady drip or heavy pouring? Have you turned the unit off?"
                                            className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-white/10 text-white text-base sm:text-xs focus:border-primary focus:outline-none"
                                        />
                                    </div>
                                </div>
                            </details>

                            <p className="text-[10px] font-mono text-slate-400 text-center">
                                Upfront Estimates &bull; Insured Oahu Specialists &bull; Drop-Cloth Protection Standard
                            </p>
                        </form>
                    )}
                </section>

                {/* 4 Causes of Leaks */}
                <section className="mb-16">
                    <div className="text-center mb-10">
                        <h2 className="text-2xl sm:text-4xl font-header font-black uppercase text-white tracking-tight">
                            Why Air Conditioners Leak Inside Oahu Homes
                        </h2>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {LEAK_CAUSES.map((cause, idx) => (
                            <div key={idx} className="p-6 sm:p-8 rounded-3xl bg-surface-dark border border-white/10 space-y-3">
                                <div className="flex items-center justify-between">
                                    <span className="font-mono text-[10px] text-cyan-400 uppercase font-bold px-2.5 py-1 rounded bg-cyan-500/10 border border-cyan-500/20">
                                        {cause.freq}
                                    </span>
                                </div>
                                <h3 className="font-header font-bold text-xl uppercase text-white">{cause.title}</h3>
                                <p className="text-xs sm:text-sm text-slate-300 font-sans leading-relaxed">{cause.desc}</p>
                                <div className="p-3 rounded-xl bg-white/[0.02] border border-white/5 text-[11px] font-mono text-emerald-400">
                                    <strong>Our Repair Protocol:</strong> {cause.fix}
                                </div>
                            </div>
                        ))}
                    </div>
                </section>

                {/* What Service Includes */}
                <section className="mb-16 p-8 rounded-3xl bg-slate-900/80 border border-white/10">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
                        <div className="space-y-4">
                            <span className="font-mono text-[10px] text-primary uppercase tracking-[0.3em] font-bold block">
                                PROFESSIONAL DRAIN LINE PROTOCOL
                            </span>
                            <h2 className="text-2xl sm:text-3xl font-header font-black uppercase text-white tracking-tight">
                                Complete Leak Diagnostic &amp; Clearing
                            </h2>
                            <ul className="space-y-2.5 text-xs text-slate-300 font-sans">
                                <li className="flex items-start gap-2">
                                    <CheckCircle2 className="size-4 text-primary shrink-0 mt-0.5" />
                                    <span>Commercial vacuum extraction and thorough drain channel flushing to dislodge stubborn algae plugs</span>
                                </li>
                                <li className="flex items-start gap-2">
                                    <CheckCircle2 className="size-4 text-primary shrink-0 mt-0.5" />
                                    <span>Rear drain port and slinger ring inspection</span>
                                </li>
                                <li className="flex items-start gap-2">
                                    <CheckCircle2 className="size-4 text-primary shrink-0 mt-0.5" />
                                    <span>Digital level verification of 3/8-inch exterior support bracket pitch</span>
                                </li>
                                <li className="flex items-start gap-2">
                                    <CheckCircle2 className="size-4 text-primary shrink-0 mt-0.5" />
                                    <span>Full water flow drainage verification before leaving your home</span>
                                </li>
                                <li className="flex items-start gap-2">
                                    <CheckCircle2 className="size-4 text-primary shrink-0 mt-0.5" />
                                    <span>Clean drop cloth protection laid beneath your window unit</span>
                                </li>
                            </ul>
                        </div>

                        <div className="p-6 rounded-2xl bg-white/[0.02] border border-white/5 text-center space-y-4">
                            <ShieldCheck className="size-12 text-emerald-400 mx-auto" />
                            <h3 className="font-header font-bold text-lg uppercase text-white">Protect Your Home</h3>
                            <p className="text-xs text-slate-300">
                                Leaking condensate trapped on window sills and behind drywall can breed black mold in under 48 hours. Let our technicians resolve the leak today.
                            </p>
                            <TrackedPhoneLink 
                                phone="8084881111"
                                display="Call (808) 488-1111"
                                eventLabel="Water Leak Hotline Call"
                                className="inline-flex px-6 py-3 rounded-xl bg-primary text-slate-950 font-header font-bold text-xs uppercase tracking-wider"
                            />
                        </div>
                    </div>
                </section>

                <WindowAcQuickShop
                    title="Old AC Beyond Repair? Order an In-Stock Replacement Today ($395–$1,200)"
                    subheading="Skip expensive compressor or sealed-system repairs on older window units. Order a brand-new factory-sealed LG or GE Window AC online for free Waipahu pickup or $50 flat Oahu delivery."
                />
                {/* FAQs */}
                <section className="mb-16">
                    <div className="text-center mb-8">
                        <h2 className="text-2xl sm:text-3xl font-header font-black uppercase text-white tracking-tight">
                            Water Leak FAQs
                        </h2>
                    </div>

                    <div className="space-y-3 max-w-3xl mx-auto">
                        {FAQS.map((faq, idx) => (
                            <div key={idx} className="rounded-xl bg-white/[0.02] border border-white/10 overflow-hidden">
                                <button
                                    onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                                    className="w-full p-4 sm:p-5 text-left flex items-center justify-between gap-4 font-header font-bold text-sm text-white hover:text-primary transition-colors"
                                >
                                    <span>{faq.q}</span>
                                    <ChevronDown className={`size-4 shrink-0 transition-transform ${openFaq === idx ? 'rotate-180 text-primary' : 'text-slate-400'}`} />
                                </button>
                                <div className={`px-4 sm:px-5 pb-5 text-xs text-slate-300 leading-relaxed font-sans border-t border-white/5 pt-3 ${openFaq === idx ? 'block' : 'hidden'}`}>
                                        {faq.a}
                                    </div>
                            </div>
                        ))}
                    </div>
                </section>


                {/* Reviews */}
                <section className="mb-12">
                                    <OahuEEATAuthorityBar topicTitle="AC Dripping Water Inside House Repair — Oahu Technical & Buying Guide" />

                <ReviewsPavilion 
                        variant="marquee" 
                        title="Oahu Emergency Repair Customer Reviews"
                        subtitle="Homeowners who stopped leaks before drywall damage occurred"
                        limit={6}
                    />
                </section>

                <BackToTop />
            </div>
        </main>
    );
}
