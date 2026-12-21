/**
 * Shared Zero-Dead-End Inline Lead Capture Opener & Focus Helper
 * - Automatically expands any closed ancestor <details> wrappers before scrolling/focusing
 * - Prioritizes Frame-1 Hero / Buy-Box callbacks over 4,000px-deep footer forms
 * - Bridges unmounted PDP ('ahac:open-pdp-callback') and Homepage ('ahac:open-home-hero-callback') forms
 */

export interface LeadCapturePrefill {
    service?: string;
    notes?: string;
    city?: string;
    btu?: number;
}

export function openAncestorDetails(el: HTMLElement | null): boolean {
    if (!el) return false;
    let didOpen = false;
    if (el instanceof HTMLDetailsElement && !el.open) {
        el.open = true;
        didOpen = true;
    }
    let parent = el.parentElement;
    while (parent) {
        if (parent instanceof HTMLDetailsElement && !parent.open) {
            parent.open = true;
            didOpen = true;
        }
        parent = parent.parentElement;
    }
    return didOpen;
}

export function focusLeadFormElement(
    targetEl: HTMLElement | null,
    block: ScrollLogicalPosition = 'center'
): boolean {
    if (!targetEl || typeof window === 'undefined') return false;
    openAncestorDetails(targetEl);
    window.requestAnimationFrame(() => {
        targetEl.scrollIntoView({ behavior: 'smooth', block });
        window.setTimeout(() => {
            const firstInput = targetEl.querySelector<HTMLInputElement>(
                'input[name="name"], input[name="full_name"], input[name="first_name"], input[type="text"]:not([tabindex="-1"]), input[type="tel"]'
            );
            firstInput?.focus({ preventScroll: true });
        }, 300);
    });
    return true;
}

export function focusTopmostLeadCaptureForm(options?: {
    explicitId?: string;
    fallbackIds?: string[];
    prefill?: LeadCapturePrefill;
}): boolean {
    if (typeof window === 'undefined' || typeof document === 'undefined') return false;
    const pathname = window.location.pathname || '';

    if (options?.prefill && (options.prefill.service || options.prefill.notes || options.prefill.city)) {
        window.dispatchEvent(
            new CustomEvent('ahac:prefill-estimate', {
                detail: options.prefill,
            })
        );
    }

    // 1. Product Detail Pages (/shop/<id>-<slug>): trigger Frame-1 unmounted callback drawer
    if (/^\/shop\/\d+-/.test(pathname)) {
        window.dispatchEvent(
            new CustomEvent('ahac:open-pdp-callback', {
                detail: {
                    mode: 'install',
                    ...(options?.prefill || {}),
                },
            })
        );
        return true;
    }

    // 2. Main /shop Catalog: open & focus #shop-top-callback right below Hero
    if (pathname === '/shop') {
        window.dispatchEvent(
            new CustomEvent('ahac:prefill-estimate', {
                detail: options?.prefill || {},
            })
        );
        window.setTimeout(() => {
            const topShopEl = document.getElementById('shop-top-callback') || document.getElementById('quick-estimate');
            focusLeadFormElement(topShopEl, 'center');
        }, 70);
        return true;
    }

    // 3. Homepage (/): mount & focus Frame-1 Hero callback without scrolling 1,600px down
    if (pathname === '/' && !options?.explicitId) {
        const existingHeroEl = document.getElementById('hero-quick-callback');
        if (existingHeroEl) {
            return focusLeadFormElement(existingHeroEl, 'center');
        }
        window.dispatchEvent(
            new CustomEvent('ahac:open-home-hero-callback', {
                detail: options?.prefill || {},
            })
        );
        return true;
    }

    // 4. Explicit non-generic target ID (e.g. #pillar-hero-callback, #install-contact-fields, #cleaning-form)
    if (options?.explicitId && options.explicitId !== 'quick-estimate') {
        const explicitEl = document.getElementById(options.explicitId);
        if (explicitEl) {
            return focusLeadFormElement(explicitEl, 'center');
        }
    }

    // 5. Topmost [data-lead-capture="true"] in DOM order (matches Frame-1 <details> #*-hero-callback & order-1 service forms)
    const topmostLeadNode = document.querySelector<HTMLElement>('[data-lead-capture="true"]');
    if (topmostLeadNode) {
        return focusLeadFormElement(topmostLeadNode, 'center');
    }

    // 6. Fallback explicit ID list
    const defaultIds = options?.fallbackIds || [
        'pdp-top-callback',
        'pdp-buybox-callback',
        'shop-top-callback',
        'install-contact-fields',
        'install-form',
        'cleaning-form',
        'repair-contact-fields',
        'repair-triage-form',
        'diagnostic-form',
        'error-form',
        'leak-form',
        'breaker-form',
        'quick-estimate',
    ];
    for (const id of defaultIds) {
        const el = document.getElementById(id);
        if (el) {
            return focusLeadFormElement(el, 'center');
        }
    }

    return false;
}
