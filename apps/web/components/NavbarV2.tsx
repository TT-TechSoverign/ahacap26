'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useState, useEffect, useRef, useMemo } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { cn, isCampaignActive } from '@/lib/utils';
import { useCart } from '../context/CartContext';
import { fetchLiveCatalogProducts, useLiveInventorySummary } from '@/lib/use-live-inventory';
import { trackFunnelEvent } from '@/lib/tracking';
import { focusTopmostLeadCaptureForm } from '@/lib/lead-scroll';
import { DEFAULT_QUICK_FIND_SHORTCUTS, hasValidPromoPrice, searchQuickFind } from '@/lib/quick-find';
import { ProtectedEmailLink } from './ProtectedEmailLink';
import { 
    ShoppingCart, 
    Sparkles, 
    Store, 
    Wrench, 
    ShieldCheck, 
    MapPin, 
    Compass, 
    Calendar,
    Search,
    X,
    ArrowRight
} from 'lucide-react';

const getNavIcon = (href: string, text: string) => {
    const h = (href || '').toLowerCase();
    const t = (text || '').toLowerCase();
    if (h.includes('cleaning') || t.includes('clean')) return Sparkles;
    if (h.includes('install') || t.includes('install')) return Wrench;
    if (h.includes('shop') || t.includes('shop') || t.includes('inventory')) return Store;
    if (h.includes('repair') || t.includes('repair')) return Wrench;
    if (h.includes('replace') || t.includes('window ac')) return ShieldCheck;
    if (h.includes('service-areas') || t.includes('service')) return MapPin;
    if (h.includes('sizing') || t.includes('btu')) return Compass;
    return Compass;
};

export default function NavbarV2() {
    const pathname = usePathname();
    const router = useRouter();
    const { items, cartCount, openCart } = useCart();
    const { products: liveProducts, inStockAcCount, minPrice, maxPrice } = useLiveInventorySummary();
    const inStockLgCount = liveProducts.filter((p) => p.id <= 12 && p.stock > 0).length;

    // --- Quick Find Floating Popover (0px header height change, canonical links only) ---
    const [quickFindOpen, setQuickFindOpen] = useState(false);
    const [quickFindQuery, setQuickFindQuery] = useState('');
    const quickFindRef = useRef<HTMLDivElement>(null);
    const quickFindInputRef = useRef<HTMLInputElement>(null);
    const quickFindFetchedRef = useRef(false);

    const quickFindResults = useMemo(
        () => searchQuickFind(quickFindQuery, liveProducts),
        [quickFindQuery, liveProducts]
    );

    // --- Sticky-Free Navigation Logic (Ref-tracked to avoid 60Hz scroll re-renders) ---
    const [headerVisible, setHeaderVisible] = useState(true);
    const lastScrollYRef = useRef(0);

    useEffect(() => {
        const handleScroll = () => {
            const latest = window.scrollY;
            const direction = latest > lastScrollYRef.current ? "down" : "up";
            if (latest > 220 && direction === "down" && !quickFindOpen) {
                setHeaderVisible(prev => (prev ? false : prev));
            } else if (direction === "up" || quickFindOpen) {
                setHeaderVisible(prev => (!prev ? true : prev));
            }
            lastScrollYRef.current = latest;
        };
        window.addEventListener('scroll', handleScroll, { passive: true });
        return () => window.removeEventListener('scroll', handleScroll);
    }, [quickFindOpen]);

    useEffect(() => {
        if (!quickFindOpen) return;
        setHeaderVisible(true);
        if (!quickFindFetchedRef.current) {
            quickFindFetchedRef.current = true;
            fetchLiveCatalogProducts().catch(() => {});
        }
        const focusTimer = window.setTimeout(() => {
            quickFindInputRef.current?.focus({ preventScroll: true });
        }, 20);
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setQuickFindOpen(false);
        };
        const onPointerDown = (e: MouseEvent) => {
            if (quickFindRef.current && !quickFindRef.current.contains(e.target as Node)) {
                setQuickFindOpen(false);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        document.addEventListener('mousedown', onPointerDown);
        return () => {
            window.clearTimeout(focusTimer);
            window.removeEventListener('keydown', onKeyDown);
            document.removeEventListener('mousedown', onPointerDown);
        };
    }, [quickFindOpen]);

    if (pathname && pathname.startsWith('/checkout')) return null;

    const PRIMARY_NAV_LINKS = [
        { text: "Shop Window AC", href: "/shop" },
        { text: "Window AC Cleaning", href: "/ac-cleaning-oahu" },
        { text: "Window AC Install", href: "/window-ac-installation" },
        { text: "Clean vs Replace", href: "/clean-vs-replace-window-ac" },
        { text: "BTU Calculator", href: "/sizing" },
        { text: "Service Areas", href: "/service-areas" },
    ];
    const links = PRIMARY_NAV_LINKS;

    return (
        <header
            style={{
                transform: headerVisible ? 'translateY(0)' : 'translateY(-400px)',
                transition: 'transform 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
                transitionDelay: headerVisible ? '0.1s' : '0s'
            }}
            className="fixed top-0 w-full z-[100] hidden md:flex flex-col pointer-events-none"
        >
            {/* Header Container */}
            <div className="pointer-events-auto shadow-md relative flex flex-col">

                {/* Row 0: Top Trust & Dispatch Utility Ribbon */}
                <div className="bg-[#05080e] border-b border-slate-800/80 text-[10.5px] font-mono tracking-tight text-slate-300 py-1.5 px-4 lg:px-6 z-30 relative">
                    <div className="max-w-7xl mx-auto flex justify-between items-center gap-3 whitespace-nowrap overflow-hidden">
                        <div className="flex items-center gap-2 text-slate-400 whitespace-nowrap">
                            <Link 
                                href="/reviews" 
                                prefetch={false}
                                className="text-amber-400 hover:text-amber-300 font-bold flex items-center gap-1 transition-colors group cursor-pointer hover:underline decoration-amber-400/50 underline-offset-2 shrink-0"
                                title="Read 142+ Verified Customer Reviews"
                            >
                                ⭐ <span>4.9/5 (142+ Reviews)</span>
                            </Link>
                            <span className="text-slate-600">•</span>
                            <span className="hidden xl:inline shrink-0">Insured Oahu Cooling Specialists • Est. 2005</span>
                            <span className="xl:hidden shrink-0">Insured Oahu • Est. 2005</span>
                            <span className="text-slate-600">•</span>
                            <span className="text-emerald-400 font-bold shrink-0">Free Estimates ($0)</span>
                            <span className="text-slate-600 hidden lg:inline">•</span>
                            <Link
                                href="/shop"
                                prefetch={false}
                                className="hidden lg:inline text-cyan-300 hover:text-white font-bold transition-colors hover:underline shrink-0"
                            >
                                {inStockAcCount} Models In-Stock (${minPrice}–${maxPrice.toLocaleString()})
                            </Link>
                            <span className="text-slate-600 hidden xl:inline">•</span>
                            <Link
                                href="/window-ac-warehouse-pickup-waipahu"
                                prefetch={false}
                                className="hidden xl:inline text-slate-300 hover:text-cyan-300 transition-colors hover:underline shrink-0"
                                title="Waipahu Warehouse Pickup — Mon–Fri 8am–5pm, Sat By Appointment"
                            >
                                Waipahu Door #203 (94-150 Leoleo St)
                            </Link>
                        </div>
                        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
                            <a 
                                href="tel:808-488-1111"
                                onClick={() => trackFunnelEvent('click_to_call', { location: 'navbar_top_utility', phone_number: '808-488-1111' })}
                                className="inline-flex items-center gap-1.5 text-emerald-400 hover:text-emerald-300 font-bold tracking-wide transition-colors shrink-0"
                                title="Direct Dispatch (808) 488-1111"
                            >
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0"></span>
                                <span>Office: (808) 488-1111</span>
                            </a>
                            <span className="text-slate-700 hidden xl:inline">|</span>
                            <ProtectedEmailLink
                                className="text-slate-400 hover:text-cyan-300 transition-colors hidden xl:inline shrink-0"
                                eventLabel="Navbar Top Utility Email"
                            />
                        </div>
                    </div>
                </div>

                {/* Row 1: Logo & Partner Brands */}
                <div className="bg-[#0a0e14]/95 backdrop-blur-md border-b border-slate-800/80 text-white z-20 relative">
                    <div className="max-w-7xl mx-auto px-6 py-1">
                        <div className="flex justify-between items-center relative py-1">

                            {/* Left Brands (Desktop Only: Window & Built-In Mix) */}
                            <div className="hidden lg:flex items-center gap-6 flex-1 justify-end pr-8 opacity-80 hover:opacity-100 transition-opacity whitespace-nowrap">
                                <Link prefetch={false} href="/shop" className="text-rose-400 font-sans font-black tracking-tighter text-lg relative group cursor-pointer block">
                                    LG
                                    <span className="absolute left-0 bottom-0 w-0 h-0.5 bg-rose-400 transition-all duration-300 group-hover:w-full"></span>
                                </Link>
                                <Link prefetch={false} href="/shop/ge-built-in-wall-ac-oahu" className="text-blue-400 font-serif font-bold tracking-wide text-xs relative group cursor-pointer block">
                                    GE
                                    <span className="absolute left-0 bottom-0 w-0 h-0.5 bg-blue-400 transition-all duration-300 group-hover:w-full"></span>
                                </Link>
                                <Link prefetch={false} href="/hawaii-energy-rebate" className="text-[#00B5E2] font-sans font-bold tracking-tight text-sm relative group cursor-pointer block pb-1">
                                    Hawai&apos;i Energy
                                    <span className="absolute left-0 bottom-0 w-0 h-0.5 bg-[#00B5E2] transition-all duration-300 group-hover:w-full"></span>
                                </Link>
                            </div>

                            {/* Center: Prominent Logo */}
                            <div className="flex justify-center z-20">
                                <Link prefetch={false} href="/" className="block relative h-16 w-36 md:h-20 md:w-48 group shrink-0">
                                    <Image
                                        src="/assets/logo-header.webp"
                                        alt="AHAC Logo"
                                        fill
                                        sizes="(max-width: 768px) 30vw, 192px"
                                        quality={80}
                                        className="object-contain relative z-10 drop-shadow-sm transition-transform duration-300 group-hover:scale-105"
                                    />
                                </Link>
                            </div>

                            {/* Right Pillars (Desktop Only: Window AC & Cleaning Highlights) */}
                            <div className="hidden lg:flex items-center gap-6 flex-1 justify-start pl-8 opacity-80 hover:opacity-100 transition-opacity whitespace-nowrap">
                                <Link prefetch={false} href="/shop/lg-dual-inverter-guide" className="text-rose-400 font-header font-bold tracking-normal uppercase text-[10px] relative group cursor-pointer block">
                                    DUAL INVERTER
                                    <span className="absolute left-0 bottom-0 w-0 h-0.5 bg-rose-400 transition-all duration-300 group-hover:w-full"></span>
                                </Link>
                                <Link prefetch={false} href="/shop/ge-built-in-wall-ac-oahu" className="text-blue-400 font-sans font-bold italic tracking-widest text-xs relative group cursor-pointer block">
                                    26&quot; THRU-THE-WALL
                                    <span className="absolute left-0 bottom-0 w-0 h-0.5 bg-blue-400 transition-all duration-300 group-hover:w-full"></span>
                                </Link>
                                <Link prefetch={false} href="/ac-cleaning-oahu" className="text-[#00B5E2] font-header font-medium tracking-widest text-xs relative group cursor-pointer block pb-1">
                                    WINDOW AC CLEANING
                                    <span className="absolute left-0 bottom-0 w-0 h-0.5 bg-[#00B5E2] transition-all duration-300 group-hover:w-full"></span>
                                </Link>
                                <Link prefetch={false} href="/window-ac-warehouse-pickup-waipahu" className="text-emerald-400 font-sans font-extrabold tracking-tighter text-xs relative group cursor-pointer block">
                                    WAIPAHU PICKUP
                                    <span className="absolute left-0 bottom-0 w-0 h-0.5 bg-emerald-400 transition-all duration-300 group-hover:w-full"></span>
                                </Link>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Row 2: Navigation Menu Bar - Symmetrically Centered & Evenly Spaced */}
                <div className="bg-[#0B1120] text-white z-30 relative border-t border-slate-800/80 shadow-md">
                    <div className="max-w-7xl mx-auto px-4 lg:px-6 w-full flex items-center justify-between py-1.5">

                        {/* Left Balance Spacer (Matches right Quick Find + Cart width for exact mathematical centering) */}
                        <div className="w-[78px] hidden md:block shrink-0" aria-hidden="true" />

                        {/* Centered Navigation Flow (Evenly Distributed Nav Pills + Integrated CTA) */}
                        <nav className="flex-1 flex items-center justify-center gap-1 lg:gap-1.5 xl:gap-2.5 overflow-visible">
                            {links.map((link: any, i: number) => {
                                const Icon = getNavIcon(link.href, link.text);
                                const isActive = pathname === link.href || (link.href !== '/' && pathname.startsWith(link.href));
                                const isShopLink = link.href === '/shop';
                                return (
                                    <div key={i} className="relative group/navitem shrink-0">
                                        <Link
                                            prefetch={false}
                                            href={link.href}
                                            className={cn(
                                                "inline-flex items-center gap-1.5 px-2 lg:px-2.5 xl:px-3 py-1.5 rounded-lg text-[11px] xl:text-xs font-bold uppercase tracking-wider transition-all whitespace-nowrap relative group shrink-0",
                                                isActive 
                                                    ? "text-cyan-400 bg-cyan-500/10 border border-cyan-500/25 shadow-[0_0_10px_rgba(0,174,239,0.15)]" 
                                                    : "text-slate-300 hover:text-white hover:bg-slate-800/80"
                                            )}
                                        >
                                            <Icon className={cn(
                                                "size-3.5 shrink-0 transition-transform group-hover:scale-110",
                                                isActive ? "text-cyan-400" : "text-slate-400 group-hover:text-cyan-300"
                                            )} />
                                            <span>{link.text}</span>
                                            {isShopLink && (
                                                <span className="px-1.5 py-0.2 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-mono text-[9px] font-black tracking-normal">
                                                    In-Stock
                                                </span>
                                            )}
                                            {isActive && (
                                                <span className="absolute bottom-0 left-2 right-2 h-0.5 bg-cyan-400 rounded-full shadow-[0_0_8px_rgba(34,211,238,0.8)]" />
                                            )}
                                        </Link>

                                        {isShopLink && (
                                            <div className="invisible opacity-0 group-hover/navitem:visible group-hover/navitem:opacity-100 transition-all duration-150 absolute left-0 top-full pt-2.5 w-80 z-[120]">
                                                <div
                                                    style={{ backgroundColor: '#060a12' }}
                                                    className="bg-[#060a12] border border-cyan-500/40 border-t-2 border-t-cyan-400 rounded-2xl p-3.5 shadow-[0_28px_70px_rgba(0,0,0,0.96),0_0_30px_rgba(0,174,239,0.22)] ring-1 ring-white/10 space-y-1.5 text-left"
                                                >
                                                    <div className="px-2.5 py-1.5 text-[10px] font-mono uppercase tracking-widest text-emerald-400 font-bold border-b border-slate-800 flex items-center justify-between">
                                                        <span>Waipahu Warehouse</span>
                                                        <span className="text-cyan-300">${minPrice}–${maxPrice.toLocaleString()}</span>
                                                    </div>
                                                    {[
                                                        { label: `All ${inStockAcCount} In-Stock Window ACs`, sub: 'Free Pickup or $50 Oahu Delivery', href: '/shop' },
                                                        { label: 'In-Stock LG Window ACs Oahu', sub: `${inStockLgCount} of 12 LG Models In Stock ($395–$1,025)`, href: '/shop/in-stock-lg-window-ac-oahu' },
                                                        { label: 'Budget LG Standard ($395–$625)', sub: 'In-Stock 8k ($395) & 12k ($625) 115V', href: '/shop/lg-standard-budget-window-ac-oahu' },
                                                        { label: 'Bedroom 115V (6k–8k BTU)', sub: 'From $395 • Standard 3-Prong Plug', href: '/small-room-window-ac-6000-8000-btu' },
                                                        { label: 'Master & Condo (10k–12k BTU)', sub: '$650–$1,200 • 115V Dual Inverters & GE', href: '/shop/10000-12000-btu-window-ac-oahu' },
                                                        { label: 'Large Room (14k–23.5k BTU)', sub: '14k Max 115V ($785) + 18k–23.5k 230V', href: '/shop/large-room-window-ac-oahu' },
                                                        { label: '26" Thru-the-Wall (GE)', sub: '$1,000–$1,200 • Fits RAB26A Sleeves', href: '/shop/ge-built-in-wall-ac-oahu' },
                                                        { label: 'LG vs. GE Oahu Buyer Guide', sub: 'Window Sash vs. 26" Condo Wall Sleeve', href: '/shop/lg-vs-ge-window-ac-hawaii' },
                                                        { label: '$45 Hawaii Energy Rebates', sub: 'Official Rebate Form & Qualifying Units', href: '/shop#rebate' },
                                                    ].map((item) => (
                                                        <Link
                                                            key={item.href}
                                                            href={item.href}
                                                            prefetch={false}
                                                            className="block px-3 py-2 rounded-xl bg-slate-900/70 hover:bg-cyan-500/15 border border-white/5 hover:border-cyan-500/40 transition-all group/dropitem"
                                                        >
                                                            <div className="text-xs font-header font-bold uppercase text-white group-hover/dropitem:text-cyan-300 transition-colors">
                                                                {item.label}
                                                            </div>
                                                            <div className="text-[10px] font-mono text-slate-400 group-hover/dropitem:text-slate-300">
                                                                {item.sub}
                                                            </div>
                                                        </Link>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}

                            {/* Contact / Free Estimate CTA Nav Pill (Smooth-scrolls to inline estimate form on current page when mounted so PDP/City/Service context is preserved) */}
                            <Link
                                prefetch={false}
                                href="/contact"
                                onClick={(e) => {
                                    if (typeof window === 'undefined' || pathname === '/contact') return;
                                    if (/^\/shop\/\d+-/.test(pathname)) {
                                        e.preventDefault();
                                        window.dispatchEvent(
                                            new CustomEvent('ahac:open-pdp-callback', { detail: { mode: 'install' } })
                                        );
                                        return;
                                    }
                                    if (pathname === '/shop') {
                                        e.preventDefault();
                                        focusTopmostLeadCaptureForm();
                                        return;
                                    }
                                    if (focusTopmostLeadCaptureForm()) {
                                        e.preventDefault();
                                    }
                                }}
                                className={cn(
                                    "inline-flex items-center gap-1.5 px-2.5 lg:px-3 py-1.5 rounded-lg text-[11px] xl:text-xs font-bold uppercase tracking-wider transition-all whitespace-nowrap shadow-sm active:scale-95 ml-0.5 shrink-0",
                                    pathname === '/contact'
                                        ? "bg-cyan-400 text-slate-950 font-black shadow-[0_0_15px_rgba(0,174,239,0.6)]"
                                        : "bg-cyan-500/15 hover:bg-cyan-500 text-cyan-300 hover:text-slate-950 border border-cyan-500/35 hover:border-cyan-400 shadow-[0_0_10px_rgba(0,174,239,0.15)]"
                                )}
                            >
                                <Calendar className="size-3.5 shrink-0" />
                                <span>Free Estimate ($0)</span>
                            </Link>
                        </nav>

                        {/* Right: Quick Find Popover Trigger + Cart Button (0px header height change) */}
                        <div ref={quickFindRef} className="w-[78px] flex items-center justify-end gap-1 shrink-0 relative">
                            <button
                                type="button"
                                onClick={() => {
                                    setQuickFindOpen((prev) => !prev);
                                    if (!quickFindOpen) {
                                        trackFunnelEvent('quick_find_open', { location: 'navbar_desktop' });
                                    }
                                }}
                                aria-label="Quick Find model, BTU, symptom or city"
                                aria-expanded={quickFindOpen}
                                className={cn(
                                    "p-1.5 rounded-lg transition-colors flex items-center justify-center",
                                    quickFindOpen
                                        ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40"
                                        : "hover:bg-white/5 text-slate-300 hover:text-cyan-400"
                                )}
                                title="Quick Find (Model, BTU, Symptom, City)"
                            >
                                {quickFindOpen ? (
                                    <X className="size-4.5" aria-hidden="true" />
                                ) : (
                                    <Search className="size-4.5" aria-hidden="true" />
                                )}
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setQuickFindOpen(false);
                                    openCart();
                                }}
                                className="relative group p-1.5 hover:bg-white/5 rounded-lg transition-colors flex items-center text-slate-300 hover:text-cyan-400"
                                aria-label={cartCount > 0 ? `Open Cart, ${cartCount} items` : 'Open Cart'}
                            >
                                <ShoppingCart className="size-5 text-white group-hover:text-cyan-400 transition-colors" aria-hidden="true" />
                                {cartCount > 0 && (
                                    <span aria-hidden="true" className={cn(
                                        "absolute -top-1 -right-1 min-w-[16px] h-4 px-1 text-black text-[9px] font-black flex items-center justify-center rounded-full shadow-sm",
                                        (isCampaignActive() && items.some(item => hasValidPromoPrice(item.price, item.promo_price)))
                                            ? "cart-promo-badge-pulse text-white"
                                            : "bg-cyan-400 text-black"
                                    )}>
                                        {cartCount}
                                    </span>
                                )}
                            </button>

                            {quickFindOpen && (
                                <div
                                    style={{ backgroundColor: '#060a12' }}
                                    role="dialog"
                                    aria-label="Quick Find Models, BTU Sizes, Symptoms & Oahu Cities"
                                    className="absolute right-0 top-full mt-2.5 w-[420px] max-w-[92vw] bg-[#060a12] border border-cyan-500/40 rounded-2xl p-3.5 shadow-[0_28px_70px_rgba(0,0,0,0.96),0_0_25px_rgba(0,174,239,0.2)] z-[130] text-left space-y-3"
                                >
                                    <form
                                        onSubmit={(e) => {
                                            e.preventDefault();
                                            const firstHit =
                                                quickFindResults.products[0]?.href ||
                                                quickFindResults.guides[0]?.href ||
                                                quickFindResults.cities[0]?.href ||
                                                '/shop';
                                            setQuickFindOpen(false);
                                            router.push(firstHit);
                                        }}
                                        className="flex items-center gap-2"
                                    >
                                        <div className="relative flex-1">
                                            <Search className="size-4 text-cyan-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                            <input
                                                ref={quickFindInputRef}
                                                type="search"
                                                value={quickFindQuery}
                                                onChange={(e) => setQuickFindQuery(e.target.value)}
                                                placeholder="Search BTU, LG/GE model, 26&quot;, warm air, city..."
                                                aria-label="Quick Find search input"
                                                className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-900 border border-white/15 text-base md:text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                                            />
                                        </div>
                                        <button
                                            type="submit"
                                            className="px-3.5 py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-header font-black text-xs uppercase tracking-wider shrink-0"
                                        >
                                            Go
                                        </button>
                                    </form>

                                    {!quickFindQuery.trim() ? (
                                        <div className="space-y-1.5">
                                            <div className="text-[10px] font-mono uppercase tracking-widest text-slate-400 font-bold px-1">
                                                Quick Shortcuts
                                            </div>
                                            <div className="grid grid-cols-2 gap-1.5">
                                                {DEFAULT_QUICK_FIND_SHORTCUTS.map((sc) => (
                                                    <Link
                                                        key={sc.href}
                                                        href={sc.href}
                                                        prefetch={false}
                                                        onClick={() => setQuickFindOpen(false)}
                                                        className="px-2.5 py-2 rounded-xl bg-slate-900/80 hover:bg-cyan-500/15 border border-white/10 hover:border-cyan-400/40 transition-all"
                                                    >
                                                        <div className="text-xs font-header font-bold uppercase text-white">{sc.label}</div>
                                                        <div className="text-[10px] font-mono text-slate-400">{sc.sub}</div>
                                                    </Link>
                                                ))}
                                            </div>
                                        </div>
                                    ) : quickFindResults.totalHits === 0 ? (
                                        <div className="p-3 rounded-xl bg-slate-900/70 border border-white/10 text-xs text-slate-300 text-center space-y-2">
                                            <p>No exact match for &ldquo;{quickFindQuery.trim()}&rdquo;.</p>
                                            <div className="flex items-center justify-center gap-2">
                                                <Link
                                                    href="/shop"
                                                    prefetch={false}
                                                    onClick={() => setQuickFindOpen(false)}
                                                    className="px-3 py-1.5 rounded-lg bg-cyan-400 text-slate-950 font-header font-black text-[11px] uppercase"
                                                >
                                                    Browse All 16 Models
                                                </Link>
                                                <Link
                                                    href="/sizing"
                                                    prefetch={false}
                                                    onClick={() => setQuickFindOpen(false)}
                                                    className="px-3 py-1.5 rounded-lg bg-white/10 text-white font-header font-bold text-[11px] uppercase"
                                                >
                                                    BTU Calculator
                                                </Link>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="max-h-[60vh] overflow-y-auto space-y-3 pr-0.5">
                                            {quickFindResults.products.length > 0 && (
                                                <div className="space-y-1">
                                                    <div className="text-[10px] font-mono uppercase tracking-widest text-emerald-400 font-bold px-1">
                                                        Waipahu Models
                                                    </div>
                                                    {quickFindResults.products.map((p) => (
                                                        <Link
                                                            key={p.id}
                                                            href={p.href}
                                                            prefetch={false}
                                                            onClick={() => setQuickFindOpen(false)}
                                                            className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-slate-900/80 hover:bg-cyan-500/15 border border-white/5 hover:border-cyan-400/40 transition-all"
                                                        >
                                                            <div className="min-w-0">
                                                                <div className="text-xs font-header font-bold text-white truncate">{p.name}</div>
                                                                <div className="text-[10px] font-mono text-slate-400 flex items-center gap-1.5">
                                                                    <span>{p.voltage}</span>
                                                                    <span>•</span>
                                                                    <span className={p.stock > 0 ? 'text-emerald-400' : 'text-amber-400'}>
                                                                        {p.stock > 0 ? `${p.stock} in stock` : 'Restock queue'}
                                                                    </span>
                                                                    {p.rebateEligible && (
                                                                        <span className="text-cyan-300 font-bold">• $45 Rebate</span>
                                                                    )}
                                                                </div>
                                                            </div>
                                                            <div className="text-right shrink-0">
                                                                <div className="text-xs font-header font-black text-white">${p.activePrice.toLocaleString()}</div>
                                                                {p.isPromo && (
                                                                    <div className="text-[9px] font-mono text-slate-500 line-through">${p.basePrice.toLocaleString()}</div>
                                                                )}
                                                            </div>
                                                        </Link>
                                                    ))}
                                                </div>
                                            )}

                                            {quickFindResults.guides.length > 0 && (
                                                <div className="space-y-1">
                                                    <div className="text-[10px] font-mono uppercase tracking-widest text-cyan-400 font-bold px-1">
                                                        Symptoms, Services &amp; Guides
                                                    </div>
                                                    {quickFindResults.guides.map((g) => (
                                                        <Link
                                                            key={g.href}
                                                            href={g.href}
                                                            prefetch={false}
                                                            onClick={() => setQuickFindOpen(false)}
                                                            className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-slate-900/60 hover:bg-cyan-500/15 border border-white/5 hover:border-cyan-400/40 transition-all"
                                                        >
                                                            <div className="min-w-0">
                                                                <div className="text-xs font-header font-bold text-white truncate">{g.title}</div>
                                                                <div className="text-[10px] font-mono text-slate-400 truncate">{g.subtitle}</div>
                                                            </div>
                                                            <ArrowRight className="size-3.5 text-cyan-400 shrink-0" />
                                                        </Link>
                                                    ))}
                                                </div>
                                            )}

                                            {quickFindResults.cities.length > 0 && (
                                                <div className="space-y-1">
                                                    <div className="text-[10px] font-mono uppercase tracking-widest text-slate-400 font-bold px-1">
                                                        Oahu Service Areas
                                                    </div>
                                                    <div className="flex flex-wrap gap-1.5 px-1">
                                                        {quickFindResults.cities.map((c) => (
                                                            <Link
                                                                key={c.slug}
                                                                href={c.href}
                                                                prefetch={false}
                                                                onClick={() => setQuickFindOpen(false)}
                                                                className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-cyan-500/20 border border-white/10 text-xs text-cyan-300 font-bold"
                                                            >
                                                                {c.name}
                                                            </Link>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </div>

            </div>
        </header>
    );
}
