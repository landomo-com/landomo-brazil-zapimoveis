import dotenv from 'dotenv';

dotenv.config();

export const config = {
  // Landomo Core Service
  apiUrl: process.env.LANDOMO_API_URL || 'https://core.landomo.com/api/v1',
  apiKey: process.env.LANDOMO_API_KEY || '',

  // Scraper Identity
  portal: 'zapimoveis',
  country: 'brazil',

  // ZAP Imóveis specific
  zapBaseUrl: 'https://www.zapimoveis.com.br',
  zapApiUrl: 'https://glue-api.zapimoveis.com.br/v2/listings',

  // Scraper Behavior
  debug: process.env.DEBUG === 'true',
  headless: process.env.HEADLESS !== 'false', // Default to headless
  browserTimeout: parseInt(process.env.BROWSER_TIMEOUT_MS || '60000'),
  requestDelayMs: parseInt(process.env.REQUEST_DELAY_MS || '2000'),
  maxConcurrentRequests: parseInt(process.env.MAX_CONCURRENT_REQUESTS || '3'),

  // Search Configuration
  defaultCity: process.env.DEFAULT_CITY || 'São Paulo',
  defaultState: process.env.DEFAULT_STATE || 'SP',
  defaultTransaction: process.env.DEFAULT_TRANSACTION || 'venda', // venda or aluguel
  defaultPropertyType: process.env.DEFAULT_PROPERTY_TYPE || 'apartamentos', // apartamentos, casas, terrenos, imoveis
  maxPages: parseInt(process.env.MAX_PAGES || '10'),

  // Optional: Scraper Database (Tier 1)
  scraperDb: {
    host: process.env.SCRAPER_DB_HOST,
    port: parseInt(process.env.SCRAPER_DB_PORT || '5432'),
    database: process.env.SCRAPER_DB_NAME,
    user: process.env.SCRAPER_DB_USER,
    password: process.env.SCRAPER_DB_PASSWORD,
  },

  // Optional: Proxy
  proxy: {
    url: process.env.PROXY_URL,
    username: process.env.PROXY_USERNAME,
    password: process.env.PROXY_PASSWORD,
  },
};

// Validate required config
if (!config.apiKey && process.env.NODE_ENV !== 'development') {
  console.warn('WARNING: LANDOMO_API_KEY is not set. Set NODE_ENV=development to skip this check.');
}
