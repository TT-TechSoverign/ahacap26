'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ProtectedEmailLink } from '@/components/ProtectedEmailLink';
import { PreorderPriorityCard } from '@/components/PreorderPriorityCard';
import { useState, useEffect, useMemo, useRef } from 'react';
import { useParams } from 'next/navigation';
import { useCart } from '../../../context/CartContext';
import { getProductImages } from '@/lib/product-images';
import { getProductSpecs } from '@/lib/product-specs';
import { PRODUCT_IDENTIFIERS } from '@/lib/product-identifiers';
import { trackAbCtaClick, useAbVariant } from '@/lib/ab-testing';
import { trackFunnelEvent, trackEcommerceEvent, buildGa4EcommerceItem } from '@/lib/tracking';
import { Product } from '@/types/inventory';
import { INITIAL_CATALOG_PRODUCTS } from '@/lib/catalog-seed';
import { resolveSellableStock, startExpressPickupCheckout } from '@/lib/express-pickup';
import { EditableText } from '@/components/EditableText';
import { useContent } from '@/lib/context/ContentContext';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { cn, generateProductSlug, isCampaignActive as isCampaignActiveChecker } from '@/lib/utils';
import { 
    Fan, 
    ArrowRight,
    AlertCircle, 
    Snowflake, 
    ShoppingCart, 
    FileText, 
    ShieldAlert, 
    X, 
    Phone, 
    Check, 
    Calendar, 
    Mail,
    Ruler,
    ShieldCheck,
    ChevronDown,
    ChevronUp,
    Layers,
    Info,
    Maximize2,
    Zap,
    SlidersHorizontal,
    Sparkles,
    ExternalLink,
    ZoomIn,
    ZoomOut,
    Warehouse,
    Truck,
    Lock,
    Loader2
} from 'lucide-react';
import { StockBadge } from '@/components/StockBadge';
import { SpatialCaliperHUD } from '@/components/SpatialCaliperHUD';
import { YelpReviews } from '@/components/YelpReviews';
import { FAQAccordion } from '@/components/FAQAccordion';
import { RelatedProducts } from '@/components/RelatedProducts';
import { OahuEEATAuthorityBar } from '@/components/OahuEEATAuthorityBar';
import { QuickEstimateCapture } from '@/components/QuickEstimateCapture';
import dynamic from 'next/dynamic';

// Lazy load interactive BTU calculator widget to minimize main-thread JS payload
const ACCalculator = dynamic(() => import('@/components/ACCalculator').then(mod => mod.ACCalculator), {
    ssr: false,
    loading: () => <div className="h-44 bg-surface-dark/50 rounded-2xl animate-pulse border border-border-dark" />
});

// Progressive Skeleton UI Loader to guarantee 0 CLS during data hydration
function ProductPageSkeleton() {
    return (
        <div className="bg-background-dark min-h-screen pt-[92px] md:pt-[180px] pb-36 md:pb-16 px-4 md:px-8 max-w-6xl mx-auto">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-start">
                {/* Image Placeholder */}
                <div className="space-y-4 md:space-y-6 animate-pulse">
                    <div className="aspect-[16/10] sm:aspect-[4/3] lg:aspect-square bg-slate-900 rounded-[2rem] w-full" />
                    <div className="flex gap-2.5 md:gap-3 justify-center md:justify-start">
                        {[1, 2, 3].map((n) => (
                            <div key={n} className="w-12 h-12 md:w-16 md:h-16 bg-slate-900 rounded-lg shrink-0" />
                        ))}
                    </div>
                </div>
                {/* Details Placeholder */}
                <div className="space-y-6">
                    <div className="space-y-3 animate-pulse">
                        <div className="h-6 w-32 bg-slate-900 rounded" />
                        <div className="h-10 w-3/4 bg-slate-900 rounded" />
                        <div className="h-8 w-1/3 bg-slate-900 rounded" />
                    </div>
                    <div className="h-px bg-white/10 w-full" />
                    <div className="grid grid-cols-2 gap-2 animate-pulse">
                        {[1, 2, 3, 4].map((n) => (
                            <div key={n} className="h-16 bg-slate-900 rounded-xl" />
                        ))}
                    </div>
                    <div className="h-28 bg-slate-900 rounded-2xl animate-pulse" />
                    <div className="space-y-3 animate-pulse">
                        <div className="h-16 bg-slate-900 rounded-xl w-full" />
                        <div className="h-12 bg-slate-900 rounded-xl w-full" />
                    </div>

                    {/* Island Trust & Fulfillment Microcopy Chips - SSR Instant */}
                    <div className="pt-2 pb-1 grid grid-cols-1 sm:grid-cols-2 gap-2 text-left font-sans text-xs">
                        <div className="flex items-center gap-2 text-slate-300 bg-white/[0.04] border border-white/10 rounded-xl p-2.5 shadow-inner">
                            <Check className="size-4 text-emerald-400 shrink-0" />
                            <span className="font-medium text-[11px] leading-tight">Waipahu Warehouse Pickup by Appt</span>
                        </div>
                        <div className="flex items-center gap-2 text-slate-300 bg-white/[0.04] border border-white/10 rounded-xl p-2.5 shadow-inner">
                            <Check className="size-4 text-emerald-400 shrink-0" />
                            <span className="font-medium text-[11px] leading-tight">$50 Flat Oahu Delivery</span>
                        </div>
                        <div className="flex items-center gap-2 text-slate-300 bg-white/[0.04] border border-white/10 rounded-xl p-2.5 shadow-inner">
                            <Check className="size-4 text-emerald-400 shrink-0" />
                            <span className="font-medium text-[11px] leading-tight">Factory-Sealed Manufacturer Warranty</span>
                        </div>
                        <div className="flex items-center gap-2 text-slate-300 bg-white/[0.04] border border-white/10 rounded-xl p-2.5 shadow-inner">
                            <Check className="size-4 text-emerald-400 shrink-0" />
                            <span className="font-medium text-[11px] leading-tight">Zero Upfront Estimate Fee</span>
                        </div>
                    </div>
                    <div className="text-center pt-2">
                        <a href="tel:808-488-1111" className="text-xs text-slate-400 hover:text-primary font-medium tracking-wide">
                            Questions? Call Waipahu Warehouse: <span className="text-white font-bold">(808) 488-1111</span>
                        </a>
                    </div>
                </div>
            </div>
        </div>
    );
}

// High-Performance 3D Card Tilt utilizing Motion Values to bypass the React reconciliation loop
function TiltCard({ children, isPromo, isTouchDevice }: { children: React.ReactNode; isPromo: boolean; isTouchDevice: boolean }) {
    const cardRef = useRef<HTMLDivElement>(null);
    
    const x = useMotionValue(0.5);
    const y = useMotionValue(0.5);

    // Dynamic transform hooks with specific damping / stiffness for extreme fluidity
    const rotateX = useSpring(useTransform(y, [0, 1], [6, -6]), { damping: 25, stiffness: 120 });
    const rotateY = useSpring(useTransform(x, [0, 1], [-6, 6]), { damping: 25, stiffness: 120 });
    const glareX = useSpring(useTransform(x, [0, 1], [0, 100]), { damping: 25, stiffness: 120 });
    const glareY = useSpring(useTransform(y, [0, 1], [0, 100]), { damping: 25, stiffness: 120 });
    const glareOpacity = useSpring(useTransform(x, [0, 1], [0, 0.15]), { damping: 25, stiffness: 120 });

    const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
        if (isTouchDevice || !cardRef.current) return;
        const rect = cardRef.current.getBoundingClientRect();
        x.set((e.clientX - rect.left) / rect.width);
        y.set((e.clientY - rect.top) / rect.height);
    };

    const handleMouseLeave = () => {
        x.set(0.5);
        y.set(0.5);
    };

    return (
        <motion.div
            ref={cardRef}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            style={{ 
                rotateX, 
                rotateY, 
                transformStyle: 'preserve-3d',
                perspective: '1000px'
            }}
            className="aspect-[16/10] sm:aspect-[4/3] lg:aspect-square bg-surface-dark rounded-[2rem] relative overflow-hidden group shadow-[0_0_50px_rgba(0,0,0,0.6)] flex items-center justify-center p-2.5 sm:p-6 lg:p-8 card-hover-trigger transition-all duration-700 border border-border-dark ring-1 ring-white/5"
        >
            {/* 3D Reflective Glare Overlay */}
            <motion.div
                style={{
                    background: useTransform(
                        [glareX, glareY],
                        ([gx, gy]) => `radial-gradient(circle at ${gx}% ${gy}%, rgba(255, 255, 255, 0.35) 0%, transparent 60%)`
                    ),
                    opacity: glareOpacity,
                }}
                className="absolute inset-0 pointer-events-none z-20"
            />

            <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-transparent via-primary/50 to-transparent z-10"></div>

            {/* Radial Highlights */}
            <div className="absolute -left-20 -top-20 w-[300px] h-[300px] bg-primary/20 rounded-full blur-[100px] pointer-events-none z-0"></div>
            <div className="absolute -right-20 -bottom-20 w-[300px] h-[300px] bg-primary/10 rounded-full blur-[100px] pointer-events-none z-0"></div>

            {children}
        </motion.div>
    );
}

export default function ProductDetailPage() {
    const params = useParams();
    const slug = params?.slug as string;
    const pdpAbVariant = useAbVariant('exp_pdp_buybox_cta');
    
    // Extract ID (everything before the first hyphen) or resolve by MPN/model code
    const rawIdPart = slug ? slug.split('-')[0] : null;
    const initialSeedProduct = useMemo(() => {
        if (!slug) return null;
        const parsedId = Number(rawIdPart);
        if (!isNaN(parsedId)) {
            const byId = INITIAL_CATALOG_PRODUCTS.find(p => p.id === parsedId);
            if (byId) return byId;
        }
        const cleanSlug = slug.toLowerCase().replace(/[^a-z0-9]/g, '');
        return INITIAL_CATALOG_PRODUCTS.find(p => {
            const mpn = (p.key_spec || '').toLowerCase().replace(/[^a-z0-9]/g, '');
            return mpn && (cleanSlug === mpn || cleanSlug.includes(mpn));
        }) || null;
    }, [slug, rawIdPart]);
    const id = initialSeedProduct ? String(initialSeedProduct.id) : rawIdPart;

    const [product, setProduct] = useState<Product | null>(initialSeedProduct);
    const [liveCatalog, setLiveCatalog] = useState<Product[]>(INITIAL_CATALOG_PRODUCTS);
    const [loading, setLoading] = useState(!initialSeedProduct);
    const [error, setError] = useState('');
    const { content } = useContent();

    const { items: cartItems, fulfillmentMode: cartFulfillmentMode, setFulfillmentMode: setCartFulfillmentMode, addToCart, openCart, syncInventory } = useCart();
    const [selectedImage, setSelectedImage] = useState<string | null>(null);
    const [isSpecModalOpen, setIsSpecModalOpen] = useState(false);
    const [isPurchaseBarSticky, setIsPurchaseBarSticky] = useState(false);
    const [pdpFulfillmentMode, setPdpFulfillmentModeState] = useState<'pickup' | 'delivery'>(cartFulfillmentMode || 'pickup');
    const [pdpQty, setPdpQty] = useState<number>(1);
    const [expressLoading, setExpressLoading] = useState(false);
    const [altExpressLoadingId, setAltExpressLoadingId] = useState<number | null>(null);
    const [expressError, setExpressError] = useState('');
    const [showTopHoldDrawer, setShowTopHoldDrawer] = useState(false);
    const [showPdpHoldDrawer, setShowPdpHoldDrawer] = useState(false);
    const [pdpHoldMode, setPdpHoldMode] = useState<'pickup' | 'install'>('pickup');

    const setPdpFulfillmentMode = (mode: 'pickup' | 'delivery') => {
        const clean = mode === 'delivery' ? 'delivery' : 'pickup';
        setPdpFulfillmentModeState(clean);
        setCartFulfillmentMode(clean);
    };

    useEffect(() => {
        if (cartFulfillmentMode === 'delivery' || cartFulfillmentMode === 'pickup') {
            setPdpFulfillmentModeState(cartFulfillmentMode);
        }
    }, [cartFulfillmentMode]);

    useEffect(() => {
        if (typeof window === 'undefined') return;
        const onPageShow = () => {
            setExpressLoading(false);
            setAltExpressLoadingId(null);
        };
        window.addEventListener('pageshow', onPageShow);
        return () => window.removeEventListener('pageshow', onPageShow);
    }, []);
    
    const [mounted, setMounted] = useState(false);
    const [isTouchDevice, setIsTouchDevice] = useState(false);

    useEffect(() => {
        setMounted(true);
        setIsTouchDevice(
            'ontouchstart' in window || 
            navigator.maxTouchPoints > 0 || 
            window.matchMedia('(pointer: coarse)').matches
        );
    }, []);

    useEffect(() => {
        if (typeof window === 'undefined' || loading) return;
        const topEl = document.getElementById('pdp-top-cta-actions') || document.getElementById('pdp-top-buybox');
        const bottomEl = document.getElementById('product-purchase-section');
        if (!topEl && !bottomEl) return;

        let topVisible = Boolean(topEl);
        let bottomVisible = false;
        const observer = new IntersectionObserver(
            (entries) => {
                for (const entry of entries) {
                    if (entry.target.id === 'pdp-top-cta-actions' || entry.target.id === 'pdp-top-buybox') {
                        topVisible = entry.isIntersecting;
                    } else if (entry.target.id === 'product-purchase-section') {
                        bottomVisible = entry.isIntersecting;
                    }
                }
                setIsPurchaseBarSticky(!topVisible && !bottomVisible);
            },
            { threshold: 0.15 }
        );
        if (topEl) observer.observe(topEl);
        if (bottomEl) observer.observe(bottomEl);
        return () => observer.disconnect();
    }, [loading, product?.id]);

    useEffect(() => {
        if (typeof window === 'undefined') return;
        const handleOpenPdpCallback = (ev: Event) => {
            const detail = (
                ev as CustomEvent<{ mode?: 'pickup' | 'install'; service?: string; notes?: string; city?: string }>
            ).detail;
            setPdpHoldMode(detail?.mode === 'pickup' ? 'pickup' : 'install');
            setShowTopHoldDrawer(true);
            window.setTimeout(() => {
                if (detail?.service || detail?.notes || detail?.city) {
                    window.dispatchEvent(
                        new CustomEvent('ahac:prefill-estimate', {
                            detail: {
                                service: detail.service,
                                notes: detail.notes,
                                city: detail.city,
                            },
                        })
                    );
                }
                const topCb =
                    document.getElementById('pdp-top-callback') ||
                    document.getElementById('pdp-buybox-callback') ||
                    document.getElementById('quick-estimate');
                topCb?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                window.setTimeout(() => {
                    topCb
                        ?.querySelector<HTMLInputElement>('input[name="name"], input[name="full_name"]')
                        ?.focus({ preventScroll: true });
                }, 260);
            }, 70);
        };
        window.addEventListener('ahac:open-pdp-callback', handleOpenPdpCallback);
        return () => window.removeEventListener('ahac:open-pdp-callback', handleOpenPdpCallback);
    }, []);

    const viewedProductIdRef = useRef<number | null>(null);

    useEffect(() => {
        async function fetchProduct() {
            if (!id) return;
            try {
                const apiUrl = '/api/v1';
                const timestamp = new Date().getTime();
                const res = await fetch(`${apiUrl}/products?_t=${timestamp}`, {
                    cache: 'no-store',
                    headers: {
                        'Pragma': 'no-cache',
                        'Cache-Control': 'no-cache'
                    }
                });

                if (!res.ok) throw new Error('Catalog fetch failed');
                const rawAll: Product[] = await res.json();
                if (!Array.isArray(rawAll) || rawAll.length === 0) throw new Error('Empty catalog');
                const all: Product[] = rawAll.map((item) => ({
                    ...item,
                    stock: resolveSellableStock(item as any, Number(item.stock || 0)),
                }));
                setLiveCatalog(all);

                const data = all.find((p) => Number(p.id) === Number(id));
                if (!data) throw new Error('Product not found');
                setProduct(data);

                // GA4 + Google Tag + GTM E-Commerce view_item push
                if (typeof window !== 'undefined' && viewedProductIdRef.current !== Number(data.id)) {
                    viewedProductIdRef.current = Number(data.id);
                    const activePrice =
                        isCampaignActiveChecker() && data.promo_price && data.promo_price > 0 && data.promo_price < data.price
                            ? data.promo_price
                            : data.price;
                    trackEcommerceEvent('view_item', {
                        currency: 'USD',
                        value: activePrice,
                        items: [buildGa4EcommerceItem(data, 1, 0, activePrice)],
                    });
                }
            } catch (err) {
                console.error("Product Fetch Error:", err);
                if (!initialSeedProduct) {
                    setError('Unable to load product details.');
                } else if (typeof window !== 'undefined' && viewedProductIdRef.current !== Number(initialSeedProduct.id)) {
                    viewedProductIdRef.current = Number(initialSeedProduct.id);
                    const activePrice =
                        isCampaignActiveChecker() &&
                        initialSeedProduct.promo_price &&
                        initialSeedProduct.promo_price > 0 &&
                        initialSeedProduct.promo_price < initialSeedProduct.price
                            ? initialSeedProduct.promo_price
                            : initialSeedProduct.price;
                    trackEcommerceEvent('view_item', {
                        currency: 'USD',
                        value: activePrice,
                        items: [buildGa4EcommerceItem(initialSeedProduct, 1, 0, activePrice)],
                    });
                }
            } finally {
                setLoading(false);
            }
        }
        fetchProduct();
    }, [id, initialSeedProduct]);

    // Format product images fallback replacing SVG with WebP to keep payloads ultra light
    const productImages = useMemo(() => {
        if (!product) return [];
        const gallery = getProductImages(product.id);
        if (gallery.length > 0) {
            return gallery.map(img => img.endsWith('.svg') ? img.replace('.svg', '.webp') : img);
        }
        if (product.image_url) {
            return [product.image_url.endsWith('.svg') ? product.image_url.replace('.svg', '.webp') : product.image_url];
        }
        return [];
    }, [product]);

    const baseSpecs = product ? getProductSpecs(product.id) : null;
    const specs = useMemo(() => {
        if (!baseSpecs || !product) return null;
        const rawShipWeight = baseSpecs.shippingWeight || product.shipping_weight || '96 lbs';
        const formattedShipWeight = rawShipWeight.toLowerCase().includes('lb') ? rawShipWeight : `${rawShipWeight} lbs`;
        return {
            ...baseSpecs,
            btu: product.btu ? `${product.btu.toLocaleString()} BTU` : baseSpecs.btu,
            coolingArea: product.coverage || baseSpecs.coolingArea,
            coolingAreaAham: product.coverage_aham || baseSpecs.coolingAreaAham || 'Up to 550 sq. ft.',
            coolingAreaOahu: product.coverage_oahu || baseSpecs.coolingAreaOahu || '250–380 sq. ft.',
            sizingNotes: baseSpecs.sizingNotes || product.sizing_notes,
            minWindowHeight: product.min_window_height || baseSpecs.windowFit?.minHeight || '16.0"',
            minWindowWidth: product.min_window_width || baseSpecs.windowFit?.minWidth || '27"',
            maxWindowWidth: product.max_window_width || baseSpecs.windowFit?.maxWidth || '39"',
            chassisType: baseSpecs.chassisType || product.chassis_type || 'Slide In-Out',
            shippingWeight: formattedShipWeight,
            ceerRating: product.ceer_rating || baseSpecs.ceerRating || '15.0',
            dryAirFlowCfm: product.dry_air_flow_cfm || baseSpecs.dryAirFlowCfm,
            plugType: baseSpecs.plugType || (product.voltage?.includes('230V') ? 'NEMA 6-20P (208/230V)' : 'NEMA 5-15P (Standard 115V)'),
            eer: baseSpecs.eer || product.performance_specs,
            voltage: baseSpecs.voltage || product.voltage,
            soundProfile: baseSpecs.soundProfile || product.noise_level,
            keyFeature: baseSpecs.keyFeature || product.key_spec,
            warranty: baseSpecs.warranty || product.warranty || '1 YEAR LIMITED'
        };
    }, [baseSpecs, product]);

    const [mediaView, setMediaView] = useState<'photos' | 'cutaway' | 'specs'>('photos');
    const [isSizingExplainerOpen, setIsSizingExplainerOpen] = useState(false);
    const [isCaliperLightboxOpen, setIsCaliperLightboxOpen] = useState(false);
    const [isMobilePdfZoomed, setIsMobilePdfZoomed] = useState(false);
    const mobilePdfScrollRef = useRef<HTMLDivElement>(null);

    // High-Resolution 3D Spatial Window Fit Cutaway Mapping (Bespoke Model-Matched Assets)
    const cutawayImageMap: { [key: number]: string } = {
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
        16: '/assets/window-unit-images/3d-fit/product_16_fit_cutaway.webp'
    };
    const cutawayImageUrl = product ? (cutawayImageMap[product.id] || `/assets/window-unit-images/3d-fit/product_${product.id}_fit_cutaway.webp`) : null;

    // Set initial image
    useEffect(() => {
        if (productImages.length > 0 && !selectedImage) {
            setSelectedImage(productImages[0]);
        }
    }, [productImages, selectedImage]);

    // Spec Sheet Mapping (All 16 Catalog Products — %2B encoded for Meta AI & plain-text link safety)
    const specSheetMap: { [key: number]: string } = {
        1: '/assets/specsheets/lg-dual-inverter%2Bwifi/LW6023IVSM_spec_sheet-1.pdf',
        2: '/assets/specsheets/lg-dual-inverter%2Bwifi/LW8022IVSM-Spec-Sheet.pdf',
        3: '/assets/specsheets/lg-dual-inverter%2Bwifi/LW1022IVSM-Spec-Sheet.pdf',
        4: '/assets/specsheets/lg-dual-inverter%2Bwifi/LW1222IVSM-Spec-Sheet.pdf',
        5: '/assets/specsheets/lg-dual-inverter%2Bwifi/LW1522FVSM-Spec-Sheet.pdf',
        6: '/assets/specsheets/lg-dual-inverter%2Bwifi/LW1822IVSM-Spec-Sheet-1.pdf',
        7: '/assets/specsheets/lg-dual-inverter%2Bwifi/LW2422IVSM-Spec-Sheet-1.pdf',
        8: '/assets/specsheets/lg-universal-fit%2Bwifi/LW8023HRSM_spec_sheet.pdf',
        9: '/assets/specsheets/lg-universal-fit%2Bwifi/LW1823HRSM_spec_sheet.pdf',
        10: '/assets/specsheets/lg-universal-fit%2Bwifi/LW2423HRSM_spec_sheet.pdf',
        11: '/assets/specsheets/lg-base/LW8024RD-Spec-Sheet.pdf',
        12: '/assets/specsheets/lg-base/LW1217ERSM1-Spec-Sheet.pdf',
        13: '/assets/specsheets/ge/GE-AJCQ08AWJ-spec-sheet.pdf',
        14: '/assets/specsheets/ge/GE-AJCQ10AWJ-spec-sheet.pdf',
        15: '/assets/specsheets/ge/GE-AJCQ12AXXWA-spec-sheet.pdf',
        16: '/assets/specsheets/ge/GE-RAB26A-spec-sheet.pdf',
    };

    const specSheetPageCountMap: { [key: number]: number } = {
        1: 1,
        2: 1,
        3: 1,
        4: 1,
        5: 1,
        6: 1,
        7: 1,
        8: 1,
        9: 1,
        10: 1,
        11: 1,
        12: 1,
        13: 3,
        14: 3,
        15: 20,
        16: 2,
    };

    const specSheetUrl = product ? specSheetMap[product.id] : null;
    const specSheetPageCount = product ? (specSheetPageCountMap[product.id] || 1) : 1;

    if (loading) return <ProductPageSkeleton />;

    if (error || !product) return (
        <div className="min-h-screen bg-background-dark text-white pt-32 pb-20 px-4 flex items-center justify-center">
            <div className="text-center space-y-6 flex flex-col items-center">
                <div className="w-24 h-24 rounded-full bg-red-500/10 flex items-center justify-center border border-red-500/20 shadow-[0_0_30px_rgba(239,68,68,0.2)]">
                    <AlertCircle className="size-12 text-red-500" aria-hidden="true" />
                </div>
                <div>
                    <h1 className="text-3xl font-header font-bold uppercase mb-2">Product Not Found</h1>
                    <p className="text-slate-400 max-w-md font-sans">The product you are looking for is currently unavailable or has been moved.</p>
                </div>
                <Link href="/shop" className="px-8 py-3 bg-white/5 border border-white/10 hover:bg-white/10 rounded text-white font-bold uppercase tracking-widest text-xs transition-all font-header">Return to Inventory</Link>
            </div>
        </div>
    );

    const isCampaignActive = mounted && isCampaignActiveChecker();
    const isPromo =
        isCampaignActive &&
        !!product &&
        !!product.promo_price &&
        product.promo_price > 0 &&
        product.promo_price < product.price;
    const isWallSleeve = product.subcategory === 'ge' || product.subcategory === 'casement';
    const activeUnitPrice = (isPromo && product.promo_price) ? product.promo_price : product.price;
    const isRebateEligible = product.subcategory === 'dual_inverter' || product.id === 15;
    const maxPdpSelectableQty = Math.min(10, Math.max(1, resolveSellableStock(product, Number(product.stock || 0))));
    const effectivePdpQty = Math.min(Math.max(1, pdpQty), maxPdpSelectableQty);
    const pdpEquipSubtotal = activeUnitPrice * effectivePdpQty;
    const pdpDeliveryFee = pdpFulfillmentMode === 'delivery' ? 50 : 0;
    const pdpTaxAmount = Math.round(((pdpEquipSubtotal + pdpDeliveryFee) * 0.04712) * 100) / 100;
    const pdpEstimatedTotal = Math.round(((pdpEquipSubtotal + pdpDeliveryFee) * 1.04712) * 100) / 100;

    const handlePdpExpressCheckout = async () => {
        if (expressLoading || !product || product.stock <= 0) return;
        setExpressLoading(true);
        setExpressError('');
        trackAbCtaClick('exp_pdp_buybox_cta', pdpAbVariant, 'pdp_express_pay');
        try {
            await startExpressPickupCheckout({
                product: {
                    ...product,
                    image_url: productImages[0] || product.image_url,
                },
                activePrice: activeUnitPrice,
                quantity: effectivePdpQty,
                cartItems,
                fulfillmentMode: pdpFulfillmentMode,
                cancelOrigin: '/checkout',
                syncInventory: () => {
                    syncInventory();
                    fetch(`/api/v1/products?_t=${Date.now()}`, { cache: 'no-store' })
                        .then((r) => (r.ok ? r.json() : null))
                        .then((rawAll: Product[] | null) => {
                            if (!Array.isArray(rawAll) || rawAll.length === 0) return;
                            const all = rawAll.map((item) => ({
                                ...item,
                                stock: resolveSellableStock(item as any, Number(item.stock || 0)),
                            }));
                            setLiveCatalog(all);
                            const fresh = all.find((p) => Number(p.id) === Number(id));
                            if (fresh) setProduct(fresh);
                        })
                        .catch(() => {});
                },
            });
        } catch (err: any) {
            setExpressError(err?.message || 'Express checkout connection failed. Please try again.');
            setExpressLoading(false);
        }
    };

    return (
        <div className="bg-background-dark min-h-screen selection:bg-primary/30 text-slate-100">
            <main className="pt-[88px] md:pt-[180px] pb-36 md:pb-16 px-4 md:px-8 max-w-6xl mx-auto text-center md:text-left">
                <nav aria-label="Breadcrumb" className="mb-2.5 flex flex-wrap items-center justify-center md:justify-start gap-1.5 text-[11px] font-mono text-slate-400">
                    <Link href="/" className="hover:text-cyan-400 transition-colors">Home</Link>
                    <span>/</span>
                    <Link href="/shop" className="hover:text-cyan-400 transition-colors">Shop Oahu ACs</Link>
                    <span>/</span>
                    <Link
                        href={
                            isWallSleeve
                                ? '/shop/ge-built-in-wall-ac-oahu'
                                : product.subcategory === 'dual_inverter'
                                  ? '/shop/lg-dual-inverter-guide'
                                  : product.subcategory === 'universal_fit'
                                    ? '/shop/lg-cool-and-heat-window-ac-hawaii'
                                    : '/shop/lg-standard-budget-window-ac-oahu'
                        }
                        className="text-cyan-400 hover:underline"
                    >
                        {isWallSleeve
                            ? '26" Thru-Wall Condo Fit'
                            : product.subcategory === 'dual_inverter'
                              ? 'LG Dual Inverter ($45 Rebate)'
                              : product.subcategory === 'universal_fit'
                                ? 'LG Cool + Heat'
                                : 'LG Standard 115V'}
                    </Link>
                </nav>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 lg:gap-12 items-start">
                    {/* Visual Anchor & 3D Spatial Center */}
                    <div className="space-y-2.5 md:space-y-4 md:sticky md:top-[184px]">
                        {/* Media View Tab Switcher */}
                        <div className="flex items-center gap-1.5 p-1 bg-surface-dark/90 border border-border-dark rounded-xl text-xs font-header font-bold uppercase tracking-wider shadow-md">
                            <button
                                onClick={() => setMediaView('photos')}
                                className={cn(
                                    "flex-1 min-h-[40px] py-2 px-3 rounded-lg flex items-center justify-center gap-1.5 transition-all text-[11px]",
                                    mediaView === 'photos'
                                        ? "bg-primary text-slate-950 font-black shadow-md shadow-primary/20"
                                        : "text-slate-400 hover:text-white"
                                )}
                            >
                                <span>📷 Studio Photos</span>
                            </button>
                            <button
                                onClick={() => setMediaView('cutaway')}
                                className={cn(
                                    "flex-1 min-h-[40px] py-2 px-3 rounded-lg flex items-center justify-center gap-1.5 transition-all text-[11px]",
                                    mediaView === 'cutaway'
                                        ? "bg-emerald-400 text-slate-950 font-black shadow-md shadow-emerald-500/20"
                                        : "text-slate-400 hover:text-white"
                                )}
                            >
                                <Ruler className="size-3.5" />
                                <span>{isWallSleeve ? '📐 3D Wall Sleeve Fit' : '📐 3D Window Fit'}</span>
                            </button>
                            {specSheetUrl && (
                                <button
                                    onClick={() => setIsSpecModalOpen(true)}
                                    className="flex-1 min-h-[40px] py-2 px-3 rounded-lg flex items-center justify-center gap-1.5 text-slate-400 hover:text-white transition-all text-[11px]"
                                >
                                    <FileText className="size-3.5" />
                                    <span>Specs PDF</span>
                                </button>
                            )}
                        </div>

                        {/* Interactive Main Visual Display */}
                        <TiltCard isPromo={isPromo} isTouchDevice={isTouchDevice}>
                            {mediaView === 'cutaway' && cutawayImageUrl ? (
                                <div 
                                    onClick={() => setIsCaliperLightboxOpen(true)}
                                    className="relative w-full h-full z-10 flex flex-col items-center justify-center cursor-zoom-in group/cutaway"
                                >
                                    <div className="relative w-full h-full">
                                        <Image
                                            src={cutawayImageUrl}
                                            alt={`${product.name} 3D Spatial Fit`}
                                            fill
                                            sizes="(max-width: 1024px) 92vw, 480px"
                                            quality={78}
                                            className="object-contain drop-shadow-[0_40px_80px_rgba(0,0,0,0.9)] transition-all duration-700 group-hover/cutaway:scale-105"
                                            priority
                                            fetchPriority="high"
                                            unoptimized={cutawayImageUrl.endsWith('.svg')}
                                        />
                                    </div>
                                    <div className="absolute top-2 left-2 z-20 px-2.5 py-1 rounded-md bg-cyan-500/90 text-slate-950 text-[9px] font-header font-black uppercase tracking-wider shadow-md">
                                        {isWallSleeve ? '3D Wall Sleeve Spatial Fit' : '3D Architectural Spatial Fit'}
                                    </div>
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                             e.stopPropagation();
                                             setIsCaliperLightboxOpen(true);
                                        }}
                                        className="absolute top-2 right-2 z-30 px-2 py-1 rounded-md bg-black/80 hover:bg-black text-cyan-300 hover:text-white border border-white/20 text-[9px] font-header font-bold uppercase tracking-wider flex items-center gap-1 transition-all shadow-md active:scale-95"
                                        title="Expand Fullscreen 3D Calipers & Geometry"
                                    >
                                        <Maximize2 className="size-3" />
                                        <span>Expand Calipers</span>
                                    </button>
                                    <div className="absolute bottom-2 right-2 z-20 px-2.5 py-1 rounded-md bg-slate-950/85 border border-emerald-500/30 text-emerald-300 text-[9px] font-mono font-bold shadow-md">
                                        {isWallSleeve
                                            ? `Fits 26" Wall Sleeve (${specs?.minWindowHeight || '15.8"'} H × 26" W)`
                                            : `Min Opening: ${specs?.minWindowHeight || '16.0"'} H`}
                                    </div>
                                </div>
                            ) : selectedImage ? (
                                <div className="relative w-full h-full z-10">
                                    <Image
                                        src={selectedImage}
                                        alt={`${product.name}${PRODUCT_IDENTIFIERS[product.id]?.mpn && !product.name.toUpperCase().includes(PRODUCT_IDENTIFIERS[product.id].mpn.toUpperCase()) ? ` (${PRODUCT_IDENTIFIERS[product.id].mpn})` : ''} — In-Stock Waipahu, Oahu`}
                                        fill
                                        sizes="(max-width: 1024px) 92vw, 480px"
                                        quality={78}
                                        className="object-contain drop-shadow-[0_50px_100px_rgba(0,0,0,0.8)] transition-all duration-1000 group-hover:scale-105"
                                        priority
                                        fetchPriority="high"
                                        unoptimized={selectedImage.endsWith('.svg')}
                                    />
                                </div>
                            ) : (
                                <Snowflake className="size-36 text-white/5 z-10" />
                            )}
                        </TiltCard>

                        {/* Mode-Dependent Sub-Bar */}
                        {mediaView === 'cutaway' ? (
                            <div className="space-y-3">
                                {specs && (
                                    <SpatialCaliperHUD
                                        productId={product.id}
                                        specs={{
                                            modelName: product.name,
                                            btu: specs.btu,
                                            minWindowHeight: specs.minWindowHeight,
                                            minWindowWidth: specs.minWindowWidth,
                                            maxWindowWidth: specs.maxWindowWidth,
                                            chassisType: specs.chassisType,
                                            dimensions: specs.dimensions || product.dimensions || '',
                                            weight: specs.shippingWeight || product.weight || '85',
                                            voltage: specs.voltage || product.voltage || '115V',
                                            plugType: specs.plugType,
                                            coverageAham: specs.coolingAreaAham,
                                            coverageOahu: specs.coolingAreaOahu,
                                            noiseLevel: specs.soundProfile,
                                            isWallSleeve,
                                            isRebateEligible
                                        }}
                                        onExpand={() => setIsCaliperLightboxOpen(true)}
                                    />
                                )}
                            </div>
                        ) : productImages.length > 1 && (
                            <div 
                                className="flex gap-2 pb-1 overflow-x-auto justify-start md:justify-start [&::-webkit-scrollbar]:h-1 [&::-webkit-scrollbar-track]:bg-white/5 [&::-webkit-scrollbar-thumb]:bg-primary/50 [&::-webkit-scrollbar-thumb]:rounded-full hover:[&::-webkit-scrollbar-thumb]:bg-primary"
                                style={{ WebkitOverflowScrolling: 'touch' }}
                            >
                                {productImages.map((img, idx) => (
                                    <button
                                        key={idx}
                                        onClick={() => setSelectedImage(img)}
                                        className={cn(
                                            "relative w-10 h-10 md:w-16 md:h-16 rounded-lg overflow-hidden border transition-all shrink-0",
                                            selectedImage === img ? "border-primary ring-2 ring-primary/20 shadow-lg shadow-primary/20" : "border-white/10 hover:border-white/30 grayscale hover:grayscale-0"
                                        )}
                                    >
                                        <Image
                                            src={img}
                                            alt={`${product.name}${PRODUCT_IDENTIFIERS[product.id]?.mpn && !product.name.toUpperCase().includes(PRODUCT_IDENTIFIERS[product.id].mpn.toUpperCase()) ? ` (${PRODUCT_IDENTIFIERS[product.id].mpn})` : ''} — View ${idx + 1} (Waipahu Oahu Warehouse)`}
                                            width={64}
                                            height={64}
                                            quality={70}
                                            className="object-cover w-full h-full"
                                            unoptimized={img.endsWith('.svg')}
                                        />
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Technical Command Center */}
                    <div className="space-y-6 md:space-y-8">
                        <div className="space-y-2.5">
                            {/* Category + Stock Badge + Above-the-Fold 4.9★ Social Proof Anchor */}
                            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
                                <span className="px-2.5 py-1 bg-primary/10 border border-primary/20 rounded-md text-primary text-[8px] font-header font-black uppercase tracking-[0.3em] shadow-[0_0_30px_rgba(0,174,239,0.1)]">
                                    {product.id === 16 ? '26" STRUCTURAL WALL SLEEVE' : isWallSleeve ? 'BUILT-IN WALL SLEEVE AC' : product.category.replace('_', ' ')}
                                </span>
                                <StockBadge stock={product.stock} />
                                <a
                                    href="#pdp-verified-reviews"
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/10 hover:bg-amber-500/20 border border-amber-400/30 text-[11px] font-mono font-bold text-amber-300 transition-colors"
                                >
                                    <span>★★★★★ 4.9</span>
                                    <span className="text-slate-300 font-normal">(142 Oahu Reviews)</span>
                                </a>
                            </div>

                            <h1 className="text-xl sm:text-2xl md:text-3xl lg:text-4xl font-header font-black uppercase leading-[0.98] tracking-tighter text-white drop-shadow-[0_0_30px_rgba(255,255,255,0.1)]">
                                {PRODUCT_IDENTIFIERS[product.id]?.mpn && !product.name.toUpperCase().includes(PRODUCT_IDENTIFIERS[product.id].mpn.toUpperCase())
                                    ? `${product.name} (${PRODUCT_IDENTIFIERS[product.id].mpn})`
                                    : product.name}
                            </h1>

                            <div className="flex flex-wrap items-baseline gap-2.5 pt-0.5 justify-center md:justify-start">
                                {isPromo ? (
                                    <div className="flex flex-col items-center md:items-start gap-1.5 font-header">
                                        <div className="flex items-baseline gap-2.5 justify-center md:justify-start">
                                            <span className="text-sm md:text-base text-slate-400 line-through decoration-red-500 decoration-[1.5px] font-medium">
                                                ${product.price.toLocaleString()}
                                            </span>
                                            <span className="text-3xl md:text-4xl font-black text-cyan-400 tracking-tighter drop-shadow-[0_0_15px_rgba(34,211,238,0.35)] animate-pulse-slow">
                                                ${product.promo_price.toLocaleString()}
                                            </span>
                                        </div>
                                        <span className="text-[9px] font-black uppercase tracking-widest text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 rounded-full shadow-inner animate-pulse-slow">
                                            SAVE ${(product.price - product.promo_price).toLocaleString()}
                                        </span>
                                    </div>
                                ) : (
                                    <span className="text-2xl md:text-3xl font-header font-black text-primary tracking-tight">
                                        ${product.price.toLocaleString()}
                                    </span>
                                )}
                                {isRebateEligible && (
                                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-[11px] font-mono font-bold text-emerald-300">
                                        ${Math.max(0, activeUnitPrice - 45).toLocaleString()} Net after $45 HI Energy Rebate
                                    </span>
                                )}
                            </div>

                            {/* HECO Island Electricity Savings / Structural Callout */}
                            <div className="flex items-center gap-2 px-2.5 py-1 sm:px-3 sm:py-1.5 bg-emerald-950/40 border border-emerald-500/30 rounded-lg text-emerald-300 text-[11px] sm:text-xs font-sans w-fit mx-auto md:mx-0 shadow-sm">
                                <Zap className="size-3.5 text-amber-400 shrink-0 animate-pulse" />
                                {product.id === 16 ? (
                                    <span>Heavy-gauge galvanized steel <strong className="text-white font-bold">26&quot; wall sleeve</strong> • Includes RAG13A aluminum grille</span>
                                ) : (product.subcategory === 'dual_inverter' || product.id === 15) ? (
                                    <span>Inverter efficiency saves up to <strong className="text-white font-bold">$424/year</strong> under HECO ~44.2¢/kWh rates</span>
                                ) : (
                                    <span>High-efficiency <strong className="text-white font-bold">R32 cooling</strong> calibrated for Oahu residential circuits</span>
                                )}
                            </div>

                            {/* Above-the-Fold Quick-Buy CTA Card (Mobile, Tablet & Desktop Frame-1 Waipahu Pickup & Express Pay) */}
                            <div id="pdp-top-buybox" className="pt-1.5 max-w-xl mx-auto md:mx-0 w-full">
                                {product.stock > 0 ? (
                                    <div className="rounded-2xl bg-slate-900/95 border border-emerald-500/30 p-3 sm:p-3.5 space-y-2.5 shadow-lg text-left">
                                        <div className="grid grid-cols-2 gap-1.5">
                                            <button
                                                type="button"
                                                onClick={() => setPdpFulfillmentMode('pickup')}
                                                className={cn(
                                                    "px-2.5 py-2 rounded-xl border text-[11px] font-header font-black uppercase flex items-center justify-center gap-1.5 transition-all",
                                                    pdpFulfillmentMode === 'pickup'
                                                        ? "bg-emerald-500/15 border-emerald-400 text-white"
                                                        : "bg-slate-950/70 border-white/10 text-slate-400 hover:text-white"
                                                )}
                                            >
                                                <Warehouse className="size-3.5 text-emerald-400 shrink-0" />
                                                <span>Free Waipahu Pickup ($0)</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setPdpFulfillmentMode('delivery')}
                                                className={cn(
                                                    "px-2.5 py-2 rounded-xl border text-[11px] font-header font-black uppercase flex items-center justify-center gap-1.5 transition-all",
                                                    pdpFulfillmentMode === 'delivery'
                                                        ? "bg-cyan-500/15 border-cyan-400 text-white"
                                                        : "bg-slate-950/70 border-white/10 text-slate-400 hover:text-white"
                                                )}
                                            >
                                                <Truck className="size-3.5 text-cyan-400 shrink-0" />
                                                <span>Oahu Delivery ($50)</span>
                                            </button>
                                        </div>
                                        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-slate-950/75 border border-white/10 text-[11px]">
                                            <span className="font-mono text-slate-300">
                                                Qty {product.stock <= 6 ? <strong className="text-amber-300">({product.stock === 1 ? 'Only 1 Left in Waipahu' : `Only ${product.stock} Left in Waipahu`})</strong> : <span className="text-emerald-400">({product.stock} In Stock)</span>}
                                            </span>
                                            <div className="flex items-center gap-1 rounded-lg bg-slate-900 border border-white/15 px-1 py-0.5">
                                                <button
                                                    type="button"
                                                    onClick={() => setPdpQty((q) => Math.max(1, q - 1))}
                                                    disabled={effectivePdpQty <= 1}
                                                    className="size-6 flex items-center justify-center rounded text-white hover:bg-white/10 disabled:opacity-30 font-mono font-bold text-sm"
                                                    aria-label="Decrease quantity"
                                                >
                                                    -
                                                </button>
                                                <span className="font-mono text-xs font-black text-white min-w-[1.4rem] text-center">{effectivePdpQty}</span>
                                                <button
                                                    type="button"
                                                    onClick={() => setPdpQty((q) => Math.min(maxPdpSelectableQty, q + 1))}
                                                    disabled={effectivePdpQty >= maxPdpSelectableQty}
                                                    className="size-6 flex items-center justify-center rounded text-white hover:bg-white/10 disabled:opacity-30 font-mono font-bold text-sm"
                                                    aria-label="Increase quantity"
                                                >
                                                    +
                                                </button>
                                            </div>
                                        </div>
                                        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 px-1 text-[10px] font-mono text-slate-400">
                                            <span>
                                                Est. Total: <strong className="text-white">${pdpEstimatedTotal.toFixed(2)}</strong> incl. 4.712% HI GET{pdpFulfillmentMode === 'delivery' ? ' + $50 Delivery' : ' • $0 Waipahu Pickup'}
                                            </span>
                                            {effectivePdpQty >= 2 && pdpFulfillmentMode === 'delivery' && (
                                                <span className="text-cyan-300 font-bold">
                                                    1 Flat $50 Oahu Delivery Fee Covers All {effectivePdpQty} Units
                                                </span>
                                            )}
                                        </div>
                                        {effectivePdpQty >= 2 && isRebateEligible && (
                                            <div className="px-2.5 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-[10px] font-mono font-bold text-emerald-300">
                                                ${45 * effectivePdpQty} Mail-In Rebate ($45 &times; {effectivePdpQty} Units) &bull; ${(activeUnitPrice * effectivePdpQty - 45 * effectivePdpQty).toLocaleString()} Net Equipment
                                            </div>
                                        )}
                                        {expressError && (
                                            <div role="alert" className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-[11px] font-sans text-center">
                                                {expressError}{' '}
                                                <a href="tel:8084881111" className="underline font-bold text-white">
                                                    Call (808) 488-1111
                                                </a>
                                            </div>
                                        )}
                                        <div id="pdp-top-cta-actions" className="space-y-2">
                                            <button
                                                type="button"
                                                onClick={handlePdpExpressCheckout}
                                                disabled={expressLoading}
                                                className="w-full py-3 px-3 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-slate-950 font-header font-black uppercase tracking-wider text-xs rounded-xl shadow-md flex items-center justify-center gap-1.5 active:scale-[0.99] transition-all disabled:opacity-60"
                                            >
                                                {expressLoading ? (
                                                    <>
                                                        <Loader2 className="size-4 animate-spin" />
                                                        <span>Opening Secure Checkout...</span>
                                                    </>
                                                ) : (
                                                    <>
                                                        <Lock className="size-3.5 shrink-0" />
                                                        <span>
                                                            {pdpAbVariant === 'B'
                                                                ? `${pdpFulfillmentMode === 'delivery' ? 'Order $50 Oahu Delivery' : 'Order Waipahu Pickup ($0)'} ${effectivePdpQty > 1 ? `(${effectivePdpQty}) ` : ''}• $${pdpEstimatedTotal.toFixed(2)}`
                                                                : `Express Pay ${effectivePdpQty > 1 ? `(${effectivePdpQty} Units) ` : ''}• Apple Pay / Card ($${pdpEstimatedTotal.toFixed(2)})`}
                                                        </span>
                                                    </>
                                                )}
                                            </button>
                                            <div className="grid grid-cols-2 gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        addToCart(
                                                            {
                                                                ...product,
                                                                price: activeUnitPrice,
                                                                image_url: productImages[0] || product.image_url,
                                                            },
                                                            { quantity: effectivePdpQty, fulfillmentMode: pdpFulfillmentMode }
                                                        );
                                                    }}
                                                    className="py-2.5 px-3 bg-primary/20 hover:bg-primary/30 border border-primary/50 text-white font-header font-black uppercase tracking-wider text-[11px] rounded-xl flex items-center justify-center gap-1.5 active:scale-[0.99] transition-colors"
                                                >
                                                    <ShoppingCart className="size-3.5 text-cyan-300 shrink-0" />
                                                    <span>Add {effectivePdpQty > 1 ? `${effectivePdpQty} ` : ''}to Cart</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        trackAbCtaClick('exp_pdp_buybox_cta', pdpAbVariant, 'pdp_hold_callback');
                                                        setPdpHoldMode((prev) => (showTopHoldDrawer ? prev : 'install'));
                                                        setShowTopHoldDrawer((prev) => !prev);
                                                        if (typeof window !== 'undefined' && !showTopHoldDrawer) {
                                                            window.setTimeout(() => {
                                                                const el = document.getElementById('pdp-top-callback');
                                                                el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                                                                window.setTimeout(() => {
                                                                    el?.querySelector<HTMLInputElement>('input[name="name"], input[name="full_name"]')?.focus({ preventScroll: true });
                                                                }, 220);
                                                            }, 60);
                                                        }
                                                    }}
                                                    className="py-2.5 px-3 bg-slate-950 hover:bg-slate-900 border border-cyan-500/35 text-cyan-300 font-header font-bold uppercase tracking-wider text-[11px] rounded-xl flex items-center justify-center gap-1 transition-colors"
                                                >
                                                    <span>
                                                        {showTopHoldDrawer
                                                            ? 'Hide Quote Form'
                                                            : pdpAbVariant === 'B'
                                                                ? 'Hold Unit ($0) / Fit Check'
                                                                : 'Hold / $0 Install Est.'}
                                                    </span>
                                                </button>
                                            </div>
                                            <div className="text-[10px] font-mono text-center text-slate-300/90 tracking-tight pt-0.5">
                                                Apple Pay &bull; Google Pay &bull; US Cards &bull; 0% Upfront Fee for $0 Install Quote
                                            </div>
                                        </div>
                                        {product.subcategory === 'ge' && product.id >= 13 && product.id <= 15 && (
                                            <div className="rounded-xl bg-cyan-950/45 border border-cyan-500/35 p-2.5 space-y-2 text-[11px] leading-snug">
                                                <div className="text-cyan-100">
                                                    <strong className="text-white">Condo 26&quot; Wall-Sleeve Fit:</strong> Fits standard 26&quot; &times; 15.6&quot; GE, Fedders, Friedrich &amp; Emerson sleeves. Unsure if yours matches? Hold this unit <strong className="text-emerald-300">$0 upfront</strong> for a free 2-min fit callback before paying.
                                                </div>
                                                <div className="flex flex-wrap gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            trackAbCtaClick('exp_pdp_buybox_cta', pdpAbVariant, 'ge_sleeve_fit_hold');
                                                            setPdpHoldMode('install');
                                                            setShowTopHoldDrawer(true);
                                                            if (typeof window !== 'undefined') {
                                                                window.setTimeout(() => {
                                                                    const el = document.getElementById('pdp-top-callback');
                                                                    el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                                                                    window.setTimeout(() => {
                                                                        el?.querySelector<HTMLInputElement>('input[name="name"], input[name="full_name"]')?.focus({ preventScroll: true });
                                                                    }, 220);
                                                                }, 60);
                                                            }
                                                        }}
                                                        className="flex-1 min-w-[160px] py-1.5 px-2.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/45 text-cyan-200 font-header font-bold uppercase text-[10px] tracking-wider transition-colors"
                                                    >
                                                        Hold $0 for Sleeve Fit Check
                                                    </button>
                                                    {(() => {
                                                        const sleeveUnit = liveCatalog.find((p) => p.id === 16) || INITIAL_CATALOG_PRODUCTS.find((p) => p.id === 16);
                                                        if (!sleeveUnit || resolveSellableStock(sleeveUnit, Number(sleeveUnit.stock || 0)) <= 0) {
                                                            return null;
                                                        }
                                                        const sleevePrice =
                                                            isCampaignActiveChecker() && sleeveUnit.promo_price && sleeveUnit.promo_price > 0 && sleeveUnit.promo_price < sleeveUnit.price
                                                                ? sleeveUnit.promo_price
                                                                : sleeveUnit.price;
                                                        return (
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    addToCart(
                                                                        {
                                                                            ...sleeveUnit,
                                                                            price: sleevePrice,
                                                                            image_url: getProductImages(16)[0] || sleeveUnit.image_url,
                                                                        },
                                                                        { quantity: 1, fulfillmentMode: pdpFulfillmentMode }
                                                                    );
                                                                    openCart();
                                                                }}
                                                                className="py-1.5 px-2.5 rounded-lg bg-slate-950 hover:bg-slate-900 border border-white/20 text-slate-200 hover:text-white font-mono text-[10px] font-bold transition-colors"
                                                            >
                                                                + Add GE RAB26A Sleeve (${sleevePrice.toLocaleString()})
                                                            </button>
                                                        );
                                                    })()}
                                                </div>
                                            </div>
                                        )}
                                        {pdpFulfillmentMode === 'pickup' ? (
                                            <div className="text-[11px] text-slate-300 bg-emerald-500/[0.07] border border-emerald-500/20 rounded-xl px-2.5 py-1.5 leading-snug">
                                                <strong className="text-emerald-300 font-bold">Door #203 Waipahu Fit:</strong>{' '}
                                                {product.id === 16
                                                    ? 'Fits compact SUV, hatchback, or sedan backseat • Free 5-min team loading'
                                                    : (product.btu || 0) <= 10000 && product.subcategory !== 'ge'
                                                        ? 'Fits standard sedan trunk/backseat or SUV • Free 5-min team loading'
                                                        : (product.btu || 0) <= 15000 && product.subcategory !== 'ge'
                                                            ? 'Fits compact SUV, hatchback, or sedan backseat • Free 5-min team loading'
                                                            : 'Fits SUV, minivan, or pickup bed (transport upright) • Free team loading'}
                                            </div>
                                        ) : (
                                            <div className="text-[11px] text-slate-300 bg-cyan-500/[0.07] border border-cyan-500/20 rounded-xl px-2.5 py-1.5 leading-snug">
                                                <strong className="text-cyan-300 font-bold">$50 Flat Residential Delivery (21 Oahu Towns):</strong>{' '}
                                                Honolulu, Waipahu, Kapolei, Ewa, Mililani, Pearl City, Kailua, Kaneohe &amp; Hawaii Kai (excludes Waikiki, Kahaluu, North Shore, Waianae &amp; Waimanalo — use $0 Pickup or $0 Install Est.).
                                            </div>
                                        )}
                                        <div className="text-[10px] text-slate-400 leading-snug px-1">
                                            <strong className="text-cyan-300">Need Installation Too?</strong> Tap{' '}
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setPdpHoldMode('install');
                                                    setShowTopHoldDrawer(true);
                                                }}
                                                className="text-cyan-300 underline font-bold hover:text-white"
                                            >
                                                Hold / $0 Install Est.
                                            </button>{' '}
                                            for jalousie, slider, or 26&quot; condo sleeve installation — or buy online now to lock Waipahu stock &amp; request $0 install on your receipt.
                                        </div>
                                        {showTopHoldDrawer && (
                                            <div className="pt-2 border-t border-white/10 space-y-2">
                                                <div className="grid grid-cols-2 gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => setPdpHoldMode('pickup')}
                                                        className={cn(
                                                            "py-1.5 px-2 rounded-lg text-[10px] font-header font-bold uppercase border transition-all",
                                                            pdpHoldMode === 'pickup'
                                                                ? "bg-emerald-500/20 border-emerald-400 text-emerald-300"
                                                                : "bg-slate-950 border-white/10 text-slate-400 hover:text-white"
                                                        )}
                                                    >
                                                        Hold for Waipahu Pickup ($0)
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setPdpHoldMode('install')}
                                                        className={cn(
                                                            "py-1.5 px-2 rounded-lg text-[10px] font-header font-bold uppercase border transition-all",
                                                            pdpHoldMode === 'install'
                                                                ? "bg-cyan-500/20 border-cyan-400 text-cyan-200"
                                                                : "bg-slate-950 border-white/10 text-slate-400 hover:text-white"
                                                        )}
                                                    >
                                                        Unit + Oahu Install ($0 Est.)
                                                    </button>
                                                </div>
                                                <div className="[&>section]:my-0 [&>section]:p-3.5">
                                                    <QuickEstimateCapture
                                                        id="pdp-top-callback"
                                                        compact
                                                        defaultCity={pdpHoldMode === 'pickup' ? 'Waipahu' : ''}
                                                        defaultService={
                                                            pdpHoldMode === 'pickup'
                                                                ? 'Waipahu Warehouse Pickup Inquiry'
                                                                : isWallSleeve
                                                                ? '26" Thru-The-Wall AC Replacement'
                                                                : 'Window AC Installation'
                                                        }
                                                        defaultNotes={
                                                            pdpHoldMode === 'pickup'
                                                                ? `Waipahu Pickup Hold (${effectivePdpQty}x) for ${product.name} ($${activeUnitPrice.toLocaleString()})`
                                                                : `Unit + Oahu Installation Quote (${effectivePdpQty}x) for ${product.name} ($${activeUnitPrice.toLocaleString()})`
                                                        }
                                                        heading={
                                                            pdpHoldMode === 'pickup'
                                                                ? `Hold ${product.name} ($0 Upfront)`
                                                                : `Request $0 Install Quote for ${product.name}`
                                                        }
                                                        subheading="By Appointment First • Leave your phone number and our Waipahu coordinator will call you back before any charge."
                                                        contextLabel={`PDP Top Buy-Box ${pdpHoldMode === 'pickup' ? 'Pickup Hold' : 'Install Quote'}: ${product.name}`}
                                                    />
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                ) : (
                                    <div className="rounded-2xl bg-emerald-950/35 border border-emerald-500/40 p-3 space-y-2 text-left">
                                        <div className="text-[10px] font-header font-black uppercase tracking-wider text-emerald-300 flex items-center justify-between">
                                            <span>⚡ Sold Out — In-Stock Oahu Options Ready Now:</span>
                                            <a
                                                href="#product-purchase-section"
                                                onClick={() => {
                                                    if (typeof window !== 'undefined') {
                                                        window.dispatchEvent(new CustomEvent('ahac:expand-preorder'));
                                                    }
                                                }}
                                                className="text-cyan-300 underline font-mono text-[9px]"
                                            >
                                                Waitlist ↓
                                            </a>
                                        </div>
                                        {expressError && (
                                            <div role="alert" className="p-2 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-[11px] font-sans">
                                                {expressError}{' '}
                                                <a href="tel:8084881111" className="underline font-bold text-white">
                                                    Call (808) 488-1111
                                                </a>
                                            </div>
                                        )}
                                        {product.id === 2 && (
                                            <div className="space-y-2">
                                                <div className="p-2 rounded-xl bg-cyan-500/10 border border-cyan-500/25 text-[11px] text-cyan-100 leading-snug">
                                                    <strong className="text-white">Oahu Bedroom Sizing Tip:</strong> Same 115V Plug &amp; 19.6&quot;W &times; 12.5&quot;H Cabinet — In-Stock Today in Waipahu. Variable-speed{' '}
                                                    <strong className="text-emerald-300">10,000 BTU LW1022IVSM ($650 / $605 Net after $45 Rebate)</strong> throttles down quietly to ~2,500 BTU (44 dB) with no short-cycling, or pick the{' '}
                                                    <strong className="text-white">$395 8k Standard</strong> / <strong className="text-white">$560 6k Quiet Inverter</strong> below.
                                                </div>
                                                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-950 border border-white/10 text-[10px] font-header font-black uppercase tracking-wider">
                                                    <button
                                                        type="button"
                                                        aria-pressed={pdpFulfillmentMode === 'pickup'}
                                                        onClick={() => setPdpFulfillmentMode('pickup')}
                                                        className={cn(
                                                            "py-1.5 px-2 rounded-lg transition-colors",
                                                            pdpFulfillmentMode === 'pickup' ? "bg-emerald-500 text-slate-950" : "text-slate-400 hover:text-white"
                                                        )}
                                                    >
                                                        Pickup $0
                                                    </button>
                                                    <button
                                                        type="button"
                                                        aria-pressed={pdpFulfillmentMode === 'delivery'}
                                                        onClick={() => setPdpFulfillmentMode('delivery')}
                                                        className={cn(
                                                            "py-1.5 px-2 rounded-lg transition-colors",
                                                            pdpFulfillmentMode === 'delivery' ? "bg-cyan-400 text-slate-950" : "text-slate-400 hover:text-white"
                                                        )}
                                                    >
                                                        +$50 Oahu Delivery
                                                    </button>
                                                </div>
                                            </div>
                                        )}
                                        <div className="space-y-1.5">
                                            {(isWallSleeve
                                                ? [15, 13, 14, 8, 9]
                                                : product.id === 2
                                                ? [1, 3, 11]
                                                : product.id === 10
                                                ? [7, 9, 6]
                                                : [1, 5, 3]
                                            )
                                                .filter((aid) => aid !== product.id)
                                                .map((aid) => liveCatalog.find((p) => p.id === aid) || INITIAL_CATALOG_PRODUCTS.find((p) => p.id === aid))
                                                .filter((p): p is Product => Boolean(p && p.stock > 0))
                                                .slice(0, product.id === 2 ? 3 : 2)
                                                .map((alt) => {
                                                    const altPrice =
                                                        isCampaignActiveChecker() && alt.promo_price && alt.promo_price > 0 && alt.promo_price < alt.price
                                                            ? alt.promo_price
                                                            : alt.price;
                                                    return (
                                                        <div key={alt.id} className="flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-950/90 border border-emerald-500/25">
                                                            <Link href={`/shop/${generateProductSlug(alt.id, alt.name)}`} className="min-w-0 flex-1">
                                                                <div className="text-[11px] font-header font-black text-white truncate">{alt.name}</div>
                                                                <div className="text-[10px] font-mono text-emerald-400">${altPrice.toLocaleString()} • {alt.stock} In Stock Waipahu</div>
                                                            </Link>
                                                            <button
                                                                type="button"
                                                                disabled={expressLoading || altExpressLoadingId !== null}
                                                                onClick={() => {
                                                                    setExpressError('');
                                                                    setAltExpressLoadingId(alt.id);
                                                                    startExpressPickupCheckout({
                                                                        product: alt,
                                                                        activePrice: altPrice,
                                                                        cartItems,
                                                                        fulfillmentMode: pdpFulfillmentMode,
                                                                        syncInventory,
                                                                    }).catch((err: any) => {
                                                                        setAltExpressLoadingId(null);
                                                                        setExpressError(
                                                                            err?.message ||
                                                                                'Unable to open Express Pickup right now — please try again or call Waipahu dispatch at (808) 488-1111.'
                                                                        );
                                                                        syncInventory();
                                                                    });
                                                                }}
                                                                className="px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-header font-black text-[10px] uppercase tracking-wider shrink-0 disabled:opacity-60 flex items-center gap-1"
                                                            >
                                                                {altExpressLoadingId === alt.id && <Loader2 className="size-3 animate-spin" />}
                                                                <span>
                                                                    {altExpressLoadingId === alt.id
                                                                        ? 'Opening...'
                                                                        : pdpFulfillmentMode === 'delivery'
                                                                        ? `+$50 Deliv. $${altPrice}`
                                                                        : `Pickup $${altPrice}`}
                                                                </span>
                                                            </button>
                                                        </div>
                                                    );
                                                })}
                                        </div>
                                        {showTopHoldDrawer && (
                                            <div className="pt-2 border-t border-white/10 [&>section]:my-0 [&>section]:p-3.5">
                                                <QuickEstimateCapture
                                                    id="pdp-top-callback"
                                                    compact
                                                    defaultService={isWallSleeve ? '26" Thru-The-Wall AC Replacement' : 'Window AC Installation'}
                                                    defaultNotes={`In-stock replacement / install callback for ${product.name}`}
                                                    heading={`Request $0 Oahu Sizing or In-Stock Replacement Callback`}
                                                    subheading="By Appointment First • Leave your phone number and our Waipahu coordinator will call you back before any charge."
                                                    contextLabel={`PDP OOS Top Callback: ${product.name}`}
                                                />
                                            </div>
                                        )}
                                    </div>
                                )}
                                {((product.id === 4 || product.id === 12) || product.id === 6 || product.id === 7 || product.id === 9) &&
                                    (() => {
                                        const is230vBridge = product.id === 6 || product.id === 7 || product.id === 9;
                                        const topCompareIds = is230vBridge ? [5] : product.id === 4 ? [3, 5] : [3, 11];
                                        const topCompareUnits = topCompareIds
                                            .map(
                                                (cid) =>
                                                    liveCatalog.find((p) => p.id === cid) ||
                                                    INITIAL_CATALOG_PRODUCTS.find((p) => p.id === cid)
                                            )
                                            .filter((p): p is Product => Boolean(p && p.stock > 0));
                                        if (topCompareUnits.length === 0) return null;
                                        return (
                                            <div className="mt-2.5 p-2.5 rounded-2xl bg-slate-900/90 border border-cyan-500/30 space-y-1.5 text-left font-sans">
                                                <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-cyan-300">
                                                    {is230vBridge
                                                        ? '⚡ Only Have a Standard 115V 3-Prong Wall Outlet (No 230V Circuit)?'
                                                        : product.id === 4
                                                          ? '⚡ Same 115V 15A Plug — Most Popular Oahu Alternatives:'
                                                          : '⚡ Compare Same 115V 15A Plug Dual Inverter (-$45 Rebate) & Value:'}
                                                </div>
                                                <div className={is230vBridge ? 'grid grid-cols-1 gap-1.5' : 'grid grid-cols-1 sm:grid-cols-2 gap-1.5'}>
                                                    {topCompareUnits.map((altUnit) => {
                                                        const altRebate =
                                                            altUnit.subcategory === 'dual_inverter' || altUnit.id === 15;
                                                        const altNet = altRebate ? altUnit.price - 45 : altUnit.price;
                                                        return (
                                                            <Link
                                                                key={`top-cmp-${altUnit.id}`}
                                                                href={`/shop/${generateProductSlug(altUnit.id, altUnit.name)}`}
                                                                className="p-2 rounded-xl bg-slate-950/90 hover:bg-slate-950 border border-white/10 hover:border-emerald-400/50 transition-all flex items-center justify-between gap-2"
                                                            >
                                                                <div className="min-w-0">
                                                                    <div className="text-[11px] font-header font-black text-white truncate">
                                                                        {is230vBridge
                                                                            ? `${altUnit.btu?.toLocaleString()} BTU Max-115V Dual Inverter (${altUnit.key_spec || 'LW1522FVSM'})`
                                                                            : `${altUnit.btu?.toLocaleString()} BTU ${altUnit.subcategory === 'dual_inverter' ? 'Dual Inv' : 'Standard'}`}
                                                                    </div>
                                                                    <div className="text-[10px] font-mono text-emerald-300">
                                                                        {altRebate
                                                                            ? `$${altUnit.price} ($${altNet} Net After $45 Mail-In Rebate)`
                                                                            : `$${altUnit.price}`}{' '}
                                                                        • {altUnit.stock} In Stock
                                                                    </div>
                                                                </div>
                                                                <ArrowRight className="size-3.5 text-cyan-400 shrink-0" />
                                                            </Link>
                                                        );
                                                    })}
                                                    {is230vBridge && (
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                trackAbCtaClick('exp_pdp_buybox_cta', pdpAbVariant, 'pdp_hold_callback');
                                                                setPdpHoldMode('install');
                                                                setShowTopHoldDrawer(true);
                                                                window.dispatchEvent(
                                                                    new CustomEvent('ahac:prefill-estimate', {
                                                                        detail: {
                                                                            service: 'Window AC Installation',
                                                                            notes: `230V / 115V outlet & sizing check for ${product.name}`,
                                                                        },
                                                                    })
                                                                );
                                                                window.setTimeout(() => {
                                                                    const el = document.getElementById('pdp-top-callback');
                                                                    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                                                    el?.querySelector<HTMLInputElement>('input[name="name"], input[name="full_name"]')?.focus({ preventScroll: true });
                                                                }, 80);
                                                            }}
                                                            className="w-full py-2 px-3 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-200 font-header font-bold text-[10px] uppercase tracking-wider transition-colors"
                                                        >
                                                            Ask $0 230V / Sizing Check &uarr;
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })()}
                            </div>
                        </div>

                        <div className="h-px bg-gradient-to-r from-white/10 to-transparent w-full"></div>

                        {/* Dual-Sizing Bento Specifications Grid */}
                        <div className="grid grid-cols-2 gap-2 font-sans">
                            {/* Performance Card */}
                            <div className="bg-surface-dark border border-border-dark p-3 rounded-xl shadow-lg group/spec hover:border-primary/50 transition-all duration-500 flex flex-col items-center md:items-start">
                                <div className="text-slate-400 text-[8px] font-header font-black uppercase tracking-[0.3em] mb-1 group-hover/spec:text-primary">
                                    {product.id === 16 ? 'Construction' : 'Performance'}
                                </div>
                                <div className="text-white font-header font-black text-base md:text-lg">
                                    {product.id === 16 ? '26" Wall Case' : specs?.btu}
                                </div>
                                {product.id === 16 ? (
                                    <span className="text-[10px] font-mono text-emerald-400 mt-0.5">
                                        Galvanized Steel • RAG13A Grille
                                    </span>
                                ) : specs?.ceerRating && (
                                    <span className="text-[10px] font-mono text-emerald-400 mt-0.5">
                                        {specs.ceerRating} CEER{product.id === 15 ? ' • R32 Inverter' : ''}
                                    </span>
                                )}
                            </div>

                            {/* Dual Coverage Card */}
                            <div className="bg-surface-dark border border-border-dark p-3 rounded-xl shadow-lg group/spec hover:border-emerald-500/50 transition-all duration-500 flex flex-col items-center md:items-start">
                                <div className="text-slate-400 text-[8px] font-header font-black uppercase tracking-[0.3em] mb-1 group-hover/spec:text-emerald-400">Dual Sizing</div>
                                <div className="text-emerald-300 font-header font-black text-xs md:text-sm">{specs?.coolingAreaAham} <span className="text-[9px] font-normal text-slate-400 font-mono">(AHAM)</span></div>
                                <div className="text-amber-300 font-header font-black text-xs md:text-sm">{specs?.coolingAreaOahu} <span className="text-[9px] font-normal text-slate-400 font-mono">(Island)</span></div>
                            </div>

                            {/* Voltage & Circuit Card */}
                            <div className="bg-surface-dark border border-border-dark p-3 rounded-xl shadow-lg group/spec hover:border-primary/50 transition-all duration-500 flex flex-col items-center md:items-start">
                                <div className="text-slate-400 text-[8px] font-header font-black uppercase tracking-[0.3em] mb-1 group-hover/spec:text-primary">Electrical Circuit</div>
                                <div className="text-white font-header font-black text-xs md:text-sm">
                                    {specs?.voltage}{specs?.amps && specs.amps !== 'N/A' ? ` (${specs.amps})` : ''}
                                </div>
                                <span className="text-[10px] font-mono text-cyan-300 truncate max-w-full">{specs?.plugType}</span>
                            </div>

                            {/* Window Opening or Wall Sleeve Fit Card */}
                            <div className="bg-surface-dark border border-border-dark p-3 rounded-xl shadow-lg group/spec hover:border-cyan-500/50 transition-all duration-500 flex flex-col items-center md:items-start">
                                <div className="text-slate-400 text-[8px] font-header font-black uppercase tracking-[0.3em] mb-1 group-hover/spec:text-cyan-400">
                                    {isWallSleeve ? 'Wall Sleeve Fit' : 'Window Opening Fit'}
                                </div>
                                <div className="text-white font-header font-black text-xs md:text-sm">
                                    {isWallSleeve ? '26" Wall Sleeve' : `Min ${specs?.minWindowHeight} H`}
                                </div>
                                <span className="text-[10px] font-mono text-slate-300">
                                    {isWallSleeve
                                        ? `${specs?.minWindowHeight} H × 26.0" W (GE RAB26A)`
                                        : `${specs?.minWindowWidth}–${specs?.maxWindowWidth} Width Span`}
                                </span>
                            </div>
                        </div>

                        {/* Expandable Dual-Sizing Advisory Accordion */}
                        <div className="bg-slate-950/70 border border-slate-800 rounded-xl overflow-hidden font-sans">
                            <button
                                onClick={() => setIsSizingExplainerOpen(!isSizingExplainerOpen)}
                                className="w-full p-3 flex items-center justify-between text-left text-xs font-semibold text-slate-300 hover:text-white transition-colors"
                            >
                                <span className="flex items-center gap-2">
                                    <Info className="size-3.5 text-amber-400 shrink-0" />
                                    <span>Why Two Sizing Standards? (Island Microclimate Advisory)</span>
                                </span>
                                {isSizingExplainerOpen ? <ChevronUp className="size-4 text-slate-400 shrink-0" /> : <ChevronDown className="size-4 text-slate-400 shrink-0" />}
                            </button>
                            {isSizingExplainerOpen && (
                                <div className="px-4 pb-3.5 pt-1 text-[11px] text-slate-400 space-y-2 border-t border-slate-800/80 leading-relaxed">
                                    <p>
                                        <strong className="text-emerald-400 font-bold">1. AHAM Factory Rating ({specs?.coolingAreaAham}):</strong> The certified mainland baseline for modern, insulated construction with double-pane glass and zero air infiltration.
                                    </p>
                                    <p>
                                        <strong className="text-amber-400 font-bold">2. Island Microclimate Calibration™ ({specs?.coolingAreaOahu}):</strong> Hawaii homes frequently feature uninsulated single-wall redwood and louvered jalousie windows that increase infiltration heat load by 35–45%. Our Island standard delivers rapid pull-down without continuous compressor burnout or inflated HECO electric bills.
                                    </p>
                                </div>
                            )}
                        </div>

                        {/* 3-Point Pre-Purchase Confidence Checklist */}
                        <div className="bg-surface-dark border border-border-dark rounded-2xl p-4 md:p-5 shadow-xl font-sans space-y-3">
                            <div className="flex items-center justify-between border-b border-border-dark pb-2">
                                <span className="font-header font-black uppercase text-xs tracking-wider text-white flex items-center gap-1.5">
                                    <ShieldCheck className="size-4 text-emerald-400" />
                                    Pre-Purchase Fit Checklist
                                </span>
                                <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded">
                                    Recommended Compatibility
                                </span>
                            </div>

                            {isWallSleeve ? (
                                <div className="space-y-2.5 text-xs">
                                    <div className="flex items-start gap-2.5">
                                        <Check className="size-4 text-emerald-400 shrink-0 mt-0.5" />
                                        <div>
                                            <strong className="text-slate-200 font-bold block">1. 26&quot; Wall Sleeve Compatibility:</strong>
                                            <span className="text-slate-400 text-[11px]">
                                                Designed for standard <strong className="text-white">26&quot; through-the-wall sleeves</strong> (<strong className="text-white">{specs?.minWindowHeight || '15.8"'} H × 26.0&quot; W</strong> opening). Directly fits <strong className="text-cyan-300">GE RAB26A / RAB46B</strong> wall sleeves with <strong className="text-white">RAG13A</strong> rear grille.
                                            </span>
                                        </div>
                                    </div>
                                    <div className="flex items-start gap-2.5">
                                        <Check className="size-4 text-emerald-400 shrink-0 mt-0.5" />
                                        <div>
                                            <strong className="text-slate-200 font-bold block">2. Electrical Outlet Matching:</strong>
                                            <span className="text-slate-400 text-[11px]">
                                                Powered by <strong className="text-white">{specs?.voltage}</strong>{specs?.amps && specs.amps !== 'N/A' ? <> (<strong className="text-white">{specs.amps} / {specs.watts}</strong>)</> : null} using <strong className="text-cyan-300">{specs?.plugType}</strong>. Includes 75&quot; power cord with LCDI safety plug.
                                            </span>
                                        </div>
                                    </div>
                                    <div className="flex items-start gap-2.5">
                                        <Check className="size-4 text-emerald-400 shrink-0 mt-0.5" />
                                        <div>
                                            <strong className="text-slate-200 font-bold block">3. Slide-In Chassis &amp; Security Brackets:</strong>
                                            <span className="text-slate-400 text-[11px]">
                                                <strong className="text-white">{specs?.chassisType}</strong> solid-side architecture (<strong className="text-white">{specs?.weight || '92.2 lbs'} net / {specs?.shippingWeight || '94 lbs'} ship</strong>). Secures directly to the wall sleeve using the 2 included metal retention brackets.
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div className="space-y-2.5 text-xs">
                                    <div className="flex items-start gap-2.5">
                                        <Check className="size-4 text-emerald-400 shrink-0 mt-0.5" />
                                        <div>
                                            <strong className="text-slate-200 font-bold block">1. Window Opening Clearance:</strong>
                                            <span className="text-slate-400 text-[11px]">Requires minimum <strong className="text-white">{specs?.minWindowHeight}</strong> vertical height and <strong className="text-white">{specs?.minWindowWidth} to {specs?.maxWindowWidth}</strong> width span. Compatible with jalousies, sliders, and double-hung frames.</span>
                                        </div>
                                    </div>
                                    <div className="flex items-start gap-2.5">
                                        <Check className="size-4 text-emerald-400 shrink-0 mt-0.5" />
                                        <div>
                                            <strong className="text-slate-200 font-bold block">2. Electrical Outlet Matching:</strong>
                                            <span className="text-slate-400 text-[11px]">Powered by <strong className="text-white">{specs?.voltage}</strong> using <strong className="text-cyan-300">{specs?.plugType}</strong>. Verify your wall outlet receptacle before ordering.</span>
                                        </div>
                                    </div>
                                    <div className="flex items-start gap-2.5">
                                        <Check className="size-4 text-emerald-400 shrink-0 mt-0.5" />
                                        <div>
                                            <strong className="text-slate-200 font-bold block">3. Chassis Handling &amp; Safety:</strong>
                                            <span className="text-slate-400 text-[11px]"><strong className="text-white">{specs?.chassisType}</strong> chassis architecture ({specs?.weight || (product.weight ? `${product.weight} lbs` : '85 lbs')} net). Outer mounting sleeve installs into window first for secure handling.</span>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Secondary Specifications Hub */}
                        <div className="bg-surface-dark border border-border-dark rounded-2xl p-4 md:p-5 shadow-xl relative overflow-hidden group/details font-sans">
                            <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-transparent"></div>
                            <div className="grid grid-cols-2 gap-y-4 gap-x-4 items-start relative z-10 text-xs md:text-left">
                                <div className="flex flex-col gap-1 items-center md:items-start">
                                    <span className="text-slate-400 text-[9px] font-header font-black uppercase tracking-widest">Unit Dimensions</span>
                                    <span className="text-slate-200 font-header font-black uppercase tracking-wide text-[10px] md:text-xs">{specs?.dimensions || product.dimensions || 'N/A'}</span>
                                </div>
                                <div className="flex flex-col gap-1 items-center md:items-start">
                                    <span className="text-slate-400 text-[9px] font-header font-black uppercase tracking-widest">Weight (Net / Ship)</span>
                                    <span className="text-slate-200 font-header font-black uppercase tracking-wide text-[10px] md:text-xs">{specs?.weight || (product.weight ? `${product.weight} lbs` : '85 lbs')} / {specs?.shippingWeight || '96 lbs'}</span>
                                </div>
                                <div className="flex flex-col gap-1 items-center md:items-start">
                                    <span className="text-slate-400 text-[9px] font-header font-black uppercase tracking-widest">Manufacturer Warranty</span>
                                    <span className="text-rose-400 font-header font-black uppercase tracking-wide text-[10px] md:text-xs">{specs?.warranty || product.warranty || '1 YEAR LIMITED'}</span>
                                </div>
                                <div className="flex flex-col gap-1 items-center md:items-start">
                                    <span className="text-slate-400 text-[9px] font-header font-black uppercase tracking-widest">
                                        {product.id === 16 ? 'Exterior Grille' : 'Dehumidification'}
                                    </span>
                                    <span className="text-slate-200 font-header font-black uppercase tracking-wide text-[10px] md:text-xs">
                                        {product.id === 16 ? 'RAG13A Aluminum Included' : (product.dehumidification || (specs as any)?.dehumidification || '3.8 Pts/Hr')}
                                    </span>
                                </div>
                                {specs?.amps && specs.amps !== 'N/A' && (
                                    <div className="flex flex-col gap-1 items-center md:items-start">
                                        <span className="text-slate-400 text-[9px] font-header font-black uppercase tracking-widest">Amps / Watts</span>
                                        <span className="text-slate-200 font-header font-black uppercase tracking-wide text-[10px] md:text-xs">{specs.amps} / {specs.watts}</span>
                                    </div>
                                )}
                                {specs?.amps && specs.amps !== 'N/A' && (
                                    <div className="flex flex-col gap-1 items-center md:items-start">
                                        <span className="text-slate-400 text-[9px] font-header font-black uppercase tracking-widest">Airflow / Sound</span>
                                        <span className="text-emerald-300 font-header font-black uppercase tracking-wide text-[10px] md:text-xs">{specs.dryAirFlowCfm || '310 CFM'} • {specs.soundProfile || '48 / 56 dB'}</span>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Dual-Action Purchase & Appointment Hub */}
                        <div id="product-purchase-section" className="scroll-mt-28 md:scroll-mt-48 space-y-3 pt-2 relative font-header">
                            {product.stock > 0 ? (
                                <div className="space-y-3">
                                    {/* Inline Waipahu Pickup ($0) vs Oahu Delivery ($50) Toggle */}
                                    <div className="bg-slate-900/90 border border-white/10 rounded-2xl p-3 space-y-2.5 text-left font-sans shadow-lg">
                                        <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-slate-400">
                                            <span>1. Choose Oahu Fulfillment</span>
                                            <span className="text-emerald-400 font-bold">{product.stock} In Stock Waipahu</span>
                                        </div>
                                        <div className="grid grid-cols-2 gap-2">
                                            <button
                                                type="button"
                                                onClick={() => setPdpFulfillmentMode('pickup')}
                                                className={cn(
                                                    "p-2.5 rounded-xl border text-left transition-all flex items-center gap-2",
                                                    pdpFulfillmentMode === 'pickup'
                                                        ? "bg-emerald-500/15 border-emerald-400 text-white shadow-[0_0_15px_rgba(16,185,129,0.15)]"
                                                        : "bg-slate-950/70 border-white/10 text-slate-400 hover:border-white/25 hover:text-white"
                                                )}
                                            >
                                                <Warehouse className={cn("size-4 shrink-0", pdpFulfillmentMode === 'pickup' ? "text-emerald-400" : "text-slate-500")} />
                                                <div className="min-w-0">
                                                    <div className="text-[11px] font-header font-black uppercase leading-tight">Waipahu Pickup</div>
                                                    <div className="text-[10px] font-mono text-emerald-400 font-bold">$0 Free • By Appt</div>
                                                </div>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setPdpFulfillmentMode('delivery')}
                                                className={cn(
                                                    "p-2.5 rounded-xl border text-left transition-all flex items-center gap-2",
                                                    pdpFulfillmentMode === 'delivery'
                                                        ? "bg-cyan-500/15 border-cyan-400 text-white shadow-[0_0_15px_rgba(34,211,238,0.15)]"
                                                        : "bg-slate-950/70 border-white/10 text-slate-400 hover:border-white/25 hover:text-white"
                                                )}
                                            >
                                                <Truck className={cn("size-4 shrink-0", pdpFulfillmentMode === 'delivery' ? "text-cyan-400" : "text-slate-500")} />
                                                <div className="min-w-0">
                                                    <div className="text-[11px] font-header font-black uppercase leading-tight">Oahu Delivery</div>
                                                    <div className="text-[10px] font-mono text-cyan-300 font-bold">$50 Flat Oahu Zones</div>
                                                </div>
                                            </button>
                                        </div>
                                        <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/5 text-[11px]">
                                            <span className="text-slate-300 font-mono">
                                                Quantity {product.stock <= 5 ? <strong className="text-amber-300">({product.stock === 1 ? 'Only 1 Left' : `Only ${product.stock} Left`})</strong> : ''}
                                            </span>
                                            <div className="flex items-center gap-1 rounded-lg bg-slate-950 border border-white/15 px-1 py-0.5">
                                                <button
                                                    type="button"
                                                    onClick={() => setPdpQty((q) => Math.max(1, q - 1))}
                                                    disabled={effectivePdpQty <= 1}
                                                    className="size-6 flex items-center justify-center rounded text-white hover:bg-white/10 disabled:opacity-30 font-mono font-bold text-sm"
                                                    aria-label="Decrease quantity"
                                                >
                                                    -
                                                </button>
                                                <span className="font-mono text-xs font-black text-white min-w-[1.5rem] text-center">{effectivePdpQty}</span>
                                                <button
                                                    type="button"
                                                    onClick={() => setPdpQty((q) => Math.min(maxPdpSelectableQty, q + 1))}
                                                    disabled={effectivePdpQty >= maxPdpSelectableQty}
                                                    className="size-6 flex items-center justify-center rounded text-white hover:bg-white/10 disabled:opacity-30 font-mono font-bold text-sm"
                                                    aria-label="Increase quantity"
                                                >
                                                    +
                                                </button>
                                            </div>
                                        </div>
                                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-white/5 text-[11px]">
                                            <span className="text-slate-400">
                                                {effectivePdpQty > 1 ? `${effectivePdpQty} × $${activeUnitPrice.toLocaleString()}` : `Unit $${activeUnitPrice.toLocaleString()}`}{pdpDeliveryFee > 0 ? ` + $50 Delivery` : ''} + ${pdpTaxAmount.toFixed(2)} HI GET
                                            </span>
                                            <span className="font-mono font-bold text-white">
                                                Total: <span className="text-emerald-400">${pdpEstimatedTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                            </span>
                                        </div>
                                        {isRebateEligible && (
                                            <div className="text-[10px] font-mono text-cyan-300 bg-cyan-500/10 border border-cyan-500/25 rounded-lg px-2.5 py-1 flex items-center justify-between">
                                                <span>Qualifies for $45 Hawaii Energy Rebate PDF{effectivePdpQty > 1 ? ` ($${45 * effectivePdpQty} for ${effectivePdpQty})` : ''}</span>
                                                <strong className="text-emerald-300">${(activeUnitPrice - 45).toLocaleString()} Net / Unit</strong>
                                            </div>
                                        )}
                                        <div className="text-[11px] text-slate-300 bg-white/[0.03] border border-white/10 rounded-xl px-2.5 py-2 leading-snug">
                                            <strong className="text-cyan-300">Need Installation Too?</strong> Buy your unit now to lock in Waipahu stock, then tap <strong>$0 Free Install Estimate</strong> on your confirmation receipt—or tap <strong>$0 In-Home Install Est.</strong> below if you want a window/jalousie/sleeve check first.
                                        </div>
                                    </div>

                                    {expressError && (
                                        <div role="alert" className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs font-sans text-center">
                                            {expressError}{' '}
                                            <a href="tel:8084881111" className="underline font-bold text-white">
                                                Call (808) 488-1111
                                            </a>
                                        </div>
                                    )}

                                    {/* 1-Tap Express Stripe Checkout (Apple Pay / Google Pay / US Card) */}
                                    <button
                                        type="button"
                                        onClick={handlePdpExpressCheckout}
                                        disabled={expressLoading}
                                        className="w-full py-4 px-4 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-slate-950 font-black uppercase tracking-[0.15em] text-xs sm:text-sm rounded-xl shadow-[0_15px_40px_rgba(16,185,129,0.3)] hover:scale-[1.01] active:scale-[0.99] transition-all flex flex-col items-center justify-center gap-1 disabled:opacity-60"
                                    >
                                        {expressLoading ? (
                                            <div className="flex items-center gap-2 py-1">
                                                <Loader2 className="size-5 animate-spin" />
                                                <span>Opening Secure Stripe Checkout...</span>
                                            </div>
                                        ) : (
                                            <>
                                                <div className="flex items-center gap-2">
                                                    <Lock className="size-4 shrink-0" />
                                                    <span>
                                                        {pdpAbVariant === 'B'
                                                            ? `${pdpFulfillmentMode === 'delivery' ? 'Pay & Schedule $50 Delivery' : 'Pay & Lock Waipahu Pickup'} • $${pdpEstimatedTotal.toFixed(2)}`
                                                            : 'Express Pay • Apple Pay / Google Pay / Card'}
                                                    </span>
                                                </div>
                                                <span className="text-[10px] font-mono tracking-normal font-bold text-emerald-950 normal-case">
                                                    {pdpAbVariant === 'B'
                                                        ? 'Apple Pay • Google Pay • US Card • Door #203 Stock Hold'
                                                        : `Instant 1-Tap Checkout ($${pdpEstimatedTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Incl. Tax) • Factory Warranty`}
                                                </span>
                                            </>
                                        )}
                                    </button>

                                    {/* Secondary Action: Add to Cart & Keep Shopping (Multi-Unit Buyers) */}
                                    <button
                                        type="button"
                                        onClick={() => {
                                            addToCart(
                                                {
                                                    ...product,
                                                    price: activeUnitPrice,
                                                    image_url: productImages[0] || product.image_url,
                                                },
                                                { quantity: effectivePdpQty, fulfillmentMode: pdpFulfillmentMode }
                                            );
                                        }}
                                        className="w-full h-12 py-3 px-4 bg-gradient-to-r from-primary/20 to-cyan-500/20 hover:from-primary/30 hover:to-cyan-500/30 border border-primary/50 text-white font-black uppercase tracking-[0.18em] text-xs rounded-xl transition-all flex items-center justify-center gap-2.5 group active:scale-[0.99]"
                                    >
                                        <ShoppingCart className="size-4 text-cyan-300 group-hover:rotate-12 transition-transform shrink-0" />
                                        <span>Add {effectivePdpQty > 1 ? `${effectivePdpQty} Units ` : ''}to Cart &amp; Review Order</span>
                                    </button>

                                    {/* Tertiary Actions: Zero-Scroll Hold Unit / Callback + $0 In-Home Fit & Installation */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setShowPdpHoldDrawer((prev) => {
                                                    const next = !prev;
                                                    if (next && typeof window !== 'undefined') {
                                                        window.setTimeout(() => {
                                                            const el = document.getElementById('pdp-buybox-callback');
                                                            el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                                                            window.setTimeout(() => {
                                                                el?.querySelector<HTMLInputElement>('input[name="name"], input[name="full_name"]')?.focus({ preventScroll: true });
                                                            }, 280);
                                                        }, 70);
                                                    }
                                                    return next;
                                                });
                                            }}
                                            aria-expanded={showPdpHoldDrawer}
                                            className={cn(
                                                "w-full min-h-[46px] py-2.5 px-3 border font-header font-bold text-[11px] uppercase tracking-wider rounded-xl transition-all flex items-center justify-center gap-1.5 shadow-lg active:scale-[0.99] text-center",
                                                showPdpHoldDrawer
                                                    ? "bg-emerald-500/20 border-emerald-400 text-emerald-200"
                                                    : "bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-500/40 text-emerald-300 hover:text-white"
                                            )}
                                        >
                                            <Warehouse className="size-3.5 text-emerald-400 shrink-0" />
                                            <span>{showPdpHoldDrawer ? 'Hide $0 Hold Form ↑' : 'Hold Unit / $0 Callback'}</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setPdpHoldMode('install');
                                                setShowPdpHoldDrawer(true);
                                                if (typeof window !== 'undefined') {
                                                    window.dispatchEvent(
                                                        new CustomEvent('ahac:prefill-estimate', {
                                                            detail: {
                                                                service: isWallSleeve ? '26" Thru-The-Wall AC Replacement' : 'Window AC Installation',
                                                                notes: `Quote request for ${product.name} ($${activeUnitPrice.toLocaleString()})`,
                                                            },
                                                        })
                                                    );
                                                    window.setTimeout(() => {
                                                        const el = document.getElementById('pdp-buybox-callback') || document.getElementById('quick-estimate');
                                                        el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                                                        window.setTimeout(() => {
                                                            el?.querySelector<HTMLInputElement>('input[name="name"], input[name="full_name"]')?.focus({ preventScroll: true });
                                                        }, 280);
                                                    }, 70);
                                                }
                                            }}
                                            className="w-full min-h-[46px] py-2.5 px-3 bg-slate-900/90 hover:bg-slate-800 border border-cyan-500/40 hover:border-cyan-400 text-cyan-300 hover:text-white font-header font-bold text-[11px] uppercase tracking-wider rounded-xl transition-all flex items-center justify-center gap-1.5 shadow-lg active:scale-[0.99] text-center"
                                        >
                                            <Calendar className="size-3.5 text-cyan-400 shrink-0" />
                                            <span>$0 In-Home Install Est. &darr;</span>
                                        </button>
                                    </div>
                                    <div className="text-center text-[10px] font-mono text-emerald-400">
                                        Zero Upfront Deposit • Hold for Waipahu Pickup or Request Oahu Installation
                                    </div>

                                    {showPdpHoldDrawer && (
                                        <div className="rounded-2xl border border-emerald-500/35 bg-slate-950/90 p-3 space-y-2">
                                            <div className="grid grid-cols-2 gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => setPdpHoldMode('pickup')}
                                                    className={cn(
                                                        "py-2 px-2 rounded-lg text-[10px] font-header font-bold uppercase border transition-all",
                                                        pdpHoldMode === 'pickup'
                                                            ? "bg-emerald-500/20 border-emerald-400 text-emerald-300"
                                                            : "bg-slate-900 border-white/10 text-slate-400 hover:text-white"
                                                    )}
                                                >
                                                    Hold for Waipahu Pickup ($0)
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setPdpHoldMode('install')}
                                                    className={cn(
                                                        "py-2 px-2 rounded-lg text-[10px] font-header font-bold uppercase border transition-all",
                                                        pdpHoldMode === 'install'
                                                            ? "bg-cyan-500/20 border-cyan-400 text-cyan-200"
                                                            : "bg-slate-900 border-white/10 text-slate-400 hover:text-white"
                                                    )}
                                                >
                                                    Unit + Oahu Install ($0 Est.)
                                                </button>
                                            </div>
                                            <div className="[&>section]:my-0 [&>section]:p-4">
                                                <QuickEstimateCapture
                                                    id="pdp-buybox-callback"
                                                    compact
                                                    defaultCity={pdpHoldMode === 'pickup' ? 'Waipahu' : ''}
                                                    defaultService={
                                                        pdpHoldMode === 'pickup'
                                                            ? 'Waipahu Warehouse Pickup Inquiry'
                                                            : isWallSleeve
                                                            ? '26" Thru-The-Wall AC Replacement'
                                                            : 'Window AC Installation'
                                                    }
                                                    defaultNotes={
                                                        pdpHoldMode === 'pickup'
                                                            ? `Waipahu Pickup Hold / Fit Question for ${product.name} ($${activeUnitPrice.toLocaleString()})`
                                                            : `Unit + Oahu Installation Quote for ${product.name} ($${activeUnitPrice.toLocaleString()})`
                                                    }
                                                    heading={
                                                        pdpHoldMode === 'pickup'
                                                            ? `Hold ${product.name} ($0 Upfront)`
                                                            : `Request $0 Install Quote for ${product.name}`
                                                    }
                                                    subheading="By Appointment First • Leave your phone number and our Waipahu coordinator will call you back before any charge."
                                                    contextLabel={`PDP Buy-Box ${pdpHoldMode === 'pickup' ? 'Pickup Hold' : 'Install Quote'}: ${product.name}`}
                                                />
                                            </div>
                                        </div>
                                    )}

                                    {/* Smart Same-Circuit Value & Step-Up Comparison Strip (Captures Price/BTU Shoppers Directly Into Proven In-Stock Sellers) */}
                                    {(() => {
                                        const compareMap: Record<number, { ids: number[]; label: string }> = {
                                            4: { ids: [5, 3, 12], label: 'Compare Same-Plug 115V In-Stock Waipahu Options:' },
                                            12: { ids: [3, 5, 11], label: 'Compare 115V Dual Inverter & Value Options:' },
                                            1: { ids: [11, 3, 5], label: 'Compare Bedroom 115V Options ($395–$785):' },
                                            3: { ids: [1, 5, 11], label: 'Compare 115V Dual Inverter & Bedroom Sizes:' },
                                            5: { ids: [3, 6, 4], label: 'Compare Adjacent Oahu Cooling Capacities:' },
                                            6: { ids: [5, 7, 9], label: 'Compare Large-Room 14k (115V) & 23.5k (230V) Units:' },
                                            7: { ids: [6, 9, 5], label: 'Compare Heavy-Duty Living Room Options:' },
                                            11: { ids: [1, 3, 8], label: 'Compare 44dB Dual Inverter (-$45 Rebate) Upgrades:' },
                                            13: { ids: [15, 8, 14], label: 'Compare 115V R-32 Inverter & 26" Wall Options:' },
                                            14: { ids: [15, 13, 8], label: 'Compare GE 12k R-32 Inverter (-$45 Rebate) & 26" Fit:' },
                                            15: { ids: [13, 14, 8], label: 'Compare 26" Thru-Wall & Universal Sleeve Options:' },
                                        };
                                        const cfg = compareMap[product.id];
                                        if (!cfg) return null;
                                        const options = cfg.ids
                                            .map((cid) => liveCatalog.find((p) => p.id === cid) || INITIAL_CATALOG_PRODUCTS.find((p) => p.id === cid))
                                            .filter((p): p is Product => Boolean(p && p.stock > 0))
                                            .slice(0, 3);
                                        if (options.length === 0) return null;

                                        return (
                                            <div className="p-3 rounded-2xl bg-slate-900/80 border border-white/10 space-y-2 text-left font-sans">
                                                <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-cyan-300">
                                                    {cfg.label}
                                                </div>
                                                {product.id === 2 && (
                                            <div className="space-y-2">
                                                <div className="p-2 rounded-xl bg-cyan-500/10 border border-cyan-500/25 text-[11px] text-cyan-100 leading-snug">
                                                    <strong className="text-white">Oahu Bedroom Sizing Tip:</strong> Same 115V Plug &amp; 19.6&quot;W &times; 12.5&quot;H Cabinet — In-Stock Today in Waipahu. Variable-speed{' '}
                                                    <strong className="text-emerald-300">10,000 BTU LW1022IVSM ($650 / $605 Net after $45 Rebate)</strong> throttles down quietly to ~2,500 BTU (44 dB) with no short-cycling, or pick the{' '}
                                                    <strong className="text-white">$395 8k Standard</strong> / <strong className="text-white">$560 6k Quiet Inverter</strong> below.
                                                </div>
                                                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-950 border border-white/10 text-[10px] font-header font-black uppercase tracking-wider">
                                                    <button
                                                        type="button"
                                                        aria-pressed={pdpFulfillmentMode === 'pickup'}
                                                        onClick={() => setPdpFulfillmentMode('pickup')}
                                                        className={cn(
                                                            "py-1.5 px-2 rounded-lg transition-colors",
                                                            pdpFulfillmentMode === 'pickup' ? "bg-emerald-500 text-slate-950" : "text-slate-400 hover:text-white"
                                                        )}
                                                    >
                                                        Pickup $0
                                                    </button>
                                                    <button
                                                        type="button"
                                                        aria-pressed={pdpFulfillmentMode === 'delivery'}
                                                        onClick={() => setPdpFulfillmentMode('delivery')}
                                                        className={cn(
                                                            "py-1.5 px-2 rounded-lg transition-colors",
                                                            pdpFulfillmentMode === 'delivery' ? "bg-cyan-400 text-slate-950" : "text-slate-400 hover:text-white"
                                                        )}
                                                    >
                                                        +$50 Oahu Delivery
                                                    </button>
                                                </div>
                                            </div>
                                        )}
                                        <div className="space-y-1.5">
                                                    {options.map((opt) => {
                                                        const hasRebate = opt.subcategory === 'dual_inverter' || opt.id === 15;
                                                        const currentHasRebate = product.subcategory === 'dual_inverter' || product.id === 15;
                                                        const optNetPrice = hasRebate ? opt.price - 45 : opt.price;
                                                        const currentNetPrice = currentHasRebate ? activeUnitPrice - 45 : activeUnitPrice;
                                                        const diff = opt.price - activeUnitPrice;
                                                        const netDiff = optNetPrice - currentNetPrice;
                                                        const diffLabel =
                                                            hasRebate && !currentHasRebate && netDiff < 0
                                                                ? `$${optNetPrice.toLocaleString()} Net (-$${Math.abs(netDiff)})`
                                                                : diff === 0
                                                                ? 'Same Price'
                                                                : diff > 0
                                                                ? `+$${diff}`
                                                                : `Save $${Math.abs(diff)}`;
                                                        return (
                                                            <Link
                                                                key={opt.id}
                                                                href={`/shop/${generateProductSlug(opt.id, opt.name)}`}
                                                                className="flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-950/90 hover:bg-slate-950 border border-white/5 hover:border-cyan-500/40 transition-colors"
                                                            >
                                                                <div className="min-w-0">
                                                                    <div className="text-[11px] font-header font-bold text-white truncate">
                                                                        {opt.name}
                                                                    </div>
                                                                    <div className="text-[10px] font-mono text-slate-400">
                                                                        {opt.stock} In Stock • {opt.voltage?.split('/')[0]?.trim() || '115V'}{hasRebate ? ' • -$45 Rebate' : ''}
                                                                    </div>
                                                                </div>
                                                                <div className="text-right shrink-0 font-mono">
                                                                    <div className="text-xs font-bold text-emerald-400">${opt.price.toLocaleString()}</div>
                                                                    <div className="text-[9px] text-cyan-300">{diffLabel} &rarr;</div>
                                                                </div>
                                                            </Link>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        );
                                    })()}
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    {/* High-Converting Out-of-Stock In-Stock Alternative Rescue Bridge */}
                                    {(() => {
                                        const altIds = isWallSleeve
                                            ? [15, 13, 14, 8, 9]
                                            : product.id === 2
                                            ? [3, 1, 11, 8]
                                            : product.id === 10
                                            ? [7, 9, 6]
                                            : product.id === 7
                                            ? [6, 9, 5]
                                            : [1, 5, 3, 11];
                                        const alternatives = altIds
                                            .filter((aid) => aid !== product.id)
                                            .map(aid => liveCatalog.find(p => p.id === aid) || INITIAL_CATALOG_PRODUCTS.find(p => p.id === aid))
                                            .filter((p): p is Product => Boolean(p && p.stock > 0))
                                            .slice(0, product.id === 2 ? 3 : 2);

                                        return alternatives.length > 0 ? (
                                            <div className="bg-emerald-950/30 border border-emerald-500/40 rounded-2xl p-4 space-y-3 text-left shadow-[0_0_25px_rgba(16,185,129,0.12)]">
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="text-[10px] font-header font-black uppercase tracking-widest text-emerald-400 flex items-center gap-1.5">
                                                        <span className="size-2 rounded-full bg-emerald-400 animate-pulse"></span>
                                                        Instant In-Stock Replacements — Ready for Pickup/Delivery Today
                                                    </span>
                                                    <span className="text-[9px] font-mono text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 rounded">
                                                        Live Waipahu Stock
                                                    </span>
                                                </div>
                                                {expressError && (
                                                    <div role="alert" className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs font-sans">
                                                        {expressError}{' '}
                                                        <a href="tel:8084881111" className="underline font-bold text-white">
                                                            Call (808) 488-1111
                                                        </a>
                                                    </div>
                                                )}
                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                                    {alternatives.map(alt => {
                                                        const altPrice = (isCampaignActiveChecker() && alt.promo_price && alt.promo_price > 0 && alt.promo_price < alt.price) ? alt.promo_price : alt.price;
                                                        const altImg = getProductImages(alt.id)[0] || alt.image_url;
                                                        return (
                                                            <div
                                                                key={alt.id}
                                                                className="p-3 rounded-xl bg-slate-900/95 border border-emerald-500/30 hover:border-emerald-400 transition-all flex flex-col justify-between gap-2.5"
                                                            >
                                                                <div className="flex items-start justify-between gap-2">
                                                                    <div className="min-w-0">
                                                                        <span className="inline-block px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-mono text-[9px] font-bold mb-1">
                                                                            {alt.stock} In Stock • {alt.voltage?.split('/')[0]?.trim() || '115V'}
                                                                        </span>
                                                                        <Link
                                                                            href={`/shop/${generateProductSlug(alt.id, alt.name)}`}
                                                                            className="block text-xs font-header font-black text-white hover:text-emerald-300 line-clamp-2"
                                                                        >
                                                                            {alt.name}
                                                                        </Link>
                                                                        <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                                                                            {alt.coverage_oahu || alt.coverage}
                                                                        </div>
                                                                    </div>
                                                                    <div className="text-right shrink-0">
                                                                        <div className="text-base font-header font-black text-emerald-400">
                                                                            ${altPrice}
                                                                        </div>
                                                                        <Link
                                                                            href={`/shop/${generateProductSlug(alt.id, alt.name)}`}
                                                                            className="text-[9px] font-mono text-cyan-300 hover:underline uppercase"
                                                                        >
                                                                            Specs &rarr;
                                                                        </Link>
                                                                    </div>
                                                                </div>
                                                                <div className="grid grid-cols-2 gap-1.5">
                                                                    <button
                                                                        type="button"
                                                                        disabled={expressLoading || altExpressLoadingId !== null}
                                                                        onClick={() => {
                                                                            setExpressError('');
                                                                            setAltExpressLoadingId(alt.id);
                                                                            startExpressPickupCheckout({
                                                                                product: alt,
                                                                                activePrice: altPrice,
                                                                                cartItems,
                                                                                fulfillmentMode: pdpFulfillmentMode,
                                                                                syncInventory,
                                                                            }).catch((err: any) => {
                                                                                setAltExpressLoadingId(null);
                                                                                setExpressError(
                                                                                    err?.message ||
                                                                                        'Unable to open Express Pickup right now — please try again or call Waipahu dispatch at (808) 488-1111.'
                                                                                );
                                                                                syncInventory();
                                                                            });
                                                                        }}
                                                                        className="py-2 px-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-header font-black text-[10px] uppercase tracking-wider flex items-center justify-center gap-1 shadow-md transition-all disabled:opacity-60"
                                                                    >
                                                                        {altExpressLoadingId === alt.id ? <Loader2 className="size-3 animate-spin" /> : <Lock className="size-3" />}
                                                                        <span>{altExpressLoadingId === alt.id ? 'Opening...' : `Pickup ($${altPrice})`}</span>
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => {
                                                                            addToCart(
                                                                                {
                                                                                    ...alt,
                                                                                    price: altPrice,
                                                                                    image_url: altImg,
                                                                                },
                                                                                { fulfillmentMode: 'delivery' }
                                                                            );
                                                                            openCart();
                                                                        }}
                                                                        className="py-2 px-2 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-white font-header font-bold text-[10px] uppercase tracking-wider flex items-center justify-center gap-1 transition-all"
                                                                    >
                                                                        <ShoppingCart className="size-3" />
                                                                        <span>Cart / Delivery</span>
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        ) : null;
                                    })()}
                                    <PreorderPriorityCard
                                        productId={product.id}
                                        productName={product.name}
                                        unitPrice={(isCampaignActiveChecker() && product.promo_price && product.promo_price > 0 && product.promo_price < product.price) ? product.promo_price : product.price}
                                    />
                                    <a 
                                        href="tel:808-488-1111"
                                        className="w-full h-14 bg-gradient-to-r from-red-600 to-amber-600 text-white font-black uppercase tracking-[0.25em] text-xs rounded-xl shadow-[0_20px_50px_rgba(220,38,38,0.2)] hover:scale-[1.01] active:scale-[0.99] transition-all flex items-center justify-center gap-3 group"
                                    >
                                        <Phone className="size-5 group-hover:animate-bounce" />
                                        Call Waipahu Warehouse to Reserve Next Shipment
                                    </a>
                                </div>
                            )}

                            {/* By Appointment First • Free Sizing Estimates & Dispatch Callout */}
                            <div className="bg-gradient-to-br from-primary/15 via-slate-900/90 to-slate-900 border border-primary/30 rounded-2xl p-4 sm:p-5 space-y-3 shadow-xl text-left">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-2">
                                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                                        <span className="font-header font-black text-xs uppercase tracking-wider text-emerald-300">
                                            By Appointment First • Free Estimates ($0 Upfront)
                                        </span>
                                    </div>
                                    <span className="text-[10px] font-mono uppercase tracking-widest text-cyan-400 bg-cyan-500/10 border border-cyan-500/20 px-2.5 py-0.5 rounded-full">
                                        Free Sizing Estimate
                                    </span>
                                </div>
                                <p className="text-slate-200 text-xs font-sans leading-relaxed">
                                    Prefer to verify your room sizing, electrical compatibility (115V vs 230V), or installation requirements before purchasing? It is <strong className="text-white font-bold">zero cost to request an in-home estimate</strong> on new or replacement installations! Call us, email us, or submit the form below and our Waipahu coordinator will contact you to schedule.
                                </p>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                                    <a
                                        href="tel:808-488-1111"
                                        className="w-full py-3.5 px-4 bg-primary hover:bg-cyan-300 text-slate-950 font-header font-black text-xs uppercase tracking-wider rounded-xl transition-all flex items-center justify-center gap-2 shadow-[0_0_15px_rgba(0,174,239,0.3)] active:scale-95 text-center"
                                    >
                                        <Phone className="size-4 shrink-0" />
                                        <span>Call (808) 488-1111</span>
                                    </a>
                                    <a
                                        href="#quick-estimate"
                                        className="w-full py-3.5 px-4 bg-slate-800 hover:bg-slate-700 border border-white/10 text-white font-header font-bold text-xs uppercase tracking-wider rounded-xl transition-all flex items-center justify-center gap-2 active:scale-95 text-center"
                                    >
                                        <Calendar className="size-4 text-cyan-400 shrink-0" />
                                        <span>$0 Estimate Form &darr;</span>
                                    </a>
                                </div>
                                <div className="text-center pt-1">
                                    <ProtectedEmailLink
                                        subject={`Appointment Inquiry: ${product.name}`}
                                        prefixText="Email Dispatch: "
                                        icon={<Mail className="size-3.5" />}
                                        className="text-[11px] text-slate-400 hover:text-cyan-300 font-mono tracking-wide underline inline-flex items-center gap-1.5 transition-colors"
                                        eventLabel={`PDP Email: ${product.name}`}
                                    />
                                </div>
                            </div>
                            
                            {/* Island Trust & Fulfillment Microcopy Chips */}
                            <div className="pt-2 pb-1 grid grid-cols-1 sm:grid-cols-2 gap-2 text-left font-sans text-xs">
                                <div className="flex items-center gap-2 text-slate-300 bg-white/[0.04] border border-white/10 rounded-xl p-2.5 shadow-inner">
                                    <Check className="size-4 text-emerald-400 shrink-0" />
                                    <span className="font-medium text-[11px] leading-tight">Waipahu Warehouse Pickup by Appt</span>
                                </div>
                                <div className="flex items-center gap-2 text-slate-300 bg-white/[0.04] border border-white/10 rounded-xl p-2.5 shadow-inner">
                                    <Check className="size-4 text-emerald-400 shrink-0" />
                                    <span className="font-medium text-[11px] leading-tight">$50 Flat Oahu Delivery</span>
                                </div>
                                {isRebateEligible ? (
                                    <a 
                                        href="/assets/he-rebate-form/Affordable-Home-AC-WINDOW-AC-PURCHASE-APP-V4-12.24.24.pdf" 
                                        target="_blank" 
                                        rel="noopener noreferrer"
                                        className="flex items-center gap-2 text-slate-300 hover:text-cyan-300 bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 hover:border-cyan-500/40 rounded-xl p-2.5 shadow-inner transition-colors group cursor-pointer"
                                    >
                                        <Check className="size-4 text-emerald-400 shrink-0" />
                                        <span className="font-medium text-[11px] leading-tight flex items-center gap-1">
                                            <span>$45 Hawaii Energy Rebate Form</span>
                                            <span className="text-[9px] font-mono text-cyan-400 uppercase tracking-wider group-hover:underline">(PDF)</span>
                                        </span>
                                    </a>
                                ) : (
                                    <div className="flex items-center gap-2 text-slate-300 bg-white/[0.04] border border-white/10 rounded-xl p-2.5 shadow-inner">
                                        <Check className="size-4 text-emerald-400 shrink-0" />
                                        <span className="font-medium text-[11px] leading-tight">
                                            {product.id === 16 ? 'Heavy-Gauge Galvanized Steel Sleeve' : `${product.warranty || '1-Year Manufacturer Warranty'}`}
                                        </span>
                                    </div>
                                )}
                                <div className="flex items-center gap-2 text-slate-300 bg-white/[0.04] border border-white/10 rounded-xl p-2.5 shadow-inner">
                                    <Check className="size-4 text-emerald-400 shrink-0" />
                                    <span className="font-medium text-[11px] leading-tight">Zero Upfront Estimate Fee</span>
                                </div>
                            </div>

                            {specSheetUrl && (
                                <button
                                    onClick={() => setIsSpecModalOpen(true)}
                                    className="w-full h-12 bg-white/[0.03] hover:bg-white/5 border border-white/10 text-slate-400 hover:text-white font-black uppercase tracking-[0.3em] text-[10px] rounded-xl transition-all flex items-center justify-center gap-3"
                                >
                                    <FileText className="size-4.5" />
                                    Factory Specs (PDF)
                                </button>
                            )}

                            {/* Factory-Sealed Manufacturer Warranty & Policy Disclosure */}
                            <div className="mt-4 bg-slate-900/75 border border-white/10 rounded-xl p-3.5 flex flex-col items-center text-center font-sans">
                                <div className="flex items-center gap-1.5 mb-1 text-emerald-400">
                                    <ShieldCheck className="size-4" />
                                    <span className="font-header font-black uppercase tracking-[0.16em] text-[10px] text-white">Factory-Sealed Manufacturer Warranty</span>
                                </div>
                                <p className="text-slate-300 text-[10px] leading-relaxed max-w-[320px] mx-auto">
                                    100% brand-new factory-sealed equipment backed by official {product.id === 15 ? '2-Year Full / 5-Year Sealed System GE' : 'Manufacturer'} Warranty. All equipment sales are final.
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </main>

            {/* Splitter */}
            <div className="h-px bg-gradient-to-r from-border-dark via-transparent to-transparent w-full my-12 max-w-6xl mx-auto"></div>

            {/* Crawlable Google SERP Quick-Jump Sitelink Bar & Semantic Engineering Specifications Table */}
            <section aria-labelledby="specs-table-heading" className="px-4 md:px-8 max-w-6xl mx-auto mb-16 space-y-6">
                <nav aria-label="Product Quick Jump" className="flex flex-wrap items-center gap-2 pb-4 border-b border-white/10 text-[11px] font-mono">
                    <span className="text-slate-400 uppercase font-bold tracking-wider mr-1">Jump To:</span>
                    <a href="#product-purchase-section" className="px-2.5 py-1 rounded-lg bg-slate-900/90 hover:bg-primary/15 border border-white/10 text-cyan-400 hover:text-cyan-300 transition-colors">
                        Order &amp; Stock (${product.price.toLocaleString()})
                    </a>
                    <a href="#technical-specifications" className="px-2.5 py-1 rounded-lg bg-slate-900/90 hover:bg-primary/15 border border-white/10 text-cyan-400 hover:text-cyan-300 transition-colors">
                        Full Factory Spec Table
                    </a>
                    <a href="#customer-reviews" className="px-2.5 py-1 rounded-lg bg-slate-900/90 hover:bg-primary/15 border border-white/10 text-cyan-400 hover:text-cyan-300 transition-colors">
                        4.9★ Oahu Reviews (142)
                    </a>
                    <a href="#product-faqs" className="px-2.5 py-1 rounded-lg bg-slate-900/90 hover:bg-primary/15 border border-white/10 text-cyan-400 hover:text-cyan-300 transition-colors">
                        Model FAQs
                    </a>
                    <a href="#related-models" className="px-2.5 py-1 rounded-lg bg-slate-900/90 hover:bg-primary/15 border border-white/10 text-cyan-400 hover:text-cyan-300 transition-colors">
                        Compare Similar BTU Models
                    </a>
                    <a href="#quick-estimate" className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 transition-colors">
                        $0 Fit &amp; Install Estimate
                    </a>
                    <a href="#oahu-window-ac-directory" className="px-2.5 py-1 rounded-lg bg-slate-900/90 hover:bg-primary/15 border border-white/10 text-cyan-400 hover:text-cyan-300 transition-colors">
                        Oahu AC Directory
                    </a>
                </nav>

                <div className="p-6 sm:p-8 rounded-3xl bg-slate-900/70 border border-white/10 shadow-2xl space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <h2 id="specs-table-heading" className="scroll-mt-28 md:scroll-mt-48 text-xl sm:text-2xl font-header font-black uppercase text-white tracking-tight">
                            {product.name} — Complete Factory Specifications &amp; Oahu Sizing Table
                        </h2>
                        <span className="text-xs font-mono text-emerald-400 font-bold">
                            Waipahu Warehouse Direct • {product.stock > 0 ? `${product.stock} Units In Stock` : 'In-Stock Oahu Upgrade Available'}
                        </span>
                    </div>
                    <div className="overflow-x-auto rounded-2xl border border-white/10 bg-slate-950/90">
                        <table id="technical-specifications" className="scroll-mt-28 md:scroll-mt-48 w-full text-left border-collapse text-xs">
                            <caption className="sr-only">
                                Complete technical specifications, dimensions, electrical circuit requirements, and Oahu Dual-Sizing coverage for {product.name}.
                            </caption>
                            <thead>
                                <tr className="border-b border-white/10 bg-white/[0.03] font-mono text-[10px] uppercase tracking-wider text-slate-400">
                                    <th scope="col" className="py-2.5 px-4 w-1/3">Specification Parameter</th>
                                    <th scope="col" className="py-2.5 px-4">Verified Factory &amp; Oahu Field Value</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5 font-sans text-slate-200">
                                <tr>
                                    <th scope="row" className="py-2.5 px-4 font-mono text-slate-400 font-semibold">Model Name &amp; MPN</th>
                                    <td className="py-2.5 px-4 font-bold text-white">{product.name} ({product.name.match(/\(([^)]+)\)/)?.[1] || product.key_spec || `ID-${product.id}`})</td>
                                </tr>
                                <tr>
                                    <th scope="row" className="py-2.5 px-4 font-mono text-slate-400 font-semibold">Cooling Capacity (BTU/hr)</th>
                                    <td className="py-2.5 px-4 font-mono text-cyan-400 font-bold">{product.id === 16 ? '26" Structural Wall Sleeve (Fits 8k–12k BTU Built-In Chassis)' : (specs?.btu || `${product.btu?.toLocaleString()} BTU`)}</td>
                                </tr>
                                <tr>
                                    <th scope="row" className="py-2.5 px-4 font-mono text-slate-400 font-semibold">Oahu Dual-Sizing Coverage</th>
                                    <td className="py-2.5 px-4">
                                        <strong className="text-amber-300">{specs?.coolingAreaOahu || product.coverage_oahu || 'Oahu Calibrated'}</strong> (Island Single-Wall / Jalousie) &bull; <strong className="text-emerald-300">{specs?.coolingAreaAham || product.coverage_aham || product.coverage}</strong> (AHAM Factory Insulated)
                                    </td>
                                </tr>
                                <tr>
                                    <th scope="row" className="py-2.5 px-4 font-mono text-slate-400 font-semibold">Electrical Circuit &amp; Plug Type</th>
                                    <td className="py-2.5 px-4 font-mono">{specs?.voltage || product.voltage || '115V / 15A'} {specs?.plugType ? `• ${specs.plugType}` : ''} {specs?.amps && specs.amps !== 'N/A' ? `(${specs.amps} / ${specs.watts})` : ''}</td>
                                </tr>
                                {product.id === 16 || !product.btu ? (
                                    <tr>
                                        <th scope="row" className="py-2.5 px-4 font-mono text-slate-400 font-semibold">Structural Materials &amp; Weather Seal</th>
                                        <td className="py-2.5 px-4 font-mono">Heavy-Gauge Galvanized Steel • Baked Enamel Corrosion Shield • Includes RAG13A Exterior Aluminum Grille</td>
                                    </tr>
                                ) : (
                                    <>
                                        <tr>
                                            <th scope="row" className="py-2.5 px-4 font-mono text-slate-400 font-semibold">Sound Level &amp; Efficiency</th>
                                            <td className="py-2.5 px-4 font-mono">{product.noise_level || '44 dB Sleep Mode'} • {specs?.ceerRating || product.ceer_rating || 'High Efficiency'} CEER • R-32 Refrigerant</td>
                                        </tr>
                                        <tr>
                                            <th scope="row" className="py-2.5 px-4 font-mono text-slate-400 font-semibold">Dehumidification &amp; Dry Airflow</th>
                                            <td className="py-2.5 px-4 font-mono">{product.dehumidification || '2.5 Pts/Hr'} Moisture Removal • {product.dry_air_flow_cfm || '250 CFM'} Dry Airflow</td>
                                        </tr>
                                    </>
                                )}
                                <tr>
                                    <th scope="row" className="py-2.5 px-4 font-mono text-slate-400 font-semibold">Chassis Dimensions &amp; Weight</th>
                                    <td className="py-2.5 px-4 font-mono">{product.dimensions || specs?.dimensions || 'Standard Window Fit'} • {product.weight || specs?.weight || '63 lbs'} Net ({product.shipping_weight || specs?.shippingWeight || '72 lbs'} Ship)</td>
                                </tr>
                                <tr>
                                    <th scope="row" className="py-2.5 px-4 font-mono text-slate-400 font-semibold">Minimum Window / Wall Opening</th>
                                    <td className="py-2.5 px-4 font-mono">Min Height: {specs?.minWindowHeight || product.min_window_height || '13"'} • Width Span: {specs?.minWindowWidth || product.min_window_width || '22"'}–{specs?.maxWindowWidth || product.max_window_width || '36"'} ({specs?.chassisType || product.chassis_type || 'Top-Mount'})</td>
                                </tr>
                                <tr>
                                    <th scope="row" className="py-2.5 px-4 font-mono text-slate-400 font-semibold">Waipahu Price, Rebate &amp; Warranty</th>
                                    <td className="py-2.5 px-4 font-mono">
                                        <strong className="text-white">${product.price.toLocaleString()}</strong> Waipahu Direct {(product.subcategory === 'dual_inverter' || product.id === 15) ? '• Qualifies for $45 Hawaii Energy Cash Rebate ' : ''}• {product.warranty || '1-Year Parts & Labor Warranty'}
                                    </td>
                                </tr>
                                <tr>
                                    <th scope="row" className="py-2.5 px-4 font-mono text-slate-400 font-semibold">Oahu Fulfillment &amp; Installation</th>
                                    <td className="py-2.5 px-4">
                                        Free Waipahu Warehouse Pickup by Appointment (94-150 Leoleo St #203), $50 Flat Oahu Delivery, or <Link href="/window-ac-installation" className="text-cyan-400 hover:underline font-semibold">$0 Free In-Home Installation Estimate</Link>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </section>

            {/* Technical & Verification Grid */}
            <section className="px-4 md:px-8 max-w-6xl mx-auto mb-16">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
                    {/* Left Column (66% Width / Span 2) */}
                    <div id="customer-reviews" className="scroll-mt-28 md:scroll-mt-48 lg:col-span-2 space-y-12">
                        {product.id !== 16 && (
                            <ACCalculator
                                productId={product.id}
                                productSubcategory={product.subcategory}
                                productBtu={product.btu || 8000}
                                productName={product.name}
                            />
                        )}
                        <div id="pdp-verified-reviews" className="scroll-mt-28 md:scroll-mt-48">
                            <YelpReviews productId={product.id} />
                        </div>
                    </div>
                    {/* Right Column (33% Width / Span 1) */}
                    <div id="product-faqs" className="scroll-mt-28 md:scroll-mt-48 lg:col-span-1">
                        <FAQAccordion productName={product.name} productId={product.id} />
                    </div>
                </div>
            </section>

            {/* Related Products Snap Slider */}
            <section id="related-models" className="scroll-mt-28 md:scroll-mt-48 px-4 md:px-8 max-w-6xl mx-auto mb-16">
                <RelatedProducts currentProduct={product} />
            </section>

            {/* Inline $0 Fit & Installation Estimate Capture (Zero Multi-Page Bounce) */}
            <div className="px-4 md:px-8 max-w-6xl mx-auto">
                <QuickEstimateCapture
                    defaultService={isWallSleeve ? '26" Thru-The-Wall AC Replacement' : 'Window AC Installation'}
                    defaultNotes={`Model Inquiry: ${product.name} ($${activeUnitPrice}) — requesting $0 fit/installation assessment`}
                    heading={`Need ${product.name} Installed? Request a $0 Free Estimate`}
                    subheading={`By Appointment First • Want our Oahu specialists to verify your jalousie louvers, slider frame, 26" condo wall sleeve, or electrical plug for ${product.name}? Leave your phone number below — zero upfront deposit.`}
                    contextLabel={`PDP: ${product.name}`}
                />
            </div>

            {/* First-Hand Oahu E-E-A-T Authority & Citation Block */}
            <div className="px-4 md:px-8 max-w-6xl mx-auto">
                <OahuEEATAuthorityBar topicTitle={`${product.name} — Oahu Window AC Specifications, Sizing & Installation`} />
            </div>

            {/* Spec Sheet Preview Modal (Desktop Iframe + Mobile Multi-Page Touch Scroll Viewer) */}
            {isSpecModalOpen && specSheetUrl && (
                <div className="fixed inset-0 z-[1000] flex items-center justify-center p-2 sm:p-4 md:p-8 bg-black/90 backdrop-blur-md">
                    <div className="bg-surface-dark border border-border-dark w-full h-[94dvh] md:w-[90vw] md:h-[90vh] rounded-2xl md:rounded-3xl shadow-2xl flex flex-col overflow-hidden relative ring-1 ring-white/20">
                        {/* Modal Header */}
                        <div className="flex items-center justify-between px-4 py-3 md:p-6 border-b border-border-dark bg-slate-950/90 shrink-0 gap-2">
                            <div className="min-w-0 text-left">
                                <h3 className="font-header font-black uppercase text-white tracking-widest text-xs md:text-sm truncate">
                                    Factory Specification Sheet
                                </h3>
                                <p className="text-[10px] font-mono text-cyan-400 truncate">
                                    {product.name} • {specSheetPageCount} {specSheetPageCount === 1 ? 'Page' : 'Pages'}
                                </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                                <a
                                    href={specSheetUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="px-2.5 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-300 font-header font-bold uppercase tracking-wider text-[10px] flex items-center gap-1.5 transition-colors"
                                >
                                    <ExternalLink className="size-3.5" />
                                    <span>Open PDF</span>
                                </a>
                                <button
                                    onClick={() => {
                                        setIsSpecModalOpen(false);
                                        setIsMobilePdfZoomed(false);
                                    }}
                                    aria-label="Close Specification Modal"
                                    className="p-1.5 md:p-2 text-slate-400 hover:text-white bg-white/5 hover:bg-white/10 rounded-lg transition-colors"
                                >
                                    <X className="size-6 md:size-7" />
                                </button>
                            </div>
                        </div>

                        {/* Mobile Quick-Jump & Zoom Toolbar (Visible on Mobile / Touch Devices) */}
                        <div className={cn("bg-slate-900/95 border-b border-white/10 px-3 py-2 flex items-center justify-between gap-2 shrink-0", !isTouchDevice && "md:hidden")}>
                            <div className="flex items-center gap-1.5 overflow-x-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] py-0.5">
                                {product.id === 15 ? (
                                    [
                                        { label: 'p.1 Cover', page: 1 },
                                        { label: 'p.5 R32 Safety', page: 5 },
                                        { label: 'p.9 Controls', page: 9 },
                                        { label: 'p.12 WiFi', page: 12 },
                                        { label: 'p.15 Wall Sleeve Install', page: 15 },
                                        { label: 'p.18 Warranty', page: 18 },
                                    ].map((jump) => (
                                        <button
                                            key={jump.page}
                                            type="button"
                                            onClick={() => {
                                                const el = document.getElementById(`mobile-pdf-page-${jump.page}`);
                                                el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                                            }}
                                            className="px-2 py-1 rounded bg-white/5 hover:bg-cyan-500/20 border border-white/10 hover:border-cyan-500/40 text-[10px] font-mono text-slate-200 whitespace-nowrap shrink-0 transition-colors"
                                        >
                                            {jump.label}
                                        </button>
                                    ))
                                ) : specSheetPageCount > 1 ? (
                                    Array.from({ length: specSheetPageCount }, (_, idx) => idx + 1).map((pageNum) => (
                                        <button
                                            key={pageNum}
                                            type="button"
                                            onClick={() => {
                                                const el = document.getElementById(`mobile-pdf-page-${pageNum}`);
                                                el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                                            }}
                                            className="px-2.5 py-1 rounded bg-white/5 hover:bg-cyan-500/20 border border-white/10 text-[10px] font-mono text-slate-200 whitespace-nowrap shrink-0"
                                        >
                                            Page {pageNum}
                                        </button>
                                    ))
                                ) : (
                                    <span className="text-[10px] font-mono text-slate-400">
                                        Scroll or pinch-zoom to inspect factory specs
                                    </span>
                                )}
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsMobilePdfZoomed(!isMobilePdfZoomed)}
                                className="px-2.5 py-1 rounded bg-primary/15 border border-primary/30 text-cyan-300 text-[10px] font-mono font-bold flex items-center gap-1 shrink-0"
                            >
                                {isMobilePdfZoomed ? <ZoomOut className="size-3.5" /> : <ZoomIn className="size-3.5" />}
                                <span>{isMobilePdfZoomed ? '1x Fit' : '1.5x Zoom'}</span>
                            </button>
                        </div>

                        {/* Viewer Body: Native Multi-Page Scroll on Mobile/Touch, Native PDF Iframe on Desktop */}
                        <div className="grow relative overflow-hidden bg-slate-950">
                            {/* Mobile / Touch Multi-Page High-Res WebP Stack (Fixes Mobile PDF Page 1 Lockup) */}
                            <div
                                ref={mobilePdfScrollRef}
                                className={cn(
                                    "w-full h-full overflow-y-auto overflow-x-auto overscroll-contain p-2 sm:p-4 space-y-4 bg-slate-950",
                                    !isTouchDevice && "md:hidden"
                                )}
                                style={{ WebkitOverflowScrolling: 'touch' }}
                            >
                                {Array.from({ length: specSheetPageCount }, (_, idx) => idx + 1).map((pageNum) => (
                                    <div
                                        key={pageNum}
                                        id={`mobile-pdf-page-${pageNum}`}
                                        className={cn(
                                            "mx-auto bg-white rounded-xl overflow-hidden shadow-xl border border-white/15 transition-all",
                                            isMobilePdfZoomed ? "w-[145%] max-w-none" : "w-full max-w-3xl"
                                        )}
                                    >
                                        <div className="bg-slate-900 px-3 py-1.5 flex items-center justify-between border-b border-slate-800">
                                            <span className="text-[10px] font-mono font-bold text-cyan-400 uppercase tracking-wider">
                                                Page {pageNum} of {specSheetPageCount}
                                            </span>
                                            <span className="text-[10px] font-mono text-slate-400">
                                                {product.name}
                                            </span>
                                        </div>
                                        <img
                                            src={`/assets/specsheets/mobile-pages/${product.id}/page-${pageNum}.webp`}
                                            alt={`${product.name} Factory Specification Sheet - Page ${pageNum} of ${specSheetPageCount}`}
                                            loading={pageNum <= 2 ? "eager" : "lazy"}
                                            className="w-full h-auto block select-none"
                                        />
                                    </div>
                                ))}
                            </div>

                            {/* Desktop Native PDF Iframe (Preserved 100% intact for non-touch desktop) */}
                            {!isTouchDevice && (
                                <iframe
                                    src={specSheetUrl}
                                    className="hidden md:block w-full h-full"
                                    title="Product Specifications PDF"
                                />
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* 3D Caliper Lightbox Modal */}
            {isCaliperLightboxOpen && cutawayImageUrl && (
                <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 md:p-8 bg-black/90 backdrop-blur-md">
                    <div className="bg-[#0a0e14] border border-cyan-500/30 w-full max-w-5xl rounded-3xl shadow-2xl flex flex-col overflow-hidden relative ring-1 ring-cyan-500/20">
                        <div className="flex items-center justify-between p-4 md:p-6 border-b border-white/10 bg-surface-dark/90">
                            <div className="flex items-center gap-3">
                                <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                                    <Ruler className="size-5" />
                                </div>
                                <div>
                                    <h3 className="font-header font-black uppercase text-white tracking-widest text-sm md:text-base">
                                        3D Spatial Fit &amp; Dimension Calipers
                                    </h3>
                                    <p className="text-[10px] text-cyan-400 font-mono">
                                        {product.name} • {isWallSleeve ? '26" Wall Sleeve Spatial Fit' : '3D Spatial Architectural Fit'}
                                    </p>
                                </div>
                            </div>
                            <button 
                                onClick={() => setIsCaliperLightboxOpen(false)} 
                                className="p-2 text-slate-400 hover:text-white transition-colors rounded-xl bg-white/5 hover:bg-white/10"
                            >
                                <X className="size-6" />
                            </button>
                        </div>
                        <div className="relative w-full aspect-[16/10] max-h-[65vh] bg-[#05070a] p-4 flex items-center justify-center overflow-hidden">
                            <Image 
                                src={cutawayImageUrl} 
                                alt={`${product.name} 3D Caliper Dimensions`} 
                                fill 
                                sizes="90vw"
                                quality={75}
                                className="object-contain p-2 md:p-4" 
                                priority
                                unoptimized={cutawayImageUrl.endsWith('.svg')}
                            />
                        </div>
                        <div className="p-4 md:p-6 border-t border-white/10 bg-surface-dark/90 grid grid-cols-2 sm:grid-cols-4 gap-3 text-left">
                            <div className="p-2.5 rounded-xl bg-white/[0.03] border border-white/5">
                                <div className="text-[8px] font-mono text-slate-400 uppercase tracking-widest">
                                    {isWallSleeve ? 'Wall Sleeve Height' : 'Min Window Height'}
                                </div>
                                <div className="text-sm font-bold font-mono text-white mt-0.5">{specs?.minWindowHeight || '16.0"'} H</div>
                            </div>
                            <div className="p-2.5 rounded-xl bg-white/[0.03] border border-white/5">
                                <div className="text-[8px] font-mono text-slate-400 uppercase tracking-widest">
                                    {isWallSleeve ? 'Wall Sleeve Width' : 'Window Width Span'}
                                </div>
                                <div className="text-sm font-bold font-mono text-white mt-0.5">
                                    {isWallSleeve ? '26.0" Standard (RAB26A)' : `${specs?.minWindowWidth || '27"'} – ${specs?.maxWindowWidth || '39"'}`}
                                </div>
                            </div>
                            <div className="p-2.5 rounded-xl bg-white/[0.03] border border-white/5">
                                <div className="text-[8px] font-mono text-slate-400 uppercase tracking-widest">Chassis Type</div>
                                <div className="text-sm font-bold font-header text-cyan-300 mt-0.5">{specs?.chassisType || 'Slide-Out Chassis'}</div>
                            </div>
                            <div className="p-2.5 rounded-xl bg-white/[0.03] border border-white/5">
                                <div className="text-[8px] font-mono text-slate-400 uppercase tracking-widest">Oahu Sizing Standard</div>
                                <div className="text-sm font-bold font-mono text-emerald-400 mt-0.5">{product.coverage_oahu || 'Calibrated'}</div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Mobile & Desktop Sticky Product Purchase Bar */}
            {product && (
                <>
                    {/* Mobile Dock (Slides in when both top & lower buy-boxes scroll off-screen; iOS Home-Indicator Safe-Area Clearance) */}
                    <div
                        style={{ paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 10px)' }}
                        className={cn(
                            "md:hidden fixed bottom-0 inset-x-0 z-40 bg-slate-950/95 backdrop-blur-lg border-t border-cyan-500/20 px-3.5 pt-2 shadow-2xl flex flex-col gap-1.5 transition-all duration-300",
                            isPurchaseBarSticky
                                ? "translate-y-0 opacity-100"
                                : "translate-y-full opacity-0 pointer-events-none"
                        )}
                    >
                        {product.stock > 0 && (
                            <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                                <span className="text-slate-400 truncate">{product.name}</span>
                                <div className="inline-flex rounded-lg bg-slate-900 border border-white/10 p-0.5 shrink-0">
                                    <button
                                        type="button"
                                        onClick={() => setPdpFulfillmentMode('pickup')}
                                        className={cn(
                                            "px-2 py-0.5 rounded-md font-bold uppercase transition-colors",
                                            pdpFulfillmentMode === 'pickup' ? "bg-emerald-500 text-slate-950" : "text-slate-400"
                                        )}
                                    >
                                        Pickup $0
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setPdpFulfillmentMode('delivery')}
                                        className={cn(
                                            "px-2 py-0.5 rounded-md font-bold uppercase transition-colors",
                                            pdpFulfillmentMode === 'delivery' ? "bg-cyan-400 text-slate-950" : "text-slate-400"
                                        )}
                                    >
                                        +$50 Delivery
                                    </button>
                                </div>
                            </div>
                        )}
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex flex-col min-w-0 pr-1">
                                {product.stock <= 0 && (
                                    <span className="text-[10px] font-mono text-slate-400 truncate max-w-[110px]">
                                        {product.name}
                                    </span>
                                )}
                                <span className="text-base font-header font-black text-cyan-400 leading-tight">
                                    ${((isPromo && product.promo_price) ? product.promo_price : product.price).toLocaleString()}
                                </span>
                            </div>
                            <div className="flex items-center gap-1.5 grow justify-end">
                                {product.stock > 0 ? (
                                    <button
                                        type="button"
                                        disabled={expressLoading}
                                        onClick={handlePdpExpressCheckout}
                                        className="h-11 px-3 bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-header font-black text-[11px] uppercase tracking-wider rounded-xl shadow-lg active:scale-95 flex items-center justify-center gap-1 grow max-w-[170px] disabled:opacity-60"
                                    >
                                        {expressLoading ? <Loader2 className="size-4 animate-spin shrink-0" /> : <Lock className="size-3.5 shrink-0" />}
                                        <span>
                                            {expressLoading
                                                ? 'Opening...'
                                                : pdpFulfillmentMode === 'delivery'
                                                    ? `Delivery ($${pdpEstimatedTotal.toFixed(0)})`
                                                    : `Pickup ($${pdpEstimatedTotal.toFixed(0)})`}
                                        </span>
                                    </button>
                                ) : (
                                    (() => {
                                        const candidateIds = isWallSleeve
                                            ? [15, 13, 14, 8, 9]
                                            : product.id === 2
                                            ? [3, 1, 11]
                                            : product.id === 10
                                            ? [7, 9, 6]
                                            : product.id === 7
                                            ? [6, 9, 5]
                                            : [4, 5, 3];
                                        const primaryAlt = candidateIds
                                            .filter((cid) => cid !== product.id)
                                            .map((cid) => liveCatalog.find((p) => p.id === cid) || INITIAL_CATALOG_PRODUCTS.find((p) => p.id === cid))
                                            .find((p): p is Product => Boolean(p && resolveSellableStock(p, p.stock || 0) > 0));
                                        return primaryAlt ? (
                                            <Link
                                                href={`/shop/${generateProductSlug(primaryAlt.id, primaryAlt.name)}`}
                                                className="h-11 px-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-header font-black text-[11px] uppercase tracking-wider rounded-xl shadow-lg active:scale-95 flex items-center justify-center gap-1 grow max-w-[155px]"
                                            >
                                                <span>In-Stock Alt (${primaryAlt.price}) &rarr;</span>
                                            </Link>
                                        ) : null;
                                    })()
                                )}
                                <button
                                    type="button"
                                    onClick={() => {
                                        if (product.stock <= 0) {
                                            if (typeof window !== 'undefined') {
                                                window.dispatchEvent(new CustomEvent('ahac:expand-preorder'));
                                                document.getElementById('product-purchase-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                                            }
                                            return;
                                        }
                                        if (typeof window !== 'undefined') {
                                            trackAbCtaClick('exp_pdp_buybox_cta', pdpAbVariant, 'pdp_mobile_sticky_hold');
                                            const prefillPayload = {
                                                service: isWallSleeve ? '26" Thru-The-Wall AC Replacement' : 'Window AC Installation',
                                                notes: `Hold / Quote request for ${product.name} ($${activeUnitPrice.toLocaleString()})`,
                                            };
                                            window.dispatchEvent(new CustomEvent('ahac:prefill-estimate', { detail: prefillPayload }));
                                            window.dispatchEvent(
                                                new CustomEvent('ahac:open-pdp-callback', {
                                                    detail: {
                                                        mode: 'pickup',
                                                        ...prefillPayload,
                                                    },
                                                })
                                            );
                                        }
                                    }}
                                    className="h-11 px-2.5 bg-slate-900 border border-cyan-500/40 text-cyan-300 font-header font-bold text-[11px] uppercase tracking-wider rounded-xl active:scale-95 flex items-center justify-center gap-1 shrink-0"
                                >
                                    <span>{product.stock > 0 ? 'Hold / $0 Est.' : '$0 Waitlist'}</span>
                                </button>
                                <a
                                    href="tel:808-488-1111"
                                    onClick={() => trackFunnelEvent('click_to_call', { category: 'PDP Conversion', cta_location: 'pdp_mobile_sticky_dock', phone_number: '808-488-1111' })}
                                    className="h-11 w-11 shrink-0 bg-slate-800 border border-white/10 text-white rounded-xl flex items-center justify-center active:scale-95"
                                    aria-label="Call Waipahu Warehouse Dispatch"
                                >
                                    <Phone className="size-4 text-cyan-400" />
                                </a>
                            </div>
                        </div>
                    </div>

                    {/* Desktop Sticky Purchase Bar (Slides in smoothly when #product-purchase-section scrolls out of view) */}
                    <div
                        className={cn(
                            "hidden md:block fixed bottom-0 inset-x-0 z-40 bg-slate-950/95 backdrop-blur-xl border-t border-cyan-500/25 shadow-[0_-15px_40px_rgba(0,0,0,0.75)] transition-all duration-300",
                            isPurchaseBarSticky
                                ? "translate-y-0 opacity-100"
                                : "translate-y-full opacity-0 pointer-events-none"
                        )}
                    >
                        <div className="max-w-6xl mx-auto px-6 py-3 flex items-center justify-between gap-6">
                            <div className="flex items-center gap-4 min-w-0">
                                {productImages[0] && (
                                    <div className="relative w-12 h-12 rounded-xl bg-slate-900 border border-white/10 overflow-hidden shrink-0">
                                        <Image
                                            src={productImages[0]}
                                            alt={product.name}
                                            width={48}
                                            height={48}
                                            quality={70}
                                            className="object-contain p-1 w-12 h-12"
                                            unoptimized={productImages[0].endsWith('.svg')}
                                        />
                                    </div>
                                )}
                                <div className="min-w-0 text-left">
                                    <div className="flex items-center gap-2.5">
                                        <span className="font-header font-black text-white text-sm uppercase tracking-tight truncate">
                                            {product.name}
                                        </span>
                                        <StockBadge stock={product.stock} />
                                    </div>
                                    <div className="text-[11px] font-mono text-slate-400 flex items-center gap-3 mt-0.5">
                                        <span>{specs?.coolingAreaOahu} (Island)</span>
                                        <span>•</span>
                                        <span>{specs?.voltage}</span>
                                        <span>•</span>
                                        <span className="text-emerald-400">Free Waipahu Pickup or $50 Delivery</span>
                                    </div>
                                </div>
                            </div>

                            <div className="flex items-center gap-2.5 shrink-0">
                                {product.stock > 0 && (
                                    <div className="inline-flex rounded-xl bg-slate-900 border border-white/10 p-1 text-[10px] font-mono">
                                        <button
                                            type="button"
                                            onClick={() => setPdpFulfillmentMode('pickup')}
                                            className={cn(
                                                "px-2.5 py-1.5 rounded-lg font-bold uppercase transition-colors",
                                                pdpFulfillmentMode === 'pickup' ? "bg-emerald-500 text-slate-950" : "text-slate-400 hover:text-white"
                                            )}
                                        >
                                            Pickup $0
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setPdpFulfillmentMode('delivery')}
                                            className={cn(
                                                "px-2.5 py-1.5 rounded-lg font-bold uppercase transition-colors",
                                                pdpFulfillmentMode === 'delivery' ? "bg-cyan-400 text-slate-950" : "text-slate-400 hover:text-white"
                                            )}
                                        >
                                            +$50 Delivery
                                        </button>
                                    </div>
                                )}
                                <div className="text-right pr-1">
                                    <div className="text-[9px] font-mono uppercase tracking-widest text-slate-400">Waipahu Direct</div>
                                    <div className="text-2xl font-header font-black text-cyan-400 leading-none">
                                        ${((isPromo && product.promo_price) ? product.promo_price : product.price).toLocaleString()}
                                    </div>
                                </div>
                                {product.stock > 0 ? (
                                    <button
                                        type="button"
                                        disabled={expressLoading}
                                        onClick={handlePdpExpressCheckout}
                                        className="h-11 px-5 bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 font-header font-black text-xs uppercase tracking-wider rounded-xl shadow-[0_0_25px_rgba(16,185,129,0.35)] active:scale-95 transition-all flex items-center gap-2 disabled:opacity-60"
                                    >
                                        {expressLoading ? <Loader2 className="size-4 animate-spin shrink-0" /> : <Lock className="size-4 shrink-0" />}
                                        <span>
                                            {expressLoading
                                                ? 'Opening Checkout...'
                                                : pdpFulfillmentMode === 'delivery'
                                                    ? `Delivery ($${pdpEstimatedTotal.toFixed(0)}) • Apple Pay / Card`
                                                    : `Pickup ($${pdpEstimatedTotal.toFixed(0)}) • Apple Pay / Card`}
                                        </span>
                                    </button>
                                ) : (
                                    (() => {
                                        const candidateIds = isWallSleeve
                                            ? [15, 13, 14, 8, 9]
                                            : product.id === 2
                                            ? [3, 1, 11]
                                            : product.id === 10
                                            ? [7, 9, 6]
                                            : product.id === 7
                                            ? [6, 9, 5]
                                            : [4, 5, 3];
                                        const primaryAlt = candidateIds
                                            .filter((cid) => cid !== product.id)
                                            .map((cid) => liveCatalog.find((p) => p.id === cid) || INITIAL_CATALOG_PRODUCTS.find((p) => p.id === cid))
                                            .find((p): p is Product => Boolean(p && resolveSellableStock(p, p.stock || 0) > 0));
                                        return primaryAlt ? (
                                            <Link
                                                href={`/shop/${generateProductSlug(primaryAlt.id, primaryAlt.name)}`}
                                                className="h-11 px-5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-header font-black text-xs uppercase tracking-wider rounded-xl shadow-lg active:scale-95 transition-all flex items-center gap-1.5"
                                            >
                                                <span>View In-Stock Alternative (${primaryAlt.price}) &rarr;</span>
                                            </Link>
                                        ) : null;
                                    })()
                                )}
                                <button
                                    type="button"
                                    onClick={() => {
                                        if (product.stock <= 0) {
                                            if (typeof window !== 'undefined') {
                                                window.dispatchEvent(new CustomEvent('ahac:expand-preorder'));
                                                document.getElementById('product-purchase-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                                            }
                                            return;
                                        }
                                        if (typeof window !== 'undefined') {
                                            const prefillPayload = {
                                                service: isWallSleeve ? '26" Thru-The-Wall AC Replacement' : 'Window AC Installation',
                                                notes: `Hold / Quote request for ${product.name} ($${activeUnitPrice.toLocaleString()})`,
                                            };
                                            window.dispatchEvent(new CustomEvent('ahac:prefill-estimate', { detail: prefillPayload }));
                                            window.dispatchEvent(
                                                new CustomEvent('ahac:open-pdp-callback', {
                                                    detail: {
                                                        mode: 'pickup',
                                                        ...prefillPayload,
                                                    },
                                                })
                                            );
                                        }
                                    }}
                                    className="h-11 px-4 bg-slate-900 hover:bg-slate-800 border border-cyan-500/40 text-cyan-300 hover:text-white font-header font-bold text-xs uppercase tracking-wider rounded-xl transition-all flex items-center gap-1.5"
                                >
                                    <Calendar className="size-3.5 text-cyan-400" />
                                    <span>{product.stock > 0 ? 'Hold / $0 Fit Est.' : '$0 Priority Waitlist'}</span>
                                </button>
                                <a
                                    href="tel:808-488-1111"
                                    onClick={() => trackFunnelEvent('click_to_call', { category: 'PDP Conversion', cta_location: 'pdp_desktop_sticky_dock', phone_number: '808-488-1111' })}
                                    className="h-11 px-4 bg-slate-800 hover:bg-slate-700 border border-white/10 text-white font-header font-bold text-xs uppercase tracking-wider rounded-xl transition-all flex items-center gap-1.5"
                                >
                                    <Phone className="size-3.5 text-cyan-400" />
                                    <span>(808) 488-1111</span>
                                </a>
                            </div>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}
