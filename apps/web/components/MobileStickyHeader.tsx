'use client';

import Link from 'next/link';
import Image from 'next/image';
import dynamic from 'next/dynamic';
import { useState, useEffect, useRef, useMemo } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useCart } from '../context/CartContext';
import { cn, isCampaignActive } from '@/lib/utils';
import { trackFunnelEvent } from '@/lib/tracking';
import { fetchLiveCatalogProducts, useLiveInventorySummary } from '@/lib/use-live-inventory';
import { DEFAULT_QUICK_FIND_SHORTCUTS, hasValidPromoPrice, searchQuickFind } from '@/lib/quick-find';
import { Menu, X, ShoppingCart, Phone, Search, ArrowRight } from 'lucide-react';

const MobileDrawerMenu = dynamic(() => import('./MobileDrawerMenu'), { ssr: false });

export default function MobileStickyHeader() {
    const pathname = usePathname();
    const router = useRouter();
    const { items, cartCount, openCart, isOpen: isCartOpen, closeCart } = useCart();
    const { products: liveProducts } = useLiveInventorySummary();
    const [isScrolled, setIsScrolled] = useState(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [quickFindOpen, setQuickFindOpen] = useState(false);
    const [quickFindQuery, setQuickFindQuery] = useState('');
    const quickFindRef = useRef<HTMLDivElement>(null);
    const quickFindInputRef = useRef<HTMLInputElement>(null);
    const quickFindFetchedRef = useRef(false);

    const quickFindResults = useMemo(
        () => searchQuickFind(quickFindQuery, liveProducts),
        [quickFindQuery, liveProducts]
    );

    useEffect(() => {
        const handleScroll = () => {
            const latest = window.scrollY;
            if (latest > 50 && !isScrolled) setIsScrolled(true);
            if (latest <= 50 && isScrolled) setIsScrolled(false);
        };
        window.addEventListener('scroll', handleScroll, { passive: true });
        return () => window.removeEventListener('scroll', handleScroll);
    }, [isScrolled]);

    useEffect(() => {
        if (!quickFindOpen) return;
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

    const handleOpenCart = () => {
        if (mobileMenuOpen) setMobileMenuOpen(false); // Mutual Exclusion
        if (quickFindOpen) setQuickFindOpen(false);
        openCart();
    };

    const handleToggleMenu = () => {
        if (quickFindOpen) setQuickFindOpen(false);
        if (!mobileMenuOpen && isCartOpen) closeCart(); // Mutual Exclusion
        setMobileMenuOpen(!mobileMenuOpen);
    };

    const handleToggleQuickFind = () => {
        if (mobileMenuOpen) setMobileMenuOpen(false);
        if (isCartOpen) closeCart();
        setQuickFindOpen((prev) => {
            const next = !prev;
            if (next) trackFunnelEvent('quick_find_open', { location: 'mobile_sticky_header' });
            return next;
        });
    };

    return (
        <>
            <header className="fixed top-0 w-full z-[60] flex md:hidden flex-col pointer-events-none">
                <div 
                    className="pointer-events-auto bg-[#0a0e14]/95 backdrop-blur-md border-b border-slate-800 text-white relative transition-all duration-300 shadow-md"
                    style={{ 
                        paddingBottom: isScrolled ? '0.35rem' : '0.5rem', 
                        paddingTop: isScrolled ? 'calc(env(safe-area-inset-top, 0px) + 0.35rem)' : 'calc(env(safe-area-inset-top, 0px) + 0.5rem)' 
                    }}
                >
                    <div className="px-4 sm:px-6 flex justify-between items-center relative">
                        {/* Left Actions: Hamburger + Quick Find Search (0px height delta) */}
                        <div className="z-30 flex items-center gap-0.5 -ml-2">
                            <button
                                type="button"
                                onClick={handleToggleMenu}
                                className="text-white hover:text-primary transition-colors p-2 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg active:bg-white/5"
                                aria-label="Toggle Menu"
                                aria-expanded={mobileMenuOpen}
                            >
                                {mobileMenuOpen ? (
                                    <X className="size-7" />
                                ) : (
                                    <Menu className="size-7" />
                                )}
                            </button>
                            <button
                                type="button"
                                onClick={handleToggleQuickFind}
                                aria-label="Quick Find model, BTU, symptom or city"
                                aria-expanded={quickFindOpen}
                                className={cn(
                                    "w-10 h-10 flex items-center justify-center rounded-lg transition-colors active:bg-white/5",
                                    quickFindOpen
                                        ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40"
                                        : "text-slate-200 hover:text-cyan-400"
                                )}
                            >
                                {quickFindOpen ? (
                                    <X className="size-5" aria-hidden="true" />
                                ) : (
                                    <Search className="size-5" aria-hidden="true" />
                                )}
                            </button>
                        </div>

                        {/* Center Logo */}
                        <div className="absolute left-1/2 -translate-x-1/2 top-1/2 -translate-y-1/2 z-20">
                            <Link href="/" prefetch={false} onClick={() => setMobileMenuOpen(false)} className={`block relative transition-all duration-300 logo-promo-glow ${isScrolled ? 'h-9 w-24' : 'h-12 w-28 sm:h-14 sm:w-32'}`}>
                                <Image
                                    src="/assets/logo-header.webp"
                                    alt="AHAC Logo"
                                    fill
                                    sizes="30vw"
                                    quality={78}
                                    className="object-contain"
                                />
                            </Link>
                        </div>

                        {/* Right Actions: 1-Tap Phone Call + Cart */}
                        <div className="z-30 flex items-center gap-0.5 -mr-2">
                            <a
                                href="tel:808-488-1111"
                                onClick={() => {
                                    trackFunnelEvent('click_to_call', {
                                        location: 'mobile_sticky_header',
                                        path: pathname || '/',
                                    });
                                }}
                                className="text-emerald-400 hover:text-emerald-300 transition-colors px-2 py-1.5 min-h-[40px] flex items-center justify-center gap-1 rounded-xl bg-emerald-500/10 border border-emerald-500/25 active:bg-emerald-500/20"
                                aria-label="Call Waipahu Warehouse (808) 488-1111"
                            >
                                <Phone className="size-4 shrink-0" aria-hidden="true" />
                                <span className="text-[10px] font-header font-black uppercase tracking-wider">Call</span>
                            </a>
                            <button
                                onClick={handleOpenCart}
                                className="text-white hover:text-cyan-400 transition-colors p-2 min-w-[44px] min-h-[44px] flex items-center justify-center relative rounded-lg active:bg-white/5"
                                aria-label={cartCount > 0 ? `Open Cart, ${cartCount} items` : 'Open Cart'}
                            >
                                <ShoppingCart className="size-6" aria-hidden="true" />
                                {cartCount > 0 && (
                                    <span aria-hidden="true" className={cn(
                                        "absolute top-1 right-0 min-w-[16px] h-4 px-1 text-black text-[9px] font-black flex items-center justify-center rounded-full shadow-sm",
                                        (isCampaignActive() && items.some(item => hasValidPromoPrice(item.price, item.promo_price)))
                                            ? "cart-promo-badge-pulse text-white"
                                            : "bg-cyan-400 text-black"
                                    )}>
                                        {cartCount}
                                    </span>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
                <div className="pointer-events-auto relative" ref={quickFindRef}>
                    {quickFindOpen && (
                        <div
                            style={{ backgroundColor: '#060a12' }}
                            role="dialog"
                            aria-label="Quick Find Models, BTU, Symptoms & Cities"
                            className="absolute top-full inset-x-3 mt-1.5 bg-[#060a12] border border-cyan-500/40 rounded-2xl p-3 shadow-[0_24px_60px_rgba(0,0,0,0.96)] z-[130] space-y-2.5 text-left"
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
                                        placeholder="BTU, LG/GE model, warm air, city..."
                                        aria-label="Mobile Quick Find search input"
                                        className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-900 border border-white/15 text-base text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                                    />
                                </div>
                                <button
                                    type="submit"
                                    className="px-3.5 py-2.5 rounded-xl bg-cyan-400 text-slate-950 font-header font-black text-xs uppercase shrink-0"
                                >
                                    Go
                                </button>
                            </form>

                            {!quickFindQuery.trim() ? (
                                <div className="grid grid-cols-2 gap-1.5">
                                    {DEFAULT_QUICK_FIND_SHORTCUTS.map((sc) => (
                                        <Link
                                            key={sc.href}
                                            href={sc.href}
                                            prefetch={false}
                                            onClick={() => setQuickFindOpen(false)}
                                            className="px-2.5 py-2 rounded-xl bg-slate-900/80 border border-white/10 active:bg-cyan-500/15"
                                        >
                                            <div className="text-[11px] font-header font-bold uppercase text-white">{sc.label}</div>
                                            <div className="text-[10px] font-mono text-slate-400">{sc.sub}</div>
                                        </Link>
                                    ))}
                                </div>
                            ) : quickFindResults.totalHits === 0 ? (
                                <div className="p-2.5 rounded-xl bg-slate-900/70 border border-white/10 text-xs text-slate-300 text-center space-y-2">
                                    <p>No exact match for &ldquo;{quickFindQuery.trim()}&rdquo;.</p>
                                    <div className="flex justify-center gap-2">
                                        <Link href="/shop" prefetch={false} onClick={() => setQuickFindOpen(false)} className="px-3 py-1.5 rounded-lg bg-cyan-400 text-slate-950 font-header font-black text-[11px] uppercase">All 16 Models</Link>
                                        <Link href="/sizing" prefetch={false} onClick={() => setQuickFindOpen(false)} className="px-3 py-1.5 rounded-lg bg-white/10 text-white font-header font-bold text-[11px] uppercase">BTU Sizer</Link>
                                    </div>
                                </div>
                            ) : (
                                <div className="max-h-[55dvh] overflow-y-auto space-y-2">
                                    {quickFindResults.products.map((p) => (
                                        <Link
                                            key={p.id}
                                            href={p.href}
                                            prefetch={false}
                                            onClick={() => setQuickFindOpen(false)}
                                            className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-slate-900/80 border border-white/5 active:bg-cyan-500/15"
                                        >
                                            <div className="min-w-0">
                                                <div className="text-xs font-header font-bold text-white truncate">{p.name}</div>
                                                <div className="text-[10px] font-mono text-slate-400">
                                                    {p.voltage} •{' '}
                                                    <span className={p.stock > 0 ? 'text-emerald-400' : 'text-amber-400'}>
                                                        {p.stock > 0 ? `${p.stock} in stock` : 'Restock queue'}
                                                    </span>
                                                    {p.rebateEligible ? ' • $45 Rebate' : ''}
                                                </div>
                                            </div>
                                            <span className="text-xs font-header font-black text-white shrink-0">${p.activePrice.toLocaleString()}</span>
                                        </Link>
                                    ))}
                                    {quickFindResults.guides.map((g) => (
                                        <Link
                                            key={g.href}
                                            href={g.href}
                                            prefetch={false}
                                            onClick={() => setQuickFindOpen(false)}
                                            className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-slate-900/60 border border-white/5"
                                        >
                                            <div className="min-w-0">
                                                <div className="text-xs font-header font-bold text-cyan-200 truncate">{g.title}</div>
                                                <div className="text-[10px] font-mono text-slate-400 truncate">{g.subtitle}</div>
                                            </div>
                                            <ArrowRight className="size-3.5 text-cyan-400 shrink-0" />
                                        </Link>
                                    ))}
                                    {quickFindResults.cities.length > 0 && (
                                        <div className="flex flex-wrap gap-1.5 pt-1">
                                            {quickFindResults.cities.map((c) => (
                                                <Link
                                                    key={c.slug}
                                                    href={c.href}
                                                    prefetch={false}
                                                    onClick={() => setQuickFindOpen(false)}
                                                    className="px-2.5 py-1 rounded-lg bg-slate-900 border border-white/10 text-xs text-cyan-300 font-bold"
                                                >
                                                    {c.name}
                                                </Link>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </header>

            {mobileMenuOpen && (
                <MobileDrawerMenu 
                    isOpen={mobileMenuOpen} 
                    setIsOpen={setMobileMenuOpen} 
                />
            )}
        </>
    );
}
