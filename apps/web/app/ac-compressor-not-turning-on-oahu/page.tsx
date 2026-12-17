'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { 
    Cpu, 
    ShieldCheck, 
    ArrowRight, 
    CheckCircle2, 
    ChevronDown, 
    AlertTriangle,
    Zap,
    Gauge,
    Wrench,
    Flame,
    Phone
} from 'lucide-react';
import { Breadcrumb } from '@/components/Breadcrumb';
import { BackToTop } from '@/components/BackToTop';
import { TrackedPhoneLink } from '@/components/TrackedPhoneLink';
import { ReviewsPavilion } from '@/components/ReviewsPavilion';
import { WindowAcQuickShop } from '@/components/WindowAcQuickShop';

import { OahuEEATAuthorityBar } from '@/components/OahuEEATAuthorityBar';
import { QuickEstimateCapture } from '@/components/QuickEstimateCapture';

const FAQS = [
    {
        q: "Why is my blower fan running but the window AC compressor won't kick on?",
        a: "The interior blower fan and the sealed rotary compressor operate on separate electrical control relays. Common reasons the compressor fails to start include a blown dual-run capacitor, pitted power relay contacts, an inverter power module (IPM) error, or a thermal overload cutoff."
    },
    {
        q: "Can a bad capacitor cause the compressor to hum and buzz without starting?",
        a: "Yes. A degraded capacitor cannot deliver the microfarad phase-shift boost needed to overcome locked rotor inertia. The compressor will hum for 5-10 seconds, overheat, and trip its internal thermal overload switch."
    },
    {
        q: "Should I turn off the system if the compressor isn't running?",
        a: "Yes, shut off the cooling mode immediately. If the thermostat calls for cooling while the compressor is locked or repeatedly buzzing, it can burn out compressor motor windings or damage the control board."
    },
    {
        q: "What does your on-site window AC evaluation cover?",
        a: "Our technician performs on-site electrical multi-meter testing of the capacitor, control relay, circuit board, wiring harness, and compressor terminal resistance (ohms) to pinpoint the exact failure point."
    }
];

const COMPRESSOR_FAILURES = [
    {
        title: "Blown or Bulged Run Capacitor",
        desc: "Hawaii's ambient heat degrades oil-filled capacitors. If capacitance drops below ±10% of rated microfarads, the motor hums but cannot start."
    },
    {
        title: "Burnt or Pitted Power Relay Contacts",
        desc: "Geckos and ants crawling into control board relays or natural electrical arcing causes pitted contact points that block high-voltage power."
    },
    {
        title: "DC Inverter IPM Board Fault",
        desc: "On inverter window ACs, the main inverter circuit board converts AC to DC power. Voltage spikes or marine salt corrosion can short the power transistors."
    },
    {
        title: "Thermal Overload Tripped",
        desc: "Clogged condenser coils prevent heat rejection, causing compressor temperatures to exceed 220°F and tripping the internal thermal snap-switch."
    }
];

export default function CompressorNotTurningOnPage() {
    const [openFaq, setOpenFaq] = useState<number | null>(0);

    return (
        <main className="bg-[#0a0e14] text-white min-h-screen selection:bg-primary selection:text-white pt-[92px] md:pt-[180px] pb-36 lg:pb-24">
            <div className="max-w-5xl mx-auto px-4 sm:px-6">
                
                <div className="mb-6">
                    <Breadcrumb items={[{ name: 'AC Compressor Not Turning On' }]} />
                </div>

                {/* Hero */}
                <section className="text-center mb-12 sm:mb-16">
                    <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-rose-500/10 border border-rose-500/30 text-rose-400 font-mono text-[11px] font-bold uppercase tracking-wider mb-6">
                        <AlertTriangle className="size-3.5" />
                        <span>Fan Running But No Cooling &bull; $0 Clean-vs-Replace Assessment</span>
                    </div>

                    <h1 className="text-3xl sm:text-5xl lg:text-6xl font-header font-black uppercase tracking-tight text-white mb-6 leading-tight">
                        AC Compressor Not Turning On? <span className="text-primary italic">Oahu Diagnostic & Repair</span>
                    </h1>

                    <p className="max-w-3xl mx-auto text-slate-300 text-sm sm:text-base leading-relaxed mb-8">
                        If your indoor vents are blowing warm, room-temperature air while the compressor sits silent or hums loudly, your compressor has failed to start. Our technicians diagnose electrical capacitors, relays, and inverter boards starting with a transparent <span className="text-white font-bold">$0 Free In-Home Estimate (By Appointment First)</span>.
                    </p>

                    <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                        <a href="#quick-estimate" className="w-full sm:w-auto px-8 py-4 rounded-xl bg-primary text-slate-950 font-header font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 hover:bg-cyan-300 transition-all shadow-lg shadow-primary/20 hover:scale-[1.02]">
                            Schedule $0 Assessment / Service Call
                            <ArrowRight className="size-4" />
                        </a>
                        <a href="#in-stock-waipahu-models" className="w-full sm:w-auto px-6 py-4 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-emerald-300 font-header font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-all">
                            <span>In-Stock $395+ New AC Swaps &darr;</span>
                        </a>
                        <TrackedPhoneLink 
                            phone="8084881111"
                            display="Rapid Triage Desk: (808) 488-1111"
                            eventLabel="Compressor Triage Call"
                            className="w-full sm:w-auto px-8 py-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-header font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-all"
                        />
                    </div>
                </section>

                {/* Common Failure Causes Grid */}
                <section className="mb-16">
                    <div className="text-center mb-10">
                        <span className="font-mono text-xs text-primary uppercase font-bold tracking-wider block mb-2">FIELD DIAGNOSTIC CHECKS</span>
                        <h2 className="text-2xl sm:text-4xl font-header font-black uppercase text-white tracking-tight">
                            Why AC Compressors Fail to Start
                        </h2>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {COMPRESSOR_FAILURES.map((item, idx) => (
                            <div key={idx} className="p-6 rounded-2xl bg-surface-dark border border-white/10 hover:border-rose-500/40 transition-all space-y-3">
                                <div className="flex items-center gap-3">
                                    <div className="size-8 rounded-lg bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400 font-bold text-xs">
                                        0{idx + 1}
                                    </div>
                                    <h3 className="font-header font-bold text-base uppercase text-white">{item.title}</h3>
                                </div>
                                <p className="text-xs text-slate-300 font-sans leading-relaxed">{item.desc}</p>
                            </div>
                        ))}
                    </div>
                </section>

                {/* Pricing & Honest Assessment */}
                <section className="mb-16 p-8 rounded-3xl bg-slate-900/80 border border-white/10">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
                        <div className="space-y-4">
                            <span className="font-mono text-[10px] text-primary uppercase tracking-[0.3em] font-bold block">
                                ACCURATE ELECTRICAL TESTING
                            </span>
                            <h2 className="text-2xl sm:text-3xl font-header font-black uppercase text-white tracking-tight">
                                Honest Testing Before Condemning Equipment
                            </h2>
                            <p className="text-xs sm:text-sm text-slate-300 font-sans leading-relaxed">
                                Many homeowners are told they need an expensive replacement when only a simple $35 capacitor or burnt terminal wire has failed. We test every electrical component with precision digital multi-meters before recommending replacement.
                            </p>
                            <p className="text-xs sm:text-sm text-slate-300 font-sans leading-relaxed">
                                If the compressor motor itself has seized, we provide direct warehouse replacement options with zero pressure.
                            </p>
                        </div>

                        <div className="p-6 rounded-2xl bg-white/[0.02] border border-white/5 space-y-4">
                            <div className="flex items-center justify-between border-b border-white/10 pb-3">
                                <span className="text-xs text-slate-300">Diagnostic Troubleshooting</span>
                                <span className="font-header font-bold text-lg text-primary">By Appointment ($0 Estimate)</span>
                            </div>
                            <div className="flex items-center justify-between border-b border-white/10 pb-3">
                                <span className="text-xs text-slate-300">Replacement Window AC Estimate</span>
                                <span className="font-header font-bold text-xs text-emerald-400">$0 Free In-Home</span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-xs text-slate-300">Waipahu Warehouse Stock</span>
                                <span className="font-header font-bold text-xs text-white">LG &amp; GE ($395–$1,200)</span>
                            </div>
                        </div>
                    </div>
                </section>


                <QuickEstimateCapture
                    defaultService='Window AC Clean-vs-Replace Assessment'
                    heading='Request a $0 Compressor Diagnosis or New AC Swap Estimate'
                    contextLabel='Symptom: Compressor Not Turning On'
                />

                <WindowAcQuickShop
                    title="Old AC Beyond Repair? Order an In-Stock Replacement Today ($395–$1,200)"
                    subheading="Skip expensive compressor or sealed-system repairs on older window units. Order a brand-new factory-sealed LG or GE Window AC online for free Waipahu pickup or $50 flat Oahu delivery."
                />
                {/* FAQs */}
                <section className="mb-16">
                    <div className="text-center mb-8">
                        <h2 className="text-2xl sm:text-3xl font-header font-black uppercase text-white tracking-tight">
                            Compressor Troubleshooting FAQs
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



                <OahuEEATAuthorityBar topicTitle="AC Compressor Not Turning On — Oahu Technical & Buying Guide" />

                <ReviewsPavilion 
                    variant="marquee" 
                    title="Repair Customer Reviews"
                    subtitle="Fast, honest cooling restored across Oahu"
                    limit={6}
                />

                <BackToTop />
            </div>
        </main>
    );
}
