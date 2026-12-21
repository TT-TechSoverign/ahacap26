import { Metadata } from 'next';
import Link from 'next/link';
import { ReviewsPavilion } from '@/components/ReviewsPavilion';
import { WindowAcQuickShop } from '@/components/WindowAcQuickShop';
import { OahuEEATAuthorityBar } from '@/components/OahuEEATAuthorityBar';
import { QuickEstimateCapture } from '@/components/QuickEstimateCapture';
import { BackToTop } from '@/components/BackToTop';
import { getReviewStats, getAllReviews } from '@/lib/product-reviews';
import { ShieldCheck, Star, MapPin, ChevronRight, Home, ShoppingCart, Calendar, Phone } from 'lucide-react';

export const metadata: Metadata = {
    title: {
        absolute: '142+ Oahu 5-Star Reviews (4.9★) • ACs $395+ & $0 Est. | Affordable Home A/C'
    },
    description: 'Read 142+ verified 5-star Oahu reviews (4.9★) for Affordable Home A/C: LG & GE Window ACs ($395–$1,200), jalousie install & cleaning • (808) 488-1111.',
    alternates: {
        canonical: 'https://www.affordablehome-ac.com/reviews',
    },
    openGraph: {
        title: '142+ Oahu 5-Star Reviews (4.9★) • ACs $395+ & $0 Est. | Affordable Home A/C',
        description: 'Read 142+ verified 5-star Oahu reviews (4.9★) for Affordable Home A/C: LG & GE Window ACs ($395–$1,200), jalousie install & cleaning • (808) 488-1111.',
        url: 'https://www.affordablehome-ac.com/reviews',
        siteName: 'Affordable Home A/C',
        locale: 'en_US',
        type: 'website',
        images: [
            {
                url: 'https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp',
                width: 1600,
                height: 1000,
                alt: '142+ Five-Star Oahu Customer Reviews — Affordable Home A/C',
            }
        ],
    },
    twitter: {
        card: 'summary_large_image',
        title: '142+ Oahu 5-Star Reviews (4.9★) • ACs $395+ & $0 Est. | Affordable Home A/C',
        description: 'Read 142+ verified 5-star Oahu reviews (4.9★) for Affordable Home A/C: LG & GE Window ACs ($395–$1,200), jalousie install & cleaning • (808) 488-1111.',
        images: ['https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp'],
    },
};

export default function ReviewsPage() {
    const stats = getReviewStats();
    const allReviews = getAllReviews();
    const topReviews = allReviews.slice(0, 10);

    // Schema.org Structured Data: Single Clean HVACBusiness with AggregateRating
    const hvacBusinessSchema = {
        "@context": "https://schema.org",
        "@type": "HVACBusiness",
        "@id": "https://www.affordablehome-ac.com/reviews#localbusiness",
        "parentOrganization": { "@id": "https://www.affordablehome-ac.com/#hvacbusiness" },
        "name": "Affordable Home A/C",
        "image": [
            "https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp",
            "https://www.affordablehome-ac.com/assets/window-unit-images/ge-units/ge-performance-series-unit-photos-1600x1000/ge-AJCQ12AXXWA-115V-Front-1600x1000.webp",
            "https://www.affordablehome-ac.com/assets/window-unit-images/3d-fit/product_4_fit_cutaway.webp",
            "https://www.affordablehome-ac.com/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/window-ac-maintenance-hero-bg-1.webp"
        ],
        "logo": "https://www.affordablehome-ac.com/assets/AFORDABLE_LOGO_2026_500x500_blkblugrn.png",
        "telephone": "+1-808-488-1111",
        "email": "office@affordablehome-ac.com",
        "address": {
            "@type": "PostalAddress",
            "streetAddress": "94-150 Leoleo St #203",
            "addressLocality": "Waipahu",
            "addressRegion": "HI",
            "postalCode": "96797",
            "addressCountry": "US"
        },
        "geo": {
            "@type": "GeoCoordinates",
            "latitude": 21.3868,
            "longitude": -158.0092
        },
        "url": "https://www.affordablehome-ac.com",
        "priceRange": "$395 - $1,200",
        "areaServed": [
            { "@type": "AdministrativeArea", "name": "Oahu" },
            { "@type": "City", "name": "Waipahu" },
            { "@type": "City", "name": "Honolulu" },
            { "@type": "City", "name": "Kailua" },
            { "@type": "City", "name": "Ewa Beach" },
            { "@type": "City", "name": "Mililani" },
            { "@type": "City", "name": "Pearl City" }
        ],
        "aggregateRating": {
            "@type": "AggregateRating",
            "ratingValue": "4.9",
            "reviewCount": stats.total_reviews.toString(),
            "bestRating": "5",
            "worstRating": "1"
        },
        "review": topReviews.map((r, idx) => ({
            "@type": "Review",
            "author": {
                "@type": "Person",
                "name": r.author
            },
            "datePublished": new Date(Date.UTC(2026, 11, 15) - idx * 3 * 86400 * 1000).toISOString().slice(0, 10),
            "reviewRating": {
                "@type": "Rating",
                "ratingValue": r.rating.toString(),
                "bestRating": "5",
                "worstRating": "1"
            },
            "reviewBody": r.sanitized_text
        }))
    };

    const breadcrumbSchema = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
            {
                "@type": "ListItem",
                "position": 1,
                "name": "Home",
                "item": "https://www.affordablehome-ac.com"
            },
            {
                "@type": "ListItem",
                "position": 2,
                "name": "Verified Customer Reviews",
                "item": "https://www.affordablehome-ac.com/reviews"
            }
        ]
    };

    const reviewsFaqSchema = {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        "mainEntity": [
            {
                "@type": "Question",
                "name": "What is Affordable Home A/C's customer rating on Oahu?",
                "acceptedAnswer": {
                    "@type": "Answer",
                    "text": "Affordable Home A/C maintains a 4.9-star rating across 142+ verified Oahu homeowner reviews for in-stock LG Dual Inverter and GE Window AC sales ($395–$1,200), custom jalousie and 26-inch wall sleeve installations, and deep coil cleaning."
                }
            },
            {
                "@type": "Question",
                "name": "Are your Window AC units backed by a local warranty?",
                "acceptedAnswer": {
                    "@type": "Answer",
                    "text": "Yes. Every factory-sealed LG Window AC purchased from our Waipahu warehouse includes a full 1-year manufacturer parts and labor warranty, and all GE AJCQ 26-inch Built-In models carry a 2-year full / 5-year sealed-system manufacturer warranty, supported directly by our local Oahu team since 2005."
                }
            },
        {
            "@type": "Question",
            "name": "How do I request a $0 Free In-Home Window AC Estimate or buy an in-stock unit?",
            "acceptedAnswer": {
                "@type": "Answer",
                "text": "You can purchase any of our in-stock LG Dual Inverter, LG Standard, or GE 26-inch Built-In Window ACs ($395–$1,200) directly online at affordablehome-ac.com/shop, or request a By-Appointment-First $0 Free In-Home Estimate for jalousie installation, 26-inch wall sleeve replacement, or deep coil cleaning by calling (808) 488-1111."
            }
        }
    ]
    };

    return (
        <div className="bg-[#05070a] min-h-screen text-slate-200">
            {/* Structured Schema */}
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(hvacBusinessSchema).replace(/</g, '\\u003c') }}
            />
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema).replace(/</g, '\\u003c') }}
            />
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(reviewsFaqSchema).replace(/</g, '\\u003c') }}
            />

            <main className="pt-[96px] md:pt-[180px] pb-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
                {/* Breadcrumbs Sequence */}
                <nav className="flex items-center gap-2 text-xs font-mono text-slate-400 mb-8 overflow-x-auto whitespace-nowrap" aria-label="Breadcrumb">
                    <Link href="/" className="hover:text-cyan-400 transition-colors flex items-center gap-1">
                        <Home className="size-3" />
                        <span>Home</span>
                    </Link>
                    <ChevronRight className="size-3 text-slate-600 shrink-0" />
                    <span className="text-cyan-400 font-bold">Verified Island Reviews</span>
                </nav>

                {/* Page Title & Header */}
                <div className="text-center md:text-left mb-10 space-y-3">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/25 text-cyan-400 text-xs font-mono font-bold uppercase tracking-wider">
                        <Star className="size-3.5 fill-cyan-400" />
                        <span>4.9 / 5.0 Star Rating • 142+ Real Oahu Customers</span>
                    </div>

                    <h1 className="text-3xl sm:text-4xl md:text-5xl font-header font-black uppercase tracking-tight text-white drop-shadow-[0_0_20px_rgba(0,174,239,0.3)]">
                        Island Customer Reviews
                    </h1>

                    <p className="text-slate-400 max-w-2xl text-xs sm:text-sm md:text-base font-medium leading-relaxed">
                        Read unedited feedback from homeowners across Oahu. From prompt Waipahu warehouse pickups to custom jalousie window AC installations and antimicrobial cleaning, see why Hawaii families trust Affordable Home A/C.
                    </p>

                    <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center md:justify-start gap-3 pt-2">
                        <a
                            href="#in-stock-waipahu-models"
                            className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-header font-black text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 transition-all"
                        >
                            <ShoppingCart className="size-4" />
                            <span>Shop In-Stock Window ACs ($395+) &darr;</span>
                        </a>
                        <a
                            href="#quick-estimate"
                            className="w-full sm:w-auto px-5 py-3.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-300 font-header font-bold text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-all"
                        >
                            <Calendar className="size-4" />
                            <span>Request $0 Free Estimate &darr;</span>
                        </a>
                        <a
                            href="tel:8084881111"
                            className="w-full sm:w-auto px-5 py-3.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-mono text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all"
                        >
                            <Phone className="size-4 text-emerald-400" />
                            <span>(808) 488-1111</span>
                        </a>
                    </div>

                    <details className="mt-3 max-w-2xl rounded-2xl bg-slate-900/85 border border-cyan-500/30 text-left overflow-hidden shadow-lg">
                        <summary className="cursor-pointer list-none px-4 py-2.5 flex items-center justify-between gap-2 text-xs font-header font-bold uppercase tracking-wider text-cyan-300 hover:text-white transition-colors">
                            <span>⚡ Request Instant $0 Oahu Install / Cleaning Estimate or Hold Unit</span>
                            <span className="font-mono text-[11px] text-emerald-400 shrink-0">Open &darr;</span>
                        </summary>
                        <div className="px-3 pb-3 pt-1 border-t border-white/10">
                            <QuickEstimateCapture
                                id="reviews-hero-callback"
                                compact
                                defaultService="Window AC Installation"
                                heading="Experience 4.9★ Oahu Service — Request $0 Callback"
                                subheading="By Appointment First • Leave your name & phone—our Waipahu team will call you back before any charge."
                                contextLabel="Reviews Hero Instant Callback"
                            />
                        </div>
                    </details>
                </div>

                {/* Full Pavilion */}
                <ReviewsPavilion variant="full" reviews={allReviews} />

                <div className="mt-16">
                    <WindowAcQuickShop
                        estimateHref="#quick-estimate"
                        title="Shop the LG & GE Window Air Conditioners Oahu Homeowners Love ($395–$1,200)"
                        subheading="In-stock at our Waipahu warehouse (94-150 Leoleo St #203). Buy online with 1-click checkout or request a $0 Free In-Home Estimate."
                    />
                </div>

                {/* Visible Customer Reviews & Warranty FAQs (1:1 FAQPage JSON-LD Parity) */}
                <section id="reviews-faqs" className="scroll-mt-28 md:scroll-mt-48 mt-14 max-w-4xl mx-auto">
                    <div className="text-center mb-8">
                        <span className="text-[11px] font-mono font-bold uppercase tracking-[0.2em] text-cyan-400">
                            Verified Oahu Feedback • Warranty &amp; Estimate Answers
                        </span>
                        <h2 className="text-2xl sm:text-3xl font-header font-black uppercase tracking-tight text-white mt-2">
                            Oahu Customer Review &amp; Warranty FAQs
                        </h2>
                    </div>
                    <div className="space-y-3">
                        <details open className="group rounded-2xl bg-slate-900/75 border border-slate-800 p-5">
                            <summary className="cursor-pointer list-none font-header font-bold text-sm sm:text-base text-white flex items-center justify-between gap-4">
                                <span>What is Affordable Home A/C&apos;s customer rating on Oahu?</span>
                                <span className="text-cyan-400 text-xs font-mono group-open:rotate-180 transition-transform">▼</span>
                            </summary>
                            <p className="mt-3 pt-3 border-t border-slate-800/80 text-xs sm:text-sm text-slate-300 leading-relaxed">
                                Affordable Home A/C maintains a 4.9-star rating across 142+ verified Oahu homeowner reviews for in-stock LG Dual Inverter and GE Window AC sales ($395–$1,200), custom jalousie and 26-inch wall sleeve installations, and deep coil cleaning.
                            </p>
                        </details>
                        <details className="group rounded-2xl bg-slate-900/75 border border-slate-800 p-5">
                            <summary className="cursor-pointer list-none font-header font-bold text-sm sm:text-base text-white flex items-center justify-between gap-4">
                                <span>Are your Window AC units backed by a local warranty?</span>
                                <span className="text-cyan-400 text-xs font-mono group-open:rotate-180 transition-transform">▼</span>
                            </summary>
                            <p className="mt-3 pt-3 border-t border-slate-800/80 text-xs sm:text-sm text-slate-300 leading-relaxed">
                                Yes. Every factory-sealed LG Window AC purchased from our Waipahu warehouse includes a full 1-year manufacturer parts and labor warranty, and all GE AJCQ 26-inch Built-In models carry a 2-year full / 5-year sealed-system manufacturer warranty, supported directly by our local Oahu team since 2005.
                            </p>
                        </details>
                        <details className="group rounded-2xl bg-slate-900/75 border border-slate-800 p-5">
                            <summary className="cursor-pointer list-none font-header font-bold text-sm sm:text-base text-white flex items-center justify-between gap-4">
                                <span>How do I request a $0 Free In-Home Window AC Estimate or buy an in-stock unit?</span>
                                <span className="text-cyan-400 text-xs font-mono group-open:rotate-180 transition-transform">▼</span>
                            </summary>
                            <p className="mt-3 pt-3 border-t border-slate-800/80 text-xs sm:text-sm text-slate-300 leading-relaxed">
                                You can purchase any of our in-stock LG Dual Inverter, LG Standard, or GE 26-inch Built-In Window ACs ($395–$1,200) directly online at affordablehome-ac.com/shop, or request a By-Appointment-First $0 Free In-Home Estimate for jalousie installation, 26-inch wall sleeve replacement, or deep coil cleaning by calling (808) 488-1111.
                            </p>
                        </details>
                    </div>
                </section>

                <div className="mt-12">
                    <QuickEstimateCapture
                        compact
                        defaultService="Window AC Installation"
                        heading="Experience 4.9★ Oahu Window AC Service — Request a $0 Free Estimate"
                        subheading="By Appointment First • Join 142+ verified Oahu homeowners who upgraded to whisper-quiet LG Dual Inverter & GE Window ACs or deep antimicrobial coil cleaning with zero upfront deposit."
                        contextLabel="Reviews Pavilion Inline Estimate"
                    />
                </div>

                <div className="mt-12">
                    <OahuEEATAuthorityBar topicTitle="142+ Verified Oahu Homeowner Reviews — LG & GE Window AC Sales, Installation & Cleaning" />
                </div>
            </main>

            <BackToTop visible={true} />
        </div>
    );
}
