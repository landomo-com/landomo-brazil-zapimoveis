import { chromium, Browser, BrowserContext, Page } from 'playwright';
import { sendToCoreService } from '@landomo/core';
import { config } from './config';
import { transformToStandard } from './transformer';
import {
  ZapApiListing,
  ZapHtmlListing,
  ZapNextData,
  ZapSearchResult,
} from './types';

/**
 * ZAP Imóveis Scraper
 *
 * Uses Playwright to handle Cloudflare protection
 * ZAP Imóveis is owned by the same group as Viva Real (OLX Group)
 * They share a similar backend but ZAP has stricter anti-bot protection
 *
 * Strategy:
 * 1. Use Playwright browser automation to bypass Cloudflare
 * 2. Extract data from __NEXT_DATA__ script tag (preferred)
 * 3. Fall back to HTML parsing if __NEXT_DATA__ not available
 */

class ZapImoveisScraper {
  private browser: Browser | null = null;
  private context: BrowserContext | null = null;

  /**
   * Initialize browser
   */
  async init() {
    this.browser = await chromium.launch({
      headless: config.headless,
    });

    this.context = await this.browser.newContext({
      userAgent:
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      locale: 'pt-BR',
      viewport: { width: 1920, height: 1080 },
    });
  }

  /**
   * Close browser
   */
  async close() {
    if (this.context) await this.context.close();
    if (this.browser) await this.browser.close();
  }

  /**
   * Build search URL
   */
  private buildUrl(
    state: string,
    city: string,
    transaction: string = 'venda',
    propertyType: string = 'imoveis',
    page: number = 1
  ): string {
    // Format: /venda/apartamentos/sp+sao-paulo/
    const stateLower = state.toLowerCase();
    const citySlug = city
      .toLowerCase()
      .replace(/\s+/g, '-')
      .replace(/ã/g, 'a')
      .replace(/á/g, 'a')
      .replace(/é/g, 'e')
      .replace(/í/g, 'i')
      .replace(/ó/g, 'o')
      .replace(/ú/g, 'u')
      .replace(/ç/g, 'c');

    const typeMap: Record<string, string> = {
      apartamento: 'apartamentos',
      apartamentos: 'apartamentos',
      apartment: 'apartamentos',
      casa: 'casas',
      casas: 'casas',
      house: 'casas',
      terreno: 'terrenos',
      terrenos: 'terrenos',
      land: 'terrenos',
      comercial: 'comercial',
      commercial: 'comercial',
      imoveis: 'imoveis',
      all: 'imoveis',
    };

    const typeSlug = typeMap[propertyType.toLowerCase()] || 'imoveis';

    let url = `${config.zapBaseUrl}/${transaction}/${typeSlug}/${stateLower}+${citySlug}/`;
    if (page > 1) {
      url += `?pagina=${page}`;
    }

    return url;
  }

  /**
   * Extract listings from page using multiple methods
   */
  private async extractFromPage(
    page: Page,
    transaction: string
  ): Promise<ZapSearchResult> {
    let listings: Array<ZapApiListing | ZapHtmlListing> = [];
    let totalCount = 0;

    // Method 1: Try to extract from __NEXT_DATA__
    try {
      const nextData = await page.evaluate((): ZapNextData | null => {
        const script = document.querySelector('script#__NEXT_DATA__');
        if (script && script.textContent) {
          try {
            return JSON.parse(script.textContent);
          } catch (e) {
            return null;
          }
        }
        return null;
      });

      if (nextData?.props?.pageProps?.searchResults) {
        const results = nextData.props.pageProps.searchResults;
        totalCount = results.totalCount || 0;
        listings = results.listings || [];

        if (listings.length > 0) {
          console.log(
            `Extracted ${listings.length} listings from __NEXT_DATA__`
          );
          return {
            total_count: totalCount,
            listings,
            page: 1,
            page_size: listings.length,
          };
        }
      }
    } catch (error) {
      console.log('__NEXT_DATA__ extraction failed, trying HTML parsing...');
    }

    // Method 2: Extract from HTML
    try {
      const cards = await page.$$(
        '[data-type="property"], .card-listing, [class*="listing"]'
      );

      for (const card of cards.slice(0, 50)) {
        // Limit to 50 per page
        try {
          const listingData: ZapHtmlListing = {};

          // Get link and ID
          const link = await card.$('a[href*="/imovel/"]');
          if (link) {
            const href = await link.getAttribute('href');
            if (href) {
              listingData.url = href.startsWith('http')
                ? href
                : `${config.zapBaseUrl}${href}`;

              // Extract ID from URL
              const idMatch = href.match(/\/imovel\/(\d+)/);
              if (idMatch) {
                listingData.id = idMatch[1];
              }
            }
          }

          // Get title
          const titleEl = await card.$(
            '[class*="title"], h2, [data-qa="POSTING_CARD_TITLE"]'
          );
          if (titleEl) {
            listingData.title = await titleEl.innerText();
          }

          // Get price
          const priceEl = await card.$(
            '[class*="price"], [data-qa="POSTING_CARD_PRICE"]'
          );
          if (priceEl) {
            const priceText = await priceEl.innerText();
            // Parse price: R$ 500.000 -> 500000
            const priceMatch = priceText
              .replace(/\./g, '')
              .replace(/,/g, '.')
              .match(/[\d.]+/);
            if (priceMatch) {
              listingData.price = parseFloat(priceMatch[0]);
            }
          }

          // Get address/location
          const locationEl = await card.$(
            '[class*="address"], [class*="location"], [data-qa="POSTING_CARD_LOCATION"]'
          );
          if (locationEl) {
            listingData.address = await locationEl.innerText();
          }

          // Get features (bedrooms, bathrooms, area, parking)
          const features = await card.$$(
            '[class*="feature"], [class*="amenity"], li'
          );
          for (const feat of features) {
            const text = await feat.innerText();
            const textLower = text.toLowerCase();

            if (textLower.includes('quarto') || textLower.includes('dorm')) {
              const num = text.match(/\d+/);
              if (num) {
                listingData.bedrooms = parseInt(num[0]);
              }
            } else if (
              textLower.includes('banheiro') ||
              textLower.includes('wc')
            ) {
              const num = text.match(/\d+/);
              if (num) {
                listingData.bathrooms = parseInt(num[0]);
              }
            } else if (text.includes('m²') || textLower.includes('m2')) {
              const num = text.match(/[\d.,]+/);
              if (num) {
                listingData.area = parseFloat(num[0].replace(',', '.'));
              }
            } else if (
              textLower.includes('vaga') ||
              textLower.includes('garage')
            ) {
              const num = text.match(/\d+/);
              if (num) {
                listingData.parking = parseInt(num[0]);
              }
            }
          }

          if (listingData.id || listingData.url) {
            listingData.transaction_type = transaction;
            listings.push(listingData);
          }
        } catch (error) {
          // Skip failed listings
          continue;
        }
      }

      // Try to get total count from page
      const countEl = await page.$(
        '[class*="results-count"], [class*="total"], [data-qa="RESULTS_COUNT"]'
      );
      if (countEl) {
        const countText = await countEl.innerText();
        const countMatch = countText.replace(/\./g, '').match(/[\d]+/);
        if (countMatch) {
          totalCount = parseInt(countMatch[0]);
        }
      }

      console.log(`Extracted ${listings.length} listings from HTML`);
    } catch (error) {
      console.error('HTML extraction failed:', error);
    }

    return {
      total_count: totalCount,
      listings,
      page: 1,
      page_size: listings.length,
    };
  }

  /**
   * Search for listings
   */
  async search(
    city: string,
    state: string = 'SP',
    transaction: string = 'venda',
    propertyType: string = 'imoveis',
    page: number = 1
  ): Promise<ZapSearchResult> {
    if (!this.context) {
      throw new Error('Browser not initialized. Call init() first.');
    }

    const url = this.buildUrl(state, city, transaction, propertyType, page);
    console.log(`Scraping: ${url}`);

    const pageObj = await this.context.newPage();

    try {
      await pageObj.goto(url, {
        waitUntil: 'domcontentloaded',
        timeout: config.browserTimeout,
      });

      // Wait for dynamic content
      await pageObj.waitForTimeout(5000);

      // Scroll to load lazy content
      for (let i = 0; i < 3; i++) {
        await pageObj.evaluate(() => window.scrollBy(0, window.innerHeight));
        await pageObj.waitForTimeout(1000);
      }

      const result = await this.extractFromPage(pageObj, transaction);

      return result;
    } finally {
      await pageObj.close();
    }
  }

  /**
   * Scrape all listings for a search and send to Core Service
   */
  async scrapeAndIngest(
    city: string,
    state: string = 'SP',
    transaction: string = 'venda',
    propertyType: string = 'imoveis',
    maxPages: number = config.maxPages
  ) {
    console.log(
      `\nStarting scrape: ${city}, ${state} - ${transaction} - ${propertyType}`
    );
    console.log(`Max pages: ${maxPages}`);

    let totalProcessed = 0;
    let totalErrors = 0;

    for (let page = 1; page <= maxPages; page++) {
      try {
        console.log(`\nPage ${page}/${maxPages}...`);

        const result = await this.search(
          city,
          state,
          transaction,
          propertyType,
          page
        );

        if (result.listings.length === 0) {
          console.log('No more listings found. Stopping.');
          break;
        }

        console.log(
          `Found ${result.listings.length} listings (Total: ${result.total_count.toLocaleString()})`
        );

        // Process each listing
        for (const listing of result.listings) {
          try {
            const standardized = transformToStandard(listing);

            // Determine portal ID
            let portalId: string;
            if ('listing' in listing) {
              portalId = listing.listing.id;
            } else {
              portalId = listing.id || '';
            }

            if (!portalId) {
              console.log('Skipping listing without ID');
              continue;
            }

            // Send to Core Service
            await sendToCoreService({
              portal: config.portal,
              portal_id: portalId,
              country: config.country,
              data: standardized,
              raw_data: listing,
            });

            totalProcessed++;

            if (config.debug) {
              console.log(
                `✓ Processed listing ${portalId}: ${standardized.title?.slice(0, 50)}...`
              );
            }
          } catch (error) {
            totalErrors++;
            console.error('Error processing listing:', error);
          }
        }

        console.log(
          `Page ${page} complete. Processed: ${totalProcessed}, Errors: ${totalErrors}`
        );

        // Rate limiting between pages
        if (page < maxPages) {
          await sleep(config.requestDelayMs);
        }
      } catch (error) {
        console.error(`Error on page ${page}:`, error);
        // Continue to next page
      }
    }

    console.log('\n=== Scraping Summary ===');
    console.log(`Total processed: ${totalProcessed}`);
    console.log(`Total errors: ${totalErrors}`);
  }
}

/**
 * Utility: Sleep for rate limiting
 */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Main execution
 */
async function main() {
  console.log('='.repeat(60));
  console.log('ZAP Imóveis Scraper - Brazil');
  console.log('='.repeat(60));

  const scraper = new ZapImoveisScraper();

  try {
    await scraper.init();

    // Example: Scrape São Paulo apartments for sale
    await scraper.scrapeAndIngest(
      config.defaultCity,
      config.defaultState,
      config.defaultTransaction,
      config.defaultPropertyType,
      config.maxPages
    );

    console.log('\n✓ Scraping completed successfully');
  } catch (error) {
    console.error('\n✗ Scraping failed:', error);
    process.exit(1);
  } finally {
    await scraper.close();
  }
}

// Run scraper
if (require.main === module) {
  main();
}

export { ZapImoveisScraper, main };
