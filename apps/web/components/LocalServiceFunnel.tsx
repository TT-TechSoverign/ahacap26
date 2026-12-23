'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { sendGAEvent } from '@next/third-parties/google';
import { Store, Sparkles, Fan, RotateCcw, Wrench, X, CheckCircle2, Phone } from 'lucide-react';
import { appendLeadAttribution, trackFunnelEvent } from '@/lib/tracking';
import { getActiveAbVariantsString, trackAbCtaClick, useAbVariant } from '@/lib/ab-testing';
import { focusTopmostLeadCaptureForm } from '@/lib/lead-scroll';

interface LocalServiceFunnelProps {
    city: string;
}

export default function LocalServiceFunnel({ city }: LocalServiceFunnelProps) {
    const leadAbVariant = useAbVariant('exp_lead_cta_copy');
    const [openCardId, setOpenCardId] = useState<string | null>(null);
    const [leadName, setLeadName] = useState('');
    const [leadPhone, setLeadPhone] = useState('');
    const [leadTrap, setLeadTrap] = useState('');
    const [prefillNotes, setPrefillNotes] = useState('');
    const [submittingId, setSubmittingId] = useState<string | null>(null);
    const [submitError, setSubmitError] = useState('');
    const [successCardId, setSuccessCardId] = useState<string | null>(null);

    useEffect(() => {
        if (typeof window === 'undefined') return;
        const onPrefill = (ev: Event) => {
            const detail = (ev as CustomEvent<{ notes?: string }>).detail;
            if (detail?.notes) setPrefillNotes(detail.notes);
            setSuccessCardId(null);
        };
        window.addEventListener('ahac:prefill-estimate', onPrefill);
        return () => window.removeEventListener('ahac:prefill-estimate', onPrefill);
    }, []);

    const handleCardLeadSubmit = async (e: React.FormEvent, serviceId: string, serviceTitle: string, serviceType: string, gaCategory: string) => {
        e.preventDefault();
        if (submittingId) return;
        setSubmitError('');
        if (leadName.trim().length < 2) {
            setSubmitError('Please enter your name so dispatch knows who to ask for.');
            return;
        }
        if (leadPhone.replace(/\D/g, '').length < 7) {
            setSubmitError('Please enter a valid 10-digit Oahu phone number (e.g. 808-222-3456).');
            return;
        }
        setSubmittingId(serviceId);
        trackAbCtaClick('exp_lead_cta_copy', leadAbVariant, `city_service_card_${serviceId}`);
        try {
            const parts = leadName.trim().split(/\s+/);
            const firstName = parts[0] || 'Valued';
            const lastName = parts.slice(1).join(' ') || 'Customer';
            const abTag = getActiveAbVariantsString();
            const rawNotes = `[Quick Estimate City Card] ${serviceTitle} in ${city}${prefillNotes.trim() ? ` | ${prefillNotes.trim()}` : ''}${abTag ? ` | [AB:${abTag}]` : ''}`;
            const res = await fetch('/api/v1/leads/', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    first_name: firstName,
                    last_name: lastName,
                    email: '',
                    phone: leadPhone.trim(),
                    address: `${city}, HI`,
                    city,
                    zip: '',
                    service_type: serviceType,
                    urgency: 'ASAP',
                    notes: appendLeadAttribution(rawNotes),
                    ahac_fax_ext_confirm: leadTrap,
                }),
            });
            if (!res.ok) {
                const errBody = await res.json().catch(() => ({}));
                const safeDetail =
                    typeof errBody?.detail === 'string'
                        ? errBody.detail
                        : Array.isArray(errBody?.detail)
                          ? String(errBody.detail[0]?.msg || 'Please verify your name and phone number, or call (808) 488-1111.')
                          : 'Could not transmit request. Please call Waipahu Dispatch at (808) 488-1111.';
                setSubmitError(safeDetail);
                return;
            }
            trackFunnelEvent('generate_lead', {
                lead_type: serviceType,
                form_name: `LocalServiceFunnel ${gaCategory}`,
                city,
                currency: 'USD',
                value: 0,
            });
            setSuccessCardId(serviceId);
        } catch {
            setSubmitError('Network interruption. Please call Waipahu Dispatch directly at (808) 488-1111.');
        } finally {
            setSubmittingId(null);
        }
    };

    const fireAnalytics = (category: string) => {
        if (typeof window !== 'undefined' && (window as any).dataLayer) {
            (window as any).dataLayer.push({
                event: 'select_promotion',
                service_category: category,
                city: city,
                form_name: 'Local Service Funnel'
            });
        }
        sendGAEvent('event', 'select_city_service', {
            event_category: category,
            event_label: `${city} Page`
        });
        trackFunnelEvent('select_city_service', {
            service_category: category,
            city,
            form_name: 'Local Service Funnel',
        });
    };

    const isOuterPickupOnlyZone = [
        'kahaluu', 'kaaawa', 'kaaaawa', 'hauula', 'laie', 'kahuku',
        'waimanalo', 'waianae', 'nanakuli', 'makaha', 'haleiwa', 'waialua', 'north shore', 'north-shore', 'waikiki'
    ].includes(city.toLowerCase());

    const services = [
        {
            id: 'window-ac-upgrades',
            title: 'LG & GE Window AC Shop',
            description: isOuterPickupOnlyZone
                ? `Factory-sealed LG Dual Inverter and GE Thru-The-Wall window AC units stocked locally in Waipahu for free warehouse pickup or full-service ${city} installation.`
                : `Factory-sealed LG Dual Inverter and GE Thru-The-Wall window AC units stocked locally in Waipahu and ready for fast $50 delivery to ${city}.`,
            icon: Store,
            inlineCtaText: 'ORDER IN-STOCK UNITS ↑',
            inlineTargetId: 'in-stock-waipahu-models',
            prefillService: '',
            secondaryText: 'View Full 16-Model Catalog →',
            route: `/shop`,
            gaCategory: 'Retail',
            ariaLabel: `Shop local window AC inventory for ${city}`
        },
        {
            id: 'window-ac-cleaning',
            title: 'Window AC Deep Cleaning',
            description: `Professional Window AC coil, filter, and drain pan sanitization to eliminate mold, salt-air buildup, and musty odors in ${city}.`,
            icon: Sparkles,
            inlineCtaText: 'REQUEST $0 CLEANING ESTIMATE ↑',
            inlineTargetId: 'quick-estimate',
            prefillService: 'Window AC Deep Cleaning & Sanitization',
            secondaryText: 'Cleaning Process & Oahu Details →',
            route: `/ac-cleaning-oahu?city=${encodeURIComponent(city)}`,
            gaCategory: 'Window AC Cleaning',
            ariaLabel: `Request a Window AC cleaning estimate in ${city}`
        },
        {
            id: 'window-ac-installs',
            title: 'Window AC Installation',
            description: `Custom jalousie glass, horizontal slider, and 26" thru-the-wall sleeve installation tailored for your home in ${city}.`,
            icon: Fan,
            inlineCtaText: 'REQUEST $0 INSTALL ESTIMATE ↑',
            inlineTargetId: 'quick-estimate',
            prefillService: 'Window AC Installation',
            secondaryText: 'Jalousie & 26" Wall Sleeve Guide →',
            route: `/window-ac-installation?city=${encodeURIComponent(city)}`,
            gaCategory: 'Window AC Install',
            ariaLabel: `Get a free quote for window AC installation in ${city}`
        },
        {
            id: 'clean-vs-replace',
            title: 'Clean vs. Replace Evaluation',
            description: `Evaluate whether your aging window AC is worth cleaning or if upgrading to an LG Dual Inverter saves more on your ${city} electric bill.`,
            icon: RotateCcw,
            inlineCtaText: 'REQUEST $0 EVALUATION ↑',
            inlineTargetId: 'quick-estimate',
            prefillService: 'Window AC Clean-vs-Replace Assessment',
            secondaryText: 'Run HECO Savings Calculator →',
            route: `/clean-vs-replace-window-ac?city=${encodeURIComponent(city)}`,
            gaCategory: 'Clean vs Replace',
            ariaLabel: `Evaluate window AC clean vs replace in ${city}`
        },
        {
            id: 'window-ac-repair',
            title: 'Window AC Repair & Diagnostics',
            description: `Blowing warm air, dripping water inside, or blinking CH error codes in ${city}? Request an honest $0 diagnostic vs. Waipahu replacement comparison.`,
            icon: Wrench,
            inlineCtaText: 'REQUEST $0 DIAGNOSTIC ↑',
            inlineTargetId: 'quick-estimate',
            prefillService: 'Window AC Diagnosis/Repair',
            secondaryText: 'Troubleshooting & Repair Hub →',
            route: `/ac-repair-oahu?city=${encodeURIComponent(city)}`,
            gaCategory: 'Window AC Repair',
            ariaLabel: `Request Window AC repair diagnostic in ${city}`
        }
    ];

    return (
        <section data-version="v28.2" className="relative w-full bg-[#0F172A] py-12 md:py-20 px-4 sm:px-6 border-t border-white/5 overflow-hidden">
            {/* Dark background grid texture overlay */}
            <div className="absolute inset-0 z-0 opacity-20 pointer-events-none" 
                 style={{ backgroundImage: 'radial-gradient(#334155 1px, transparent 1px)', backgroundSize: '32px 32px' }}>
            </div>

            <div className="relative z-10 max-w-7xl mx-auto space-y-8 md:space-y-12">
                <div className="flex flex-col items-center text-center gap-4">
                    <h2 className="text-3xl md:text-5xl font-header font-black tracking-widest text-white uppercase drop-shadow-lg">
                        Reliable AC Services in <span className="text-[#00E5FF] drop-shadow-[0_0_15px_rgba(0,229,255,0.5)]">{city}</span>
                    </h2>
                    <div className="w-24 h-1 bg-[#00E5FF] mx-auto shadow-[0_0_10px_rgba(0,229,255,0.5)]"></div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8 max-w-5xl mx-auto">
                    {services.map((service) => {
                        const Icon = service.icon;

                        return (
                            <div 
                                key={service.id} 
                                className="w-full group bg-slate-900 border border-slate-800 rounded-sm p-6 md:p-8 hover:border-[#00E5FF]/40 hover:shadow-[0_0_20px_rgba(0,229,255,0.1)] transition-all duration-300 flex flex-col items-center text-center relative overflow-hidden"
                            >
                                {/* Top right decorative accent */}
                                <div className="absolute top-0 right-0 w-16 h-16 bg-gradient-to-bl from-[#00E5FF]/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>

                                <div className="flex flex-col items-center gap-4 mb-6">
                                    <div className="p-4 bg-slate-950 border border-slate-800 rounded-sm text-[#00E5FF] group-hover:bg-[#00E5FF]/10 transition-colors duration-300">
                                        <Icon className="w-8 h-8" strokeWidth={1.5} />
                                    </div>
                                    <h3 className="text-xl font-header font-bold text-white tracking-widest uppercase mt-2">
                                        {service.title}
                                    </h3>
                                </div>
                                
                                <p className="text-slate-300 text-sm leading-relaxed font-light flex-grow">
                                    {service.description}
                                </p>

                                <div className="mt-6 pt-5 w-full border-t border-slate-800/60 flex flex-col items-center gap-2.5">
                                    <button
                                        type="button"
                                        aria-expanded={service.inlineTargetId === 'quick-estimate' ? openCardId === service.id : undefined}
                                        onClick={() => {
                                            fireAnalytics(service.gaCategory);
                                            if (service.inlineTargetId === 'quick-estimate') {
                                                setSubmitError('');
                                                setSuccessCardId(null);
                                                setOpenCardId((prev) => (prev === service.id ? null : service.id));
                                                return;
                                            }
                                            const el = document.getElementById(service.inlineTargetId);
                                            if (el) {
                                                el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                                                window.setTimeout(() => {
                                                    el.querySelector<HTMLInputElement>('input[name="name"], input[name="full_name"], input[type="text"]:not([tabindex="-1"])')?.focus({ preventScroll: true });
                                                }, 450);
                                            } else {
                                                focusTopmostLeadCaptureForm({ prefill: { city } });
                                                window.location.href = service.route;
                                            }
                                        }}
                                        aria-label={`${service.inlineCtaText} — ${service.ariaLabel}`}
                                        className="w-full py-3 px-4 rounded-xl bg-[#00E5FF]/15 hover:bg-[#00E5FF] border border-[#00E5FF]/40 text-[#00E5FF] hover:text-slate-950 font-header font-black text-xs uppercase tracking-wider transition-all flex justify-center items-center gap-2"
                                    >
                                        {service.inlineTargetId === 'quick-estimate' && openCardId === service.id ? (
                                            <>
                                                <X className="size-3.5" />
                                                <span>Close $0 Callback Form</span>
                                            </>
                                        ) : (
                                            <span>{service.inlineTargetId === 'quick-estimate' ? service.inlineCtaText.replace(' ↑', ' ↓') : service.inlineCtaText}</span>
                                        )}
                                    </button>

                                    {service.inlineTargetId === 'quick-estimate' && openCardId === service.id && (
                                        <div className="w-full rounded-xl bg-slate-950/90 border border-[#00E5FF]/35 p-3.5 text-left space-y-2.5">
                                            {successCardId === service.id ? (
                                                <div className="text-center space-y-2 py-1">
                                                    <CheckCircle2 className="size-6 text-emerald-400 mx-auto" />
                                                    <p className="text-xs font-header font-black uppercase text-emerald-300">
                                                        $0 Callback Requested for {city}
                                                    </p>
                                                    <p className="text-[11px] text-slate-300">
                                                        Mahalo! Our Oahu team will call <strong className="text-white">{leadPhone}</strong> shortly to confirm your {service.title.toLowerCase()} estimate.
                                                    </p>
                                                    <div className="flex flex-wrap justify-center gap-2 pt-1">
                                                        <Link
                                                            href="/shop"
                                                            className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-header font-black text-[10px] uppercase"
                                                        >
                                                            Browse In-Stock Units ($395+)
                                                        </Link>
                                                        <a
                                                            href="tel:8084881111"
                                                            className="px-3 py-1.5 rounded-lg bg-white/10 text-white font-mono text-[10px] font-bold inline-flex items-center gap-1"
                                                        >
                                                            <Phone className="size-3 text-cyan-400" />
                                                            (808) 488-1111
                                                        </a>
                                                    </div>
                                                </div>
                                            ) : (
                                                <form
                                                    onSubmit={(e) =>
                                                        handleCardLeadSubmit(
                                                            e,
                                                            service.id,
                                                            service.title,
                                                            service.prefillService || 'Window AC Installation',
                                                            service.gaCategory
                                                        )
                                                    }
                                                    className="space-y-2"
                                                >
                                                    <input
                                                        type="text"
                                                        name="ahac_fax_ext_confirm"
                                                        value={leadTrap}
                                                        onChange={(e) => setLeadTrap(e.target.value)}
                                                        tabIndex={-1}
                                                        autoComplete="new-password"
                                                        aria-hidden="true"
                                                        style={{ display: 'none' }}
                                                    />
                                                    <p className="text-[10px] font-mono uppercase tracking-wider text-cyan-300 font-bold">
                                                        10-Sec $0 {city} Callback &bull; By Appointment First
                                                    </p>
                                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                                        <input
                                                            type="text"
                                                            required
                                                            autoComplete="name"
                                                            value={leadName}
                                                            onChange={(e) => setLeadName(e.target.value)}
                                                            placeholder="Your Name *"
                                                            aria-label="Your Name"
                                                            className="w-full rounded-lg bg-slate-900 border border-white/15 px-3 py-2.5 text-base sm:text-xs text-white placeholder:text-slate-500 focus:border-[#00E5FF] outline-none"
                                                        />
                                                        <input
                                                            type="tel"
                                                            required
                                                            inputMode="tel"
                                                            autoComplete="tel"
                                                            value={leadPhone}
                                                            onChange={(e) => setLeadPhone(e.target.value)}
                                                            placeholder="Phone: (808) 222-3456 *"
                                                            aria-label="Phone Number"
                                                            className="w-full rounded-lg bg-slate-900 border border-white/15 px-3 py-2.5 text-base sm:text-xs text-white placeholder:text-slate-500 focus:border-[#00E5FF] outline-none"
                                                        />
                                                    </div>
                                                    {submitError && (
                                                        <div role="alert" className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/30 text-[10px] text-rose-200">
                                                            {submitError}{' '}
                                                            <a href="tel:8084881111" className="underline font-bold text-white">(808) 488-1111</a>
                                                        </div>
                                                    )}
                                                    <button
                                                        type="submit"
                                                        disabled={submittingId === service.id}
                                                        className="w-full py-2.5 rounded-lg bg-[#00E5FF] hover:bg-cyan-300 text-slate-950 font-header font-black uppercase text-xs tracking-wider disabled:opacity-50"
                                                    >
                                                        {submittingId === service.id
                                                            ? 'Sending...'
                                                            : leadAbVariant === 'B'
                                                              ? `Get My $0 ${city} Quote →`
                                                              : 'Request $0 Callback Now'}
                                                    </button>
                                                </form>
                                            )}
                                        </div>
                                    )}

                                    <Link
                                        href={service.route}
                                        prefetch={false}
                                        onClick={() => fireAnalytics(service.gaCategory)}
                                        className="text-[11px] font-mono text-slate-400 hover:text-[#00E5FF] transition-colors"
                                    >
                                        {service.secondaryText}
                                    </Link>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </section>
    );
}
