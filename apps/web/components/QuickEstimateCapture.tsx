'use client';

import React, { useEffect, useState } from 'react';
import { AlertTriangle, ArrowRight, CheckCircle2, Phone, ShieldCheck } from 'lucide-react';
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
    const [faxTrap, setFaxTrap] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isSuccess, setIsSuccess] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);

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
                    address: `${city.trim() || 'Oahu'}, HI`,
                    city: city.trim() || 'Oahu',
                    zip: '',
                    service_type: serviceType,
                    urgency: 'standard',
                    notes: appendLeadAttribution(
                        `Source: ${contextLabel} | Service: ${serviceType} | Neighborhood: ${city.trim() || 'Oahu'} | Details: ${notes.trim() || 'Callback requested'}`
                    ),
                    ahac_fax_ext_confirm: faxTrap,
                }),
            });

            if (!res.ok) {
                let errDetail = 'Unable to submit right now. Please verify your phone number or call (808) 488-1111.';
                try {
                    const body = await res.json();
                    if (typeof body?.detail === 'string') errDetail = body.detail;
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
                        <a
                            href="tel:8084881111"
                            onClick={() => trackFunnelEvent('click_to_call', { location: `${contextLabel}_header`, phone_number: '808-488-1111' })}
                            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 font-mono text-xs font-bold shrink-0 transition-colors"
                        >
                            <Phone className="size-3.5" />
                            <span>(808) 488-1111</span>
                        </a>
                    </div>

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
                                placeholder="e.g. Waipahu, Honolulu, Kailua"
                                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/90 border border-white/15 text-white text-base lg:text-xs placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                            />
                        </div>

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
                                Zero auto-charge &bull; Our local Oahu coordinator calls you first to confirm scope &amp; appointment availability.
                            </p>
                            <button
                                type="submit"
                                disabled={isSubmitting}
                                className="w-full sm:w-auto px-7 py-3.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:opacity-60 text-slate-950 font-header font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all shadow-lg shadow-cyan-500/20 shrink-0"
                            >
                                <span>{isSubmitting ? 'Sending Inquiry...' : submitLabel}</span>
                                <ArrowRight className="size-4" />
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </section>
    );
}
