'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, MapPin, AlertTriangle } from 'lucide-react';
import { checkOahuDeliveryZip } from '@/lib/oahu-zip-coverage';
import { safeStorage } from '@/lib/safe-storage';
import { trackFunnelEvent } from '@/lib/tracking';

const ZIP_STORAGE_KEY = 'ahac_delivery_zip_v1';

interface OahuZipCheckProps {
    onSwitchToPickup: () => void;
}

/**
 * Optional, zero-friction 5-digit Oahu ZIP coverage check shown only in delivery mode.
 * Covered ZIP -> green confirmation. Excluded / off-island ZIP -> 1-tap switch to Free Waipahu Pickup.
 */
export function OahuZipCheck({ onSwitchToPickup }: OahuZipCheckProps) {
    const [zip, setZip] = useState('');

    useEffect(() => {
        const saved = safeStorage.getItem(ZIP_STORAGE_KEY, 'local');
        if (saved && /^\d{5}$/.test(saved)) setZip(saved);
    }, []);

    const result = checkOahuDeliveryZip(zip);

    const handleChange = (value: string) => {
        const digits = value.replace(/\D/g, '').slice(0, 5);
        setZip(digits);
        if (digits.length === 5) {
            safeStorage.setItem(ZIP_STORAGE_KEY, digits, 'local');
            const r = checkOahuDeliveryZip(digits);
            trackFunnelEvent('delivery_zip_check', { zip_status: r.status });
        }
    };

    return (
        <div className="space-y-2 p-3 rounded-xl bg-slate-950/60 border border-cyan-500/20 text-left">
            <label htmlFor="oahu-zip-check" className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-cyan-300">
                <MapPin className="size-3.5 shrink-0" />
                Instant $50 Delivery ZIP Check (Optional)
            </label>
            <input
                id="oahu-zip-check"
                type="text"
                inputMode="numeric"
                autoComplete="postal-code"
                maxLength={5}
                value={zip}
                onChange={(e) => handleChange(e.target.value)}
                placeholder="Oahu ZIP e.g. 96734"
                className="w-full h-10 rounded-lg bg-slate-900 border border-white/15 px-3 text-base sm:text-xs text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
            />
            {result.status === 'covered_delivery' && (
                <div role="status" className="flex items-start gap-2 p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-[11px] text-emerald-200 leading-snug">
                    <CheckCircle2 className="size-4 shrink-0 mt-0.5 text-emerald-400" />
                    <div>
                        <strong className="text-emerald-300">{result.headline}</strong>
                        <div className="text-slate-300 mt-0.5">{result.detail}</div>
                    </div>
                </div>
            )}
            {(result.status === 'pickup_only_oahu' || result.status === 'neighbor_island' || result.status === 'mainland') && (
                <div role="alert" className="space-y-2 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-100 leading-snug">
                    <div className="flex items-start gap-2">
                        <AlertTriangle className="size-4 shrink-0 mt-0.5 text-amber-400" />
                        <div>
                            <strong className="text-amber-300">{result.headline}</strong>
                            <div className="text-slate-300 mt-0.5">{result.detail}</div>
                        </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        <button
                            type="button"
                            onClick={onSwitchToPickup}
                            className="py-2 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-header font-black text-[11px] uppercase tracking-wider"
                        >
                            Switch to Free Waipahu Pickup ($0)
                        </button>
                        <Link
                            href="/window-ac-installation"
                            className="py-2 px-3 rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 text-white font-header font-bold text-[11px] uppercase tracking-wider text-center"
                        >
                            Request $0 Install Estimate
                        </Link>
                    </div>
                </div>
            )}
        </div>
    );
}
