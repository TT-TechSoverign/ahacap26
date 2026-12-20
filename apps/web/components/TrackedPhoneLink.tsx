'use client';

import { trackFunnelEvent } from '@/lib/tracking';

export function TrackedPhoneLink({ phone, display, className, eventLabel = 'Footer Phone Link' }: { phone: string, display: string, className?: string, eventLabel?: string }) {
    return (
        <a 
            href={`tel:${phone}`} 
            className={className}
            onClick={() => {
                trackFunnelEvent('click_to_call', {
                    category: 'Phone Conversion',
                    cta_location: 'tracked_phone_link',
                    label: eventLabel,
                    phone_number: phone,
                });
            }}
        >
            {display}
        </a>
    );
}
