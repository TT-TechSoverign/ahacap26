'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { 
    Snowflake, 
    AlertTriangle, 
    Droplets, 
    Wind, 
    CheckCircle2, 
    ArrowRight, 
    Phone, 
    Calendar, 
    ChevronDown, 
    Sparkles, 
    ShieldCheck, 
    Wrench,
    Clock,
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

const ROOT_CAUSES = [
    {
        title: "Low Refrigerant (Freon) Leak",
        desc: "Marine salt air corrodes copper U-bends and aluminum fin joints. When refrigerant pressure drops, the remaining liquid boils below 32°F, freezing ambient humidity onto the coil surface.",
        action: "Electronic leak sniff test, coil corrosion inspection, and honest clean-vs-replace evaluation."
    },
    {
        title: "Choked Airflow (Mold & Dirty Filters)",
        desc: "Hawaii's tropical moisture causes black mold and dust to cake onto the internal blower wheel fan blades and intake filter. Air cannot pass across the cold coil, so heat transfer stops and frost accumulates.",
        action: "On-site evaporator coil foaming sanitization and blower wheel scrub ($0 Free Estimate)."
    },
    {
        title: "Faulty Fan Motor or Capacitor",
        desc: "If the interior blower motor slows down or stops spinning due to a burned-out capacitor, cold refrigerant continues circulating without airflow, rapidly freezing the entire evaporator coil.",
        action: "Capacitor replacement and blower motor on-site voltage diagnostic."
    }
];

const FAQS = [
    {
        q: "Why should I never scrape ice off the AC coils with a tool?",
        a: "The aluminum cooling fins and copper refrigerant tubes inside your air conditioner are extremely delicate (often only 0.028 inches thick). Using a knife, screwdriver, or ice pick will instantly puncture the pressurized copper tube, releasing toxic refrigerant gas and turning an inexpensive repair into a total coil replacement."
    },
    {
        q: "How long does it take for a frozen AC coil to completely thaw?",
        a: "Depending on ice thickness, running the system in 'FAN ONLY' mode takes between 2 to 5 hours to safely melt the ice block. Turning the unit completely off takes longer (4 to 8 hours). Always keep towels beneath the unit to catch the water."
    },
    {
        q: "Will my AC work normally again after it thaws out?",
        a: "Rarely without fixing the underlying issue. Melting the ice temporarily clears the physical blockage, but as soon as the compressor kicks back on, the underlying root cause (low refrigerant leak or dirty coils) will cause ice to reform within 30 to 90 minutes. Professional diagnosis is necessary to prevent compressor motor burnout."
    }
];

export default function AcFreezingUpPage() {
    const [openFaq, setOpenFaq] = useState<number | null>(0);

    const leadAbVariant = useAbVariant('exp_lead_cta_copy');
    // Form state
    const [fullName, setFullName] = useState('');
    const [phone, setPhone] = useState('');
    const [email, setEmail] = useState('');
    const [city, setCity] = useState('');
    const [unitType, setUnitType] = useState('window_ac');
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
        trackAbCtaClick('exp_lead_cta_copy', leadAbVariant, 'frozen_coils_form_submit');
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
                service_type: 'Window AC Diagnostic (Frozen Coils)',
                urgency: 'high',
                notes: appendLeadAttribution(
                    `Symptom: FROZEN COILS / ICE | Equipment: ${unitType.toUpperCase()} | Notes: ${notes.trim() || 'None'}${abTag ? ` | [AB:${abTag}]` : ''}`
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
            trackFunnelEvent('symptom_frozen_ac_lead', {
                unit_type: unitType,
                city: resolvedCity,
            });
            trackFunnelEvent('generate_lead', {
                currency: 'USD',
                value: 0,
                lead_type: 'symptom_frozen_coils',
                form_name: 'ac_freezing_up_form',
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
                    <Breadcrumb items={[{ name: 'AC Freezing Up Ice on Coils' }]} />
                </div>

                {/* Hero */}
                <section className="text-center mb-12 sm:mb-16">
                    <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 font-mono text-[11px] font-bold uppercase tracking-wider mb-6">
                        <Snowflake className="size-3.5" />
                        <span>Emergency Symptom Guide &bull; Fast Service Dispatch</span>
                    </div>

                    <h1 className="text-3xl sm:text-5xl lg:text-6xl font-header font-black uppercase tracking-tight text-white mb-6 leading-tight">
                        AC Freezing Up Ice on Coils <span className="text-primary italic">Hawaii Guide</span>
                    </h1>

                    <p className="max-w-3xl mx-auto text-slate-300 text-sm sm:text-base leading-relaxed mb-8">
                        Is your window air conditioner covered in frost or a solid block of ice? Follow our safe emergency thaw procedure to prevent costly compressor failure, then schedule a professional coil cleaning or replacement inspection.
                    </p>

                    <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                        <a 
                            href="#diagnostic-form"
                            className="w-full sm:w-auto px-8 py-4 rounded-xl bg-primary text-slate-950 font-header font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 hover:bg-cyan-300 transition-all shadow-lg shadow-primary/20 hover:scale-[1.02]"
                        >
                            <Calendar className="size-4" />
                            Request $0 Frozen AC Estimate
                        </a>
                        <a href="#in-stock-waipahu-models" className="w-full sm:w-auto px-6 py-4 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-emerald-300 font-header font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-all">
                            <span>In-Stock $395+ New AC Swaps &darr;</span>
                        </a>
                        <TrackedPhoneLink 
                            phone="8084881111"
                            display="Emergency Line: (808) 488-1111"
                            eventLabel="Frozen Coil Page Call"
                            className="w-full sm:w-auto px-8 py-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-header font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-all"
                        />
                    </div>
                </section>

                {/* Immediate Safe Thaw Warning Card */}
                <section className="mb-14 p-6 sm:p-8 rounded-3xl bg-red-500/10 border border-red-500/30">
                    <div className="flex items-start gap-4">
                        <AlertTriangle className="size-7 text-red-400 shrink-0 mt-0.5" />
                        <div className="space-y-3">
                            <h3 className="font-header font-bold text-lg uppercase text-red-300">
                                Emergency Rule: NEVER Chip Ice with Metal Tools
                            </h3>
                            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed font-sans">
                                Scraping ice with a kitchen knife or screwdriver will puncture the delicate copper tubing and release refrigerant gas. Follow these 3 safe steps:
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono text-xs">
                                <div className="p-3 rounded-xl bg-black/40 border border-white/10">
                                    <span className="text-primary font-bold block mb-1">Step 1: Set to Fan Only</span>
                                    <span className="text-slate-300 text-[11px] font-sans">Turns off the compressor while using room air to melt the ice safely.</span>
                                </div>
                                <div className="p-3 rounded-xl bg-black/40 border border-white/10">
                                    <span className="text-primary font-bold block mb-1">Step 2: Place Towels</span>
                                    <span className="text-slate-300 text-[11px] font-sans">Catch dripping water before it overflows onto your interior window sill.</span>
                                </div>
                                <div className="p-3 rounded-xl bg-black/40 border border-white/10">
                                    <span className="text-primary font-bold block mb-1">Step 3: Request $0 Estimate</span>
                                    <span className="text-slate-300 text-[11px] font-sans">Request a callback below to identify the airflow blockage, coil clean, or swap.</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Diagnostic Intake Form Elevated Directly Below Emergency Thaw Warning */}
                <section id="diagnostic-form" data-lead-capture="true" className="mb-14 p-6 sm:p-8 rounded-3xl bg-surface-dark border border-primary/30 shadow-2xl relative overflow-hidden scroll-mt-28 md:scroll-mt-[192px]">
                    <div className="max-w-2xl mx-auto text-center mb-6">
                        <span className="font-mono text-[10px] text-primary uppercase tracking-[0.3em] font-bold block mb-2">
                            PREVENT COMPRESSOR BURNOUT &bull; $0 UPFRONT ESTIMATE
                        </span>
                        <h2 className="text-2xl sm:text-3xl font-header font-black uppercase text-white tracking-tight mb-2">
                            Request $0 Frozen AC Cleaning or Replacement Estimate
                        </h2>
                        <p className="text-xs sm:text-sm text-slate-300 font-sans">
                            Leave your name &amp; phone below — our Oahu coordinator will call back to recommend deep coil cleaning vs. a brand-new Waipahu LG/GE Window AC ($395+).
                        </p>
                    </div>

                    {isSuccess ? (
                        <div className="p-8 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-center max-w-lg mx-auto">
                            <CheckCircle2 className="size-12 text-emerald-400 mx-auto mb-3" />
                            <h3 className="font-header font-black text-xl uppercase text-white mb-2">Inquiry Received &mdash; We&apos;ll Be in Touch!</h3>
                            <p className="text-xs text-slate-300 leading-relaxed mb-4">
                                Mahalo! Our Oahu dispatch desk has received your frozen-coil inquiry and will reach out shortly.
                            </p>
                            <div className="flex flex-col gap-2.5 items-center">
                                <Link href="/shop" className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-header font-black text-xs uppercase tracking-wider">
                                    Browse In-Stock Waipahu Units ($395+) &rarr;
                                </Link>
                                <a href="tel:8084881111" className="font-mono text-[11px] text-emerald-400 hover:underline">
                                    Call (808) 488-1111 for urgent phone triage.
                                </a>
                            </div>
                        </div>
                    ) : (
                        <form onSubmit={handleSubmit} className="max-w-xl mx-auto space-y-3.5">
                            <input type="text" name="ahac_fax_ext_confirm" value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} tabIndex={-1} autoComplete="new-password" aria-hidden="true" style={{ display: 'none' }} />
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div>
                                    <label className="block text-[11px] font-mono text-slate-300 mb-1">Full Name *</label>
                                    <input 
                                        type="text"
                                        name="full_name"
                                        autoComplete="name"
                                        required
                                        value={fullName}
                                        onChange={(e) => setFullName(e.target.value)}
                                        placeholder="e.g. Jason Akana"
                                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-white/15 text-white text-base sm:text-xs focus:border-primary focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-mono text-slate-300 mb-1">Phone Number *</label>
                                    <input 
                                        type="tel"
                                        name="phone"
                                        autoComplete="tel"
                                        inputMode="tel"
                                        required
                                        value={phone}
                                        onChange={(e) => setPhone(e.target.value)}
                                        placeholder="(808) 222-3456"
                                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-white/15 text-white text-base sm:text-xs focus:border-primary focus:outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-mono text-slate-300 mb-1">Oahu Neighborhood</label>
                                    <input 
                                        type="text"
                                        name="oahu_neighborhood"
                                        autoComplete="off"
                                        value={city}
                                        onChange={(e) => setCity(e.target.value)}
                                        placeholder="e.g. Pearl City, Kailua"
                                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-white/15 text-white text-base sm:text-xs focus:border-primary focus:outline-none"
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
                                className="w-full py-3.5 rounded-xl bg-primary text-slate-950 font-header font-black text-sm uppercase tracking-wider flex items-center justify-center gap-2 hover:bg-cyan-300 transition-all shadow-lg shadow-primary/20 disabled:opacity-50"
                            >
                                {isSubmitting
                                    ? 'Submitting...'
                                    : leadAbVariant === 'B'
                                      ? 'Get My $0 Oahu Quote →'
                                      : 'Request $0 Frozen AC Estimate'}
                            </button>

                            <details className="rounded-xl bg-slate-900/70 border border-white/10 px-3.5 py-2.5 text-left">
                                <summary className="cursor-pointer list-none text-[11px] font-mono text-cyan-300 hover:text-white flex items-center justify-between">
                                    <span>+ Add Unit Type, Ice Details or Email (Optional)</span>
                                    <span className="text-slate-400">Expand &darr;</span>
                                </summary>
                                <div className="pt-3 space-y-3">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-[11px] font-mono text-slate-300 mb-1">AC System Type</label>
                                            <select 
                                                value={unitType}
                                                onChange={(e) => setUnitType(e.target.value)}
                                                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-white text-base sm:text-xs focus:border-primary focus:outline-none"
                                            >
                                                <option value="window_ac">Window Unit Air Conditioner</option>
                                                <option value="wall_sleeve_ac">Thru-the-Wall Sleeve AC (GE 26&quot;)</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label className="block text-[11px] font-mono text-slate-300 mb-1">Email Address (Optional)</label>
                                            <input 
                                                type="email"
                                                name="email"
                                                autoComplete="email"
                                                inputMode="email"
                                                value={email}
                                                onChange={(e) => setEmail(e.target.value)}
                                                placeholder="name@email.com (optional)"
                                                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-white text-base sm:text-xs focus:border-primary focus:outline-none"
                                            />
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-mono text-slate-300 mb-1">Additional Symptoms (Optional)</label>
                                        <textarea 
                                            rows={2}
                                            value={notes}
                                            onChange={(e) => setNotes(e.target.value)}
                                            placeholder="Where is the ice forming on the front evaporator coil? Is water leaking inside?"
                                            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-white text-base sm:text-xs focus:border-primary focus:outline-none"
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

                {/* 3 Root Causes on Oahu */}
                <section className="mb-16">
                    <div className="text-center mb-10">
                        <h2 className="text-2xl sm:text-4xl font-header font-black uppercase text-white tracking-tight">
                            The 3 Causes of Frozen AC Coils in Hawaii
                        </h2>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        {ROOT_CAUSES.map((item, idx) => (
                            <div key={idx} className="p-6 rounded-3xl bg-surface-dark border border-white/10 flex flex-col justify-between">
                                <div className="space-y-3">
                                    <div className="size-10 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 flex items-center justify-center font-mono font-bold">
                                        0{idx + 1}
                                    </div>
                                    <h3 className="font-header font-bold text-lg uppercase text-white">{item.title}</h3>
                                    <p className="text-xs text-slate-300 font-sans leading-relaxed">{item.desc}</p>
                                </div>
                                <div className="mt-4 pt-4 border-t border-white/10 text-[11px] font-mono text-emerald-400">
                                    <strong>Solution:</strong> {item.action}
                                </div>
                            </div>
                        ))}
                    </div>
                </section>

                <WindowAcQuickShop
                    estimateHref="#diagnostic-form"
                    title="Old AC Beyond Repair? Order an In-Stock Replacement Today ($395–$1,200)"
                    subheading="Skip expensive compressor or sealed-system repairs on older window units. Order a brand-new factory-sealed LG or GE Window AC online for free Waipahu pickup or $50 flat Oahu delivery."
                />
                {/* FAQs */}
                <section className="mb-16">
                    <div className="text-center mb-8">
                        <h2 className="text-2xl sm:text-3xl font-header font-black uppercase text-white tracking-tight">
                            Frozen AC FAQs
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
                                    <OahuEEATAuthorityBar topicTitle="AC Freezing Up Ice on Coils — Oahu Technical & Buying Guide" />

                <ReviewsPavilion 
                        variant="marquee" 
                        title="Oahu Homeowner Service Reviews"
                        subtitle="Fast diagnostic repairs across all 22 Oahu communities"
                        limit={6}
                    />
                </section>

                <BackToTop />
            </div>
        </main>
    );
}
