'use client';

import { useEffect } from 'react';
import { focusTopmostLeadCaptureForm } from '@/lib/lead-scroll';

/**
 * Delegated bubble-phase interceptor for `<a href="#quick-estimate">` across all 120 routes.
 * - Runs AFTER any component synthetic `onClick` (preserving `ahac:prefill-estimate` event dispatches).
 * - Automatically expands closed Frame-1 `<details>` callbacks (or mounts Homepage/PDP Frame-1 callbacks)
 *   and focuses the Name input instead of jumping 2,500–5,000px to bottom forms.
 */
export function GlobalLeadAnchorBridge() {
    useEffect(() => {
        if (typeof document === 'undefined') return;
        const handleDocumentClick = (event: MouseEvent) => {
            if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
                return;
            }
            const target = event.target as HTMLElement | null;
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
