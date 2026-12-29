import { NextResponse } from 'next/server';
import { Product } from '@/types/inventory';
import { generateProductSlug, isCampaignActive } from '@/lib/utils';
import { getProductImages } from '@/lib/product-images';
import { PRODUCT_IDENTIFIERS, getSellableStock } from '@/lib/product-identifiers';
import { INITIAL_CATALOG_PRODUCTS } from '@/lib/catalog-seed';

export const dynamic = 'force-dynamic';

function escapeXml(unsafe: unknown): string {
  return String(unsafe ?? '')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function GET() {
  try {
    const baseApi = (process.env.API_INTERNAL_URL || 'http://prod-api:8000').replace(/\/api\/v1\/?$/, '');
    const apiUrl = `${baseApi}/api/v1/products`;
      
    let products: Product[] = INITIAL_CATALOG_PRODUCTS;
    try {
      const response = await fetch(apiUrl, { cache: 'no-store' });
      if (response.ok) {
        const liveData = await response.json();
        if (Array.isArray(liveData) && liveData.length > 0) {
          const liveById = new Map<number, Product>(liveData.map((p: Product) => [Number(p.id), p]));
          products = INITIAL_CATALOG_PRODUCTS.map((seed) => {
            const live = liveById.get(seed.id);
            if (!live) return seed;
            return {
              ...seed,
              ...live,
              performance_specs: live.performance_specs || seed.performance_specs,
              coverage_aham: live.coverage_aham || seed.coverage_aham,
              coverage_oahu: live.coverage_oahu || seed.coverage_oahu,
              image_url: live.image_url || seed.image_url,
              ceer_rating: live.ceer_rating || seed.ceer_rating,
              noise_level: live.noise_level || seed.noise_level,
              min_window_height: live.min_window_height || seed.min_window_height,
              dimensions: live.dimensions || seed.dimensions,
              shipping_weight: live.shipping_weight || seed.shipping_weight,
              warranty: live.warranty || seed.warranty,
              promo_price: live.promo_price ?? undefined,
              discount_percent: live.discount_percent ?? undefined,
            };
          });
        }
      }
    } catch {
      // Fallback to INITIAL_CATALOG_PRODUCTS
    }

    const domain = process.env.NEXT_PUBLIC_URL || process.env.NEXT_PUBLIC_SITE_URL || 'https://www.affordablehome-ac.com';

    const xmlItems = products.map((product: Product) => {
      const stockQty = getSellableStock(product);
      const availability = stockQty > 0 ? 'in_stock' : 'out_of_stock';
      const productLink = `${domain}/shop/${generateProductSlug(product.id, product.name)}`; 
      
      // Resolve WebP high-resolution product images (Google Merchant strictly requires raster WebP/PNG/JPG, never SVG)
      const images = getProductImages(product.id).map(img => img.replace(/\.svg$/i, '.webp'));
      const rawHero = images.length > 0 ? images[0] : (product.image_url ? product.image_url.replace(/\.svg$/i, '.webp') : '/assets/window-unit-images/lg-units/lg-dual-inverter-unit-photos-1600x1000/lg-dual-inverter-thinq-front-1600x1000.webp');
      const imageLink = rawHero.startsWith('http') ? rawHero : `${domain}${rawHero}`;
      
      // Secondary / gallery images & 3D raytraced cutaway for Google Shopping interactive carousel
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
        16: '/assets/window-unit-images/3d-fit/product_16_fit_cutaway.webp'
      };
      const cutawayRel = cutawayImageMap[product.id];
      const cutawayImgLink = cutawayRel ? `${domain}${cutawayRel}` : '';

      const normalizedGallery = images.slice(1).map((img) => {
        const cleanImg = img.replace(/\.svg$/i, '.webp');
        return cleanImg.startsWith('http') ? cleanImg : `${domain}${cleanImg}`;
      });
      const allAdditionalImages = Array.from(
        new Set([...normalizedGallery, ...(cutawayImgLink ? [cutawayImgLink] : [])])
      ).filter((u) => u !== imageLink);
      const additionalImagesXml = allAdditionalImages
        .map((fullImg) => `<g:additional_image_link>${escapeXml(fullImg)}</g:additional_image_link>`)
        .join('\n          ');

      // Brand, GTIN-12 UPC, Manufacturer MPN & Official US EPA Certification Extraction
      const identifier = PRODUCT_IDENTIFIERS[product.id];
      const rawBrand = identifier?.brand || (product.name.startsWith('GE') ? 'GE Appliances' : 'LG');
      const brand = rawBrand === 'GE' ? 'GE Appliances' : rawBrand;
      const gtin = identifier?.gtin12 || '';
      const epaEnergyStarId = identifier?.epaEnergyStarId || '';
      const epaMostEfficient = Boolean(identifier?.epaMostEfficient);
      let mpn = identifier?.mpn || product.key_spec || '';
      if (!mpn) {
        const matchInParens = product.name.match(/\(([^)]+)\)/);
        if (matchInParens) {
          mpn = matchInParens[1].trim();
        }
      }

      const btuLabel = product.btu ? `${Number(product.btu).toLocaleString()} BTU` : '';
      const voltShort = product.voltage?.includes('230') || product.voltage?.includes('208')
        ? '208/230V'
        : product.voltage?.includes('115')
        ? '115V'
        : '';
      const noiseLow =
        product.noise_level && product.noise_level !== 'N/A'
          ? `${product.noise_level.split('/')[0].replace(/[^\d]/g, '')}dB`
          : '';
      const cleanTitleParts = (parts: Array<string | undefined | null>) =>
        parts.map((x) => (x || '').trim()).filter(Boolean).join(' ');

      const richTitle =
        product.id === 16
          ? `GE Appliances ${mpn || 'RAB26A'} 26-Inch Galvanized Steel Through-the-Wall AC Sleeve with Aluminum Grille`
          : product.subcategory === 'ge'
          ? cleanTitleParts([
              'GE Appliances',
              btuLabel,
              product.id === 15 ? 'R-32 Inverter' : '',
              product.id === 15
                ? '26-Inch Built-In Wall AC'
                : '26-Inch Built-In Through-the-Wall Air Conditioner',
              voltShort || '115V',
              'Wi-Fi',
              mpn,
            ])
          : product.subcategory === 'dual_inverter'
          ? cleanTitleParts([
              'LG',
              btuLabel,
              'Dual Inverter Window Air Conditioner Wi-Fi',
              voltShort,
              noiseLow && noiseLow !== 'dB' ? noiseLow : '',
              mpn,
            ])
          : product.subcategory === 'universal_fit'
          ? cleanTitleParts([
              'LG',
              btuLabel,
              'Cool and Heat Window or Wall Air Conditioner Wi-Fi',
              voltShort,
              mpn,
            ])
          : cleanTitleParts([
              'LG',
              btuLabel,
              'Window Air Conditioner',
              product.id === 12 ? 'Wi-Fi' : '',
              voltShort,
              'Gold Fin',
              mpn,
            ]);

      const shortTitle =
        product.id === 16
          ? `GE ${mpn || 'RAB26A'} 26" Wall AC Sleeve`
          : product.subcategory === 'ge'
          ? `GE ${btuLabel} 26" Wall AC (${mpn})`.trim()
          : product.subcategory === 'dual_inverter'
          ? `LG ${btuLabel} Dual Inverter Window AC (${mpn})`.trim()
          : product.subcategory === 'universal_fit'
          ? `LG ${btuLabel} Cool+Heat AC (${mpn})`.trim()
          : `LG ${btuLabel} Window AC (${mpn})`.trim();

      const rebateTitleBadge = (product.subcategory === 'dual_inverter' || product.id === 15) ? ' ($45 Rebate)' : '';
      const stockTitleBadge = stockQty > 0 ? 'In-Stock Oahu Waipahu Pickup & Delivery' : 'Oahu Waipahu Warehouse';

      // Google Product Taxonomy & Type
      const isCasement = product.subcategory === 'casement' || product.name.toLowerCase().includes('casement');
      const googleCategory = isCasement ? '3900' : '2669'; // 2669 = Window Air Conditioners, 3900 = Air Conditioner Accessories
      const productType = isCasement
        ? 'Home > Heating, Cooling & Air > Air Conditioners > Air Conditioner Accessories'
        : 'Home > Heating, Cooling & Air > Air Conditioners > Window Air Conditioners';

      // Item Group ID for Variant Grouping (BTU capacities grouped under parent model family)
      let itemGroupId = '';
      if (product.subcategory === 'dual_inverter') {
        itemGroupId = 'LG-DUAL-INVERTER-OAHU';
      } else if (product.subcategory === 'universal_fit') {
        itemGroupId = 'LG-UNIVERSAL-FIT-OAHU';
      } else if (product.subcategory === 'base') {
        itemGroupId = 'LG-BASE-STANDARD-OAHU';
      } else if (product.subcategory === 'ge') {
        itemGroupId = 'GE-BUILT-IN-OAHU';
      }
      const itemGroupIdXml = itemGroupId ? `<g:item_group_id>${itemGroupId}</g:item_group_id>` : '';

      // Detailed Description
      const isRebateEligible = product.subcategory === 'dual_inverter' || product.id === 15;
      const descParts = [];
      if (product.key_spec) descParts.push(product.key_spec);
      if (product.coverage_aham) descParts.push(`AHAM Coverage: ${product.coverage_aham}`);
      else if (product.coverage) descParts.push(`Coverage: ${product.coverage}`);
      if (product.coverage_oahu) descParts.push(`Island Microclimate™: ${product.coverage_oahu}`);
      if (product.min_window_height && product.min_window_height !== 'N/A') descParts.push(`Min Window Height: ${product.min_window_height}`);
      if (product.noise_level && product.noise_level !== 'N/A') descParts.push(`Noise Level: ${product.noise_level}`);
      if (product.dehumidification && product.dehumidification !== 'N/A') descParts.push(`Dehumidification: ${product.dehumidification}`);
      if (product.dimensions) descParts.push(`Dimensions: ${product.dimensions}`);
      if (product.voltage) descParts.push(`Voltage: ${product.voltage}`);
      if (product.warranty) descParts.push(`Warranty: ${product.warranty}`);
      descParts.push(
        isRebateEligible
          ? 'Local Waipahu warehouse pickup by appointment or $50 flat-rate Oahu delivery (standard service zones) available. Qualifies for $45 Hawaii Energy cash rebate (official AHAC form included).'
          : 'Local Waipahu warehouse pickup by appointment or $50 flat-rate Oahu delivery (standard service zones) available.'
      );
      const description = descParts.join('. ');

      const rawWeight = product.shipping_weight || (product.weight ? (/\blbs?\b/i.test(String(product.weight)) ? String(product.weight) : `${product.weight} lb`) : '');
      const gmcWeight = rawWeight ? String(rawWeight).replace(/\blbs?\.?\b/gi, 'lb').trim() : '';
    const shippingWeight = gmcWeight ? `<g:shipping_weight>${escapeXml(gmcWeight)}</g:shipping_weight>` : '';

      // 2026 Google Shopping Product Highlights (Front-Loaded for Free Listing & Shopping CTR)
      const hasHighlightPromo =
        isCampaignActive() &&
        typeof product.promo_price === 'number' &&
        product.promo_price > 0 &&
        product.promo_price < product.price;
      const activeDisplayPrice = hasHighlightPromo ? Number(product.promo_price) : Number(product.price);
      const warrantyHighlight = product.id === 16
        ? 'Heavy-Gauge Weather-Resistant Galvanized Steel 26-Inch Wall Sleeve'
        : (product.id === 13 || product.id === 14 || product.id === 15)
        ? 'Brand-New Factory-Sealed GE Unit • 2-Year Full / 5-Year Sealed System Manufacturer Warranty'
        : 'Brand-New Factory-Sealed Unit • Full 1-Year Manufacturer Warranty';
      const highlights = [
        product.btu
          ? `${product.btu.toLocaleString()} BTU Cooling • $${activeDisplayPrice} Waipahu Warehouse Direct${rebateTitleBadge}`
          : `Genuine GE 26-Inch Through-the-Wall Steel Sleeve • $${activeDisplayPrice} Waipahu Direct`,
        isRebateEligible
          ? 'Qualifies for $45 Hawaii Energy Cash Rebate (Official AHAC Rebate PDF Included)'
          : warrantyHighlight,
        product.coverage_aham ? `AHAM Factory Certified: ${product.coverage_aham}` : `Coverage: ${product.coverage || 'Factory Rated'}`,
        product.coverage_oahu ? `Island Microclimate Calibration™: ${product.coverage_oahu}` : 'Island Sizing: Optimized for Hawaii Trade Winds & High Humidity',
        product.noise_level && product.noise_level !== 'N/A' && product.voltage && product.voltage !== 'N/A'
          ? `Acoustic & Power: ${product.noise_level} • ${product.voltage}`
          : (product.min_window_height && product.min_window_height !== 'N/A' ? `Window Fit: Min ${product.min_window_height} H Opening Clearance` : '26-Inch Standard Wall Sleeve Opening Clearance'),
        stockQty > 0
          ? `${stockTitleBadge} (94-150 Leoleo St #203) • Free Pickup by Appt or $50 Flat Oahu Delivery`
          : 'Waipahu Oahu Distribution Center (94-150 Leoleo St #203) • Call (808) 488-1111 for Restock or In-Stock Equivalent'
      ];
      const highlightsXml = highlights.map(h => `<g:product_highlight>${escapeXml(h)}</g:product_highlight>`).join('\n          ');

      // Custom labels for Smart Bidding / Performance Max & Google Shopping Free Listings
      const roomSizeTier = !product.btu
        ? 'Wall_Sleeve_Accessory'
        : product.btu <= 8500
        ? '6k-8k_Bedroom'
        : product.btu <= 14500
        ? '10k-14k_Living_Room'
        : '18k-24k_Large_Room';
      const plugTier = product.voltage?.includes('230') || product.voltage?.includes('208')
        ? '230V_High_Capacity'
        : '115V_Standard_Plug';

      const customLabels = [
        (product.subcategory === 'dual_inverter' || product.id === 15) ? '<g:custom_label_0>Hawaii Energy $45 Rebate Eligible</g:custom_label_0>' : '<g:custom_label_0>Standard Efficiency</g:custom_label_0>',
        stockQty > 0 ? '<g:custom_label_1>Waipahu_In_Stock</g:custom_label_1>' : '<g:custom_label_1>Out_Of_Stock</g:custom_label_1>',
        `<g:custom_label_2>${escapeXml(roomSizeTier)}</g:custom_label_2>`,
        `<g:custom_label_3>${escapeXml(plugTier)}</g:custom_label_3>`,
        product.btu ? `<g:custom_label_4>${product.btu} BTU</g:custom_label_4>` : '<g:custom_label_4>26in Wall Sleeve</g:custom_label_4>',
      ].filter(Boolean).join('\n          ');

      const productDetails: Array<{ section: string; attr: string; val: string }> = [];
      if (product.btu) {
        productDetails.push({ section: 'Cooling Performance', attr: 'Cooling Capacity', val: `${product.btu.toLocaleString()} BTU` });
      }
      if (product.coverage_aham || product.coverage) {
        productDetails.push({ section: 'Cooling Performance', attr: 'AHAM Certified Coverage', val: String(product.coverage_aham || product.coverage) });
      }
      if (product.coverage_oahu) {
        productDetails.push({ section: 'Cooling Performance', attr: 'Oahu Single-Wall Coverage', val: String(product.coverage_oahu) });
      }
      if (mpn) {
        productDetails.push({ section: 'Oahu Warehouse Availability', attr: 'Manufacturer Model Code', val: mpn });
      }
      productDetails.push({
        section: 'Oahu Warehouse Availability',
        attr: 'Local Island Fulfillment',
        val: stockQty > 0
          ? 'Physically In Stock at Waipahu Warehouse (94-150 Leoleo St #203) — Free Pickup by Appt or $50 Oahu Delivery'
          : 'Awaiting Next Waipahu Container — Call (808) 488-1111 for In-Stock Equivalent'
      });
      if (product.ceer_rating && product.ceer_rating !== 'N/A') {
        productDetails.push({ section: 'Efficiency & Electrical', attr: 'CEER Efficiency Rating', val: String(product.ceer_rating) });
      }
      if (product.voltage && product.voltage !== 'N/A') {
        productDetails.push({ section: 'Efficiency & Electrical', attr: 'Electrical Requirement', val: String(product.voltage) });
      }
      const plugType = identifier?.plugType || (product as any).plug_type || '';
      if (plugType && plugType !== 'N/A') {
        productDetails.push({ section: 'Efficiency & Electrical', attr: 'Plug & Receptacle Type', val: String(plugType) });
      }
      if (product.noise_level && product.noise_level !== 'N/A') {
        productDetails.push({ section: 'Acoustics & Fit', attr: 'Noise Level', val: String(product.noise_level) });
      }
      if (product.min_window_height) {
        productDetails.push({ section: 'Acoustics & Fit', attr: 'Minimum Window Opening Height', val: String(product.min_window_height) });
      }
      if (product.dimensions) {
        productDetails.push({ section: 'Acoustics & Fit', attr: 'Unit Dimensions', val: String(product.dimensions) });
      }
      productDetails.push({
        section: 'Rebates & Fulfillment',
        attr: 'Hawaii Energy Rebate',
        val: (product.subcategory === 'dual_inverter' || product.id === 15) ? '$45 Hawaii Energy Cash Rebate Form Included' : 'Standard Efficiency Tier',
      });

      const productDetailsXml = productDetails.map((d) => `
          <g:product_detail>
            <g:section_name>${escapeXml(d.section)}</g:section_name>
            <g:attribute_name>${escapeXml(d.attr)}</g:attribute_name>
            <g:attribute_value>${escapeXml(d.val)}</g:attribute_value>
          </g:product_detail>`).join('');

      const formattedPrice = Number.isFinite(Number(product.price))
        ? Number(product.price).toFixed(2)
        : '0.00';
      const hasActivePromo = isCampaignActive() && typeof product.promo_price === 'number' && product.promo_price > 0 && product.promo_price < product.price;
      const salePriceXml = hasActivePromo ? `\n          <g:sale_price>${Number(product.promo_price).toFixed(2)} USD</g:sale_price>` : '';
      const epaCertBlocks: string[] = [];
      if (epaEnergyStarId) {
        epaCertBlocks.push(`<g:certification>
            <g:certification_authority>EPA</g:certification_authority>
            <g:certification_name>ENERGY_STAR</g:certification_name>
            <g:certification_code>${escapeXml(epaEnergyStarId)}</g:certification_code>
          </g:certification>`);
        if (epaMostEfficient) {
          epaCertBlocks.push(`<g:certification>
            <g:certification_authority>EPA</g:certification_authority>
            <g:certification_name>ENERGY_STAR_MOST_EFFICIENT</g:certification_name>
            <g:certification_code>${escapeXml(epaEnergyStarId)}</g:certification_code>
          </g:certification>`);
        }
      }
      const certificationXml = epaCertBlocks.join('\n          ');

      return `
        <item>
          <g:id>${escapeXml(product.id)}</g:id>
          <g:google_product_category>${googleCategory}</g:google_product_category>
          <g:product_type>${escapeXml(productType)}</g:product_type>
          <g:title>${escapeXml(richTitle)}</g:title>
          <g:short_title>${escapeXml(shortTitle)}</g:short_title>
          <g:description>${escapeXml(description)}</g:description>
          <g:link>${escapeXml(productLink)}</g:link>
          <g:canonical_link>${escapeXml(productLink)}</g:canonical_link>
          ${stockQty > 0 ? `<g:checkout_link_template>${escapeXml(`${domain}/checkout?sku=${product.id}&qty=1&fulfillment=pickup`)}</g:checkout_link_template>` : ''}
          <g:image_link>${escapeXml(imageLink)}</g:image_link>
          ${additionalImagesXml}
          ${highlightsXml}${productDetailsXml}
          <g:condition>new</g:condition>
          <g:availability>${availability}</g:availability>
          <g:sell_on_google_quantity>${stockQty}</g:sell_on_google_quantity>
          <g:shipping_label>oahu_waipahu_local_only</g:shipping_label>
          <g:return_policy_label>all_sales_final_factory_warranty</g:return_policy_label>
          <g:price>${formattedPrice} USD</g:price>${salePriceXml}
          <g:brand>${escapeXml(brand)}</g:brand>
          <g:color>White</g:color>
          ${gtin ? `<g:gtin>${escapeXml(gtin)}</g:gtin>` : ''}
          ${mpn ? `<g:mpn>${escapeXml(mpn)}</g:mpn>` : ''}
          <g:identifier_exists>${(gtin || mpn) ? 'yes' : 'no'}</g:identifier_exists>
          ${certificationXml}
          ${itemGroupIdXml}
          ${shippingWeight}
          <g:ships_from_country>US</g:ships_from_country>
          <g:shipping>
            <g:country>US</g:country>
            <g:region>HI</g:region>
            <g:service>Flat-Rate Oahu Residential Delivery</g:service>
            <g:price>50.00 USD</g:price>
            <g:min_handling_time>0</g:min_handling_time>
            <g:max_handling_time>1</g:max_handling_time>
            <g:min_transit_time>1</g:min_transit_time>
            <g:max_transit_time>3</g:max_transit_time>
          </g:shipping>
          <g:shipping>
            <g:country>US</g:country>
            <g:postal_code>96797</g:postal_code>
            <g:service>Waipahu Warehouse Pickup by Appt</g:service>
            <g:price>0.00 USD</g:price>
            <g:min_handling_time>0</g:min_handling_time>
            <g:max_handling_time>1</g:max_handling_time>
            <g:min_transit_time>0</g:min_transit_time>
            <g:max_transit_time>1</g:max_transit_time>
          </g:shipping>
          ${customLabels}
        </item>
      `;
    }).join('');

    const xmlFeed = `<?xml version="1.0" encoding="UTF-8"?>
      <rss xmlns:g="http://base.google.com/ns/1.0" version="2.0">
        <channel>
          <title>Affordable Home AC - Local Oahu Inventory</title>
          <link>${escapeXml(domain)}</link>
          <description>Live inventory feed for Waipahu LG Dual Inverter and GE window AC units.</description>
          ${xmlItems}
        </channel>
      </rss>`;

    return new NextResponse(xmlFeed, {
      headers: { 
        'Content-Type': 'application/xml; charset=utf-8', 
        'Cache-Control': 'public, max-age=0, s-maxage=0, must-revalidate' 
      },
    });
  } catch (error) {
    console.error('Error generating Google XML feed:', error);
    return new NextResponse('Internal Server Error', { status: 500 });
  }
}
