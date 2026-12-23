'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ProtectedEmailLink } from '@/components/ProtectedEmailLink';
import { useRouter, useSearchParams } from 'next/navigation';
import { startTransition, useEffect, useState, useRef, useMemo, Suspense } from 'react';
// Fix import path: go up two levels to 'web', then into 'context'
import { useCart } from '../../context/CartContext';
import { getProductImages } from '../../lib/product-images';
import { Product } from '../../types/inventory';
import { PRODUCT_IDENTIFIERS } from '@/lib/product-identifiers';
import { trackAbCtaClick, useAbVariant } from '@/lib/ab-testing';
import { expandBareOahuZipToTown } from '@/lib/oahu-zip-coverage';
import { appendLeadAttribution, buildGa4EcommerceItem, trackEcommerceEvent, trackFunnelEvent } from '@/lib/tracking';
import { INITIAL_CATALOG_PRODUCTS } from '@/lib/catalog-seed';
import { resolveSellableStock, startExpressPickupCheckout } from '@/lib/express-pickup';
import { fetchLiveCatalogProducts, invalidateLiveInventoryCache } from '@/lib/use-live-inventory';
import { EditableText } from '@/components/EditableText';
import { useContent } from '@/lib/context/ContentContext';
import { BackToTop } from '@/components/BackToTop';
import { ReviewsPavilion } from '@/components/ReviewsPavilion';
import { OahuEEATAuthorityBar } from '@/components/OahuEEATAuthorityBar';
import { QuickEstimateCapture } from '@/components/QuickEstimateCapture';
import { cn, generateProductSlug, isCampaignActive as isCampaignActiveChecker } from '@/lib/utils';
import contentData from '@/lib/content/content.json';

import { 
    AlertTriangle, Warehouse, Truck, Ban, Leaf, Wind, ArrowUpRight, Eye, Check, X,
    Maximize2, Snowflake, Cpu, LayoutGrid, ShoppingCart, FileText, Mail, Droplets, Sun, Gauge,
    Plug, Wrench, Sparkles, RotateCcw, Phone, Calendar, Search, SlidersHorizontal, ArrowUpDown,
    Layers, Filter, ShieldCheck, ChevronDown, Lock, Loader2
} from 'lucide-react';

const LucideIconMap: Record<string, React.ComponentType<any>> = {
    energy_savings_leaf: Leaf,
    settings_overscan: Maximize2,
    ac_unit: Snowflake,
    token: Cpu,
    vertical_split: LayoutGrid,
    local_shipping: Truck,
    warehouse: Warehouse,
    warning: AlertTriangle,
    block: Ban,
    eco: Leaf,
    shopping_cart: ShoppingCart,
    description: FileText,
    mail: Mail,
    north_east: ArrowUpRight,
    humidity_mid: Droplets,
    wb_sunny: Sun,
    speed: Gauge,
    visibility: Eye,
    add_shopping_cart: ShoppingCart,
};

function DynamicIcon({ name, className }: { name: string; className?: string }) {
    const IconComponent = LucideIconMap[name];
    if (!IconComponent) {
        console.warn(`Icon ${name} not found in LucideIconMap`);
        return <AlertTriangle className={className} />;
    }
    return <IconComponent className={className} />;
}

function ShopUrlParamSync({
    onSync,
    syncRef,
}: {
    onSync: () => void;
    syncRef: React.MutableRefObject<string | null>;
}) {
    const searchParams = useSearchParams();
    const queryKey = searchParams.toString();
    const onSyncRef = useRef(onSync);
    onSyncRef.current = onSync;
    useEffect(() => {
        if (syncRef.current === queryKey) return;
        syncRef.current = queryKey;
        onSyncRef.current();
    }, [queryKey, syncRef]);
    return null;
}

function ShopPageContent() {
    const { addToCart, items, openCart, syncInventory, fulfillmentMode, setFulfillmentMode } = useCart();
    const fulfillAbVariant = useAbVariant('exp_quickshop_fulfillment');
    const cardAbVariant = useAbVariant('exp_card_express_cta');
    const [compareExpressLoadingId, setCompareExpressLoadingId] = useState<number | null>(null);
    const [products, setProducts] = useState<Product[]>(INITIAL_CATALOG_PRODUCTS);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const lastSyncedQueryRef = useRef<string | null>(null);
    const { content } = useContent();

    // Multi-tier filter states
    const [selectedCategory, setSelectedCategory] = useState<'ALL' | 'dual_inverter' | 'base' | 'casement' | 'ge' | 'universal_fit'>('ALL');
    const [selectedCapacity, setSelectedCapacity] = useState<'ALL' | 'BEDROOM' | 'MASTER' | 'LIVING'>('ALL');
    const [selectedVoltage, setSelectedVoltage] = useState<'ALL' | '115V' | '230V'>('ALL');
    const [selectedMount, setSelectedMount] = useState<'ALL' | 'HUNG' | 'SLIDER' | 'SLEEVE'>('ALL');
    const [inStockOnly, setInStockOnly] = useState<boolean>(false);
    const [sortOption, setSortOption] = useState<'featured' | 'price_asc' | 'price_desc' | 'btu_asc' | 'btu_desc' | 'ceer'>('featured');
    const [isMoreFiltersOpen, setIsMoreFiltersOpen] = useState<boolean>(false);

    // Comparison drawer state
    const [compareList, setCompareList] = useState<Product[]>([]);
    const [isCompareOpen, setIsCompareOpen] = useState<boolean>(false);
    const [isCheckoutCanceled, setIsCheckoutCanceled] = useState<boolean>(false);
    const [canceledSku, setCanceledSku] = useState<number | null>(null);
    const [canceledQty, setCanceledQty] = useState<number>(1);
    const [canceledItemsCount, setCanceledItemsCount] = useState<number>(1);
    const [canceledItemsParam, setCanceledItemsParam] = useState<string>('');
    const [canceledFulfillment, setCanceledFulfillment] = useState<'pickup' | 'delivery'>('pickup');
    const [isTopCallbackOpen, setIsTopCallbackOpen] = useState<boolean>(false);
    const [topCallbackService, setTopCallbackService] = useState<string>('Waipahu Warehouse Pickup Inquiry');
    const [topCallbackNotes, setTopCallbackNotes] = useState<string>('');
    const [resumePickupLoading, setResumePickupLoading] = useState<'pickup' | 'delivery' | null>(null);
    const [resumeCheckoutError, setResumeCheckoutError] = useState<string>('');
    const [preorderNotice, setPreorderNotice] = useState<{
        type: 'deposit' | 'balance' | 'cancelled' | 'balance_pending';
        code: string;
    } | null>(null);

    useEffect(() => {
        if (typeof window === 'undefined') return;
        const onPageShow = () => setResumePickupLoading(null);
        window.addEventListener('pageshow', onPageShow);
        return () => window.removeEventListener('pageshow', onPageShow);
    }, []);

    useEffect(() => {
        if (typeof window === 'undefined') return;
        const handleShopPrefill = (ev: Event) => {
            const detail = (ev as CustomEvent)?.detail;
            if (detail?.service && typeof detail.service === 'string') {
                setTopCallbackService(detail.service);
            }
            if (detail?.notes && typeof detail.notes === 'string') {
                setTopCallbackNotes(detail.notes);
            }
            setIsTopCallbackOpen(true);
            window.setTimeout(() => {
                const el = document.getElementById('shop-top-callback') || document.getElementById('quick-estimate');
                el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                window.setTimeout(() => {
                    el?.querySelector<HTMLInputElement>('input[name="name"], input[name="full_name"]')?.focus({ preventScroll: true });
                }, 320);
            }, 60);
        };
        window.addEventListener('ahac:prefill-estimate', handleShopPrefill);
        return () => window.removeEventListener('ahac:prefill-estimate', handleShopPrefill);
    }, []);

    const handleToggleCompare = (product: Product) => {
        setCompareList(prev => {
            const exists = prev.some(p => p.id === product.id);
            if (exists) {
                return prev.filter(p => p.id !== product.id);
            }
            if (prev.length >= 3) {
                return [...prev.slice(1), product];
            }
            return [...prev, product];
        });
    };

    const stripUrlFilterKeys = (keys: string[]) => {
        if (typeof window === 'undefined') return;
        const params = new URLSearchParams(window.location.search);
        let changed = false;
        for (const k of keys) {
            if (params.has(k)) {
                params.delete(k);
                changed = true;
            }
        }
        const nextQs = params.toString();
        lastSyncedQueryRef.current = nextQs;
        if (changed) {
            const nextUrl = `${window.location.pathname}${nextQs ? `?${nextQs}` : ''}${window.location.hash}`;
            window.history.replaceState(null, '', nextUrl);
        }
    };

    const handleResetFilters = () => {
        setSearchQuery('');
        setSelectedCategory('ALL');
        setSelectedCapacity('ALL');
        setSelectedVoltage('ALL');
        setSelectedMount('ALL');
        setInStockOnly(false);
        setSortOption('featured');
        setIsMoreFiltersOpen(false);
        stripUrlFilterKeys(['q', 'category', 'capacity', 'voltage', 'mount', 'sort']);
    };

    const activeSecondaryFilterCount = (selectedCapacity !== 'ALL' ? 1 : 0) + (selectedVoltage !== 'ALL' ? 1 : 0) + (selectedMount !== 'ALL' ? 1 : 0);

    const isFiltered = Boolean(
        searchQuery.trim() ||
        selectedCategory !== 'ALL' ||
        selectedCapacity !== 'ALL' ||
        selectedVoltage !== 'ALL' ||
        selectedMount !== 'ALL' ||
        inStockOnly ||
        sortOption !== 'featured'
    );

    const applyUrlFilters = () => {
        if (typeof window === 'undefined') return;
        const params = new URLSearchParams(window.location.search);
        const qParam = params.get('q');
        const catParam = (params.get('category') || '').toLowerCase();
        const capParam = (params.get('capacity') || '').toLowerCase();
        const voltParam = (params.get('voltage') || '').toLowerCase();
        const mountParam = (params.get('mount') || '').toLowerCase();
        const hash = (window.location.hash || '').replace('#', '').toLowerCase();

        if (/^(?:true|1|yes)$/i.test(params.get('canceled') || params.get('cancelled') || '')) {
            setIsCheckoutCanceled(true);
            const itemsParam = (params.get('items') || '').trim();
            if (itemsParam) {
                setCanceledItemsParam(itemsParam);
                const allPairs = itemsParam.split(',').filter(Boolean);
                setCanceledItemsCount(Math.max(1, allPairs.length));
                const firstPair = allPairs[0] || '';
                const [firstId, firstQty] = firstPair.split(':');
                const parsedFirstId = Number(firstId);
                const parsedFirstQty = Number(firstQty);
                if (Number.isInteger(parsedFirstId) && parsedFirstId >= 1 && parsedFirstId <= 16) {
                    setCanceledSku(parsedFirstId);
                }
                if (Number.isInteger(parsedFirstQty) && parsedFirstQty >= 1 && parsedFirstQty <= 20) {
                    setCanceledQty(parsedFirstQty);
                }
            }
            const skuNum = Number(params.get('sku'));
            if (Number.isInteger(skuNum) && skuNum >= 1 && skuNum <= 16) {
                setCanceledSku(skuNum);
            }
            const qtyNum = Number(params.get('qty'));
            if (Number.isInteger(qtyNum) && qtyNum >= 1 && qtyNum <= 20) {
                setCanceledQty(qtyNum);
            }
            const fMode = params.get('fulfillment');
            if (fMode === 'delivery' || fMode === 'pickup') {
                setCanceledFulfillment(fMode);
            }
            let pendingHoldFromStorage = '';
            try {
                const rawPending = window.localStorage.getItem('ahac_pending_order');
                if (rawPending) {
                    const parsedPending = JSON.parse(rawPending);
                    if (typeof parsedPending?.reservationId === 'string' && /^RSV-[A-Z0-9]{4,32}$/i.test(parsedPending.reservationId)) {
                        pendingHoldFromStorage = parsedPending.reservationId.trim();
                        delete parsedPending.reservationId;
                        window.localStorage.setItem('ahac_pending_order', JSON.stringify(parsedPending));
                    }
                }
            } catch {
                // Non-blocking storage cleanup
            }
            const releaseHold = params.get('release_hold');
            const effectiveHold = releaseHold && /^RSV-[A-Z0-9]{4,32}$/i.test(releaseHold) ? releaseHold : pendingHoldFromStorage;
            if (effectiveHold) {
                if (releaseHold) {
                    params.delete('release_hold');
                    const nextQs = params.toString();
                    const nextUrl = `${window.location.pathname}${nextQs ? `?${nextQs}` : ''}${window.location.hash}`;
                    window.history.replaceState({}, '', nextUrl);
                }
                fetch('/api/v1/products/release-reservation', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ reservation_id: effectiveHold }),
                })
                    .catch(() => {})
                    .finally(() => {
                        invalidateLiveInventoryCache();
                        fetchLiveCatalogProducts(true)
                            .then((fresh) => {
                                startTransition(() => {
                                    setProducts(fresh);
                                });
                            })
                            .catch(() => {});
                        syncInventory();
                    });
            }
        }

        const preorderConfirmed = params.get('preorder_confirmed');
        const preorderSettled = params.get('preorder_settled');
        const preorderCancelled = params.get('preorder_cancelled');
        const preorderBalancePending = params.get('preorder_balance_pending');
        if (preorderConfirmed && /^PO-[A-Z0-9]{4,24}$/i.test(preorderConfirmed)) {
            setPreorderNotice({ type: 'deposit', code: preorderConfirmed.toUpperCase() });
        } else if (preorderSettled && /^PO-[A-Z0-9]{4,24}$/i.test(preorderSettled)) {
            setPreorderNotice({ type: 'balance', code: preorderSettled.toUpperCase() });
        } else if (preorderCancelled && /^PO-[A-Z0-9]{4,24}$/i.test(preorderCancelled)) {
            setPreorderNotice({ type: 'cancelled', code: preorderCancelled.toUpperCase() });
        } else if (preorderBalancePending && /^PO-[A-Z0-9]{4,24}$/i.test(preorderBalancePending)) {
            setPreorderNotice({ type: 'balance_pending', code: preorderBalancePending.toUpperCase() });
        }

        setSearchQuery(qParam || '');

        // Keep #dual_inverter, #base, #ge, #universal_fit, #casement as pure section jump anchors so all 16 models remain mounted;
        // single-category filtering uses explicit ?category=... query parameters or category toolbar tabs.
        if (catParam === 'dual_inverter') {
            setSelectedCategory('dual_inverter');
        } else if (catParam === 'standard' || catParam === 'base') {
            setSelectedCategory('base');
        } else if (catParam === 'wall_unit' || catParam === 'ge') {
            setSelectedCategory('ge');
        } else if (catParam === 'casement') {
            setSelectedCategory('casement');
        } else if (catParam === 'universal_fit') {
            setSelectedCategory('universal_fit');
        } else {
            setSelectedCategory('ALL');
            if (['dual_inverter', 'base', 'ge', 'universal_fit', 'casement', 'rebate', 'in-stock-waipahu-models'].includes(hash)) {
                window.requestAnimationFrame(() => {
                    document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                });
            }
        }

        if (capParam === 'small' || capParam === 'bedroom') {
            setSelectedCapacity('BEDROOM');
            setIsMoreFiltersOpen(true);
        } else if (capParam === 'medium' || capParam === 'master') {
            setSelectedCapacity('MASTER');
            setIsMoreFiltersOpen(true);
        } else if (capParam === 'large' || capParam === 'living') {
            setSelectedCapacity('LIVING');
            setIsMoreFiltersOpen(true);
        } else {
            setSelectedCapacity('ALL');
        }

        if (voltParam === '115v') {
            setSelectedVoltage('115V');
            setIsMoreFiltersOpen(true);
        } else if (voltParam === '230v') {
            setSelectedVoltage('230V');
            setIsMoreFiltersOpen(true);
        } else {
            setSelectedVoltage('ALL');
        }

        if (mountParam === 'sleeve' || mountParam === 'wall') {
            setSelectedMount('SLEEVE');
            setIsMoreFiltersOpen(true);
        } else if (mountParam === 'slider' || mountParam === 'casement') {
            setSelectedMount('SLIDER');
            setIsMoreFiltersOpen(true);
        } else if (mountParam === 'hung' || mountParam === 'jalousie' || mountParam === 'standard') {
            setSelectedMount('HUNG');
            setIsMoreFiltersOpen(true);
        } else {
            setSelectedMount('ALL');
        }
    };

    // Sync hash fragments (#dual_inverter, #base, #ge, #universal_fit, #rebate) & browser back/forward navigation
    useEffect(() => {
        if (typeof window === 'undefined') return;
        const onPopOrHash = () => {
            lastSyncedQueryRef.current = new URLSearchParams(window.location.search).toString();
            applyUrlFilters();
        };
        window.addEventListener('hashchange', onPopOrHash);
        window.addEventListener('popstate', onPopOrHash);
        return () => {
            window.removeEventListener('hashchange', onPopOrHash);
            window.removeEventListener('popstate', onPopOrHash);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const filteredProducts = useMemo(() => {
        let result = products.filter(p => {
            // Search query across specifications, MPNs, shorthand/fractional BTUs, prices, rebates & homeowner plug synonyms
            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase().trim();
                const qNorm = q.replace(/,/g, '');
                const ident = PRODUCT_IDENTIFIERS[p.id];
                const brandUpper = (ident?.brand || (p.name.startsWith('GE') ? 'GE' : 'LG')).toUpperCase();

                if (qNorm === 'ge' || qNorm === 'ge appliances') {
                    if (!brandUpper.startsWith('GE')) return false;
                } else if (qNorm === 'lg') {
                    if (brandUpper !== 'LG') return false;
                }

                const btuRounded = p.btu ? `${Math.round(p.btu / 1000)}k` : '';
                const btuExactFrac = p.btu && p.btu % 1000 !== 0 ? `${(p.btu / 1000).toFixed(1)}k ${Math.floor(p.btu / 1000)}k` : '';
                const btuAliases =
                    p.btu === 23500 || p.btu === 23000
                        ? '24k 24000'
                        : p.btu === 14000
                        ? '15k 15000'
                        : p.btu === 7600 || p.btu === 8200
                        ? '8k 8000'
                        : '';
                const btuFormatted = p.btu ? p.btu.toLocaleString().toLowerCase() : '';
                const isRebateModel = p.subcategory === 'dual_inverter' || p.id === 15;
                const isWallOrSleeve = p.subcategory === 'ge' || p.subcategory === 'universal_fit' || p.subcategory === 'casement';
                const is44dbModel = (p.noise_level || '').toLowerCase().includes('44');
                const isQuietModel = p.subcategory === 'dual_inverter' || p.id === 15 || is44dbModel;
                const isBedroomModel = Boolean(p.btu && p.btu > 0 && p.btu <= 12000);
                const is115v = Boolean(p.voltage && p.voltage.includes('115V'));
                const is230v = Boolean(p.voltage && (p.voltage.includes('230V') || p.voltage.includes('208')));
                const isSmartWifi = p.subcategory === 'dual_inverter' || p.subcategory === 'universal_fit' || p.id === 15;

                const isLivingRoomModel = Boolean(p.btu && p.btu >= 12000);
                const isR32Inverter = p.subcategory === 'dual_inverter' || p.id === 15;

                // Numeric square-footage query matching ("500 sq ft", "500 sqft", "300 sq ft", "400 sf")
                const sqFtMatch = qNorm.match(/\b(\d{2,4})\s*(?:sq\.?\s*ft\.?|sqft|sf|square\s*feet|square\s*foot)\b/i);
                let matchesSqFtRange = false;
                if (sqFtMatch && p.btu && p.btu > 0) {
                    const targetSqFt = Number(sqFtMatch[1]);
                    const covNums = `${p.coverage_oahu || ''} ${p.coverage_aham || ''} ${p.coverage || ''}`
                        .replace(/,/g, '')
                        .match(/\d{2,4}/g)
                        ?.map(Number)
                        .filter((n) => n >= 100 && n <= 2000) || [];
                    if (covNums.length > 0 && targetSqFt >= 80 && targetSqFt <= 2000) {
                        const maxCov = Math.max(...covNums);
                        const minCov = Math.min(...covNums);
                        matchesSqFtRange = maxCov >= targetSqFt * 0.85 && minCov <= targetSqFt * 1.5;
                    }
                }

                const searchableHaystack = [
                    p.name,
                    p.key_spec,
                    p.performance_specs,
                    p.category,
                    p.subcategory,
                    p.voltage,
                    p.coverage,
                    p.coverage_aham,
                    p.coverage_oahu,
                    p.sizing_notes,
                    p.noise_level,
                    p.chassis_type,
                    p.ceer_rating,
                    p.btu ? String(p.btu) : '',
                    btuFormatted,
                    btuRounded,
                    btuExactFrac,
                    btuAliases,
                    `$${p.price}`,
                    String(p.price),
                    p.price <= 450 ? 'budget affordable entry cheap' : '',
                    ident?.brand,
                    ident?.mpn,
                    ident?.gtin12,
                    ident?.catalystBadge,
                    ident?.bestFor,
                    p.btu && p.btu > 0 ? 'air conditioner window ac unit cooling a/c sqft sf square feet' : 'wall sleeve casement',
                    is115v ? '115v 110v 120v 15a standard outlet regular plug' : '',
                    is230v ? '230v 220v 240v 208v heavy duty' : '',
                    isSmartWifi ? 'wifi smart app thinq smarthq' : '',
                    isR32Inverter ? 'r-32 r32 variable speed inverter' : '',
                    p.subcategory === 'universal_fit' ? 'heat heater cool+heat cool and heat jalousie window hung' : '',
                    isRebateModel ? 'rebate $45 hawaii energy star' : '',
                    isWallOrSleeve ? '26" 26 inch wall sleeve condo built-in thru-the-wall through-the-wall' : 'jalousie window hung slider double-hung',
                    is44dbModel ? '44db whisper silent' : '',
                    isQuietModel ? 'quiet inverter' : '',
                    isBedroomModel ? 'bedroom' : '',
                    isLivingRoomModel ? 'living room great room open concept large room' : '',
                ]
                    .filter(Boolean)
                    .join(' ')
                    .toLowerCase();

                const searchableNorm = searchableHaystack.replace(/,/g, '');
                const searchableCompact = searchableNorm.replace(/-/g, '');
                const qCompact = qNorm.replace(/-/g, '');
                const tokens = qNorm.split(/\s+/).filter(Boolean);
                const nonSqFtTokens = sqFtMatch
                    ? qNorm
                          .replace(/\b\d{2,4}\s*(?:sq\.?\s*ft\.?|sqft|sf|square\s*feet|square\s*foot)\b/gi, ' ')
                          .trim()
                          .split(/\s+/)
                          .filter(Boolean)
                    : [];
                const matchesDirect =
                    searchableHaystack.includes(q) ||
                    searchableNorm.includes(qNorm) ||
                    (qCompact.length >= 3 && searchableCompact.includes(qCompact));
                const matchesAllTokens =
                    tokens.length > 1 &&
                    tokens.every(tok => {
                        if (tok === 'ge') return brandUpper.startsWith('GE');
                        if (tok === 'lg') return brandUpper === 'LG';
                        const tokCompact = tok.replace(/-/g, '');
                        return searchableNorm.includes(tok) || (tokCompact.length >= 3 && searchableCompact.includes(tokCompact));
                    });
                const matchesSqFtWithModifiers =
                    matchesSqFtRange &&
                    nonSqFtTokens.every((tok) => {
                        if (tok === 'ge') return brandUpper.startsWith('GE');
                        if (tok === 'lg') return brandUpper === 'LG';
                        if (tok === 'for' || tok === 'in' || tok === 'room') return true;
                        const tokCompact = tok.replace(/-/g, '');
                        return searchableNorm.includes(tok) || (tokCompact.length >= 3 && searchableCompact.includes(tokCompact));
                    });

                if (!matchesDirect && !matchesAllTokens && !matchesSqFtWithModifiers) {
                    return false;
                }
            }

            // Category filter
            if (selectedCategory !== 'ALL') {
                if (p.subcategory !== selectedCategory) return false;
            }

            // Voltage filter
            if (selectedVoltage === '115V') {
                if (!p.voltage || p.voltage === 'N/A' || !p.voltage.includes('115V')) return false;
            } else if (selectedVoltage === '230V') {
                if (!p.voltage || p.voltage === 'N/A' || (!p.voltage.includes('230V') && !p.voltage.includes('208'))) return false;
            }

            // Room sizing capacity filter
            if (selectedCapacity === 'BEDROOM') {
                if (!p.btu || p.btu <= 0 || p.btu > 8500) return false;
            } else if (selectedCapacity === 'MASTER') {
                if (!p.btu || p.btu < 9000 || p.btu > 14500) return false;
            } else if (selectedCapacity === 'LIVING') {
                if (!p.btu || p.btu < 15000) return false;
            }

            // Window mounting type filter
            if (selectedMount === 'SLIDER') {
                if (!p.btu || p.btu <= 0 || p.btu > 10000 || p.subcategory === 'ge' || p.subcategory === 'casement') return false;
            } else if (selectedMount === 'SLEEVE') {
                if (p.subcategory !== 'universal_fit' && p.subcategory !== 'ge' && p.subcategory !== 'casement') return false;
            } else if (selectedMount === 'HUNG') {
                if (p.subcategory === 'casement' || p.subcategory === 'ge') return false;
            }

            // In-stock only filter
            if (inStockOnly && resolveSellableStock(p) <= 0) {
                return false;
            }

            return true;
        });

        // Sorting (in-stock proven Oahu sellers prioritized first in default Featured view)
        const FEATURED_PRIORITY_RANK: Record<number, number> = {
            1: 1,  // 6k Dual Inverter ($560)
            5: 2,  // 14k 115V Dual Inverter ($785, 42 in stock)
            3: 3,  // 10k Dual Inverter ($650)
            11: 4, // 8k Standard Budget ($395)
            6: 5,  // 18k Dual Inverter ($925)
            7: 6,  // 23.5k Dual Inverter ($1,025)
            15: 7, // GE 12k R-32 Built-In Inverter ($1,200)
            13: 8, // GE 8.2k Built-In ($1,000)
            8: 9,  // LG 7.6k Cool+Heat ($650)
            9: 10, // LG 18k Cool+Heat ($925)
            12: 11,// LG 12k Universal ($625)
            4: 12, // LG 12k Dual Inverter ($745)
            14: 13,// GE 10k Built-In ($1,100)
            16: 14,// GE RAB26A 26" Wall Sleeve ($275)
            2: 15, // LG 8k Dual Inverter ($595)
            10: 16,// LG 23k Cool+Heat ($1,025)
        };
        const resolveSortPrice = (item: Product) =>
            isCampaignActiveChecker() && item.promo_price && item.promo_price > 0 && item.promo_price < item.price
                ? item.promo_price
                : item.price;
        return result.sort((a, b) => {
            if (sortOption === 'price_asc') return resolveSortPrice(a) - resolveSortPrice(b);
            if (sortOption === 'price_desc') return resolveSortPrice(b) - resolveSortPrice(a);
            if (sortOption === 'btu_asc') return (a.btu || 0) - (b.btu || 0);
            if (sortOption === 'btu_desc') return (b.btu || 0) - (a.btu || 0);
            if (sortOption === 'ceer') {
                const ceerA = parseFloat(a.ceer_rating || '0');
                const ceerB = parseFloat(b.ceer_rating || '0');
                return ceerB - ceerA;
            }
            const stockDiff = (resolveSellableStock(b) > 0 ? 1 : 0) - (resolveSellableStock(a) > 0 ? 1 : 0);
            if (stockDiff !== 0) return stockDiff;
            return (FEATURED_PRIORITY_RANK[a.id] ?? 99) - (FEATURED_PRIORITY_RANK[b.id] ?? 99);
        });
    }, [products, searchQuery, selectedCategory, selectedCapacity, selectedVoltage, selectedMount, inStockOnly, sortOption]);

    const CATEGORIES = [
        { id: 'ALL', label: 'All Units', count: products.length },
        { id: 'dual_inverter', label: 'LG Dual Inverter', count: products.filter(p => p.subcategory === 'dual_inverter').length },
        { id: 'base', label: 'LG Standard', count: products.filter(p => p.subcategory === 'base').length },
        { id: 'ge', label: 'GE 26" Built-In', count: products.filter(p => p.subcategory === 'ge').length },
        { id: 'universal_fit', label: 'LG Cool + Heat', count: products.filter(p => p.subcategory === 'universal_fit').length },
        { id: 'casement', label: '26" Wall Sleeve', count: products.filter(p => p.subcategory === 'casement').length },
    ];

    const DEFAULT_SHOP_SECTIONS = [
        "dual_inverter", "sizing-banner", "universal_fit", "base", "ge", "casement", "rebate", "appointment-banner", "logistics", "sizing-guide"
    ];

    const rawSections: string[] = (content?.shop?.sections && content.shop.sections.includes("sizing-banner"))
        ? content.shop.sections
        : DEFAULT_SHOP_SECTIONS;

    const sectionOrder: string[] = rawSections.includes("rebate")
        ? rawSections
        : [
            ...rawSections.slice(0, rawSections.indexOf("appointment-banner") !== -1 ? rawSections.indexOf("appointment-banner") : rawSections.length),
            "rebate",
            ...rawSections.slice(rawSections.indexOf("appointment-banner") !== -1 ? rawSections.indexOf("appointment-banner") : rawSections.length),
        ];

    const sectionMap: Record<string, React.ReactNode> = {
        "dual_inverter": (
            <div id="dual_inverter" className="relative space-y-4 md:space-y-7 scroll-mt-28 md:scroll-mt-[192px]">
                <SectionHeader
                    contentKey="shop.dual_inverter"
                    icon="energy_savings_leaf"
                    badge="$45 Hawaii Energy Rebate"
                    narrativeKey="dual_inverter"
                    hideDescription={true}
                />

                {/* Conversion Quick Bridges (Single-row horizontal scroll on mobile to lift Card #1 closer to the fold) */}
                <div className="max-w-4xl mx-auto bg-slate-900/40 border border-white/5 rounded-2xl p-2.5 md:p-3.5 backdrop-blur-md flex items-center justify-between gap-2.5 overflow-x-auto scrollbar-none no-scrollbar text-xs">
                    <div className="flex items-center gap-2 shrink-0">
                        <a
                            href="#base"
                            onClick={() => setSelectedCategory('ALL')}
                            className="inline-flex items-center gap-1.5 text-cyan-300 hover:text-white bg-cyan-500/10 px-2.5 py-1.5 rounded-lg border border-cyan-500/30 hover:border-cyan-400 transition-colors shrink-0 font-mono text-[11px] font-bold"
                        >
                            <span>$395 Budget 8k &darr;</span>
                        </a>
                        <Link 
                            href="/window-ac-installation" 
                            prefetch={false}
                            className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white bg-white/[0.04] px-2.5 py-1.5 rounded-lg border border-white/10 hover:border-primary/40 transition-colors shrink-0"
                        >
                            <Wrench className="size-3 text-primary" />
                            <span>$0 Install Estimate</span>
                        </Link>
                        <Link 
                            href="/clean-vs-replace-window-ac" 
                            prefetch={false}
                            className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white bg-white/[0.04] px-2.5 py-1.5 rounded-lg border border-white/10 hover:border-cyan-400/40 transition-colors shrink-0"
                        >
                            <RotateCcw className="size-3 text-cyan-400" />
                            <span>Clean vs Replace</span>
                        </Link>
                        <a 
                            href="#rebate" 
                            className="inline-flex items-center gap-1.5 text-emerald-300 hover:text-white bg-emerald-500/10 px-2.5 py-1.5 rounded-lg border border-emerald-500/30 hover:border-emerald-400/60 transition-colors shrink-0"
                        >
                            <Leaf className="size-3 text-emerald-400" />
                            <span>$45 Rebate &darr;</span>
                        </a>
                    </div>
                    <Link
                        href="/hawaii-energy-rebate"
                        prefetch={false}
                        className="inline-flex items-center gap-1.5 text-emerald-400 hover:text-emerald-300 font-mono text-[11px] font-bold hover:underline shrink-0"
                    >
                        <FileText className="size-3.5" />
                        <span>$45 Rebate Guide &rarr;</span>
                    </Link>
                </div>

                <ProductGrid
                    products={products.filter(p => p.subcategory === 'dual_inverter')}
                    onQuickAdd={addToCart}
                    rebate="$45 Hawaii Energy Rebate"
                    compareList={compareList}
                    onToggleCompare={handleToggleCompare}
                    priorityFirst={false}
                />
            </div>
        ),

        "sizing-banner": (
            <div id="sizing-banner" className="relative my-8">
                <div className="bg-[#0b1120]/60 border border-primary/20 rounded-3xl p-6 md:p-8 flex flex-col md:flex-row items-center justify-between gap-6 relative overflow-hidden backdrop-blur-md shadow-lg shadow-primary/5 group">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full blur-2xl pointer-events-none z-0" />
                    <div className="absolute top-0 left-0 w-12 h-[2px] bg-gradient-to-r from-primary to-transparent opacity-50 group-hover:w-24 transition-all duration-500"></div>

                    <div className="space-y-2 relative z-10 text-center md:text-left flex-1">
                        <div className="inline-flex items-center gap-2 px-3 py-1 bg-primary/10 border border-primary/20 rounded-full text-primary text-[9px] font-mono uppercase tracking-widest">
                            <span className="relative flex h-1.5 w-1.5">
                                <span className="animate-ping absolute h-full w-full rounded-full bg-primary opacity-75"></span>
                                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-primary"></span>
                            </span>
                            Calibrated Oahu Sizing Matrix
                        </div>
                        <h3 className="text-xl md:text-2xl font-header font-black text-white uppercase tracking-tight">Not Sure What AC Size You Need?</h3>
                        <p className="font-sans text-xs text-slate-400 max-w-xl">
                            Skip the guesswork. Run our interactive, step-by-step sizing wizard calibrated for Hawaii humidity and Oahu micro-climates. Zero typing required.
                        </p>
                    </div>

                    <Link 
                        href="/sizing"
                        prefetch={false}
                        className="w-full md:w-auto px-8 py-3.5 bg-primary hover:bg-primary/95 text-black font-black uppercase text-[10px] tracking-widest rounded-xl transition-all shadow-[0_0_20px_rgba(0,174,239,0.2)] hover:shadow-[0_0_30px_rgba(0,174,239,0.4)] hover:scale-[1.02] flex items-center justify-center gap-2 shrink-0 group active:scale-98 relative z-10"
                    >
                        Launch Sizing Wizard <ArrowUpRight className="size-4 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </Link>
                </div>
            </div>
        ),

        "universal_fit": (
            <div id="universal_fit" className="relative space-y-12 scroll-mt-28 md:scroll-mt-[192px]">
                <SectionHeader
                    contentKey="shop.universal_fit"
                    icon="settings_overscan"
                    narrativeKey="universal_fit"
                    hideDescription={true}
                />
                <ProductGrid
                    products={products.filter(p => p.subcategory === 'universal_fit')}
                    onQuickAdd={addToCart}
                    compareList={compareList}
                    onToggleCompare={handleToggleCompare}
                />
            </div>
        ),

        "base": (
            <div id="base" className="relative space-y-12 scroll-mt-28 md:scroll-mt-[192px]">
                <SectionHeader
                    contentKey="shop.base"
                    icon="ac_unit"
                    narrativeKey="base"
                    hideDescription={true}
                />
                <ProductGrid
                    products={products.filter(p => p.subcategory === 'base')}
                    onQuickAdd={addToCart}
                    compareList={compareList}
                    onToggleCompare={handleToggleCompare}
                />
            </div>
        ),
        "ge": (
            <div id="ge" className="relative space-y-12 scroll-mt-28 md:scroll-mt-[192px]">
                <SectionHeader
                    contentKey="shop.ge"
                    icon="token"
                    narrativeKey="ge"
                    narrativeColor="accent"
                    hideDescription={true}
                />
                <ProductGrid
                    products={products.filter(p => p.subcategory === 'ge')}
                    onQuickAdd={addToCart}
                    compareList={compareList}
                    onToggleCompare={handleToggleCompare}
                />
            </div>
        ),
        "casement": (
            <div id="casement" className="relative space-y-12 scroll-mt-28 md:scroll-mt-[192px]">
                <SectionHeader
                    contentKey="shop.casement"
                    icon="vertical_split"
                    narrativeKey="casement"
                    hideDescription={true}
                />
                <ProductGrid
                    products={products.filter(p => p.subcategory === 'casement')}
                    onQuickAdd={addToCart}
                    compareList={compareList}
                    onToggleCompare={handleToggleCompare}
                />
            </div>
        ),

        "appointment-banner": (
            <div id="appointment-banner" className="relative my-8">
                <div className="bg-gradient-to-r from-slate-900 via-primary/10 to-slate-900 border border-primary/30 rounded-3xl p-6 md:p-8 flex flex-col lg:flex-row items-center justify-between gap-6 shadow-[0_0_30px_rgba(0,174,239,0.1)]">
                    <div className="space-y-2 text-center lg:text-left flex-1">
                        <div className="inline-flex items-center gap-2 px-3.5 py-1 bg-emerald-500/10 border border-emerald-500/30 rounded-full text-emerald-400 font-mono text-[10px] font-bold uppercase tracking-wider">
                            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                            By Appointment First • Free Installation & Replacement Estimates
                        </div>
                        <h3 className="text-xl md:text-2xl font-header font-black text-white uppercase tracking-tight">
                            Need Professional Sizing or Installation Advice?
                        </h3>
                        <p className="font-sans text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
                            It is <strong className="text-white">zero cost to request an in-home estimate</strong> on new or replacement window AC installations! Call our office directly at <a href="tel:808-488-1111" className="text-cyan-300 font-bold hover:underline">(808) 488-1111</a>, email <ProtectedEmailLink className="text-cyan-300 font-bold hover:underline" eventLabel="Shop Appointment Banner Email" />, or submit the inquiry form.
                        </p>
                    </div>

                    <div className="flex flex-col sm:flex-row items-center gap-3 w-full lg:w-auto shrink-0">
                        <a 
                            href="tel:808-488-1111"
                            className="w-full sm:w-auto px-6 py-4 bg-primary hover:bg-cyan-300 text-slate-950 font-header font-black uppercase text-xs tracking-wider rounded-xl transition-all shadow-[0_0_20px_rgba(0,174,239,0.3)] hover:scale-[1.02] flex items-center justify-center gap-2"
                        >
                            <Phone className="size-4 shrink-0" />
                            <span>Call (808) 488-1111</span>
                        </a>
                        <a 
                            href="#quick-estimate"
                            className="w-full sm:w-auto px-6 py-4 bg-slate-800 hover:bg-slate-700 border border-white/10 text-white font-header font-bold uppercase text-xs tracking-wider rounded-xl transition-all hover:scale-[1.02] flex items-center justify-center gap-2"
                        >
                            <Calendar className="size-4 text-cyan-400 shrink-0" />
                            <span>$0 Free Estimate Form &darr;</span>
                        </a>
                    </div>
                </div>
            </div>
        ),

        "logistics": (
            <div id="logistics_container" className="space-y-6">
                <SectionHeader
                    contentKey="shop.logistics"
                    icon="local_shipping"
                    narrativeKey="logistics"
                    hideDescription={true}
                    contentKeyOverride="logistics.pickup"
                    titleHighlightKey="logistics.pickup.title_highlight"
                    topElement={
                        <div className="inline-flex items-center gap-3 px-4 py-1.5 bg-primary/10 border border-primary/20 rounded-full text-primary text-[9px] md:text-[10px] font-header font-black tracking-[0.4em] uppercase shadow-[0_0_20px_rgba(0,174,239,0.15)] mb-2">
                            <span className="relative flex h-1.5 w-1.5">
                                <span className="animate-ping absolute h-full w-full rounded-full bg-primary opacity-75"></span>
                                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-primary"></span>
                            </span>
                            <EditableText contentKey="logistics.badge" />
                        </div>
                    }
                />

                {/* 4 Trust & Service Delivery Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="bg-slate-900/60 border border-white/10 hover:border-primary/40 rounded-2xl p-3.5 flex items-center gap-3 transition-colors shadow-inner">
                        <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
                            <Warehouse className="size-5 text-primary" />
                        </div>
                        <div className="text-left">
                            <div className="text-white font-header font-black text-xs uppercase tracking-wider">Waipahu Pickup</div>
                            <div className="text-slate-400 text-[10px] leading-tight">By Appointment (Leoleo St)</div>
                        </div>
                    </div>

                    <div className="bg-slate-900/60 border border-white/10 hover:border-primary/40 rounded-2xl p-3.5 flex items-center gap-3 transition-colors shadow-inner">
                        <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center shrink-0">
                            <Truck className="size-5 text-cyan-400" />
                        </div>
                        <div className="text-left">
                            <div className="text-white font-header font-black text-xs uppercase tracking-wider">$50 Flat Delivery</div>
                            <div className="text-slate-400 text-[10px] leading-tight">Standard Oahu Residential Zones</div>
                        </div>
                    </div>

                    <div className="bg-slate-900/60 border border-white/10 hover:border-primary/40 rounded-2xl p-3.5 flex items-center gap-3 transition-colors shadow-inner">
                        <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center shrink-0">
                            <Leaf className="size-5 text-emerald-400" />
                        </div>
                        <div className="text-left">
                            <div className="text-white font-header font-black text-xs uppercase tracking-wider">$45 Cash Rebate</div>
                            <div className="text-slate-400 text-[10px] leading-tight">Hawaii Energy Form Included</div>
                        </div>
                    </div>

                    <div className="bg-slate-900/60 border border-white/10 hover:border-primary/40 rounded-2xl p-3.5 flex items-center gap-3 transition-colors shadow-inner">
                        <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center shrink-0">
                            <Wrench className="size-5 text-amber-400" />
                        </div>
                        <div className="text-left">
                            <div className="text-white font-header font-black text-xs uppercase tracking-wider">Zero Upfront Fee</div>
                            <div className="text-slate-400 text-[10px] leading-tight">Free Installation Estimates</div>
                        </div>
                    </div>
                </div>

                <LogisticsSection />
            </div>
        ),
        "sizing-guide": <SizingGuideSection />,
        "rebate": <RebateSection />,

    };

    const hasTrackedItemListRef = useRef(false);

    // Fetch full 16-model live inventory strictly after First Paint/LCP via shared deduplicated client cache
    useEffect(() => {
        let active = true;
        let timer: number | undefined;

        const fetchProducts = async () => {
            try {
                const data = await fetchLiveCatalogProducts();
                if (!active) return;
                startTransition(() => {
                    setProducts(data);
                });

                if (Array.isArray(data) && data.length > 0 && !hasTrackedItemListRef.current) {
                    hasTrackedItemListRef.current = true;
                    trackEcommerceEvent('view_item_list', {
                        item_list_id: 'oahu_warehouse_shop',
                        item_list_name: 'Oahu Waipahu In-Stock Window ACs',
                        items: data.slice(0, 16).map((p: Product, idx: number) => {
                            const activePrice =
                                isCampaignActiveChecker() && p.promo_price && p.promo_price > 0 && p.promo_price < p.price
                                    ? p.promo_price
                                    : p.price;
                            return buildGa4EcommerceItem(p, 1, idx, activePrice);
                        }),
                    });
                }
            } catch (err: any) {
                console.error("Inventory Load Error:", err);
                if (active) setError(err.message || 'Unable to load inventory.');
            } finally {
                if (active) setLoading(false);
            }
        };

        const raf = window.requestAnimationFrame(() => {
            timer = window.setTimeout(() => {
                fetchProducts();
            }, 250);
        });

        const handleInventoryRefresh = () => {
            fetchLiveCatalogProducts(true)
                .then((fresh) => {
                    if (!active) return;
                    startTransition(() => setProducts(fresh));
                })
                .catch(() => {});
        };
        window.addEventListener('ahac:inventory-refresh', handleInventoryRefresh);

        return () => {
            active = false;
            window.cancelAnimationFrame(raf);
            if (timer !== undefined) window.clearTimeout(timer);
            window.removeEventListener('ahac:inventory-refresh', handleInventoryRefresh);
        };
    }, []);

    return (
        <div className="min-h-screen bg-background-dark text-slate-100 font-sans selection:bg-primary/30">
            <Suspense fallback={null}>
                <ShopUrlParamSync onSync={applyUrlFilters} syncRef={lastSyncedQueryRef} />
            </Suspense>

            <main className="max-w-[1600px] mx-auto w-full px-4 md:px-12 pt-[88px] md:pt-[190px] pb-36 md:pb-20 flex-grow">
                {/* Compact Shop Hero & Micro-Trust Bar */}
                <div className="flex flex-col items-center text-center gap-1.5 md:gap-2 mb-4 border-b border-white/5 pb-3 md:pb-4 relative">
                    <div className="absolute inset-0 bg-primary/5 blur-[100px] rounded-full -z-10 opacity-25"></div>
                    <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-primary/30 to-transparent"></div>

                    <div className="w-full max-w-7xl mx-auto flex flex-col items-center">
                        <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-header font-black leading-tight tracking-tight uppercase px-4 neon-glow">
                            <span className="text-white">
                                <EditableText contentKey="shop.hero.title_word1" defaultValue="IN-STOCK" />
                            </span>{" "}
                            <span className="text-primary">
                                <EditableText contentKey="shop.hero.title_word2" defaultValue="OAHU" />
                            </span>{" "}
                            <span className="text-primary">
                                <EditableText contentKey="shop.hero.title_word3" defaultValue="WINDOW AC" />
                            </span>{" "}
                            <span className="text-white">
                                <EditableText contentKey="shop.hero.title_word4" defaultValue="INVENTORY" />
                            </span>
                        </h1>

                        {/* 1-Line Sleek Micro-Trust Strip */}
                        <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] md:text-xs font-mono text-slate-300">
                            <span className="inline-flex items-center gap-1.5 text-primary">
                                <Warehouse className="size-3.5 shrink-0" />
                                <span>Waipahu Warehouse Pickup</span>
                            </span>
                            <span className="text-white/20 hidden sm:inline">•</span>
                            <span className="inline-flex items-center gap-1.5 text-cyan-400">
                                <Truck className="size-3.5 shrink-0" />
                                <span>$50 Flat Oahu Delivery</span>
                            </span>
                            <span className="text-white/20 hidden sm:inline">•</span>
                            <a href="#rebate" className="inline-flex items-center gap-1.5 text-emerald-400 hover:text-emerald-300 hover:underline transition-colors">
                                <Leaf className="size-3.5 shrink-0" />
                                <span>$45 Hawaii Energy Rebates</span>
                            </a>
                            <span className="text-white/20 hidden md:inline">•</span>
                            <span className="inline-flex items-center gap-1.5 text-amber-400">
                                <ShieldCheck className="size-3.5 shrink-0" />
                                <span>1-Yr LG / 2-Yr GE Warranty &amp; Insured Install</span>
                            </span>
                            <span className="text-white/20 hidden sm:inline">•</span>
                            <button
                                type="button"
                                onClick={() => {
                                    setIsTopCallbackOpen((prev) => {
                                        const next = !prev;
                                        if (next && typeof window !== 'undefined') {
                                            window.setTimeout(() => {
                                                const el = document.getElementById('shop-top-callback');
                                                el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                                                window.setTimeout(() => {
                                                    el?.querySelector<HTMLInputElement>('input[name="name"], input[name="full_name"]')?.focus({ preventScroll: true });
                                                }, 300);
                                            }, 60);
                                        }
                                        return next;
                                    });
                                }}
                                aria-expanded={isTopCallbackOpen}
                                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-cyan-200 font-bold transition-colors"
                            >
                                <Calendar className="size-3 shrink-0 text-cyan-400" />
                                <span>{isTopCallbackOpen ? 'Hide $0 Callback ↑' : 'Request $0 Callback / Hold Unit'}</span>
                            </button>
                        </div>
                    </div>
                </div>

                {/* Pre-Order Deposit / Balance / Pause Banner */}
                {preorderNotice && (
                    <div className="max-w-7xl mx-auto px-2 sm:px-4 mb-4">
                        <div
                            className={cn(
                                "p-4 rounded-2xl border flex flex-col sm:flex-row items-center justify-between gap-3 text-xs",
                                preorderNotice.type === 'cancelled' || preorderNotice.type === 'balance_pending'
                                    ? "bg-amber-950/60 border-amber-500/40"
                                    : "bg-emerald-950/60 border-emerald-500/40"
                            )}
                        >
                            <div
                                className={cn(
                                    "flex items-center gap-2.5",
                                    preorderNotice.type === 'cancelled' || preorderNotice.type === 'balance_pending'
                                        ? "text-amber-200"
                                        : "text-emerald-200"
                                )}
                            >
                                {preorderNotice.type === 'cancelled' || preorderNotice.type === 'balance_pending' ? (
                                    <AlertTriangle className="size-4 text-amber-400 shrink-0" />
                                ) : (
                                    <ShieldCheck className="size-4 text-emerald-400 shrink-0" />
                                )}
                                <span>
                                    <strong className="text-white uppercase font-header tracking-wide">
                                        {preorderNotice.type === 'deposit'
                                            ? `Priority Pre-Order Locked (${preorderNotice.code}):`
                                            : preorderNotice.type === 'balance'
                                            ? `Pre-Order Balance Paid (${preorderNotice.code}):`
                                            : `Pre-Order Payment Paused — Zero Charge Made (${preorderNotice.code}):`}
                                    </strong>{' '}
                                    {preorderNotice.type === 'deposit'
                                        ? 'Your deposit is confirmed and your unit is upgraded to Tier-1 Priority on the incoming Waipahu shipment. Check your email for your receipt.'
                                        : preorderNotice.type === 'balance'
                                        ? 'Your remaining unit balance is settled in full. Our Waipahu dispatch desk will coordinate your pickup or delivery window shortly.'
                                        : preorderNotice.type === 'balance_pending'
                                        ? 'No balance payment was charged. Your priority pre-order remains safely reserved — check your approval email to reopen your Stripe balance link or call Waipahu dispatch at (808) 488-1111.'
                                        : 'No deposit was charged and your incoming-shipment waitlist spot remains active. Check your approval email to complete your priority deposit link whenever ready, or call (808) 488-1111.'}
                                </span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-end">
                                <a
                                    href="tel:8084881111"
                                    className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white font-mono text-[10px] font-bold flex items-center gap-1"
                                >
                                    <Phone
                                        className={cn(
                                            "size-3",
                                            preorderNotice.type === 'cancelled' || preorderNotice.type === 'balance_pending'
                                                ? "text-amber-400"
                                                : "text-emerald-400"
                                        )}
                                    />
                                    <span>(808) 488-1111</span>
                                </a>
                                <button
                                    type="button"
                                    onClick={() => setPreorderNotice(null)}
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-white"
                                    aria-label="Dismiss pre-order notice"
                                >
                                    <X className="size-4" />
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Checkout Canceled Recovery Banner */}
                {isCheckoutCanceled && (() => {
                    const canceledModel =
                        (canceledSku
                            ? products.find((p) => p.id === canceledSku) ||
                              INITIAL_CATALOG_PRODUCTS.find((p) => p.id === canceledSku)
                            : null) ||
                        (items[0] ? products.find((p) => p.id === items[0].id) || items[0] : null);
                    const canceledActivePrice =
                        canceledModel && isCampaignActiveChecker() && canceledModel.promo_price && canceledModel.promo_price > 0 && canceledModel.promo_price < canceledModel.price
                            ? canceledModel.promo_price
                            : canceledModel?.price ?? 0;
                    const canceledSellable = canceledModel ? resolveSellableStock(canceledModel) : 0;
                    const isMultiItemCanceled = canceledItemsCount > 1 || items.length > 1;
                    const canResumeExpress = Boolean(canceledModel && canceledSellable > 0);
                    const effectiveCanceledQty = Math.min(Math.max(1, canceledQty), Math.max(1, canceledSellable));
                    return (
                        <div className="max-w-7xl mx-auto px-2 sm:px-4 mb-4">
                            <div className="p-4 rounded-2xl bg-amber-950/60 border border-amber-500/40 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3 text-xs">
                                <div className="flex items-start gap-2.5 text-amber-200">
                                    <AlertTriangle className="size-4 text-amber-400 shrink-0 mt-0.5" />
                                    <div className="space-y-1">
                                        <span>
                                            <strong className="text-white uppercase font-header tracking-wide">Checkout Paused — Zero Charge Made:</strong>{' '}
                                            {isMultiItemCanceled
                                                ? 'All selected Window AC units remain saved in your cart. Resume Free Pickup ($0) or Oahu Delivery ($50), or request a $0 window-fit / hold callback.'
                                                : canceledModel
                                                    ? `Your ${effectiveCanceledQty > 1 ? `${effectiveCanceledQty}x ` : ''}${canceledModel.name} ($${canceledActivePrice.toLocaleString()}) is still in stock at Waipahu. Resume Free Pickup ($0) or Oahu Delivery ($50), or request a $0 window-fit / hold callback.`
                                                    : 'Your selected Window AC units remain saved in your cart.'}
                                        </span>
                                        {resumeCheckoutError && (
                                            <div role="alert" className="text-red-300 font-bold">
                                                {resumeCheckoutError}
                                            </div>
                                        )}
                                    </div>
                                </div>
                                <div className="flex flex-wrap items-center gap-2 shrink-0 w-full lg:w-auto justify-end">
                                    {canResumeExpress && canceledModel && (
                                        <>
                                            <button
                                                type="button"
                                                disabled={resumePickupLoading !== null}
                                                onClick={async () => {
                                                    setResumeCheckoutError('');
                                                    if (isMultiItemCanceled) {
                                                        window.location.href = `/checkout?canceled=true&fulfillment=pickup${canceledItemsParam ? `&items=${encodeURIComponent(canceledItemsParam)}` : ''}`;
                                                        return;
                                                    }
                                                    setResumePickupLoading('pickup');
                                                    try {
                                                        await startExpressPickupCheckout({
                                                            product: canceledModel,
                                                            activePrice: canceledActivePrice,
                                                            quantity: effectiveCanceledQty,
                                                            fulfillmentMode: 'pickup',
                                                            cancelOrigin: '/shop',
                                                            syncInventory,
                                                        });
                                                    } catch (err: any) {
                                                        setResumePickupLoading(null);
                                                        setResumeCheckoutError(err?.message || 'Unable to resume checkout. Please call (808) 488-1111.');
                                                    }
                                                }}
                                                className={`px-3.5 py-2 rounded-xl font-header font-black uppercase text-[10px] tracking-wider transition-all flex items-center gap-1.5 disabled:opacity-60 ${
                                                    canceledFulfillment === 'pickup'
                                                        ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                                                        : 'bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200'
                                                }`}
                                            >
                                                {resumePickupLoading === 'pickup' ? (
                                                    <Loader2 className="size-3.5 animate-spin" />
                                                ) : (
                                                    <Warehouse className="size-3.5" />
                                                )}
                                                <span>Free Pickup ($0)</span>
                                            </button>
                                            <button
                                                type="button"
                                                disabled={resumePickupLoading !== null}
                                                onClick={async () => {
                                                    setResumeCheckoutError('');
                                                    if (isMultiItemCanceled) {
                                                        window.location.href = `/checkout?canceled=true&fulfillment=delivery${canceledItemsParam ? `&items=${encodeURIComponent(canceledItemsParam)}` : ''}`;
                                                        return;
                                                    }
                                                    setResumePickupLoading('delivery');
                                                    try {
                                                        await startExpressPickupCheckout({
                                                            product: canceledModel,
                                                            activePrice: canceledActivePrice,
                                                            quantity: effectiveCanceledQty,
                                                            fulfillmentMode: 'delivery',
                                                            cancelOrigin: '/shop',
                                                            syncInventory,
                                                        });
                                                    } catch (err: any) {
                                                        setResumePickupLoading(null);
                                                        setResumeCheckoutError(err?.message || 'Unable to resume checkout. Please call (808) 488-1111.');
                                                    }
                                                }}
                                                className={`px-3.5 py-2 rounded-xl font-header font-black uppercase text-[10px] tracking-wider transition-all flex items-center gap-1.5 disabled:opacity-60 ${
                                                    canceledFulfillment === 'delivery'
                                                        ? 'bg-cyan-400 hover:bg-cyan-300 text-slate-950'
                                                        : 'bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-200'
                                                }`}
                                            >
                                                {resumePickupLoading === 'delivery' ? (
                                                    <Loader2 className="size-3.5 animate-spin" />
                                                ) : (
                                                    <Truck className="size-3.5" />
                                                )}
                                                <span>Oahu Delivery ($50)</span>
                                            </button>
                                        </>
                                    )}
                                    {items.length > 0 && (
                                        <button
                                            type="button"
                                            onClick={() => openCart()}
                                            className="px-3 py-2 rounded-xl bg-primary/20 hover:bg-primary/30 border border-primary/40 text-cyan-200 font-header font-bold uppercase text-[10px] tracking-wider transition-all flex items-center gap-1.5"
                                        >
                                            <ShoppingCart className="size-3.5" />
                                            <span>Cart ({items.reduce((s, i) => s + (i.quantity || 1), 0)})</span>
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (canceledModel) {
                                                setTopCallbackNotes(
                                                    `Waipahu Pickup Hold / Fit Question for ${canceledModel.name} ($${canceledActivePrice.toLocaleString()}) — Please call me back`
                                                );
                                            }
                                            setIsTopCallbackOpen(true);
                                        }}
                                        className="px-3 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-200 font-header font-bold uppercase text-[10px] tracking-wider flex items-center gap-1"
                                    >
                                        <Calendar className="size-3" />
                                        <span>Hold Unit / $0 Callback</span>
                                    </button>
                                    <a
                                        href="tel:8084881111"
                                        className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white font-mono text-[10px] font-bold flex items-center gap-1"
                                    >
                                        <Phone className="size-3 text-cyan-400" />
                                        <span>(808) 488-1111</span>
                                    </a>
                                    <button
                                        type="button"
                                        onClick={() => setIsCheckoutCanceled(false)}
                                        className="p-1.5 rounded-lg text-slate-400 hover:text-white"
                                        aria-label="Dismiss checkout notice"
                                    >
                                        <X className="size-4" />
                                    </button>
                                </div>
                            </div>
                        </div>
                    );
                })()}

                {/* Above-the-Fold Instant $0 Callback / Hold Unit Drawer on /shop (Zero 9,000px Scroll) */}
                {isTopCallbackOpen && (
                    <div className="max-w-4xl mx-auto px-2 sm:px-4 mb-5">
                        <QuickEstimateCapture
                            id="shop-top-callback"
                            compact
                            defaultService={topCallbackService}
                            defaultNotes={topCallbackNotes || 'Shop Page Callback / Unit Sizing & Pickup Hold Inquiry'}
                            heading="Request a $0 Waipahu Warehouse Callback or Fit Check"
                            subheading="By Appointment First • Have a window/wall-sleeve fit question or want our coordinator to call you back before paying online? Leave your phone number below."
                            contextLabel="Shop Above-Fold Callback & Hold Rescue"
                        />
                    </div>
                )}

                {/* Compact Master Toolbar: Category Tabs + Quick Controls + Collapsible Drawer */}
                <div id="catalog-controls" className="max-w-7xl mx-auto px-2 sm:px-4 mb-5">
                    <div className="bg-slate-900/90 border border-white/10 rounded-2xl p-2.5 sm:p-3.5 backdrop-blur-xl shadow-xl space-y-2.5">
                        
                        {/* Row 1: Horizontal Category Tabs + Sizing Shortcut */}
                        <div className="flex items-center justify-between gap-2 overflow-hidden">
                            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none no-scrollbar flex-1">
                                {CATEGORIES.map(cat => (
                                    <button
                                        key={cat.id}
                                        type="button"
                                        onClick={() => setSelectedCategory(cat.id as any)}
                                        className={cn(
                                            "px-2.5 xl:px-3 py-1.5 rounded-xl text-[11px] xl:text-xs font-header font-black uppercase tracking-wider shrink-0 transition-all flex items-center gap-1.5",
                                            selectedCategory === cat.id
                                                ? "bg-primary text-slate-950 shadow-[0_0_15px_rgba(0,174,239,0.35)] scale-[1.02]"
                                                : "bg-white/[0.04] text-slate-300 hover:text-white hover:bg-white/[0.08] border border-white/5"
                                        )}
                                    >
                                        <span>{cat.label}</span>
                                        <span className={cn(
                                            "text-[10px] px-1.5 py-0.5 rounded-md font-mono",
                                            selectedCategory === cat.id
                                                ? "bg-slate-950/20 text-slate-950 font-black"
                                                : "bg-white/10 text-slate-400"
                                        )}>
                                            {cat.count}
                                        </span>
                                    </button>
                                ))}
                            </div>

                            <Link
                                href="/sizing"
                                className="hidden lg:inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-primary/10 hover:bg-primary/20 border border-primary/30 text-primary text-[11px] font-mono uppercase tracking-wider shrink-0 transition-all hover:scale-[1.02]"
                            >
                                <Sparkles className="size-3" />
                                <span>Sizing Wizard &rarr;</span>
                            </Link>
                        </div>

                        {/* Row 2: Search + In-Stock + Sort + Expand Filters Button */}
                        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                            {/* Search Input */}
                            <div className="relative flex-1 min-w-[200px]">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-slate-400" />
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="Search 16 models by brand, BTU, plug..."
                                    className="w-full pl-9 pr-8 py-2 bg-slate-950/70 border border-white/10 rounded-xl text-base sm:text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/40 transition-all font-sans"
                                />
                                {searchQuery && (
                                    <button
                                        onClick={() => {
                                            setSearchQuery('');
                                            stripUrlFilterKeys(['q']);
                                        }}
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-1"
                                        title="Clear search"
                                    >
                                        <X className="size-3.5" />
                                    </button>
                                )}
                            </div>

                            {/* In-Stock Toggle */}
                            <button
                                type="button"
                                onClick={() => setInStockOnly(!inStockOnly)}
                                className={cn(
                                    "px-3 py-2 rounded-xl border text-xs font-mono uppercase tracking-wider flex items-center gap-1.5 transition-all shrink-0",
                                    inStockOnly
                                        ? "bg-emerald-500/20 border-emerald-500/50 text-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.2)]"
                                        : "bg-slate-950/70 border-white/10 text-slate-400 hover:text-white"
                                )}
                            >
                                <span className={cn("size-2 rounded-full", inStockOnly ? "bg-emerald-400 animate-pulse" : "bg-slate-600")} />
                                <span>In-Stock</span>
                            </button>

                            {/* Sort Selector */}
                            <div className="relative flex items-center shrink-0">
                                <ArrowUpDown className="absolute left-2.5 size-3 text-slate-400 pointer-events-none" />
                                <select
                                    aria-label="Sort Window AC Models"
                                    value={sortOption}
                                    onChange={(e) => setSortOption(e.target.value as any)}
                                    className="pl-7 pr-6 py-2 bg-slate-950/70 border border-white/10 rounded-xl text-base sm:text-xs font-mono text-slate-200 uppercase tracking-wider focus:outline-none focus:border-primary transition-all appearance-none cursor-pointer"
                                >
                                    <option value="featured">Sort: Featured</option>
                                    <option value="price_asc">Price: Low to High</option>
                                    <option value="price_desc">Price: High to Low</option>
                                    <option value="btu_asc">Capacity: Low to High</option>
                                    <option value="btu_desc">Capacity: High to Low</option>
                                    <option value="ceer">Efficiency (CEER)</option>
                                </select>
                            </div>

                            {/* More Filters Toggle Button */}
                            <button
                                type="button"
                                aria-label={activeSecondaryFilterCount > 0 ? `Filters (${activeSecondaryFilterCount}) — Toggle Catalog Filters` : 'Filters — Toggle Catalog Filters'}
                                aria-expanded={isMoreFiltersOpen}
                                onClick={() => setIsMoreFiltersOpen(!isMoreFiltersOpen)}
                                className={cn(
                                    "px-3 py-2 rounded-xl border text-xs font-mono uppercase tracking-wider flex items-center gap-1.5 transition-all shrink-0",
                                    isMoreFiltersOpen || activeSecondaryFilterCount > 0
                                        ? "bg-primary/15 border-primary/50 text-primary shadow-[0_0_12px_rgba(0,174,239,0.2)]"
                                        : "bg-slate-950/70 border-white/10 text-slate-400 hover:text-white"
                                )}
                            >
                                <Filter className="size-3" />
                                <span className="hidden sm:inline">Filters</span>
                                {activeSecondaryFilterCount > 0 && (
                                    <span className="px-1.5 py-0.2 rounded-full bg-primary text-slate-950 font-black text-[10px]">
                                        {activeSecondaryFilterCount}
                                    </span>
                                )}
                                <ChevronDown className={cn("size-3 transition-transform duration-200", isMoreFiltersOpen && "rotate-180")} />
                            </button>
                        </div>

                        {/* Collapsible Secondary Filter Drawer */}
                        {isMoreFiltersOpen && (
                            <div className="pt-3 border-t border-white/10 space-y-3 animate-in fade-in slide-in-from-top-2 duration-200">
                                {/* Multi-Dimensional Filter Strips: Room Sizer, Wall Plug Voltage, Mount */}
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                    {/* Room Sizer */}
                                    <div className="space-y-1.5">
                                        <span className="text-[10px] font-mono uppercase tracking-widest text-slate-400">Room Sizer</span>
                                        <div className="flex flex-wrap gap-1.5">
                                            {[
                                                { id: 'ALL', label: 'All Sizes' },
                                                { id: 'BEDROOM', label: 'Bedrooms (6k-8k)' },
                                                { id: 'MASTER', label: 'Master (10k-14k)' },
                                                { id: 'LIVING', label: 'Great Rooms (18k+)' },
                                            ].map(f => (
                                                <button
                                                    key={f.id}
                                                    type="button"
                                                    onClick={() => setSelectedCapacity(f.id as any)}
                                                    className={cn(
                                                        "px-2.5 py-1 rounded-lg text-[11px] font-mono uppercase tracking-wider transition-all",
                                                        selectedCapacity === f.id
                                                            ? "bg-primary text-slate-950 font-bold shadow-[0_0_12px_rgba(0,174,239,0.3)]"
                                                            : "bg-white/[0.04] text-slate-400 hover:text-white hover:bg-white/[0.08]"
                                                    )}
                                                >
                                                    {f.label}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Wall Plug Voltage */}
                                    <div className="space-y-1.5">
                                        <div className="flex items-center justify-between">
                                            <span className="text-[10px] font-mono uppercase tracking-widest text-slate-400">Plug Voltage</span>
                                            <Link href="/shop/window-ac-plug-guide" className="text-[10px] text-primary hover:underline font-mono uppercase flex items-center gap-1">
                                                <Plug className="size-2.5" />
                                                Guide &rarr;
                                            </Link>
                                        </div>
                                        <div className="flex flex-wrap gap-1.5">
                                            {[
                                                { id: 'ALL', label: 'All Plugs' },
                                                { id: '115V', label: '115V Standard (15A)' },
                                                { id: '230V', label: '230V Heavy Duty (20A+)' },
                                            ].map(v => (
                                                <button
                                                    key={v.id}
                                                    type="button"
                                                    onClick={() => setSelectedVoltage(v.id as any)}
                                                    className={cn(
                                                        "px-2.5 py-1 rounded-lg text-[11px] font-mono uppercase tracking-wider transition-all",
                                                        selectedVoltage === v.id
                                                            ? "bg-emerald-500 text-slate-950 font-bold shadow-[0_0_12px_rgba(16,185,129,0.3)]"
                                                            : "bg-white/[0.04] text-slate-400 hover:text-white hover:bg-white/[0.08]"
                                                    )}
                                                >
                                                    {v.label}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Mounting / Window Type */}
                                    <div className="space-y-1.5">
                                        <span className="text-[10px] font-mono uppercase tracking-widest text-slate-400">Window Fitment</span>
                                        <div className="flex flex-wrap gap-1.5">
                                            {[
                                                { id: 'ALL', label: 'All Mounts' },
                                                { id: 'HUNG', label: 'Standard Sash' },
                                                { id: 'SLIDER', label: 'Slider / Casement' },
                                                { id: 'SLEEVE', label: 'Thru-the-Wall Sleeve' },
                                            ].map(m => (
                                                <button
                                                    key={m.id}
                                                    type="button"
                                                    onClick={() => setSelectedMount(m.id as any)}
                                                    className={cn(
                                                        "px-2.5 py-1 rounded-lg text-[11px] font-mono uppercase tracking-wider transition-all",
                                                        selectedMount === m.id
                                                            ? "bg-cyan-400 text-slate-950 font-bold shadow-[0_0_12px_rgba(34,211,238,0.3)]"
                                                            : "bg-white/[0.04] text-slate-400 hover:text-white hover:bg-white/[0.08]"
                                                    )}
                                                >
                                                    {m.label}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                {/* Popular Quick Queries inside drawer */}
                                <div className="flex items-center gap-2 overflow-x-auto pt-1 scrollbar-none text-[11px]">
                                    <span className="text-[10px] font-mono text-slate-500 uppercase tracking-wider shrink-0 flex items-center gap-1">
                                        <Sparkles className="size-3 text-primary" />
                                        Popular:
                                    </span>
                                    {[
                                        { label: '12,000 BTU Inverter', query: '12,000' },
                                        { label: '$45 Rebate Models', query: 'rebate' },
                                        { label: '115V Standard Plug', query: '115V' },
                                        { label: 'Quiet Dual Inverter', query: 'dual inverter' },
                                        { label: '26" Wall Sleeve', query: '26" sleeve' },
                                        { label: 'Casement / Slider', query: 'casement' },
                                        { label: '230V Great Room', query: '230V' },
                                    ].map(s => (
                                        <button
                                            key={s.label}
                                            type="button"
                                            onClick={() => setSearchQuery(s.query)}
                                            className="px-2 py-0.5 rounded-lg bg-white/[0.03] hover:bg-white/[0.08] border border-white/5 hover:border-primary/30 text-slate-300 hover:text-white shrink-0 font-mono text-[10px] transition-colors"
                                        >
                                            {s.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                    </div>
                </div>

                {/* Active Filter Status Bar & Dismissal Chips */}
                {isFiltered && (
                    <div className="max-w-7xl mx-auto px-4 mb-6 animate-in fade-in duration-300">
                        <div className="flex flex-wrap items-center justify-between gap-3 bg-white/[0.02] border border-white/10 rounded-2xl px-4 py-3">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs font-header font-black uppercase text-white tracking-wider">
                                    Showing {filteredProducts.length} of {products.length} Models
                                </span>

                                {searchQuery && (
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary/10 border border-primary/30 text-primary text-[10px] font-mono">
                                        Search: &quot;{searchQuery}&quot;
                                        <button
                                            onClick={() => {
                                                setSearchQuery('');
                                                stripUrlFilterKeys(['q']);
                                            }}
                                            className="hover:text-white"
                                        >
                                            <X className="size-3" />
                                        </button>
                                    </span>
                                )}

                                {selectedCategory !== 'ALL' && (
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary/10 border border-primary/30 text-primary text-[10px] font-mono">
                                        {CATEGORIES.find(c => c.id === selectedCategory)?.label}
                                        <button
                                            onClick={() => {
                                                setSelectedCategory('ALL');
                                                stripUrlFilterKeys(['category']);
                                            }}
                                            className="hover:text-white"
                                        >
                                            <X className="size-3" />
                                        </button>
                                    </span>
                                )}

                                {selectedCapacity !== 'ALL' && (
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-[10px] font-mono">
                                        Room: {selectedCapacity}
                                        <button
                                            onClick={() => {
                                                setSelectedCapacity('ALL');
                                                stripUrlFilterKeys(['capacity']);
                                            }}
                                            className="hover:text-white"
                                        >
                                            <X className="size-3" />
                                        </button>
                                    </span>
                                )}

                                {selectedVoltage !== 'ALL' && (
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[10px] font-mono">
                                        Voltage: {selectedVoltage}
                                        <button
                                            onClick={() => {
                                                setSelectedVoltage('ALL');
                                                stripUrlFilterKeys(['voltage']);
                                            }}
                                            className="hover:text-white"
                                        >
                                            <X className="size-3" />
                                        </button>
                                    </span>
                                )}

                                {selectedMount !== 'ALL' && (
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-purple-500/10 border border-purple-500/30 text-purple-400 text-[10px] font-mono">
                                        Mount: {selectedMount}
                                        <button
                                            onClick={() => {
                                                setSelectedMount('ALL');
                                                stripUrlFilterKeys(['mount']);
                                            }}
                                            className="hover:text-white"
                                        >
                                            <X className="size-3" />
                                        </button>
                                    </span>
                                )}

                                {inStockOnly && (
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[10px] font-mono">
                                        In Stock Only
                                        <button onClick={() => setInStockOnly(false)} className="hover:text-white"><X className="size-3" /></button>
                                    </span>
                                )}
                            </div>

                            <button
                                onClick={handleResetFilters}
                                className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white font-mono uppercase tracking-wider transition-colors hover:underline"
                            >
                                <RotateCcw className="size-3" />
                                Reset All Filters
                            </button>
                        </div>
                    </div>
                )}

                {/* Catalog Display: Filtered Grid or Curated Sections */}
                <div className="space-y-8 md:space-y-10">
                    {error ? (
                        <div className="py-20 text-center space-y-4 max-w-lg mx-auto bg-red-500/5 border border-red-500/20 rounded-2xl p-8">
                            <AlertTriangle className="text-red-500 size-12 mx-auto mb-2" />
                            <h2 className="text-xl font-header font-black text-red-400 tracking-widest uppercase">Live Connection Failure</h2>
                            <p className="text-slate-400 text-xs tracking-widest uppercase font-bold">{error}</p>
                            <p className="text-slate-500 text-[10px] tracking-widest uppercase mt-4">Review the backend API container health.</p>
                        </div>
                    ) : isFiltered ? (
                        filteredProducts.length === 0 ? (
                            <div className="space-y-8">
                                <div className="py-10 md:py-14 text-center max-w-xl mx-auto bg-slate-900/60 border border-white/10 rounded-3xl p-6 sm:p-8 backdrop-blur-md shadow-2xl space-y-5 animate-in fade-in duration-300">
                                    <div className="size-14 rounded-full bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center mx-auto text-cyan-400 shadow-[0_0_20px_rgba(6,182,212,0.2)]">
                                        <Snowflake className="size-7 animate-pulse" />
                                    </div>
                                    <div className="space-y-2">
                                        <h3 className="text-xl md:text-2xl font-header font-black text-white uppercase tracking-tight">
                                            No Exact Filter Match — Let Us Size It for $0
                                        </h3>
                                        <p className="text-slate-300 text-xs md:text-sm leading-relaxed">
                                            Most Oahu bedrooms &amp; living rooms run standard 115V units ($395–$785) or 26&quot; condo wall units ($1,000–$1,200). Reset filters, request a $0 Waipahu Sizing / Hold Callback, or browse our top 4 in-stock sellers below:
                                        </p>
                                    </div>
                                    <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center gap-2.5 pt-1">
                                        <button
                                            onClick={handleResetFilters}
                                            className="w-full sm:w-auto px-5 py-3 rounded-xl bg-primary hover:bg-cyan-300 text-slate-950 font-header font-black text-xs uppercase tracking-wider transition-all shadow-[0_0_15px_rgba(0,174,239,0.3)] flex items-center justify-center gap-2"
                                        >
                                            <RotateCcw className="size-3.5" />
                                            <span>Reset All Filters</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setIsTopCallbackOpen(true);
                                                if (typeof window !== 'undefined') {
                                                    window.dispatchEvent(
                                                        new CustomEvent('ahac:prefill-estimate', {
                                                            detail: {
                                                                service: 'Window AC Installation',
                                                                notes: searchQuery.trim()
                                                                    ? `[Shop Search Sizing Help] Search query: "${searchQuery.trim()}"`
                                                                    : '[Shop Filter Sizing Help] Requesting Oahu model recommendation',
                                                            },
                                                        })
                                                    );
                                                    window.setTimeout(() => {
                                                        document.getElementById('shop-top-callback')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                                                    }, 60);
                                                }
                                            }}
                                            className="w-full sm:w-auto px-5 py-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 font-header font-black text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2"
                                        >
                                            <Calendar className="size-3.5" />
                                            <span>Request $0 Sizing / Hold Callback</span>
                                        </button>
                                        <a
                                            href="tel:8084881111"
                                            className="w-full sm:w-auto px-5 py-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white font-header font-bold text-xs uppercase tracking-wider transition-colors flex items-center justify-center gap-2"
                                        >
                                            <Phone className="size-3.5 text-cyan-400" />
                                            <span>(808) 488-1111</span>
                                        </a>
                                    </div>
                                </div>
                                {(() => {
                                    const fallbackInStock = [11, 1, 3, 5]
                                        .map((pid) => products.find((p) => p.id === pid))
                                        .filter((p): p is Product => Boolean(p && resolveSellableStock(p) > 0));
                                    if (fallbackInStock.length === 0) return null;
                                    return (
                                        <div className="space-y-3">
                                            <div className="text-center font-mono text-xs uppercase tracking-widest text-emerald-400 font-bold">
                                                Top In-Stock Waipahu Sellers Ready Today ($0 Free Pickup or $50 Delivery)
                                            </div>
                                            <ProductGrid
                                                products={fallbackInStock}
                                                onQuickAdd={addToCart}
                                                compareList={compareList}
                                                onToggleCompare={handleToggleCompare}
                                            />
                                        </div>
                                    );
                                })()}
                            </div>
                        ) : (
                            <>
                                <div className="max-w-7xl mx-auto px-3 md:px-4 mb-4 flex flex-wrap items-center justify-between gap-2">
                                    <span className="text-[11px] font-mono text-slate-400">
                                        {filteredProducts.length} matching {filteredProducts.length === 1 ? 'model' : 'models'} &bull; Prices excl. 4.712% HI GET
                                    </span>
                                    <div className="inline-flex p-1 rounded-xl bg-slate-950 border border-white/10 text-[10px] font-mono">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setFulfillmentMode('pickup');
                                                trackAbCtaClick('exp_quickshop_fulfillment', fulfillAbVariant, 'shop_filter_toggle_pickup');
                                            }}
                                            className={cn(
                                                'py-1.5 px-2.5 rounded-lg font-bold uppercase transition-colors',
                                                fulfillmentMode === 'pickup' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
                                            )}
                                        >
                                            Free Waipahu Pickup ($0)
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setFulfillmentMode('delivery');
                                                trackAbCtaClick('exp_quickshop_fulfillment', fulfillAbVariant, 'shop_filter_toggle_delivery');
                                            }}
                                            className={cn(
                                                'py-1.5 px-2.5 rounded-lg font-bold uppercase transition-colors',
                                                fulfillmentMode === 'delivery' ? 'bg-cyan-400 text-slate-950' : 'text-slate-400 hover:text-white'
                                            )}
                                        >
                                            +$50 Oahu Delivery
                                        </button>
                                    </div>
                                </div>
                                <ProductGrid
                                    products={filteredProducts}
                                    onQuickAdd={addToCart}
                                    compareList={compareList}
                                    onToggleCompare={handleToggleCompare}
                                />
                                {sectionMap["rebate"]}
                                {sectionMap["appointment-banner"]}
                            </>
                        )
                    ) : (
                        <>
                            {(() => {
                                const topPickIds = [11, 1, 3, 5];
                                const topWaipahuPicks = topPickIds
                                    .map((id) => products.find((p) => p.id === id))
                                    .filter((p): p is Product => Boolean(p && p.stock > 0));
                                if (topWaipahuPicks.length === 0) return null;
                                return (
                                    <section
                                        id="in-stock-waipahu-models"
                                        aria-label="Most Popular Waipahu In-Stock Window ACs"
                                        className="max-w-7xl mx-auto px-3 md:px-4 scroll-mt-28 md:scroll-mt-[192px]"
                                    >
                                        <div className="rounded-3xl bg-gradient-to-b from-emerald-500/[0.06] via-slate-900/50 to-slate-950/40 border border-emerald-500/25 p-4 md:p-6 space-y-4 shadow-[0_16px_50px_rgba(0,0,0,0.4)]">
                                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 border-b border-white/10 pb-3.5">
                                                <div>
                                                    <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-mono text-[10px] font-bold uppercase tracking-wider mb-1.5">
                                                        <span className="size-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                                        Ready for Same-Day Waipahu Pickup ($0) or $50 Oahu Delivery
                                                    </div>
                                                    <h2 className="text-lg md:text-2xl font-header font-black text-white uppercase tracking-tight">
                                                        Most Popular In-Stock Oahu Picks <span className="text-emerald-400">($395–$785)</span>
                                                    </h2>
                                                </div>
                                                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                                                    <div className="inline-flex p-1 rounded-xl bg-slate-950 border border-white/10 text-[10px] font-mono">
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setFulfillmentMode('pickup');
                                                                trackAbCtaClick('exp_quickshop_fulfillment', fulfillAbVariant, 'shop_top_toggle_pickup');
                                                            }}
                                                            className={cn(
                                                                'py-1.5 px-2.5 rounded-lg font-bold uppercase transition-colors',
                                                                fulfillmentMode === 'pickup' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
                                                            )}
                                                        >
                                                            Free Waipahu Pickup ($0)
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setFulfillmentMode('delivery');
                                                                trackAbCtaClick('exp_quickshop_fulfillment', fulfillAbVariant, 'shop_top_toggle_delivery');
                                                            }}
                                                            className={cn(
                                                                'py-1.5 px-2.5 rounded-lg font-bold uppercase transition-colors',
                                                                fulfillmentMode === 'delivery' ? 'bg-cyan-400 text-slate-950' : 'text-slate-400 hover:text-white'
                                                            )}
                                                        >
                                                            +$50 Oahu Delivery
                                                        </button>
                                                    </div>
                                                    <a
                                                        href="#dual_inverter"
                                                        className="px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/10 border border-white/10 text-slate-200 hover:text-white transition-colors"
                                                    >
                                                        All 16 Models Below &darr;
                                                    </a>
                                                    <a
                                                        href="#ge"
                                                        className="px-3 py-1.5 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 text-cyan-300 hover:text-white font-bold transition-colors"
                                                    >
                                                        26&quot; Condo Wall Units &darr;
                                                    </a>
                                                </div>
                                            </div>
                                            <ProductGrid
                                                products={topWaipahuPicks}
                                                onQuickAdd={addToCart}
                                                compareList={compareList}
                                                onToggleCompare={handleToggleCompare}
                                                priorityFirst={true}
                                                preserveOrder={true}
                                                fourColumnDesktop={true}
                                            />
                                        </div>
                                    </section>
                                );
                            })()}
                            {sectionOrder.map((sectionId) => (
                                <div
                                    key={sectionId}
                                    className="relative group/section"
                                >
                                    {sectionMap[sectionId] || null}
                                </div>
                            ))}
                        </>
                    )}
                </div>

                {/* Island Social Proof Marquee */}
                <div className="mt-12 border-t border-white/5 pt-8">
                    <ReviewsPavilion 
                        variant="marquee" 
                        title="Oahu Verified Customer Stories"
                        subtitle="Read feedback from homeowners who upgraded to whisper-quiet window ACs in Waipahu, Honolulu, and Kailua."
                    />
                </div>

                {/* Visible Oahu Window AC Store FAQ Section (100% SSR HTML Parity for FAQPage JSON-LD) */}
                <section aria-label="Oahu Window AC Store Frequently Asked Questions" className="max-w-7xl mx-auto mt-14 pt-10 border-t border-white/5">
                    <div className="text-center mb-8">
                        <span className="text-primary font-mono text-[10px] uppercase tracking-[0.25em] block mb-2">
                            WAIPAHU WAREHOUSE BUYER GUIDE
                        </span>
                        <h2 className="text-2xl md:text-3xl font-header font-black text-white uppercase tracking-tight">
                            Oahu Window AC Store <span className="text-primary">Frequently Asked Questions</span>
                        </h2>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                        <div className="bg-slate-900/70 border border-white/10 rounded-2xl p-6 space-y-2.5">
                            <h3 className="text-sm font-header font-black text-white uppercase tracking-wide">
                                Where can I order an in-stock LG Dual Inverter or GE window AC on Oahu?
                            </h3>
                            <p className="text-xs text-slate-300 leading-relaxed font-sans">
                                You can order brand-new, factory-sealed LG Dual Inverter and GE 26-inch Built-In window air conditioners ($395–$1,200) directly online at Affordable Home A/C (affordablehome-ac.com/shop) or by calling (808) 488-1111. All in-stock units are staged at our Waipahu warehouse (94-150 Leoleo St. #203, Waipahu, HI 96797) for Free Waipahu Pickup by appointment or $50 flat-rate Oahu curbside delivery.
                            </p>
                        </div>
                        <div className="bg-slate-900/70 border border-white/10 rounded-2xl p-6 space-y-2.5">
                            <h3 className="text-sm font-header font-black text-white uppercase tracking-wide">
                                Which window AC units qualify for the $45 Hawaii Energy cash rebate?
                            </h3>
                            <p className="text-xs text-slate-300 leading-relaxed font-sans">
                                All ENERGY STAR certified LG Dual Inverter window air conditioners (6,000 to 23,500 BTU) and the GE AJCQ12AXXWA Variable Speed Inverter qualify for the $45 Hawaii Energy cash rebate and save up to $424.32 per year at HECO&apos;s ~44.2¢/kWh residential rate. Every qualifying purchase includes our official Hawaii Energy rebate application form.
                            </p>
                        </div>
                        <div className="bg-slate-900/70 border border-white/10 rounded-2xl p-6 space-y-2.5">
                            <h3 className="text-sm font-header font-black text-white uppercase tracking-wide">
                                Do you offer professional Oahu window AC installation and jalousie window retrofits?
                            </h3>
                            <p className="text-xs text-slate-300 leading-relaxed font-sans">
                                Yes. Affordable Home A/C provides $0 Free In-Home Estimates for standard horizontal/vertical slider window installations, custom Hawaiian jalousie louver acrylic baffle retrofits, exterior structural brackets, and 26-inch GE built-in wall sleeve replacements with protective floor drop cloths.
                            </p>
                        </div>
                    </div>
                </section>

                {/* Contextual Oahu Window AC Buyer & Technical Cluster Hub */}
                <section aria-label="Oahu Window AC Buyer Guides by Room Size & Voltage" className="max-w-7xl mx-auto mt-14 pt-10 border-t border-white/5">
                    <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
                        <div>
                            <span className="text-primary font-mono text-[10px] uppercase tracking-[0.25em] block mb-1.5">
                                OAHU TECHNICAL BUYING GUIDES
                            </span>
                            <h2 className="text-xl md:text-2xl font-header font-black text-white uppercase tracking-tight">
                                Shop by Room Size, Sleeve Fit &amp; <span className="text-primary">HECO Energy Math</span>
                            </h2>
                        </div>
                        <Link href="/sizing" className="text-xs font-mono text-cyan-400 hover:text-cyan-300 font-bold uppercase tracking-wider">
                            Launch Oahu BTU Sizing Wizard &rarr;
                        </Link>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                        {[
                            { title: '6,000–8,000 BTU Bedroom ACs', sub: '$395–$650 • 115V Standard Plug', href: '/small-room-window-ac-6000-8000-btu' },
                            { title: '10,000–12,000 BTU Master & Condo', sub: '$650–$1,200 • 115V Dual Inverters & GE', href: '/shop/10000-12000-btu-window-ac-oahu' },
                            { title: '14,000–23,500 BTU Large Room ACs', sub: '$785–$1,025 • Open Living Rooms', href: '/shop/large-room-window-ac-oahu' },
                            { title: 'GE 26" Thru-the-Wall & RAB26A Fit', sub: '26" x 15-5/8" Sleeve Caliper Specs', href: '/shop/26-inch-wall-sleeve-ac-dimensions-rab26a-oahu' },
                            { title: 'LG Cool + Heat Window ACs Hawaii', sub: '7.6k–23k BTU • Mililani, Manoa & Wahiawa', href: '/shop/lg-cool-and-heat-window-ac-hawaii' },
                            { title: 'LG Standard Budget Window ACs', sub: '$395–$625 • Turnkey Rental & Studio Value', href: '/shop/lg-standard-budget-window-ac-oahu' },
                            { title: 'HECO Electricity Cost Calculator', sub: '44.2¢/kWh Monthly Cost & $45 Rebate ROI', href: '/window-ac-electricity-cost-heco-calculator-hawaii' },
                            { title: 'Portable AC vs Window AC Hawaii', sub: 'Why Single-Hose Units Fail Single-Wall Heat', href: '/portable-ac-vs-window-ac-hawaii' },
                        ].map((g) => (
                            <Link
                                key={g.href}
                                href={g.href}
                                className="p-4 rounded-2xl bg-slate-900/70 hover:bg-cyan-500/10 border border-white/10 hover:border-cyan-400/40 transition-all group"
                            >
                                <div className="font-header font-black text-xs sm:text-sm uppercase text-white group-hover:text-cyan-300 transition-colors">
                                    {g.title} &rarr;
                                </div>
                                <div className="text-[11px] font-mono text-slate-400 mt-1">
                                    {g.sub}
                                </div>
                            </Link>
                        ))}
                    </div>
                </section>

                <div className="max-w-7xl mx-auto">
                    <OahuEEATAuthorityBar topicTitle="Oahu In-Stock LG Dual Inverter & GE Built-In Window Air Conditioner Catalog ($395–$1,200)" />
                </div>

                <div className="max-w-6xl mx-auto px-4 sm:px-6 w-full">
                    <QuickEstimateCapture
                        defaultService="Window AC Installation"
                        heading="Not Sure Which BTU or Window Fit You Need? Request a $0 Free Estimate"
                        subheading="By Appointment First • Have our Oahu specialists verify your single-wall room heat load, jalousie or slider window dimensions, 26-inch condo wall sleeve, or 115V/230V outlet before you buy. Zero upfront payment."
                        contextLabel="Shop Catalog Inline Estimate"
                    />
                </div>

            </main>

            {/* Floating Side-by-Side Comparison Dock */}
            {compareList.length > 0 && (
                <div className="fixed bottom-[calc(108px+env(safe-area-inset-bottom,0px))] md:bottom-6 left-1/2 -translate-x-1/2 z-[65] w-[95%] max-w-2xl bg-slate-950/95 border border-primary/40 rounded-2xl p-3 md:p-4 shadow-[0_0_40px_rgba(0,174,239,0.3)] backdrop-blur-xl animate-in slide-in-from-bottom duration-300">
                    <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                            <div className="flex items-center -space-x-2">
                                {compareList.map(c => {
                                    const img = c.image_url || getProductImages(c.id)?.[0];
                                    return (
                                        <div key={c.id} className="size-9 rounded-lg bg-slate-900 border border-primary/50 overflow-hidden relative shadow-md">
                                            {img ? (
                                                <Image src={img} alt={c.name} width={36} height={36} quality={70} className="object-contain p-1 w-9 h-9" unoptimized={img.endsWith('.svg')} />
                                            ) : (
                                                <Snowflake className="size-4 m-auto text-primary" />
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                            <div>
                                <div className="text-white text-xs font-header font-black uppercase tracking-wider">
                                    Compare Models ({compareList.length}/3)
                                </div>
                                <div className="text-slate-400 text-[10px] hidden sm:block">
                                    Side-by-side AHAM vs Island Microclimate™ comparison
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center gap-2">
                            <button
                                onClick={() => setIsCompareOpen(true)}
                                className="px-4 py-2 bg-primary hover:bg-cyan-300 text-slate-950 font-header font-black text-xs uppercase tracking-wider rounded-xl transition-all shadow-[0_0_15px_rgba(0,174,239,0.3)]"
                            >
                                Compare Now
                            </button>
                            <button
                                onClick={() => setCompareList([])}
                                className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-white/10 transition-colors"
                                title="Clear comparison"
                            >
                                <X className="size-4" />
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Compare Modal */}
            {isCompareOpen && (
                <div
                    onClick={() => setIsCompareOpen(false)}
                    className="fixed inset-0 z-[140] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-300"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="bg-slate-950 border border-white/10 rounded-3xl w-full max-w-4xl max-h-[90vh] overflow-y-auto p-6 md:p-8 shadow-2xl relative"
                    >
                        <div className="flex items-center justify-between pb-4 border-b border-white/10 mb-6">
                            <div>
                                <h3 className="text-xl md:text-2xl font-header font-black text-white uppercase tracking-tight">
                                    Oahu Window AC Specification Comparison
                                </h3>
                                <p className="text-xs text-slate-400 font-mono">
                                    AHAM Factory Certified &bull; Island Microclimate Calibration™
                                </p>
                            </div>
                            <button
                                onClick={() => setIsCompareOpen(false)}
                                className="p-2 text-slate-400 hover:text-white rounded-xl bg-white/5 hover:bg-white/10"
                            >
                                <X className="size-5" />
                            </button>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            {compareList.map(item => {
                                const liveItem = products.find((p) => p.id === item.id) || item;
                                const liveSellable = resolveSellableStock(liveItem);
                                const livePrice =
                                    isCampaignActiveChecker() && liveItem.promo_price && liveItem.promo_price > 0 && liveItem.promo_price < liveItem.price
                                        ? liveItem.promo_price
                                        : liveItem.price;
                                const img = liveItem.image_url || getProductImages(liveItem.id)?.[0];
                                return (
                                    <div key={liveItem.id} className="bg-slate-900/90 border border-white/10 rounded-2xl p-4 flex flex-col justify-between">
                                        <div>
                                            <div className="relative w-full aspect-[4/3] bg-black/40 rounded-xl mb-3 overflow-hidden">
                                                {img && <Image src={img} alt={liveItem.name} fill sizes="(max-width: 768px) 90vw, 280px" quality={75} className="object-contain p-2" unoptimized={img.endsWith('.svg')} />}
                                            </div>
                                            <div className="text-[10px] font-mono text-primary uppercase">{liveItem.category}</div>
                                            <h4 className="text-sm font-header font-black text-white uppercase mb-2 line-clamp-2">{liveItem.name}</h4>
                                            <div className="text-xl font-header font-black text-cyan-400 mb-4">${livePrice.toLocaleString()}</div>

                                            <div className="space-y-2 text-xs border-t border-white/5 pt-3">
                                                <div className="flex justify-between py-1 border-b border-white/5">
                                                    <span className="text-slate-400 text-[10px] uppercase font-mono">AHAM Factory:</span>
                                                    <span className="text-white font-semibold">{item.coverage_aham || item.coverage || 'Factory Rated'}</span>
                                                </div>
                                                <div className="flex justify-between py-1 border-b border-white/5">
                                                    <span className="text-cyan-400 text-[10px] uppercase font-mono">Island Sizing:</span>
                                                    <span className="text-cyan-300 font-bold">{item.coverage_oahu || 'Calibrated'}</span>
                                                </div>
                                                <div className="flex justify-between py-1 border-b border-white/5">
                                                    <span className="text-slate-400 text-[10px] uppercase font-mono">Capacity:</span>
                                                    <span className="text-white font-semibold">{item.btu?.toLocaleString() || 'N/A'} BTU</span>
                                                </div>
                                                <div className="flex justify-between py-1 border-b border-white/5">
                                                    <span className="text-slate-400 text-[10px] uppercase font-mono">Voltage:</span>
                                                    <span className="text-white font-semibold">{item.voltage || '115V'}</span>
                                                </div>
                                                <div className="flex justify-between py-1 border-b border-white/5">
                                                    <span className="text-slate-400 text-[10px] uppercase font-mono">
                                                        {(item.subcategory === 'ge' || item.subcategory === 'casement') ? 'Wall Sleeve:' : 'Min Window:'}
                                                    </span>
                                                    <span className="text-white font-semibold">
                                                        {(item.subcategory === 'ge' || item.subcategory === 'casement') ? '26" Sleeve (15.8" H)' : (item.min_window_height ? `${item.min_window_height} H` : '16" H')}
                                                    </span>
                                                </div>
                                                <div className="flex justify-between py-1 border-b border-white/5">
                                                    <span className="text-slate-400 text-[10px] uppercase font-mono">CEER Rating:</span>
                                                    <span className="text-emerald-400 font-bold">{item.ceer_rating || 'High Efficiency'}</span>
                                                </div>
                                                <div className="flex justify-between py-1">
                                                    <span className="text-slate-400 text-[10px] uppercase font-mono">Noise:</span>
                                                    <span className="text-white font-semibold">{item.noise_level || 'Ultra Quiet'}</span>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="mt-4 pt-3 border-t border-white/5 space-y-1.5">
                                            {liveSellable > 0 && (
                                                <button
                                                    type="button"
                                                    disabled={compareExpressLoadingId !== null}
                                                    onClick={async () => {
                                                        if (compareExpressLoadingId !== null) return;
                                                        setCompareExpressLoadingId(liveItem.id);
                                                        trackAbCtaClick('exp_card_express_cta', cardAbVariant, `compare_express_${fulfillmentMode}`);
                                                        trackAbCtaClick('exp_quickshop_fulfillment', fulfillAbVariant, `compare_express_${fulfillmentMode}`);
                                                        try {
                                                            await startExpressPickupCheckout({
                                                                product: { ...liveItem, stock: liveSellable },
                                                                activePrice: livePrice,
                                                                fulfillmentMode,
                                                                cartItems: items,
                                                                addToCart,
                                                                syncInventory,
                                                            });
                                                        } catch {
                                                            setCompareExpressLoadingId(null);
                                                        }
                                                    }}
                                                    className="w-full py-2.5 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-slate-950 font-header font-black text-[11px] uppercase tracking-wider rounded-xl transition-all flex items-center justify-center gap-1.5 disabled:opacity-60"
                                                >
                                                    {compareExpressLoadingId === liveItem.id ? (
                                                        <Loader2 className="size-3.5 animate-spin" />
                                                    ) : (
                                                        <Lock className="size-3.5" />
                                                    )}
                                                    <span>
                                                        Express {fulfillmentMode === 'delivery' ? '$50 Delivery' : 'Pickup ($0)'} • ${livePrice}
                                                    </span>
                                                </button>
                                            )}
                                            <button
                                                disabled={liveSellable <= 0}
                                                onClick={() => {
                                                    if (liveSellable <= 0) return;
                                                    addToCart({
                                                        ...liveItem,
                                                        price: livePrice,
                                                        stock: liveSellable,
                                                    });
                                                    setIsCompareOpen(false);
                                                    openCart();
                                                }}
                                                className="w-full py-2.5 bg-primary hover:bg-cyan-300 disabled:bg-slate-800 disabled:text-slate-500 disabled:shadow-none text-slate-950 font-header font-black text-xs uppercase tracking-wider rounded-xl transition-all shadow-[0_0_15px_rgba(0,174,239,0.3)]"
                                            >
                                                {liveSellable > 0 ? `Add to Cart ($${livePrice})` : 'Out of Stock'}
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}

            <BackToTop visible={compareList.length === 0} />
        </div >
    );
}

export default function ShopPage() {
    const domain = 'https://www.affordablehome-ac.com';
    return (
        <>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{
                    __html: JSON.stringify({
                        "@context": "https://schema.org",
                        "@type": "BreadcrumbList",
                        "itemListElement": [
                            {
                                "@type": "ListItem",
                                "position": 1,
                                "name": "Home",
                                "item": domain
                            },
                            {
                                "@type": "ListItem",
                                "position": 2,
                                "name": "Shop",
                                "item": `${domain}/shop`
                            }
                        ]
                    })
                }}
            />
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{
                    __html: JSON.stringify({
                        "@context": "https://schema.org",
                        "@type": "CollectionPage",
                        "@id": `${domain}/shop#collection`,
                        "url": `${domain}/shop`,
                        "name": "Oahu In-Stock LG & GE Window Air Conditioners ($395–$1,200)",
                        "description": "In-stock LG Dual Inverter, LG Cool+Heat, and GE 26-inch Built-In window and wall air conditioners in Waipahu, Oahu ($395–$1,200). Free Waipahu warehouse pickup by appointment, $50 flat Oahu delivery, and $45 Hawaii Energy cash rebate.",
                        "provider": {
                            "@type": "HVACBusiness",
                            "name": "Affordable Home A/C",
                            "url": domain
                        },
                        "potentialAction": {
                            "@type": "OrderAction",
                            "name": "Order In-Stock LG & GE Window AC Units Online on Oahu",
                            "target": `${domain}/shop`
                        }
                    })
                }}
            />
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{
                    __html: JSON.stringify({
                        "@context": "https://schema.org",
                        "@type": "HVACBusiness",
                        "@id": `${domain}/shop#localbusiness`,
                        "parentOrganization": { "@id": `${domain}/#hvacbusiness` },
                        "name": "Affordable Home A/C — Waipahu Window AC Warehouse",
                        "image": [
                            `${domain}/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp`,
                            `${domain}/assets/window-unit-images/ge-units/ge-performance-series-unit-photos-1600x1000/ge-AJCQ12AXXWA-115V-Front-1600x1000.webp`,
                            `${domain}/assets/window-unit-images/3d-fit/product_4_fit_cutaway.webp`
                        ],
                        "description": "Shop 16 factory-sealed LG Dual Inverter, LG Cool+Heat, and GE 26-inch Built-In Window ACs ($395 to $1,200) in stock at our Waipahu warehouse (94-150 Leoleo St. #203). Free Waipahu pickup by appointment, $50 flat Oahu delivery, and $45 Hawaii Energy cash rebate.",
                        "url": `${domain}/shop`,
                        "telephone": "+1-808-488-1111",
                        "priceRange": "$395 - $1,200",
                        "slogan": "Waipahu Warehouse Direct • Insured Oahu Cooling Specialists • Est. 2005",
                        "address": {
                            "@type": "PostalAddress",
                            "streetAddress": "94-150 Leoleo St. #203",
                            "addressLocality": "Waipahu",
                            "addressRegion": "HI",
                            "postalCode": "96797",
                            "addressCountry": "US"
                        },
                        "aggregateRating": {
                            "@type": "AggregateRating",
                            "ratingValue": "4.9",
                            "reviewCount": "142",
                            "bestRating": "5",
                            "worstRating": "1"
                        },
                        "review": [
                            {
                                "@type": "Review",
                                "author": { "@type": "Person", "name": "Kimo S. — Ewa Beach, Oahu" },
                                "datePublished": "2026-10-02",
                                "reviewBody": "Ordered online and picked up our 12,000 BTU LG Dual Inverter in Waipahu the same day. Loaded into our truck in 5 minutes and came with the $45 Hawaii Energy rebate form!",
                                "reviewRating": { "@type": "Rating", "ratingValue": "5", "bestRating": "5", "worstRating": "1" }
                            }
                        ]
                    }).replace(/</g, '\\u003c')
                }}
            />
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{
                    __html: JSON.stringify({
                        "@context": "https://schema.org",
                        "@type": "ItemList",
                        "name": "Oahu In-Stock Window Air Conditioners Catalog",
                        "description": "Complete 16-SKU Waipahu warehouse catalog of LG Dual Inverter, LG Cool+Heat, LG Standard, and GE 26-inch Built-In window air conditioners (94-150 Leoleo St. #203, Waipahu, HI 96797).",
                        "numberOfItems": 16,
                        "itemListElement": [
                            { "@type": "ListItem", "position": 1, "name": "LG Dual Inverter 6,000 BTU (LW6023IVSM)", "url": `${domain}/shop/1-lg-dual-inverter-6-000-btu-lw6023ivsm` },
                            { "@type": "ListItem", "position": 2, "name": "LG Dual Inverter 8,000 BTU (LW8022IVSM)", "url": `${domain}/shop/2-lg-dual-inverter-8-000-btu-lw8022ivsm` },
                            { "@type": "ListItem", "position": 3, "name": "LG Dual Inverter 10,000 BTU (LW1022IVSM)", "url": `${domain}/shop/3-lg-dual-inverter-10-000-btu-lw1022ivsm` },
                            { "@type": "ListItem", "position": 4, "name": "LG Dual Inverter 12,000 BTU (LW1222IVSM)", "url": `${domain}/shop/4-lg-dual-inverter-12-000-btu-lw1222ivsm` },
                            { "@type": "ListItem", "position": 5, "name": "LG Dual Inverter 14,000 BTU (LW1522FVSM)", "url": `${domain}/shop/5-lg-dual-inverter-14-000-btu-lw1522fvsm` },
                            { "@type": "ListItem", "position": 6, "name": "LG Dual Inverter 18,000 BTU (LW1822IVSM)", "url": `${domain}/shop/6-lg-dual-inverter-18-000-btu-lw1822ivsm` },
                            { "@type": "ListItem", "position": 7, "name": "LG Dual Inverter 23,500 BTU (LW2422IVSM)", "url": `${domain}/shop/7-lg-dual-inverter-23-500-btu-lw2422ivsm` },
                            { "@type": "ListItem", "position": 8, "name": "LG 7,600 BTU Cool + Heat (LW8023HRSM)", "url": `${domain}/shop/8-lg-7-600-btu-lw8023hrsm` },
                            { "@type": "ListItem", "position": 9, "name": "LG 18,000 BTU Cool + Heat (LW1823HRSM)", "url": `${domain}/shop/9-lg-18-000-btu-lw1823hrsm` },
                            { "@type": "ListItem", "position": 10, "name": "LG 23,000 BTU Cool + Heat (LW2423HRSM)", "url": `${domain}/shop/10-lg-23-000-btu-lw2423hrsm` },
                            { "@type": "ListItem", "position": 11, "name": "LG 8,000 BTU Standard (LW8024RD)", "url": `${domain}/shop/11-lg-8-000-btu-lw8024rd` },
                            { "@type": "ListItem", "position": 12, "name": "LG 12,000 BTU Universal Fit (LW1217ERSM1)", "url": `${domain}/shop/12-lg-12-000-btu-lw1217ersm1` },
                            { "@type": "ListItem", "position": 13, "name": "GE 8,200 BTU 26\" Built-In (AJCQ08AWJ)", "url": `${domain}/shop/13-ge-8-200-btu-ajcq08awj` },
                            { "@type": "ListItem", "position": 14, "name": "GE 10,000 BTU 26\" Built-In (AJCQ10AWJ)", "url": `${domain}/shop/14-ge-10-000-btu-ajcq10awj` },
                            { "@type": "ListItem", "position": 15, "name": "GE 12,000 BTU R-32 Inverter 26\" Built-In (AJCQ12AXXWA)", "url": `${domain}/shop/15-ge-12-000-btu-ajcq12axxwa` },
                            { "@type": "ListItem", "position": 16, "name": "GE RAB26A 26\" Wall Casement Sleeve", "url": `${domain}/shop/16-ge-rab26a-wall-casement` }
                        ]
                    })
                }}
            />
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{
                    __html: JSON.stringify({
                        "@context": "https://schema.org",
                        "@type": "FAQPage",
                        "mainEntity": [
                            {
                                "@type": "Question",
                                "name": "Where can I order an in-stock LG Dual Inverter or GE window AC on Oahu?",
                                "acceptedAnswer": {
                                    "@type": "Answer",
                                    "text": "You can order brand-new, factory-sealed LG Dual Inverter and GE 26-inch Built-In window air conditioners ($395–$1,200) directly online at Affordable Home A/C (affordablehome-ac.com/shop) or by calling (808) 488-1111. All in-stock units are staged at our Waipahu warehouse (94-150 Leoleo St. #203, Waipahu, HI 96797) for Free Waipahu Pickup by appointment or $50 flat-rate Oahu curbside delivery."
                                }
                            },
                            {
                                "@type": "Question",
                                "name": "Which window AC units qualify for the $45 Hawaii Energy cash rebate?",
                                "acceptedAnswer": {
                                    "@type": "Answer",
                                    "text": "All ENERGY STAR certified LG Dual Inverter window air conditioners (6,000 to 23,500 BTU) and the GE AJCQ12AXXWA Variable Speed Inverter qualify for the $45 Hawaii Energy cash rebate and save up to $424.32 per year at HECO's ~44.2¢/kWh residential rate. Every qualifying purchase includes our official Hawaii Energy rebate application form."
                                }
                            },
                            {
                                "@type": "Question",
                                "name": "Do you offer professional Oahu window AC installation and jalousie window retrofits?",
                                "acceptedAnswer": {
                                    "@type": "Answer",
                                    "text": "Yes. Affordable Home A/C provides $0 Free In-Home Estimates for standard horizontal/vertical slider window installations, custom Hawaiian jalousie louver acrylic baffle retrofits, exterior structural brackets, and 26-inch GE built-in wall sleeve replacements with protective floor drop cloths."
                                }
                            }
                        ]
                    })
                }}
            />
            <ShopPageContent />
        </>
    );
}

// --- Sovereign Component Suite ---

function BacklinkedText({ narrativeKey, narrativeColor = 'primary', contentKey }: { narrativeKey: string; narrativeColor?: 'primary' | 'accent', contentKey?: string }) {
    const { content } = useContent();
    const colorA = narrativeColor;
    const colorB = narrativeColor === 'primary' ? 'accent' : 'primary';

    // Hardcoded defaults for "Original Texts" integration
    const defaults: Record<string, Record<string, string>> = {
        dual_inverter: {
            part1: "LG’S DUAL INVERTER™ TECHNOLOGY IS ENGINEERED FOR THE ",
            link1: "HIGH-SALINITY AND HIGH-HUMIDITY ENVIRONMENTS",
            part2: " OF OAHU. BY UTILIZING ",
            link2: "VARIABLE-SPEED COMPRESSORS",
            part3: ", THESE UNITS SLASH ENERGY CONSUMPTION BY UP TO 40%. EVERY MODEL IN THIS SECTION IS ",
            link3: "$45 HAWAII ENERGY REBATE QUALIFIED",
            part4: "."
        },
        universal_fit: {
            part1: "DESIGNED FOR ",
            link1: "EXISTING WALL SLEEVES",
            part2: ", THESE HIGH-PERFORMANCE UNITS PROVIDE A ",
            link2: "CLEAN, PROFESSIONAL LOOK",
            part3: " WITHOUT SACRIFICIAL WINDOW SPACE. BUILT FOR ",
            link3: "HAWAII'S SALT-AIR DURABILITY",
            part4: "."
        },
        base: {
            part1: "OUR ",
            link1: "STANDARD LG WINDOW UNITS",
            part2: " PROVIDE DEPENDABLE COOLING WITH ",
            link2: "INDUSTRIAL RELIABILITY",
            part3: ". BUILT WITH ",
            link3: "ANTI-CORROSIVE COATINGS",
            part4: " FOR LONG-TERM ISLAND DUTY."
        },
        ge: {
            part1: "ENGINEERED FOR ",
            link1: "PERMANENT THROUGH-THE-WALL INSTALLATION",
            part2: ", THE GE BUILT-IN SERIES PROVIDES ",
            link2: "HIGH-OUTPUT COOLING",
            part3: " FOR OAHU’S MOST DEMANDING RESIDENTIAL ENVIRONMENTS. THESE UNITS FEATURE A ",
            link3: "TRUE UNIVERSAL FIT CHASSIS",
            part4: " AND ADVANCED DEHUMIDIFICATION CYCLES."
        },
        casement: {
            part1: "THE ",
            link1: "GE 26\" QUICK SNAP SLEEVE",
            part2: " IS THE STRUCTURAL FOUNDATION FOR THE ",
            link2: "GE BUILT-IN SERIES",
            part3: " (AJCQ MODELS) AND MODERN ",
            link3: "LG UNIVERSAL FIT UNITS",
            part4: ". IT PROVIDES A RIGID, WEATHER-SEALED PORTAL."
        },
        logistics: {
            part1: "OUR ",
            link1: "OAHU LOGISTICS HUB",
            part2: " ENSURES RAPID DEPLOYMENT. COORDINATE YOUR ",
            link2: "DISTRIBUTION PROTOCOLS",
            part3: " WITH OUR ",
            link3: "WAIPAHU TERMINAL INFRASTRUCTURE",
            part4: "."
        },
        bento: {
            part1: "OUR STRATEGIC PARTNERSHIPS WITH ",
            link1: "LG & GE SOLUTIONS",
            part2: " PROVIDE UNSURPASSED ",
            link2: "TECHNOLOGICAL REDUNDANCY",
            part3: " FOR ",
            link3: "ISLAND-WIDE COMFORT",
            part4: "."
        },
        sizing_guide: {
            part1: "STANDARD SIZING CHARTS FAIL TO ACCOUNT FOR ",
            link1: "HAWAII’S HIGH HUMIDITY & HEAT LOADS",
            part2: ". AN INCORRECTLY SIZED UNIT LEADS TO INCREASED COSTS. USE OUR ",
            link2: "PROPRIETARY SIZING MATRIX",
            part3: " TO ENSURE MAX EFFICIENCY AND ",
            link3: "LONG-TERM DURABILITY",
            part4: "."
        },
        educational_benefits: {
            part1: "",
            link1: "ENERGY STAR® CERTIFIED LG & GE INVERTER UNITS",
            part2: " USE UP TO ",
            link2: "40% LESS ENERGY",
            part3: " THAN STANDARD MODELS. SAVINGS ADD UP FOR BOTH ",
            link3: "YOUR WALLET AND THE PLANET",
            part4: "."
        },
        rebate: {
            part1: "GET UP TO ",
            link1: "$45 BACK",
            part2: " WHEN YOU UPGRADE TO AN ",
            link2: "ENERGY-EFFICIENT WINDOW AC",
            part3: ". WE MAKE THE ",
            link3: "APPLICATION PROCESS SEAMLESS",
            part4: " FOR OAHU RESIDENTS."
        }
    };

    const s = defaults[narrativeKey];
    if (!s) return <EditableText contentKey={contentKey || `${narrativeKey}.description`} />;

    const cKey = contentKey || `shop.backlinking.${narrativeKey}`;

    const contextualTargets: Record<string, [string, string, string]> = {
        dual_inverter: ['/salt-corrosion-coil-rinse-hawaii', '/shop/lg-dual-inverter-guide', '#rebate'],
        universal_fit: ['/shop/26-inch-wall-sleeve-ac-dimensions-rab26a-oahu', '/window-ac-installation', '/shop/lg-cool-and-heat-window-ac-hawaii'],
        base: ['/shop/lg-standard-budget-window-ac-oahu', '/shop/in-stock-lg-window-ac-oahu', '/salt-corrosion-coil-rinse-hawaii'],
        ge: ['/shop/ge-built-in-wall-ac-oahu', '/shop/10000-12000-btu-window-ac-oahu', '/shop/26-inch-wall-sleeve-ac-dimensions-rab26a-oahu'],
        casement: ['/shop/26-inch-wall-sleeve-ac-dimensions-rab26a-oahu', '/shop/ge-built-in-wall-ac-oahu', '/shop/lg-cool-and-heat-window-ac-hawaii'],
        logistics: ['/window-ac-warehouse-pickup-waipahu', '/window-ac-delivery-service-oahu', '/shop/oahu-window-ac-warehouse'],
        bento: ['/shop/lg-vs-ge-window-ac-hawaii', '/shop/lg-dual-inverter-guide', '/service-areas'],
        sizing_guide: ['/single-wall-construction-ac-cooling-hawaii', '/sizing', '/ac-cleaning-oahu'],
        educational_benefits: ['/shop/lg-dual-inverter-guide', '/window-ac-electricity-cost-heco-calculator-hawaii', '#rebate'],
        rebate: ['/hawaii-energy-rebate', '/shop/lg-dual-inverter-guide', '/hawaii-energy-rebate'],
    };
    const [href1, href2, href3] = contextualTargets[narrativeKey] || ['/shop', '/sizing', '#rebate'];

    return (
        <div className="uppercase [word-spacing:0.2em] relative">
            <div className={cn(
                "absolute -left-4 md:-left-10 top-0 bottom-0 w-1 bg-gradient-to-b to-transparent",
                narrativeColor === 'primary' ? "from-primary/50" : "from-accent/50"
            )}></div>
            <EditableText contentKey={`${cKey}.part1`} defaultValue={s.part1} />
            <Link href={href1} className={cn(
                "hover:text-white transition-colors underline underline-offset-4",
                colorA === 'primary' ? "text-primary decoration-primary/30" : "text-accent decoration-accent/30"
            )}>
                <EditableText contentKey={`${cKey}.link1`} defaultValue={s.link1} />
            </Link>
            <EditableText contentKey={`${cKey}.part2`} defaultValue={s.part2} />
            <Link href={href2} className={cn(
                "hover:text-white transition-colors underline underline-offset-4",
                colorB === 'primary' ? "text-primary decoration-primary/30" : "text-accent decoration-accent/30"
            )}>
                <EditableText contentKey={`${cKey}.link2`} defaultValue={s.link2} />
            </Link>
            <EditableText contentKey={`${cKey}.part3`} defaultValue={s.part3} />
            <Link href={href3} className={cn(
                "hover:text-white transition-colors underline underline-offset-4",
                colorA === 'primary' ? "text-primary decoration-primary/30" : "text-accent decoration-accent/30"
            )}>
                <EditableText contentKey={`${cKey}.link3`} defaultValue={s.link3} />
            </Link>
            <EditableText contentKey={`${cKey}.part4`} defaultValue={s.part4} />
        </div>
    );
}

function SectionHeader({
    contentKey,
    icon,
    badge,
    narrativeKey,
    narrativeColor = 'primary',
    hideDescription = false,
    contentKeyOverride,
    titleHighlightKey,
    subtitleKey,
    topElement,
    noBlur,
    forceBreak
}: {
    contentKey: string;
    icon: string;
    badge?: string;
    narrativeKey?: string;
    narrativeColor?: 'primary' | 'accent';
    hideDescription?: boolean;
    contentKeyOverride?: string;
    titleHighlightKey?: string;
    subtitleKey?: string;
    topElement?: React.ReactNode;
    noBlur?: boolean;
    forceBreak?: boolean;
}) {
    const { content } = useContent();

    // specificKey takes precedence over contentKey for title lookups
    const effectiveKey = contentKeyOverride || contentKey;

    // Helper to get nested value from content object
    const getValue = (path: string, obj: any): string => {
        return path.split('.').reduce((prev, curr) => prev && prev[curr], obj) as string || '';
    };

    const hasItalic = !!getValue(`${effectiveKey}.title_italic`, content);
    const hasHighlight = !!titleHighlightKey && !!getValue(titleHighlightKey, content);

    return (
        <div className="max-w-4xl mx-auto text-center space-y-3 px-4 relative">
            <div className="absolute -top-10 left-1/2 -translate-x-1/2 w-px h-10 bg-gradient-to-b from-primary/0 to-primary/40"></div>

            <div className="space-y-3 flex flex-col items-center">
                {topElement ? (
                    topElement
                ) : (
                    <p className="text-primary font-header font-black text-[9px] md:text-[10px] uppercase tracking-[0.5em] mb-2 flex items-center justify-center gap-2">
                        <DynamicIcon name={icon} className="size-3" />
                        <EditableText contentKey={subtitleKey || `${effectiveKey}.subtitle`} />
                    </p>
                )}

                <h2 className="text-xl md:text-3xl font-header font-black text-white uppercase tracking-tight leading-[0.95] transition-colors duration-500 drop-shadow-[0_0_40px_rgba(0,174,239,0.25)] group-hover/section:text-primary">
                    <EditableText contentKey={`${effectiveKey}.title`} />
                    {hasHighlight ? (
                        <>
                            <br className={forceBreak ? "" : "md:hidden"} />
                            <span className={cn(
                                noBlur ? "text-cyan-400" : "text-transparent bg-clip-text bg-gradient-to-r from-primary to-cyan-400",
                                noBlur ? "" : "neon-glow"
                            )}>
                                <EditableText contentKey={titleHighlightKey} />
                            </span>
                        </>
                    ) : (hasItalic && (
                        <> <br className="md:hidden" /> <span className="text-slate-600 italic"><EditableText contentKey={`${effectiveKey}.title_italic`} /></span></>
                    ))}
                </h2>
                {badge && (
                    <div className="inline-block mt-2 px-3 py-1 bg-emerald-500/10 border border-emerald-500/30 rounded-full shadow-[0_0_20px_rgba(16,185,129,0.1)]">
                        <span className="text-emerald-400 font-header font-black text-[8px] md:text-[9px] uppercase tracking-[0.3em]">{badge}</span>
                    </div>
                )}
            </div>
            {!hideDescription && (
                <div className="text-slate-400 text-xs md:text-sm leading-relaxed font-medium max-w-2xl mx-auto px-6 border-x border-primary/10 py-0.5 mt-3">
                    {narrativeKey ? (
                        <BacklinkedText narrativeKey={narrativeKey} narrativeColor={narrativeColor} />
                    ) : (
                        <EditableText contentKey={`${effectiveKey}.description`} />
                    )}
                </div>
            )}

        </div>
    );
}

function LogisticsSection() {
    const { content } = useContent();
    const logistics = content?.logistics;

    if (!logistics) return null;

    return (

        <section id="logistics" className="relative group">

            <div className="relative z-10 max-w-7xl mx-auto px-6 md:px-10 space-y-6 md:space-y-8">

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8 items-stretch relative">
                    {/* Inner Container Glow - Intensified */}
                    <div className="absolute inset-0 bg-orange-500/10 blur-[120px] rounded-full opacity-60 pointer-events-none -z-10 mix-blend-screen"></div>

                    {/* Pickup Card */}
                    <div className="bg-[#0a0e14]/80 backdrop-blur-2xl border border-white/5 rounded-2xl p-8 space-y-6 relative overflow-hidden group/item shadow-2xl h-full flex flex-col transition-all duration-700 hover:border-orange-500/50 hover:shadow-[0_0_50px_rgba(249,115,22,0.2)] hover:-translate-y-1">
                        {/* Orange Inner Glow (Hover) */}
                        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(249,115,22,0.15)_0%,transparent_60%)] opacity-0 group-hover/item:opacity-100 transition-opacity duration-700"></div>

                        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-transparent opacity-0 group-hover/item:opacity-100 transition-opacity"></div>
                        <div className="absolute top-0 right-0 p-4 opacity-5 group-hover/item:opacity-20 transition-all duration-700 group-hover/item:scale-110">
                            <Warehouse className="size-32 text-primary" />
                        </div>
                        <div className="flex items-center gap-4 text-primary relative z-10">
                            <div className="p-3 bg-primary/10 rounded-xl border border-primary/20 group-hover/item:bg-primary/20 transition-colors">
                                <Warehouse className="size-8 group-hover/item:scale-110 transition-transform" />
                            </div>
                            <h3 className="text-xl font-header font-black uppercase tracking-widest text-white group-hover/item:text-primary transition-colors">
                                <EditableText contentKey="logistics.pickup.title" />
                            </h3>
                        </div>
                        <div className="space-y-4 relative z-10 flex-grow">
                            <div className="p-4 bg-white/[0.02] border border-white/5 rounded-lg space-y-2 hover:border-primary/40 transition-all duration-500 hover:shadow-[0_0_15px_rgba(0,174,239,0.1)]">
                                <span className="text-[10px] font-black uppercase text-cyan-300 tracking-[0.2em]">
                                    <EditableText contentKey="logistics.pickup.label" />
                                </span>
                                <p className="text-[11px] text-slate-300 leading-relaxed font-bold uppercase tracking-tight">
                                    <EditableText contentKey="logistics.pickup.process" />
                                </p>
                            </div>
                            <div className="p-4 bg-orange-500/5 border border-orange-500/10 rounded-lg flex gap-3 items-start hover:border-orange-500/30 transition-all duration-500">
                                <AlertTriangle className="text-orange-400 size-4 pt-0.5 animate-pulse" />
                                <p className="text-[10px] text-amber-300 font-bold uppercase tracking-widest leading-relaxed">
                                    <EditableText contentKey="logistics.pickup.warning" />
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Delivery Card */}
                    <div className="bg-[#0a0e14]/60 backdrop-blur-2xl border border-white/5 rounded-2xl p-8 space-y-6 relative overflow-hidden group/item shadow-2xl h-full flex flex-col transition-all duration-700 hover:border-orange-500/50 hover:shadow-[0_0_40px_rgba(249,115,22,0.15)] hover:-translate-y-1">
                        {/* Orange Inner Glow (Hover) */}
                        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(249,115,22,0.1)_0%,transparent_60%)] opacity-0 group-hover/item:opacity-100 transition-opacity duration-700"></div>

                        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-transparent opacity-0 group-hover/item:opacity-100 transition-opacity"></div>
                        <div className="absolute top-0 right-0 p-4 opacity-5 group-hover/item:opacity-20 transition-all duration-700 group-hover/item:scale-110">
                                <Truck className="size-32 text-primary" />
                        </div>
                        <div className="flex items-center gap-4 text-primary relative z-10">
                            <div className="p-3 bg-primary/10 rounded-xl border border-primary/20 group-hover/item:bg-primary/20 transition-colors">
                                <Truck className="size-8 group-hover/item:scale-110 transition-transform" />
                            </div>
                            <h3 className="text-xl font-header font-black uppercase tracking-widest text-white group-hover/item:text-primary transition-colors">
                                <EditableText contentKey="logistics.delivery.title" />
                            </h3>
                        </div>
                        <div className="space-y-4 relative z-10 flex-grow">
                            <div className="p-4 bg-white/[0.02] border border-white/5 rounded-lg flex justify-between items-center hover:border-primary/40 transition-all duration-500 hover:shadow-[0_0_15px_rgba(0,174,239,0.1)]">
                                <span className="text-[11px] font-black uppercase text-white/90 tracking-[0.2em] opacity-70">
                                    <EditableText contentKey="logistics.delivery.price_label" />
                                </span>
                                <span className="text-lg font-header font-black text-primary tracking-tighter">
                                    <EditableText contentKey="logistics.delivery.price_value" />
                                </span>
                            </div>
                            <p className="text-[11px] text-slate-400 leading-relaxed font-bold uppercase tracking-widest px-2 group-hover/item:text-slate-300 transition-colors">
                                <EditableText contentKey="logistics.delivery.coverage" />
                            </p>
                            <div className="p-4 bg-red-500/5 border border-red-500/10 rounded-lg hover:border-red-500/20 transition-all duration-500">
                                <h4 className="text-red-400 font-bold uppercase text-[10px] tracking-widest mb-2 flex items-center gap-2">
                                    <Ban className="size-4" />
                                    <EditableText contentKey="logistics.delivery.exclusions_label" />
                                </h4>
                                <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest leading-loose">
                                    <EditableText contentKey="logistics.delivery.exclusions" />
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}


function RebateSection() {
    const { content } = useContent();
    return (
        <section id="rebate" className="relative py-8 scroll-mt-28 md:scroll-mt-[192px] overflow-hidden group">
            {/* Background elements */}
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-500/50 to-transparent"></div>
            <div className="absolute inset-0 bg-emerald-500/[0.03] border border-emerald-500/15 rounded-[2rem] mx-4 md:mx-0"></div>

            <div className="relative z-10 max-w-7xl mx-auto px-6 space-y-6">
                {/* Header */}
                <SectionHeader
                    contentKey="shop.rebate"
                    icon="eco"
                    narrativeKey="rebate"
                    titleHighlightKey="shop.rebate.title_highlight"
                    noBlur={true}
                    forceBreak={true}
                    topElement={
                        <div className="inline-flex items-center gap-2 px-4 py-1 bg-emerald-500/15 border border-emerald-500/40 rounded-full text-emerald-300 text-[10px] font-header font-black tracking-widest uppercase mb-2">
                            <Leaf className="size-4 text-emerald-400" />
                            <EditableText contentKey="shop.rebate.badge" defaultValue="Hawaii Energy Partner" />
                        </div>
                    }
                />

                {/* 3-Step Process */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6">
                    {[0, 1, 2].map((i) => {
                        const isDownload = i === 1;
                        const isDualInverterLink = i === 0;
                        const stepIconName = content?.shop?.rebate?.steps?.[i]?.icon || contentData.shop.rebate.steps[i].icon;

                        if (isDualInverterLink) {
                            return (
                                <Link
                                    key={i}
                                    href="#dual_inverter"
                                    className="industrial-card p-6 bg-[#0f131a] border border-white/10 rounded-2xl relative z-20 group/card flex flex-col items-center text-center space-y-4 hover:border-emerald-500/50 transition-all hover:-translate-y-1 cursor-pointer"
                                >
                                    <div className="w-16 h-16 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center group-hover/card:bg-emerald-500/20 transition-all duration-500">
                                        <DynamicIcon name={stepIconName} className="text-emerald-400 size-8 group-hover/card:scale-110 transition-transform" />
                                    </div>
                                    <div className="space-y-3">
                                        <h3 className="text-white font-header font-black uppercase tracking-widest text-base group-hover/card:text-emerald-400 transition-colors group-hover/card:underline decoration-emerald-500 underline-offset-4">
                                            <EditableText contentKey={`shop.rebate.steps.${i}.title`} />
                                        </h3>
                                        <p className="text-slate-400 text-[11px] leading-relaxed uppercase tracking-widest font-medium group-hover/card:text-slate-300 transition-colors">
                                            <EditableText contentKey={`shop.rebate.steps.${i}.description`} />
                                        </p>
                                    </div>
                                </Link>
                            );
                        }

                        if (isDownload) {
                            return (
                                <a
                                    key={i}
                                    href="/assets/he-rebate-form/Affordable-Home-AC-WINDOW-AC-PURCHASE-APP-V4-12.24.24.pdf"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="industrial-card p-6 bg-[#0f131a] border border-white/10 rounded-2xl relative z-20 group/card flex flex-col items-center text-center space-y-4 hover:border-emerald-500/50 transition-all hover:-translate-y-1 cursor-pointer"
                                >
                                    <div className="w-16 h-16 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center group-hover/card:bg-emerald-500/20 transition-all duration-500">
                                        <DynamicIcon name={stepIconName} className="text-emerald-400 size-8 group-hover/card:scale-110 transition-transform" />
                                    </div>
                                    <div className="space-y-3">
                                        <h3 className="text-white font-header font-black uppercase tracking-widest text-base group-hover/card:text-emerald-400 transition-colors group-hover/card:underline decoration-emerald-500 underline-offset-4">
                                            <EditableText contentKey={`shop.rebate.steps.${i}.title`} />
                                        </h3>
                                        <p className="text-slate-400 text-[11px] leading-relaxed uppercase tracking-widest font-medium group-hover/card:text-slate-300 transition-colors">
                                            <EditableText contentKey={`shop.rebate.steps.${i}.description`} />
                                        </p>
                                    </div>
                                </a>
                            );
                        }
                        return (
                            <div key={i} className="industrial-card p-6 bg-[#0f131a] border border-white/10 rounded-2xl relative group/card flex flex-col items-center text-center space-y-4">
                                <div className="w-16 h-16 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center group-hover/card:bg-emerald-500/20 transition-all duration-500">
                                    <DynamicIcon name={stepIconName} className="text-emerald-400 size-8 group-hover/card:scale-110 transition-transform" />
                                </div>
                                <div className="space-y-3">
                                    <h3 className="text-white font-header font-black uppercase tracking-widest text-base">
                                        <EditableText contentKey={`shop.rebate.steps.${i}.title`} />
                                    </h3>
                                    <p className="text-slate-400 text-[11px] leading-relaxed uppercase tracking-widest font-medium">
                                        <EditableText contentKey={`shop.rebate.steps.${i}.description`} />
                                    </p>
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* Direct Rebate Form Download & Full Eligibility Guide Bar */}
                <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
                    <a
                        href="/assets/he-rebate-form/Affordable-Home-AC-WINDOW-AC-PURCHASE-APP-V4-12.24.24.pdf"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full sm:w-auto px-6 py-3.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-header font-black uppercase text-xs tracking-wider rounded-xl transition-all shadow-[0_0_20px_rgba(16,185,129,0.3)] hover:scale-[1.02] flex items-center justify-center gap-2"
                    >
                        <FileText className="size-4 shrink-0" />
                        <span>Download Official $45 Rebate Form (PDF)</span>
                    </a>
                    <Link
                        href="/hawaii-energy-rebate"
                        className="w-full sm:w-auto px-6 py-3.5 bg-slate-900 hover:bg-slate-800 border border-emerald-500/30 text-emerald-300 hover:text-white font-header font-bold uppercase text-xs tracking-wider rounded-xl transition-all hover:scale-[1.02] flex items-center justify-center gap-2"
                    >
                        <Leaf className="size-4 shrink-0 text-emerald-400" />
                        <span>Full Oahu Rebate Eligibility &amp; Guide &rarr;</span>
                    </Link>
                </div>

            </div>
        </section>
    );
}



function SizingGuideSection() {
    const sizingData = [
        {
            sq: "100 - 200",
            btu: "6,000 - 8,000",
            app: "Small Bedroom / Office",
            models: [
                { name: "LW8024RD • $395", link: "/shop/11-lg-8-000-btu-lw8024rd" },
                { name: "LW6023IVSM • $560", link: "/shop/1-lg-dual-inverter-6-000-btu-lw6023ivsm" },
                { name: "LW8023HRSM • $650", link: "/shop/8-lg-7-600-btu-lw8023hrsm" },
                { name: "AJCQ08AWJ • $1,000", link: "/shop/13-ge-8-200-btu-ajcq08awj" }
            ]
        },
        {
            sq: "200 - 250",
            btu: "10,000 - 12,000",
            app: "Master / Studio",
            models: [
                { name: "LW1217ERSM1 • $625", link: "/shop/12-lg-12-000-btu-lw1217ersm1" },
                { name: "LW1022IVSM • $650", link: "/shop/3-lg-dual-inverter-10-000-btu-lw1022ivsm" },
                { name: "LW1222IVSM • $745", link: "/shop/4-lg-dual-inverter-12-000-btu-lw1222ivsm" },
                { name: "AJCQ12AXXWA • $1,200", link: "/shop/15-ge-12-000-btu-ajcq12axxwa" }
            ]
        },
        {
            sq: "250 - 350",
            btu: "14,000 - 15,000",
            app: "Living / Large Master",
            models: [
                { name: "LW1522FVSM • $785", link: "/shop/5-lg-dual-inverter-14-000-btu-lw1522fvsm" }
            ]
        },
        {
            sq: "400+",
            btu: "18,000 - 23,500",
            app: "Whole Floor / Large Open Space",
            models: [
                { name: "LW1822IVSM • $925", link: "/shop/6-lg-dual-inverter-18-000-btu-lw1822ivsm" },
                { name: "LW1823HRSM • $925", link: "/shop/9-lg-18-000-btu-lw1823hrsm" },
                { name: "LW2422IVSM • $1,025", link: "/shop/7-lg-dual-inverter-23-500-btu-lw2422ivsm" }
            ]
        },
    ];

    return (
        <section id="sizing-guide" className="scroll-mt-24 md:scroll-mt-48 px-4">
            <SectionHeader
                contentKey="shop.guide"
                icon="straighten"
                narrativeKey="sizing_guide"
                hideDescription={true}
                topElement={
                    <div className="inline-block px-5 py-2 bg-white/5 rounded-md border border-white/10 text-[10px] md:text-[11px] font-header font-black uppercase tracking-[0.5em] text-primary mb-4 shadow-[0_0_20px_rgba(0,174,239,0.1)]">
                        <EditableText contentKey="shop.guide.subtitle" />
                    </div>
                }
            />

            {/* Interactive Sizing Wizard Launcher */}
            <div className="mt-6 mb-8 max-w-4xl mx-auto">
                <div className="bg-primary/5 border border-primary/20 rounded-2xl p-5 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left relative overflow-hidden">
                    <div className="space-y-1">
                        <h3 className="font-header font-black text-sm uppercase tracking-wider text-white">Oahu Interactive Sizing Tool</h3>
                        <p className="font-sans text-xs text-slate-400">
                            Have high ceilings, sun-facing windows, or multiple occupants? Get an exact calibrated BTU recommendation.
                        </p>
                    </div>
                    <Link
                        href="/sizing"
                        className="px-6 py-2.5 bg-primary hover:bg-primary/95 text-black font-black uppercase text-[10px] tracking-widest rounded-xl transition-all hover:scale-[1.02] flex items-center justify-center gap-1.5 shrink-0 group"
                    >
                        Start Wizard <ArrowUpRight className="size-3.5 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                    </Link>
                </div>
            </div>

            {/* Desktop Table View */}
            <div className="!hidden md:!block mt-8 md:mt-12 overflow-hidden rounded-2xl border border-white/10 shadow-2xl bg-charcoal relative">
                <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-primary via-cyan-400 to-primary opacity-80"></div>
                <table className="w-full text-left border-collapse">
                    <thead>
                        <tr className="bg-white/[0.03] border-b border-white/10">
                            <th className="p-6 md:p-8 text-xs font-bold text-slate-400 uppercase tracking-widest w-1/4">Coverage Area</th>
                            <th className="p-6 md:p-8 text-xs font-bold text-primary uppercase tracking-widest w-1/4">Recommended BTU</th>
                            <th className="p-6 md:p-8 text-xs font-bold text-slate-400 uppercase tracking-widest">Recommended Units</th>
                            <th className="p-6 md:p-8 text-xs font-bold text-slate-400 uppercase tracking-widest hidden lg:table-cell">Ideal Application</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5 bg-background-dark/50">
                        {sizingData.map((row, i) => (
                            <tr key={i} className="hover:bg-primary/[0.03] transition-colors group">
                                <td className="p-6 md:p-8 text-white font-black group-hover:text-primary transition-colors border-l-2 border-transparent group-hover:border-primary/50">{row.sq} sq. ft.</td>
                                <td className="p-6 md:p-8">
                                    <span className="inline-block px-4 py-1.5 bg-primary/10 text-primary font-header font-bold text-lg rounded md:text-xl border border-primary/20 group-hover:bg-primary group-hover:text-white transition-all shadow-[0_0_15px_rgba(0,174,239,0.15)] group-hover:shadow-[0_0_25px_rgba(0,174,239,0.5)] group-hover:scale-105 transform">
                                        {row.btu}
                                    </span>
                                </td>
                                <td className="p-6 md:p-8">
                                    <div className="flex flex-wrap gap-2">
                                        {sizingData[i].models.map((m, idx) => (
                                            <Link
                                                key={idx}
                                                href={m.link}
                                                className="px-3 py-1.5 bg-white/[0.03] border border-white/10 rounded-md text-[9px] font-black text-slate-400 hover:text-white hover:border-primary/50 hover:bg-primary/20 transition-all uppercase tracking-widest flex items-center gap-2 shadow-sm hover:shadow-[0_0_15px_rgba(0,174,239,0.2)]"
                                            >
                                                <span className="w-1 h-1 rounded-full bg-primary/40 group-hover:bg-primary transition-colors"></span>
                                                {m.name}
                                            </Link>
                                        ))}
                                    </div>
                                </td>
                                <td className="p-6 md:p-8 text-slate-400 text-xs hidden lg:table-cell font-bold uppercase tracking-widest opacity-60 group-hover:opacity-100 transition-all">{row.app}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* Mobile Card View */}
            <div className="block md:hidden space-y-4">
                {sizingData.map((row, i) => (
                    <div key={i} className="bg-white/[0.03] border border-white/10 rounded-xl p-4 flex flex-col gap-2 relative overflow-hidden group">
                        <div className="absolute top-0 left-0 w-1 h-full bg-primary opacity-40"></div>
                        <div className="flex justify-between items-start">
                            <div>
                                <p className="text-[10px] font-black text-primary uppercase tracking-[0.2em] mb-1">Coverage</p>
                                <h3 className="text-xl font-header font-black text-white uppercase">{row.sq} sq. ft.</h3>
                            </div>
                            <div className="text-right">
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-1">Capacity</p>
                                <span className="text-lg font-header font-black text-white">{row.btu} <span className="text-[10px] text-primary">BTU</span></span>
                            </div>
                        </div>
                        <div>
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-1">Application</p>
                            <p className="text-slate-300 text-sm font-medium">{row.app}</p>
                        </div>
                        <div className="pt-3 border-t border-white/5 bg-white/[0.01] -mx-4 -mb-4 p-4">
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-3">Recommended Models</p>
                            <div className="grid grid-cols-2 gap-2">
                                {sizingData[i].models.map((m, idx) => (
                                    <Link
                                        key={idx}
                                        href={m.link}
                                        prefetch={false}
                                        className="px-2 py-2.5 bg-white/5 border border-white/10 rounded-lg text-[9px] font-black text-white hover:border-primary/50 hover:bg-primary/10 transition-all flex items-center justify-center gap-1.5 shadow-lg active:scale-95"
                                    >
                                        <Snowflake className="size-2.5 text-primary" />
                                        <span className="truncate">{m.name}</span>
                                        <ArrowUpRight className="size-2.5 text-slate-400" />
                                    </Link>
                                ))}
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            {/* Advanced Technical Sizing Variables */}
            <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-5 max-w-6xl mx-auto">
                {[
                    {
                        title: "Humidity Load Factor",
                        icon: "humidity_mid",
                        desc: <>If the room has <span className="text-primary/90 font-bold">high ceilings (over 8ft)</span> or lacks significant insulation, we recommend <span className="text-white font-bold italic underline decoration-primary/30 underline-offset-4">&quot;sizing up&quot;</span> within these conservative ranges to ensure the unit doesn&apos;t run at 100% capacity continuously.</>
                    },
                    {
                        title: "Solar Exposure",
                        icon: "wb_sunny",
                        desc: <>For rooms facing west with <span className="text-primary/90 font-bold">heavy afternoon sun</span>, add an <span className="text-primary font-black scale-105 inline-block mx-1">additional 10%</span> to your calculated square footage before selecting a BTU tier.</>
                    },
                    {
                        title: "Inverter Advantage",
                        icon: "speed",
                        desc: <>Units in the <span className="text-white font-bold italic">LG DUAL Inverter series</span> can modulate their speed, making them <span className="text-primary/90 font-bold">more forgiving</span> if you slightly &quot;oversize&quot; for a space compared to a standard single-speed unit.</>
                    }
                ].map((factor, idx) => (
                    <div
                        key={idx}
                        className="bg-[#0f172a]/40 border border-white/10 rounded-2xl p-7 hover:border-primary/50 hover:bg-[#1e293b]/40 transition-all duration-500 group/factor shadow-lg hover:shadow-[0_0_40px_rgba(0,174,239,0.1)] relative overflow-hidden h-full"
                    >
                        {/* Industrial Accent Line */}
                        <div className="absolute top-0 left-0 w-12 h-[2px] bg-gradient-to-r from-primary to-transparent opacity-40 group-hover/factor:opacity-100 group-hover/factor:w-24 transition-all duration-700"></div>

                        <div className="flex items-center gap-4 mb-5 relative z-10">
                            <div className="relative">
                                <div className="absolute inset-0 bg-primary/20 blur-xl rounded-full scale-0 group-hover/factor:scale-150 transition-transform duration-700"></div>
                                <DynamicIcon name={factor.icon} className="text-primary size-8 group-hover/factor:scale-110 transition-transform duration-500 relative z-10" />
                            </div>
                            <h4 className="text-[11px] font-black uppercase tracking-[0.25em] text-white/90 group-hover/factor:text-primary transition-colors duration-500 text-shadow-sm">{factor.title}</h4>
                        </div>
                        <p className="text-slate-400 text-[13px] leading-relaxed font-medium relative z-10">
                            {factor.desc}
                        </p>

                        {/* Mesh decoration subtle backdrop */}
                        <div className="absolute -bottom-6 -right-6 w-24 h-24 bg-primary/5 rounded-full blur-3xl group-hover/factor:bg-primary/10 transition-colors duration-700"></div>
                    </div>
                ))}
            </div>
        </section>
    );
}



function ProductGrid({ 
    products, 
    onQuickAdd, 
    rebate,
    compareList = [],
    onToggleCompare,
    priorityFirst = false,
    preserveOrder = false,
    fourColumnDesktop = false
}: { 
    products: Product[]; 
    onQuickAdd: (p: Product) => void; 
    rebate?: string;
    compareList?: Product[];
    onToggleCompare?: (p: Product) => void;
    priorityFirst?: boolean;
    preserveOrder?: boolean;
    fourColumnDesktop?: boolean;
}) {
    if (products.length === 0) {
        return (
            <div className="py-12 text-center">
                <p className="text-slate-600 text-[10px] font-black uppercase tracking-[0.3em] opacity-40">Section Updating / No Units Matching Filter</p>
                <div className="h-px w-12 bg-white/5 mx-auto mt-4"></div>
            </div>
        );
    }

    const GRID_PRIORITY_RANK: Record<number, number> = {
        1: 1, 5: 2, 3: 3, 11: 4, 6: 5, 7: 6, 15: 7, 13: 8, 8: 9, 9: 10, 12: 11, 4: 12, 14: 13, 16: 14, 2: 15, 10: 16,
    };
    const sortedProducts = preserveOrder
        ? products
        : [...products].sort((a, b) => {
            const stockDiff = (b.stock > 0 ? 1 : 0) - (a.stock > 0 ? 1 : 0);
            if (stockDiff !== 0) return stockDiff;
            return (GRID_PRIORITY_RANK[a.id] ?? 99) - (GRID_PRIORITY_RANK[b.id] ?? 99);
        });

    return (
        <div className="flex flex-wrap justify-center gap-3 md:gap-4">
            {sortedProducts.map((product, idx) => (
                <div
                    key={product.id}
                    className={
                        fourColumnDesktop
                            ? "w-full sm:w-[calc(50%-0.75rem)] xl:w-[calc(25%-0.85rem)] max-w-[360px]"
                            : "w-full sm:w-[calc(50%-1rem)] lg:w-[calc(33.333%-1rem)] max-w-[360px]"
                    }
                >
                    <ProductCard 
                        product={product} 
                        onQuickAdd={() => onQuickAdd(product)} 
                        rebate={rebate}
                        isComparing={compareList.some(c => c.id === product.id)}
                        onToggleCompare={onToggleCompare}
                        priority={priorityFirst && idx === 0}
                    />
                </div>
            ))}
        </div>
    );
}

function ProductCard({ 
    product, 
    onQuickAdd, 
    rebate,
    isComparing = false,
    onToggleCompare,
    priority = false
}: { 
    product: Product; 
    onQuickAdd: () => void; 
    rebate?: string;
    isComparing?: boolean;
    onToggleCompare?: (p: Product) => void;
    priority?: boolean;
}) {
    const router = useRouter();
    const { items: cartItems, addToCart, syncInventory, fulfillmentMode } = useCart();
    const [mounted, setMounted] = useState(false);
    const [isTouchDevice, setIsTouchDevice] = useState(false);
    const [isHovered, setIsHovered] = useState(false);
    const [viewMode, setViewMode] = useState<'studio' | 'cutaway'>('studio');
    const [expressLoading, setExpressLoading] = useState(false);
    const [expressError, setExpressError] = useState('');
    const [cardHoldOpen, setCardHoldOpen] = useState(false);
    const [cardHoldMode, setCardHoldMode] = useState<'pickup' | 'install'>('pickup');
    const [cardHoldName, setCardHoldName] = useState('');
    const [cardHoldPhone, setCardHoldPhone] = useState('');
    const [cardHoldHoneypot, setCardHoldHoneypot] = useState('');
    const [cardHoldSubmitting, setCardHoldSubmitting] = useState(false);
    const [cardHoldError, setCardHoldError] = useState('');
    const [cardHoldSuccess, setCardHoldSuccess] = useState(false);
    const [tiltStyle, setTiltStyle] = useState({});
    const [glareStyle, setGlareStyle] = useState({ opacity: 0, transform: 'translate(-50%, -50%)' });

    const cutawayImageMap: Record<number, string> = {
        1: '/assets/window-unit-images/3d-fit/product_1_fit_cutaway.webp',
        2: '/assets/window-unit-images/3d-fit/product_2_fit_cutaway.webp',
        3: '/assets/window-unit-images/3d-fit/product_3_fit_cutaway.webp',
        4: '/assets/window-unit-images/3d-fit/product_4_fit_cutaway.webp',
        5: '/assets/window-unit-images/3d-fit/product_5_fit_cutaway.webp',
        6: '/assets/window-unit-images/3d-fit/product_6_fit_cutaway.webp',
        7: '/assets/window-unit-images/3d-fit/product_7_fit_cutaway.webp',
        8: '/assets/window-unit-images/3d-fit/product_8_fit_cutaway.webp',
        9: '/assets/window-unit-images/3d-fit/product_9_fit_cutaway.webp',
        10: '/assets/window-unit-images/3d-fit/product_10_fit_cutaway.webp',
        11: '/assets/window-unit-images/3d-fit/product_11_fit_cutaway.webp',
        12: '/assets/window-unit-images/3d-fit/product_12_fit_cutaway.webp',
        13: '/assets/window-unit-images/3d-fit/product_13_fit_cutaway.webp',
        14: '/assets/window-unit-images/3d-fit/product_14_fit_cutaway.webp',
        15: '/assets/window-unit-images/3d-fit/product_15_fit_cutaway.webp',
        16: '/assets/window-unit-images/3d-fit/product_16_fit_cutaway.webp',
    };
    const cutawayImage = cutawayImageMap[product.id] || `/assets/window-unit-images/3d-fit/product_${product.id}_fit_cutaway.webp`;

    const cardRef = useRef<HTMLDivElement>(null);
    const cardAbVariant = useAbVariant('exp_card_express_cta');
    const fulfillAbVariant = useAbVariant('exp_quickshop_fulfillment');
    const leadAbVariant = useAbVariant('exp_lead_cta_copy');
    const sellableQty = resolveSellableStock(product, Number(product.stock || 0));
    const isCampaignActive = isCampaignActiveChecker();
    const isPromo =
        isCampaignActive &&
        product.promo_price !== undefined &&
        product.promo_price !== null &&
        product.promo_price > 0 &&
        product.promo_price < product.price;

    useEffect(() => {
        setMounted(true);
        // Detect touch device
        setIsTouchDevice(
            'ontouchstart' in window || 
            navigator.maxTouchPoints > 0 || 
            window.matchMedia('(pointer: coarse)').matches
        );
        const onPageShow = () => setExpressLoading(false);
        window.addEventListener('pageshow', onPageShow);
        return () => window.removeEventListener('pageshow', onPageShow);
    }, []);

    const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
        if (isTouchDevice || !cardRef.current) return;

        const card = cardRef.current;
        const rect = card.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        // Calculate rotation angles (capped at 6 degrees for premium subtlety)
        const centerX = rect.width / 2;
        const centerY = rect.height / 2;
        const rotateX = ((centerY - y) / centerY) * 6;
        const rotateY = ((x - centerX) / centerX) * 6;

        setTiltStyle({
            transform: `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale3d(1.01, 1.01, 1.01)`,
            transition: 'transform 0.1s ease-out',
        });

        // Dynamic glare position
        const glareX = (x / rect.width) * 100;
        const glareY = (y / rect.height) * 100;

        setGlareStyle({
            opacity: 0.15,
            background: `radial-gradient(circle at ${glareX}% ${glareY}%, rgba(255, 255, 255, 0.35) 0%, transparent 60%)`,
            transform: 'scale(1.3)',
            transition: 'opacity 0.2s ease',
        } as any);
    };

    const handleMouseEnter = () => {
        if (isTouchDevice) return;
        setIsHovered(true);
    };

    const handleMouseLeave = () => {
        setIsHovered(false);
        setTiltStyle({
            transform: 'perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)',
            transition: 'transform 0.5s ease',
        });
        setGlareStyle({
            opacity: 0,
            transform: 'scale(1)',
            transition: 'opacity 0.5s ease',
        } as any);
    };

    const borderClass = "border-white/5 hover:border-primary/50 hover:shadow-[0_0_50px_rgba(0,174,239,0.15)]";

    return (
        <div
            ref={cardRef}
            onMouseMove={handleMouseMove}
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
            style={tiltStyle}
            onClick={() => {
                const activePrice = isPromo ? (product.promo_price || product.price) : product.price;
                trackEcommerceEvent('select_item', {
                    item_list_id: 'oahu_warehouse_shop',
                    item_list_name: 'Oahu Waipahu In-Stock Window ACs',
                    items: [buildGa4EcommerceItem(product, 1, 0, activePrice)],
                });
                router.push(`/shop/${generateProductSlug(product.id, product.name)}`);
            }}
            className={cn(
                "industrial-card group flex flex-col bg-[#0f131a] rounded-2xl overflow-hidden transition-all duration-700 relative h-full ring-1 ring-white/5 active:scale-[0.98] cursor-pointer card-hover-trigger",
                borderClass
            )}
        >
            {/* 3D Reflective Glare Overlay */}
            <div 
                className="absolute inset-0 pointer-events-none z-20"
                style={glareStyle as any}
            />

            {/* Image Area with Luminous Hover & Immersive Blending */}
            <div className="w-full aspect-[16/10] bg-[#05070a] relative overflow-hidden transition-all duration-700 border-b border-white/5 p-4 flex items-center justify-center">
                {/* Immersive radial depth */}
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(0,174,239,0.15)_0%,transparent_75%)] opacity-60 group-hover:opacity-100 transition-all duration-700 z-10"></div>

                {/* Spinning HVAC Fan Background with Radial Blur */}
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-[0.03] group-hover:opacity-[0.09] transition-opacity duration-500 z-0 overflow-hidden">
                    <div className={cn(
                        "w-48 h-48 transition-all duration-700",
                        isHovered ? "fan-spin-fast text-cyan-400 blur-[0.5px]" : "fan-spin-idle text-slate-500"
                    )}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" className="w-full h-full">
                            <path d="M12 2v20M2 12h20M12 12a4 4 0 100-8 4 4 0 000 8z" />
                            <path d="M7 7l10 10M17 7L7 10" />
                        </svg>
                    </div>
                </div>

                {/* Cool Air AC Vapor & Thermal Glow ring on hover */}
                <div className="absolute w-36 h-36 rounded-full border border-dashed border-cyan-500/20 air-vapor-ring pointer-events-none z-0" />

                {/* Floor shadow/reflection simulation */}
                <div className="absolute bottom-0 left-0 right-0 h-1/2 bg-gradient-to-t from-[#0f131a]/95 to-transparent z-10"></div>
                <div className="absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-transparent via-primary/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700 z-10"></div>
                <div className="absolute inset-0 bg-primary/10 blur-[60px] opacity-0 group-hover:opacity-100 transition-opacity duration-700 -z-0"></div>

                {/* 3D Window Fit & Studio View Switcher Pills */}
                <div className="absolute top-2 left-2 z-30 flex items-center bg-black/85 backdrop-blur-md rounded-lg p-0.5 border border-white/10 shadow-lg">
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            setViewMode('studio');
                        }}
                        className={cn(
                            "px-2 py-1 rounded text-[8px] font-header font-black uppercase tracking-wider transition-all",
                            viewMode === 'studio' 
                                ? "bg-primary text-black shadow-sm" 
                                : "text-slate-400 hover:text-white"
                        )}
                        title="View Studio Unit Photos"
                    >
                        📷 Studio
                    </button>
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            setViewMode('cutaway');
                        }}
                        className={cn(
                            "px-2 py-1 rounded text-[8px] font-header font-black uppercase tracking-wider transition-all flex items-center gap-1",
                            viewMode === 'cutaway' 
                                ? "bg-cyan-400 text-black shadow-sm" 
                                : "text-slate-400 hover:text-white"
                        )}
                        title="View 3D Spatial Window Fit & Dimension Calipers"
                    >
                        <span>📐 3D Fit</span>
                    </button>
                </div>

                {/* Compare Quick Toggle Pill (Positioned bottom-left so it never overlaps top-right $45 Rebate badge) */}
                {onToggleCompare && (
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            onToggleCompare(product);
                        }}
                        className={cn(
                            "absolute bottom-2 left-2 z-30 flex items-center gap-1 px-2.5 py-1 rounded-lg text-[9px] font-mono uppercase tracking-wider backdrop-blur-md border transition-all shadow-lg",
                            isComparing
                                ? "bg-primary text-slate-950 font-black border-primary shadow-[0_0_15px_rgba(0,174,239,0.5)]"
                                : "bg-black/75 text-slate-300 hover:text-white border-white/10 hover:border-primary/40"
                        )}
                        title={isComparing ? "Remove from comparison" : "Compare with other units"}
                    >
                        <Layers className="size-3" />
                        <span>{isComparing ? 'Comparing' : 'Compare'}</span>
                    </button>
                )}

                {(product.subcategory === 'dual_inverter' || product.id === 15) && (
                    <div className="absolute top-0 right-0 z-20 bg-emerald-500 text-white font-header font-black text-[8px] md:text-[9px] px-3 py-1.5 rounded-bl-2xl uppercase tracking-[0.2em] shadow-lg border-b border-l border-emerald-400/30">
                        {rebate || '$45 Rebate'}
                    </div>
                )}

                {/* Stock Badge */}
                <div className="absolute bottom-0 right-0 z-20">
                    {sellableQty > 0 ? (
                        sellableQty <= 5 ? (
                            <div className="bg-amber-500/20 text-amber-300 border-t border-l border-amber-500/40 font-header font-black text-[8px] md:text-[9px] px-3.5 py-2 rounded-tl-2xl uppercase tracking-[0.16em] backdrop-blur-md">
                                Only {sellableQty} Left Waipahu
                            </div>
                        ) : (
                            <div className="bg-emerald-500/15 text-emerald-400 border-t border-l border-emerald-500/30 font-header font-black text-[8px] md:text-[9px] px-3.5 py-2 rounded-tl-2xl uppercase tracking-[0.16em] backdrop-blur-md">
                                {sellableQty} In Stock Waipahu
                            </div>
                        )
                    ) : (
                        <div className="bg-red-500/10 text-red-400 border-t border-l border-red-500/20 font-header font-black text-[8px] md:text-[9px] px-4 py-2 rounded-tl-2xl uppercase tracking-[0.2em] backdrop-blur-md">
                            Out of Stock
                        </div>
                    )}
                </div>

                {(() => {
                    const studioImg = product.image_url || getProductImages(product.id)?.[0];
                    const activeImg = viewMode === 'cutaway' ? cutawayImage : studioImg;

                    return activeImg ? (
                        <Image
                            key={`${product.id}-${viewMode}`}
                            src={activeImg}
                            alt={viewMode === 'cutaway' ? `${product.name} 3D Window Fit Cutaway` : product.name}
                            fill
                            priority={priority}
                            sizes="(max-width: 640px) 85vw, (max-width: 1024px) 45vw, 300px"
                            quality={70}
                            className={cn(
                                "object-contain transition-transform duration-700 drop-shadow-[0_20px_40px_rgba(0,0,0,0.6)] relative z-10",
                                viewMode === 'cutaway' ? "p-1 md:p-2 scale-100 group-hover:scale-105" : "p-4 md:p-6 group-hover:scale-110"
                            )}
                            unoptimized={activeImg.endsWith('.svg')}
                        />
                    ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center gap-4 text-slate-700 relative z-10">
                            <Snowflake className="size-16" />
                            <span className="text-[8px] font-black tracking-[0.3em] uppercase opacity-40">Industrial Unit [STAGED]</span>
                        </div>
                    );
                })()}
            </div>

            {/* Identity & Specs (Centered Axis) */}
            <div className="p-3 md:p-5 flex flex-col flex-grow items-center text-center relative z-10">
                <div className="mb-2 w-full flex flex-col items-center">
                    <div className="text-primary font-header font-black text-[8px] md:text-[9px] uppercase tracking-[0.4em] mb-1 flex items-center gap-2 opacity-80 group-hover:opacity-100 transition-opacity justify-center">
                        <span className="w-2 h-px bg-primary/30 group-hover:w-4 transition-all"></span>
                        {product.category || 'AC UNIT'}
                        <span className="w-2 h-px bg-primary/30 group-hover:w-4 transition-all"></span>
                    </div>
                    <h3 className="text-white text-base md:text-lg font-header font-black leading-tight group-hover:text-primary transition-colors duration-500 uppercase tracking-tight">
                        {product.name}
                    </h3>
                </div>

                {/* Dual-Sizing Architecture (AHAM vs Island Microclimate™) */}
                <div className="w-full mb-2.5 p-2 rounded-xl bg-white/[0.02] border border-white/5 space-y-1 text-left">
                    <div className="flex items-center justify-between text-[8px] font-mono">
                        <span className="text-slate-400 uppercase tracking-wider">AHAM Factory:</span>
                        <span className="text-white font-bold">{product.coverage_aham || product.coverage || 'Factory Rated'}</span>
                    </div>
                    <div className="flex items-center justify-between text-[8px] font-mono">
                        <span className="text-cyan-400 uppercase tracking-wider flex items-center gap-1">
                            <span className="size-1 rounded-full bg-cyan-400 animate-pulse"></span>
                            Island Sizing:
                        </span>
                        <span className="text-cyan-300 font-bold">{product.coverage_oahu || 'Calibrated'}</span>
                    </div>
                </div>

                {/* Technical Specs & Window Fit Clearance */}
                <div className="grid grid-cols-3 gap-1 w-full mb-2.5">
                    <div className="bg-white/[0.03] border border-white/5 rounded-lg p-2 flex flex-col items-center justify-center group-hover:border-primary/20 transition-all duration-500 shadow-inner">
                        <span className="text-slate-400 text-[7px] font-black uppercase tracking-widest mb-0.5">Noise</span>
                        <span className="text-white text-[9px] font-bold font-header lowercase truncate">{product.noise_level || 'N/A'}</span>
                    </div>
                    <div className="bg-white/[0.03] border border-white/5 rounded-lg p-2 flex flex-col items-center justify-center group-hover:border-primary/20 transition-all duration-500 shadow-inner">
                        <span className="text-slate-400 text-[7px] font-black uppercase tracking-widest mb-0.5">Voltage</span>
                        <span className="text-white text-[9px] font-bold font-header">{product.voltage?.split('/')?.[0]?.trim() || '115V'}</span>
                    </div>
                    <div className="bg-white/[0.03] border border-white/5 rounded-lg p-2 flex flex-col items-center justify-center group-hover:border-cyan-500/20 transition-all duration-500 shadow-inner">
                        <span className="text-slate-400 text-[7px] font-black uppercase tracking-widest mb-0.5">
                            {(product.subcategory === 'ge' || product.subcategory === 'casement') ? 'Wall Sleeve' : 'Min Window'}
                        </span>
                        <span className="text-cyan-300 text-[9px] font-bold font-mono">
                            {(product.subcategory === 'ge' || product.subcategory === 'casement') ? '26" Sleeve' : (product.min_window_height ? `${product.min_window_height} H` : '16" H')}
                        </span>
                    </div>
                </div>

                {/* High-Intent Conversion Catalysts */}
                {(() => {
                    const identifier = PRODUCT_IDENTIFIERS[product.id];
                    const badge = identifier?.catalystBadge;
                    const is230V = product.voltage?.includes('230V') || (product.btu && product.btu >= 18000);
                    return (
                        <div className="w-full mb-3 space-y-1.5">
                            {badge && (
                                <div className={cn(
                                    "w-full px-2 py-1 rounded-lg font-mono text-[9px] font-bold text-center uppercase tracking-wider",
                                    product.id === 1 ? "bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 shadow-[0_0_12px_rgba(6,182,212,0.15)]" :
                                    product.id === 2 ? "bg-amber-500/10 border border-amber-500/30 text-amber-300" :
                                    product.id === 3 ? "bg-emerald-500/10 border border-emerald-500/30 text-emerald-300" :
                                    product.id === 4 ? "bg-blue-500/10 border border-blue-500/30 text-blue-300" :
                                    product.id === 5 ? "bg-purple-500/10 border border-purple-500/30 text-purple-300" :
                                    is230V ? "bg-sky-500/10 border border-sky-500/30 text-sky-300" :
                                    "bg-white/[0.04] border border-white/10 text-slate-300"
                                )}>
                                    {badge}
                                </div>
                            )}
                            {is230V && (
                                <div className="w-full px-2 py-0.5 rounded bg-sky-950/40 border border-sky-500/20 text-sky-300 font-mono text-[8px] flex items-center justify-center gap-1.5">
                                    <span>Requires 230V Heavy-Duty Outlet</span>
                                    <Link 
                                        href="/shop/window-ac-plug-guide" 
                                        onClick={(e) => e.stopPropagation()}
                                        className="text-white underline hover:text-cyan-300"
                                    >
                                        Plug Guide &rarr;
                                    </Link>
                                </div>
                            )}
                        </div>
                    );
                })()}

                <div className="mt-auto pt-3 border-t border-white/5 flex flex-col items-center gap-3 w-full">
                    <div className="flex items-center gap-2 justify-center w-full">
                        {isPromo ? (
                            <div className="flex flex-col items-center gap-1.5 w-full">
                                <div className="flex items-baseline gap-2.5 justify-center">
                                    <span className="text-xs md:text-sm text-slate-500 line-through decoration-red-500 decoration-[1.5px] font-medium">
                                        ${product.price.toLocaleString()}
                                    </span>
                                    <span className="text-2xl md:text-3xl font-header font-black text-cyan-400 tracking-tighter drop-shadow-[0_0_15px_rgba(34,211,238,0.35)]">
                                        ${product.promo_price?.toLocaleString()}
                                    </span>
                                </div>
                                <span className="text-[9px] font-black uppercase tracking-widest text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 rounded-full shadow-inner animate-pulse-slow">
                                    SAVE ${(product.price - (product.promo_price || 0)).toLocaleString()}
                                </span>
                                <span className="text-[9px] font-mono text-slate-400">+ 4.712% HI Tax</span>
                            </div>
                        ) : (
                            <div className="flex flex-col items-center gap-0.5 py-1 md:py-2">
                                <div className="text-2xl md:text-3xl font-header font-black text-white tracking-tighter drop-shadow-[0_0_20px_rgba(255,255,255,0.1)] group-hover:text-primary transition-colors">
                                    ${product.price.toLocaleString()}
                                </div>
                                <span className="text-[9px] font-mono text-slate-400">+ 4.712% HI Tax</span>
                                {(product.subcategory === 'dual_inverter' || product.id === 15) && sellableQty > 0 && (
                                    <span className="text-[10px] font-mono font-bold text-emerald-400">
                                        {cardAbVariant === 'B'
                                            ? `$${(product.price - 45).toLocaleString()} After $45 Mail-In Rebate • Saves ~$35/mo HECO`
                                            : `$${(product.price - 45).toLocaleString()} Net After $45 HECO Rebate`}
                                    </span>
                                )}
                                {product.stock <= 0 && product.id === 2 && (
                                    <span className="text-[10px] font-mono font-bold text-emerald-300">
                                        In-Stock Bedroom Picks: 6k ($560) &amp; 10k ($650)
                                    </span>
                                )}
                                {product.stock <= 0 && product.id === 10 && (
                                    <span className="text-[10px] font-mono font-bold text-emerald-300">
                                        In-Stock Upgrade: 23.5k Dual Inverter ($1,025)
                                    </span>
                                )}
                            </div>
                        )}
                    </div>

                    {expressError && (
                        <div
                            role="alert"
                            onClick={(e) => e.stopPropagation()}
                            className="w-full p-2 rounded-lg bg-rose-500/10 border border-rose-500/30 text-[10px] text-rose-300 text-center"
                        >
                            {expressError}
                        </div>
                    )}

                    {sellableQty > 0 ? (
                        <div className="space-y-1.5 w-full">
                            <button
                                type="button"
                                disabled={expressLoading}
                                onClick={async (e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    if (expressLoading) return;
                                    const activePrice = isPromo ? (product.promo_price || product.price) : product.price;
                                    setExpressLoading(true);
                                    setExpressError('');
                                    trackAbCtaClick('exp_card_express_cta', cardAbVariant, `shop_card_express_${fulfillmentMode}`);
                                    trackAbCtaClick('exp_quickshop_fulfillment', fulfillAbVariant, `shop_card_express_${fulfillmentMode}`);
                                    try {
                                        await startExpressPickupCheckout({
                                            product,
                                            activePrice,
                                            fulfillmentMode,
                                            cartItems,
                                            addToCart,
                                            syncInventory,
                                        });
                                    } catch (err: any) {
                                        setExpressError(err?.message || 'Unable to open Express Checkout.');
                                        setExpressLoading(false);
                                    }
                                }}
                                className="w-full py-2.5 px-3 rounded-lg bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-slate-950 font-header font-black text-[10px] md:text-[11px] uppercase tracking-wider transition-all shadow-md shadow-emerald-500/20 active:scale-[0.98] flex items-center justify-center gap-1.5 disabled:opacity-60"
                            >
                                {expressLoading ? (
                                    <>
                                        <Loader2 className="size-3.5 animate-spin shrink-0" />
                                        <span>Opening Stripe Checkout...</span>
                                    </>
                                ) : (
                                    <>
                                        <Lock className="size-3.5 shrink-0" />
                                        <span>
                                            {fulfillmentMode === 'delivery'
                                                ? `Express Delivery ($${(isPromo ? (product.promo_price || product.price) : product.price).toLocaleString()} + $50)`
                                                : cardAbVariant === 'B'
                                                    ? `Buy Online — $${(isPromo ? (product.promo_price || product.price) : product.price).toLocaleString()} ($0 Pickup)`
                                                    : 'Express Pickup ($0) • Apple Pay / Card'}
                                        </span>
                                    </>
                                )}
                            </button>
                            <div className="grid grid-cols-2 gap-1.5 w-full">
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        const activePrice = isPromo ? (product.promo_price || product.price) : product.price;
                                        trackEcommerceEvent('select_item', {
                                            item_list_id: 'oahu_warehouse_shop',
                                            item_list_name: 'Oahu Waipahu In-Stock Window ACs',
                                            items: [buildGa4EcommerceItem(product, 1, 0, activePrice)],
                                        });
                                        router.push(`/shop/${generateProductSlug(product.id, product.name)}`);
                                    }}
                                    className="bg-white/[0.04] hover:bg-white/10 text-slate-200 hover:text-white font-header font-black text-[9px] md:text-[10px] py-2.5 rounded-lg text-center uppercase tracking-wider transition-all border border-white/10 hover:border-primary/40 active:scale-95 flex items-center justify-center gap-1"
                                >
                                    <Eye className="size-3 text-cyan-400 shrink-0" />
                                    <span>View Specs</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        const activePrice = isPromo ? (product.promo_price || product.price) : product.price;
                                        addToCart(
                                            {
                                                ...product,
                                                price: activePrice,
                                            },
                                            { fulfillmentMode: 'delivery' }
                                        );
                                    }}
                                    className="bg-primary/20 hover:bg-primary hover:text-slate-950 text-cyan-200 border border-primary/45 font-header font-black text-[9px] md:text-[10px] py-2.5 rounded-lg text-center uppercase tracking-wider transition-all active:scale-95 flex items-center justify-center gap-1"
                                >
                                    <ShoppingCart className="size-3 shrink-0" />
                                    <span>Cart / Delivery</span>
                                </button>
                            </div>
                        </div>
                    ) : product.id === 2 ? (
                        <div className="space-y-1.5 w-full">
                            <div className="grid grid-cols-2 gap-1.5 w-full">
                                {[
                                    { id: 1, label: `${fulfillmentMode === 'delivery' ? 'Deliver 6k ($560)' : 'Buy 6k ($560)'}`, slug: '/shop/1-lg-dual-inverter-6-000-btu-lw6023ivsm' },
                                    { id: 3, label: `${fulfillmentMode === 'delivery' ? 'Deliver 10k ($650)' : 'Buy 10k ($650)'}`, slug: '/shop/3-lg-dual-inverter-10-000-btu-lw1022ivsm' },
                                ].map((alt) => (
                                    <button
                                        key={alt.id}
                                        type="button"
                                        disabled={expressLoading}
                                        onClick={async (e) => {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            if (expressLoading) return;
                                            setExpressLoading(true);
                                            setExpressError('');
                                            trackAbCtaClick('exp_card_express_cta', cardAbVariant, `shop_oos2_alt${alt.id}_${fulfillmentMode}`);
                                            trackAbCtaClick('exp_quickshop_fulfillment', fulfillAbVariant, `shop_oos2_alt${alt.id}_${fulfillmentMode}`);
                                            try {
                                                const live = await fetchLiveCatalogProducts(false).catch(() => INITIAL_CATALOG_PRODUCTS);
                                                const altProd = live.find((p) => p.id === alt.id) || INITIAL_CATALOG_PRODUCTS.find((p) => p.id === alt.id);
                                                if (!altProd || resolveSellableStock(altProd, Number(altProd.stock || 0)) <= 0) {
                                                    router.push(alt.slug);
                                                    return;
                                                }
                                                const altPrice = isCampaignActive && altProd.promo_price && altProd.promo_price > 0 && altProd.promo_price < altProd.price ? altProd.promo_price : altProd.price;
                                                await startExpressPickupCheckout({
                                                    product: altProd,
                                                    activePrice: altPrice,
                                                    fulfillmentMode,
                                                    cartItems,
                                                    addToCart,
                                                    syncInventory,
                                                });
                                            } catch (err: any) {
                                                setExpressError(err?.message || 'Unable to open Express Checkout.');
                                                setExpressLoading(false);
                                            }
                                        }}
                                        className="bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/35 font-header font-black text-[9px] md:text-[10px] py-2.5 rounded-lg text-center uppercase tracking-wider transition-all active:scale-95 disabled:opacity-60"
                                    >
                                        {alt.label}
                                    </button>
                                ))}
                            </div>
                            <button
                                type="button"
                                disabled={expressLoading}
                                onClick={async (e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    if (expressLoading) return;
                                    setExpressLoading(true);
                                    setExpressError('');
                                    trackAbCtaClick('exp_card_express_cta', cardAbVariant, `shop_oos2_alt11_${fulfillmentMode}`);
                                    trackAbCtaClick('exp_quickshop_fulfillment', fulfillAbVariant, `shop_oos2_alt11_${fulfillmentMode}`);
                                    try {
                                        const live = await fetchLiveCatalogProducts(false).catch(() => INITIAL_CATALOG_PRODUCTS);
                                        const altProd = live.find((p) => p.id === 11) || INITIAL_CATALOG_PRODUCTS.find((p) => p.id === 11);
                                        if (!altProd || resolveSellableStock(altProd, Number(altProd.stock || 0)) <= 0) {
                                            router.push('/shop/11-lg-8-000-btu-lw8024rd');
                                            return;
                                        }
                                        const altPrice = isCampaignActive && altProd.promo_price && altProd.promo_price > 0 && altProd.promo_price < altProd.price ? altProd.promo_price : altProd.price;
                                        await startExpressPickupCheckout({
                                            product: altProd,
                                            activePrice: altPrice,
                                            fulfillmentMode,
                                            cartItems,
                                            addToCart,
                                            syncInventory,
                                        });
                                    } catch (err: any) {
                                        setExpressError(err?.message || 'Unable to open Express Checkout.');
                                        setExpressLoading(false);
                                    }
                                }}
                                className="w-full bg-cyan-500/10 hover:bg-cyan-500/25 text-cyan-200 border border-cyan-500/35 font-header font-bold text-[9px] md:text-[10px] py-2 rounded-lg text-center uppercase tracking-wider transition-all active:scale-95 disabled:opacity-60"
                            >
                                Or 8k LG Standard ($395)
                            </button>
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    router.push(`/shop/${generateProductSlug(product.id, product.name)}`);
                                }}
                                className="w-full bg-white/[0.04] hover:bg-white/10 text-slate-200 border border-white/10 font-header font-bold text-[9px] md:text-[10px] py-2 rounded-lg text-center uppercase tracking-wider transition-all active:scale-95"
                            >
                                Specs &amp; Restock Waitlist &rarr;
                            </button>
                        </div>
                    ) : product.id === 10 ? (
                        <div className="space-y-1.5 w-full">
                            <div className="grid grid-cols-2 gap-1.5 w-full">
                                {[
                                    { id: 7, label: `${fulfillmentMode === 'delivery' ? 'Deliver' : 'Pickup'} 23.5k ($1,025)`, slug: '/shop/7-lg-dual-inverter-23-500-btu-lw2422ivsm' },
                                    { id: 9, label: `${fulfillmentMode === 'delivery' ? 'Deliver' : 'Pickup'} 18k Heat ($925)`, slug: '/shop/9-lg-18-000-btu-lw1823hrsm' },
                                ].map((alt) => (
                                    <button
                                        key={alt.id}
                                        type="button"
                                        disabled={expressLoading}
                                        onClick={async (e) => {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            if (expressLoading) return;
                                            setExpressLoading(true);
                                            setExpressError('');
                                            trackAbCtaClick('exp_card_express_cta', cardAbVariant, `shop_oos10_alt${alt.id}_${fulfillmentMode}`);
                                            trackAbCtaClick('exp_quickshop_fulfillment', fulfillAbVariant, `shop_oos10_alt${alt.id}_${fulfillmentMode}`);
                                            try {
                                                const live = await fetchLiveCatalogProducts(false).catch(() => INITIAL_CATALOG_PRODUCTS);
                                                const altProd = live.find((p) => p.id === alt.id) || INITIAL_CATALOG_PRODUCTS.find((p) => p.id === alt.id);
                                                if (!altProd || resolveSellableStock(altProd, Number(altProd.stock || 0)) <= 0) {
                                                    router.push(alt.slug);
                                                    return;
                                                }
                                                const altPrice = isCampaignActive && altProd.promo_price && altProd.promo_price > 0 && altProd.promo_price < altProd.price ? altProd.promo_price : altProd.price;
                                                await startExpressPickupCheckout({
                                                    product: altProd,
                                                    activePrice: altPrice,
                                                    fulfillmentMode,
                                                    cartItems,
                                                    addToCart,
                                                    syncInventory,
                                                });
                                            } catch (err: any) {
                                                setExpressError(err?.message || 'Unable to open Express Checkout.');
                                                setExpressLoading(false);
                                            }
                                        }}
                                        className="bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/35 font-header font-black text-[9px] md:text-[10px] py-2.5 rounded-lg text-center uppercase tracking-wider transition-all active:scale-95 disabled:opacity-60"
                                    >
                                        {alt.label}
                                    </button>
                                ))}
                            </div>
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    router.push(`/shop/${generateProductSlug(product.id, product.name)}`);
                                }}
                                className="w-full bg-white/[0.04] hover:bg-white/10 text-slate-200 border border-white/10 font-header font-bold text-[9px] md:text-[10px] py-2 rounded-lg text-center uppercase tracking-wider transition-all active:scale-95"
                            >
                                Specs &amp; Restock Waitlist &rarr;
                            </button>
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 gap-1.5 w-full">
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    router.push(`/shop/${generateProductSlug(product.id, product.name)}`);
                                }}
                                className="bg-white/[0.04] hover:bg-white/10 text-slate-200 hover:text-white font-header font-black text-[9px] md:text-[10px] py-3 rounded-lg text-center uppercase tracking-wider transition-all border border-white/10 hover:border-primary/40 active:scale-95 flex items-center justify-center gap-1.5"
                            >
                                <Eye className="size-3.5 text-cyan-400" />
                                <span>View Specs</span>
                            </button>
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    const altSlugs: Record<number, string> = {
                                        10: '/shop/7-lg-dual-inverter-23-500-btu-lw2422ivsm',
                                        14: '/shop/15-ge-12-000-btu-ajcq12axxwa',
                                    };
                                    router.push(altSlugs[product.id] || `/shop/${generateProductSlug(product.id, product.name)}`);
                                }}
                                className="bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/35 font-header font-black text-[9px] md:text-[10px] py-3 rounded-lg text-center uppercase tracking-wider transition-all active:scale-95 flex items-center justify-center gap-1.5"
                            >
                                <Check className="size-3.5 text-emerald-400" />
                                <span>In-Stock Alt</span>
                            </button>
                        </div>
                    )}
                    {product.id !== 16 && (
                        <>
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    setCardHoldOpen((prev) => !prev);
                                    setCardHoldError('');
                                }}
                                aria-expanded={cardHoldOpen}
                                className="w-full text-center text-[10px] font-mono text-cyan-300/90 hover:text-cyan-200 transition-colors pt-0.5"
                            >
                                {cardHoldOpen
                                    ? 'Hide Inline Hold / $0 Install Form ↑'
                                    : '+ Hold Unit or Ask Window Fit ($0) • $0 Install Est. ↓'}
                            </button>
                            {cardHoldOpen && (
                                <div
                                    onClick={(e) => e.stopPropagation()}
                                    className="mt-1.5 p-2.5 rounded-xl bg-slate-950/95 border border-cyan-500/35 text-left space-y-2 cursor-default"
                                >
                                    {cardHoldSuccess ? (
                                        <div className="text-[11px] text-emerald-300 space-y-1">
                                            <div className="font-header font-black uppercase text-white">
                                                Request Received — Zero Charge!
                                            </div>
                                            <p className="text-slate-300 text-[10px] leading-snug">
                                                Our Waipahu desk will call <strong className="text-white">{cardHoldPhone}</strong> about{' '}
                                                <strong className="text-cyan-300">{product.name}</strong>.
                                            </p>
                                        </div>
                                    ) : (
                                        <form
                                            onSubmit={async (ev) => {
                                                ev.preventDefault();
                                                ev.stopPropagation();
                                                if (cardHoldSubmitting) return;
                                                const trimmedName = cardHoldName.trim();
                                                const digits = cardHoldPhone.replace(/\D/g, '');
                                                if (!trimmedName || digits.length < 7) {
                                                    setCardHoldError('Enter your name & 10-digit phone (or call 808-488-1111).');
                                                    return;
                                                }
                                                setCardHoldSubmitting(true);
                                                setCardHoldError('');
                                                trackAbCtaClick('exp_lead_cta_copy', leadAbVariant, `shop_card_hold_${cardHoldMode}`);
                                                const resolvedCardCity = expandBareOahuZipToTown(cardHoldMode === 'pickup' ? 'Waipahu' : 'Oahu') || 'Oahu';
                                                const parts = trimmedName.split(/\s+/);
                                                const firstName = parts[0] || 'Valued';
                                                const lastName = parts.slice(1).join(' ') || 'Customer';
                                                const serviceType =
                                                    cardHoldMode === 'pickup'
                                                        ? 'Waipahu Warehouse Pickup Inquiry'
                                                        : product.subcategory === 'ge'
                                                          ? '26" Thru-The-Wall AC Replacement'
                                                          : 'Window AC Installation';
                                                const activeUnitPrice =
                                                    isPromo && product.promo_price ? product.promo_price : product.price;
                                                try {
                                                    const res = await fetch('/api/v1/leads/', {
                                                        method: 'POST',
                                                        headers: { 'Content-Type': 'application/json' },
                                                        body: JSON.stringify({
                                                            first_name: firstName,
                                                            last_name: lastName,
                                                            email: '',
                                                            phone: cardHoldPhone.trim(),
                                                            address: 'Oahu, HI',
                                                            city: resolvedCardCity,
                                                            zip: '',
                                                            service_type: serviceType,
                                                            urgency: 'standard',
                                                            notes: appendLeadAttribution(
                                                                `Source: Shop Product Card Inline ${cardHoldMode === 'pickup' ? 'Pickup Hold' : 'Install Estimate'} | Unit: ${product.name} ($${activeUnitPrice.toLocaleString()})`
                                                            ),
                                                            ahac_fax_ext_confirm: cardHoldHoneypot,
                                                        }),
                                                    });
                                                    if (!res.ok) {
                                                        let errMsg = 'Unable to submit right now. Please call (808) 488-1111.';
                                                        try {
                                                            const errBody = await res.json();
                                                            if (typeof errBody?.detail === 'string') {
                                                                errMsg = errBody.detail;
                                                            } else if (Array.isArray(errBody?.detail) && errBody.detail.length > 0) {
                                                                errMsg = errBody.detail[0]?.msg || errMsg;
                                                            }
                                                        } catch {
                                                            // keep fallback
                                                        }
                                                        setCardHoldError(errMsg);
                                                        return;
                                                    }
                                                    trackFunnelEvent('generate_lead', {
                                                        service_category: serviceType,
                                                        city: resolvedCardCity,
                                                        form_name: 'Shop Product Card Inline Hold',
                                                    });
                                                    setCardHoldSuccess(true);
                                                } catch {
                                                    setCardHoldError('Network error — please try again or call (808) 488-1111.');
                                                } finally {
                                                    setCardHoldSubmitting(false);
                                                }
                                            }}
                                            className="space-y-1.5"
                                        >
                                            <input
                                                type="text"
                                                name="ahac_fax_ext_confirm"
                                                value={cardHoldHoneypot}
                                                onChange={(ev) => setCardHoldHoneypot(ev.target.value)}
                                                tabIndex={-1}
                                                autoComplete="new-password"
                                                aria-hidden="true"
                                                style={{ display: 'none' }}
                                            />
                                            <div className="grid grid-cols-2 gap-1">
                                                <button
                                                    type="button"
                                                    onClick={() => setCardHoldMode('pickup')}
                                                    className={cn(
                                                        'py-1.5 px-1.5 rounded-lg text-[9px] font-mono font-bold uppercase transition-all',
                                                        cardHoldMode === 'pickup'
                                                            ? 'bg-emerald-500 text-slate-950'
                                                            : 'bg-white/5 text-slate-300 border border-white/10'
                                                    )}
                                                >
                                                    Hold Pickup ($0)
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setCardHoldMode('install')}
                                                    className={cn(
                                                        'py-1.5 px-1.5 rounded-lg text-[9px] font-mono font-bold uppercase transition-all',
                                                        cardHoldMode === 'install'
                                                            ? 'bg-cyan-400 text-slate-950'
                                                            : 'bg-white/5 text-slate-300 border border-white/10'
                                                    )}
                                                >
                                                    $0 Install Est.
                                                </button>
                                            </div>
                                            <input
                                                type="text"
                                                name="name"
                                                autoComplete="name"
                                                required
                                                value={cardHoldName}
                                                onChange={(ev) => setCardHoldName(ev.target.value)}
                                                placeholder="Your Name *"
                                                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-white text-base sm:text-xs placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                                            />
                                            <input
                                                type="tel"
                                                name="tel"
                                                autoComplete="tel"
                                                inputMode="tel"
                                                required
                                                value={cardHoldPhone}
                                                onChange={(ev) => setCardHoldPhone(ev.target.value)}
                                                placeholder="(808) Phone Number *"
                                                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-white text-base sm:text-xs placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                                            />
                                            {cardHoldError && (
                                                <div role="alert" className="text-[10px] text-red-300">
                                                    {cardHoldError}{' '}
                                                    <a href="tel:8084881111" className="underline text-white font-mono">
                                                        (808) 488-1111
                                                    </a>
                                                </div>
                                            )}
                                            <button
                                                type="submit"
                                                disabled={cardHoldSubmitting}
                                                className="w-full py-2 px-3 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-header font-black text-[10px] uppercase tracking-wider disabled:opacity-60"
                                            >
                                                {cardHoldSubmitting
                                                    ? 'Sending...'
                                                    : cardHoldMode === 'pickup'
                                                      ? 'Request $0 Waipahu Hold'
                                                      : 'Request $0 Install Callback'}
                                            </button>
                                        </form>
                                    )}
                                </div>
                            )}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}


