const fs = require('fs');
const path = require('path');

const webDir = __dirname;
process.chdir(webDir);

const postcss = require(require.resolve('postcss', { paths: [webDir] }));
const tailwindcss = require(require.resolve('tailwindcss', { paths: [webDir] }));
const autoprefixer = require(require.resolve('autoprefixer', { paths: [webDir] }));
const cssnano = require(require.resolve('next/dist/compiled/cssnano-simple', { paths: [webDir] }));

async function buildCriticalInlineCss() {
    const criticalCssInput = `
@font-face {
    font-family: 'Inter Fallback';
    src: local('Arial');
    ascent-override: 90%;
    descent-override: 22%;
    line-gap-override: 0%;
    size-adjust: 107%;
}
@font-face {
    font-family: 'Oswald Fallback';
    src: local('Arial Narrow'), local('Impact'), local('Arial');
    ascent-override: 118%;
    descent-override: 28%;
    line-gap-override: 0%;
    size-adjust: 82%;
}
@tailwind base;
@tailwind components;
@tailwind utilities;

:root {
    --foreground-rgb: 255, 255, 255;
    --background-start-rgb: 11, 17, 32;
    --background-end-rgb: 11, 17, 32;
}
html {
    background-color: #0b1120;
    color: #ffffff;
    scroll-padding-top: 104px;
}
@media (min-width: 768px) {
    html { scroll-padding-top: 192px; }
}
body {
    color: rgb(var(--foreground-rgb));
    background-color: rgb(var(--background-start-rgb));
}
html, body {
    overflow-x: clip;
    max-width: 100vw;
    width: 100%;
}
.scrollbar-none, .no-scrollbar {
    -ms-overflow-style: none;
    scrollbar-width: none;
}
.scrollbar-none::-webkit-scrollbar, .no-scrollbar::-webkit-scrollbar {
    display: none;
}
`;

    const baseContent = [
        './app/layout.tsx',
        './app/page.tsx',
        './components/MobileStickyHeader.tsx',
        './components/MobileDrawerMenu.tsx',
        './components/NavbarV2.tsx',
        './lib/quick-find.ts',
        './components/Section1HeroHomeV2.tsx',
        './components/QuickJumpBanner.tsx',
        './components/HomeFeaturedInventory.tsx',
        './components/HomeServicesDivisions.tsx',
        './components/ReviewsPavilion.tsx',
        './components/HomeServiceAreasHub.tsx',
        './components/OahuEEATAuthorityBar.tsx',
        './components/Footer.tsx',
        './components/EditableText.tsx',
        './components/ProtectedEmailLink.tsx',
        './components/CartDrawer.tsx',
        './components/WindowAcQuickShop.tsx',
        './components/PreorderPriorityCard.tsx',
        './components/QuickEstimateCapture.tsx',
        './components/GlobalLeadAnchorBridge.tsx',
    ];

    const sharedTheme = {
        darkMode: 'class',
        future: { hoverOnlyWhenSupported: true },
        safelist: [
            'pt-[92px]', 'pt-[96px]', 'pt-20', 'md:pt-[180px]', 'md:pt-[192px]',
            'bg-[#05070a]', 'bg-[#050914]', 'bg-[#060a12]', 'min-h-screen',
            'text-slate-200', 'pb-24', 'mb-8', 'mb-10',
            'bg-primary', 'bg-cyan-300', 'bg-cyan-400', 'bg-cyan-500',
            'bg-emerald-400', 'bg-emerald-500', 'bg-amber-400', 'bg-amber-500',
            'bg-white', 'bg-slate-100', 'bg-slate-200',
            'text-slate-950', 'text-slate-900', 'text-black',
            'sr-only', 'hidden',
        ],
        theme: {
            extend: {
                colors: {
                    primary: '#00AEEF',
                    accent: '#39B54A',
                    'background-light': '#f5f8f8',
                    'background-dark': '#0b1120',
                    'surface-dark': '#161b22',
                    'border-dark': '#2d333b',
                    charcoal: '#1a1f2e',
                    'navy-deep': '#0b1120',
                    'navy-matte': '#0f172a',
                    navy: {
                        900: '#0f172a',
                        950: '#020617',
                        DEFAULT: '#0b1120',
                    },
                },
                fontFamily: {
                    display: ['Inter', 'Inter Fallback', 'system-ui', '-apple-system', 'sans-serif'],
                    header: ['Oswald', 'Oswald Fallback', 'Arial Narrow', 'sans-serif'],
                    sans: ['Inter', 'Inter Fallback', 'system-ui', '-apple-system', 'sans-serif'],
                },
                borderRadius: {
                    DEFAULT: '0.25rem',
                    lg: '0.5rem',
                    xl: '0.75rem',
                    full: '9999px',
                },
                boxShadow: {
                    glow: '0 0 20px rgba(0, 174, 239, 0.15)',
                },
            },
        },
        plugins: [],
    };

    const bundles = [
        { outFile: 'critical-head.css', content: baseContent },
        {
            outFile: 'critical-shop.css',
            content: [
                ...baseContent,
                './app/shop/page.tsx',
                './app/shop/[slug]/page.tsx',
                './app/shop/oahu-window-ac-warehouse/inventory-grid.tsx',
                './components/WindowAcQuickShop.tsx',
                './components/QuickEstimateCapture.tsx',
                './components/DispatchWizard.tsx',
                './components/ACSelectorWizard.tsx',
                './components/ACCalculator.tsx',
                './components/OahuPillarPageBody.tsx',
                './components/LocalizedSEOBody.tsx',
                './app/service-areas/[city]/page.tsx',
                './app/window-ac-installation/page.tsx',
                './app/ac-cleaning-oahu/page.tsx',
                './app/ac-repair-oahu/page.tsx',
                './app/sizing/page.tsx',
                './app/checkout/page.tsx',
                './components/CheckoutForm.tsx',
                './components/HecoCostCalculatorWidget.tsx',
                './components/SpatialCaliperHUD.tsx',
                './components/LocalServiceFunnel.tsx',
            ],
        },
    ];

    for (const b of bundles) {
        const result = await postcss([
            tailwindcss({ ...sharedTheme, content: b.content }),
            autoprefixer(),
            cssnano({ excludeAll: false }, postcss),
        ]).process(criticalCssInput, { from: path.join(webDir, 'app/globals.css') });

        const safeCss = result.css.replace(/<\/style/gi, '<\\/style');
        const outPath = path.join(webDir, b.outFile);
        fs.writeFileSync(outPath, safeCss, 'utf8');
        console.log(`[generate-inline-css] Wrote ${safeCss.length} bytes of critical CSS to ${b.outFile}`);
    }
}

buildCriticalInlineCss().catch((err) => {
    console.error('[generate-inline-css] Failed:', err);
    process.exit(1);
});
