'use client';

import { DispatchWizard } from '@/components/DispatchWizard';
import { EditableText } from '@/components/EditableText';
import { ProtectedEmailLink } from '@/components/ProtectedEmailLink';
import { OahuEEATAuthorityBar } from '@/components/OahuEEATAuthorityBar';
import { WindowAcQuickShop } from '@/components/WindowAcQuickShop';
import { Suspense } from 'react';

export default function ContactPage() {
    return (
        <div className="bg-background-dark min-h-screen text-white selection:bg-primary selection:text-white pb-36 lg:pb-32">
            <main className="max-w-4xl mx-auto px-4 sm:px-6 pt-[92px] md:pt-[180px]">
                <div className="text-center mb-5 lg:mb-6">
                    <div className="inline-flex items-center gap-2.5 px-4 py-1.5 bg-primary/10 border border-primary/25 rounded-full text-primary font-mono text-[10px] font-black tracking-[0.25em] uppercase mb-3">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                        <EditableText contentKey="contact.badge" />
                    </div>
                    <h1 className="text-2xl sm:text-4xl lg:text-5xl font-header font-bold uppercase tracking-tight mb-2">
                        <EditableText contentKey="contact.title" />{' '}
                        <span className="text-primary italic font-black">
                            <EditableText contentKey="contact.title_highlight" />
                        </span>
                    </h1>
                    <p className="font-sans text-xs sm:text-sm text-slate-300 max-w-2xl mx-auto leading-relaxed">
                        $0 Free In-Home Estimates • Waipahu Door #203 Pickup Staging • Direct Oahu Dispatch:{' '}
                        <a href="tel:808-488-1111" className="text-cyan-300 font-bold hover:underline">(808) 488-1111</a>{' '}
                        or <ProtectedEmailLink className="text-primary font-bold hover:underline" eventLabel="Contact Banner Email" />
                    </p>
                </div>

                <div className="flex flex-col gap-6 lg:gap-8">
                    {/* Frame-1 Fast Callback & $0 Estimate Card */}
                    <div id="contact-dispatch-form" data-lead-capture="true" className="w-full scroll-mt-28 md:scroll-mt-[192px]">
                        <div className="bg-slate-900/75 border border-cyan-500/25 p-4 sm:p-6 lg:p-7 rounded-2xl shadow-[0_0_80px_rgba(0,0,0,0.55)] relative overflow-hidden backdrop-blur-md max-w-5xl mx-auto">
                            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[80%] h-[2px] bg-gradient-to-r from-transparent via-primary to-transparent"></div>

                            <div className="relative z-10">
                                <Suspense fallback={<div className="p-6 text-center text-primary font-mono text-[10px] uppercase tracking-widest animate-pulse">Loading Form...</div>}>
                                    <DispatchWizard />
                                </Suspense>
                            </div>
                        </div>
                    </div>

                    <WindowAcQuickShop
                        estimateHref="#contact-dispatch-form"
                        title="Want to Order a Replacement Unit Directly Online? ($395–$1,200)"
                        subheading="Skip the wait—order your factory-sealed LG Dual Inverter or GE 26-inch Built-In unit online for Free Waipahu Pickup by appointment or $50 flat-rate Oahu delivery."
                    />

                    {/* Contact & Warehouse Pickup FAQs */}
                    <section id="contact-faqs" className="scroll-mt-28 md:scroll-mt-48 p-6 sm:p-8 rounded-3xl bg-white/[0.02] border border-white/10 space-y-4">
                        <h2 className="text-xl sm:text-2xl font-header font-black uppercase tracking-wider text-white">
                            Contact, Appointments &amp; Waipahu Warehouse FAQs
                        </h2>
                        <div className="space-y-3 text-sm text-slate-300">
                            <details open className="p-4 rounded-2xl bg-slate-950/70 border border-white/10">
                                <summary className="font-header font-bold text-white cursor-pointer">
                                    {"Where is Affordable Home A/C's Waipahu warehouse located?"}
                                </summary>
                                <p className="mt-2 text-slate-300 leading-relaxed text-xs sm:text-sm">
                                    Our Oahu warehouse is located at 94-150 Leoleo St. #203, Waipahu, HI 96797. Warehouse pickup and showroom consultations are by appointment so we can have your unit staged and ready—call (808) 488-1111 or request an appointment online.
                                </p>
                            </details>
                            <details className="p-4 rounded-2xl bg-slate-950/70 border border-white/10">
                                <summary className="font-header font-bold text-white cursor-pointer">
                                    Do I have to pay anything upfront to request a Window AC installation or cleaning estimate?
                                </summary>
                                <p className="mt-2 text-slate-300 leading-relaxed text-xs sm:text-sm">
                                    No! Affordable Home A/C operates strictly By Appointment First with $0 upfront payment barriers. Submit your appointment request online or call (808) 488-1111 and our dispatch team will confirm your visit directly.
                                </p>
                            </details>
                            <details className="p-4 rounded-2xl bg-slate-950/70 border border-white/10">
                                <summary className="font-header font-bold text-white cursor-pointer">
                                    Which Oahu neighborhoods do you serve for Window AC installation and cleaning?
                                </summary>
                                <p className="mt-2 text-slate-300 leading-relaxed text-xs sm:text-sm">
                                    Our insured Oahu cooling specialists serve all 22 Oahu communities—including Honolulu, Waikiki, Pearl City, Waipahu, Kapolei, Ewa Beach, Aiea, Mililani, Kailua, Kaneohe, and Hawaii Kai—with protective floor drop cloths and custom jalousie or 26-inch wall sleeve fitting.
                                </p>
                            </details>
                        </div>
                    </section>

                    <OahuEEATAuthorityBar topicTitle="Oahu Window AC Service, Installation & Warehouse Pickup Dispatch — Oahu Technical & Buying Guide" />
                </div>


            </main>


        </div>
    );
}
