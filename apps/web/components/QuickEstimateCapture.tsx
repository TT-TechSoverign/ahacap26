'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowRight, CheckCircle2, Clock, Phone, ShieldCheck, Warehouse } from 'lucide-react';
import { trackAbCtaClick, useAbVariant } from '@/lib/ab-testing';
import { expandBareOahuZipToTown } from '@/lib/oahu-zip-coverage';
import { appendLeadAttribution, trackFunnelEvent } from '@/lib/tracking';

export interface QuickEstimateCaptureProps {
    id?: string;
    defaultCity?: string;
    defaultService?: string;
    defaultNotes?: string;
    heading?: string;
    subheading?: string;
    contextLabel?: string;
    compact?: boolean;
    hideServiceSelector?: boolean;
    submitLabel?: string;
}

const SERVICE_OPTIONS = [
    'Window AC Installation',
    'Window AC Deep Cleaning & Sanitization',
    'Window AC Clean-vs-Replace Assessment',
    'Window AC Diagnosis/Repair',
    '26" Thru-The-Wall AC Replacement',
    'Waipahu Warehouse Pickup Inquiry',
];

function matchServiceOption(rawService?: string): string | null {
    if (!rawService) return null;
    const trimmed = rawService.trim();
    if (SERVICE_OPTIONS.includes(trimmed)) return trimmed;
    const lower = trimmed.toLowerCase();
    if (lower.includes('clean-vs-replace') || lower.includes('assess')) return 'Window AC Clean-vs-Replace Assessment';
    if (lower.includes('clean') || lower.includes('sanit') || lower.includes('maint')) return 'Window AC Deep Cleaning & Sanitization';
    if (lower.includes('repair') || lower.includes('diagnos')) return 'Window AC Diagnosis/Repair';
    if (lower.includes('sleeve') || lower.includes('26') || lower.includes('wall')) return '26" Thru-The-Wall AC Replacement';
    if (lower.includes('pickup') || lower.includes('warehouse')) return 'Waipahu Warehouse Pickup Inquiry';
    if (lower.includes('install')) return 'Window AC Installation';
    return null;
}
export function QuickEstimateCapture({
    id = 'quick-estimate',
    defaultCity = '',
    defaultService = 'Window AC Installation',
    defaultNotes = '',
    heading = 'Request a $0 Free Window AC Estimate',
    subheading = 'By Appointment First • Zero upfront payment or deposit. Enter your phone number and our Waipahu team will call you back to review your window, jalousie, condo wall sleeve, or cleaning scope.',
    contextLabel = 'Inline Quick Estimate',
    compact = false,
    hideServiceSelector = false,
    submitLabel = 'Request $0 Free Estimate Callback',
}: QuickEstimateCaptureProps) {
    const [fullName, setFullName] = useState('');
    const [phone, setPhone] = useState('');
    const [email, setEmail] = useState('');
    const [city, setCity] = useState(defaultCity);
    const [serviceType, setServiceType] = useState(
        matchServiceOption(defaultService) || SERVICE_OPTIONS[0]
    );
    const [notes, setNotes] = useState(defaultNotes);
    const [userEditedNotes, setUserEditedNotes] = useState(false);
    const [showCompactNotes, setShowCompactNotes] = useState(false);
    const [hstCallbackNotice, setHstCallbackNotice] = useState<string | null>(null);
    const [isOfficeClosedHst, setIsOfficeClosedHst] = useState(false);
    const [faxTrap, setFaxTrap] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isSuccess, setIsSuccess] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);
    const leadAbVariant = useAbVariant('exp_lead_cta_copy');
    const isDefaultSubmitLabel = submitLabel === 'Request $0 Free Estimate Callback';
    const effectiveSubmitLabel =
        isDefaultSubmitLabel && leadAbVariant === 'B'
            ? 'Get My $0 Oahu Quote / Hold Unit →'
            : submitLabel;

    useEffect(() => {
        try {
            const parts = new Intl.DateTimeFormat('en-US', {
                timeZone: 'Pacific/Honolulu',
                weekday: 'short',
                hour: 'numeric',
                hour12: false,
            }).formatToParts(new Date());
            const weekday = parts.find((p) => p.type === 'weekday')?.value || '';
            const rawHour = Number(parts.find((p) => p.type === 'hour')?.value ?? '12');
            const hour = Number.isFinite(rawHour) ? rawHour % 24 : 12;
            if (weekday === 'Sat' || weekday === 'Sun') {
                setIsOfficeClosedHst(true);
                setHstCallbackNotice(
                    'Waipahu Dispatch is closed for the weekend (Mon–Fri 8:00 AM – 5:00 PM HST) — submit now to lock priority 8:00 AM Monday callback.'
                );
            } else if (hour >= 17 || hour < 8) {
                setIsOfficeClosedHst(true);
                setHstCallbackNotice(
                    'Waipahu Dispatch is closed for the evening (Mon–Fri 8:00 AM – 5:00 PM HST) — submit now to lock priority 8:00 AM HST next-morning callback.'
                );
            } else {
                setIsOfficeClosedHst(false);
                setHstCallbackNotice(null);
            }
        } catch {
            setIsOfficeClosedHst(false);
            setHstCallbackNotice(null);
        }
    }, []);

    useEffect(() => {
        setCity(defaultCity);
    }, [defaultCity]);

    useEffect(() => {
        if (defaultService && SERVICE_OPTIONS.includes(defaultService)) {
            setServiceType(defaultService);
        } else {
            const matched = matchServiceOption(defaultService);
            if (matched) {
                setServiceType(matched);
            }
        }
    }, [defaultService]);

    useEffect(() => {
        if (defaultNotes && !userEditedNotes) {
            setNotes(defaultNotes);
        }
    }, [defaultNotes, userEditedNotes]);

    useEffect(() => {
        if (typeof window === 'undefined') return;
        const params = new URLSearchParams(window.location.search);
        const cityParam = params.get('city');
        if (cityParam && cityParam.trim()) {
            setCity(cityParam.trim());
        }
        const serviceParam = (params.get('service') || '').trim().toLowerCase();
        if (serviceParam) {
            if (serviceParam.includes('clean-vs-replace') || serviceParam.includes('assess')) {
                setServiceType('Window AC Clean-vs-Replace Assessment');
            } else if (serviceParam.includes('clean') || serviceParam.includes('maint')) {
                setServiceType('Window AC Deep Cleaning & Sanitization');
            } else if (serviceParam.includes('repair') || serviceParam.includes('diagnos')) {
                setServiceType('Window AC Diagnosis/Repair');
            } else if (serviceParam.includes('sleeve') || serviceParam.includes('26') || serviceParam.includes('wall')) {
                setServiceType('26" Thru-The-Wall AC Replacement');
            } else if (serviceParam.includes('pickup') || serviceParam.includes('warehouse')) {
                setServiceType('Waipahu Warehouse Pickup Inquiry');
            } else if (serviceParam.includes('install')) {
                setServiceType('Window AC Installation');
            }
        }
        const modelParam = (params.get('model') || '').trim();
        const notesParam = (params.get('notes') || '').trim();
        if ((modelParam || notesParam) && !defaultNotes) {
            setNotes([modelParam ? `Model: ${modelParam}` : '', notesParam].filter(Boolean).join(' — '));
        }

        const handlePrefill = (ev: Event) => {
            const detail = (ev as CustomEvent<{ service?: string; notes?: string; city?: string }>).detail;
            if (!detail) return;
            const matchedService = matchServiceOption(detail.service);
            if (matchedService) {
                setServiceType(matchedService);
            }
            if (detail.city && detail.city.trim()) {
                setCity(detail.city.trim());
            }
            if (detail.notes) {
                setUserEditedNotes(false);
                setNotes(detail.notes);
            }
            setIsSuccess(false);
        };

        window.addEventListener('ahac:prefill-estimate', handlePrefill);
        return () => window.removeEventListener('ahac:prefill-estimate', handlePrefill);
    }, []);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (isSubmitting) return;
        if (phone.replace(/\D/g, '').length < 7) {
            setSubmitError('Please enter a valid 10-digit phone number (e.g. 808-222-3456) or call (808) 488-1111.');
            return;
        }
        setIsSubmitting(true);
        setSubmitError(null);
        trackAbCtaClick('exp_lead_cta_copy', leadAbVariant, 'quick_estimate_submit');
        const normalizedCity = expandBareOahuZipToTown(city.trim());

        try {
            const parts = fullName.trim().split(/\s+/);
            const firstName = parts[0] || 'Valued';
            const lastName = parts.slice(1).join(' ') || 'Customer';

            const res = await fetch('/api/v1/leads/', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    first_name: firstName,
                    last_name: lastName,
                    email: email.trim(),
                    phone: phone.trim(),
                    address: `${normalizedCity || 'Oahu'}, HI`,
                    city: normalizedCity || 'Oahu',
                    zip: /^\d{5}$/.test(city.trim()) ? city.trim() : '',
                    service_type: serviceType,
                    urgency: 'standard',
                    notes: appendLeadAttribution(
                        `Source: ${contextLabel} | Service: ${serviceType} | Neighborhood: ${normalizedCity || 'Oahu'} | Details: ${notes.trim() || 'Callback requested'}`
                    ),
                    ahac_fax_ext_confirm: faxTrap,
                }),
            });

            if (!res.ok) {
                let errDetail = 'Unable to submit right now. Please verify your phone number or call (808) 488-1111.';
                try {
                    const body = await res.json();
                    if (typeof body?.detail === 'string') {
                        errDetail = body.detail;
                    } else if (Array.isArray(body?.detail) && body.detail.length > 0) {
                        const firstMsg = body.detail[0]?.msg;
                        if (typeof firstMsg === 'string') errDetail = firstMsg;
                    }
                } catch {
                    // Use default message
                }
                setSubmitError(errDetail);
                return;
            }

            trackFunnelEvent('generate_lead', {
                service_category: serviceType,
                city: city.trim() || 'Oahu',
                form_name: contextLabel,
            });
            setIsSuccess(true);
        } catch {
            setSubmitError('Network connection interrupted. Please try again or call our Waipahu desk at (808) 488-1111.');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <section
            id={id}
            data-lead-capture="true"
            className={`scroll-mt-28 md:scroll-mt-48 ${compact ? 'my-3 rounded-2xl p-4 sm:p-5' : 'my-12 rounded-3xl p-5 sm:p-8'} bg-gradient-to-br from-slate-900 via-[#0b1320] to-slate-950 border border-cyan-500/30 shadow-2xl`}
        >
            {isSuccess ? (
                <div className="text-center py-6 space-y-4 max-w-xl mx-auto">
                    <div className="size-14 rounded-full bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center mx-auto text-emerald-400">
                        <CheckCircle2 className="size-7" />
                    </div>
                    <h2 className="text-2xl font-header font-black uppercase text-white tracking-tight">
                        Inquiry Received — We&apos;ll Be in Touch!
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-300 leading-relaxed font-sans">
                        Mahalo! Our Oahu team received your inquiry for <strong className="text-white">{serviceType}</strong> in{' '}
                        <strong className="text-cyan-300">{city || 'Oahu'}</strong> and will call you at{' '}
                        <strong className="text-white">{phone}</strong> to discuss options and coordinate an appointment.
                    </p>
                    <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                        <Link
                            href="/shop"
                            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-header font-black text-xs uppercase tracking-wider transition-colors shadow-lg shadow-emerald-500/20"
                        >
                            <Warehouse className="size-3.5 shrink-0" />
                            <span>Browse In-Stock Waipahu Units ($395+)</span>
                        </Link>
                        <a
                            href="tel:8084881111"
                            onClick={() => trackFunnelEvent('click_to_call', { location: `${contextLabel}_success`, phone_number: '808-488-1111' })}
                            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-cyan-300 font-mono text-xs font-bold transition-colors"
                        >
                            <Phone className="size-3.5 text-emerald-400" />
                            <span>Need Immediate Help? (808) 488-1111</span>
                        </a>
                        <button
                            type="button"
                            onClick={() => {
                                setIsSuccess(false);
                                setNotes('');
                            }}
                            className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-mono transition-colors"
                        >
                            Submit Another Inquiry
                        </button>
                    </div>
                </div>
            ) : (
                <div className="space-y-5">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-white/10 pb-4">
                        <div>
                            <div className="inline-flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-widest text-emerald-400 mb-1">
                                <ShieldCheck className="size-3.5 shrink-0" />
                                <span>$0 Free In-Home Estimate • Floor Drop-Cloth Protected • Est. 2005</span>
                            </div>
                            <h2 className="text-xl sm:text-2xl font-header font-black uppercase text-white tracking-tight">
                                {heading}
                            </h2>
                            <p className="text-xs text-slate-300 font-sans mt-1 max-w-2xl leading-relaxed">
                                {subheading}
                            </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {isOfficeClosedHst && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        const nameInput = document.getElementById(`${id}-name`) as HTMLInputElement | null;
                                        nameInput?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                        window.setTimeout(() => nameInput?.focus({ preventScroll: true }), 180);
                                    }}
                                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-header font-black text-[11px] uppercase tracking-wider shrink-0 transition-colors"
                                >
                                    <span>Focus 2-Field Callback Form &darr;</span>
                                </button>
                            )}
                            <a
                                href="tel:8084881111"
                                onClick={() => trackFunnelEvent('click_to_call', { location: `${contextLabel}_header`, phone_number: '808-488-1111' })}
                                className={`inline-flex flex-col items-center justify-center gap-0.5 px-4 py-2 rounded-xl border font-mono text-xs font-bold shrink-0 transition-colors ${
                                    isOfficeClosedHst
                                        ? 'bg-slate-900/90 hover:bg-slate-800 border-amber-400/40 text-amber-200'
                                        : 'bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-500/30 text-emerald-300 py-2.5 flex-row gap-2'
                                }`}
                            >
                                <span className="inline-flex items-center gap-1.5">
                                    <Phone className="size-3.5 shrink-0" />
                                    <span>(808) 488-1111</span>
                                </span>
                                {isOfficeClosedHst && (
                                    <span className="text-[9px] font-mono uppercase tracking-wider text-amber-300/90 leading-none">
                                        Office Closed • Next-Morning 8am Callback
                                    </span>
                                )}
                            </a>
                        </div>
                    </div>

                    {hstCallbackNotice && (
                        <div className="px-3.5 py-2.5 rounded-xl bg-cyan-500/10 border border-cyan-400/25 text-cyan-100 text-[11px] font-sans flex items-start gap-2">
                            <Clock className="size-3.5 text-cyan-300 shrink-0 mt-0.5" />
                            <span>{hstCallbackNotice}</span>
                        </div>
                    )}

                    {submitError && (
                        <div
                            role="alert"
                            className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-200 text-xs flex items-start gap-2.5"
                        >
                            <AlertTriangle className="size-4 text-red-400 shrink-0 mt-0.5" />
                            <div>
                                <p className="font-bold">{submitError}</p>
                                <p className="text-red-300/90 mt-0.5">
                                    Or call Waipahu Dispatch directly at{' '}
                                    <a
                                        href="tel:8084881111"
                                        onClick={() => trackFunnelEvent('click_to_call', { location: `${contextLabel}_error`, phone_number: '808-488-1111' })}
                                        className="underline font-mono font-bold text-white"
                                    >
                                        (808) 488-1111
                                    </a>
                                    .
                                </p>
                            </div>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        <input
                            type="text"
                            name="ahac_fax_ext_confirm"
                            value={faxTrap}
                            onChange={(e) => setFaxTrap(e.target.value)}
                            tabIndex={-1}
                            autoComplete="new-password"
                            aria-hidden="true"
                            style={{ display: 'none' }}
                        />

                        {compact && !hideServiceSelector && (
                            <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap items-center gap-1.5 pb-0.5">
                                {[
                                    { value: 'Waipahu Warehouse Pickup Inquiry', label: 'Hold Unit ($0)' },
                                    { value: 'Window AC Installation', label: 'Window AC Install ($0)' },
                                    { value: 'Window AC Deep Cleaning & Sanitization', label: 'AC Cleaning ($0)' },
                                    { value: 'Window AC Diagnosis/Repair', label: 'AC Repair ($0)' },
                                    { value: '26" Thru-The-Wall AC Replacement', label: '26" Wall Fit ($0)' },
                                    ...(serviceType === 'Window AC Clean-vs-Replace Assessment'
                                        ? [{ value: 'Window AC Clean-vs-Replace Assessment', label: 'Clean vs Replace ($0)' }]
                                        : []),
                                ].map((pill) => {
                                    const active = serviceType === pill.value;
                                    return (
                                        <button
                                            key={pill.value}
                                            type="button"
                                            onClick={() => setServiceType(pill.value)}
                                            aria-pressed={active}
                                            className={`px-3 py-1.5 rounded-lg text-[10px] font-mono font-bold uppercase tracking-wider transition-all ${
                                                active
                                                    ? 'bg-cyan-400 text-slate-950 shadow-sm'
                                                    : 'bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10'
                                            }`}
                                        >
                                            {pill.label}
                                        </button>
                                    );
                                })}
                                <button
                                    type="button"
                                    onClick={() => setShowCompactNotes((prev) => !prev)}
                                    className="ml-auto text-[10px] font-mono text-cyan-300 hover:text-cyan-200 underline underline-offset-2"
                                >
                                    {showCompactNotes || Boolean(notes.trim())
                                        ? 'Hide Note'
                                        : '+ Add Window / Model Note'}
                                </button>
                            </div>
                        )}

                        <div>
                            <label htmlFor={`${id}-name`} className="block text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-1">
                                Your Name *
                            </label>
                            <input
                                id={`${id}-name`}
                                type="text"
                                name="name"
                                autoComplete="name"
                                required
                                value={fullName}
                                onChange={(e) => setFullName(e.target.value)}
                                placeholder="e.g. Keoni Silva"
                                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/90 border border-white/15 text-white text-base lg:text-xs placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                            />
                        </div>

                        <div>
                            <label htmlFor={`${id}-phone`} className="block text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-1">
                                Phone Number *
                            </label>
                            <input
                                id={`${id}-phone`}
                                type="tel"
                                name="tel"
                                autoComplete="tel"
                                inputMode="tel"
                                required
                                value={phone}
                                onChange={(e) => setPhone(e.target.value)}
                                placeholder="(808) 222-3456"
                                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/90 border border-white/15 text-white text-base lg:text-xs placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                            />
                        </div>

                        <div>
                            <label htmlFor={`${id}-city`} className="block text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-1">
                                Oahu Neighborhood (Optional)
                            </label>
                            <input
                                id={`${id}-city`}
                                type="text"
                                name="oahu_neighborhood"
                                autoComplete="off"
                                value={city}
                                onChange={(e) => setCity(e.target.value)}
                                onBlur={() => setCity((prev) => expandBareOahuZipToTown(prev))}
                                placeholder="e.g. Waipahu, Honolulu, Kailua or 96734"
                                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/90 border border-white/15 text-white text-base lg:text-xs placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                            />
                        </div>

                        {compact && !hideServiceSelector && (showCompactNotes || Boolean(notes.trim())) && (
                            <div className="sm:col-span-2 lg:col-span-3">
                                <label htmlFor={`${id}-compact-notes`} className="block text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-1">
                                    Window Type or Model Note (Optional)
                                </label>
                                <input
                                    id={`${id}-compact-notes`}
                                    type="text"
                                    name="notes"
                                    value={notes}
                                    onChange={(e) => {
                                        setUserEditedNotes(true);
                                        setNotes(e.target.value);
                                    }}
                                    placeholder='e.g. Jalousie louvers, slider, 26" condo sleeve, or LG 14k BTU'
                                    className="w-full px-3.5 py-2 rounded-xl bg-slate-950/90 border border-white/15 text-white text-base lg:text-xs placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                                />
                            </div>
                        )}

                        {!compact && (
                            <>
                                <div>
                                    <label htmlFor={`${id}-service`} className="block text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-1">
                                        Service Needed
                                    </label>
                                    <select
                                        id={`${id}-service`}
                                        name="service_type"
                                        value={serviceType}
                                        onChange={(e) => setServiceType(e.target.value)}
                                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/90 border border-white/15 text-white text-base lg:text-xs focus:border-cyan-400 focus:outline-none"
                                    >
                                        {SERVICE_OPTIONS.map((opt) => (
                                            <option key={opt} value={opt}>
                                                {opt}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label htmlFor={`${id}-email`} className="block text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-1">
                                        Email (Optional)
                                    </label>
                                    <input
                                        id={`${id}-email`}
                                        type="email"
                                        name="email"
                                        autoComplete="email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        placeholder="you@email.com (optional)"
                                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/90 border border-white/15 text-white text-base lg:text-xs placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                                    />
                                </div>

                                <div>
                                    <label htmlFor={`${id}-notes`} className="block text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-1">
                                        Window Type / Notes (Optional)
                                    </label>
                                    <input
                                        id={`${id}-notes`}
                                        type="text"
                                        name="notes"
                                        value={notes}
                                        onChange={(e) => {
                                            setUserEditedNotes(true);
                                            setNotes(e.target.value);
                                        }}
                                        placeholder='e.g. Jalousie, slider, 26" condo sleeve'
                                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/90 border border-white/15 text-white text-base lg:text-xs placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                                    />
                                </div>
                            </>
                        )}

                        <div className="sm:col-span-2 lg:col-span-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                            <p className="text-[11px] text-slate-400 font-sans">
                                {leadAbVariant === 'B'
                                    ? 'No obligation & $0 upfront • Waipahu desk (808-488-1111) calls first to confirm fit, stock, or pricing.'
                                    : 'Zero auto-charge • Our local Oahu coordinator calls you first to confirm scope & appointment availability.'}
                            </p>
                            <button
                                type="submit"
                                disabled={isSubmitting}
                                className="w-full sm:w-auto px-7 py-3.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:opacity-60 text-slate-950 font-header font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all shadow-lg shadow-cyan-500/20 shrink-0"
                            >
                                <span>{isSubmitting ? 'Sending Inquiry...' : effectiveSubmitLabel}</span>
                                <ArrowRight className="size-4" />
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </section>
    );
}
