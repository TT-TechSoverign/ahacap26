'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useRef, Suspense } from 'react';
import { detectAndPersistAiSearchSource, trackFunnelEvent } from '@/lib/tracking';

function RouteTrackerContent() {
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const isInitialMount = useRef(true);

    useEffect(() => {
        if (pathname?.startsWith('/admin') || pathname?.startsWith('/dev-os')) {
            return;
        }
        try {
            const aiAttribution = detectAndPersistAiSearchSource();
            if (aiAttribution?.isNewSessionAttribution) {
                trackFunnelEvent('ai_search_referral', {
                    category: 'AI Search Discovery',
                    ai_engine: aiAttribution.engine,
                    landing_path: pathname,
                });
            }

            // Initial document load already fires page_view via gtag('config', 'G-MYJZTZFXQV') & GTM; only fire manually on SPA navigations
            if (isInitialMount.current) {
                isInitialMount.current = false;
                return;
            }

            if (typeof window !== 'undefined' && Array.isArray((window as any).dataLayer)) {
                const safeSearchParams = new URLSearchParams(searchParams?.toString() || '');
                for (const piiKey of ['notes', 'email', 'phone', 'name', 'full_name', 'address']) {
                    safeSearchParams.delete(piiKey);
                }
                const search = safeSearchParams.toString();
                const pagePath = pathname + (search ? `?${search}` : '');

                (window as any).dataLayer.push({
                    event: 'page_view',
                    page_path: pagePath,
                    page_title: document.title,
                    ...(aiAttribution?.engine ? { ai_discovery_source: aiAttribution.engine } : {}),
                });

                if (typeof (window as any).gtag === 'function') {
                    (window as any).gtag('event', 'page_view', {
                        page_path: pagePath,
                        page_title: document.title,
                        ...(aiAttribution?.engine ? { ai_discovery_source: aiAttribution.engine } : {}),
                    });
                }
            }
        } catch (e) {
            // Silently swallow tracking exceptions on strict privacy browsers
        }
    }, [pathname, searchParams]);

    // Universal delegated click_to_call attribution across all 108 canonical routes
    useEffect(() => {
        if (typeof document === 'undefined') return;

        const handleDocumentClick = (e: MouseEvent) => {
            try {
                if (window.location.pathname.startsWith('/admin') || window.location.pathname.startsWith('/dev-os')) {
                    return;
                }
                const target = e.target as HTMLElement | null;
                const anchor = target?.closest?.('a[href^="tel:"]') as HTMLAnchorElement | null;
                if (!anchor) return;

                const rawHref = anchor.getAttribute('href') || '';
                const phoneNumber = rawHref.replace(/^tel:/i, '').trim();
                const linkText = (anchor.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 64);
                const inCartDrawer = Boolean(anchor.closest('[data-cart-drawer], #cart-drawer-footer'));
                const isCheckoutPage = window.location.pathname.startsWith('/checkout');
                const inNav = Boolean(anchor.closest('header, nav'));
                const inFooter = Boolean(anchor.closest('footer'));
                const ctaLocation = inCartDrawer
                    ? 'cart_drawer'
                    : isCheckoutPage
                      ? 'checkout'
                      : inNav
                        ? 'header_nav'
                        : inFooter
                          ? 'footer'
                          : 'page_body';

                trackFunnelEvent('click_to_call', {
                    category: 'Phone Conversion',
                    phone_number: phoneNumber || '808-488-1111',
                    cta_location: ctaLocation,
                    label: linkText || 'Phone Link',
                });
            } catch {
                // Never block native tel: navigation
            }
        };

        document.addEventListener('click', handleDocumentClick, { passive: true });
        return () => document.removeEventListener('click', handleDocumentClick);
    }, []);

    return null;
}

export function GTMRouteTracker() {
    return (
        <Suspense fallback={null}>
            <RouteTrackerContent />
        </Suspense>
    );
}
