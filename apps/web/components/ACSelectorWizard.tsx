'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { isCampaignActive, generateProductSlug } from '@/lib/utils';
import { INITIAL_CATALOG_PRODUCTS } from '@/lib/catalog-seed';
import { startExpressPickupCheckout } from '@/lib/express-pickup';
import { fetchLiveCatalogProducts } from '@/lib/use-live-inventory';
import { getProductImages } from '@/lib/product-images';
import { useCart } from '@/context/CartContext';
import { Button } from '@/components/ui/Button';
import { sendGAEvent } from '@next/third-parties/google';
import { appendLeadAttribution, trackFunnelEvent, trackEcommerceEvent, buildGa4EcommerceItem } from '@/lib/tracking';
import { getActiveAbVariantsString, trackAbCtaClick, useAbVariant } from '@/lib/ab-testing';
import { expandBareOahuZipToTown } from '@/lib/oahu-zip-coverage';
import { hasValidPromoPrice } from '@/lib/quick-find';
import Link from 'next/link';
import { ProtectedEmailLink } from './ProtectedEmailLink';
import { QuickEstimateCapture } from './QuickEstimateCapture';
import Image from 'next/image';
import { 
    Settings, 
    Home, 
    Sun, 
    User, 
    Check, 
    ArrowRight, 
    ArrowLeft, 
    Zap, 
    Phone, 
    Sparkles, 
    Wrench, 
    Wind, 
    Shield, 
    Truck, 
    Plus, 
    Minus, 
    AlertTriangle,
    Snowflake,
    Flame,
    ShoppingCart,
    Lock,
    Loader2
} from 'lucide-react';

interface Product {
    id: number;
    name: string;
    price: number;
    category: string;
    subcategory?: string;
    stock: number;
    image_url?: string;
    btu?: number;
    voltage?: string;
    coverage?: string;
    coverage_aham?: string;
    coverage_oahu?: string;
    sizing_notes?: string;
    min_window_height?: string;
    min_window_width?: string;
    max_window_width?: string;
    chassis_type?: string;
    shipping_weight?: string;
    ceer_rating?: string;
    dry_air_flow_cfm?: string;
    noise_level?: string;
    dehumidification?: string;
    performance_specs?: string;
    key_spec?: string;
    dimensions?: string;
    weight?: string;
    warranty?: string;
    promo_price?: number | null;
    discount_percent?: number | null;
}

export function ACSelectorWizard() {
    const { items: cartItems, addToCart, openCart, syncInventory } = useCart();
    const wizardTopRef = useRef<HTMLDivElement>(null);
    const hasFiredWizardStartRef = useRef(false);
    const fulfillmentAbVariant = useAbVariant('exp_quickshop_fulfillment');
    const cardExpressAbVariant = useAbVariant('exp_card_express_cta');
    const leadAbVariant = useAbVariant('exp_lead_cta_copy');
    const [sizingFulfillment, setSizingFulfillment] = useState<'pickup' | 'delivery'>('pickup');
    const [userChoseFulfillment, setUserChoseFulfillment] = useState(false);

    // Step state
    const [step, setStep] = useState(1);
    const [expressLoadingId, setExpressLoadingId] = useState<number | null>(null);
    const [expressError, setExpressError] = useState<{ id: number; message: string } | null>(null);

    // In-card 2-field $0 Hold / Install Estimate Drawer state (Step 5 cards)
    const [openLeadUnitId, setOpenLeadUnitId] = useState<number | null>(null);
    const [cardLeadMode, setCardLeadMode] = useState<'hold' | 'install'>('install');
    const [cardLeadName, setCardLeadName] = useState('');
    const [cardLeadPhone, setCardLeadPhone] = useState('');
    const [cardLeadCity, setCardLeadCity] = useState('');
    const [cardLeadTrap, setCardLeadTrap] = useState('');
    const [cardLeadSubmitting, setCardLeadSubmitting] = useState(false);
    const [cardLeadError, setCardLeadError] = useState('');
    const [cardLeadSuccessId, setCardLeadSuccessId] = useState<number | null>(null);
    
    // Core parameters (Defaults matching typical rooms)
    const [width, setWidth] = useState<number>(12);
    const [length, setLength] = useState<number>(15);
    const [isKitchen, setIsKitchen] = useState<boolean>(false);
    const [ceilHeight, setCeilHeight] = useState<'standard' | 'high' | 'vaulted'>('standard');
    const [insulation, setInsulation] = useState<'good' | 'poor'>('good');
    const [region, setRegion] = useState<'standard' | 'leeward' | 'windward' | 'urban'>('standard');
    const [sunExposure, setSunExposure] = useState<'shaded' | 'moderate' | 'sunny'>('moderate');
    const [occupants, setOccupants] = useState<number>(2);
    const [openingType, setOpeningType] = useState<'window' | 'wall_sleeve'>('window');

    // Catalog state initialized immediately with canonical seed so Step 5 never flashes empty
    const [products, setProducts] = useState<Product[]>(INITIAL_CATALOG_PRODUCTS);
    const [loadingProducts, setLoadingProducts] = useState<boolean>(false);
    const [loadError, setLoadError] = useState<string>('');

    // Load live products on mount via shared deduplicated cache + listen for 409 inventory refresh
    useEffect(() => {
        let active = true;
        const loadProducts = async (force = false) => {
            try {
                const data = await fetchLiveCatalogProducts(force);
                if (!active) return;
                if (Array.isArray(data) && data.length > 0) {
                    setProducts(
                        data.map((item: any) => ({
                            ...item,
                            stock:
                                typeof item.sellable_stock === 'number'
                                    ? Math.max(0, Number(item.sellable_stock))
                                    : Math.max(0, Number(item.stock ?? 0)),
                        }))
                    );
                }
            } catch (err: any) {
                console.error("Error loading products in ACSelectorWizard:", err);
            } finally {
                if (active) setLoadingProducts(false);
            }
        };
        loadProducts(false);
        const onRefresh = () => loadProducts(true);
        window.addEventListener('ahac:inventory-refresh', onRefresh);
        
        // Track wizard start event in GA4 + Dev OS funnel beacon (once per mount)
        sendGAEvent('event', 'sizing_wizard_start', { event_category: 'Sizing', event_label: 'AC Sizing Wizard Opened' });
        if (!hasFiredWizardStartRef.current) {
            hasFiredWizardStartRef.current = true;
            trackFunnelEvent('sizing_wizard_start', {
                opening_type: openingType,
                default_area: width * length,
            });
        }
        return () => {
            active = false;
            window.removeEventListener('ahac:inventory-refresh', onRefresh);
        };
    }, []);

    useEffect(() => {
        const resetLoading = () => setExpressLoadingId(null);
        window.addEventListener('pageshow', resetLoading);
        return () => window.removeEventListener('pageshow', resetLoading);
    }, []);

    // Load previously calculated session on mount
    useEffect(() => {
        try {
            const saved = sessionStorage.getItem('ahac_sizing_session');
            if (saved) {
                const parsed = JSON.parse(saved);
                if (parsed.width) setWidth(Number(parsed.width));
                if (parsed.length) setLength(Number(parsed.length));
                if (parsed.isKitchen !== undefined) setIsKitchen(Boolean(parsed.isKitchen));
                if (parsed.ceilHeight) setCeilHeight(parsed.ceilHeight);
                if (parsed.insulation) setInsulation(parsed.insulation);
                if (parsed.region) setRegion(parsed.region);
                if (parsed.sunExposure) setSunExposure(parsed.sunExposure);
                if (parsed.occupants) setOccupants(Number(parsed.occupants));
                if (parsed.openingType === 'wall_sleeve' || parsed.openingType === 'window') setOpeningType(parsed.openingType);
            }
        } catch (e) {
            console.error("Failed to restore sizing session:", e);
        }
    }, []);

    // Sizing Calculation & Persistence
    const calculation = useMemo(() => {
        const area = width * length;
        
        // Continuous BTU Sizing Curve (smooth across 100–600+ sq ft with zero 2,000-BTU step cliffs)
        let baseBtu = 6000;
        if (area > 100 && area <= 200) {
            baseBtu = 6000 + ((area - 100) / 100) * 2500; // 100 -> 6,000 | 200 -> 8,500
        } else if (area > 200 && area <= 260) {
            baseBtu = 8500 + ((area - 200) / 60) * 3500;  // 200 -> 8,500 | 260 -> 12,000
        } else if (area > 260 && area <= 350) {
            baseBtu = 12000 + ((area - 260) / 90) * 3000; // 260 -> 12,000 | 350 -> 15,000
        } else if (area > 350 && area <= 420) {
            baseBtu = 15000 + ((area - 350) / 70) * 3000; // 350 -> 15,000 | 420 -> 18,000
        } else if (area > 420) {
            baseBtu = 18000 + ((area - 420) / 180) * 5500;
        }

        // Ceiling Height Modifier
        if (ceilHeight === 'high') baseBtu *= 1.10;
        if (ceilHeight === 'vaulted') baseBtu *= 1.20;

        // Sun Exposure Modifier
        if (sunExposure === 'shaded') baseBtu *= 0.90;
        if (sunExposure === 'sunny') baseBtu *= 1.10;

        // Oahu Micro-climate Region Modifier
        let regionModifier = 1.0;
        if (region === 'leeward') regionModifier = 1.15; // +15% for Kapolei, Ewa Beach, Waianae (intense sun & heat)
        if (region === 'windward') regionModifier = 0.95; // -5% for Kailua, Kaneohe (cooling trade winds)
        if (region === 'urban') regionModifier = 1.10;    // +10% for Honolulu Metro (urban heat island effect)
        baseBtu *= regionModifier;

        // Insulation Modifier
        if (insulation === 'poor') baseBtu *= 1.15;

        // Kitchen cooking load adjustment
        if (isKitchen) baseBtu += 4000;

        // Occupant heat load adjustment
        if (occupants > 2) baseBtu += (occupants - 2) * 600;

        const recommendedBtu = Math.round(baseBtu);

        // Save session state to sessionStorage
        if (typeof window !== 'undefined') {
            try {
                sessionStorage.setItem('ahac_sizing_session', JSON.stringify({
                    width, length, isKitchen, ceilHeight, insulation, region, sunExposure, occupants, openingType, recommendedBtu
                }));
            } catch (e) {
                console.error("sessionStorage write failed", e);
            }
        }

        return { area, recommendedBtu };
    }, [width, length, isKitchen, ceilHeight, insulation, region, sunExposure, occupants, openingType]);

    // Match products with sizing rules — strictly filter p.stock > 0 & openingType (Window vs 26" Condo Wall Sleeve)
    const matches = useMemo(() => {
        const reqBtu = calculation.recommendedBtu;
        const PRIORITY_RANK: Record<number, number> =
            openingType === 'wall_sleeve'
                ? { 15: 1, 14: 2, 13: 3, 8: 4, 9: 5 }
                : { 1: 1, 5: 2, 3: 3, 4: 4, 11: 5, 6: 6, 7: 7, 8: 8, 9: 9, 12: 10 };
        
        // Filter out non-cooling sleeve accessories, out-of-stock units, and mismatched chassis types
        // (Side-vented LG window units overheat inside solid 26" condo sleeves; GE 26" built-ins are rear-breather wall units)
        const coolingUnits = products.filter(
            p =>
                p.stock > 0 &&
                p.btu &&
                p.btu > 0 &&
                p.subcategory !== 'casement' &&
                p.category === 'WINDOW_AC' &&
                (openingType === 'wall_sleeve'
                    ? p.subcategory === 'ge' || p.subcategory === 'universal_fit'
                    : p.subcategory !== 'ge')
        );

        const evaluated = coolingUnits.map(product => {
            const productBtu = product.btu || 0;
            const diffPercent = (productBtu - reqBtu) / reqBtu;
            // Include 14k 115V LW1522FVSM (ID 5) up to 18,000 BTU so standard 115V homes always see the strongest 115V plug option
            const isMax115vBridge = product.id === 5 && reqBtu >= 11500 && reqBtu <= 18000;
            // Include $395 8k Standard LW8024RD (ID 11) for budget small bedrooms (5,500–8,500 BTU)
            const isBudgetBedroomOption = product.id === 11 && reqBtu >= 5500 && reqBtu <= 8800;
            
            let compatibility: 'PERFECT' | 'OVERSIZED' | 'UNDERSIZED' | 'EXTREME' = 'PERFECT';
            if (diffPercent < -0.15 && !isMax115vBridge) {
                compatibility = 'UNDERSIZED';
            } else if (diffPercent > 0.40 && !isBudgetBedroomOption) {
                compatibility = 'EXTREME';
            } else if (diffPercent > 0.25) {
                compatibility = 'OVERSIZED';
            }

            return {
                ...product,
                diffPercent,
                compatibility
            };
        });

        const matched = evaluated
            .filter(p => p.compatibility === 'PERFECT' || p.compatibility === 'OVERSIZED')
            .sort((a, b) => {
                if (a.compatibility !== b.compatibility) {
                    return a.compatibility === 'PERFECT' ? -1 : 1;
                }
                const absDiffDelta = Math.abs(a.diffPercent) - Math.abs(b.diffPercent);
                if (Math.abs(absDiffDelta) > 0.08) {
                    return absDiffDelta;
                }
                return (PRIORITY_RANK[a.id] ?? 99) - (PRIORITY_RANK[b.id] ?? 99);
            });

        // High-demand fallback (> 24,000 BTU): surface highest-BTU in-stock units so Step 5 never renders 0 purchasable cards
        if (matched.length === 0 && coolingUnits.length > 0) {
            return [...coolingUnits]
                .sort((a, b) => (b.btu || 0) - (a.btu || 0))
                .slice(0, 2)
                .map(p => ({
                    ...p,
                    diffPercent: ((p.btu || 0) - reqBtu) / reqBtu,
                    compatibility: 'PERFECT' as const,
                }));
        }

        return matched;
    }, [products, calculation.recommendedBtu, openingType]);

    // Handle complete sizing calculation step, prefill page-level #quick-estimate & scroll results into mobile viewport
    useEffect(() => {
        if (step === 5) {
            if (typeof window !== 'undefined') {
                if (wizardTopRef.current) {
                    wizardTopRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
                const activeRegionLabel =
                    region === 'leeward' ? 'Leeward Oahu (Kapolei/Ewa)' :
                    region === 'windward' ? 'Windward Oahu (Kailua/Kaneohe)' :
                    region === 'urban' ? 'Honolulu / Urban Metro' : 'Standard Oahu';
                const notes = `Oahu Sizing Wizard Result: Room size is ${width}x${length} ft (${calculation.area} sq ft). Calculated load is ${calculation.recommendedBtu.toLocaleString()} BTU. Ceiling: ${ceilHeight}, Insulation: ${insulation}, Exposure: ${sunExposure}, Kitchen: ${isKitchen ? 'Yes' : 'No'}, Occupants: ${occupants}, Region: ${activeRegionLabel}.`;
                window.dispatchEvent(
                    new CustomEvent('ahac:prefill-estimate', {
                        detail: {
                            service: 'Window AC Installation',
                            notes,
                        },
                    })
                );
            }
            sendGAEvent('event', 'sizing_wizard_complete', {
                event_category: 'Sizing',
                event_label: 'AC Sizing Calculation Shown',
                value: calculation.recommendedBtu,
                custom_area: calculation.area,
                custom_region: region
            });
            trackFunnelEvent('sizing_load_calculated', {
                btu: calculation.recommendedBtu,
                area: calculation.area,
                region: region,
                room_width: width,
                room_length: length,
            });
        }
    }, [step, calculation.recommendedBtu, calculation.area, region, width, length, ceilHeight, insulation, sunExposure, isKitchen, occupants]);

    // Handle pro help dispatch click
    const handleProHelpClick = () => {
        sendGAEvent('event', 'sizing_wizard_pro_lead', {
            event_category: 'Lead',
            event_label: 'AC Sizing Redirected to Dispatch'
        });
        trackFunnelEvent('sizing_pro_lead_click', {
            btu: calculation.recommendedBtu,
            area: calculation.area,
            region: region,
        });
    };

    useEffect(() => {
        if (!userChoseFulfillment && fulfillmentAbVariant === 'B') {
            setSizingFulfillment('delivery');
        }
    }, [fulfillmentAbVariant, userChoseFulfillment]);

    const handleCardLeadSubmit = async (e: React.FormEvent, product: Product, activePrice: number) => {
        e.preventDefault();
        if (cardLeadSubmitting) return;
        setCardLeadError('');
        if (cardLeadName.trim().length < 2) {
            setCardLeadError('Please enter your name so dispatch knows who to ask for.');
            return;
        }
        if (cardLeadPhone.replace(/\D/g, '').length < 7) {
            setCardLeadError('Please enter a valid 10-digit Oahu phone number (e.g. 808-222-3456).');
            return;
        }
        setCardLeadSubmitting(true);
        trackAbCtaClick('exp_lead_cta_copy', leadAbVariant, 'sizing_step5_card_submit');
        try {
            const parts = cardLeadName.trim().split(/\s+/);
            const firstName = parts[0] || 'Valued';
            const lastName = parts.slice(1).join(' ') || 'Customer';
            const resolvedTown = expandBareOahuZipToTown(cardLeadCity.trim()) || 'Oahu';
            const modeLabel = cardLeadMode === 'hold' ? 'Hold for Waipahu Pickup ($0)' : 'Unit + Installation Estimate ($0)';
            const serviceType =
                cardLeadMode === 'hold'
                    ? 'Waipahu Warehouse Unit Hold'
                    : product.subcategory === 'ge'
                      ? '26" Thru-The-Wall AC Replacement'
                      : 'Window AC Installation';
            const abTag = getActiveAbVariantsString();
            const rawNotes = `[Sizing Step 5 Card] ${modeLabel} | Unit: ${product.name} ($${activePrice}) | ${getDispatchNotes()}${abTag ? ` | [AB:${abTag}]` : ''}`;

            const res = await fetch('/api/v1/leads/', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    first_name: firstName,
                    last_name: lastName,
                    email: '',
                    phone: cardLeadPhone.trim(),
                    address: `${resolvedTown}, HI`,
                    city: resolvedTown,
                    zip: '',
                    service_type: serviceType,
                    urgency: 'ASAP',
                    notes: appendLeadAttribution(rawNotes),
                    ahac_fax_ext_confirm: cardLeadTrap,
                }),
            });
            if (!res.ok) {
                const errBody = await res.json().catch(() => ({}));
                const safeDetail =
                    typeof errBody?.detail === 'string'
                        ? errBody.detail
                        : Array.isArray(errBody?.detail)
                          ? String(errBody.detail[0]?.msg || 'Please verify your name and phone number, or call (808) 488-1111.')
                          : 'Could not send request. Please call Waipahu Dispatch at (808) 488-1111.';
                setCardLeadError(safeDetail);
                return;
            }
            trackFunnelEvent('generate_lead', {
                lead_type: serviceType,
                form_name: 'ACSelectorWizard Step 5 Card Drawer',
                product_id: product.id,
                city: resolvedTown,
                currency: 'USD',
                value: 0,
            });
            setCardLeadSuccessId(product.id);
        } catch {
            setCardLeadError('Network interruption. Please call Waipahu Dispatch directly at (808) 488-1111.');
        } finally {
            setCardLeadSubmitting(false);
        }
    };

    // Helper text formatting for the dispatch notes
    const getDispatchNotes = () => {
        const activeRegionLabel = 
            region === 'leeward' ? 'Leeward Oahu (Kapolei/Ewa)' :
            region === 'windward' ? 'Windward Oahu (Kailua/Kaneohe)' :
            region === 'urban' ? 'Honolulu / Urban Metro' : 'Standard Oahu';

        return `Oahu Sizing Wizard Result: Room size is ${width}x${length} ft (${calculation.area} sq ft). Calculated load is ${calculation.recommendedBtu.toLocaleString()} BTU. Ceiling: ${ceilHeight}, Insulation: ${insulation}, Exposure: ${sunExposure}, Kitchen: ${isKitchen ? 'Yes' : 'No'}, Occupants: ${occupants}, Region: ${activeRegionLabel}.`;
    };

    // Animations config
    const variants: any = {
        enter: { opacity: 0, x: 20 },
        center: { opacity: 1, x: 0, transition: { duration: 0.4, ease: 'easeOut' } },
        exit: { opacity: 0, x: -20, transition: { duration: 0.3 } }
    };

    return (
        <div ref={wizardTopRef} className="w-full scroll-mt-28 md:scroll-mt-[192px]">
            {/* Progress Ribbon */}
            <div className="flex items-center justify-center gap-6 lg:gap-12 mb-10 relative">
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 w-[70%] h-0.5 bg-white/5 -z-10"></div>
                <div
                    className="absolute top-1/2 left-1/2 -translate-x-1/2 h-0.5 bg-primary transition-all duration-500 -z-10"
                    style={{ width: `${((step - 1) / 4) * 70}%` }}
                ></div>

                {[1, 2, 3, 4, 5].map((s) => (
                    <button
                        key={s}
                        type="button"
                        onClick={() => setStep(s)}
                        className="flex flex-col items-center gap-2 cursor-pointer z-10 group/step outline-none"
                    >
                        <div className={`size-8 lg:size-10 rounded-full flex items-center justify-center text-[10px] lg:text-xs font-black border-2 transition-all duration-500 ${step >= s ? 'bg-primary border-primary text-black shadow-[0_0_15px_rgba(0,174,239,0.35)]' : 'bg-background-dark border-white/10 text-slate-400 group-hover/step:border-primary/50 group-hover/step:text-white'}`}>
                            {s === 1 ? <Settings className="size-3.5" /> : 
                             s === 2 ? <Home className="size-3.5" /> : 
                             s === 3 ? <Sun className="size-3.5" /> : 
                             s === 4 ? <User className="size-3.5" /> : 
                             <Check className="size-3.5" />}
                        </div>
                        <span className={`font-mono text-[8px] lg:text-[9px] uppercase tracking-[0.2em] font-black transition-colors duration-300 ${step >= s ? 'text-white' : 'text-slate-500 group-hover/step:text-slate-300'}`}>
                            {s === 1 ? 'Space' : s === 2 ? 'Room' : s === 3 ? 'Sun' : s === 4 ? 'Users' : 'Match'}
                        </span>
                    </button>
                ))}
            </div>

            {/* Live Oahu BTU & Best In-Stock Match Preview Bar on Steps 1-4 (eliminates 4-step click gate) */}
            {step < 5 && matches.length > 0 && (() => {
                const topMatch = matches[0];
                const topIsPromo =
                    isCampaignActive() && hasValidPromoPrice(topMatch.price, topMatch.promo_price);
                const topPrice = topIsPromo ? topMatch.promo_price! : topMatch.price;
                const fulfillmentLabel = sizingFulfillment === 'delivery' ? '+$50 Oahu Delivery' : 'Express Pickup ($0)';
                return (
                    <div className="max-w-2xl mx-auto mb-7 rounded-2xl bg-[#0b1324] border border-emerald-500/25 p-3.5 sm:p-4 shadow-lg space-y-2.5">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="space-y-1 text-left">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="px-2 py-0.5 rounded-full bg-primary/15 border border-primary/35 text-primary font-mono text-[9px] font-black uppercase tracking-wider">
                                        Live Oahu Load: {calculation.recommendedBtu.toLocaleString()} BTU
                                    </span>
                                    <span className="font-mono text-[9px] text-slate-400">
                                        {width}&times;{length} ft ({calculation.area} sq ft)
                                    </span>
                                </div>
                                <p className="text-xs sm:text-sm font-header font-black text-white leading-snug">
                                    Top In-Stock Match: <span className="text-emerald-300">{topMatch.name}</span>{' '}
                                    <span className="text-white">(${topPrice})</span>{' '}
                                    <span className="text-[10px] font-mono text-emerald-400 font-bold">
                                        • {topMatch.stock} in Waipahu
                                    </span>
                                </p>
                            </div>
                            <div className="inline-flex rounded-lg bg-slate-950 border border-white/15 p-0.5 text-[9px] font-mono shrink-0 self-start sm:self-center">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setUserChoseFulfillment(true);
                                        setSizingFulfillment('pickup');
                                    }}
                                    className={`px-2 py-1 rounded font-bold uppercase transition-colors ${
                                        sizingFulfillment === 'pickup' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
                                    }`}
                                >
                                    Pickup ($0)
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setUserChoseFulfillment(true);
                                        setSizingFulfillment('delivery');
                                    }}
                                    className={`px-2 py-1 rounded font-bold uppercase transition-colors ${
                                        sizingFulfillment === 'delivery' ? 'bg-cyan-400 text-slate-950' : 'text-slate-400 hover:text-white'
                                    }`}
                                >
                                    +$50 Delivery
                                </button>
                            </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <button
                                type="button"
                                disabled={expressLoadingId !== null}
                                onClick={async () => {
                                    if (expressLoadingId !== null) return;
                                    trackAbCtaClick('exp_card_express_cta', cardExpressAbVariant, `sizing_live_bar_${sizingFulfillment}`);
                                    trackAbCtaClick('exp_quickshop_fulfillment', fulfillmentAbVariant, `sizing_live_bar_${sizingFulfillment}`);
                                    setExpressLoadingId(topMatch.id);
                                    setExpressError(null);
                                    try {
                                        await startExpressPickupCheckout({
                                            product: topMatch,
                                            activePrice: topPrice,
                                            fulfillmentMode: sizingFulfillment,
                                            cartItems,
                                            addToCart,
                                            syncInventory,
                                        });
                                    } catch (err: any) {
                                        setExpressError({
                                            id: topMatch.id,
                                            message: err?.message || 'Unable to open Express Checkout.',
                                        });
                                        setExpressLoadingId(null);
                                    }
                                }}
                                className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-header font-black uppercase tracking-wider text-[10px] transition-all flex items-center gap-1.5 disabled:opacity-60"
                            >
                                {expressLoadingId === topMatch.id ? (
                                    <>
                                        <Loader2 className="size-3 animate-spin" />
                                        <span>Opening Stripe...</span>
                                    </>
                                ) : (
                                    <>
                                        <Lock className="size-3" />
                                        <span>{cardExpressAbVariant === 'B' ? `Buy $${topPrice} (${sizingFulfillment === 'delivery' ? '+$50 Deliv.' : '$0 Pickup'})` : fulfillmentLabel}</span>
                                    </>
                                )}
                            </button>
                            <button
                                type="button"
                                onClick={() => setStep(5)}
                                className="px-3 py-2 rounded-xl bg-primary/15 hover:bg-primary/25 border border-primary/40 text-cyan-200 font-header font-bold uppercase tracking-wider text-[10px] transition-all"
                            >
                                See All {matches.length} Matches &rarr;
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setStep(5);
                                    window.setTimeout(() => {
                                        window.dispatchEvent(
                                            new CustomEvent('ahac:prefill-estimate', {
                                                detail: {
                                                    service: topMatch.subcategory === 'ge' ? '26" Thru-The-Wall AC Replacement' : 'Window AC Installation',
                                                    notes: `${getDispatchNotes()} | Live Match: ${topMatch.name} ($${topPrice})`,
                                                },
                                            })
                                        );
                                        const el = document.getElementById('sizing-step5-estimate') || document.getElementById('quick-estimate');
                                        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                        window.setTimeout(() => {
                                            el?.querySelector<HTMLInputElement>('input[name="name"], input[name="full_name"]')?.focus({ preventScroll: true });
                                        }, 300);
                                    }, 120);
                                }}
                                className="px-2.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 font-mono text-[9px] font-bold uppercase tracking-wider transition-all"
                            >
                                $0 Estimate &darr;
                            </button>
                        </div>
                        {expressError?.id === topMatch.id && (
                            <div role="alert" className="mt-2 p-2 rounded-lg bg-rose-500/10 border border-rose-500/30 text-[10px] text-rose-300">
                                {expressError.message}{' '}
                                <a href="tel:8084881111" className="underline font-bold text-white">
                                    Call (808) 488-1111
                                </a>
                            </div>
                        )}
                    </div>
                );
            })()}

            {/* Step Body wrapper with AnimatePresence */}
            <div className="min-h-[350px]">
                <AnimatePresence mode="wait">
                    {/* Step 1: Dimensions */}
                    {step === 1 && (
                        <motion.div
                            key="step1"
                            initial="enter"
                            animate="center"
                            exit="exit"
                            variants={variants}
                            className="space-y-8"
                        >
                            <div className="text-center">
                                <h3 className="text-xl md:text-2xl font-header font-black text-white uppercase tracking-tight mb-2">Space Dimensions</h3>
                                <p className="font-mono text-[9px] lg:text-[10px] uppercase tracking-wider text-slate-400">Step 1 of 5: Establish baseline floor area</p>
                            </div>

                            <div className="space-y-5 max-w-xl mx-auto">
                                {/* Opening Type Toggle: Window (Jalousie / Slider) vs 26" Thru-Wall Condo Sleeve */}
                                <div className="bg-white/[0.03] border border-cyan-500/25 rounded-2xl p-3.5 space-y-2">
                                    <div className="flex items-center justify-between">
                                        <span className="font-header font-black text-xs uppercase tracking-widest text-cyan-300">
                                            Mounting Opening Type
                                        </span>
                                        <span className="font-mono text-[9px] text-slate-400 uppercase">
                                            {openingType === 'wall_sleeve' ? 'Rear-Breather 26" Sleeve' : 'Standard / Jalousie Window'}
                                        </span>
                                    </div>
                                    <div className="grid grid-cols-2 gap-2">
                                        <button
                                            type="button"
                                            onClick={() => setOpeningType('window')}
                                            className={`py-2.5 px-3 rounded-xl text-[11px] font-header font-black uppercase tracking-wider transition-all border ${
                                                openingType === 'window'
                                                    ? 'bg-primary text-slate-950 border-primary shadow-[0_0_15px_rgba(0,174,239,0.25)]'
                                                    : 'bg-slate-950/70 text-slate-300 border-white/10 hover:border-white/25'
                                            }`}
                                        >
                                            Window (Jalousie / Slider)
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setOpeningType('wall_sleeve')}
                                            className={`py-2.5 px-3 rounded-xl text-[11px] font-header font-black uppercase tracking-wider transition-all border ${
                                                openingType === 'wall_sleeve'
                                                    ? 'bg-emerald-400 text-slate-950 border-emerald-400 shadow-[0_0_15px_rgba(16,185,129,0.25)]'
                                                    : 'bg-slate-950/70 text-slate-300 border-white/10 hover:border-white/25'
                                            }`}
                                        >
                                            26&quot; Condo Wall Sleeve
                                        </button>
                                    </div>
                                </div>

                                {/* Width control */}
                                <div className="bg-white/[0.02] border border-white/5 rounded-2xl p-5 space-y-4">
                                    <div className="flex justify-between items-center">
                                        <span className="font-header font-black text-xs uppercase tracking-widest text-slate-300">Room Width</span>
                                        <span className="text-lg font-mono font-black text-primary">{width} Feet</span>
                                    </div>
                                    <div className="flex items-center gap-4">
                                        <button 
                                            type="button"
                                            onClick={() => setWidth(prev => Math.max(8, prev - 1))}
                                            className="size-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white hover:bg-white/10 active:scale-95 transition-all outline-none"
                                        >
                                            <Minus className="size-4" />
                                        </button>
                                        <input 
                                            type="range" 
                                            min="8" 
                                            max="35" 
                                            value={width} 
                                            onChange={(e) => setWidth(Number(e.target.value))} 
                                            className="flex-1 accent-primary h-1 bg-white/10 rounded-lg appearance-none cursor-pointer"
                                            aria-label="Room Width in Feet"
                                        />
                                        <button 
                                            type="button"
                                            onClick={() => setWidth(prev => Math.min(35, prev + 1))}
                                            className="size-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white hover:bg-white/10 active:scale-95 transition-all outline-none"
                                        >
                                            <Plus className="size-4" />
                                        </button>
                                    </div>
                                </div>

                                {/* Length control */}
                                <div className="bg-white/[0.02] border border-white/5 rounded-2xl p-5 space-y-4">
                                    <div className="flex justify-between items-center">
                                        <span className="font-header font-black text-xs uppercase tracking-widest text-slate-300">Room Length</span>
                                        <span className="text-lg font-mono font-black text-primary">{length} Feet</span>
                                    </div>
                                    <div className="flex items-center gap-4">
                                        <button 
                                            type="button"
                                            onClick={() => setLength(prev => Math.max(8, prev - 1))}
                                            className="size-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white hover:bg-white/10 active:scale-95 transition-all outline-none"
                                        >
                                            <Minus className="size-4" />
                                        </button>
                                        <input 
                                            type="range" 
                                            min="8" 
                                            max="35" 
                                            value={length} 
                                            onChange={(e) => setLength(Number(e.target.value))} 
                                            className="flex-1 accent-primary h-1 bg-white/10 rounded-lg appearance-none cursor-pointer"
                                            aria-label="Room Length in Feet"
                                        />
                                        <button 
                                            type="button"
                                            onClick={() => setLength(prev => Math.min(35, prev + 1))}
                                            className="size-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white hover:bg-white/10 active:scale-95 transition-all outline-none"
                                        >
                                            <Plus className="size-4" />
                                        </button>
                                    </div>
                                </div>

                                {/* Kitchen Toggle */}
                                <button
                                    type="button"
                                    onClick={() => setIsKitchen(prev => !prev)}
                                    className={`w-full p-5 border rounded-2xl flex items-center justify-between text-left transition-all duration-300 group active:scale-[0.99] ${isKitchen ? 'bg-primary/10 border-primary/40' : 'bg-white/[0.02] border-white/5 hover:border-white/10 hover:bg-white/[0.04]'}`}
                                >
                                    <div className="flex items-center gap-4">
                                        <div className={`size-10 rounded-xl flex items-center justify-center transition-colors ${isKitchen ? 'bg-primary text-black' : 'bg-white/5 text-slate-400 group-hover:text-white'}`}>
                                            <Flame className="size-5" />
                                        </div>
                                        <div>
                                            <p className="font-header font-black text-xs uppercase tracking-wider text-white">This room is a Kitchen</p>
                                            <p className="font-sans text-[10px] text-slate-400 mt-0.5">Adds heat load buffer (+4,000 BTU) for cooking appliances</p>
                                        </div>
                                    </div>
                                    <div className={`size-5 rounded-full border flex items-center justify-center transition-all ${isKitchen ? 'border-primary bg-primary' : 'border-slate-600'}`}>
                                        <Check className={`size-3 text-black stroke-[3px] transition-opacity ${isKitchen ? 'opacity-100' : 'opacity-0'}`} />
                                    </div>
                                </button>
                            </div>

                            <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-3 max-w-xl mx-auto">
                                <button
                                    type="button"
                                    onClick={() => setStep(5)}
                                    className="w-full sm:w-auto py-3 px-6 rounded-xl border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 font-header font-bold uppercase tracking-widest text-[10px] transition-all flex items-center justify-center gap-2"
                                >
                                    <Sparkles className="size-3.5 text-emerald-400" />
                                    <span>Skip to Instant Unit Matches &rarr;</span>
                                </button>
                                <Button
                                    type="button"
                                    onClick={() => setStep(2)}
                                    className="w-full sm:w-auto py-3 px-10 uppercase font-bold tracking-widest text-[11px] hover:scale-[1.02] shadow-[0_0_20px_rgba(0,174,239,0.2)] sm:ml-auto"
                                >
                                    Next Step <ArrowRight className="ml-2 size-4" />
                                </Button>
                            </div>
                        </motion.div>
                    )}

                    {/* Step 2: Ceiling & Insulation */}
                    {step === 2 && (
                        <motion.div
                            key="step2"
                            initial="enter"
                            animate="center"
                            exit="exit"
                            variants={variants}
                            className="space-y-8"
                        >
                            <div className="text-center">
                                <h3 className="text-xl md:text-2xl font-header font-black text-white uppercase tracking-tight mb-2">Room Structure</h3>
                                <p className="font-mono text-[9px] lg:text-[10px] uppercase tracking-wider text-slate-400">Step 2 of 5: Evaluate heights & insulation</p>
                            </div>

                            <div className="space-y-8 max-w-xl mx-auto">
                                {/* Ceiling Height Options */}
                                <div className="space-y-3">
                                    <label className="font-mono text-[9px] text-slate-400 uppercase tracking-widest font-black block">Ceiling Height</label>
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                        {[
                                            { key: 'standard', label: 'Standard (8ft)', desc: 'Standard residential scale', factor: 'x 1.0' },
                                            { key: 'high', label: 'High (9-11ft)', desc: 'Spacious flat ceiling', factor: '+10% load' },
                                            { key: 'vaulted', label: 'Vaulted (12ft+)', desc: 'Large vertical volume', factor: '+20% load' }
                                        ].map((item) => (
                                            <button
                                                key={item.key}
                                                type="button"
                                                onClick={() => setCeilHeight(item.key as any)}
                                                className={`p-4 rounded-xl border text-left flex flex-col justify-between transition-all duration-300 h-28 group active:scale-[0.98] ${ceilHeight === item.key ? 'bg-primary/10 border-primary/40' : 'bg-white/[0.02] border-white/5 hover:border-white/10 hover:bg-white/[0.04]'}`}
                                            >
                                                <div className="flex justify-between items-start w-full">
                                                    <span className="font-header font-black text-xs uppercase tracking-wider text-white">{item.label}</span>
                                                    <span className={`font-mono text-[8px] font-bold px-2 py-0.5 rounded ${ceilHeight === item.key ? 'bg-primary/20 text-primary' : 'bg-white/5 text-slate-400'}`}>{item.factor}</span>
                                                </div>
                                                <span className="font-sans text-[10px] text-slate-400 mt-2 leading-relaxed">{item.desc}</span>
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Insulation Quality Options */}
                                <div className="space-y-3">
                                    <label className="font-mono text-[9px] text-slate-400 uppercase tracking-widest font-black block">Insulation Status</label>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        {[
                                            { key: 'good', label: 'Well-Insulated / Modern', desc: 'Double-pane windows, sealed gaps, solid insulation panels.', factor: 'x 1.0' },
                                            { key: 'poor', label: 'Poorly Insulated / Older', desc: 'Single-pane jalousies, drafty walls, typical older Hawaii construction.', factor: '+15% load' }
                                        ].map((item) => (
                                            <button
                                                key={item.key}
                                                type="button"
                                                onClick={() => setInsulation(item.key as any)}
                                                className={`p-4 rounded-xl border text-left flex flex-col justify-between transition-all duration-300 h-28 group active:scale-[0.98] ${insulation === item.key ? 'bg-primary/10 border-primary/40' : 'bg-white/[0.02] border-white/5 hover:border-white/10 hover:bg-white/[0.04]'}`}
                                            >
                                                <div className="flex justify-between items-start w-full">
                                                    <span className="font-header font-black text-xs uppercase tracking-wider text-white">{item.label}</span>
                                                    <span className={`font-mono text-[8px] font-bold px-2 py-0.5 rounded ${insulation === item.key ? 'bg-primary/20 text-primary' : 'bg-white/5 text-slate-400'}`}>{item.factor}</span>
                                                </div>
                                                <span className="font-sans text-[10px] text-slate-400 mt-2 leading-relaxed">{item.desc}</span>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            <div className="pt-4 flex justify-between max-w-xl mx-auto gap-4">
                                <Button
                                    variant="ghost"
                                    type="button"
                                    onClick={() => setStep(1)}
                                    className="py-3 px-8 uppercase font-bold tracking-widest text-[11px] border border-white/10 hover:bg-white/5 text-slate-400"
                                >
                                    <ArrowLeft className="mr-2 size-4" /> Back
                                </Button>
                                <Button
                                    type="button"
                                    onClick={() => setStep(3)}
                                    className="py-3 px-10 uppercase font-bold tracking-widest text-[11px] hover:scale-[1.02] shadow-[0_0_20px_rgba(0,174,239,0.2)]"
                                >
                                    Next Step <ArrowRight className="ml-2 size-4" />
                                </Button>
                            </div>
                        </motion.div>
                    )}

                    {/* Step 3: Climate & Sun */}
                    {step === 3 && (
                        <motion.div
                            key="step3"
                            initial="enter"
                            animate="center"
                            exit="exit"
                            variants={variants}
                            className="space-y-8"
                        >
                            <div className="text-center">
                                <h3 className="text-xl md:text-2xl font-header font-black text-white uppercase tracking-tight mb-2">Climate Factors</h3>
                                <p className="font-mono text-[9px] lg:text-[10px] uppercase tracking-wider text-slate-400">Step 3 of 5: Microclimate region & solar exposure</p>
                            </div>

                            <div className="space-y-8 max-w-xl mx-auto">
                                {/* Oahu Region */}
                                <div className="space-y-3">
                                    <label className="font-mono text-[9px] text-slate-400 uppercase tracking-widest font-black block">Oahu Micro-Climate Region</label>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        {[
                                            { key: 'standard', label: 'Standard Oahu', desc: 'Central Oahu, Mililani, standard climate loads.', factor: 'x 1.0' },
                                            { key: 'leeward', label: 'Leeward (Kapolei/Ewa/Waianae)', desc: 'Intense direct heat, dry conditions, highly saline wind.', factor: '+15% load' },
                                            { key: 'windward', label: 'Windward (Kailua/Kaneohe)', desc: 'Cooling trade winds, high humidity but lower heat index.', factor: '-5% load' },
                                            { key: 'urban', label: 'Honolulu Metro / Urban', desc: 'Honolulu downtown urban heat island effect.', factor: '+10% load' }
                                        ].map((item) => (
                                            <button
                                                key={item.key}
                                                type="button"
                                                onClick={() => setRegion(item.key as any)}
                                                className={`p-4 rounded-xl border text-left flex flex-col justify-between transition-all duration-300 h-28 group active:scale-[0.98] ${region === item.key ? 'bg-primary/10 border-primary/40' : 'bg-white/[0.02] border-white/5 hover:border-white/10 hover:bg-white/[0.04]'}`}
                                            >
                                                <div className="flex justify-between items-start w-full">
                                                    <span className="font-header font-black text-xs uppercase tracking-wider text-white">{item.label}</span>
                                                    <span className={`font-mono text-[8px] font-bold px-2 py-0.5 rounded ${region === item.key ? 'bg-primary/20 text-primary' : 'bg-white/5 text-slate-400'}`}>{item.factor}</span>
                                                </div>
                                                <span className="font-sans text-[10px] text-slate-400 mt-2 leading-relaxed">{item.desc}</span>
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Sun Exposure */}
                                <div className="space-y-3">
                                    <label className="font-mono text-[9px] text-slate-400 uppercase tracking-widest font-black block">Daytime Solar Exposure</label>
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                        {[
                                            { key: 'shaded', label: 'Heavy Shaded / North', desc: 'Heavily shaded, North facing windows.', factor: '-10% load' },
                                            { key: 'moderate', label: 'Moderate Sun', desc: 'Average solar exposure.', factor: 'x 1.0' },
                                            { key: 'sunny', label: 'Sunny / West Facing', desc: 'Direct intense afternoon sun.', factor: '+10% load' }
                                        ].map((item) => (
                                            <button
                                                key={item.key}
                                                type="button"
                                                onClick={() => setSunExposure(item.key as any)}
                                                className={`p-4 rounded-xl border text-left flex flex-col justify-between transition-all duration-300 h-28 group active:scale-[0.98] ${sunExposure === item.key ? 'bg-primary/10 border-primary/40' : 'bg-white/[0.02] border-white/5 hover:border-white/10 hover:bg-white/[0.04]'}`}
                                            >
                                                <div className="flex justify-between items-start w-full">
                                                    <span className="font-header font-black text-xs uppercase tracking-wider text-white">{item.label}</span>
                                                    <span className={`font-mono text-[8px] font-bold px-2 py-0.5 rounded ${sunExposure === item.key ? 'bg-primary/20 text-primary' : 'bg-white/5 text-slate-400'}`}>{item.factor}</span>
                                                </div>
                                                <span className="font-sans text-[10px] text-slate-400 mt-2 leading-relaxed">{item.desc}</span>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            <div className="pt-4 flex justify-between max-w-xl mx-auto gap-4">
                                <Button
                                    variant="ghost"
                                    type="button"
                                    onClick={() => setStep(2)}
                                    className="py-3 px-8 uppercase font-bold tracking-widest text-[11px] border border-white/10 hover:bg-white/5 text-slate-400"
                                >
                                    <ArrowLeft className="mr-2 size-4" /> Back
                                </Button>
                                <Button
                                    type="button"
                                    onClick={() => setStep(4)}
                                    className="py-3 px-10 uppercase font-bold tracking-widest text-[11px] hover:scale-[1.02] shadow-[0_0_20px_rgba(0,174,239,0.2)]"
                                >
                                    Next Step <ArrowRight className="ml-2 size-4" />
                                </Button>
                            </div>
                        </motion.div>
                    )}

                    {/* Step 4: Occupancy */}
                    {step === 4 && (
                        <motion.div
                            key="step4"
                            initial="enter"
                            animate="center"
                            exit="exit"
                            variants={variants}
                            className="space-y-8"
                        >
                            <div className="text-center">
                                <h3 className="text-xl md:text-2xl font-header font-black text-white uppercase tracking-tight mb-2">Room Occupancy</h3>
                                <p className="font-mono text-[9px] lg:text-[10px] uppercase tracking-wider text-slate-400">Step 4 of 5: Estimate human heat load</p>
                            </div>

                            <div className="space-y-6 max-w-xl mx-auto">
                                <div className="bg-white/[0.02] border border-white/5 rounded-2xl p-6 text-center space-y-6">
                                    <div>
                                        <span className="font-header font-black text-sm uppercase tracking-widest text-slate-400 block mb-1">Daily Room Occupants</span>
                                        <p className="font-sans text-[10px] text-slate-400">Calculations include a baseline of 2 people. Each additional occupant adds +600 BTU demand.</p>
                                    </div>

                                    <div className="text-5xl font-header font-black text-primary py-2">{occupants} <span className="text-xs uppercase text-slate-400 font-bold tracking-wider">People</span></div>

                                    <div className="flex items-center justify-center gap-6 max-w-xs mx-auto">
                                        <button 
                                            type="button"
                                            onClick={() => setOccupants(prev => Math.max(1, prev - 1))}
                                            className="size-14 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-white hover:bg-white/10 active:scale-95 transition-all outline-none"
                                        >
                                            <Minus className="size-5" />
                                        </button>
                                        
                                        <button 
                                            type="button"
                                            onClick={() => setOccupants(prev => Math.min(10, prev + 1))}
                                            className="size-14 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-white hover:bg-white/10 active:scale-95 transition-all outline-none"
                                        >
                                            <Plus className="size-5" />
                                        </button>
                                    </div>
                                </div>
                            </div>

                            <div className="pt-8 flex justify-between max-w-xl mx-auto gap-4">
                                <Button
                                    variant="ghost"
                                    type="button"
                                    onClick={() => setStep(3)}
                                    className="py-3 px-8 uppercase font-bold tracking-widest text-[11px] border border-white/10 hover:bg-white/5 text-slate-400"
                                >
                                    <ArrowLeft className="mr-2 size-4" /> Back
                                </Button>
                                <Button
                                    type="button"
                                    onClick={() => setStep(5)}
                                    className="py-3 px-10 uppercase font-bold tracking-widest text-[11px] hover:scale-[1.02] shadow-[0_0_20px_rgba(0,174,239,0.3)] bg-gradient-to-r from-primary to-cyan-500"
                                >
                                    Calculate Sizing Match <Sparkles className="ml-2 size-4" />
                                </Button>
                            </div>
                        </motion.div>
                    )}

                    {/* Step 5: Recommendations Panel */}
                    {step === 5 && (
                        <motion.div
                            key="step5"
                            initial="enter"
                            animate="center"
                            exit="exit"
                            variants={variants}
                            className="space-y-8"
                        >
                            <div className="text-center">
                                <span className="font-mono text-[9px] font-black uppercase tracking-[0.4em] text-primary">Calculation Complete</span>
                                <h3 className="text-2xl md:text-3xl font-header font-black text-white uppercase tracking-tight mt-1">Recommended Cooling Capacity</h3>
                            </div>

                            {/* Sizing result hero card */}
                            <div className="bg-[#0b1120] border border-white/10 rounded-3xl p-6 lg:p-8 max-w-3xl mx-auto relative overflow-hidden shadow-2xl">
                                <div className="absolute top-0 right-0 w-48 h-48 bg-primary/5 rounded-full blur-3xl pointer-events-none z-0" />
                                <div className="absolute bottom-0 left-0 w-48 h-48 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none z-0" />

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 relative z-10 items-center">
                                    <div className="space-y-3 text-center md:text-left">
                                        <p className="font-mono text-[9px] font-black text-slate-400 uppercase tracking-widest">Calculated Load Demand</p>
                                        <h2 className="text-4xl lg:text-5xl font-header font-black text-white leading-none">
                                            {calculation.recommendedBtu.toLocaleString()} <span className="text-lg text-primary uppercase font-bold">BTU</span>
                                        </h2>
                                        <div className="flex flex-wrap justify-center md:justify-start gap-3 pt-2 text-[10px] text-slate-400 font-mono">
                                            <span className="px-2 py-1 bg-white/5 rounded border border-white/5">Area: {calculation.area} sq. ft.</span>
                                            <span className="px-2 py-1 bg-white/5 rounded border border-white/5">Region: {region.toUpperCase()}</span>
                                        </div>
                                    </div>

                                    <div className="border-t md:border-t-0 md:border-l border-white/10 pt-6 md:pt-0 md:pl-8 text-xs text-slate-300 font-sans space-y-3 leading-relaxed">
                                        <div className="flex items-start gap-2">
                                            <div className="size-1.5 rounded-full bg-primary mt-1.5 shrink-0" />
                                            <p>This sizing profile is optimized for <strong>Oahu&apos;s humidity</strong> and includes regional modifiers for the <strong>{region === 'leeward' ? 'intense Leeward sun' : region === 'windward' ? 'cooling Windward trades' : region === 'urban' ? 'Honolulu urban core heat' : 'Standard Oahu baseline'}</strong>.</p>
                                        </div>
                                        <div className="flex items-start gap-2">
                                            <div className="size-1.5 rounded-full bg-primary mt-1.5 shrink-0" />
                                            <p>It includes adjustments for <strong>{ceilHeight === 'standard' ? 'standard 8ft ceilings' : 'increased ceiling volume'}</strong> and <strong>{occupants} daily occupants</strong>.</p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Recommendations container */}
                            <div className="space-y-6 max-w-5xl mx-auto">
                                <div className="flex justify-between items-center border-b border-white/5 pb-4">
                                    <span className="font-header font-black text-xs uppercase tracking-widest text-slate-400">Perfect & Safe Matches</span>
                                    <span className="font-mono text-[9px] text-slate-400 uppercase tracking-widest">Found {matches.length} matching units</span>
                                </div>

                                {loadingProducts ? (
                                    <div className="py-20 text-center text-primary font-mono text-[10px] uppercase tracking-widest animate-pulse">
                                        Scanning inventory for compatible units...
                                    </div>
                                ) : loadError ? (
                                    <div className="py-12 text-center bg-red-500/5 border border-red-500/20 rounded-2xl p-6 text-red-400 font-bold uppercase tracking-wider text-xs">
                                        {loadError}
                                    </div>
                                ) : matches.length === 0 ? (
                                    /* Fallback UI: BTU demand is high (> 24,000 BTU) -> recommend 23,500 BTU LG Dual Inverter or Dual Window AC zone setup */
                                    <div className="bg-[#1f1717] border border-amber-500/20 rounded-3xl p-8 text-center max-w-2xl mx-auto space-y-6">
                                        <div className="size-16 bg-amber-500/10 rounded-full flex items-center justify-center mx-auto text-amber-400 border border-amber-500/20">
                                            <AlertTriangle className="size-8" />
                                        </div>
                                        <div className="space-y-2">
                                            <h4 className="font-header font-black text-xl text-white uppercase tracking-tight">High-Capacity Multi-Window Cooling Recommended</h4>
                                            <p className="font-sans text-xs text-slate-400 leading-relaxed max-w-md mx-auto">
                                                A calculated demand of {calculation.recommendedBtu.toLocaleString()} BTU exceeds a single standard bedroom unit. For large open living spaces on Oahu, we recommend our heavy-duty 23,500 BTU LG Dual Inverter (LW2422IVSM) or pairing two zoned LG Dual Inverter Window ACs for balanced airflow.
                                            </p>
                                        </div>
                                        
                                        <div className="pt-2 flex flex-col sm:flex-row justify-center gap-3">
                                            <Link 
                                                href={`/contact?service=Window+AC+Installation&notes=${encodeURIComponent(getDispatchNotes())}`}
                                                onClick={handleProHelpClick}
                                                className="px-8 py-3.5 bg-primary hover:bg-cyan-300 text-slate-950 font-bold text-xs uppercase tracking-widest rounded-xl transition-all shadow-[0_0_20px_rgba(0,174,239,0.3)] hover:scale-[1.02] flex items-center justify-center gap-2"
                                            >
                                                Request Free Window AC Sizing Quote <Wrench className="size-4" />
                                            </Link>
                                            <button 
                                                onClick={() => setStep(1)}
                                                className="px-8 py-3.5 bg-white/5 border border-white/10 hover:bg-white/10 text-white font-mono text-[10px] uppercase tracking-widest rounded-xl transition-all"
                                            >
                                                Start Sizing Over
                                            </button>
                                        </div>
                                    </div>
                                ) : (
                                    /* Recommendations list */
                                    <div className="space-y-6">
                                        <div className="bg-primary/10 border border-primary/20 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                            <div className="flex items-start gap-3">
                                                <Shield className="size-5 text-primary shrink-0 mt-0.5" />
                                                <div className="text-left text-xs">
                                                    <span className="font-header font-black text-white uppercase tracking-wider block">Zero Cost Sizing &amp; Installation Estimates • By Appointment First</span>
                                                    <span className="text-slate-300 text-[11px] leading-relaxed">It is $0 to request an in-home estimate for new or replacement LG &amp; GE window AC installations. Toggle 1-tap Waipahu Pickup ($0) or +$50 Oahu Delivery below, or call <a href="tel:808-488-1111" className="text-primary font-bold hover:underline">(808) 488-1111</a>.</span>
                                                </div>
                                            </div>
                                            <div className="inline-flex rounded-xl bg-slate-950 border border-white/15 p-1 text-[10px] font-mono shrink-0 self-start sm:self-center">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setUserChoseFulfillment(true);
                                                        setSizingFulfillment('pickup');
                                                    }}
                                                    className={`px-3 py-1.5 rounded-lg font-bold uppercase transition-colors ${
                                                        sizingFulfillment === 'pickup' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
                                                    }`}
                                                >
                                                    Free Pickup ($0)
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setUserChoseFulfillment(true);
                                                        setSizingFulfillment('delivery');
                                                    }}
                                                    className={`px-3 py-1.5 rounded-lg font-bold uppercase transition-colors ${
                                                        sizingFulfillment === 'delivery' ? 'bg-cyan-400 text-slate-950' : 'text-slate-400 hover:text-white'
                                                    }`}
                                                >
                                                    +$50 Oahu Delivery
                                                </button>
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        {matches.map((product) => {
                                            const isPromo =
                                                isCampaignActive() && hasValidPromoPrice(product.price, product.promo_price);
                                            const activePrice = isPromo ? product.promo_price! : product.price;
                                            const unitImage = getProductImages(product.id)[0] || product.image_url || '/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp';
                                            const productSlug = generateProductSlug(product.id, product.name);

                                            return (
                                                <div 
                                                    key={product.id}
                                                    className={`bg-surface-dark border rounded-3xl p-6 flex flex-col justify-between transition-all duration-300 relative overflow-hidden group ${product.compatibility === 'PERFECT' ? 'border-emerald-500/20 hover:border-emerald-500/40 shadow-inner' : 'border-amber-500/20 hover:border-amber-500/40'}`}
                                                >
                                                    {/* Compatibility ribbon */}
                                                    <div className={`absolute top-0 right-0 px-4 py-1.5 rounded-bl-2xl font-mono text-[8px] font-black uppercase tracking-wider ${product.compatibility === 'PERFECT' ? 'bg-emerald-500 text-black shadow-[0_0_15px_rgba(16,185,129,0.3)]' : 'bg-amber-500 text-black'}`}>
                                                        {product.compatibility === 'PERFECT' ? 'Perfect Match' : 'Slightly Oversized'}
                                                    </div>

                                                    <div className="space-y-4">
                                                        {/* Product Image & Specs Summary */}
                                                        <div className="flex gap-4 items-start">
                                                            <div className="relative size-24 bg-white/5 border border-white/10 rounded-2xl flex items-center justify-center shrink-0 overflow-hidden">
                                                                <Image 
                                                                    src={unitImage} 
                                                                    alt={product.name} 
                                                                    fill
                                                                    sizes="(max-width: 640px) 25vw, 96px"
                                                                    quality={75}
                                                                    className="object-contain p-2"
                                                                    unoptimized={unitImage.endsWith('.svg')}
                                                                />
                                                            </div>
                                                            <div className="space-y-1">
                                                                <div className="flex flex-wrap items-center gap-1.5">
                                                                    <span className="font-mono text-[8px] text-slate-400 uppercase tracking-widest">{product.subcategory?.replace('_', ' ')}</span>
                                                                    {product.stock <= 5 ? (
                                                                        <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-300 font-mono text-[8px] font-bold uppercase">
                                                                            Only {product.stock} Left Waipahu
                                                                        </span>
                                                                    ) : (
                                                                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-mono text-[8px] font-bold uppercase">
                                                                            Waipahu: {product.stock} In Stock
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                <h4 className="font-header font-black text-sm text-white uppercase tracking-tight group-hover:text-primary transition-colors pr-20">{product.name}</h4>
                                                                <div className="flex flex-wrap items-baseline gap-2 mt-1">
                                                                    <p className="text-lg font-header font-black text-white">
                                                                        {isPromo && (
                                                                            <span className="text-xs text-slate-400 line-through mr-2 font-medium">${product.price}</span>
                                                                        )}
                                                                        ${activePrice}
                                                                    </p>
                                                                    {(product.subcategory === 'dual_inverter' || product.id === 15) && (
                                                                        <span className="text-[10px] font-mono font-bold text-emerald-400">
                                                                            (${(activePrice - 45).toLocaleString()} Net After $45 Rebate)
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        </div>

                                                        {/* Dual-Sizing & Window Clearance Badge */}
                                                        <div className="p-2.5 rounded-xl bg-white/[0.03] border border-white/5 space-y-1 text-left">
                                                            <div className="flex items-center justify-between text-[9px] font-mono">
                                                                <span className="text-slate-400 uppercase">AHAM Factory:</span>
                                                                <span className="text-white font-bold">{product.coverage_aham || product.coverage || 'Factory Rated'}</span>
                                                            </div>
                                                            <div className="flex items-center justify-between text-[9px] font-mono">
                                                                <span className="text-cyan-400 uppercase flex items-center gap-1">
                                                                    <span className="size-1 rounded-full bg-cyan-400 animate-pulse"></span>
                                                                    Island Sizing:
                                                                </span>
                                                                <span className="text-cyan-300 font-bold">{product.coverage_oahu || 'Calibrated'}</span>
                                                            </div>
                                                            {product.min_window_height && (
                                                                <div className="flex items-center justify-between text-[9px] font-mono pt-1 border-t border-white/5">
                                                                    <span className="text-slate-400 uppercase">Min Window Opening:</span>
                                                                    <span className="text-emerald-400 font-bold">{product.min_window_height} H × {product.min_window_width || '27"'} W</span>
                                                                </div>
                                                            )}
                                                        </div>

                                                        {/* Specs Grid */}
                                                        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/5 text-[10px] font-sans text-slate-400">
                                                            <div>⚡ <strong className="text-white">Voltage:</strong> {product.voltage || '115V'}</div>
                                                            <div>❄️ <strong className="text-white">BTU Capacity:</strong> {product.btu?.toLocaleString() || 'N/A'}</div>
                                                            <div>📐 <strong className="text-white">Dimensions:</strong> {product.dimensions || 'N/A'}</div>
                                                            <div>🛡️ <strong className="text-white">Warranty:</strong> {product.warranty || '1 Year Limited'}</div>
                                                        </div>

                                                        {/* Fulfillment Summary */}
                                                        <div className="bg-white/[0.02] border border-white/5 rounded-xl p-2.5 text-[9px] font-sans text-slate-400 mt-2">
                                                            <div className="flex items-center gap-1.5 text-slate-400"><Truck className="size-3 text-cyan-400 shrink-0" /> <span>Pickup: <strong className="text-white">Waipahu Warehouse ($0)</strong> | Delivery: <strong className="text-white">Oahu Flat-Rate ($50)</strong></span></div>
                                                        </div>
                                                    </div>

                                                    {/* CTA Actions - 1-Tap Express Pickup + Cart / Delivery + Zero-Cost Consultation */}
                                                    <div className="space-y-2 pt-5 mt-4 border-t border-white/5">
                                                        {expressError?.id === product.id && (
                                                            <div role="alert" className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/30 text-[10px] text-rose-300 text-center">
                                                                {expressError.message}{' '}
                                                                <a href="tel:8084881111" className="underline font-bold text-white">
                                                                    Call (808) 488-1111
                                                                </a>
                                                            </div>
                                                        )}
                                                        <button
                                                            type="button"
                                                            disabled={expressLoadingId !== null}
                                                            onClick={async () => {
                                                                if (expressLoadingId !== null) return;
                                                                trackAbCtaClick('exp_card_express_cta', cardExpressAbVariant, `sizing_step5_${sizingFulfillment}`);
                                                                trackAbCtaClick('exp_quickshop_fulfillment', fulfillmentAbVariant, `sizing_step5_${sizingFulfillment}`);
                                                                setExpressLoadingId(product.id);
                                                                setExpressError(null);
                                                                try {
                                                                    await startExpressPickupCheckout({
                                                                        product,
                                                                        activePrice,
                                                                        fulfillmentMode: sizingFulfillment,
                                                                        cartItems,
                                                                        addToCart,
                                                                        syncInventory,
                                                                    });
                                                                } catch (err: any) {
                                                                    setExpressError({
                                                                        id: product.id,
                                                                        message: err?.message || 'Unable to open Express Checkout.',
                                                                    });
                                                                    setExpressLoadingId(null);
                                                                }
                                                            }}
                                                            className="w-full py-3 px-4 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-slate-950 font-header font-black uppercase text-[11px] tracking-wider rounded-xl transition-all shadow-md shadow-emerald-500/25 flex items-center justify-center gap-2 text-center disabled:opacity-60"
                                                        >
                                                            {expressLoadingId === product.id ? (
                                                                <>
                                                                    <Loader2 className="size-3.5 animate-spin shrink-0" />
                                                                    <span>Opening Stripe Checkout...</span>
                                                                </>
                                                            ) : (
                                                                <>
                                                                    <Lock className="size-3.5 shrink-0" />
                                                                    <span>
                                                                        {sizingFulfillment === 'delivery'
                                                                            ? `1-Tap Delivery (+$50) • $${(activePrice + 50).toLocaleString()} + GET`
                                                                            : cardExpressAbVariant === 'B'
                                                                              ? `Buy $${activePrice.toLocaleString()} ($0 Pickup) • Apple Pay`
                                                                              : 'Express Pickup ($0) • Apple Pay / Card'}
                                                                    </span>
                                                                </>
                                                            )}
                                                        </button>
                                                        <div className="grid grid-cols-3 gap-1.5">
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    addToCart(
                                                                        {
                                                                            ...product,
                                                                            price: activePrice,
                                                                            promo_price: isPromo ? product.promo_price! : undefined,
                                                                            image_url: unitImage,
                                                                        },
                                                                        { fulfillmentMode: sizingFulfillment }
                                                                    );
                                                                    trackFunnelEvent('sizing_add_to_cart', {
                                                                        product_id: product.id,
                                                                        name: product.name,
                                                                        price: activePrice,
                                                                        btu: product.btu
                                                                    });
                                                                    openCart();
                                                                }}
                                                                className="py-2.5 px-2 bg-primary/20 hover:bg-primary hover:text-slate-950 border border-primary/45 text-cyan-200 font-header font-black uppercase text-[10px] tracking-wider rounded-xl transition-all flex items-center justify-center gap-1 text-center"
                                                            >
                                                                <ShoppingCart className="size-3 shrink-0" />
                                                                <span>Add to Cart</span>
                                                            </button>
                                                            <button
                                                                type="button"
                                                                aria-expanded={openLeadUnitId === product.id}
                                                                onClick={() => {
                                                                    trackFunnelEvent('sizing_appointment_intent', {
                                                                        product_id: product.id,
                                                                        name: product.name,
                                                                        price: activePrice,
                                                                        btu: product.btu
                                                                    });
                                                                    setCardLeadError('');
                                                                    setCardLeadSuccessId(null);
                                                                    setOpenLeadUnitId((prev) => (prev === product.id ? null : product.id));
                                                                }}
                                                                className={`py-2.5 px-2 border font-header font-bold uppercase text-[10px] tracking-wider rounded-xl transition-all flex items-center justify-center text-center ${
                                                                    openLeadUnitId === product.id
                                                                        ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                                                                        : 'bg-white/5 border-white/10 hover:border-primary/40 hover:bg-white/10 text-white'
                                                                }`}
                                                            >
                                                                {openLeadUnitId === product.id ? 'Close $0 Form' : '$0 Hold / Est.'}
                                                            </button>
                                                            <Link
                                                                href={`/shop/${productSlug}`}
                                                                className="py-2.5 px-2 bg-white/5 border border-white/10 hover:bg-white/10 text-white font-mono text-[9px] uppercase tracking-widest rounded-xl transition-all flex items-center justify-center"
                                                            >
                                                                3D Fit &amp; Specs
                                                            </Link>
                                                        </div>

                                                        {openLeadUnitId === product.id && (
                                                            <div className="mt-2 p-3.5 rounded-2xl bg-slate-950/90 border border-cyan-500/35 text-left space-y-2.5">
                                                                {cardLeadSuccessId === product.id ? (
                                                                    <div className="space-y-2 text-center py-1">
                                                                        <p className="text-xs font-header font-black uppercase text-emerald-400">
                                                                            Request Received — We&apos;ll Call Shortly ($0 Upfront)
                                                                        </p>
                                                                        <p className="text-[11px] text-slate-300">
                                                                            Our Waipahu coordinator will confirm {product.name} fit &amp; availability at <strong className="text-white">{cardLeadPhone}</strong>.
                                                                        </p>
                                                                        <Link
                                                                            href="/shop"
                                                                            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500 text-slate-950 font-header font-black text-[10px] uppercase"
                                                                        >
                                                                            Browse All In-Stock Units &rarr;
                                                                        </Link>
                                                                    </div>
                                                                ) : (
                                                                    <form onSubmit={(e) => handleCardLeadSubmit(e, product, activePrice)} className="space-y-2.5">
                                                                        <input
                                                                            type="text"
                                                                            name="ahac_fax_ext_confirm"
                                                                            value={cardLeadTrap}
                                                                            onChange={(e) => setCardLeadTrap(e.target.value)}
                                                                            tabIndex={-1}
                                                                            autoComplete="new-password"
                                                                            aria-hidden="true"
                                                                            style={{ display: 'none' }}
                                                                        />
                                                                        <div className="grid grid-cols-2 gap-1.5">
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => setCardLeadMode('hold')}
                                                                                className={`py-1.5 px-2 rounded-lg text-[10px] font-mono font-bold uppercase border transition-colors ${
                                                                                    cardLeadMode === 'hold'
                                                                                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                                                                                        : 'bg-slate-900 border-white/10 text-slate-400'
                                                                                }`}
                                                                            >
                                                                                Hold Pickup ($0)
                                                                            </button>
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => setCardLeadMode('install')}
                                                                                className={`py-1.5 px-2 rounded-lg text-[10px] font-mono font-bold uppercase border transition-colors ${
                                                                                    cardLeadMode === 'install'
                                                                                        ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300'
                                                                                        : 'bg-slate-900 border-white/10 text-slate-400'
                                                                                }`}
                                                                            >
                                                                                Unit + Install ($0)
                                                                            </button>
                                                                        </div>
                                                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                                                            <input
                                                                                type="text"
                                                                                required
                                                                                autoComplete="name"
                                                                                value={cardLeadName}
                                                                                onChange={(e) => setCardLeadName(e.target.value)}
                                                                                placeholder="Your Name *"
                                                                                className="w-full rounded-lg bg-slate-900 border border-white/15 px-3 py-2 text-base sm:text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 outline-none"
                                                                            />
                                                                            <input
                                                                                type="tel"
                                                                                required
                                                                                inputMode="tel"
                                                                                autoComplete="tel"
                                                                                value={cardLeadPhone}
                                                                                onChange={(e) => setCardLeadPhone(e.target.value)}
                                                                                placeholder="Phone: (808) 222-3456 *"
                                                                                className="w-full rounded-lg bg-slate-900 border border-white/15 px-3 py-2 text-base sm:text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 outline-none"
                                                                            />
                                                                        </div>
                                                                        <input
                                                                            type="text"
                                                                            value={cardLeadCity}
                                                                            onChange={(e) => setCardLeadCity(e.target.value)}
                                                                            placeholder="Oahu Town or ZIP (Optional)"
                                                                            className="w-full rounded-lg bg-slate-900 border border-white/15 px-3 py-2 text-base sm:text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 outline-none"
                                                                        />
                                                                        {cardLeadError && (
                                                                            <div role="alert" className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/30 text-[10px] text-rose-200">
                                                                                {cardLeadError}{' '}
                                                                                <a href="tel:8084881111" className="underline font-bold text-white">(808) 488-1111</a>
                                                                            </div>
                                                                        )}
                                                                        <button
                                                                            type="submit"
                                                                            disabled={cardLeadSubmitting}
                                                                            className="w-full py-2.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-header font-black uppercase text-[11px] tracking-wider disabled:opacity-50"
                                                                        >
                                                                            {cardLeadSubmitting
                                                                                ? 'Sending...'
                                                                                : leadAbVariant === 'B'
                                                                                  ? 'Get My $0 Oahu Quote / Hold Unit →'
                                                                                  : 'Request $0 Free Callback'}
                                                                        </button>
                                                                    </form>
                                                                )}
                                                            </div>
                                                        )}
                                                        <div className="flex items-center justify-between text-[9px] text-slate-400 px-1 pt-1">
                                                            <span className="text-emerald-400 font-semibold flex items-center gap-1">
                                                                <Check className="size-2.5" /> 1-Yr LG / 2-Yr GE Factory Warranty • Door #203 Waipahu
                                                            </span>
                                                            <a 
                                                                href="tel:808-488-1111" 
                                                                className="hover:text-primary transition-colors flex items-center gap-1 font-mono text-slate-300"
                                                                onClick={() => trackFunnelEvent('click_to_call', { source: 'sizing_card' })}
                                                            >
                                                                <Phone className="size-2.5 text-primary" /> (808) 488-1111
                                                            </a>
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                        </div>

                                        {/* 115V Standard Household Outlet Bridge when calculated load > 15,500 BTU (where primary matches are 208/230V) */}
                                        {calculation.recommendedBtu > 15500 && (() => {
                                            const max115v = products.find((p) => p.id === 5 && p.stock > 0);
                                            if (!max115v || matches.some((m) => m.id === 5)) return null;
                                            const max115vPromo =
                                                isCampaignActive() && hasValidPromoPrice(max115v.price, max115v.promo_price);
                                            const max115vPrice = max115vPromo ? max115v.promo_price! : max115v.price;
                                            const max115vSlug = generateProductSlug(max115v.id, max115v.name);
                                            const max115vImg =
                                                getProductImages(max115v.id)[0] ||
                                                max115v.image_url ||
                                                '/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp';
                                            return (
                                                <div className="rounded-3xl bg-cyan-950/35 border border-cyan-500/35 p-5 sm:p-6 text-left space-y-4">
                                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                                        <div>
                                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-400/35 text-cyan-300 font-mono text-[9px] font-black uppercase tracking-wider">
                                                                <Zap className="size-3 text-cyan-400" /> Standard 115V Wall Outlet Option (No 230V Circuit Needed)
                                                            </span>
                                                            <h4 className="text-base sm:text-lg font-header font-black text-white uppercase mt-1.5">
                                                                Only Have a Regular 115V / 15-Amp Household Outlet?
                                                            </h4>
                                                        </div>
                                                        <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-mono text-[10px] font-bold uppercase self-start sm:self-auto">
                                                            Waipahu: {max115v.stock} In Stock • ${max115vPrice} (${max115vPrice - 45} Net After $45 Rebate)
                                                        </span>
                                                    </div>
                                                    <p className="text-xs text-slate-300 leading-relaxed">
                                                        18,000–23,500 BTU units require a dedicated 208/230V receptacle (new 230V lines are installed by a licensed electrical subcontractor). If your room only has standard <strong>115V household plugs</strong>, our <strong>{max115v.name} (${max115vPrice})</strong> is the highest-capacity 115V Window AC made—or pair two 115V Dual Inverters across separate windows for {calculation.recommendedBtu.toLocaleString()} BTU of zoned cooling without rewiring.
                                                    </p>
                                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                                        <button
                                                            type="button"
                                                            disabled={expressLoadingId !== null}
                                                            onClick={async () => {
                                                                if (expressLoadingId !== null) return;
                                                                trackAbCtaClick('exp_card_express_cta', cardExpressAbVariant, `sizing_14k_bridge_${sizingFulfillment}`);
                                                                setExpressLoadingId(max115v.id);
                                                                setExpressError(null);
                                                                try {
                                                                    await startExpressPickupCheckout({
                                                                        product: max115v,
                                                                        activePrice: max115vPrice,
                                                                        fulfillmentMode: sizingFulfillment,
                                                                        cartItems,
                                                                        addToCart,
                                                                        syncInventory,
                                                                    });
                                                                } catch (err: any) {
                                                                    setExpressError({
                                                                        id: max115v.id,
                                                                        message: err?.message || 'Unable to open Express Checkout.',
                                                                    });
                                                                    setExpressLoadingId(null);
                                                                }
                                                            }}
                                                            className="py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-header font-black uppercase text-[11px] tracking-wider flex items-center justify-center gap-1.5 transition-all disabled:opacity-60"
                                                        >
                                                            <Lock className="size-3.5 shrink-0" />
                                                            <span>
                                                                {sizingFulfillment === 'delivery'
                                                                    ? `14k 115V +$50 Delivery ($${(max115vPrice + 50).toLocaleString()})`
                                                                    : `14k 115V Express Pickup ($${max115vPrice})`}
                                                            </span>
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                addToCart(
                                                                    {
                                                                        ...max115v,
                                                                        price: max115vPrice,
                                                                        promo_price: max115vPromo ? max115v.promo_price! : undefined,
                                                                        image_url: max115vImg,
                                                                    },
                                                                    { fulfillmentMode: 'delivery' }
                                                                );
                                                                openCart();
                                                            }}
                                                            className="py-2.5 px-3 rounded-xl bg-primary/20 hover:bg-primary hover:text-slate-950 border border-primary/45 text-cyan-200 font-header font-black uppercase text-[11px] tracking-wider flex items-center justify-center gap-1.5 transition-all"
                                                        >
                                                            <ShoppingCart className="size-3.5 shrink-0" />
                                                            <span>Add 14k 115V to Cart</span>
                                                        </button>
                                                        <Link
                                                            href={`/shop/${max115vSlug}`}
                                                            className="py-2.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white font-header font-bold uppercase text-[11px] tracking-wider flex items-center justify-center gap-1.5 transition-all"
                                                        >
                                                            <span>View 14k 115V Specs</span>
                                                            <ArrowRight className="size-3.5 text-cyan-400" />
                                                        </Link>
                                                    </div>
                                                </div>
                                            );
                                        })()}
                                    </div>
                                )}
                            </div>

                            {/* Inline $0 In-Home Sizing & Installation Capture (distinct id="sizing-step5-estimate" avoids duplicate #quick-estimate ID on /sizing) */}
                            <div className="text-left">
                                <QuickEstimateCapture
                                    id="sizing-step5-estimate"
                                    compact
                                    defaultService="Window AC Installation"
                                    defaultNotes={getDispatchNotes()}
                                    heading={`Request a $0 In-Home Window & Circuit Assessment (${calculation.recommendedBtu.toLocaleString()} BTU Load)`}
                                    subheading={`By Appointment First • Your ${width}×${length} ft (${calculation.area} sq ft) room profile is automatically attached. Enter your phone number and our Oahu cooling specialists will confirm exact window fit, jalousie/bracket needs, and in-stock availability.`}
                                    contextLabel="Oahu BTU Sizing Wizard Step 5"
                                />
                                <div className="text-center">
                                    <button 
                                        type="button"
                                        onClick={() => setStep(1)}
                                        className="px-6 py-2.5 bg-white/5 border border-white/10 hover:bg-white/10 text-slate-300 font-mono text-[10px] uppercase tracking-widest rounded-xl transition-all"
                                    >
                                        Recalculate Another Room
                                    </button>
                                </div>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </div>
    );
}
