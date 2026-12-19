'use client';

import React, { useEffect, useState } from 'react';
import { ProtectedEmailLink } from './ProtectedEmailLink';
import { motion, AnimatePresence } from 'framer-motion';
import { 
    Sparkles, 
    Snowflake, 
    Droplets, 
    Activity, 
    Volume2, 
    ArrowRight, 
    ArrowLeft, 
    Check, 
    CheckCircle2,
    Phone,
    Wind 
} from 'lucide-react';
import { appendLeadAttribution, trackFunnelEvent } from '@/lib/tracking';

export default function ACRepairFunnel() {
    const [step, setStep] = useState<number>(1);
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
            setStep(2);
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

        try {
            const parts = fullName.trim().split(/\s+/);
            const firstName = parts[0] || 'Valued';
            const lastName = parts.slice(1).join(' ') || 'Customer';
            const serviceType = 'Window AC Diagnosis/Troubleshooting';
            const combinedNotes = [
                `Symptoms: ${selectedSymptoms.join(', ') || 'General Window AC Check'}`,
                customNotes.trim() ? `Notes: ${customNotes.trim()}` : '',
            ].filter(Boolean).join(' | ');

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
                          ? 'Please check your phone number and contact details, or call Waipahu Dispatch at (808) 488-1111.'
                          : 'Could not transmit request. Please call Waipahu Dispatch at (808) 488-1111.'
                );
                return;
            }

            trackFunnelEvent('generate_lead', {
                lead_type: serviceType,
                form_name: 'ACRepairFunnel Inline Diagnostic',
                city: city.trim() || 'Oahu',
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

    const variants = {
        enter: { opacity: 0, x: 20 },
        center: { opacity: 1, x: 0, transition: { duration: 0.4, ease: 'easeOut' as const } },
        exit: { opacity: 0, x: -20, transition: { duration: 0.3 } }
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
                    Mahalo! Our Oahu Window AC team has received your symptom report ({selectedSymptoms.join(', ')}) and will call <strong className="text-white">{phone}</strong> shortly to discuss clean-vs-replace options.
                </p>
                <a
                    href="tel:8084881111"
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-primary hover:bg-cyan-300 text-slate-950 font-header font-black text-xs uppercase tracking-wider transition-all"
                >
                    <Phone className="size-4" />
                    <span>Call Dispatch Now: (808) 488-1111</span>
                </a>
            </div>
        );
    }

    return (
        <div data-lead-capture="true" className="w-full bg-slate-900/40 border border-white/5 rounded-3xl p-6 md:p-8 shadow-[0_0_50px_rgba(0,0,0,0.5)] backdrop-blur-md relative overflow-hidden">
            {/* Top decorative gradient line */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[80%] h-[2px] bg-gradient-to-r from-transparent via-[#00E5FF] to-transparent shadow-[0_0_20px_rgba(0,229,255,0.4)]"></div>

            <div className="flex justify-between items-center mb-6 pb-4 border-b border-white/5 relative z-10">
                <span className="font-mono text-[9px] font-black uppercase tracking-[0.4em] text-[#00E5FF]/70">
                    WINDOW AC DIAGNOSTIC WIZARD
                </span>
                <span className="font-mono text-[9px] font-black text-slate-400">
                    STEP {step} OF 2
                </span>
            </div>

            <div className="relative z-10 min-h-[300px] flex flex-col justify-between">
                <AnimatePresence mode="wait">
                    {step === 1 && (
                        <motion.div
                            key="step1"
                            initial="enter"
                            animate="center"
                            exit="exit"
                            variants={variants}
                            className="space-y-6"
                        >
                            <div className="text-center md:text-left">
                                <h3 className="text-xl md:text-2xl font-header font-black text-white uppercase tracking-wider">
                                    What Window AC symptoms are you experiencing?
                                </h3>
                                <p className="text-xs text-slate-400 font-sans mt-1">
                                    Select all that apply so our Oahu team can recommend whether a deep cleaning or an energy-efficient LG / GE replacement is best for your space.
                                </p>
                            </div>

                            <div className="space-y-2 max-w-2xl mx-auto">
                                {symptomsList.map((sym) => {
                                    const Icon = sym.icon;
                                    const isSelected = selectedSymptoms.includes(sym.text);
                                    return (
                                        <button
                                            key={sym.id}
                                            type="button"
                                            onClick={() => toggleSymptom(sym.text)}
                                            className={`w-full p-4 rounded-xl border flex items-center justify-between transition-all duration-300 text-left active:scale-[0.99] ${isSelected ? 'bg-primary/10 border-primary/40 shadow-[0_0_10px_rgba(0,174,239,0.1)]' : 'bg-white/[0.01] border-white/5 hover:border-white/10'}`}
                                            aria-label={`Symptom: ${sym.text}`}
                                        >
                                            <div className="flex items-center gap-3">
                                                <div className={`p-2 rounded-lg border ${isSelected ? 'bg-primary/20 border-primary/40 text-primary' : 'bg-slate-950 border-white/5 text-slate-400'}`}>
                                                    <Icon className="w-4 h-4" />
                                                </div>
                                                <span className="font-header font-bold text-xs uppercase tracking-wider text-white">{sym.text}</span>
                                            </div>
                                            <div className={`w-5 h-5 rounded border flex items-center justify-center ${isSelected ? 'bg-primary border-primary text-slate-950' : 'border-white/10'}`}>
                                                {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>

                            <div className="flex justify-end pt-4">
                                <button
                                    type="button"
                                    disabled={selectedSymptoms.length === 0}
                                    onClick={() => setStep(2)}
                                    className="px-6 py-3 bg-primary hover:bg-cyan-300 text-slate-950 font-header font-black uppercase text-xs tracking-wider rounded-xl flex items-center gap-2 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-[0_0_15px_rgba(0,174,239,0.3)]"
                                    aria-label="Proceed to callback details"
                                >
                                    Continue to $0 Callback
                                    <ArrowRight className="w-4 h-4" />
                                </button>
                            </div>
                        </motion.div>
                    )}

                    {step === 2 && (
                        <motion.form
                            key="step2"
                            onSubmit={handleInlineSubmit}
                            initial="enter"
                            animate="center"
                            exit="exit"
                            variants={variants}
                            className="space-y-5"
                        >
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
                                    Where Should Our Oahu Team Call You?
                                </h3>
                                <p className="text-xs text-slate-400 font-sans mt-1">
                                    $0 Free Clean-vs-Replace Assessment &bull; By Appointment First with zero upfront charges.
                                </p>
                            </div>

                            <div className="max-w-xl mx-auto space-y-3.5">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <input
                                        type="text"
                                        required
                                        value={fullName}
                                        onChange={(e) => setFullName(e.target.value)}
                                        autoComplete="name"
                                        placeholder="Your Name *"
                                        aria-label="Your Name"
                                        className="w-full bg-slate-950 border border-white/15 rounded-xl px-3.5 py-3 text-base text-white placeholder:text-slate-500 focus:border-primary outline-none"
                                    />
                                    <input
                                        type="tel"
                                        required
                                        inputMode="tel"
                                        value={phone}
                                        onChange={(e) => setPhone(e.target.value)}
                                        autoComplete="tel"
                                        placeholder="Phone: (808) 222-3456 *"
                                        aria-label="Phone Number"
                                        className="w-full bg-slate-950 border border-white/15 rounded-xl px-3.5 py-3 text-base text-white placeholder:text-slate-500 focus:border-primary outline-none"
                                    />
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <input
                                        type="text"
                                        value={city}
                                        onChange={(e) => setCity(e.target.value)}
                                        autoComplete="off"
                                        placeholder="Oahu Neighborhood (e.g. Honolulu)"
                                        aria-label="Oahu Neighborhood"
                                        className="w-full bg-slate-950 border border-white/15 rounded-xl px-3.5 py-3 text-base text-white placeholder:text-slate-500 focus:border-primary outline-none"
                                    />
                                    <input
                                        type="email"
                                        inputMode="email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        autoComplete="email"
                                        placeholder="Email (optional for written quote)"
                                        aria-label="Email Address"
                                        className="w-full bg-slate-950 border border-white/15 rounded-xl px-3.5 py-3 text-base text-white placeholder:text-slate-500 focus:border-primary outline-none"
                                    />
                                </div>
                                <textarea
                                    value={customNotes}
                                    onChange={(e) => setCustomNotes(e.target.value)}
                                    className="w-full h-24 bg-slate-950 border border-white/10 rounded-xl p-3.5 text-base text-white focus:border-primary/50 outline-none transition-colors font-sans resize-none placeholder:text-slate-500"
                                    placeholder="Optional details: brand/BTU size, jalousie vs. sliding window, or 26&quot; wall sleeve..."
                                    aria-label="Additional diagnostic notes"
                                />

                                <div className="p-3.5 bg-slate-950/60 border border-white/5 rounded-xl text-left space-y-1">
                                    <h4 className="font-header font-black uppercase text-[10px] tracking-widest text-primary">Symptom Summary</h4>
                                    <p className="text-xs text-slate-300 leading-relaxed font-light">
                                        <strong>System:</strong> {systemType} &bull; <strong>Symptoms:</strong> {selectedSymptoms.join(', ')}
                                    </p>
                                </div>

                                {submitError && (
                                    <div role="alert" className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs font-semibold text-center">
                                        {submitError}{' '}
                                        <a href="tel:8084881111" className="underline text-white">
                                            (808) 488-1111
                                        </a>
                                    </div>
                                )}
                            </div>

                            <div className="flex flex-col gap-3 pt-2">
                                <div className="flex flex-col sm:flex-row justify-between items-center gap-3">
                                    <button
                                        type="button"
                                        onClick={() => setStep(1)}
                                        className="w-full sm:w-auto px-6 py-3 bg-white/5 border border-white/10 hover:bg-white/10 text-slate-300 font-header font-black uppercase text-xs tracking-wider rounded-xl flex items-center justify-center gap-2 transition-all"
                                        aria-label="Go back to symptoms selection"
                                    >
                                        <ArrowLeft className="w-4 h-4" />
                                        Back
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={isSubmitting}
                                        className="w-full sm:w-auto px-8 py-3.5 bg-primary hover:bg-cyan-300 text-slate-950 font-header font-black uppercase text-xs tracking-wider rounded-xl flex items-center justify-center gap-2 transition-all shadow-[0_0_20px_rgba(0,174,239,0.4)] disabled:opacity-50"
                                        aria-label="Request $0 Window AC Callback"
                                    >
                                        <span>{isSubmitting ? 'Sending...' : 'Request $0 Callback Now'}</span>
                                        <Sparkles className="w-4 h-4 text-slate-950" />
                                    </button>
                                </div>
                                <div className="space-y-1 text-center">
                                    <p className="text-[11px] text-emerald-400 font-semibold tracking-wider uppercase flex items-center justify-center gap-1.5">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                                        Upfront Estimates • By Appointment First
                                    </p>
                                    <p className="text-[11px] text-slate-300 font-sans">
                                        $0 to request Clean-vs-Replace or replacement Window AC estimates. Call <a href="tel:808-488-1111" className="text-primary font-bold hover:underline">(808) 488-1111</a> or email <ProtectedEmailLink className="text-primary font-bold hover:underline" eventLabel="ACRepairFunnel Email" />.
                                    </p>
                                </div>
                            </div>
                        </motion.form>
                    )}
                </AnimatePresence>
            </div>
        </div>
    );
}
