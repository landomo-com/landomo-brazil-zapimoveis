/**
 * ZAP Imóveis portal-specific types
 *
 * Defines the data structures returned by the portal's API and HTML
 */

// API Response Types (similar to Viva Real - same parent company)
export interface ZapApiListing {
  listing: {
    id: string;
    legacyId?: string;
    title: string;
    description?: string;
    propertyType: string;
    listingType?: string;
    displayAddressType?: string;
    constructionStatus?: string;

    // Pricing
    pricingInfos: Array<{
      businessType: 'SALE' | 'RENTAL';
      price?: number | string;
      rentalInfo?: {
        price?: number | string;
        monthlyCondoFee?: number | string;
        yearlyIptu?: number | string;
      };
      monthlyCondoFee?: number | string;
      yearlyIptu?: number | string;
    }>;
    showPrice?: boolean;

    // Property details
    bedrooms?: number;
    bathrooms?: number;
    suites?: number;
    parkingSpaces?: number;
    usableAreas?: number[];
    totalAreas?: number[];
    unitTypes?: string[];

    // Location
    address: {
      city?: string;
      state?: string;
      neighborhood?: string;
      street?: string;
      streetNumber?: string;
      zipCode?: string;
      zone?: string;
      point?: {
        lat: number;
        lon: number;
      };
    };

    // Features
    amenities?: string[];
    stamps?: string[];

    // Timestamps
    createdAt?: string;
    updatedAt?: string;
  };

  // Media
  medias?: Array<{
    url: string;
    type?: string;
  }>;

  // Link
  link?: {
    href?: string;
    name?: string;
  };

  // Account/Advertiser
  account?: {
    id?: string;
    name?: string;
    logoUrl?: string;
  };
}

// __NEXT_DATA__ format
export interface ZapNextData {
  props?: {
    pageProps?: {
      searchResults?: {
        totalCount: number;
        listings: ZapApiListing[];
      };
    };
  };
}

// HTML Scraped format (fallback)
export interface ZapHtmlListing {
  id?: string;
  url?: string;
  title?: string;
  price?: number;
  address?: string;
  bedrooms?: number;
  bathrooms?: number;
  area?: number;
  parking?: number;
  transaction_type?: string;
}

// Search Result
export interface ZapSearchResult {
  total_count: number;
  listings: (ZapApiListing | ZapHtmlListing)[];
  page: number;
  page_size: number;
}

// Scraper Config
export interface ScraperConfig {
  baseUrl: string;
  apiUrl: string;
  headless: boolean;
  timeout: number;

  // Search parameters
  cities?: Array<{
    name: string;
    state: string;
  }>;

  propertyTypes?: string[];
  transactionTypes?: string[];
}
