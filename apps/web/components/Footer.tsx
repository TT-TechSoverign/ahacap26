'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useContent } from '@/lib/context/ContentContext';
import { TrackedPhoneLink } from './TrackedPhoneLink';
import { ProtectedEmailLink } from './ProtectedEmailLink';
import { focusTopmostLeadCaptureForm } from '@/lib/lead-scroll';
import { trackFunnelEvent } from '@/lib/tracking';
import { MapPin, Phone, Mail, CheckCircle2, Shield } from 'lucide-react';

export default function Footer() {
    const pathname = usePathname();
    const { content } = useContent();
    if (pathname && pathname.startsWith('/checkout')) return null;

    const hstMonthFmt = new Intl.DateTimeFormat('en-US', { timeZone: 'Pacific/Honolulu', month: 'short' });
    const hstDayFmt = new Intl.DateTimeFormat('en-US', { timeZone: 'Pacific/Honolulu', day: 'numeric' });
    const hstYearFmt = new Intl.DateTimeFormat('en-US', { timeZone: 'Pacific/Honolulu', year: 'numeric' });

    const getRollingWindow = (startOffsetDays: number, endOffsetDays: number) => {
        const now = new Date();
        const start = new Date(now.getTime() + startOffsetDays * 86400000);
        const end = new Date(now.getTime() + endOffsetDays * 86400000);
        const startMonth = hstMonthFmt.format(start);
        const endMonth = hstMonthFmt.format(end);
        const startDay = hstDayFmt.format(start);
        const endDay = hstDayFmt.format(end);
        if (startMonth === endMonth) {
            return `${startMonth} ${startDay}-${endDay}`;
        }
        return `${startMonth} ${startDay} - ${endMonth} ${endDay}`;
    };

    const defaults = {
        cleaning_label: "WINDOW AC CLEANING",
        window_ac_label: "WINDOW AC SALES & INSTALL",
        cleaning_estimate_date: `Next Available Cleaning: ${getRollingWindow(2, 5)}`,
        cleaning_service_date: `Next Available Service: ${getRollingWindow(4, 7)}`,
        window_ac_estimate_date: `Next Available Estimate: ${getRollingWindow(1, 3)}`,
        window_ac_install_date: `Next Available Install: ${getRollingWindow(3, 6)}`,
        general_availability_range: `Scheduling for ${getRollingWindow(1, 7)}, ${hstYearFmt.format(new Date())}`,
    };

    const currentHstYear = Number(hstYearFmt.format(new Date()));
    const currentHstMonth = hstMonthFmt.format(new Date());
    const allMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const currentMonthIdx = allMonths.indexOf(currentHstMonth);
    const nextMonthIdx = (currentMonthIdx + 1) % 12;

    const rawSchedule: Record<string, any> = content?.footer_schedule || {};
    // Normalize legacy /admin key aliases so saved schedule updates never get discarded
    const normalizedSchedule: Record<string, any> = {
        ...rawSchedule,
        cleaning_label: rawSchedule?.cleaning_label || rawSchedule?.window_cleaning_label,
        cleaning_estimate_date: rawSchedule?.cleaning_estimate_date || rawSchedule?.window_cleaning_date,
    };
    const rawStr = JSON.stringify(normalizedSchedule);
    const hasOutdatedYear = /\b20\d{2}\b/.test(rawStr) && (rawStr.match(/\b20\d{2}\b/g) || []).some((yr) => Number(yr) < currentHstYear);
    const hasOutdatedMonth = allMonths.some((m, idx) => idx !== currentMonthIdx && idx !== nextMonthIdx && rawStr.includes(`${m} `));

    const isStaleSchedule =
        (!normalizedSchedule?.window_ac_estimate_date && !normalizedSchedule?.cleaning_estimate_date) ||
        hasOutdatedYear ||
        hasOutdatedMonth;
    const schedule = isStaleSchedule
        ? defaults
        : {
            ...defaults,
            ...Object.fromEntries(Object.entries(normalizedSchedule).filter(([, v]) => typeof v === 'string' && v.trim() !== '')),
        };

    const regions = content?.landing_legacy?.service_areas?.regions || [];
    const dynamicCities: string[] = [];
    regions.forEach((region: any) => {
        if (region.cities) {
            region.cities.forEach((city: any) => {
                dynamicCities.push(city.name);
            });
        }
    });

    const serviceAreas = dynamicCities.length > 0 ? dynamicCities : [
        'Aiea', 'Pearl City', 'Mililani', 'Waipio Gentry', 'Waikele',
        'Honolulu', 'Kalihi', 'Manoa', 'Kaimuki', 'Hawaii Kai', 
        'Salt Lake', 'Aina Haina', 'Kahala', 'McCully', 'Makiki',
        'Kapolei', 'Ewa Beach', 'Waipahu', 'Kunia',
        'Kailua', 'Kaneohe', 'Kahaluu'
    ];

    return (
        <footer className="relative z-10 bg-[#0a0e14] border-t border-white/5 pt-12 pb-36 md:pb-8">
            <div className="max-w-7xl mx-auto px-6">
                <h2 className="sr-only">Oahu Window AC Scheduling, Directory &amp; Contact</h2>
                {/* Availability Schedule Section */}
                <div className="border-b border-white/5 pb-6 mb-6">
                    {/* Glassmorphic Header Pill */}
                    <div className="flex justify-center mb-4">
                        <div className="bg-white/5 backdrop-blur-md border border-white/10 px-6 py-1 rounded-full">
                            <p className="text-primary font-bold uppercase tracking-[0.2em] text-[10px] md:text-xs">SCHEDULING / AVAILABILITY</p>
                        </div>
                    </div>

                    <div className="flex flex-col gap-4 text-center">
                        {/* Line 1: Columns */}
                        <div className="grid grid-cols-2 max-w-4xl mx-auto w-full">
                            <h3 className="text-white font-header font-black uppercase tracking-widest text-base md:text-lg text-center">
                                {schedule?.cleaning_label || defaults.cleaning_label}
                            </h3>
                            <h3 className="text-white font-header font-black uppercase tracking-widest text-base md:text-lg text-center">
                                {schedule?.window_ac_label || defaults.window_ac_label}
                            </h3>
                        </div>

                        {/* Line 2: Specific Dates - Mobile Optimized (Stacked) */}
                        <div className="grid grid-cols-2 max-w-4xl mx-auto w-full gap-y-2">
                            <div className="flex flex-col gap-1 items-center">
                                <p className="text-primary font-bold uppercase tracking-wider text-[10px] md:text-xs flex flex-col md:block">
                                    <span className="opacity-80 mr-0 md:mr-2">Next Available Cleaning:</span>
                                    <span suppressHydrationWarning>{(schedule?.cleaning_estimate_date || defaults.cleaning_estimate_date).split(':').pop()?.trim()}</span>
                                </p>
                                <p className="text-slate-400 font-bold uppercase tracking-wider text-[10px] md:text-xs flex flex-col md:block">
                                    <span className="opacity-80 mr-0 md:mr-2">Next Available Service:</span>
                                    <span suppressHydrationWarning>{(schedule?.cleaning_service_date || defaults.cleaning_service_date).split(':').pop()?.trim()}</span>
                                </p>
                            </div>
                            <div className="flex flex-col gap-1 items-center">
                                <p className="text-primary font-bold uppercase tracking-wider text-[10px] md:text-xs flex flex-col md:block">
                                    <span className="opacity-80 mr-0 md:mr-2">Next Available Estimate:</span>
                                    <span suppressHydrationWarning>{(schedule?.window_ac_estimate_date || defaults.window_ac_estimate_date).split(':').pop()?.trim()}</span>
                                </p>
                                <p className="text-slate-400 font-bold uppercase tracking-wider text-[10px] md:text-xs flex flex-col md:block">
                                    <span className="opacity-80 mr-0 md:mr-2">Next Available Install:</span>
                                    <span suppressHydrationWarning>{(schedule?.window_ac_install_date || defaults.window_ac_install_date).split(':').pop()?.trim()}</span>
                                </p>
                            </div>
                        </div>

                        {/* Line 3: CTA Button (Replaces old date range) */}
                        <div className="pt-2 w-full flex justify-center">
                            <Link
                                href="/contact"
                                className="group"
                                prefetch={false}
                                onClick={(e) => {
                                    trackFunnelEvent('footer_estimate_click', { path: pathname || '/' });
                                    if (typeof document !== 'undefined' && document.querySelector('[data-lead-capture="true"]') && focusTopmostLeadCaptureForm()) {
                                        e.preventDefault();
                                    }
                                }}
                            >
                                <div className="bg-white/5 backdrop-blur-md border border-white/10 px-8 py-2 rounded-full group-hover:bg-primary/20 group-hover:border-primary/50 transition-all duration-300">
                                    <p className="text-white font-bold uppercase tracking-[0.2em] text-[10px] md:text-xs group-hover:text-primary transition-colors">REQUEST $0 FREE ESTIMATE / CALLBACK</p>
                                </div>
                            </Link>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-12 mb-16">
                    {/* Brand Column */}
                    <div className="space-y-6 flex flex-col items-center md:items-start text-center md:text-left">
                        <div className="relative h-32 w-32 -mb-2">
                            <Image
                                src="/assets/logo-header.webp"
                                alt="Affordable Home A/C"
                                width={128}
                                height={128}
                                quality={78}
                                className="object-contain w-32 h-32"
                            />
                        </div>
                        <p className="text-slate-400 text-sm leading-relaxed max-w-xs">
                            Oahu&apos;s quality provider of energy-efficient cooling solutions. Specializing in LG &amp; GE Window Air Conditioners, Custom Jalousie &amp; Thru-the-Wall Installation, and Window AC Deep Cleaning for island living.
                        </p>
                    </div>

                    {/* Services Column */}
                    <div className="flex flex-col items-center md:items-start text-center md:text-left">
                        <h3 className="text-white font-header font-bold uppercase tracking-widest mb-6 text-lg">Services &amp; Shop</h3>
                        <ul className="space-y-4 w-full">
                            {[
                                { text: 'Window AC Shop ($395–$1,200)', href: '/shop' },
                                { text: '8,000 BTU Bedroom Window ACs', href: '/shop/lg-dual-inverter-8000-btu-oahu' },
                                { text: '10k–12k BTU Master & Condo ACs', href: '/shop/10000-12000-btu-window-ac-oahu' },
                                { text: 'Living Room Window ACs (14k–23.5k)', href: '/shop/large-room-window-ac-oahu' },
                                { text: 'GE 26" Wall & RAB26A Sleeves', href: '/shop/26-inch-wall-sleeve-ac-dimensions-rab26a-oahu' },
                                { text: 'LG Dual Inverter Lineup', href: '/shop/lg-dual-inverter-guide' },
                                { text: 'Window AC Installation', href: '/window-ac-installation' },
                                { text: 'Window AC Deep Cleaning', href: '/ac-cleaning-oahu' },
                                { text: 'Window AC Maintenance', href: '/seasonal-ac-maintenance-plans-oahu' },
                                { text: 'Window AC Troubleshooting', href: '/ac-repair-oahu' }
                            ].map((item) => (
                                <li key={item.text}>
                                    <Link href={item.href} prefetch={false} className="text-slate-400 hover:text-primary transition-colors text-sm flex items-center justify-center md:justify-start gap-2 group">
                                        <span className="w-1 h-1 rounded-full bg-primary/50 group-hover:bg-primary transition-colors"></span>
                                        {item.text}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>

                    {/* Quick Links Column */}
                    <div className="flex flex-col items-center md:items-start text-center md:text-left">
                        <h3 className="text-white font-header font-bold uppercase tracking-widest mb-6 text-lg">Quick Links</h3>
                        <ul className="space-y-4 w-full">
                            {[
                                { text: 'Oahu Window AC Warehouse', href: '/shop/oahu-window-ac-warehouse' },
                                { text: '$45 Window AC Rebate', href: '/hawaii-energy-rebate' },
                                { text: 'HECO AC Electricity Calculator', href: '/window-ac-electricity-cost-heco-calculator-hawaii' },
                                { text: 'Installation Cost Guide Oahu', href: '/window-ac-installation-cost-oahu' },
                                { text: 'Waipahu Warehouse Pickup', href: '/window-ac-warehouse-pickup-waipahu' },
                                { text: '115V vs 230V NEMA Plug Guide', href: '/230v-window-ac-outlet-nema-6-15-6-20-oahu' },
                                { text: 'Property Manager & Landlord ACs', href: '/property-manager-landlord-window-ac-oahu' },
                                { text: 'Clean vs Replace Guide', href: '/clean-vs-replace-window-ac' },
                                { text: 'Customer Reviews (142+)', href: '/reviews' },
                                { text: 'Sitemap & Directory', href: '/sitemap' },
                                { text: 'Contact Us', href: '/contact' }
                            ].map((item) => (
                                <li key={item.text}>
                                    <Link href={item.href} prefetch={false} className="text-slate-400 hover:text-primary transition-colors text-sm flex items-center justify-center md:justify-start gap-2 group">
                                        <span className="w-1 h-1 rounded-full bg-primary/50 group-hover:bg-primary transition-colors"></span>
                                        {item.text}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>

                    {/* Service Areas Column */}
                    <div className="flex flex-col items-center md:items-start text-center md:text-left">
                        <h3 className="text-white font-header font-bold uppercase tracking-widest mb-6 text-lg">Service Areas</h3>
                        <ul className="grid grid-cols-2 gap-x-4 gap-y-3 w-full">
                            {serviceAreas.map((city) => (
                                <li key={city}>
                                    <Link href={`/service-areas/${city.toLowerCase().replace(/ /g, '-')}`} prefetch={false} className="text-slate-400 hover:text-primary transition-colors text-xs flex items-center justify-center md:justify-start gap-1.5 group">
                                        <span className="w-1 h-1 rounded-full bg-primary/50 group-hover:bg-primary transition-colors shrink-0"></span>
                                        <span className="truncate">{city}</span>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>

                    {/* Contact Column */}
                    <div className="flex flex-col items-center md:items-start text-center md:text-left">
                        <h3 className="text-white font-header font-bold uppercase tracking-widest mb-6 text-lg">Contact</h3>
                        <ul className="space-y-6 w-full">
                            <li className="flex gap-4 justify-center md:justify-start text-left">
                                <MapPin className="text-primary size-5 mt-1 shrink-0" />
                                <div>
                                    <div className="text-white font-bold text-sm uppercase">Shop Location</div>
                                    <a href="https://www.google.com/maps/search/?api=1&query=Waipahu+Commercial+Center+94-150+Leoleo+St+%23203+Waipahu+HI+96797" target="_blank" rel="noopener noreferrer" className="text-slate-400 text-sm hover:text-white transition-colors block">
                                        Waipahu Commercial Center<br />94-150 Leoleo St. #203<br />Waipahu, HI 96797
                                    </a>
                                    <div className="text-red-500 font-bold text-[10px] uppercase tracking-widest mt-1">By Appointment Only</div>
                                </div>
                            </li>
                            <li className="flex gap-4 justify-center md:justify-start text-left">
                                <Phone className="text-primary size-5 mt-1 shrink-0" />
                                <div>
                                    <div className="text-white font-bold text-sm uppercase">Phone</div>
                                    <TrackedPhoneLink phone="808-488-1111" display="(808) 488-1111" className="text-slate-400 text-sm hover:text-white transition-colors" />
                                </div>
                            </li>
                            <li className="flex gap-4 justify-center md:justify-start text-left">
                                <Mail className="text-primary size-5 mt-1 shrink-0" />
                                <div>
                                    <div className="text-white font-bold text-sm uppercase">Email</div>
                                    <ProtectedEmailLink className="text-slate-400 text-sm hover:text-white transition-colors" eventLabel="Footer Email Link" />
                                </div>
                            </li>
                        </ul>
                    </div>
                </div>

                <div className="border-t border-white/5 pt-8 flex flex-col md:flex-row justify-between items-center gap-4">
                    <p className="text-slate-400 text-xs font-bold uppercase tracking-widest" suppressHydrationWarning>
                        © {currentHstYear} Affordable Home A/C • Waipahu Warehouse Direct • Insured Oahu Cooling Specialists • Est. 2005
                    </p>
                    <div className="flex flex-col md:flex-row items-center gap-6">
                        <span className="text-slate-400 text-[10px] font-black uppercase tracking-[0.2em] flex items-center gap-2 hover:text-primary transition-colors cursor-default">
                            <CheckCircle2 className="size-4 text-primary" />
                            Waipahu Warehouse Direct
                        </span>
                        <span className="text-slate-400 text-[10px] font-black uppercase tracking-[0.2em] flex items-center gap-2 hover:text-primary transition-colors cursor-default">
                            <Shield className="size-4 text-primary" />
                            Insured Oahu Specialists • Est. 2005
                        </span>
                    </div>
                </div>
            </div>
        </footer>
    );
}
