'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ProtectedEmailLink } from './ProtectedEmailLink';
import { 
    Sparkles, 
    Snowflake, 
    Droplets, 
    Activity, 
    Volume2, 
    Check, 
    CheckCircle2,
    Phone,
    Warehouse,
    Wind 
} from 'lucide-react';
import { appendLeadAttribution, trackFunnelEvent } from '@/lib/tracking';
import { getActiveAbVariantsString, trackAbCtaClick, useAbVariant } from '@/lib/ab-testing';
import { expandBareOahuZipToTown } from '@/lib/oahu-zip-coverage';

export default function ACRepairFunnel() {
    const leadAbVariant = useAbVariant('exp_lead_cta_copy');
    const [systemType] = useState<'Window AC' | null>('Window AC');
    const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([]);
    const [customNotes, setCustomNotes] = useState<string>('');
    const [fullName, setFullName] = useState<string>('');
    const [phone, setPhone] = useState<string>('');
    const [city, setCity] = useState<string>('');
    const [email, setEmail] = useState<string>('');
    const [faxTrap, setFaxTrap] = useState<string>('');
    const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
    const [isSuccess, setIsSuccess] = useState<boolean>(false);
    const [submitError, setSubmitError] = useState<string | null>(null);

    useEffect(() => {
        if (typeof window === 'undefined') return;
        const params = new URLSearchParams(window.location.search);
        const cityParam = params.get('city');
        if (cityParam && cityParam.trim()) setCity(cityParam.trim());

        const handlePrefill = (ev: Event) => {
            const detail = (ev as CustomEvent<{ notes?: string; city?: string }>).detail;
            if (!detail) return;
            if (detail.city && detail.city.trim()) setCity(detail.city.trim());
            if (detail.notes) setCustomNotes(detail.notes);
            setSelectedSymptoms((prev) =>
                prev.length > 0 ? prev : ['Clean-vs-Replace / New Window AC Quote']
            );
            setIsSuccess(false);
        };
        window.addEventListener('ahac:prefill-estimate', handlePrefill);
        return () => window.removeEventListener('ahac:prefill-estimate', handlePrefill);
    }, []);

    const symptomsList = [
        { id: 'not_cooling', text: 'Window AC Not Cooling / Blowing Warm Air', icon: Snowflake },
        { id: 'water_leak', text: 'Water Dripping Indoors / Clogged Drain Pan', icon: Droplets },
        { id: 'weird_noises', text: 'Strange Noises (Rattling, Vibration, Fan Rubbing)', icon: Volume2 },
        { id: 'electrical_fault', text: 'Power Issues / LCDI Plug Reset Tripping', icon: Activity },
        { id: 'bad_odor', text: 'Musty Smell / Clogged Coils & Filter', icon: Wind }
    ];

    const toggleSymptom = (text: string) => {
        if (selectedSymptoms.includes(text)) {
            setSelectedSymptoms(prev => prev.filter(s => s !== text));
        } else {
            setSelectedSymptoms(prev => [...prev, text]);
        }
    };

    const handleInlineSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (isSubmitting) return;
        setSubmitError(null);
        if (phone.replace(/\D/g, '').length < 7) {
            setSubmitError('Please enter a valid 10-digit phone number (e.g. 808-222-3456) so dispatch can call you back.');
            return;
        }
        setIsSubmitting(true);
        trackAbCtaClick('exp_lead_cta_copy', leadAbVariant, 'ac_repair_funnel_submit');

        try {
            const parts = fullName.trim().split(/\s+/);
            const firstName = parts[0] || 'Valued';
            const lastName = parts.slice(1).join(' ') || 'Customer';
            const serviceType = 'Window AC Diagnosis/Troubleshooting';
            const resolvedTown = expandBareOahuZipToTown(city.trim()) || 'Oahu';
            const abTag = getActiveAbVariantsString();
            const combinedNotes = [
                `Symptoms: ${selectedSymptoms.join(', ') || 'General Window AC Check'}`,
                customNotes.trim() ? `Notes: ${customNotes.trim()}` : '',
                abTag ? `[AB:${abTag}]` : '',
            ].filter(Boolean).join(' | ');

            const res = await fetch('/api/v1/leads/', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    first_name: firstName,
                    last_name: lastName,
                    email: email.trim(),
                    phone: phone.trim(),
                    address: `${resolvedTown}, HI`,
                    city: resolvedTown,
                    zip: '',
                    service_type: serviceType,
                    urgency: 'ASAP',
                    notes: appendLeadAttribution(combinedNotes),
                    ahac_fax_ext_confirm: faxTrap,
                }),
            });

            if (!res.ok) {
                const errBody = await res.json().catch(() => ({}));
                setSubmitError(
                    typeof errBody?.detail === 'string'
                        ? errBody.detail
                        : Array.isArray(errBody?.detail)
                          ? String(errBody.detail[0]?.msg || 'Please check your phone number and contact details, or call Waipahu Dispatch at (808) 488-1111.')
                          : 'Could not transmit request. Please call Waipahu Dispatch at (808) 488-1111.'
                );
                return;
            }

            trackFunnelEvent('generate_lead', {
                lead_type: serviceType,
                form_name: 'ACRepairFunnel Inline Diagnostic',
                city: resolvedTown,
                currency: 'USD',
                value: 0,
            });
            setIsSuccess(true);
        } catch {
            setSubmitError('Network interruption. Please call Waipahu Dispatch directly at (808) 488-1111.');
        } finally {
            setIsSubmitting(false);
        }
    };

    if (isSuccess) {
        return (
            <div data-lead-capture="true" className="w-full bg-slate-900/60 border border-emerald-500/30 rounded-3xl p-6 md:p-8 text-center space-y-4">
                <div className="size-14 rounded-full bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center mx-auto">
                    <CheckCircle2 className="size-7 text-emerald-400" />
                </div>
                <h3 className="text-xl md:text-2xl font-header font-black text-white uppercase tracking-wide">
                    Inquiry Received &mdash; We&apos;ll Be in Touch
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 max-w-lg mx-auto leading-relaxed">
                    Mahalo! Our Oahu Window AC team has received your symptom report ({selectedSymptoms.join(', ') || 'Window AC Check'}) and will call <strong className="text-white">{phone}</strong> shortly to discuss clean-vs-replace options.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3">
                    <Link
                        href="/shop"
                        className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-header font-black text-xs uppercase tracking-wider transition-all"
                    >
                        <Warehouse className="size-4" />
                        <span>Browse In-Stock Waipahu Units ($395+)</span>
                    </Link>
                    <a
                        href="tel:8084881111"
                        className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-primary hover:bg-cyan-300 text-slate-950 font-header font-black text-xs uppercase tracking-wider transition-all"
                    >
                        <Phone className="size-4" />
                        <span>Call Dispatch Now: (808) 488-1111</span>
                    </a>
                </div>
            </div>
        );
    }

    return (
        <div data-lead-capture="true" className="w-full bg-slate-900/40 border border-white/10 rounded-3xl p-5 md:p-8 shadow-[0_0_50px_rgba(0,0,0,0.5)] backdrop-blur-md relative overflow-hidden">
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[80%] h-[2px] bg-gradient-to-r from-transparent via-[#00E5FF] to-transparent shadow-[0_0_20px_rgba(0,229,255,0.4)]"></div>

            <div className="flex justify-between items-center mb-4 pb-3 border-b border-white/5 relative z-10">
                <span className="font-mono text-[9px] font-black uppercase tracking-[0.35em] text-[#00E5FF]/80">
                    WINDOW AC DIAGNOSTIC &amp; $0 CALLBACK
                </span>
                <span className="font-mono text-[9px] font-black text-emerald-400 uppercase">
                    ZERO UPFRONT CHARGE
                </span>
            </div>

            <form onSubmit={handleInlineSubmit} className="relative z-10 space-y-4">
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

                <div className="text-center md:text-left">
                    <h3 className="text-xl md:text-2xl font-header font-black text-white uppercase tracking-wider">
                        Request a $0 Clean-vs-Replace or Diagnostic Callback
                    </h3>
                    <p className="text-xs text-slate-300 font-sans mt-1">
                        Tap any symptom(s) below (optional) and enter your phone number — our Waipahu coordinator will call back with honest repair, deep cleaning, or $395+ replacement options.
                    </p>
                </div>

                <div className="flex flex-wrap gap-2">
                    {symptomsList.map((sym) => {
                        const Icon = sym.icon;
                        const isSelected = selectedSymptoms.includes(sym.text);
                        return (
                            <button
                                key={sym.id}
                                type="button"
                                onClick={() => toggleSymptom(sym.text)}
                                aria-pressed={isSelected}
                                className={`px-3 py-2 rounded-xl border text-left flex items-center gap-2 transition-all text-[11px] font-header font-bold uppercase tracking-wide ${
                                    isSelected
                                        ? 'bg-primary/20 border-primary text-white shadow-[0_0_12px_rgba(0,174,239,0.2)]'
                                        : 'bg-slate-950/70 border-white/10 text-slate-300 hover:border-white/25'
                                }`}
                            >
                                <Icon className={`size-3.5 shrink-0 ${isSelected ? 'text-primary' : 'text-slate-400'}`} />
                                <span>{sym.text}</span>
                                {isSelected && <Check className="size-3.5 text-emerald-400 shrink-0" />}
                            </button>
                        );
                    })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                        type="text"
                        name="name"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        autoComplete="name"
                        placeholder="Your Name *"
                        aria-label="Your Name"
                        className="w-full bg-slate-950 border border-white/15 rounded-xl px-3.5 py-3 text-base sm:text-xs text-white placeholder:text-slate-500 focus:border-primary outline-none"
                    />
                    <input
                        type="tel"
                        name="tel"
                        required
                        inputMode="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        autoComplete="tel"
                        placeholder="Phone: (808) 222-3456 *"
                        aria-label="Phone Number"
                        className="w-full bg-slate-950 border border-white/15 rounded-xl px-3.5 py-3 text-base sm:text-xs text-white placeholder:text-slate-500 focus:border-primary outline-none"
                    />
                </div>

                {submitError && (
                    <div role="alert" className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs font-semibold text-center">
                        {submitError}{' '}
                        <a href="tel:8084881111" className="underline text-white">
                            (808) 488-1111
                        </a>
                    </div>
                )}

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                    <p className="text-[11px] text-slate-300 font-sans">
                        $0 to request Clean-vs-Replace or replacement Window AC estimates. Call <a href="tel:808-488-1111" className="text-primary font-bold hover:underline">(808) 488-1111</a> or email <ProtectedEmailLink className="text-primary font-bold hover:underline" eventLabel="ACRepairFunnel Email" />.
                    </p>
                    <button
                        type="submit"
                        disabled={isSubmitting}
                        className="w-full sm:w-auto px-8 py-3.5 bg-primary hover:bg-cyan-300 text-slate-950 font-header font-black uppercase text-xs tracking-wider rounded-xl flex items-center justify-center gap-2 transition-all shadow-[0_0_20px_rgba(0,174,239,0.4)] disabled:opacity-50 shrink-0"
                        aria-label="Request $0 Window AC Callback"
                    >
                        <span>
                            {isSubmitting
                                ? 'Sending...'
                                : leadAbVariant === 'B'
                                  ? 'Get My $0 Oahu Quote →'
                                  : 'Request $0 Callback Now'}
                        </span>
                        <Sparkles className="w-4 h-4 text-slate-950" />
                    </button>
                </div>

                <details className="rounded-xl bg-slate-950/60 border border-white/10 px-3.5 py-2.5 text-left">
                    <summary className="cursor-pointer list-none text-[11px] font-mono text-cyan-300 hover:text-white flex items-center justify-between">
                        <span>+ Add Oahu Neighborhood, Email or Unit Notes (Optional)</span>
                        <span className="text-slate-400">Expand &darr;</span>
                    </summary>
                    <div className="pt-3 space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <input
                                type="text"
                                name="oahu_neighborhood"
                                value={city}
                                onChange={(e) => setCity(e.target.value)}
                                autoComplete="off"
                                placeholder="Oahu Neighborhood (e.g. Honolulu)"
                                aria-label="Oahu Neighborhood"
                                className="w-full bg-slate-950 border border-white/15 rounded-xl px-3.5 py-2.5 text-base sm:text-xs text-white placeholder:text-slate-500 focus:border-primary outline-none"
                            />
                            <input
                                type="email"
                                name="email"
                                inputMode="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                autoComplete="email"
                                placeholder="Email (optional)"
                                aria-label="Email Address"
                                className="w-full bg-slate-950 border border-white/15 rounded-xl px-3.5 py-2.5 text-base sm:text-xs text-white placeholder:text-slate-500 focus:border-primary outline-none"
                            />
                        </div>
                        <textarea
                            value={customNotes}
                            onChange={(e) => setCustomNotes(e.target.value)}
                            rows={2}
                            className="w-full bg-slate-950 border border-white/10 rounded-xl p-3 text-base sm:text-xs text-white focus:border-primary/50 outline-none transition-colors font-sans resize-none placeholder:text-slate-500"
                            placeholder={`Optional details for ${systemType}: brand/BTU size, jalousie vs. sliding window, or 26" wall sleeve...`}
                            aria-label="Additional diagnostic notes"
                        />
                    </div>
                </details>
            </form>
        </div>
    );
}
