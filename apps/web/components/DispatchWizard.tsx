'use client';

import Link from 'next/link';
import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/Button';
import { EditableText } from './EditableText';
import { useContent } from '@/lib/context/ContentContext';
import contentData from '@/lib/content/content.json';
import { appendLeadAttribution, trackFunnelEvent } from '@/lib/tracking';
import { trackAbCtaClick, useAbVariant } from '@/lib/ab-testing';
import { expandBareOahuZipToTown } from '@/lib/oahu-zip-coverage';
import { CheckCircle, Settings, Calendar, User, Check, ArrowRight, Zap, ShoppingBag, ArrowLeft, Phone } from 'lucide-react';

export function DispatchWizard() {
    const { content } = useContent();
    const leadAbVariant = useAbVariant('exp_lead_cta_copy');
    const [isOfficeClosedHst, setIsOfficeClosedHst] = useState(false);
    const [closedSlotCopyHst, setClosedSlotCopyHst] = useState(
        "Evening / Weekend Request • Locks Tomorrow's 8:00 AM HST Priority Callback Slot ($0 Deposit)"
    );
    // Default directly to Step 3 (1-Screen Fast Callback & $0 Estimate View) to eliminate multi-step wizard drop-off
    const [step, setStep] = useState(3);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const isSubmittingRef = useRef(false);
    const [isSuccess, setIsSuccess] = useState(false);
    const [errorMessage, setErrorMessage] = useState('');

    useEffect(() => {
        if (typeof window === 'undefined') return;
        try {
            const parts = new Intl.DateTimeFormat('en-US', {
                timeZone: 'Pacific/Honolulu',
                weekday: 'short',
                hour: 'numeric',
                hour12: false,
            }).formatToParts(new Date());
            const weekday = parts.find((p) => p.type === 'weekday')?.value || '';
            const hourRaw = Number(parts.find((p) => p.type === 'hour')?.value || '12');
            const hour = hourRaw === 24 ? 0 : hourRaw;
            if ((weekday === 'Fri' && hour >= 17) || weekday === 'Sat') {
                setIsOfficeClosedHst(true);
                setClosedSlotCopyHst(
                    "Weekend Request • Locks Monday's 8:00 AM HST Priority Callback Slot ($0 Deposit)"
                );
            } else if (weekday === 'Sun' || hour >= 17) {
                setIsOfficeClosedHst(true);
                setClosedSlotCopyHst(
                    "Evening / Weekend Request • Locks Tomorrow's 8:00 AM HST Priority Callback Slot ($0 Deposit)"
                );
            } else if (hour < 8) {
                setIsOfficeClosedHst(true);
                setClosedSlotCopyHst(
                    "Early-Morning Request • Locks Today's 8:00 AM HST Priority Callback Slot ($0 Deposit)"
                );
            } else {
                setIsOfficeClosedHst(false);
            }
        } catch {
            setIsOfficeClosedHst(false);
        }
    }, []);

    // Split state for better UX
    const [formData, setFormData] = useState({
        first_name: '',
        last_name: '',
        email: '',
        phone: '',
        address: '',
        city: '',
        zip: '',
        urgency: 'ASAP',
        user_notes: '', // User typed notes
        source: '',     // Dropdown selection
        ahac_fax_ext_confirm: '', // Autofill-immune invisible anti-bot honeypot
    });

    const [selectedServices, setSelectedServices] = useState<string[]>(['Window AC Installation']);
    const [selectedPreferences, setSelectedPreferences] = useState<string[]>([]);

    const services: string[] = (content?.contact?.wizard?.services_list || [
        "Window AC Installation",
        "Window AC Deep Cleaning & Sanitization",
        "Window AC Clean-vs-Replace Assessment",
        "Window AC Diagnosis/Troubleshooting",
        "26\" Thru-The-Wall AC Replacement",
        "Waipahu Warehouse Pickup Inquiry"
    ]).filter((s: string) => !s.toLowerCase().includes('split') && !s.toLowerCase().includes('central'));

    const normalizeWizardService = (raw?: string | null): string => {
        const clean = (raw || '').trim();
        if (!clean) return 'Window AC Installation';
        const rawLower = clean.toLowerCase();
        if (rawLower.includes('clean-vs-replace') || rawLower.includes('assess')) {
            return services.find(s => s.toLowerCase().includes('clean-vs-replace')) || 'Window AC Clean-vs-Replace Assessment';
        }
        if (rawLower.includes('clean') || rawLower.includes('maint') || rawLower.includes('sanit') || rawLower.includes('mold')) {
            return services.find(s => s.toLowerCase().includes('cleaning')) || 'Window AC Deep Cleaning & Sanitization';
        }
        if (rawLower.includes('repair') || rawLower.includes('diagnos') || rawLower.includes('troubleshoot')) {
            return services.find(s => s.toLowerCase().includes('diagnosis')) || 'Window AC Diagnosis/Troubleshooting';
        }
        if (rawLower.includes('sleeve') || rawLower.includes('26') || rawLower.includes('thru-the-wall') || rawLower.includes('wall')) {
            return services.find(s => s.toLowerCase().includes('26') || s.toLowerCase().includes('wall')) || '26" Thru-The-Wall AC Replacement';
        }
        if (rawLower.includes('pickup') || rawLower.includes('warehouse') || rawLower.includes('delivery') || rawLower === 'window_ac_purchase') {
            return services.find(s => s.toLowerCase().includes('pickup')) || 'Waipahu Warehouse Pickup Inquiry';
        }
        if (rawLower.includes('install') || rawLower.includes('jalousie')) {
            return services.find(s => s.toLowerCase().includes('window ac installation')) || 'Window AC Installation';
        }
        const exact = services.find(s => s.toLowerCase() === rawLower);
        return exact || 'Window AC Installation';
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    // Auto-fill from search params (?service=, ?model=, ?notes=, ?city=)
    useEffect(() => {
        if (typeof window === 'undefined') return;
        const params = new URLSearchParams(window.location.search);
        const cityParam = params.get('city');
        const serviceParam = params.get('service');
        const notesParam = params.get('notes');
        const modelParam = params.get('model');

        if (cityParam && !formData.city) {
            setFormData(prev => ({ ...prev, city: cityParam }));
        }
        if (serviceParam) {
            setSelectedServices([normalizeWizardService(serviceParam)]);
        }
        if ((notesParam || modelParam) && !formData.user_notes) {
            const combinedPrefill = [
                modelParam ? `Model Inquiry: ${modelParam}` : '',
                notesParam || ''
            ].filter(Boolean).join(' — ');
            setFormData(prev => ({ ...prev, user_notes: combinedPrefill }));
        }
        // Fast-Track directly to Contact Details (Step 3) when arriving from a pre-qualified service/model/city CTA
        if (serviceParam || modelParam || notesParam || cityParam) {
            if (!serviceParam) {
                setSelectedServices((prev) => (prev.length > 0 ? prev : ['Window AC Installation']));
            }
            setStep(3);
        }

        const handlePrefill = (ev: Event) => {
            const detail = (ev as CustomEvent<{ service?: string; notes?: string; city?: string }>).detail;
            if (!detail) return;
            if (detail.service) setSelectedServices([normalizeWizardService(detail.service)]);
            if (detail.city) setFormData((prev) => ({ ...prev, city: detail.city || prev.city }));
            if (detail.notes) setFormData((prev) => ({ ...prev, user_notes: detail.notes || prev.user_notes }));
            setStep(3);
        };
        window.addEventListener('ahac:prefill-estimate', handlePrefill);
        return () => window.removeEventListener('ahac:prefill-estimate', handlePrefill);
    }, []);

    const handleServiceToggle = (service: string) => {
        setSelectedServices(prev =>
            prev.includes(service)
                ? (prev.length > 1 ? prev.filter(s => s !== service) : prev)
                : [...prev, service]
        );
    };

    const handlePreferenceToggle = (pref: string) => {
        setSelectedPreferences(prev =>
            prev.includes(pref) ? prev.filter(p => p !== pref) : [...prev, pref]
        );
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (isSubmittingRef.current || isSubmitting) return;
        const phoneDigits = formData.phone.replace(/\D/g, '');
        if (phoneDigits.length < 7) {
            setErrorMessage('Please enter a valid 10-digit phone number (e.g. 808-222-3456) or call (808) 488-1111.');
            return;
        }
        isSubmittingRef.current = true;
        setIsSubmitting(true);
        setErrorMessage('');
        trackAbCtaClick('exp_lead_cta_copy', leadAbVariant, 'contact_dispatch_submit');

        try {
            // Combine all notes/metadata into one string for the backend
            const combinedNotesParts = [];
            if (formData.source) combinedNotesParts.push(`Source: ${formData.source}`);
            if (selectedPreferences.length > 0) combinedNotesParts.push(`Preferences: ${selectedPreferences.join(', ')}`);
            if (formData.user_notes) combinedNotesParts.push(`Note: ${formData.user_notes}`);

            const rawName = formData.first_name.trim();
            const rawLast = formData.last_name.trim();
            const nameParts = rawName.split(/\s+/);
            const resolvedFirstName = rawLast ? rawName : (nameParts[0] || 'Valued');
            const resolvedLastName = rawLast || (nameParts.length > 1 ? nameParts.slice(1).join(' ') : 'Customer');
            const resolvedCity = expandBareOahuZipToTown(formData.city.trim()) || 'Oahu';

            const payload = {
                first_name: resolvedFirstName,
                last_name: resolvedLastName,
                email: formData.email.trim(),
                phone: formData.phone.trim(),
                address: formData.address.trim(),
                city: resolvedCity,
                zip: formData.zip,
                urgency: formData.urgency || 'ASAP',
                service_type: selectedServices.map((s) => normalizeWizardService(s)).join(', ') || 'Window AC Installation',
                notes: appendLeadAttribution(combinedNotesParts.join('\n') || 'No additional notes provided.'),
                ahac_fax_ext_confirm: formData.ahac_fax_ext_confirm,
            };

            // Add trailing slash to prevent 307 redirect from FastAPI
            const res = await fetch(`/api/v1/leads/`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (res.ok) {
                const resolvedLeadType = selectedServices.join(', ') || 'Service Inquiry';
                trackFunnelEvent('generate_lead', {
                    lead_type: resolvedLeadType,
                    form_name: 'Dispatch Wizard Form',
                    city: formData.city || 'Oahu',
                    currency: 'USD',
                    value: 0
                });
                setIsSuccess(true);
            } else {
                const errData = await res.json().catch(() => ({}));
                const safeDetail =
                    typeof errData?.detail === 'string'
                        ? errData.detail
                        : Array.isArray(errData?.detail)
                        ? 'Please check your phone number (10 digits) and try again, or call (808) 488-1111.'
                        : 'Transmission failed. Please try again or call (808) 488-1111.';
                setErrorMessage(safeDetail);
            }
        } catch (err) {
            console.error('Lead submission failed', err);
            setErrorMessage('Network error. Please check your connection.');
        } finally {
            isSubmittingRef.current = false;
            setIsSubmitting(false);
        }
    };

    if (isSuccess) {
        return (
            <div className="py-12 md:py-16 text-center animate-in fade-in zoom-in duration-500 max-w-xl mx-auto px-4">
                <div className="size-16 md:size-20 bg-emerald-500/20 rounded-full flex items-center justify-center mx-auto mb-6 border border-emerald-500/40 shadow-[0_0_30px_rgba(16,185,129,0.2)]">
                    <CheckCircle className="size-8 md:size-10 text-emerald-400" />
                </div>
                <h3 className="text-2xl md:text-3xl font-header font-black text-white uppercase tracking-tight mb-3">
                    Inquiry Received &mdash; We&apos;ll Be in Touch
                </h3>
                <p className="font-sans text-sm md:text-base text-slate-300 leading-relaxed max-w-lg mx-auto mb-6">
                    Mahalo! Our Oahu dispatch team has received your inquiry and will reach out <strong className="text-white">as soon as possible</strong> to discuss your Window AC needs.
                </p>

                <div className="bg-slate-900/80 border border-white/10 rounded-2xl p-4 md:p-6 mb-8 text-left space-y-3 shadow-inner">
                    <div className="flex items-center justify-between text-xs border-b border-white/5 pb-2">
                        <span className="text-slate-400 font-mono uppercase text-[10px] tracking-wider">Callback Contact</span>
                        <span className="text-white font-semibold">{formData.phone || 'Phone on file'}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-400 font-mono uppercase text-[10px] tracking-wider">Commitment</span>
                        <span className="text-emerald-400 font-semibold">$0 Free Estimate &bull; Waipahu Direct</span>
                    </div>
                </div>

                <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center gap-3">
                    <Link
                        href="/shop"
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-header font-black text-xs uppercase tracking-wider transition-all shadow-[0_0_20px_rgba(16,185,129,0.3)]"
                    >
                        <span>Browse In-Stock Waipahu Units ($395+) &rarr;</span>
                    </Link>
                    <a
                        href="tel:8084881111"
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-primary hover:bg-cyan-300 text-slate-950 font-header font-black text-xs uppercase tracking-wider transition-all shadow-[0_0_20px_rgba(0,174,239,0.3)]"
                    >
                        <Phone className="size-4" />
                        <span>Call Dispatch: (808) 488-1111</span>
                    </a>
                    <Button
                        onClick={() => {
                            setIsSuccess(false);
                            setStep(3);
                            setFormData({
                                first_name: '', last_name: '', email: '', phone: '',
                                address: '', city: '', zip: '', urgency: 'ASAP', user_notes: '', source: '', ahac_fax_ext_confirm: ''
                            });
                            setSelectedServices(['Window AC Installation']);
                            setSelectedPreferences([]);
                        }}
                        className="w-full sm:w-auto bg-white/5 border border-white/10 hover:bg-white/10 text-white py-3 px-6 text-xs font-header font-bold uppercase tracking-wider rounded-xl"
                    >
                        Submit Another Request
                    </Button>
                </div>
            </div>
        );
    }

    return (
        <form onSubmit={handleSubmit} data-lead-capture="true" className="space-y-5">
            <input type="text" name="ahac_fax_ext_confirm" value={formData.ahac_fax_ext_confirm} onChange={handleChange} tabIndex={-1} autoComplete="new-password" aria-hidden="true" style={{ display: 'none' }} />
            {/* Show Progress Bar only if user opted into multi-step Day/Time customization */}
            {step !== 3 && (
                <div className="flex items-center justify-center gap-8 lg:gap-16 mb-8 relative">
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 w-[60%] h-0.5 bg-white/5 -z-10"></div>
                    <div
                        className="active-step-line absolute top-1/2 left-1/2 -translate-x-1/2 h-0.5 bg-primary transition-all duration-500"
                        style={{ width: `${((step - 1) / 2) * 60}%` }}
                    ></div>

                    {[1, 2, 3].map((s) => (
                        <div key={s} className="flex flex-col items-center gap-3 cursor-pointer relative z-10 group/step" onClick={() => setStep(s)}>
                            <div className={`size-10 lg:size-12 rounded-full flex items-center justify-center text-xs font-black border-2 transition-all duration-500 ${step >= s ? 'bg-primary border-primary text-black shadow-[0_0_20px_rgba(0,174,239,0.4)]' : 'bg-background-dark border-white/10 text-slate-300 group-hover/step:border-white/20'}`}>
                                {s === 1 ? <Settings className="size-4.5 lg:size-5" /> : s === 2 ? <Calendar className="size-4.5 lg:size-5" /> : <User className="size-4.5 lg:size-5" />}
                            </div>
                            <span className={`font-mono text-[9px] lg:text-[10px] uppercase tracking-[0.3em] font-black transition-colors duration-300 ${step >= s ? 'text-white' : 'text-slate-300 group-hover/step:text-slate-400'}`}>
                                {s === 1 ? 'Service' : s === 2 ? 'Urgency' : 'Details'}
                            </span>
                        </div>
                    ))}
                </div>
            )}

            {/* Step 1: Service Needs */}
            {step === 1 && (
                <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-500">
                    <div className="text-center mb-10 lg:mb-12">
                        <h3 className="text-2xl lg:text-3xl font-header font-black text-white uppercase tracking-tight mb-4">
                            <EditableText contentKey="contact.wizard.step1_title" />
                        </h3>
                        <p className="font-mono text-[10px] lg:text-[11px] font-black uppercase tracking-[0.3em] text-white opacity-90">
                            <EditableText contentKey="contact.wizard.step1_subtitle" />
                        </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                        {services.map((service: string, i: number) => (
                            <label key={i} className="cursor-pointer group relative">
                                <input
                                    type="checkbox"
                                    className="peer hidden"
                                    checked={selectedServices.includes(service)}
                                    onChange={() => handleServiceToggle(service)}
                                />
                                <div className="flex items-center gap-4 p-5 lg:p-6 border border-white/10 rounded-xl bg-white/[0.03] transition-all duration-300 hover:bg-white/[0.08] hover:border-primary/40 peer-checked:border-primary peer-checked:bg-primary/20 peer-checked:shadow-[0_0_25px_rgba(0,174,239,0.15)] h-full group-active:scale-[0.98]">
                                    <div className="size-5 shrink-0 rounded-full border-2 border-slate-600 flex items-center justify-center transition-all peer-checked:border-primary peer-checked:bg-primary">
                                        <Check className="size-3 text-black stroke-[3px] opacity-0 peer-checked:opacity-100 transition-opacity" />
                                    </div>
                                    <span className="text-sm lg:text-base font-black text-slate-300 peer-checked:text-white uppercase tracking-tight leading-tight group-hover:text-white transition-colors">
                                        {service}
                                    </span>
                                </div>
                            </label>
                        ))}
                    </div>
                    <div className="space-y-2.5 pt-2">
                        <Button
                            type="button"
                            onClick={() => setStep(2)}
                            disabled={selectedServices.length === 0}
                            className="w-full py-4 uppercase font-bold tracking-widest text-sm hover:scale-[1.02] shadow-[0_0_20px_rgba(0,174,239,0.2)] disabled:opacity-50"
                        >
                            <EditableText contentKey="contact.wizard.btn_next_urgency" /> <ArrowRight className="ml-2 size-5" />
                        </Button>
                        <div className="flex flex-col sm:flex-row items-center justify-between gap-2 pt-1 text-xs">
                            <button
                                type="button"
                                onClick={() => {
                                    if (selectedServices.length === 0) {
                                        setSelectedServices(['Window AC Installation']);
                                    }
                                    setStep(3);
                                }}
                                className="text-cyan-400 hover:text-cyan-300 font-mono text-[11px] font-bold uppercase tracking-wider hover:underline"
                            >
                                In a hurry? Skip straight to Fast Callback Details &rarr;
                            </button>
                            <a href="tel:808-488-1111" className="inline-flex items-center gap-1.5 text-emerald-400 hover:text-emerald-300 font-mono text-[11px] font-bold">
                                <Phone className="size-3.5" />
                                <span>Or Call Dispatch: (808) 488-1111</span>
                            </a>
                        </div>
                    </div>
                </div>
            )}

            {/* Step 2: Urgency & Timing */}
            {step === 2 && (
                <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-500">
                    <div className="text-center mb-10">
                        <h3 className="text-2xl lg:text-3xl font-header font-black text-white uppercase tracking-tight mb-4">
                            <EditableText contentKey="contact.wizard.step2_title" />
                        </h3>
                        <p className="font-mono text-[10px] font-black uppercase tracking-[0.3em] text-white opacity-90">
                            <EditableText contentKey="contact.wizard.step2_subtitle" />
                        </p>
                    </div>

                    {/* Time Frame */}
                    <div className="space-y-6 flex flex-col items-center">
                        <label className="font-mono text-[9px] text-slate-500 uppercase tracking-[0.4em] font-black opacity-80 text-center mb-4">
                            <EditableText contentKey="contact.wizard.step2_urgency_label" /> <span className="text-primary">*</span>
                        </label>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full max-w-3xl">
                            {["ASAP", "Within 30 days", "No rush, just shopping"].map((time, i) => (
                                <label key={i} className="cursor-pointer group">
                                    <input
                                        type="radio"
                                        name="urgency"
                                        value={time}
                                        className="peer hidden"
                                        checked={formData.urgency === time}
                                        onChange={handleChange}
                                    />
                                    <div className="flex flex-col items-center justify-center p-6 lg:p-8 border border-white/10 rounded-xl bg-white/[0.03] text-center transition-all duration-300 hover:bg-white/[0.08] hover:border-primary/40 peer-checked:border-primary peer-checked:bg-primary/20 peer-checked:shadow-[0_0_25px_rgba(0,174,239,0.15)] h-full group-active:scale-[0.98]">
                                        <div className={`size-14 rounded-full mb-4 flex items-center justify-center border border-white/10 transition-all duration-300 group-hover:border-primary/30 peer-checked:border-primary/50 shadow-inner ${i === 0 ? 'text-primary bg-primary/5' : i === 1 ? 'text-accent bg-accent/5' : 'text-slate-400 bg-white/5'}`}>
                                            {i === 0 ? (
                                                <Zap className="size-6 lg:size-7 group-hover:scale-110 transition-transform" />
                                            ) : i === 1 ? (
                                                <Calendar className="size-6 lg:size-7 group-hover:scale-110 transition-transform" />
                                            ) : (
                                                <ShoppingBag className="size-6 lg:size-7 group-hover:scale-110 transition-transform" />
                                            )}
                                        </div>
                                        <span className="text-[10px] lg:text-[11px] font-mono font-black text-slate-300 peer-checked:text-white uppercase tracking-[0.3em] group-hover:text-white transition-colors">{time}</span>
                                    </div>
                                </label>
                            ))}
                        </div>
                    </div>

                    {/* Best Time */}
                    <div className="space-y-6 flex flex-col items-center">
                        <label className="font-mono text-[9px] text-slate-500 uppercase tracking-[0.4em] font-black opacity-80 text-center mb-4">
                            <EditableText contentKey="contact.wizard.step2_contact_time_label" /> <span className="text-slate-600">(Optional)</span>
                        </label>
                        <div className="flex flex-wrap justify-center gap-3 w-full max-w-3xl">
                            {["Weekdays", "Weekends", "Morning", "Evening", "Afternoon"].map((time, i) => (
                                <label key={i} className="cursor-pointer min-w-[130px]">
                                    <input
                                        type="checkbox"
                                        className="peer hidden"
                                        checked={selectedPreferences.includes(time)}
                                        onChange={() => handlePreferenceToggle(time)}
                                    />
                                    <div className="text-center py-4 px-6 border border-white/10 rounded-lg bg-white/[0.03] text-slate-500 font-mono text-[9px] font-black uppercase tracking-[0.3em] transition-all duration-300 hover:bg-white/[0.08] hover:text-white peer-checked:border-primary peer-checked:bg-primary/20 peer-checked:text-white peer-checked:shadow-[0_0_20px_rgba(0,174,239,0.1)]">
                                        {time}
                                    </div>
                                </label>
                            ))}
                        </div>
                    </div>

                    <div className="flex gap-4 pt-4">
                        <Button variant="ghost" type="button" onClick={() => setStep(1)} className="flex-1 py-4 uppercase font-bold tracking-widest text-sm border border-white/10 hover:bg-white/5 text-slate-400 hover:text-white">
                            <EditableText contentKey="contact.wizard.btn_back" />
                        </Button>
                        <Button
                            type="button"
                            onClick={() => setStep(3)}
                            disabled={!formData.urgency}
                            className="flex-[2] py-4 uppercase font-bold tracking-widest text-sm hover:scale-[1.02] shadow-[0_0_20px_rgba(0,174,239,0.2)] disabled:opacity-50"
                        >
                            <EditableText contentKey="contact.wizard.btn_next_contact" /> <ArrowRight className="ml-2 size-5" />
                        </Button>
                    </div>
                </div>
            )}

            {/* Step 3: Frame-1 Fast Callback & $0 Estimate Form */}
            {step === 3 && (
                <div className="space-y-3.5">
                    {/* Live HST Office-Hours Priority Callback Pill (Voice-Only Landline Safe) */}
                    <div
                        className={`rounded-xl px-3 py-2 border text-[11px] font-mono flex flex-wrap items-center justify-between gap-1.5 ${
                            isOfficeClosedHst
                                ? 'bg-amber-500/10 border-amber-400/35 text-amber-200'
                                : 'bg-emerald-500/10 border-emerald-400/35 text-emerald-200'
                        }`}
                    >
                        <span className="font-bold">
                            {isOfficeClosedHst
                                ? closedSlotCopyHst
                                : 'Waipahu Desk Open • Fast Callback or Call (808) 488-1111 ($0 Deposit)'}
                        </span>
                        <span className="text-[10px] text-slate-300">
                            Voice-only line (no SMS) — form below is fastest
                        </span>
                    </div>

                    {/* Primary Above-the-Fold Inputs FIRST: Name + Phone (2 Fields Only Before Submit on Mobile!) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div className="space-y-1 group">
                            <label className="font-mono text-[10px] text-slate-300 uppercase tracking-wider font-bold group-hover:text-primary transition-colors">
                                Your Name <span className="text-primary">*</span>
                            </label>
                            <input
                                name="first_name"
                                value={formData.first_name}
                                onChange={handleChange}
                                className="w-full bg-slate-950/80 border border-white/20 rounded-xl focus:ring-1 focus:ring-primary focus:border-primary text-base sm:text-sm p-2.5 text-white placeholder-slate-500 transition-all hover:border-white/30"
                                type="text"
                                autoComplete="name"
                                placeholder="e.g. Keanu Akana"
                                required
                            />
                        </div>
                        <div className="space-y-1 group">
                            <label className="font-mono text-[10px] text-slate-300 uppercase tracking-wider font-bold group-hover:text-primary transition-colors">
                                Phone (808 or US Mobile) <span className="text-primary">*</span>
                            </label>
                            <input
                                name="phone"
                                value={formData.phone}
                                onChange={handleChange}
                                className="w-full bg-slate-950/80 border border-white/20 rounded-xl focus:ring-1 focus:ring-primary focus:border-primary text-base sm:text-sm p-2.5 text-white placeholder-slate-500 transition-all hover:border-white/30"
                                type="tel"
                                autoComplete="tel"
                                inputMode="tel"
                                placeholder="(808) 222-3456"
                                required
                            />
                        </div>
                    </div>

                    {/* Compact 2-Column Service Tap Grid (Fits Frame 1 on 375px Mobile) */}
                    <div className="bg-slate-950/75 border border-primary/25 rounded-xl p-2.5 space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-mono text-[10px] uppercase tracking-wider text-slate-300 font-bold">
                                1. Tap Service Needed ($0 Upfront):
                            </span>
                            <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-400 font-bold">
                                Zero Deposit
                            </span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                            <button
                                type="button"
                                onClick={() => {
                                    setSelectedServices(['Window AC Installation']);
                                    setFormData((prev) =>
                                        prev.user_notes.includes('In-Stock LG/GE')
                                            ? prev
                                            : {
                                                  ...prev,
                                                  user_notes: [
                                                      'Interested in bundling an in-stock Waipahu LG/GE Window AC ($395+) with installation',
                                                      prev.user_notes,
                                                  ]
                                                      .filter(Boolean)
                                                      .join(' — '),
                                              }
                                    );
                                }}
                                className={`px-2 py-2 rounded-lg text-[11px] font-header font-black uppercase tracking-wide border transition-all flex items-center justify-center gap-1 text-center ${
                                    selectedServices.includes('Window AC Installation') &&
                                    formData.user_notes.includes('In-Stock LG/GE')
                                        ? 'bg-emerald-400 text-slate-950 border-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.25)]'
                                        : 'bg-emerald-500/10 border-emerald-400/35 text-emerald-300 hover:bg-emerald-500/20'
                                }`}
                            >
                                <span className="truncate">Unit ($395+) + Install</span>
                            </button>
                            {services.map((service: string) => {
                                const isChecked = selectedServices.includes(service);
                                const shortLabel = service.includes('Deep Cleaning')
                                    ? 'AC Deep Cleaning'
                                    : service.includes('Clean-vs-Replace')
                                        ? 'Clean vs. Replace'
                                        : service.includes('Diagnosis')
                                            ? 'Repair / Diagnostic'
                                            : service.includes('26"') || service.includes('Wall')
                                                ? '26" Wall Sleeve'
                                                : service.includes('Pickup')
                                                    ? 'Waipahu Pickup Hold'
                                                    : 'Window AC Install';
                                return (
                                    <button
                                        key={service}
                                        type="button"
                                        onClick={() => handleServiceToggle(service)}
                                        className={`px-2 py-2 rounded-lg text-[11px] font-header font-bold uppercase tracking-wide border transition-all flex items-center justify-center gap-1 text-center ${
                                            isChecked
                                                ? 'bg-primary text-slate-950 border-primary shadow-[0_0_12px_rgba(0,174,239,0.25)]'
                                                : 'bg-white/[0.03] border-white/10 text-slate-300 hover:border-primary/40 hover:text-white'
                                        }`}
                                    >
                                        {isChecked && <Check className="size-3 stroke-[3] shrink-0" />}
                                        <span className="truncate">{shortLabel}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {errorMessage && (
                        <div role="alert" className="text-red-400 text-xs font-bold text-center bg-red-500/10 p-3 rounded-lg border border-red-500/25 space-y-1">
                            <div>{errorMessage}</div>
                            <div>
                                Call Waipahu Dispatch directly at{' '}
                                <a href="tel:8084881111" className="underline text-white hover:text-cyan-300">
                                    (808) 488-1111
                                </a>{' '}
                                for immediate assistance.
                            </div>
                        </div>
                    )}

                    {/* High-Contrast Emerald Primary Submit CTA in Mobile Frame 1 (Zero Wizard Detour) */}
                    <button
                        type="submit"
                        disabled={isSubmitting}
                        className="w-full py-3.5 lg:py-4 px-5 bg-gradient-to-r from-emerald-400 to-emerald-500 hover:from-emerald-300 hover:to-emerald-400 text-slate-950 text-xs lg:text-sm font-header font-black tracking-[0.16em] uppercase shadow-[0_0_28px_rgba(16,185,129,0.35)] transition-all rounded-xl flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                        <span>{isSubmitting ? 'Transmitting...' : 'Request $0 Free Estimate / Callback →'}</span>
                    </button>

                    {/* Single Consolidated Optional Details Drawer Below Submit */}
                    <details className="rounded-xl border border-cyan-500/25 bg-slate-950/60 p-3 text-xs">
                        <summary className="cursor-pointer font-mono text-[10px] uppercase tracking-wider text-cyan-300 hover:text-white font-bold select-none">
                            + Add Oahu Neighborhood, Timing, Window Notes or Email (Optional)
                        </summary>
                        <div className="space-y-3 pt-3 mt-2.5 border-t border-white/10">
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                                <div className="space-y-1">
                                    <label className="font-mono text-[10px] text-slate-400 uppercase tracking-wider font-bold">
                                        Oahu City / Town
                                    </label>
                                    <input
                                        name="oahu_neighborhood"
                                        value={formData.city}
                                        onChange={(e) => setFormData((prev) => ({ ...prev, city: e.target.value }))}
                                        className="w-full bg-slate-950/80 border border-white/15 rounded-xl focus:ring-1 focus:ring-primary focus:border-primary text-base sm:text-sm p-2.5 text-white placeholder-slate-500 transition-all"
                                        type="text"
                                        autoComplete="off"
                                        placeholder="Honolulu, Waipahu, Kailua..."
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="font-mono text-[10px] text-slate-400 uppercase tracking-wider font-bold">
                                        Model / Window Notes
                                    </label>
                                    <input
                                        name="user_notes"
                                        value={formData.user_notes}
                                        onChange={handleChange}
                                        type="text"
                                        className="w-full bg-slate-950/70 border border-white/15 rounded-xl focus:ring-1 focus:ring-primary focus:border-primary text-base sm:text-sm p-2.5 text-white placeholder-slate-500 transition-all"
                                        placeholder="Jalousie, slider, 26&quot; wall sleeve, or unit to hold..."
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="font-mono text-[10px] text-slate-400 uppercase tracking-wider font-bold">
                                        Email (Written Quote)
                                    </label>
                                    <input
                                        name="email"
                                        value={formData.email}
                                        onChange={handleChange}
                                        className="w-full bg-slate-950/70 border border-white/15 rounded-xl focus:ring-1 focus:ring-primary focus:border-primary text-base sm:text-sm p-2.5 text-white placeholder-slate-500 transition-all"
                                        type="email"
                                        autoComplete="email"
                                        inputMode="email"
                                        placeholder="name@email.com (optional)"
                                    />
                                </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400 font-bold mr-1">Timing:</span>
                                {["ASAP", "Within 30 days", "No rush, just shopping"].map((time) => (
                                    <button
                                        key={time}
                                        type="button"
                                        onClick={() => setFormData(prev => ({ ...prev, urgency: time }))}
                                        className={`px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold uppercase tracking-wider border transition-all ${
                                            formData.urgency === time
                                                ? 'bg-primary/20 border-primary text-cyan-300'
                                                : 'bg-white/[0.03] border-white/10 text-slate-400 hover:text-white'
                                        }`}
                                    >
                                        {time}
                                    </button>
                                ))}
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-2.5 border-t border-white/10">
                                <div className="space-y-1.5">
                                    <label className="font-mono text-[9px] text-slate-400 uppercase tracking-widest font-black">
                                        <EditableText contentKey="contact.wizard.field_last_name" />
                                    </label>
                                    <input
                                        name="last_name"
                                        value={formData.last_name}
                                        onChange={handleChange}
                                        className="w-full bg-transparent border border-white/10 rounded-lg focus:ring-1 focus:ring-primary focus:border-primary text-base p-2.5 text-white placeholder-slate-500"
                                        type="text"
                                        autoComplete="family-name"
                                        placeholder="Last Name (optional)"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <label className="font-mono text-[9px] text-slate-400 uppercase tracking-widest font-black">
                                        <EditableText contentKey="contact.wizard.field_address" />
                                    </label>
                                    <input
                                        name="address"
                                        value={formData.address}
                                        onChange={handleChange}
                                        className="w-full bg-transparent border border-white/10 rounded-lg focus:ring-1 focus:ring-primary focus:border-primary text-base p-2.5 text-white placeholder-slate-500"
                                        type="text"
                                        autoComplete="off"
                                        placeholder="Street address (optional for pickup/quote)"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <label className="font-mono text-[9px] text-slate-400 uppercase tracking-widest font-black">
                                        <EditableText contentKey="contact.wizard.field_zip" />
                                    </label>
                                    <input
                                        name="zip"
                                        value={formData.zip}
                                        onChange={handleChange}
                                        className="w-full bg-transparent border border-white/10 rounded-lg focus:ring-1 focus:ring-primary focus:border-primary text-base p-2.5 text-white placeholder-slate-500"
                                        type="text"
                                        autoComplete="postal-code"
                                        inputMode="numeric"
                                        placeholder="96815"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <label className="font-mono text-[9px] text-slate-400 uppercase tracking-widest font-black">
                                        <EditableText contentKey="contact.wizard.field_source" />
                                    </label>
                                    <select
                                        name="source"
                                        value={formData.source}
                                        onChange={handleChange}
                                        className="w-full bg-slate-900 border border-white/15 rounded-lg focus:ring-1 focus:ring-primary focus:border-primary text-base p-2.5 text-slate-200"
                                    >
                                        <option value="">Select a source (optional)</option>
                                        <option value="Google">Google</option>
                                        <option value="Social Media">Social Media</option>
                                        <option value="Referral">Referral</option>
                                        <option value="Other">Other</option>
                                    </select>
                                </div>
                            </div>
                        </div>
                    </details>

                    <div className="pt-4 text-center space-y-1 border-t border-white/5">
                        <div className="inline-flex items-center gap-2 text-emerald-400 font-mono text-xs font-bold uppercase tracking-wider">
                            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                            By Appointment First • Upfront Quotes
                        </div>
                        <p className="text-slate-400 text-[11px] leading-relaxed max-w-lg mx-auto">
                            $0 to request window assessments, custom jalousie/slider installations, or Window AC cleaning appointments. In-stock Waipahu LG &amp; GE Window ACs ($395–$1,200) ready for same-day pickup or $50 flat-rate Oahu delivery.
                        </p>
                    </div>
                </div>
            )}
        </form>
    );
}
