'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useEffect } from 'react';
import { Phone, Calendar, ShoppingCart, Sparkles, Wrench } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { trackFunnelEvent } from '../lib/tracking';

export default function MobileStickyBottomBar() {
    const pathname = usePathname() || '';
    const [isVisible, setIsVisible] = useState(false);
    const { items, openCart } = useCart();

    // Path-based UI Exclusion (also hide on /shop/[id-slug] PDPs where the dedicated product purchase bar is active)
    const excludedPaths = ['/contact', '/checkout', '/admin'];
    const isPdpRoute = /^\/shop\/\d+-/.test(pathname);
    const isExcluded = isPdpRoute || excludedPaths.some(path => pathname.startsWith(path));

    // Scroll delay to prevent Hero Decision Fatigue
    useEffect(() => {
        const handleScroll = () => {
            const latest = window.scrollY;
            if (latest > 80 && !isVisible) setIsVisible(true);
            if (latest <= 80 && isVisible) setIsVisible(false);
        };
        window.addEventListener('scroll', handleScroll, { passive: true });
        return () => window.removeEventListener('scroll', handleScroll);
    }, [isVisible]);

    if (isExcluded) return null;

    const totalCartCount = items.reduce((sum, item) => sum + (item.quantity || 1), 0);
    const isOnShopPage = pathname === '/shop';

    // Context-Aware CTA Resolver
    const getCtaConfig = () => {
        // 1. Main Shop Catalog & Shop Guides
        if (pathname === '/shop' || pathname.startsWith('/shop/')) {
            const isWallSleeveGuide =
                pathname.includes('ge-built-in') ||
                pathname.includes('wall-sleeve') ||
                pathname.includes('rab26a');
            return {
                text: 'Free $0 Estimate',
                icon: Calendar,
                href: isWallSleeveGuide ? '/contact?service=26-wall-sleeve' : '/contact?service=window_ac_purchase',
                gaEvent: 'click_to_book_catalog',
                gaLabel: 'Sticky Bottom Catalog Appt'
            };
        }

        // 2. Window AC Cleaning & Maintenance
        if (
            pathname.includes('cleaning') ||
            pathname.includes('maintenance') ||
            pathname.includes('mold') ||
            pathname.includes('musty') ||
            pathname.includes('coil') ||
            pathname.includes('drain-line') ||
            pathname.includes('filter') ||
            pathname.includes('salt-corrosion')
        ) {
            return {
                text: '$0 Cleaning Est.',
                icon: Sparkles,
                href: '/contact?service=cleaning',
                gaEvent: 'click_to_book_cleaning',
                gaLabel: 'Sticky Bottom Request Cleaning'
            };
        }

        // 3. Window AC Troubleshooting & Service
        if (
            pathname.includes('repair') ||
            pathname.includes('diagnostic') ||
            pathname.includes('blowing-warm') ||
            pathname.includes('freezing') ||
            pathname.includes('dripping') ||
            pathname.includes('tripping') ||
            pathname.includes('blinking') ||
            pathname.includes('compressor') ||
            pathname.includes('buzzing') ||
            pathname.includes('refrigerant') ||
            pathname.includes('short-cycling') ||
            pathname.includes('no-power') ||
            pathname.includes('burning') ||
            pathname.includes('fan-not-spinning')
        ) {
            return {
                text: '$0 AC Repair Est.',
                icon: Wrench,
                href: '/contact?service=repair',
                gaEvent: 'click_to_book_repair',
                gaLabel: 'Sticky Bottom Request Repair'
            };
        }

        // 3b. Window AC, Jalousie & 26" Condo Sleeve Installation
        if (pathname.includes('install') || pathname.includes('jalousie') || pathname.includes('sleeve') || pathname.includes('bracket') || pathname.includes('230v')) {
            return {
                text: '$0 Install Estimate',
                icon: Calendar,
                href: '/contact?service=installation',
                gaEvent: 'click_to_book_install',
                gaLabel: 'Sticky Bottom Book Install'
            };
        }

        // 3c. 22 Oahu Neighborhood & City Silos
        if (pathname.startsWith('/service-areas/') && pathname.length > '/service-areas/'.length) {
            const citySlug = pathname.replace('/service-areas/', '').split('/')[0];
            const cityLabel = citySlug.replace(/-/g, ' ');
            return {
                text: 'Free $0 Estimate',
                icon: Calendar,
                href: `/contact?city=${encodeURIComponent(cityLabel)}`,
                gaEvent: 'click_to_book_city',
                gaLabel: `Sticky Bottom City (${citySlug})`
            };
        }

        // 4. Sizing, Comparisons & Guides
        if (pathname === '/sizing' || pathname.includes('guide') || pathname.includes('vs')) {
            const isCleanVsReplace = pathname.includes('clean-vs-replace');
            return {
                text: 'Free $0 Estimate',
                icon: Calendar,
                href: isCleanVsReplace ? '/contact?service=clean-vs-replace' : '/contact',
                gaEvent: 'click_to_book_consult',
                gaLabel: 'Sticky Bottom Guide Consult'
            };
        }

        // 5. Default Site-Wide CTA
        return {
            text: 'Free $0 Estimate',
            icon: Calendar,
            href: '/contact',
            gaEvent: 'click_to_book',
            gaLabel: 'Sticky Bottom Book'
        };
    };

    const cta = getCtaConfig();

    const handleInlineShopJump = (e: React.MouseEvent<HTMLAnchorElement>) => {
        trackFunnelEvent('click_to_shop_sticky', { category: 'Mobile Conversion', label: 'Sticky Bottom Shop ACs' });
        if (typeof document === 'undefined') return;
        const modelsEl =
            document.getElementById('warehouse-inventory') ||
            document.getElementById('qualifying-models-grid') ||
            document.getElementById('primary-guide-models') ||
            document.getElementById('in-stock-waipahu-models') ||
            document.getElementById('quiet-bedroom-models');
        if (modelsEl) {
            e.preventDefault();
            modelsEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    };

    const handleInlineEstimateJump = (e: React.MouseEvent<HTMLAnchorElement>) => {
        trackFunnelEvent(cta.gaEvent, { category: 'Mobile Conversion', label: cta.gaLabel });
        if (typeof document === 'undefined') return;

        if (isOnShopPage && typeof window !== 'undefined') {
            e.preventDefault();
            window.dispatchEvent(
                new CustomEvent('ahac:prefill-estimate', {
                    detail: {
                        service: 'Waipahu Warehouse Pickup Inquiry',
                        notes: 'Mobile Sticky Bar Callback / Hold Unit Inquiry on /shop',
                    },
                })
            );
            window.setTimeout(() => {
                const topForm = document.getElementById('shop-top-callback') || document.getElementById('quick-estimate');
                topForm?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 80);
            return;
        }

        const inlineFormIds = [
            'hero-quick-callback',
            'shop-top-callback',
            'quick-estimate',
            'install-contact-fields',
            'install-form',
            'cleaning-form',
            'repair-contact-fields',
            'repair-triage-form',
            'diagnostic-form',
            'error-form',
            'leak-form',
            'breaker-form',
        ];

        let targetEl: HTMLElement | null = null;
        for (const id of inlineFormIds) {
            const candidate = document.getElementById(id);
            if (candidate) {
                targetEl = candidate;
                break;
            }
        }

        if (!targetEl) {
            targetEl = document.querySelector<HTMLElement>('[data-lead-capture="true"]');
        }

        if (targetEl) {
            e.preventDefault();
            targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
            window.setTimeout(() => {
                const firstInput = targetEl?.querySelector<HTMLInputElement>(
                    'input[type="text"]:not([tabindex="-1"]), input[type="tel"]'
                );
                firstInput?.focus({ preventScroll: true });
            }, 420);
        }
    };

    return (
        <div
            style={{
                transform: isVisible ? 'translateY(0)' : 'translateY(100%)',
                opacity: isVisible ? 1 : 0,
                transition: 'transform 0.3s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.3s ease',
                paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 8px)'
            }}
            className="fixed bottom-0 left-0 w-full z-50 flex flex-col md:hidden bg-slate-900 border-t border-slate-800 shadow-[0_-10px_30px_rgba(0,0,0,0.5)]"
        >
            {/* Free Estimates ($0) • Upfront Quotes Trust Banner */}
            <div className="w-full bg-slate-950/95 border-b border-white/10 px-3 py-1 flex items-center justify-between text-[10px] text-slate-300">
                <div className="flex items-center gap-1.5 font-medium truncate">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0"></span>
                    <span className="text-emerald-400 font-bold uppercase tracking-wider text-[9px]">Free Estimates</span>
                    <span className="text-slate-500">•</span>
                    <span className="truncate text-slate-200">$0 Free Install &amp; Cleaning Estimates</span>
                </div>
                <span className="text-cyan-400 font-mono text-[9px] uppercase tracking-wider shrink-0 pl-1">
                    Waipahu Direct
                </span>
            </div>

            <div className="flex w-full p-2 gap-1.5">
                {/* Call Now (DNI Tracking & Direct Dispatch Framing) */}
                <a 
                    href="tel:808-488-1111"
                    onClick={() => trackFunnelEvent('click_to_call', { category: 'Mobile Conversion', cta_location: 'mobile_sticky_bottom', label: 'Sticky Bottom Call', phone_number: '808-488-1111' })}
                    className={`${totalCartCount > 0 || !isOnShopPage ? 'px-2.5 shrink-0' : 'flex-1'} bg-slate-800 hover:bg-slate-700 text-white font-black uppercase tracking-wider text-[11px] py-2 min-h-[48px] rounded-lg flex flex-col items-center justify-center transition-colors border border-slate-700 active:scale-95 leading-tight`}
                >
                    <div className="flex items-center gap-1">
                        <Phone className="size-3.5 text-primary shrink-0" />
                        <span>Call</span>
                    </div>
                    <span className="text-[9px] text-cyan-300 font-normal normal-case tracking-normal">488-1111</span>
                </a>
                
                {/* If user has items in cart, surface BOTH 1-Tap Express Cart AND $0 Estimate so installation shoppers never lose lead CTA */}
                {totalCartCount > 0 ? (
                    <>
                        <button
                            type="button"
                            onClick={() => {
                                trackFunnelEvent('open_cart_sticky', { category: 'Mobile Conversion', label: 'Sticky Bottom Cart Accelerator' });
                                openCart();
                            }}
                            className="flex-1 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black uppercase tracking-wider text-[11px] py-2 min-h-[48px] rounded-lg flex items-center justify-center gap-1.5 transition-colors shadow-[0_0_15px_rgba(16,185,129,0.4)] active:scale-95"
                        >
                            <ShoppingCart className="size-3.5 shrink-0" />
                            <span className="truncate">Cart ({totalCartCount})</span>
                        </button>
                        <Link
                            href={cta.href}
                            prefetch={false}
                            onClick={handleInlineEstimateJump}
                            className="px-3 shrink-0 bg-primary/20 hover:bg-primary border border-primary/50 text-cyan-200 hover:text-slate-950 font-black uppercase tracking-wider text-[10px] py-2 min-h-[48px] rounded-lg flex items-center justify-center gap-1 transition-colors active:scale-95"
                        >
                            <cta.icon className="size-3.5 shrink-0" />
                            <span>$0 Est.</span>
                        </Link>
                    </>
                ) : (
                    <>
                        {!isOnShopPage && (
                            <Link
                                href="/shop"
                                prefetch={false}
                                onClick={handleInlineShopJump}
                                className="flex-1 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 font-black uppercase tracking-wider text-[11px] py-2 min-h-[48px] rounded-lg flex items-center justify-center gap-1.5 transition-colors active:scale-95"
                            >
                                <ShoppingCart className="size-3.5 text-emerald-400 shrink-0" />
                                <span className="truncate">Shop $395+</span>
                            </Link>
                        )}
                        <Link 
                            href={cta.href}
                            prefetch={false}
                            onClick={handleInlineEstimateJump}
                            className="flex-1 bg-primary hover:bg-cyan-300 text-slate-950 font-black uppercase tracking-wider text-[11px] py-2 min-h-[48px] rounded-lg flex items-center justify-center gap-1.5 transition-colors shadow-[0_0_15px_rgba(0,174,239,0.4)] active:scale-95"
                        >
                            <cta.icon className="size-3.5 shrink-0" />
                            <span className="truncate">{cta.text}</span>
                        </Link>
                    </>
                )}
            </div>
        </div>
    );
}
