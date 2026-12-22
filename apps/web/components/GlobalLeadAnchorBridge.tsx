'use client';

import { useEffect } from 'react';
import { focusTopmostLeadCaptureForm } from '@/lib/lead-scroll';
import { trackFunnelEvent } from '@/lib/tracking';

/**
 * Delegated bubble-phase interceptor across all 120 routes:
 * 1. `<a href="#quick-estimate">`: Runs AFTER any component synthetic `onClick` (preserving `ahac:prefill-estimate`
 *    event dispatches) and automatically expands closed Frame-1 `<details>` callbacks + focuses the Name input.
 * 2. `<a href="tel:...">`: Ensures 100% of phone hotline clicks across every page, table, error banner, and FAQ
 *    dispatch `click_to_call` (deduplicated within 400ms in `lib/tracking.ts` so `<TrackedPhoneLink>` never double-fires).
 */
export function GlobalLeadAnchorBridge() {
    useEffect(() => {
        if (typeof document === 'undefined') return;
        const handleDocumentClick = (event: MouseEvent) => {
            const target = event.target as HTMLElement | null;
            const telAnchor = target?.closest?.('a[href^="tel:"]') as HTMLAnchorElement | null;
            if (telAnchor) {
                trackFunnelEvent('click_to_call', {
                    category: 'Phone Conversion',
                    location: `delegated_${(typeof window !== 'undefined' ? window.location.pathname : '/') || '/'}`,
                    phone_number: '808-488-1111',
                });
                return;
            }
            if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
                return;
            }
            const anchor = target?.closest?.('a[href="#quick-estimate"]') as HTMLAnchorElement | null;
            if (!anchor) return;
            if (focusTopmostLeadCaptureForm()) {
                event.preventDefault();
            }
        };
        document.addEventListener('click', handleDocumentClick);
        return () => document.removeEventListener('click', handleDocumentClick);
    }, []);

    return null;
}
