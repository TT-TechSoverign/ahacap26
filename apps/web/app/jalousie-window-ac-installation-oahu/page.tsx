'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { 
    ShieldCheck, 
    Wrench, 
    Droplets, 
    Zap, 
    CheckCircle2, 
    ArrowRight, 
    Phone, 
    Calendar, 
    ChevronDown, 
    Sparkles, 
    Warehouse, 
    Truck, 
    Layers, 
    SlidersHorizontal,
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

const FAQS = [
    {
        q: "Why can't I just rest a window AC directly on my jalousie window frame?",
        a: "Jalousie tracks are made of lightweight aluminum louvers designed only to hold glass slats. A 50 to 90 lb air conditioner resting directly on the tracks will bend the metal, crack the glass channels, cause severe trade-wind air leaks, and risk falling out during heavy Kona wind gusts."
    },
    {
        q: "Are custom fabrication options and security brackets available?",
        a: "Yes. Custom fabrication options and security brackets are available for an additional cost with installation. Our technician evaluates your window sill and exterior wall construction to design the ideal custom acrylic baffle and cantilever support bracket."
    },
    {
        q: "How do you stop trade wind rain and geckos from getting in?",
        a: "We custom cut clear marine-grade acrylic baffles to fit the exact open section of your window, sealing the edges with closed-cell neoprene weather stripping and silicone gaskets. This forms an airtight, water-tight, and gecko-proof barrier."
    },
    {
        q: "How do you protect floors during jalousie installation?",
        a: "Our technicians always lay clean protective drop cloths directly under the window workspace to catch glass dust, acrylic shavings, or debris. We vacuum the work area and ensure your home is left cleaner than when we arrived."
    },
    {
        q: "Can I bundle a new in-stock LG Dual Inverter with installation?",
        a: "Yes! You can order any qualifying Energy Star LG Dual Inverter ($560 to $1,025) through our Shop and select professional installation. Your unit will qualify for the $45 Hawaii Energy cash rebate."
    }
];

export default function JalousieWindowAcInstallationPage() {
    const leadAbVariant = useAbVariant('exp_lead_cta_copy');
    const [openFaq, setOpenFaq] = useState<number | null>(0);

    // Form state
    const [fullName, setFullName] = useState('');
    const [phone, setPhone] = useState('');
    const [email, setEmail] = useState('');
    const [city, setCity] = useState('');
    const [bracketNeeded, setBracketNeeded] = useState('yes');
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
        trackAbCtaClick('exp_lead_cta_copy', leadAbVariant, 'jalousie_install_form_submit');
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
                service_type: 'Jalousie Window AC Installation',
                urgency: 'flexible',
                notes: appendLeadAttribution(
                    `Jalousie Lead | Bracket Requested: ${bracketNeeded} | Notes: ${notes.trim() || 'None'}${abTag ? ` | [AB:${abTag}]` : ''}`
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
                            ? String(errBody.detail[0]?.msg || 'Please enter a valid 10-digit phone number or call (808) 488-1111.')
                            : 'Unable to submit online right now. Please call (808) 488-1111 directly for immediate assistance.'
                );
            }
            trackFunnelEvent('jalousie_install_lead', {
                city: resolvedCity,
                bracket_needed: bracketNeeded,
            });
            trackFunnelEvent('generate_lead', {
                currency: 'USD',
                value: 0,
                lead_type: 'jalousie_window_ac_installation',
                form_name: 'jalousie_installation_form',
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
                    <Breadcrumb items={[{ name: 'Jalousie Window AC Installation' }]} />
                </div>

                {/* Hero */}
                <section className="text-center mb-12 sm:mb-16">
                    <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 border border-primary/30 text-primary font-mono text-[11px] font-bold uppercase tracking-wider mb-6">
                        <Sparkles className="size-3.5" />
                        <span>Oahu Louver Specialists &bull; Insured Oahu Specialists</span>
                    </div>

                    <h1 className="text-3xl sm:text-5xl lg:text-6xl font-header font-black uppercase tracking-tight text-white mb-6 leading-tight">
                        Jalousie Window AC <span className="text-primary italic">Installation Oahu</span>
                    </h1>

                    <p className="max-w-3xl mx-auto text-slate-300 text-sm sm:text-base leading-relaxed mb-8">
                        Over 60% of homes on Oahu feature classic jalousie glass louvers. We safely remove the necessary glass, install custom acrylic baffles, calibrate backward drainage pitch, and secure your unit with heavy-duty brackets.
                    </p>

                    <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center gap-3">
                        <a 
                            href="#install-form"
                            className="w-full sm:w-auto px-7 py-4 rounded-xl bg-primary text-slate-950 font-header font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 hover:bg-cyan-300 transition-all shadow-lg shadow-primary/20 hover:scale-[1.02]"
                        >
                            <Calendar className="size-4" />
                            Request $0 Jalousie Install Estimate &darr;
                        </a>
                        <a 
                            href="#in-stock-waipahu-models"
                            className="w-full sm:w-auto px-7 py-4 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-emerald-300 font-header font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-all"
                        >
                            <span>In-Stock Window ACs ($395+) &darr;</span>
                            <ArrowRight className="size-4" />
                        </a>
                        <TrackedPhoneLink
                            phone="808-488-1111"
                            display="Call (808) 488-1111"
                            eventLabel="jalousie_hero"
                            className="w-full sm:w-auto px-6 py-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-white font-mono font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all"
                        />
                    </div>
                </section>

                {/* Lead Form (Elevated immediately below Hero for mobile/desktop Frame-1 conversion) */}
                <section id="install-form" data-lead-capture="true" className="mb-14 p-6 sm:p-10 rounded-3xl bg-surface-dark border border-primary/30 shadow-2xl relative overflow-hidden scroll-mt-28 md:scroll-mt-[192px]">
                    <div className="max-w-2xl mx-auto text-center mb-6">
                        <span className="font-mono text-[10px] text-primary uppercase tracking-[0.3em] font-bold block mb-2">
                            ZERO UPFRONT PAYMENT &bull; PAY AFTER INSTALLATION
                        </span>
                        <h2 className="text-2xl sm:text-4xl font-header font-black uppercase text-white tracking-tight mb-2">
                            Request Jalousie Window AC Installation
                        </h2>
                        <p className="text-xs sm:text-sm text-slate-300 font-sans">
                            Request a $0 free estimate with our Oahu cooling technicians. Zero deposit required.
                        </p>
                    </div>

                    {isSuccess ? (
                        <div className="p-8 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-center max-w-lg mx-auto">
                            <CheckCircle2 className="size-12 text-emerald-400 mx-auto mb-3" />
                            <h3 className="font-header font-black text-xl uppercase text-white mb-2">Inquiry Received &mdash; We&apos;ll Be in Touch!</h3>
                            <p className="text-xs text-slate-300 leading-relaxed mb-4">
                                Mahalo! Our Oahu dispatch team has received your jalousie installation inquiry and will reach out shortly to review your window details.
                            </p>
                            <div className="flex flex-col gap-2.5 items-center">
                                <Link href="/shop" className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-header font-black text-xs uppercase tracking-wider">
                                    Browse In-Stock Waipahu Units ($395+) &rarr;
                                </Link>
                                <a href="tel:8084881111" className="font-mono text-[11px] text-emerald-400 hover:underline">
                                    Need faster response? Call (808) 488-1111 directly.
                                </a>
                            </div>
                        </div>
                    ) : (
                        <form onSubmit={handleSubmit} className="max-w-lg mx-auto space-y-4">
                            <input type="text" name="ahac_fax_ext_confirm" value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} tabIndex={-1} autoComplete="new-password" aria-hidden="true" style={{ display: 'none' }} />
                            <div>
                                <label className="block text-xs font-mono text-slate-300 mb-1">Full Name *</label>
                                <input 
                                    type="text"
                                    name="full_name"
                                    autoComplete="name"
                                    required
                                    value={fullName}
                                    onChange={(e) => setFullName(e.target.value)}
                                    placeholder="e.g. Keanu Silva"
                                    className="w-full px-4 py-3 rounded-xl bg-slate-900 border border-white/10 text-white text-base sm:text-xs focus:border-primary focus:outline-none"
                                />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                                <div>
                                    <label className="block text-xs font-mono text-slate-300 mb-1">Oahu Neighborhood</label>
                                    <input 
                                        type="text"
                                        name="oahu_neighborhood"
                                        autoComplete="off"
                                        value={city}
                                        onChange={(e) => setCity(e.target.value)}
                                        placeholder="e.g. Waipahu, Honolulu"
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
                                      : 'Submit Installation Request ($0 Upfront)'}
                            </button>

                            <details className="rounded-xl bg-white/[0.03] border border-white/10 px-3.5 py-2.5 text-left">
                                <summary className="cursor-pointer text-[11px] font-mono text-cyan-300 hover:text-white select-none font-bold">
                                    + Add Bracket Preference, Email or Louver Measurements (Optional)
                                </summary>
                                <div className="space-y-3 pt-3 mt-2 border-t border-white/10">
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
                                            className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-white/10 text-white text-base sm:text-xs focus:border-primary focus:outline-none"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-xs font-mono text-slate-300 mb-1">Do You Need an Exterior Security Bracket?</label>
                                        <select 
                                            value={bracketNeeded}
                                            onChange={(e) => setBracketNeeded(e.target.value)}
                                            className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-white/10 text-white text-base sm:text-xs focus:border-primary focus:outline-none"
                                        >
                                            <option value="yes">Yes, include security bracket evaluation (recommended for 10K+ BTU)</option>
                                            <option value="unsure">Unsure / Let technician inspect on site</option>
                                            <option value="no">No, standard sill mount only</option>
                                        </select>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-mono text-slate-300 mb-1">Window &amp; Home Details (Optional)</label>
                                        <textarea 
                                            rows={2}
                                            value={notes}
                                            onChange={(e) => setNotes(e.target.value)}
                                            placeholder="Window height/width, number of glass slats, or if you already own a unit."
                                            className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-white/10 text-white text-base sm:text-xs focus:border-primary focus:outline-none"
                                        />
                                    </div>
                                </div>
                            </details>

                            <p className="text-[10px] font-mono text-slate-400 text-center">
                                Waipahu Warehouse Direct &bull; Drop-Cloth Floor Protection &bull; Pay After Installation
                            </p>
                        </form>
                    )}
                </section>

                {/* Custom Fabrication & Bracket Standard Card */}
                <section className="mb-14 p-6 sm:p-8 rounded-3xl bg-slate-900/80 border border-white/10 shadow-2xl">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="p-5 rounded-2xl bg-primary/5 border border-primary/20">
                            <div className="flex items-center gap-2 text-primary font-header font-bold text-base uppercase mb-2">
                                <Wrench className="size-5 shrink-0" />
                                Custom Fabrication &amp; Brackets
                            </div>
                            <p className="text-xs text-slate-300 leading-relaxed font-sans">
                                Custom fabrication options and security brackets are available as <strong>additional cost options with installation</strong>. Our technicians assess your window sill and wall framing to engineer a rock-solid, vibration-free installation that protects your window tracks.
                            </p>
                        </div>
                        <div className="p-5 rounded-2xl bg-emerald-500/5 border border-emerald-500/20">
                            <div className="flex items-center gap-2 text-emerald-400 font-header font-bold text-base uppercase mb-2">
                                <ShieldCheck className="size-5 shrink-0" />
                                Drop-Cloth Clean Jobsite Promise
                            </div>
                            <p className="text-xs text-slate-300 leading-relaxed font-sans">
                                Our Oahu cooling technicians always lay clean protective floor drop cloths under every unit and workspace. We catch all dust, shavings, and debris, <strong>leaving the jobsite cleaner and better than upon arrival</strong>.
                            </p>
                        </div>
                    </div>
                </section>

                {/* 3D Spatial Window Fit Showcase */}
                <section className="mb-16">
                    <div className="text-center mb-10">
                        <span className="font-mono text-[10px] text-primary uppercase tracking-[0.3em] font-bold block mb-1">
                            ENGINEERED SPATIAL ACCURACY
                        </span>
                        <h2 className="text-2xl sm:text-4xl font-header font-black uppercase text-white tracking-tight">
                            Engineered Jalousie Cutaway Mounting
                        </h2>
                        <p className="text-slate-400 text-xs sm:text-sm mt-2">Precision alignment ensuring zero pressure on aluminum louver mechanisms.</p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                        <div className="p-6 rounded-3xl bg-surface-dark border border-white/10 relative overflow-hidden group">
                            <div className="aspect-[4/3] relative rounded-2xl overflow-hidden bg-slate-950/60 mb-4 border border-white/5">
                                <Image 
                                    src="/assets/window-unit-images/3d-fit/compact-window-fit-cutaway.webp" 
                                    alt="Compact Jalousie Window AC 3D Cutaway" 
                                    fill
                                    sizes="(max-width: 768px) 100vw, 50vw"
                                    className="object-contain p-4 group-hover:scale-105 transition-transform duration-500"
                                />
                            </div>
                            <div className="space-y-1">
                                <div className="text-xs font-mono text-primary uppercase font-bold">Standard 6K–8K BTU Mount</div>
                                <h3 className="font-header font-bold text-lg text-white uppercase">Compact Acrylic Baffle Fit</h3>
                                <p className="text-xs text-slate-300 font-sans">
                                    Fits neatly inside narrow Hawaiian louver openings with laser-cut acrylic top and side filler panels.
                                </p>
                            </div>
                        </div>

                        <div className="p-6 rounded-3xl bg-surface-dark border border-white/10 relative overflow-hidden group">
                            <div className="aspect-[4/3] relative rounded-2xl overflow-hidden bg-slate-950/60 mb-4 border border-white/5">
                                <Image 
                                    src="/assets/window-unit-images/3d-fit/lw1222ivsm-window-fit-cutaway.webp" 
                                    alt="Heavy Duty Jalousie Window AC 3D Cutaway" 
                                    fill
                                    sizes="(max-width: 768px) 100vw, 50vw"
                                    className="object-contain p-4 group-hover:scale-105 transition-transform duration-500"
                                />
                            </div>
                            <div className="space-y-1">
                                <div className="text-xs font-mono text-primary uppercase font-bold">High Capacity 10K–14K BTU Mount</div>
                                <h3 className="font-header font-bold text-lg text-white uppercase">Reinforced Cantilever Bracket</h3>
                                <p className="text-xs text-slate-300 font-sans">
                                    Exterior load-bearing bracket transfers 100% of unit weight to the building exterior sill and stud framing.
                                </p>
                            </div>
                        </div>
                    </div>
                </section>

                {/* 4-Step Jalousie Precision Process */}
                <section className="mb-16">
                    <div className="text-center mb-10">
                        <h2 className="text-2xl sm:text-3xl font-header font-black uppercase text-white tracking-tight">
                            Our 4-Step Jalousie Installation Protocol
                        </h2>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        {[
                            {
                                step: "1",
                                title: "Louver Extraction",
                                desc: "We safely remove only the necessary glass louvers, labeling and wrapping your spare glass for safe keeping."
                            },
                            {
                                step: "2",
                                title: "Custom Acrylic Baffle",
                                desc: "Custom acrylic panels are precision-cut and lined with closed-cell neoprene to block rain, trade winds, and geckos."
                            },
                            {
                                step: "3",
                                title: "Laser Pitch Calibration",
                                desc: "Calibrated to an exact 3/8-inch backward tilt so all condensation drains cleanly outdoors away from your interior wall."
                            },
                            {
                                step: "4",
                                title: "Clean Vacuum & Test",
                                desc: "Protective drop cloths are packed up, the area vacuumed spotless, and the AC field-tested cold before technician sign-off."
                            }
                        ].map((item, idx) => (
                            <div key={idx} className="p-6 rounded-2xl bg-white/[0.02] border border-white/10">
                                <div className="size-8 rounded-full bg-primary/20 text-primary font-mono font-bold text-sm flex items-center justify-center mb-3">
                                    {item.step}
                                </div>
                                <h3 className="font-header font-bold text-base uppercase text-white mb-2">{item.title}</h3>
                                <p className="text-xs text-slate-300 font-sans leading-relaxed">{item.desc}</p>
                            </div>
                        ))}
                    </div>
                </section>

                <div className="mb-16">
                    <WindowAcQuickShop
                        estimateHref="#install-form"
                        modelIds={[11, 1, 3, 5]}
                        title="In-Stock Waipahu Window ACs — Order Online ($395–$1,200)"
                        subheading="Brand-new factory-sealed LG & GE units in stock at our Waipahu warehouse (94-150 Leoleo St #203). Free pickup by appointment ($0) or $50 flat Oahu delivery."
                    />
                </div>

                {/* FAQs */}
                <section className="mb-16">
                    <div className="text-center mb-8">
                        <h2 className="text-2xl sm:text-3xl font-header font-black uppercase text-white tracking-tight">
                            Jalousie Window AC FAQs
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
                                    <OahuEEATAuthorityBar topicTitle="Jalousie Window AC Installation — Oahu Technical & Buying Guide" />

                <ReviewsPavilion 
                        variant="marquee" 
                        title="Oahu Jalousie Installation Reviews"
                        subtitle="Homeowners who trusted us with their Hawaiian louver windows"
                        limit={6}
                    />
                </section>

                <BackToTop />
            </div>
        </main>
    );
}
