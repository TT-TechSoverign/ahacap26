'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { 
    Check, 
    ShoppingCart, 
    Zap, 
    Volume2, 
    Maximize2, 
    Truck, 
    Warehouse, 
    Sparkles, 
    ChevronRight,
    SlidersHorizontal,
    Lock,
    Loader2
} from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { Product } from '@/types/inventory';
import { startExpressPickupCheckout } from '@/lib/express-pickup';
import { fetchLiveCatalogProducts } from '@/lib/use-live-inventory';
import { trackFunnelEvent } from '@/lib/tracking';
import { isCampaignActive } from '@/lib/utils';
import { hasValidPromoPrice } from '@/lib/quick-find';

interface WarehouseProduct extends Product {
    slug: string;
    modelNumber: string;
    idealFor: string;
    plugType: string;
    hecoMonthly: string;
    badge?: string;
    rebateAmount: number;
    coverageAham?: string;
    coverageOahu?: string;
    minWindowHeight?: string;
    minWindowWidth?: string;
    maxWindowWidth?: string;
    chassisType?: string;
    netWeight?: string;
}

const WAREHOUSE_INVENTORY: WarehouseProduct[] = [
    {
        id: 1,
        slug: "1-lg-dual-inverter-6-000-btu-lw6023ivsm",
        name: "LG Dual Inverter 6,000 BTU (LW6023IVSM)",
        modelNumber: "LW6023IVSM",
        price: 560,
        promo_price: null,
        stock: 14,
        category: "WINDOW_AC",
        subcategory: "dual_inverter",
        btu: 6000,
        voltage: "115V / 15 Amp",
        coverage: "Up to 260 sq. ft. (AHAM) • Up to 220 sq. ft. (Oahu)",
        coverageAham: "Up to 260 sq. ft.",
        coverageOahu: "Up to 220 sq. ft.",
        minWindowHeight: '13"',
        minWindowWidth: '22"',
        maxWindowWidth: '36"',
        chassisType: "Top-Down Fixed",
        netWeight: "63 lbs",
        noise_level: "44 / 54 dB",
        dehumidification: "1.4 Pts/Hr",
        idealFor: "Small Bedroom / Nursery / Home Office",
        plugType: "Standard 115V (NEMA 5-15P)",
        hecoMonthly: "~$32 / mo",
        rebateAmount: 45,
        badge: "★ #1 Oahu Best Seller",
        image_url: "/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp"
    },
    {
        id: 2,
        slug: "2-lg-dual-inverter-8-000-btu-lw8022ivsm",
        name: "LG Dual Inverter 8,000 BTU (LW8022IVSM)",
        modelNumber: "LW8022IVSM",
        price: 595,
        promo_price: null,
        stock: 0,
        category: "WINDOW_AC",
        subcategory: "dual_inverter",
        btu: 8000,
        voltage: "115V / 15 Amp",
        coverage: "Up to 350 sq. ft. (AHAM) • Up to 280 sq. ft. (Oahu)",
        coverageAham: "Up to 350 sq. ft.",
        coverageOahu: "Up to 280 sq. ft.",
        minWindowHeight: '13"',
        minWindowWidth: '22"',
        maxWindowWidth: '36"',
        chassisType: "Top-Down Fixed",
        netWeight: "58 lbs",
        noise_level: "44 / 54 dB",
        dehumidification: "2.5 Pts/Hr",
        idealFor: "Master Bedroom / Standard Suite",
        plugType: "Standard 115V (NEMA 5-15P)",
        hecoMonthly: "~$38 / mo",
        rebateAmount: 45,
        badge: "15.5 CEER Dual Inverter",
        image_url: "/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp"
    },
    {
        id: 3,
        slug: "3-lg-dual-inverter-10-000-btu-lw1022ivsm",
        name: "LG Dual Inverter 10,000 BTU (LW1022IVSM)",
        modelNumber: "LW1022IVSM",
        price: 650,
        promo_price: null,
        stock: 12,
        category: "WINDOW_AC",
        subcategory: "dual_inverter",
        btu: 10000,
        voltage: "115V / 15 Amp",
        coverage: "Up to 450 sq. ft. (AHAM) • Up to 330 sq. ft. (Oahu)",
        coverageAham: "Up to 450 sq. ft.",
        coverageOahu: "Up to 330 sq. ft.",
        minWindowHeight: '13"',
        minWindowWidth: '22"',
        maxWindowWidth: '36"',
        chassisType: "Top-Mount Fixed",
        netWeight: "63 lbs",
        noise_level: "44 / 58 dB",
        dehumidification: "2.9 Pts/Hr",
        idealFor: "Studio Apartment / Large Master Suite",
        plugType: "Standard 115V (NEMA 5-15P)",
        hecoMonthly: "~$44 / mo",
        rebateAmount: 45,
        badge: "ENERGY STAR® Most Efficient",
        image_url: "/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp"
    },
    {
        id: 4,
        slug: "4-lg-dual-inverter-12-000-btu-lw1222ivsm",
        name: "LG Dual Inverter 12,000 BTU (LW1222IVSM)",
        modelNumber: "LW1222IVSM",
        price: 745,
        promo_price: null,
        stock: 19,
        category: "WINDOW_AC",
        subcategory: "dual_inverter",
        btu: 12000,
        voltage: "115V / 15 Amp",
        coverage: "Up to 550 sq. ft. (AHAM) • Up to 380 sq. ft. (Oahu)",
        coverageAham: "Up to 550 sq. ft.",
        coverageOahu: "Up to 380 sq. ft.",
        minWindowHeight: '16"',
        minWindowWidth: '27"',
        maxWindowWidth: '39"',
        chassisType: "Slide In-Out",
        netWeight: "85 lbs",
        noise_level: "44 / 58 dB",
        dehumidification: "3.8 Pts/Hr",
        idealFor: "Living Room / Open Lanai Enclosure",
        plugType: "Standard 115V (NEMA 5-15P)",
        hecoMonthly: "~$48 / mo",
        rebateAmount: 45,
        badge: "Gold Fin™ Salt Corrosion Shield",
        image_url: "/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp"
    },
    {
        id: 5,
        slug: "5-lg-dual-inverter-14-000-btu-lw1522fvsm",
        name: "LG Dual Inverter 14,000 BTU (LW1522FVSM)",
        modelNumber: "LW1522FVSM",
        price: 785,
        promo_price: null,
        stock: 40,
        category: "WINDOW_AC",
        subcategory: "dual_inverter",
        btu: 14000,
        voltage: "115V / 15 Amp",
        coverage: "Up to 700 sq. ft. (AHAM) • Up to 450 sq. ft. (Oahu)",
        coverageAham: "Up to 700 sq. ft.",
        coverageOahu: "Up to 450 sq. ft.",
        minWindowHeight: '16"',
        minWindowWidth: '27"',
        maxWindowWidth: '39"',
        chassisType: "Slide In-Out",
        netWeight: "91 lbs",
        noise_level: "44 / 58 dB",
        dehumidification: "4.2 Pts/Hr",
        idealFor: "Large Living Area / Open Kitchen",
        plugType: "Standard 115V (NEMA 5-15P)",
        hecoMonthly: "~$58 / mo",
        rebateAmount: 45,
        badge: "Maximum Standard 115V Power",
        image_url: "/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp"
    },
    {
        id: 6,
        slug: "6-lg-dual-inverter-18-000-btu-lw1822ivsm",
        name: "LG Dual Inverter 18,000 BTU (LW1822IVSM)",
        modelNumber: "LW1822IVSM",
        price: 925,
        promo_price: null,
        stock: 6,
        category: "WINDOW_AC",
        subcategory: "dual_inverter",
        btu: 18000,
        voltage: "208/230V / 15 Amp",
        coverage: "Up to 1,000 sq. ft. (AHAM) • Up to 600 sq. ft. (Oahu)",
        coverageAham: "Up to 1,000 sq. ft.",
        coverageOahu: "Up to 600 sq. ft.",
        minWindowHeight: '19"',
        minWindowWidth: '29"',
        maxWindowWidth: '41"',
        chassisType: "Slide In-Out",
        netWeight: "112 lbs",
        noise_level: "44 / 59 dB",
        dehumidification: "4.2 Pts/Hr",
        idealFor: "Open Concept / Vaulted Ceilings",
        plugType: "208/230V 15A (NEMA 6-15P)",
        hecoMonthly: "~$68 / mo",
        rebateAmount: 45,
        badge: "500 CFM High-Velocity Throw",
        image_url: "/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp"
    },
    {
        id: 7,
        slug: "7-lg-dual-inverter-23-500-btu-lw2422ivsm",
        name: "LG Dual Inverter 23,500 BTU (LW2422IVSM)",
        modelNumber: "LW2422IVSM",
        price: 1025,
        promo_price: null,
        stock: 13,
        category: "WINDOW_AC",
        subcategory: "dual_inverter",
        btu: 23500,
        voltage: "208/230V / 15 Amp",
        coverage: "Up to 1,440 sq. ft. (AHAM) • Up to 800 sq. ft. (Oahu)",
        coverageAham: "Up to 1,440 sq. ft.",
        coverageOahu: "Up to 800 sq. ft.",
        minWindowHeight: '19"',
        minWindowWidth: '29"',
        maxWindowWidth: '41"',
        chassisType: "Slide In-Out",
        netWeight: "112 lbs",
        noise_level: "53 / 62 dB",
        dehumidification: "5.6 Pts/Hr",
        idealFor: "Commercial Space / Multi-Room Great Room",
        plugType: "208/230V 15A (NEMA 6-15P)",
        hecoMonthly: "~$82 / mo",
        rebateAmount: 45,
        badge: "Flagship 23,500 BTU Cooling",
        image_url: "/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp"
    },
    {
        id: 8,
        slug: "8-lg-7-600-btu-lw8023hrsm",
        name: "LG 7,600 BTU (LW8023HRSM)",
        modelNumber: "LW8023HRSM",
        price: 650,
        promo_price: null,
        stock: 38,
        category: "WINDOW_AC",
        subcategory: "universal_fit",
        btu: 7600,
        voltage: "115V / 15 Amp",
        coverage: "Up to 320 sq. ft. (AHAM) • Up to 260 sq. ft. (Oahu)",
        coverageAham: "Up to 320 sq. ft.",
        coverageOahu: "Up to 260 sq. ft.",
        minWindowHeight: '14"',
        minWindowWidth: '22"',
        maxWindowWidth: '36"',
        chassisType: "Slide In-Out (Wall/Window)",
        netWeight: "66 lbs",
        noise_level: "50 / 52 dB",
        dehumidification: "2.1 Pts/Hr",
        idealFor: "Upland Bedrooms (Mililani / Wahiawa / Nuuanu)",
        plugType: "Standard 115V (NEMA 5-15P)",
        hecoMonthly: "~$39 / mo",
        rebateAmount: 0,
        badge: "Cool + Supplemental Heat",
        image_url: "/assets/window-unit-images/lg-universal-fit-unit-photos-1600x1000/LW8023HRSM.webp"
    },
    {
        id: 9,
        slug: "9-lg-18-000-btu-lw1823hrsm",
        name: "LG 18,000 BTU (LW1823HRSM)",
        modelNumber: "LW1823HRSM",
        price: 925,
        promo_price: null,
        stock: 10,
        category: "WINDOW_AC",
        subcategory: "universal_fit",
        btu: 18000,
        voltage: "208/230V / 20 Amp",
        coverage: "Up to 1,000 sq. ft. (AHAM) • Up to 600 sq. ft. (Oahu)",
        coverageAham: "Up to 1,000 sq. ft.",
        coverageOahu: "Up to 600 sq. ft.",
        minWindowHeight: '18"',
        minWindowWidth: '29"',
        maxWindowWidth: '41"',
        chassisType: "Slide In-Out (Wall/Window)",
        netWeight: "132 lbs",
        noise_level: "57 / 61 dB",
        dehumidification: "5.4 Pts/Hr",
        idealFor: "Large Living Room • Cool + Heat",
        plugType: "208/230V 20A (NEMA 6-20P)",
        hecoMonthly: "~$70 / mo",
        rebateAmount: 0,
        badge: "18k Cool + Heat Mode",
        image_url: "/assets/window-unit-images/lg-universal-fit-unit-photos-1600x1000/LW1823HRSM.webp"
    },
    {
        id: 10,
        slug: "10-lg-23-000-btu-lw2423hrsm",
        name: "LG 23,000 BTU (LW2423HRSM)",
        modelNumber: "LW2423HRSM",
        price: 1025,
        promo_price: null,
        stock: 0,
        category: "WINDOW_AC",
        subcategory: "universal_fit",
        btu: 23000,
        voltage: "208/230V / 20 Amp",
        coverage: "Up to 1,400 sq. ft. (AHAM) • Up to 780 sq. ft. (Oahu)",
        coverageAham: "Up to 1,400 sq. ft.",
        coverageOahu: "Up to 780 sq. ft.",
        minWindowHeight: '18"',
        minWindowWidth: '29"',
        maxWindowWidth: '41"',
        chassisType: "Slide In-Out (Wall/Window)",
        netWeight: "141 lbs",
        noise_level: "62 / 64 dB",
        dehumidification: "7.5 Pts/Hr",
        idealFor: "Great Room / Whole Floor • Cool + Heat",
        plugType: "208/230V 20A (NEMA 6-20P)",
        hecoMonthly: "~$84 / mo",
        rebateAmount: 0,
        badge: "23k Cool + Heat Titan",
        image_url: "/assets/window-unit-images/lg-universal-fit-unit-photos-1600x1000/LW2423HRSM.webp"
    },
    {
        id: 11,
        slug: "11-lg-8-000-btu-lw8024rd",
        name: "LG 8,000 BTU (LW8024RD)",
        modelNumber: "LW8024RD",
        price: 395,
        promo_price: null,
        stock: 17,
        category: "WINDOW_AC",
        subcategory: "base",
        btu: 8000,
        voltage: "115V / 15 Amp",
        coverage: "Up to 350 sq. ft. (AHAM) • Up to 280 sq. ft. (Oahu)",
        coverageAham: "Up to 350 sq. ft.",
        coverageOahu: "Up to 280 sq. ft.",
        minWindowHeight: '13"',
        minWindowWidth: '22"',
        maxWindowWidth: '36"',
        chassisType: "Top-Mount Fixed",
        netWeight: "58 lbs",
        noise_level: "52 / 58 dB",
        dehumidification: "2.1 Pts/Hr",
        idealFor: "Bedroom / Rental / Budget Cooling",
        plugType: "Standard 115V (NEMA 5-15P)",
        hecoMonthly: "~$45 / mo",
        rebateAmount: 0,
        badge: "$395 Waipahu Value Pick",
        image_url: "/assets/window-unit-images/lg-base-standard-units/lg-base-standard-lw8024rd-front-1600x1000.webp"
    },
    {
        id: 12,
        slug: "12-lg-12-000-btu-lw1217ersm1",
        name: "LG 12,000 BTU (LW1217ERSM1)",
        modelNumber: "LW1217ERSM1",
        price: 625,
        promo_price: null,
        stock: 20,
        category: "WINDOW_AC",
        subcategory: "base",
        btu: 12000,
        voltage: "115V / 15 Amp",
        coverage: "Up to 550 sq. ft. (AHAM) • Up to 380 sq. ft. (Oahu)",
        coverageAham: "Up to 550 sq. ft.",
        coverageOahu: "Up to 380 sq. ft.",
        minWindowHeight: '16"',
        minWindowWidth: '27"',
        maxWindowWidth: '39"',
        chassisType: "Slide In-Out",
        netWeight: "82 lbs",
        noise_level: "52 / 59 dB",
        dehumidification: "3.8 Pts/Hr",
        idealFor: "Living Room / Standard 115V Window Opening",
        plugType: "Standard 115V (NEMA 5-15P)",
        hecoMonthly: "~$54 / mo",
        rebateAmount: 0,
        badge: "12.0 CEER Smart ThinQ® WiFi",
        image_url: "/assets/window-unit-images/lg-base-standard-units/lg-base-standard-lw8024rd-front-1600x1000.webp"
    },
    {
        id: 13,
        slug: "13-ge-8-200-btu-ajcq08awj",
        name: "GE 8,200 BTU (AJCQ08AWJ)",
        modelNumber: "AJCQ08AWJ",
        price: 1000,
        promo_price: null,
        stock: 5,
        category: "WINDOW_AC",
        subcategory: "ge",
        btu: 8200,
        voltage: "115V / 15 Amp",
        coverage: "Up to 350 sq. ft. (AHAM) • Up to 290 sq. ft. (Oahu)",
        coverageAham: "Up to 350 sq. ft.",
        coverageOahu: "Up to 290 sq. ft.",
        minWindowHeight: '15.8" Sleeve',
        minWindowWidth: '26"',
        maxWindowWidth: '26"',
        chassisType: 'True 26" Built-In Slide-In',
        netWeight: "74 lbs",
        noise_level: "54 / 59 dB",
        dehumidification: "2.1 Pts/Hr",
        idealFor: '26" Thru-The-Wall Condo Sleeves (Bedroom / Studio)',
        plugType: "Standard 115V (NEMA 5-15P)",
        hecoMonthly: "~$46 / mo",
        rebateAmount: 0,
        badge: 'True 26" Built-In Fit • 2-Yr Warranty',
        image_url: "/assets/window-unit-images/ge-units/ge-performance-series-unit-photos-1600x1000/ge-performance-series-front-1600x1000.webp"
    },
    {
        id: 14,
        slug: "14-ge-10-000-btu-ajcq10awj",
        name: "GE 10,000 BTU (AJCQ10AWJ)",
        modelNumber: "AJCQ10AWJ",
        price: 1100,
        promo_price: null,
        stock: 1,
        category: "WINDOW_AC",
        subcategory: "ge",
        btu: 10000,
        voltage: "115V / 15 Amp",
        coverage: "Up to 450 sq. ft. (AHAM) • Up to 340 sq. ft. (Oahu)",
        coverageAham: "Up to 450 sq. ft.",
        coverageOahu: "Up to 340 sq. ft.",
        minWindowHeight: '15.8" Sleeve',
        minWindowWidth: '26"',
        maxWindowWidth: '26"',
        chassisType: 'True 26" Built-In Slide-In',
        netWeight: "77 lbs",
        noise_level: "55 / 61 dB",
        dehumidification: "2.7 Pts/Hr",
        idealFor: '26" Thru-The-Wall Condo Sleeves (Master / Living)',
        plugType: "Standard 115V (NEMA 5-15P)",
        hecoMonthly: "~$52 / mo",
        rebateAmount: 0,
        badge: 'True 26" Built-In • SmartHQ™ WiFi',
        image_url: "/assets/window-unit-images/ge-units/ge-performance-series-unit-photos-1600x1000/ge-performance-series-front-1600x1000.webp"
    },
    {
        id: 15,
        slug: "15-ge-12-000-btu-ajcq12axxwa",
        name: "GE 12,000 BTU (AJCQ12AXXWA)",
        modelNumber: "AJCQ12AXXWA",
        price: 1200,
        promo_price: null,
        stock: 5,
        category: "WINDOW_AC",
        subcategory: "ge",
        btu: 12000,
        voltage: "115V / 15 Amp",
        coverage: "Up to 550 sq. ft. (AHAM) • Up to 390 sq. ft. (Oahu)",
        coverageAham: "Up to 550 sq. ft.",
        coverageOahu: "Up to 390 sq. ft.",
        minWindowHeight: '15.8" Sleeve',
        minWindowWidth: '26"',
        maxWindowWidth: '26"',
        chassisType: 'True 26" Built-In Slide-In',
        netWeight: "92.2 lbs",
        noise_level: "48 / 56 dB",
        dehumidification: "3.4 Pts/Hr",
        idealFor: '26" Thru-The-Wall Condo Living Rooms (115V Inverter)',
        plugType: "Standard 115V (NEMA 5-15P)",
        hecoMonthly: "~$49 / mo",
        rebateAmount: 45,
        badge: "Variable-Speed R32 Inverter",
        image_url: "/assets/window-unit-images/ge-units/ge-performance-series-unit-photos-1600x1000/ge-AJCQ12AXXWA-115V-Front-1600x1000.webp"
    },
    {
        id: 16,
        slug: "16-ge-rab26a-wall-casement",
        name: "GE RAB26A Wall Casement",
        modelNumber: "RAB26A",
        price: 275,
        promo_price: null,
        stock: 5,
        category: "WINDOW_AC",
        subcategory: "casement",
        btu: 0,
        voltage: "N/A",
        coverage: 'Universal 26" Standard',
        coverageAham: '26" Structural Sleeve',
        coverageOahu: "Condo Thru-Wall Fit",
        minWindowHeight: '15.75" Wall',
        minWindowWidth: '26"',
        maxWindowWidth: '26"',
        chassisType: "Galvanized Wall Sleeve",
        netWeight: "20.5 lbs",
        noise_level: "N/A",
        dehumidification: "N/A",
        idealFor: '26" Structural Thru-Wall Sleeve & RAG13A Grille',
        plugType: "Mechanical Wall Sleeve",
        hecoMonthly: "N/A",
        rebateAmount: 0,
        badge: 'Heavy-Gauge Steel + RAG13A Grille',
        image_url: "/assets/window-unit-images/ge-units/rab26a-ge-lg-universal-casement-slider-1600x1000/RAB26A.webp"
    }
];

const WAREHOUSE_PROVEN_SELLER_ORDER = [1, 5, 3, 11, 6, 7, 15, 13, 8, 9, 12, 4, 14, 16, 2, 10];
const WAREHOUSE_RANK_MAP = new Map(WAREHOUSE_PROVEN_SELLER_ORDER.map((pid, idx) => [pid, idx]));

export function WarehouseInventoryGrid() {
    const { items: cartItems, addToCart, openCart, syncInventory } = useCart();
    const [activeTab, setActiveTab] = useState<'all' | '115v' | '230v' | 'bedroom' | 'living' | 'wall'>('all');
    const [addedId, setAddedId] = useState<number | null>(null);
    const [expressLoadingId, setExpressLoadingId] = useState<number | null>(null);
    const [expressError, setExpressError] = useState<{ id: number; message: string } | null>(null);
    const [fulfillmentMode, setFulfillmentMode] = useState<'pickup' | 'delivery'>('pickup');
    const [inventory, setInventory] = useState<WarehouseProduct[]>(WAREHOUSE_INVENTORY);
    const isPromo = isCampaignActive();

    React.useEffect(() => {
        let isMounted = true;
        async function fetchLiveWarehouseStock(force = false) {
            try {
                const liveProducts = await fetchLiveCatalogProducts(force);
                if (!isMounted || !Array.isArray(liveProducts)) return;
                const liveMap = new Map(liveProducts.map((p) => [p.id, p]));
                setInventory(
                    WAREHOUSE_INVENTORY.map((fallback) => {
                        const live = liveMap.get(fallback.id);
                        if (!live) return fallback;
                        return {
                            ...fallback,
                            stock: typeof (live as any).sellable_stock === 'number' ? (live as any).sellable_stock : live.stock,
                            price: live.price,
                            promo_price: live.promo_price ?? null,
                            coverage: live.coverage || fallback.coverage,
                            coverageAham: live.coverage_aham || fallback.coverageAham,
                            coverageOahu: live.coverage_oahu || fallback.coverageOahu,
                            noise_level: live.noise_level || fallback.noise_level,
                            dehumidification: live.dehumidification || fallback.dehumidification
                        };
                    })
                );
            } catch (err) {
                console.error('Failed to sync warehouse inventory:', err);
            }
        }
        fetchLiveWarehouseStock(false);
        const onPageShow = () => setExpressLoadingId(null);
        const onRefresh = () => fetchLiveWarehouseStock(true);
        window.addEventListener('pageshow', onPageShow);
        window.addEventListener('ahac:inventory-refresh', onRefresh);
        return () => {
            isMounted = false;
            window.removeEventListener('pageshow', onPageShow);
            window.removeEventListener('ahac:inventory-refresh', onRefresh);
        };
    }, []);

    const filtered = inventory
        .filter(item => {
            if (activeTab === '115v') return item.voltage?.includes('115V');
            if (activeTab === '230v') return item.voltage?.includes('230V');
            if (activeTab === 'bedroom') return (item.btu || 0) > 0 && (item.btu || 0) <= 10000;
            if (activeTab === 'living') return (item.btu || 0) >= 12000;
            if (activeTab === 'wall') return item.subcategory === 'ge' || item.subcategory === 'casement' || item.subcategory === 'universal_fit';
            return true;
        })
        .sort((a, b) => {
            const aInStock = a.stock > 0 ? 0 : 1;
            const bInStock = b.stock > 0 ? 0 : 1;
            if (aInStock !== bInStock) return aInStock - bInStock;
            // Always place non-AC wall casement sleeve (btu === 0 / ID 16) after in-stock Window AC units
            const aIsSleeve = (a.btu || 0) <= 0 ? 1 : 0;
            const bIsSleeve = (b.btu || 0) <= 0 ? 1 : 0;
            if (aIsSleeve !== bIsSleeve) return aIsSleeve - bIsSleeve;
            const aRank = WAREHOUSE_RANK_MAP.get(a.id) ?? 999;
            const bRank = WAREHOUSE_RANK_MAP.get(b.id) ?? 999;
            if (aRank !== bRank) return aRank - bRank;
            return (a.btu || 0) - (b.btu || 0);
        });

    const handleAddToCart = (product: WarehouseProduct) => {
        if (product.stock <= 0) return;
        const activePrice = (isPromo && hasValidPromoPrice(product.price, product.promo_price)) ? Number(product.promo_price) : product.price;
        trackFunnelEvent('add_to_cart_warehouse', {
            product_id: product.id,
            model: product.modelNumber,
            btu: product.btu,
            price: activePrice,
            location: 'oahu-window-ac-warehouse'
        });

        addToCart(
            {
                id: product.id,
                name: product.name,
                price: activePrice,
                promo_price: product.promo_price ?? null,
                stock: product.stock,
                category: product.category,
                subcategory: product.subcategory,
                image_url: product.image_url,
                btu: product.btu,
                voltage: product.voltage,
                coverage: product.coverage,
                coverage_aham: product.coverageAham,
                coverage_oahu: product.coverageOahu,
                key_spec: product.modelNumber,
                noise_level: product.noise_level,
            },
            { fulfillmentMode: 'delivery' }
        );

        setAddedId(product.id);
        openCart();
        setTimeout(() => setAddedId(null), 2500);
    };

    const handleExpressPickup = async (product: WarehouseProduct) => {
        if (product.stock <= 0 || expressLoadingId !== null) return;
        setExpressLoadingId(product.id);
        setExpressError(null);
        try {
            const activePrice = (isPromo && hasValidPromoPrice(product.price, product.promo_price)) ? Number(product.promo_price) : product.price;
            await startExpressPickupCheckout({
                product,
                activePrice,
                fulfillmentMode,
                cartItems,
                syncInventory: () => {
                    syncInventory();
                    fetch(`/api/v1/products?_t=${Date.now()}`, { cache: 'no-store' })
                        .then((r) => (r.ok ? r.json() : null))
                        .then((liveProducts: Product[] | null) => {
                            if (!Array.isArray(liveProducts) || liveProducts.length === 0) return;
                            const liveMap = new Map(liveProducts.map((p) => [p.id, p]));
                            setInventory((prev) =>
                                prev.map((item) => {
                                    const live = liveMap.get(item.id);
                                    if (!live) return item;
                                    return {
                                        ...item,
                                        stock: typeof (live as any).sellable_stock === 'number' ? (live as any).sellable_stock : live.stock,
                                        price: live.price,
                                        promo_price: live.promo_price ?? null,
                                    };
                                })
                            );
                        })
                        .catch(() => {});
                },
            });
        } catch (err: any) {
            setExpressError({
                id: product.id,
                message: err?.message || 'Unable to start Express Pickup. Please use Add to Cart or call (808) 488-1111.',
            });
            setExpressLoadingId(null);
        }
    };

    const handleEstimatePrefillJump = (product: WarehouseProduct, activePrice: number) => {
        window.dispatchEvent(
            new CustomEvent('ahac:prefill-estimate', {
                detail: {
                    service: product.subcategory === 'ge' ? '26" Thru-The-Wall AC Replacement' : 'Window AC Installation',
                    notes: `Quote request for ${product.name} ($${activePrice.toLocaleString()})`,
                },
            })
        );
        const el = document.getElementById('quick-estimate');
        if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
            window.setTimeout(() => {
                el.querySelector<HTMLInputElement>('input[name="name"], input[name="full_name"]')?.focus({ preventScroll: true });
            }, 420);
        } else {
            window.location.href = `/contact?service=installation&model=${encodeURIComponent(product.name)}`;
        }
    };

    return (
        <div className="space-y-8">
            {/* Filter Tabs + Global Fulfillment Toggle (Pickup $0 / +$50 Oahu Delivery) */}
            <div className="w-full max-w-4xl mx-auto space-y-3">
                <div className="flex justify-center">
                    <div className="inline-flex rounded-xl bg-slate-950 border border-white/15 p-1 text-xs font-mono">
                        <button
                            type="button"
                            onClick={() => setFulfillmentMode('pickup')}
                            className={`px-3.5 py-1.5 rounded-lg font-bold uppercase transition-colors ${
                                fulfillmentMode === 'pickup' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
                            }`}
                        >
                            Free Waipahu Pickup ($0)
                        </button>
                        <button
                            type="button"
                            onClick={() => setFulfillmentMode('delivery')}
                            className={`px-3.5 py-1.5 rounded-lg font-bold uppercase transition-colors ${
                                fulfillmentMode === 'delivery' ? 'bg-cyan-400 text-slate-950' : 'text-slate-400 hover:text-white'
                            }`}
                        >
                            +$50 Oahu Delivery
                        </button>
                    </div>
                </div>
                <div className="flex items-center gap-2 overflow-x-auto pb-2 px-2 scrollbar-none snap-x sm:justify-center">
                    {[
                        { id: 'all', label: 'All 16 Warehouse Models' },
                        { id: 'bedroom', label: 'Bedrooms & Offices (6k–10k)' },
                        { id: 'living', label: 'Living Rooms (12k–23.5k)' },
                        { id: 'wall', label: '26" Thru-Wall (GE & LG)' },
                        { id: '115v', label: 'Standard 115V Outlets' },
                        { id: '230v', label: 'Heavy Duty 230V' }
                    ].map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id as any)}
                            className={`min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all snap-start shrink-0 flex items-center justify-center ${
                                activeTab === tab.id
                                    ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                                    : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Inventory Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filtered.map(product => {
                    const price = (isPromo && hasValidPromoPrice(product.price, product.promo_price)) ? Number(product.promo_price) : product.price;
                    const netAfterRebate = price - product.rebateAmount;
                    const isOutOfStock = product.stock <= 0;

                    return (
                        <div
                            key={product.id}
                            className="flex flex-col bg-slate-900/90 border border-slate-800 hover:border-emerald-500/40 rounded-2xl overflow-hidden transition-all duration-300 shadow-xl relative group"
                        >
                            {/* Product Card Top Badges */}
                            <div className="p-4 pb-2 flex items-center justify-between gap-2">
                                {isOutOfStock ? (
                                    <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase px-2.5 py-1 rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/30">
                                        <Warehouse className="w-3 h-3" />
                                        Out of Stock
                                    </span>
                                ) : product.stock <= 5 ? (
                                    <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/35">
                                        <Warehouse className="w-3 h-3" />
                                        Only {product.stock} Left Waipahu
                                    </span>
                                ) : (
                                    <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                                        <Warehouse className="w-3 h-3" />
                                        Waipahu: {product.stock} In Stock
                                    </span>
                                )}
                                {!isOutOfStock && product.badge && (
                                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/20">
                                        {product.badge}
                                    </span>
                                )}
                            </div>

                            {/* Image & Title */}
                            <Link
                                href={`/shop/${product.slug}`}
                                className="px-6 py-4 flex flex-col items-center text-center group/title"
                            >
                                <div className="relative w-48 h-32 my-2 transition-transform duration-300 group-hover:scale-105">
                                    <Image
                                        src={product.image_url || '/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp'}
                                        alt={product.name}
                                        fill
                                        className="object-contain"
                                        sizes="(max-width: 768px) 60vw, 240px"
                                        quality={72}
                                        unoptimized={(product.image_url || '').endsWith('.svg')}
                                    />
                                </div>
                                <h3 className="text-lg font-extrabold text-white mt-2 group-hover/title:text-emerald-300 transition-colors">
                                    {product.name}
                                </h3>
                                <p className="text-xs font-mono text-emerald-400 mt-0.5">
                                    Model {product.modelNumber}
                                </p>
                                <p className="text-xs text-slate-400 mt-1">
                                    {product.idealFor}
                                </p>
                            </Link>

                            {/* Dual Sizing & Spatial Fit Specs Matrix */}
                            <div className="px-5 py-3 mx-4 rounded-xl bg-slate-950/70 border border-slate-800/80 space-y-2.5 text-xs text-slate-300">
                                {/* Dual Coverage Header */}
                                <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-800/70">
                                    <div className="flex items-center gap-1.5 text-slate-400">
                                        <Maximize2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                        <span className="text-[11px] font-semibold">Dual Sizing:</span>
                                    </div>
                                    <div className="text-right">
                                        <div className="text-[11px] font-bold text-emerald-400">
                                            {product.coverageAham || product.coverage} <span className="text-[9px] font-normal text-slate-400">(AHAM)</span>
                                        </div>
                                        <div className="text-[10px] text-amber-300 font-semibold">
                                            {product.coverageOahu || 'Calibrated'} <span className="text-[9px] font-normal text-slate-400">(Island Standard)</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Caliper Opening & Electrical Grid */}
                                <div className="grid grid-cols-2 gap-2 text-xs text-slate-300">
                                    <div className="flex items-center gap-1.5">
                                        <SlidersHorizontal className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                                        <span>Min Fit: <strong className="text-white">{product.minWindowHeight || '16"'} H</strong></span>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                        <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                        <span>{product.voltage?.split('/')[0]}</span>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                        <Volume2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                        <span>{product.noise_level}</span>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                        <span className="text-[10px] uppercase font-bold text-slate-400">HECO:</span>
                                        <span className="text-emerald-300 font-semibold">{product.hecoMonthly}</span>
                                    </div>
                                </div>
                            </div>

                            {/* Pricing & Hawaii Energy Rebate Breakdown */}
                            <div className="p-5 mt-auto border-t border-slate-800/80 bg-slate-900/50">
                                <div className="flex items-baseline justify-between">
                                    <div>
                                        <div className="flex items-baseline gap-2">
                                            <span className="text-2xl font-black text-white">
                                                ${price}
                                            </span>
                                            {product.price > price && (
                                                <span className="text-xs text-slate-500 line-through">
                                                    ${product.price}
                                                </span>
                                            )}
                                        </div>
                                        {product.rebateAmount > 0 ? (
                                            <div className="flex items-center gap-1.5 text-[11px] text-emerald-400 font-semibold mt-0.5">
                                                <Sparkles className="w-3 h-3" />
                                                <span>-${product.rebateAmount} Hawaii Energy Rebate</span>
                                            </div>
                                        ) : (
                                            <div className="flex items-center gap-1.5 text-[11px] text-slate-400 font-semibold mt-0.5">
                                                <span>Waipahu Warehouse Direct Pricing</span>
                                            </div>
                                        )}
                                    </div>

                                    {product.rebateAmount > 0 && (
                                        <div className="text-right">
                                            <div className="text-[10px] uppercase font-bold text-slate-400">Net Cost</div>
                                            <div className="text-base font-black text-emerald-300 font-mono">
                                                ${netAfterRebate}
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* Pickup & Delivery Fulfillment */}
                                <div className="mt-3.5 pt-3 border-t border-slate-800 text-[11px] text-slate-400 flex items-center justify-between">
                                    <span className="inline-flex items-center gap-1 text-slate-300">
                                        <Warehouse className="w-3 h-3 text-emerald-400" />
                                        Free Waipahu Pickup
                                    </span>
                                    <span className="inline-flex items-center gap-1 text-slate-300">
                                        <Truck className="w-3 h-3 text-cyan-400" />
                                        $50 Island Delivery
                                    </span>
                                </div>

                                {/* Action Buttons */}
                                <div className="mt-4 flex flex-col gap-2">
                                    {expressError?.id === product.id && (
                                        <div role="alert" className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/30 text-[11px] text-rose-300 text-center">
                                            {expressError.message}
                                        </div>
                                    )}
                                    {isOutOfStock ? (
                                        <div className="space-y-1.5">
                                            {product.id === 2 ? (
                                                <div className="space-y-1.5">
                                                    <div className="grid grid-cols-2 gap-1.5">
                                                        {[1, 3].map((altId) => {
                                                            const alt = inventory.find((item) => item.id === altId && item.stock > 0);
                                                            if (!alt) return null;
                                                            const altPrice = (isPromo && hasValidPromoPrice(alt.price, alt.promo_price)) ? Number(alt.promo_price) : alt.price;
                                                            return (
                                                                <button
                                                                    key={alt.id}
                                                                    type="button"
                                                                    disabled={expressLoadingId !== null}
                                                                    onClick={() => handleExpressPickup(alt)}
                                                                    className="py-2.5 px-2 rounded-xl font-black text-[11px] uppercase tracking-wide transition-all bg-emerald-500/15 hover:bg-emerald-500 hover:text-slate-950 text-emerald-300 border border-emerald-500/35 flex items-center justify-center gap-1 disabled:opacity-50"
                                                                >
                                                                    {expressLoadingId === alt.id ? <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" /> : <Lock className="w-3.5 h-3.5 shrink-0" />}
                                                                    <span>{alt.id === 1 ? '6k' : '10k'} (${fulfillmentMode === 'delivery' ? altPrice + 50 : altPrice})</span>
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                    {(() => {
                                                        const altStd = inventory.find((item) => item.id === 11 && item.stock > 0);
                                                        if (!altStd) return null;
                                                        const stdPrice = (isPromo && hasValidPromoPrice(altStd.price, altStd.promo_price)) ? Number(altStd.promo_price) : altStd.price;
                                                        return (
                                                            <button
                                                                type="button"
                                                                disabled={expressLoadingId !== null}
                                                                onClick={() => handleExpressPickup(altStd)}
                                                                className="w-full py-2 px-2.5 rounded-xl font-bold text-[10px] uppercase tracking-wide transition-all bg-cyan-500/10 hover:bg-cyan-400 hover:text-slate-950 text-cyan-200 border border-cyan-500/35 flex items-center justify-center gap-1 disabled:opacity-50"
                                                            >
                                                                {expressLoadingId === altStd.id ? <Loader2 className="w-3 h-3 animate-spin shrink-0" /> : <Lock className="w-3 h-3 shrink-0" />}
                                                                <span>Or 8k LG Standard (${fulfillmentMode === 'delivery' ? stdPrice + 50 : stdPrice})</span>
                                                            </button>
                                                        );
                                                    })()}
                                                </div>
                                            ) : (
                                                (() => {
                                                    const candidateIds = product.id === 10 ? [7, 9] : product.id === 14 ? [15, 13] : [4];
                                                    const alts = candidateIds
                                                        .map((cid) => inventory.find((item) => item.id === cid && item.stock > 0))
                                                        .filter((x): x is WarehouseProduct => Boolean(x));
                                                    return alts.length > 0 ? (
                                                        <div className={alts.length > 1 ? 'grid grid-cols-2 gap-1.5' : ''}>
                                                            {alts.map((alt) => {
                                                                const altPrice = (isPromo && hasValidPromoPrice(alt.price, alt.promo_price)) ? Number(alt.promo_price) : alt.price;
                                                                const shown = fulfillmentMode === 'delivery' ? altPrice + 50 : altPrice;
                                                                return (
                                                                    <button
                                                                        key={`wh-alt-${alt.id}`}
                                                                        type="button"
                                                                        disabled={expressLoadingId !== null}
                                                                        onClick={() => handleExpressPickup(alt)}
                                                                        className="w-full py-2.5 px-2.5 rounded-xl font-black text-[11px] uppercase tracking-wider transition-all duration-200 flex items-center justify-center gap-1.5 bg-emerald-500/15 hover:bg-emerald-500 hover:text-slate-950 text-emerald-300 border border-emerald-500/40 shadow-md disabled:opacity-50"
                                                                    >
                                                                        {expressLoadingId === alt.id ? <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" /> : <Lock className="w-3.5 h-3.5 shrink-0" />}
                                                                        <span>{alt.id === 7 ? `Buy 23.5k ($${shown})` : alt.id === 9 ? `Buy 18k Heat ($${shown})` : `${alt.modelNumber} ($${shown})`}</span>
                                                                    </button>
                                                                );
                                                            })}
                                                        </div>
                                                    ) : (
                                                        <button
                                                            disabled
                                                            className="w-full py-3 px-4 rounded-xl font-black text-xs uppercase tracking-wider bg-slate-800/80 text-slate-500 cursor-not-allowed border border-slate-700/50"
                                                        >
                                                            Out of Stock
                                                        </button>
                                                    );
                                                })()
                                            )}
                                            <Link
                                                href={`/shop/${product.slug}`}
                                                className="w-full py-2 px-3 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-700 text-center text-[10px] font-bold uppercase tracking-wider text-slate-300 hover:text-emerald-300 transition-colors flex items-center justify-center gap-1"
                                            >
                                                <span>View 3D Fit, Specs &amp; Restock Waitlist</span>
                                                <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                                            </Link>
                                        </div>
                                    ) : (
                                        <>
                                            <button
                                                type="button"
                                                onClick={() => handleExpressPickup(product)}
                                                disabled={expressLoadingId !== null}
                                                className="w-full py-3 px-3 rounded-xl font-black text-xs uppercase tracking-wider transition-all duration-200 flex items-center justify-center gap-1.5 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 active:scale-[0.98] text-slate-950 shadow-md shadow-emerald-500/20 disabled:opacity-60"
                                            >
                                                {expressLoadingId === product.id ? (
                                                    <>
                                                        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                                                        <span>Opening Stripe Pickup...</span>
                                                    </>
                                                ) : (
                                                    <>
                                                        <Lock className="w-3.5 h-3.5 shrink-0" />
                                                        <span>
                                                            {fulfillmentMode === 'delivery'
                                                                ? `+$50 Delivery ($${(price + 50).toLocaleString()}) • Apple Pay / Card`
                                                                : 'Express Pickup ($0) • Apple Pay / Card'}
                                                        </span>
                                                    </>
                                                )}
                                            </button>
                                            <div className="grid grid-cols-2 gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => handleAddToCart(product)}
                                                    className="py-2.5 px-3 rounded-xl font-bold text-[11px] uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 bg-slate-950 hover:bg-slate-800 text-white border border-emerald-500/35"
                                                >
                                                    {addedId === product.id ? (
                                                        <>
                                                            <Check className="w-3.5 h-3.5 text-emerald-400 stroke-[3]" />
                                                            <span>Added!</span>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <ShoppingCart className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                                            <span>Cart / Delivery</span>
                                                        </>
                                                    )}
                                                </button>
                                                <Link
                                                    href={`/shop/${product.slug}`}
                                                    className="py-2.5 px-3 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-700 text-center text-[11px] font-bold uppercase tracking-wider text-slate-300 hover:text-emerald-300 transition-colors flex items-center justify-center gap-1"
                                                >
                                                    <span>3D Fit &amp; Specs</span>
                                                    <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                                                </Link>
                                            </div>
                                        </>
                                    )}

                                    <button
                                        type="button"
                                        onClick={() => handleEstimatePrefillJump(product, price)}
                                        className="w-full pt-1 text-center text-[11px] font-mono text-cyan-300/90 hover:text-cyan-200 transition-colors"
                                    >
                                        + Need Oahu Install? $0 Free Estimate &darr;
                                    </button>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
