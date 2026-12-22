'use client';

import Link from 'next/link';
import { ShieldCheck, ShoppingBag, Calculator, ClipboardList, Warehouse } from 'lucide-react';
import { useLiveInventorySummary } from '@/lib/use-live-inventory';
import { focusTopmostLeadCaptureForm } from '@/lib/lead-scroll';
import { trackFunnelEvent } from '@/lib/tracking';

export function QuickJumpBanner() {
    const { minPrice } = useLiveInventorySummary();

    const handleScroll = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
        e.preventDefault();
        if (id === 'quick-estimate' && focusTopmostLeadCaptureForm({ explicitId: 'quick-estimate' })) {
            return;
        }
        const element = document.getElementById(id);
        if (element) {
            element.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    };

    return (
        <div className="relative z-25 w-full bg-slate-900/95 backdrop-blur-md border-y border-cyan-500/30 py-2 sm:py-3 shadow-[0_10px_30px_rgba(0,174,239,0.15)]">
            <div className="max-w-7xl mx-auto px-3 sm:px-6 space-y-1.5 sm:space-y-2">
                <div className="hidden sm:flex flex-wrap items-center justify-center gap-2 text-center text-xs">
                    <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-mono text-[10px] font-bold uppercase tracking-wider">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                        Free Estimates ($0 Upfront) • LG &amp; GE Window AC &amp; Cleaning Specialists
                    </span>
                    <span className="text-slate-300 font-sans text-[11px]">
                        Call Office: <a href="tel:808-488-1111" onClick={() => trackFunnelEvent('click_to_call', { location: 'homepage_quick_jump_banner', phone_number: '808-488-1111' })} className="text-cyan-400 font-bold hover:underline">(808) 488-1111</a> or <a href="#quick-estimate" onClick={(e) => handleScroll(e, 'quick-estimate')} className="text-primary hover:underline font-bold cursor-pointer">Request $0 Estimate</a>
                    </span>
                </div>
                <div className="flex flex-col md:flex-row items-center justify-center gap-2 md:gap-6 sm:pt-1 sm:border-t sm:border-white/5">
                    <span className="hidden md:flex text-[10px] md:text-xs font-mono uppercase tracking-[0.25em] text-cyan-400 font-bold items-center gap-1.5 shrink-0">
                        <span className="h-2 w-2 rounded-full bg-cyan-400 animate-ping"></span>
                        Quick Pathways:
                    </span>
                    
                    <div className="flex overflow-x-auto scrollbar-none no-scrollbar sm:flex-wrap items-center sm:justify-center gap-1.5 sm:gap-2 md:gap-4 lg:gap-6 w-full sm:w-auto">
                        <a 
                            href="#in-stock-waipahu-models" 
                            onClick={(e) => handleScroll(e, 'in-stock-waipahu-models')}
                            className="group shrink-0 flex items-center justify-center gap-1.5 sm:gap-2 text-white hover:text-cyan-400 font-header font-bold text-[11px] sm:text-sm md:text-base uppercase tracking-wider transition-colors min-h-[38px] sm:min-h-[42px] px-2.5 sm:px-3 py-1.5 rounded-lg bg-slate-800/50 sm:bg-transparent border border-white/10 sm:border-transparent cursor-pointer"
                        >
                            <Warehouse className="size-3.5 sm:size-4 text-emerald-400 group-hover:scale-110 transition-transform" />
                            <span>In-Stock Units</span>
                            <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-mono text-[9px] font-bold">
                                ${minPrice}+
                            </span>
                        </a>

                        <Link 
                            href="/shop" 
                            prefetch={false}
                            className="group shrink-0 flex items-center justify-center gap-1.5 sm:gap-2 text-white hover:text-cyan-400 font-header font-bold text-[11px] sm:text-sm md:text-base uppercase tracking-wider transition-colors min-h-[38px] sm:min-h-[42px] px-2.5 sm:px-3 py-1.5 rounded-lg bg-slate-800/50 sm:bg-transparent border border-white/10 sm:border-transparent"
                        >
                            <ShoppingBag className="size-3.5 sm:size-4 text-cyan-500 group-hover:scale-110 transition-transform" />
                            <span>Full Shop Catalog</span>
                        </Link>

                        <a 
                            href="#services" 
                            onClick={(e) => handleScroll(e, 'services')}
                            className="group shrink-0 flex items-center justify-center gap-1.5 sm:gap-2 text-white hover:text-cyan-400 font-header font-bold text-[11px] sm:text-sm md:text-base uppercase tracking-wider transition-colors min-h-[38px] sm:min-h-[42px] px-2.5 sm:px-3 py-1.5 rounded-lg bg-slate-800/50 sm:bg-transparent border border-white/10 sm:border-transparent cursor-pointer"
                        >
                            <ShieldCheck className="size-3.5 sm:size-4 text-cyan-500 group-hover:scale-110 transition-transform" />
                            <span>Our Services</span>
                        </a>

                        <Link 
                            href="/sizing" 
                            prefetch={false}
                            className="group shrink-0 flex items-center justify-center gap-1.5 sm:gap-2 text-white hover:text-cyan-400 font-header font-bold text-[11px] sm:text-sm md:text-base uppercase tracking-wider transition-colors min-h-[38px] sm:min-h-[42px] px-2.5 sm:px-3 py-1.5 rounded-lg bg-slate-800/50 sm:bg-transparent border border-white/10 sm:border-transparent"
                        >
                            <Calculator className="size-3.5 sm:size-4 text-cyan-500 group-hover:scale-110 transition-transform" />
                            <span>BTU Calculator</span>
                        </Link>

                        <a 
                            href="#quick-estimate" 
                            onClick={(e) => handleScroll(e, 'quick-estimate')}
                            className="group shrink-0 flex items-center justify-center gap-1.5 sm:gap-2 text-white hover:text-cyan-400 font-header font-bold text-[11px] sm:text-sm md:text-base uppercase tracking-wider transition-colors min-h-[38px] sm:min-h-[42px] px-2.5 sm:px-3 py-1.5 rounded-lg bg-slate-800/50 sm:bg-transparent border border-white/10 sm:border-transparent cursor-pointer"
                        >
                            <ClipboardList className="size-3.5 sm:size-4 text-emerald-400 group-hover:scale-110 transition-transform" />
                            <span>$0 Free Estimate</span>
                        </a>
                    </div>
                </div>
            </div>
        </div>
    );
}
