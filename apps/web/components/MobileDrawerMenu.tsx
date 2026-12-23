'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ProtectedEmailLink } from './ProtectedEmailLink';
import { useEffect, useMemo, useState } from 'react';
import { useContent } from '../lib/context/ContentContext';
import { X, Phone, Store, Calendar, Sparkles, Wrench, Compass, ShieldCheck, MapPin, Mail, Star, Search, ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { sendGAEvent } from '@next/third-parties/google';
import { useLiveInventorySummary } from '@/lib/use-live-inventory';
import { trackFunnelEvent } from '@/lib/tracking';
import { focusTopmostLeadCaptureForm } from '@/lib/lead-scroll';
import { searchQuickFind } from '@/lib/quick-find';

export default function MobileDrawerMenu({ isOpen, setIsOpen }: { isOpen: boolean, setIsOpen: (val: boolean) => void }) {
    const router = useRouter();
    const { content } = useContent();
    const { products: liveProducts, inStockAcCount, minPrice, maxPrice } = useLiveInventorySummary();
    const inStockLgCount = liveProducts.filter((p) => p.id <= 12 && p.stock > 0).length;
    const [drawerSearch, setDrawerSearch] = useState('');
    const drawerTypeahead = useMemo(
        () => searchQuickFind(drawerSearch, liveProducts),
        [drawerSearch, liveProducts]
    );

    // Lock body scroll and prevent pull-to-refresh ONLY when drawer is open (zero body style mutation on initial mount)
    useEffect(() => {
        if (!isOpen) return;
        document.body.style.overflow = 'hidden';
        document.body.style.touchAction = 'none';
        return () => {
            document.body.style.overflow = '';
            document.body.style.touchAction = '';
        };
    }, [isOpen]);

    // Close on Escape key
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && isOpen) setIsOpen(false);
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, setIsOpen]);

    const regions = content?.landing_legacy?.service_areas?.regions || [];
    const dynamicCities: string[] = [];
    regions.forEach((region: any) => {
        if (region.cities) {
            region.cities.forEach((city: any) => {
                dynamicCities.push(city.name);
            });
        }
    });

    const topCities = dynamicCities.length > 0 ? dynamicCities.slice(0, 8) : [
        'Waipahu', 'Honolulu', 'Pearl City', 'Aiea', 
        'Kapolei', 'Ewa Beach', 'Mililani', 'Kailua'
    ];

    const navSections = [
        {
            title: 'In-Stock Window ACs (Waipahu)',
            links: [
                { text: `Shop All ${inStockAcCount} In-Stock Window ACs`, href: '/shop', icon: Store, badge: `$${minPrice}–$${maxPrice.toLocaleString()}`, highlight: true },
                { text: `In-Stock LG Window ACs (${inStockLgCount} of 12)`, href: '/shop/in-stock-lg-window-ac-oahu', icon: Sparkles, badge: '$395–$1,025' },
                { text: 'Budget LG Standard ($395–$625)', href: '/shop/lg-standard-budget-window-ac-oahu', icon: Store, badge: 'From $395' },
                { text: 'Bedroom 115V (6k–8k BTU)', href: '/small-room-window-ac-6000-8000-btu', icon: Sparkles, badge: 'From $395' },
                { text: 'Master & Condo (10k–12k BTU)', href: '/shop/10000-12000-btu-window-ac-oahu', icon: Compass, badge: '115V Plug' },
                { text: 'Large Room (14k 115V–23.5k)', href: '/shop/large-room-window-ac-oahu', icon: Compass, badge: '14k 115V $785' },
                { text: '26" Thru-the-Wall Units (GE)', href: '/shop/ge-built-in-wall-ac-oahu', icon: Store, badge: '$1,000–$1,200' },
                { text: 'LG vs. GE Oahu Buyer Guide', href: '/shop/lg-vs-ge-window-ac-hawaii', icon: Compass, badge: 'Compare' },
                { text: 'LG Cool + Heat (7.6k–23k)', href: '/shop/lg-cool-and-heat-window-ac-hawaii', icon: Sparkles, badge: 'Cool+Heat' },
                { text: '$45 Hawaii Energy Rebate', href: '/hawaii-energy-rebate', icon: Sparkles, badge: '$45 Cash' },
                { text: 'Window AC Installation', href: '/window-ac-installation', icon: Wrench, badge: '$0 Estimate' },
            ]
        },
        {
            title: 'Window AC Cleaning & Care Division',
            links: [
                { text: 'Window AC Deep Cleaning', href: '/ac-cleaning-oahu', icon: Sparkles, badge: 'Mold & Coil' },
                { text: 'Cleaning vs. Repair Cost Guide', href: '/window-ac-cleaning-vs-repair-cost-oahu', icon: Compass, badge: 'Compare' },
                { text: 'Window AC Maintenance', href: '/seasonal-ac-maintenance-plans-oahu', icon: ShieldCheck, badge: 'Sanitize' },
                { text: 'Window AC Troubleshooting', href: '/ac-repair-oahu', icon: Wrench, badge: 'Diagnostics' },
                { text: '26" Wall Sleeve Dimensions (RAB26A)', href: '/shop/26-inch-wall-sleeve-ac-dimensions-rab26a-oahu', icon: Store },
            ]
        },
        {
            title: 'Tools & Guides',
            links: [
                { text: 'Verified Reviews (142+)', href: '/reviews', icon: Star, badge: '4.9 ★' },
                { text: 'Window AC BTU Calculator', href: '/sizing', icon: Compass },
                { text: 'HECO AC Electricity Calculator', href: '/window-ac-electricity-cost-heco-calculator-hawaii', icon: Compass },
                { text: 'Installation Cost Guide Oahu', href: '/window-ac-installation-cost-oahu', icon: Wrench },
                { text: 'Clean vs. Replace Guide', href: '/clean-vs-replace-window-ac', icon: Compass },
                { text: 'Island Service Areas', href: '/service-areas', icon: MapPin },
            ]
        }
    ];

    return (
        <>
            {/* Backdrop */}
            <div
                onClick={() => setIsOpen(false)}
                className={cn(
                    "fixed inset-0 bg-black/70 backdrop-blur-sm z-[110] md:hidden h-[100dvh] transition-opacity duration-300 ease-in-out",
                    isOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
                )}
                aria-hidden="true"
            />

            {/* Drawer */}
            <div
                className={cn(
                    "fixed top-0 right-0 w-[88vw] max-w-sm bg-slate-950 border-l border-slate-800/80 z-[120] h-[100dvh] md:hidden overflow-y-auto flex flex-col shadow-2xl transition-transform duration-300 ease-out transform touch-scroll",
                    isOpen ? "translate-x-0 pointer-events-auto" : "translate-x-full pointer-events-none"
                )}
            >
                {/* Header */}
                <div className="flex justify-between items-center px-6 py-4 border-b border-white/5 pt-[calc(env(safe-area-inset-top,0px)+1rem)]">
                    <span className="text-xs font-mono uppercase tracking-[0.2em] text-primary font-bold">Island Navigation</span>
                    <button 
                        onClick={() => setIsOpen(false)} 
                        className="text-slate-400 hover:text-white p-2 -mr-2 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg active:bg-white/5" 
                        aria-label="Close menu"
                    >
                        <X className="size-7" />
                    </button>
                </div>

                {/* Body Links */}
                <div className="flex-1 flex flex-col p-6 gap-6 overflow-y-auto">
                    {/* Instant BTU / Model Search (canonical live typeahead — zero faceted SSR <a> links) */}
                    <div className="space-y-2">
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                const firstHit =
                                    drawerTypeahead.products[0]?.href ||
                                    drawerTypeahead.guides[0]?.href ||
                                    drawerTypeahead.cities[0]?.href;
                                const q = drawerSearch.trim();
                                setIsOpen(false);
                                if (firstHit) {
                                    router.push(firstHit);
                                } else {
                                    router.push(q ? `/shop?q=${encodeURIComponent(q)}` : '/shop');
                                }
                            }}
                            className="flex items-center gap-2"
                        >
                            <div className="relative flex-1">
                                <Search className="size-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                    type="search"
                                    value={drawerSearch}
                                    onChange={(e) => setDrawerSearch(e.target.value)}
                                    placeholder="Search BTU, LG/GE model, 115V..."
                                    aria-label="Search Waipahu Window AC inventory"
                                    className="w-full pl-8 pr-3 py-2.5 rounded-xl bg-slate-900 border border-white/15 text-base text-white placeholder:text-slate-500 focus:border-primary focus:outline-none"
                                />
                            </div>
                            <button
                                type="submit"
                                className="px-3.5 py-2.5 rounded-xl bg-primary hover:bg-cyan-300 text-slate-950 font-header font-black text-xs uppercase tracking-wider shrink-0"
                            >
                                Find
                            </button>
                        </form>

                        {drawerSearch.trim().length >= 1 && (
                            <div className="rounded-xl bg-slate-900/95 border border-cyan-500/30 p-2 space-y-1.5 max-h-60 overflow-y-auto">
                                {drawerTypeahead.totalHits === 0 ? (
                                    <div className="text-[11px] text-slate-400 text-center py-2">
                                        No instant matches. Tap Find to view all 16 models.
                                    </div>
                                ) : (
                                    <>
                                        {drawerTypeahead.products.map((p) => (
                                            <Link
                                                key={p.id}
                                                href={p.href}
                                                prefetch={false}
                                                onClick={() => setIsOpen(false)}
                                                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-950/80 border border-white/5"
                                            >
                                                <div className="min-w-0">
                                                    <div className="text-[11px] font-header font-bold text-white truncate">{p.name}</div>
                                                    <div className="text-[9px] font-mono text-slate-400">
                                                        {p.stock > 0 ? `${p.stock} in stock` : 'Restock queue'}
                                                        {p.rebateEligible ? ' • $45 Rebate' : ''}
                                                    </div>
                                                </div>
                                                <span className="text-[11px] font-header font-black text-emerald-300 shrink-0">${p.activePrice.toLocaleString()}</span>
                                            </Link>
                                        ))}
                                        {drawerTypeahead.guides.map((g) => (
                                            <Link
                                                key={g.href}
                                                href={g.href}
                                                prefetch={false}
                                                onClick={() => setIsOpen(false)}
                                                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-950/60 border border-white/5"
                                            >
                                                <span className="text-[11px] font-header font-bold text-cyan-200 truncate">{g.title}</span>
                                                <ArrowRight className="size-3 text-cyan-400 shrink-0" />
                                            </Link>
                                        ))}
                                        {drawerTypeahead.cities.length > 0 && (
                                            <div className="flex flex-wrap gap-1 pt-0.5">
                                                {drawerTypeahead.cities.map((c) => (
                                                    <Link
                                                        key={c.slug}
                                                        href={c.href}
                                                        prefetch={false}
                                                        onClick={() => setIsOpen(false)}
                                                        className="px-2 py-1 rounded bg-slate-950 border border-white/10 text-[10px] font-bold text-cyan-300"
                                                    >
                                                        {c.name}
                                                    </Link>
                                                ))}
                                            </div>
                                        )}
                                    </>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Free Estimates ($0) & In-Stock Warehouse Hook Card */}
                    <div className="p-4 rounded-2xl bg-gradient-to-br from-primary/15 via-slate-900/90 to-slate-900 border border-primary/30 space-y-3 text-left shadow-lg">
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-500/10 border border-emerald-500/30 rounded-full text-emerald-400 font-mono text-[9px] font-black uppercase tracking-wider">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                            In-Stock Waipahu • $0 Estimates
                        </div>
                        <div className="space-y-1">
                            <p className="text-white font-header font-bold text-xs uppercase tracking-wide">
                                Order Online or Request $0 In-Home Estimate
                            </p>
                            <p className="text-slate-300 text-[11px] font-sans leading-relaxed">
                                Order brand-new LG &amp; GE Window ACs online (${minPrice}–${maxPrice.toLocaleString()}) for free Waipahu pickup or $50 Oahu delivery. Zero upfront cost to request window AC installation or deep cleaning estimates.
                            </p>
                        </div>
                        <div className="grid grid-cols-2 gap-2 pt-1">
                            <Link 
                                href="/shop" 
                                prefetch={false}
                                onClick={() => setIsOpen(false)}
                                className="p-2.5 bg-primary hover:bg-cyan-300 text-slate-950 font-header font-black text-[11px] uppercase tracking-wider rounded-xl text-center flex items-center justify-center gap-1.5 shadow-md active:scale-95"
                            >
                                <Store className="size-3.5 shrink-0" />
                                <span>Shop Units</span>
                            </Link>
                            <Link 
                                href="/contact" 
                                prefetch={false}
                                onClick={(e) => {
                                    setIsOpen(false);
                                    if (typeof window === 'undefined' || window.location.pathname === '/contact') return;
                                    if (/^\/shop\/\d+-/.test(window.location.pathname)) {
                                        e.preventDefault();
                                        window.dispatchEvent(
                                            new CustomEvent('ahac:open-pdp-callback', { detail: { mode: 'install' } })
                                        );
                                        return;
                                    }
                                    e.preventDefault();
                                    window.setTimeout(() => {
                                        if (!focusTopmostLeadCaptureForm()) {
                                            router.push('/contact');
                                        }
                                    }, 60);
                                }}
                                className="p-2.5 bg-slate-800 hover:bg-slate-700 border border-white/15 text-white font-header font-bold text-[11px] uppercase tracking-wider rounded-xl text-center flex items-center justify-center gap-1.5 active:scale-95"
                            >
                                <Calendar className="size-3.5 text-cyan-400 shrink-0" />
                                <span>$0 Estimate</span>
                            </Link>
                        </div>
                        <div className="text-center pt-0.5">
                            <ProtectedEmailLink
                                subject="Appointment Inquiry - Affordable Home AC"
                                prefixText="Email: "
                                icon={<Mail className="size-3" />}
                                className="text-[10px] text-slate-400 hover:text-cyan-300 font-mono tracking-wide underline inline-flex items-center gap-1"
                                eventLabel="Mobile Drawer Email"
                            />
                        </div>
                    </div>

                    {navSections.map((section, sIdx) => (
                        <div key={sIdx} className="flex flex-col gap-2.5">
                            <h3 className="text-slate-500 font-mono font-bold uppercase tracking-widest text-[10px]">{section.title}</h3>
                            <div className="flex flex-col gap-1.5">
                                {section.links.map((link, lIdx) => {
                                    const IconComponent = link.icon;
                                    return (
                                        <Link
                                            key={lIdx}
                                            href={link.href}
                                            prefetch={false}
                                            onClick={() => setIsOpen(false)}
                                            className={cn(
                                                "flex items-center justify-between p-3 rounded-xl transition-all border group",
                                                link.highlight 
                                                    ? "bg-primary/10 border-primary/30 text-white hover:bg-primary/20" 
                                                    : "bg-white/[0.02] border-white/5 text-slate-200 hover:bg-white/5 hover:border-white/10"
                                            )}
                                        >
                                            <div className="flex items-center gap-3">
                                                <IconComponent className={cn("size-4.5 shrink-0", link.highlight ? "text-primary" : "text-slate-400 group-hover:text-primary")} />
                                                <span className="font-header font-bold text-sm uppercase tracking-wider">{link.text}</span>
                                            </div>
                                            {link.badge && (
                                                <span className="text-[9px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-full bg-primary/20 text-primary border border-primary/30">
                                                    {link.badge}
                                                </span>
                                            )}
                                        </Link>
                                    );
                                })}
                            </div>
                        </div>
                    ))}

                    {/* Top Service Areas */}
                    <div className="flex flex-col gap-2.5 pt-2 border-t border-white/5">
                        <div className="flex items-center justify-between">
                            <h3 className="text-slate-500 font-mono font-bold uppercase tracking-widest text-[10px]">Service Areas</h3>
                            <Link 
                                href="/service-areas" 
                                prefetch={false}
                                onClick={() => setIsOpen(false)}
                                className="text-[10px] font-mono uppercase text-primary hover:underline"
                            >
                                All 22 Cities →
                            </Link>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            {topCities.map((city) => (
                                <Link 
                                    key={city} 
                                    href={`/service-areas/${city.toLowerCase().replace(/ /g, '-')}`} 
                                    prefetch={false}
                                    onClick={() => setIsOpen(false)}
                                    className="text-slate-400 hover:text-primary transition-colors text-xs p-2 rounded-lg bg-white/[0.02] border border-white/5 flex items-center gap-1.5 truncate"
                                >
                                    <span className="w-1 h-1 rounded-full bg-primary/50 shrink-0"></span>
                                    <span className="truncate">{city}</span>
                                </Link>
                            ))}
                        </div>
                    </div>

                    {/* Warehouse Location Info Card */}
                    <div className="p-3.5 rounded-xl bg-slate-900/60 border border-white/10 text-left space-y-1">
                        <div className="flex items-center gap-1.5 text-primary text-[10px] font-mono uppercase tracking-widest font-bold">
                            <MapPin className="size-3.5 shrink-0" />
                            Waipahu Warehouse
                        </div>
                        <p className="text-xs text-slate-300 font-medium">94-150 Leoleo St. #203, Waipahu, HI 96797</p>
                        <p className="text-[10px] text-slate-400">Mon–Fri 8am–5pm • Sat By Appt • Pickups By Appointment</p>
                    </div>
                </div>
                
                {/* Bottom Quick Actions (Direct Dial & Contact Form) */}
                <div className="p-4 border-t border-white/10 bg-slate-900/90 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
                    <div className="text-[10px] font-mono uppercase tracking-widest text-slate-400 text-center mb-2.5 flex items-center justify-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                        Zero Cost for Estimates • By Appt
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                        <a 
                            href="tel:808-488-1111" 
                            onClick={() => {
                                trackFunnelEvent('click_to_call', { category: 'Mobile Conversion', cta_location: 'mobile_drawer_bottom', label: 'Drawer Call Button', phone_number: '808-488-1111' });
                                setIsOpen(false);
                            }} 
                            className="bg-emerald-500/10 border border-emerald-500/30 hover:bg-emerald-500/20 p-2.5 rounded-xl flex items-center justify-center gap-2 group transition-all"
                        >
                            <Phone className="text-emerald-400 size-4 group-hover:scale-110 transition-transform shrink-0" />
                            <div className="text-left">
                                <div className="text-[8px] font-mono uppercase tracking-wider text-emerald-400">Direct Dispatch</div>
                                <div className="text-xs font-black text-white font-header tracking-wider">(808) 488-1111</div>
                            </div>
                        </a>
                        <Link 
                            href="/contact" 
                            prefetch={false} 
                            onClick={(e) => {
                                setIsOpen(false);
                                if (typeof window === 'undefined' || window.location.pathname === '/contact') return;
                                if (/^\/shop\/\d+-/.test(window.location.pathname)) {
                                    e.preventDefault();
                                    window.dispatchEvent(
                                        new CustomEvent('ahac:open-pdp-callback', { detail: { mode: 'install' } })
                                    );
                                    return;
                                }
                                e.preventDefault();
                                window.setTimeout(() => {
                                    if (!focusTopmostLeadCaptureForm()) {
                                        router.push('/contact');
                                    }
                                }, 60);
                            }} 
                            className="bg-primary/10 border border-primary/30 hover:bg-primary/20 p-2.5 rounded-xl flex items-center justify-center gap-2 group transition-all"
                        >
                            <Calendar className="text-primary size-4 group-hover:scale-110 transition-transform shrink-0" />
                            <div className="text-left">
                                <div className="text-[8px] font-mono uppercase tracking-wider text-primary">Free Estimates</div>
                                <div className="text-xs font-black text-white font-header tracking-wider">Request $0 Est.</div>
                            </div>
                        </Link>
                    </div>
                </div>
            </div>
        </>
    );
}
