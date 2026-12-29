'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { 
    Warehouse, 
    Clock, 
    MapPin, 
    ShieldCheck, 
    ArrowRight, 
    CheckCircle2, 
    Truck, 
    ChevronDown, 
    Sparkles, 
    Phone,
    Car,
    FileText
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
        q: "Where is the Affordable Home AC warehouse located?",
        a: "Our central Oahu warehouse is located at 94-150 Leoleo St. #203, Waipahu, HI 96797. We are easily accessible from H-1 and Farrington Highway, making pickups quick and convenient from Pearl City, Kapolei, Ewa Beach, and Honolulu."
    },
    {
        q: "How does warehouse pickup work?",
        a: "Browse our online Shop and purchase your unit with zero hassle. Select 'Waipahu Warehouse Pickup' at checkout. Our dispatch team will immediately coordinate an appointment window so your unit is pulled, inspected, and ready the moment you pull up."
    },
    {
        q: "Will an 8,000 or 12,000 BTU window AC fit in my car?",
        a: "Yes! 6,000 to 12,000 BTU units easily fit into the trunk or back seat of a standard sedan or compact SUV. 18,000 and 23,500 BTU units fit comfortably in an SUV, minivan, or truck bed."
    },
    {
        q: "Do warehouse pickup orders receive the $45 Hawaii Energy rebate form?",
        a: "Yes! For all qualifying ENERGY STAR inverter purchases, our warehouse coordinator hands you the official pre-approved $45 Hawaii Energy rebate application form PDF along with your itemized receipt upon pickup."
    }
];

export default function WindowAcWarehousePickupPage() {
    const [openFaq, setOpenFaq] = useState<number | null>(0);

    return (
        <main className="bg-[#0a0e14] text-white min-h-screen selection:bg-primary selection:text-white pt-[92px] md:pt-[180px] pb-36 lg:pb-24">
            <div className="max-w-5xl mx-auto px-4 sm:px-6">
                
                <div className="mb-6">
                    <Breadcrumb items={[{ name: 'Waipahu Warehouse Pickup' }]} />
                </div>

                {/* Hero */}
                <section className="text-center mb-12 sm:mb-16">
                    <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 border border-primary/30 text-primary font-mono text-[11px] font-bold uppercase tracking-wider mb-6">
                        <Warehouse className="size-3.5" />
                        <span>Central Oahu Headquarters &bull; 94-150 Leoleo St #203</span>
                    </div>

                    <h1 className="text-3xl sm:text-5xl lg:text-6xl font-header font-black uppercase tracking-tight text-white mb-6 leading-tight">
                        Window AC Warehouse Pickup <span className="text-primary italic">Waipahu Oahu</span>
                    </h1>

                    <p className="max-w-3xl mx-auto text-slate-300 text-sm sm:text-base leading-relaxed mb-8">
                        Skip mainland shipping delays and avoid crowded big-box store lines. Order your in-stock LG Dual Inverter or GE 26&quot; Built-In Window AC online ($395–$1,200) for free 5-minute staged loading at Door #203 of our central Waipahu warehouse.
                    </p>

                    <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4">
                        <a
                            href="#in-stock-waipahu-models"
                            className="w-full sm:w-auto px-7 py-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-header font-black text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-all shadow-lg shadow-emerald-500/20 hover:scale-[1.02]"
                        >
                            Order Online for Free Pickup &darr;
                        </a>
                        <a
                            href="#quick-estimate"
                            className="w-full sm:w-auto px-6 py-4 rounded-xl bg-primary/15 hover:bg-primary/25 border border-primary/40 text-cyan-300 font-header font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-all"
                        >
                            <span>Request $0 Install Estimate &darr;</span>
                        </a>
                        <TrackedPhoneLink
                            phone="8084881111"
                            display="Call Door #203: (808) 488-1111"
                            eventLabel="Warehouse Pickup Call"
                            className="w-full sm:w-auto px-6 py-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-header font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-all"
                        />
                    </div>
                    <details className="mt-4 max-w-2xl mx-auto rounded-2xl bg-slate-900/85 border border-emerald-500/30 text-left overflow-hidden shadow-lg">
                        <summary className="cursor-pointer list-none px-4 py-2.5 flex items-center justify-between gap-2 text-xs font-header font-bold uppercase tracking-wider text-emerald-300 hover:text-white transition-colors">
                            <span>⚡ Hold a Unit at Door #203 Waipahu ($0) or Ask Vehicle Fit (Name + Phone)</span>
                            <span className="font-mono text-[11px] text-cyan-300 shrink-0">Open &darr;</span>
                        </summary>
                        <div className="px-3 pb-3 pt-1 border-t border-white/10">
                            <QuickEstimateCapture
                                id="pickup-hero-callback"
                                compact
                                defaultService="Waipahu Warehouse Pickup Inquiry"
                                heading="Request $0 Door #203 Waipahu Pickup Hold or Install Estimate"
                                subheading="By Appointment First • Enter your name & phone — our Waipahu coordinator confirms live shelf stock & 5-min staging."
                                contextLabel="Warehouse Pickup Hero Callback"
                            />
                        </div>
                    </details>
                </section>

                {/* Immediate Above-the-Fold Online Pickup Quick-Shop */}
                <WindowAcQuickShop
                    title="In-Stock Waipahu Window ACs — Order Online for Free Pickup ($395–$1,200)"
                    subheading="Factory-sealed LG & GE units in stock at 94-150 Leoleo St. #203, Waipahu. Pay online in 1 tap — same-day Mon–Fri pickup by appointment (evening/weekend orders lock stock for 8:00 AM HST next-business-morning callback & 5-min loading)."
                />

                {/* Semantic Vehicle Trunk / SUV Fit & Box Weight Table */}
                <section id="waipahu-vehicle-fit-guide" className="scroll-mt-28 md:scroll-mt-48 mb-16 rounded-3xl bg-slate-900/80 border border-white/10 p-6 sm:p-8">
                    <span className="font-mono text-[10px] text-emerald-400 uppercase tracking-[0.28em] font-bold block mb-2">
                        DOOR #203 VEHICLE LOADING MATRIX
                    </span>
                    <h2 className="text-2xl sm:text-3xl font-header font-black uppercase text-white tracking-tight mb-3">
                        Will My Window AC Fit in My Car or SUV?
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-300 leading-relaxed mb-5">
                        Every pickup order at 94-150 Leoleo St. #203 includes free team loading with protective cardboard cushioning. Use our boxed dimensions &amp; weight chart below before arriving:
                    </p>
                    <div className="overflow-x-auto rounded-2xl border border-white/10 bg-slate-950/90">
                        <table className="w-full text-left border-collapse text-xs">
                            <caption className="sr-only">Waipahu Warehouse Pickup Box Weight and Vehicle Fit Guide</caption>
                            <thead>
                                <tr className="border-b border-white/10 bg-white/[0.04] font-mono text-[10px] uppercase tracking-wider text-slate-400">
                                    <th scope="col" className="py-3 px-4">Capacity Class</th>
                                    <th scope="col" className="py-3 px-4">Boxed Weight</th>
                                    <th scope="col" className="py-3 px-4">Recommended Vehicle</th>
                                    <th scope="col" className="py-3 px-4">Transport Position</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5 text-slate-200">
                                <tr className="bg-emerald-500/[0.05]">
                                    <th scope="row" className="py-3 px-4 font-bold text-white whitespace-nowrap">6,000 – 10,000 BTU (115V)</th>
                                    <td className="py-3 px-4 font-mono text-cyan-300">55 – 68 lbs</td>
                                    <td className="py-3 px-4">Standard Sedan Trunk, Backseat, Hatchback, or SUV</td>
                                    <td className="py-3 px-4 text-emerald-300 font-semibold">Upright (Factory Box Arrows Up)</td>
                                </tr>
                                <tr>
                                    <th scope="row" className="py-3 px-4 font-bold text-white whitespace-nowrap">12,000 – 14,000 BTU (115V)</th>
                                    <td className="py-3 px-4 font-mono text-cyan-300">82 – 98 lbs</td>
                                    <td className="py-3 px-4">Compact SUV, Crossover, Hatchback, or Sedan Backseat</td>
                                    <td className="py-3 px-4 text-emerald-300 font-semibold">Upright (Team 2-Person Load)</td>
                                </tr>
                                <tr className="bg-white/[0.02]">
                                    <th scope="row" className="py-3 px-4 font-bold text-white whitespace-nowrap">18,000 – 23,500 BTU (230V)</th>
                                    <td className="py-3 px-4 font-mono text-cyan-300">118 – 136 lbs</td>
                                    <td className="py-3 px-4">SUV Cargo Bay, Minivan, or Pickup Truck Bed</td>
                                    <td className="py-3 px-4 text-emerald-300 font-semibold">Strictly Upright (Compressor Oil Safe)</td>
                                </tr>
                                <tr>
                                    <th scope="row" className="py-3 px-4 font-bold text-white whitespace-nowrap">GE 26&quot; Built-In &amp; RAB26A Sleeve</th>
                                    <td className="py-3 px-4 font-mono text-cyan-300">24 – 86 lbs</td>
                                    <td className="py-3 px-4">Compact SUV, Hatchback, Truck Bed, or Full-Size Backseat</td>
                                    <td className="py-3 px-4 text-emerald-300 font-semibold">Upright / Flat Sleeve Box</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </section>

                {/* Benefits Matrix */}
                <section className="mb-16 grid grid-cols-1 md:grid-cols-3 gap-6 font-mono text-xs">
                    <div className="p-6 rounded-3xl bg-surface-dark border border-white/10 space-y-3">
                        <Clock className="size-8 text-primary" />
                        <h3 className="font-header font-bold text-lg text-white uppercase">Fast Pickup by Appointment</h3>
                        <p className="text-slate-300 font-sans text-xs leading-relaxed">
                            Order online and schedule your pickup. Your unit is inspected, verified, and staged so you are loaded and on your way in minutes.
                        </p>
                    </div>

                    <div className="p-6 rounded-3xl bg-surface-dark border border-white/10 space-y-3">
                        <ShieldCheck className="size-8 text-emerald-400" />
                        <h3 className="font-header font-bold text-lg text-white uppercase">Factory Inspected Stock</h3>
                        <p className="text-slate-300 font-sans text-xs leading-relaxed">
                            Every box is verified by our Oahu cooling technicians for zero shipping damage, correct voltage, and authentic manufacturer warranty papers.
                        </p>
                    </div>

                    <div className="p-6 rounded-3xl bg-surface-dark border border-white/10 space-y-3">
                        <Car className="size-8 text-primary" />
                        <h3 className="font-header font-bold text-lg text-white uppercase">Loading Assistance Included</h3>
                        <p className="text-slate-300 font-sans text-xs leading-relaxed">
                            Our team helps you carefully load the unit into your trunk, back seat, or truck bed with protective cardboard cushioning.
                        </p>
                    </div>
                </section>

                {/* Location & Map Reassurance */}
                <section className="mb-16 p-8 rounded-3xl bg-slate-900/80 border border-white/10">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
                        <div className="space-y-4">
                            <span className="font-mono text-[10px] text-primary uppercase tracking-[0.3em] font-bold block">
                                EASY HIGHWAY ACCESS
                            </span>
                            <h2 className="text-2xl sm:text-3xl font-header font-black uppercase text-white tracking-tight">
                                Centrally Located in Waipahu
                            </h2>
                            <div className="space-y-2 text-xs text-slate-300 font-sans leading-relaxed">
                                <p><strong>Address:</strong> 94-150 Leoleo St. #203, Waipahu, HI 96797</p>
                                <p><strong>Hours:</strong> Mon–Fri 8:00 AM – 5:00 PM HST &bull; Sat By Appointment</p>
                                <p><strong>Drive Times:</strong> 10 mins from Pearl City &bull; 12 mins from Kapolei &bull; 15 mins from Ewa Beach &bull; 20 mins from Downtown Honolulu</p>
                            </div>
                            <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 text-[11px] font-mono text-emerald-400">
                                Prefer Delivery? Flat $50 residential delivery across Honolulu, Waipahu, Kapolei, Ewa Beach, Mililani, Pearl City, Aiea, Kailua, Kaneohe, and Hawaii Kai (free Waipahu pickup serves all 22 Oahu communities).
                            </div>
                        </div>

                        <div className="p-6 rounded-2xl bg-white/[0.02] border border-white/5 text-center space-y-3">
                            <MapPin className="size-12 text-primary mx-auto" />
                            <h3 className="font-header font-bold text-lg uppercase text-white">Need Directions?</h3>
                            <p className="text-xs text-slate-300">
                                Call our warehouse coordinator if you need assistance locating our facility or coordinating appointment timing.
                            </p>
                            <TrackedPhoneLink 
                                phone="8084881111"
                                display="(808) 488-1111"
                                eventLabel="Warehouse Directions Call"
                                className="inline-flex px-6 py-3 rounded-xl bg-primary text-slate-950 font-header font-bold text-xs uppercase tracking-wider"
                            />
                        </div>
                    </div>
                </section>

                <QuickEstimateCapture
                    compact
                    defaultService='Waipahu Warehouse Pickup Inquiry'
                    heading='Need Same-Day Pickup Staging or Home Installation? ($0 Free Estimate)'
                    contextLabel='Service Hub: Waipahu Warehouse Pickup'
                />

                {/* FAQs */}
                <section className="mb-16">
                    <div className="text-center mb-8">
                        <h2 className="text-2xl sm:text-3xl font-header font-black uppercase text-white tracking-tight">
                            Warehouse Pickup FAQs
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

                <OahuEEATAuthorityBar topicTitle="Waipahu Warehouse Pickup — Oahu Technical & Buying Guide" />

                <ReviewsPavilion 
                    variant="marquee" 
                    title="Waipahu Warehouse Pickup Reviews"
                    subtitle="Local homeowners who picked up their units same-day"
                    limit={6}
                />

                <BackToTop />
            </div>
        </main>
    );
}
