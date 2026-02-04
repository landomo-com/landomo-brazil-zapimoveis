import { StandardProperty } from '@landomo/core';
import { ZapApiListing, ZapHtmlListing } from './types';
import { config } from './config';

/**
 * Transform ZAP Imóveis data to StandardProperty format
 */
export function transformToStandard(
  portalData: ZapApiListing | ZapHtmlListing
): StandardProperty {
  // Check if it's API format or HTML format
  if ('listing' in portalData) {
    return transformApiListing(portalData as ZapApiListing);
  } else {
    return transformHtmlListing(portalData as ZapHtmlListing);
  }
}

/**
 * Transform API format listing
 */
function transformApiListing(data: ZapApiListing): StandardProperty {
  const listing = data.listing;
  const medias = data.medias || [];
  const link = data.link || {};

  // Extract pricing information
  const pricingInfos = listing.pricingInfos || [];
  let price: number | undefined;
  let transactionType: 'sale' | 'rent' = 'sale';
  let condoFee: number | undefined;
  let iptu: number | undefined;

  for (const pricing of pricingInfos) {
    if (pricing.businessType === 'SALE') {
      price = parsePrice(pricing.price);
      transactionType = 'sale';
      condoFee = parsePrice(pricing.monthlyCondoFee);
      iptu = parsePrice(pricing.yearlyIptu);
    } else if (pricing.businessType === 'RENTAL') {
      price = parsePrice(pricing.rentalInfo?.price || pricing.price);
      transactionType = 'rent';
      condoFee = parsePrice(pricing.rentalInfo?.monthlyCondoFee || pricing.monthlyCondoFee);
      iptu = parsePrice(pricing.rentalInfo?.yearlyIptu || pricing.yearlyIptu);
    }
  }

  const address = listing.address || {};
  const usableAreas = listing.usableAreas || [];
  const totalAreas = listing.totalAreas || [];

  return {
    // Basic Information
    title: listing.title || '',
    price: price,
    currency: 'BRL',
    property_type: normalizePropertyType(listing.propertyType),
    transaction_type: transactionType,

    // Location
    location: {
      address: buildAddress(address),
      city: address.city || '',
      state: address.state || '',
      country: 'brazil',
      postal_code: address.zipCode,
      coordinates: address.point
        ? {
            lat: address.point.lat,
            lon: address.point.lon,
          }
        : undefined,
    },

    // Details
    details: {
      bedrooms: listing.bedrooms || 0,
      bathrooms: listing.bathrooms || 0,
      sqm: usableAreas[0] || totalAreas[0] || 0,
      rooms: calculateTotalRooms(listing),
      parking_spaces: listing.parkingSpaces,
    },

    // Features & Amenities
    features: listing.amenities || [],
    amenities: extractAmenities(listing.amenities || []),

    // Brazil-Specific Fields
    country_specific: {
      suites: listing.suites,
      total_area_m2: totalAreas[0],
      usable_area_m2: usableAreas[0],
      condo_fee: condoFee,
      iptu_yearly: iptu,
      neighborhood: address.neighborhood,
      zone: address.zone,
      construction_status: listing.constructionStatus,
      unit_types: listing.unitTypes || [],
      stamps: listing.stamps || [],
    },

    // Media
    images: medias.slice(0, 10).map((m) => m.url).filter(Boolean),
    description: listing.description,

    // Metadata
    url: link.href ? `${config.zapBaseUrl}${link.href}` : '',
    status: 'active',
    portal_created_at: listing.createdAt,
    portal_updated_at: listing.updatedAt,
  };
}

/**
 * Transform HTML scraped listing (fallback)
 */
function transformHtmlListing(data: ZapHtmlListing): StandardProperty {
  return {
    // Basic Information
    title: data.title || '',
    price: data.price,
    currency: 'BRL',
    property_type: 'apartment', // Default, can't reliably determine from HTML
    transaction_type: (data.transaction_type as 'sale' | 'rent') || 'sale',

    // Location
    location: {
      address: data.address || '',
      city: '',
      country: 'brazil',
    },

    // Details
    details: {
      bedrooms: data.bedrooms || 0,
      bathrooms: data.bathrooms || 0,
      sqm: data.area || 0,
      rooms: 0,
      parking_spaces: data.parking,
    },

    // Features & Amenities
    features: [],
    amenities: {},

    // Brazil-Specific Fields
    country_specific: {},

    // Media
    images: [],
    description: '',

    // Metadata
    url: data.url || '',
    status: 'active',
  };
}

/**
 * Normalize property type from ZAP format to standard format
 */
function normalizePropertyType(propertyType?: string): string {
  if (!propertyType) return 'other';

  const type = propertyType.toLowerCase();

  const typeMap: Record<string, string> = {
    apartment: 'apartment',
    apartamento: 'apartment',
    flat: 'apartment',
    studio: 'apartment',
    kitnet: 'apartment',
    loft: 'apartment',

    house: 'house',
    casa: 'house',
    sobrado: 'house',

    land: 'land',
    terreno: 'land',
    lote: 'land',

    commercial: 'commercial',
    comercial: 'commercial',
    sala: 'commercial',
    loja: 'commercial',
    galpao: 'commercial',
    'galpão': 'commercial',

    penthouse: 'penthouse',
    cobertura: 'penthouse',

    farm: 'farm',
    fazenda: 'farm',
    sitio: 'farm',
    'sítio': 'farm',
  };

  for (const [key, value] of Object.entries(typeMap)) {
    if (type.includes(key)) {
      return value;
    }
  }

  return 'other';
}

/**
 * Build address string from address components
 */
function buildAddress(address: any): string {
  const parts: string[] = [];

  if (address.street) parts.push(address.street);
  if (address.streetNumber) parts.push(address.streetNumber);
  if (address.neighborhood) parts.push(address.neighborhood);

  return parts.join(', ');
}

/**
 * Calculate total rooms (bedrooms + suites)
 */
function calculateTotalRooms(listing: any): number {
  const bedrooms = listing.bedrooms || 0;
  const suites = listing.suites || 0;
  return bedrooms + suites;
}

/**
 * Extract amenities from features list
 */
function extractAmenities(features: string[]): Record<string, boolean> {
  const amenities: Record<string, boolean> = {
    has_parking: false,
    has_balcony: false,
    has_garden: false,
    has_pool: false,
    has_gym: false,
    has_elevator: false,
    has_security: false,
    has_furnished: false,
    has_air_conditioning: false,
    has_bbq: false,
  };

  const featureText = features.join(' ').toLowerCase();

  // Parking
  if (
    featureText.includes('garagem') ||
    featureText.includes('vaga') ||
    featureText.includes('parking')
  ) {
    amenities.has_parking = true;
  }

  // Balcony
  if (
    featureText.includes('varanda') ||
    featureText.includes('sacada') ||
    featureText.includes('balcony')
  ) {
    amenities.has_balcony = true;
  }

  // Garden
  if (
    featureText.includes('jardim') ||
    featureText.includes('quintal') ||
    featureText.includes('garden')
  ) {
    amenities.has_garden = true;
  }

  // Pool
  if (
    featureText.includes('piscina') ||
    featureText.includes('pool')
  ) {
    amenities.has_pool = true;
  }

  // Gym
  if (
    featureText.includes('academia') ||
    featureText.includes('gym') ||
    featureText.includes('fitness')
  ) {
    amenities.has_gym = true;
  }

  // Elevator
  if (
    featureText.includes('elevador') ||
    featureText.includes('elevator')
  ) {
    amenities.has_elevator = true;
  }

  // Security
  if (
    featureText.includes('portaria') ||
    featureText.includes('segurança') ||
    featureText.includes('seguranca') ||
    featureText.includes('security')
  ) {
    amenities.has_security = true;
  }

  // Furnished
  if (
    featureText.includes('mobiliado') ||
    featureText.includes('furnished')
  ) {
    amenities.has_furnished = true;
  }

  // Air Conditioning
  if (
    featureText.includes('ar condicionado') ||
    featureText.includes('ar-condicionado') ||
    featureText.includes('air conditioning')
  ) {
    amenities.has_air_conditioning = true;
  }

  // BBQ
  if (
    featureText.includes('churrasqueira') ||
    featureText.includes('bbq') ||
    featureText.includes('grill')
  ) {
    amenities.has_bbq = true;
  }

  return amenities;
}

/**
 * Parse price from string or number
 */
function parsePrice(value: any): number | undefined {
  if (!value) return undefined;

  if (typeof value === 'number') {
    return value;
  }

  if (typeof value === 'string') {
    // Remove currency symbols, dots (thousand separators), and convert comma to dot
    const cleaned = value
      .replace(/[R$\s]/g, '')
      .replace(/\./g, '')
      .replace(/,/g, '.');

    const parsed = parseFloat(cleaned);
    return isNaN(parsed) ? undefined : parsed;
  }

  return undefined;
}
