'use client';

import React from 'react';
import Link from 'next/link';
import { sendGAEvent } from '@next/third-parties/google';
import { Store, Sparkles, Fan, RotateCcw, Wrench } from 'lucide-react';
import { trackFunnelEvent } from '@/lib/tracking';
import { focusTopmostLeadCaptureForm } from '@/lib/lead-scroll';

interface LocalServiceFunnelProps {
    city: string;
}

export default function LocalServiceFunnel({ city }: LocalServiceFunnelProps) {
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
                                        onClick={() => {
                                            fireAnalytics(service.gaCategory);
                                            if (service.inlineTargetId === 'quick-estimate') {
                                                if (
                                                    focusTopmostLeadCaptureForm({
                                                        prefill: {
                                                            service: service.prefillService || undefined,
                                                            city,
                                                        },
                                                    })
                                                ) {
                                                    return;
                                                }
                                            }
                                            const el = document.getElementById(service.inlineTargetId);
                                            if (el) {
                                                el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                                                window.setTimeout(() => {
                                                    el.querySelector<HTMLInputElement>('input[name="name"], input[name="full_name"], input[type="text"]:not([tabindex="-1"])')?.focus({ preventScroll: true });
                                                }, 450);
                                            } else {
                                                window.location.href = service.route;
                                            }
                                        }}
                                        aria-label={`${service.inlineCtaText} — ${service.ariaLabel}`}
                                        className="w-full py-3 px-4 rounded-xl bg-[#00E5FF]/15 hover:bg-[#00E5FF] border border-[#00E5FF]/40 text-[#00E5FF] hover:text-slate-950 font-header font-black text-xs uppercase tracking-wider transition-all flex justify-center items-center gap-2"
                                    >
                                        <span>{service.inlineCtaText}</span>
                                    </button>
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
