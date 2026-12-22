/** @type {import('next').NextConfig} */
const path = require('path');

const nextConfig = {
    output: process.platform === 'win32' ? undefined : 'standalone',
    experimental: {
        outputFileTracingRoot: path.join(__dirname, '../../'),
        cpus: 1,
        workerThreads: false,
        memoryBasedWorkersCount: true,
        staleTimes: {
            dynamic: 0,
            static: 60,
        },
    },
    reactStrictMode: true,
    typescript: {
        ignoreBuildErrors: true,
    },
    eslint: {
        ignoreDuringBuilds: true,
    },
    webpack: (config, { dev }) => {
        // [HOTFIX for ENOSPC - Server Storage Critical]
        // Explicitly disable Webpack's disk cache layer on the production build 
        // to prevent Bluehost's 30GB VPS from maxing out during PackFileCacheStrategy.
        if (!dev) {
            config.cache = false;
        }
        return config;
    },

    trailingSlash: false,
    skipTrailingSlashRedirect: true,
    poweredByHeader: false,
    images: {
        dangerouslyAllowSVG: false,
        contentDispositionType: 'attachment',
        contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
        formats: ['image/webp'],
        deviceSizes: [384, 480, 640, 750, 828, 1080, 1200, 1920, 2048, 3840],
        imageSizes: [16, 32, 48, 64, 96, 128, 256, 320, 384],
        remotePatterns: [],
    },
    async headers() {
        const isProd = process.env.NODE_ENV === 'production';
        const localDevConnect = isProd
            ? ''
            : ' http://localhost:8000 http://localhost:8001 http://127.0.0.1:8000 http://127.0.0.1:8001';
        return [
            {
                source: '/.well-known/traffic-advice',
                headers: [
                    {
                        key: 'Content-Type',
                        value: 'application/trafficadvice+json',
                    },
                    {
                        key: 'Cache-Control',
                        value: 'public, max-age=86400',
                    },
                ],
            },
            {
                source: '/assets/:path*',
                headers: [
                    {
                        key: 'Cache-Control',
                        value: 'public, max-age=31536000, immutable',
                    },
                ],
            },
            {
                source: '/:path*',
                headers: [
                    {
                        key: 'Content-Security-Policy',
                        value: `default-src 'self'; script-src 'self' 'unsafe-eval' 'unsafe-inline' https://apis.google.com https://js.stripe.com https://www.googletagmanager.com https://www.google-analytics.com https://www.googleadservices.com https://pagead2.googlesyndication.com https://googleads.g.doubleclick.net https://www.google.com; worker-src 'self' blob:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src 'self' data: https: blob: https://www.googletagmanager.com https://www.google-analytics.com https://www.googleadservices.com https://googleads.g.doubleclick.net https://ad.doubleclick.net https://adservice.google.com https://pagead2.googlesyndication.com https://www.google.com; font-src 'self' https://fonts.gstatic.com; frame-src 'self' https://js.stripe.com https://hooks.stripe.com https://checkout.stripe.com https://www.googletagmanager.com https://td.doubleclick.net https://bid.g.doubleclick.net https://www.google.com; connect-src 'self' https: https://api.stripe.com https://www.google-analytics.com https://region1.google-analytics.com https://analytics.google.com https://www.googletagmanager.com https://stats.g.doubleclick.net https://www.googleadservices.com https://pagead2.googlesyndication.com https://googleads.g.doubleclick.net https://ad.doubleclick.net https://adservice.google.com https://www.google.com${localDevConnect}; base-uri 'self'; form-action 'self' https://checkout.stripe.com; object-src 'none'`,
                    },
                    {
                        key: 'Strict-Transport-Security',
                        value: 'max-age=63072000; includeSubDomains; preload',
                    },
                    {
                        key: 'X-Content-Type-Options',
                        value: 'nosniff',
                    },
                    {
                        key: 'X-Frame-Options',
                        value: 'SAMEORIGIN',
                    },
                    {
                        key: 'Referrer-Policy',
                        value: 'strict-origin-when-cross-origin',
                    },
                    {
                        key: 'Permissions-Policy',
                        value: 'camera=(), microphone=(), geolocation=(), payment=(self "https://js.stripe.com" "https://checkout.stripe.com" "https://hooks.stripe.com")',
                    },
                ],
            },
        ];
    },
    async rewrites() {
        const apiUrl = process.env.API_INTERNAL_URL || 'http://prod-api:8000';
        console.log(`[Next.js Rewrites] Proxying to ${apiUrl}`);
        return {
            beforeFiles: [
                {
                    source: '/_next/image',
                    missing: [
                        {
                            type: 'query',
                            key: 'url',
                        },
                    ],
                    destination: '/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp',
                },
                {
                    source: '/_next/image',
                    has: [
                        {
                            type: 'query',
                            key: 'url',
                            value: '^$',
                        },
                    ],
                    destination: '/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp',
                },
                {
                    source: '/_next/image',
                    has: [
                        {
                            type: 'query',
                            key: 'url',
                            value: '/assets/(?:yelpphotos|minisplitacphotos)/.*',
                        },
                    ],
                    destination: '/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp',
                },
                {
                    source: '/_next/image',
                    has: [
                        {
                            type: 'query',
                            key: 'url',
                            value: '.*logo\\.svg(?:\\?.*)?',
                        },
                    ],
                    destination: '/assets/logo-header.webp',
                },
                {
                    source: '/_next/image',
                    has: [
                        {
                            type: 'query',
                            key: 'url',
                            value: '.*\\.svg(?:\\?.*)?',
                        },
                    ],
                    destination: '/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp',
                },
                {
                    source: '/sitemap.xml',
                    destination: '/api/sitemap-xml',
                },
                {
                    source: '/apple-touch-icon-precomposed.png',
                    destination: '/icon-192.png',
                },
                {
                    source: '/apple-touch-icon-:size.png',
                    destination: '/icon-192.png',
                },
            ],
            afterFiles: [
                {
                    source: '/api/v1/:path*',
                    destination: `${apiUrl}/api/v1/:path*`,
                },
                {
                    source: '/api/webhooks/stripe',
                    destination: `${apiUrl}/api/webhooks/stripe`,
                },
                {
                    source: '/merchant-feed.xml',
                    destination: '/api/google-feed',
                },
                {
                    source: '/product-reviews-feed.xml',
                    destination: '/api/google-reviews-feed',
                },
                {
                    source: '/openai-product-feed.json',
                    destination: '/api/openai-feed',
                },
                {
                    source: '/ai-catalog.json',
                    destination: '/api/openai-feed',
                },
                {
                    source: '/.well-known/ai-catalog.json',
                    destination: '/api/openai-feed',
                },
                {
                    source: '/.well-known/ucp',
                    destination: '/api/ucp',
                },
                {
                    source: '/.well-known/ucp.json',
                    destination: '/api/ucp',
                },
                {
                    source: '/.well-known/agent-card.json',
                    destination: '/api/agent-card',
                },
                {
                    source: '/.well-known/agent.json',
                    destination: '/api/agent-card',
                },
                {
                    source: '/.well-known/mcp/server-card.json',
                    destination: '/api/mcp-server-card',
                },
                {
                    source: '/.well-known/mcp.json',
                    destination: '/api/mcp-server-card',
                },
                {
                    source: '/products.json',
                    destination: '/api/products-json',
                },
            ],
        };
    },
    async redirects() {
        return [
            { source: '/central-ac', destination: '/shop', permanent: true },
            { source: '/mini_split_ac', destination: '/shop', permanent: true },
            { source: '/ductless-mini-split-installation-oahu', destination: '/window-ac-installation', permanent: true },
            { source: '/mini-split-estimate', destination: '/sizing', permanent: true },
            { source: '/mini-split-installation-cost-oahu', destination: '/shop', permanent: true },
            { source: '/mini_split_ac_maintenance', destination: '/ac-cleaning-oahu', permanent: true },
            { source: '/premium-mini-split-deep-cleaning-oahu', destination: '/ac-cleaning-oahu', permanent: true },
            { source: '/mini-split-remote-control-not-working', destination: '/ac-repair-oahu', permanent: true },
            { source: '/window-ac-vs-mini-split-oahu', destination: '/shop/lg-dual-inverter-guide', permanent: true },
            { source: '/ac-diagnostic-service-175-flat-rate', destination: '/window-ac-diagnostic-assessment-oahu', permanent: true },
            { source: '/sitemap_index.xml', destination: '/sitemap.xml', permanent: true },
            { source: '/sitemap-index.xml', destination: '/sitemap.xml', permanent: true },
            { source: '/sitemap_products_1.xml', destination: '/sitemap.xml', permanent: true },
        ];
    },
};

module.exports = nextConfig;

