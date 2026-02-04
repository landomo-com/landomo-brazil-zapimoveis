# Landomo - ZAP Imóveis Scraper (Brazil)

Scraper for [ZAP Imóveis](https://www.zapimoveis.com.br), one of Brazil's largest real estate portals.

## Portal Information

- **Portal**: ZAP Imóveis
- **Country**: Brazil
- **URL**: https://www.zapimoveis.com.br
- **Owner**: OLX Group (same as Viva Real)
- **Coverage**: Nationwide

## Technical Details

### Challenges

- **Cloudflare Protection**: Strong anti-bot measures
- **Dynamic Content**: React-based SPA with client-side rendering
- **Rate Limiting**: Aggressive rate limiting

### Approach

1. **Browser Automation**: Uses Playwright to bypass Cloudflare
2. **Data Extraction**:
   - Primary: Extract from `__NEXT_DATA__` JSON
   - Fallback: HTML parsing if JSON not available
3. **Two Methods**:
   - API format (structured JSON from __NEXT_DATA__)
   - HTML parsing (CSS selectors)

### Scraping Method

- **Method**: Browser Automation (Playwright)
- **Complexity**: High
- **Blocker**: Cloudflare Protection

## Installation

```bash
npm install
```

Install Playwright browsers:

```bash
npx playwright install chromium
```

## Configuration

Copy `.env.example` to `.env` and configure:

```bash
cp .env.example .env
```

Required:
- `LANDOMO_API_KEY` - Your Landomo API key

Optional:
- `DEFAULT_CITY` - City to scrape (default: São Paulo)
- `DEFAULT_STATE` - State code (default: SP)
- `DEFAULT_TRANSACTION` - venda (sale) or aluguel (rent)
- `DEFAULT_PROPERTY_TYPE` - apartamentos, casas, terrenos, imoveis
- `MAX_PAGES` - Maximum pages to scrape (default: 10)
- `HEADLESS` - Run browser in headless mode (default: true)
- `DEBUG` - Enable debug logging

## Usage

### Basic Usage

```bash
npm start
```

This will scrape the default configuration (São Paulo apartments for sale).

### Development Mode

Watch for changes:

```bash
npm run dev
```

### Type Checking

```bash
npm run type-check
```

## Search Parameters

### Transaction Types

- `venda` - Sale
- `aluguel` - Rent

### Property Types

- `apartamentos` - Apartments
- `casas` - Houses
- `terrenos` - Land/Lots
- `comercial` - Commercial
- `imoveis` - All properties

### States (examples)

- `SP` - São Paulo
- `RJ` - Rio de Janeiro
- `MG` - Minas Gerais
- `RS` - Rio Grande do Sul
- `PR` - Paraná
- `SC` - Santa Catarina
- `BA` - Bahia
- `PE` - Pernambuco

## Data Format

### Brazil-Specific Fields

ZAP Imóveis provides rich data specific to the Brazilian market:

```typescript
{
  // Standard fields
  price: 950000,
  currency: "BRL",
  bedrooms: 3,
  bathrooms: 2,

  // Brazil-specific
  country_specific: {
    suites: 1,                    // Bedrooms with ensuite
    total_area_m2: 120,           // Total area
    usable_area_m2: 95,           // Usable area
    condo_fee: 800,               // Monthly condominium fee
    iptu_yearly: 2400,            // Annual property tax
    neighborhood: "Vila Olímpia", // Bairro
    zone: "Sul",                  // Zone
    construction_status: "Novo",  // Construction status
    unit_types: ["apartamento"],  // Unit types
    stamps: ["Lançamento"]        // Special tags
  }
}
```

### Property Types Mapping

ZAP Imóveis → Landomo Standard:

- `apartamento`, `flat`, `studio`, `kitnet`, `loft` → `apartment`
- `casa`, `sobrado` → `house`
- `terreno`, `lote` → `land`
- `comercial`, `sala`, `loja`, `galpão` → `commercial`
- `cobertura` → `penthouse`
- `fazenda`, `sítio` → `farm`

## Architecture

```
src/
├── scraper.ts      # Main scraper (Playwright-based)
├── transformer.ts  # Portal → Standard format
├── types.ts        # ZAP Imóveis types
└── config.ts       # Configuration
```

### Scraping Flow

1. **Initialize Playwright browser**
2. **Navigate to search URL**
3. **Extract listings**:
   - Try to parse `__NEXT_DATA__` script tag
   - Fall back to HTML parsing if needed
4. **Transform to standard format**
5. **Send to Landomo Core Service**
6. **Repeat for all pages**

## Testing

Run a test scrape with limited pages:

```bash
# Set MAX_PAGES=1 in .env
MAX_PAGES=1 npm start
```

Enable debug logging:

```bash
DEBUG=true npm start
```

Run in non-headless mode (see browser):

```bash
HEADLESS=false npm start
```

## Rate Limiting

The scraper includes rate limiting to avoid getting blocked:

- **Page Delay**: 2 seconds between pages (configurable)
- **Scroll Delay**: 1 second between scrolls
- **Initial Wait**: 5 seconds for page load

Adjust in `.env`:

```bash
REQUEST_DELAY_MS=3000  # 3 seconds between pages
```

## Troubleshooting

### Cloudflare Challenge

If you see Cloudflare challenges:

1. Try running in non-headless mode: `HEADLESS=false`
2. Increase delays: `REQUEST_DELAY_MS=5000`
3. Use a proxy (configure in `.env`)

### No Listings Found

1. Check the URL format is correct
2. Verify city name spelling (use Portuguese with accents)
3. Try a different property type
4. Check if ZAP changed their HTML structure

### Browser Issues

Install Playwright browsers:

```bash
npx playwright install chromium
```

Or install all browsers:

```bash
npx playwright install
```

## Production Deployment

1. Set environment variables:
   ```bash
   LANDOMO_API_KEY=your_production_key
   HEADLESS=true
   DEBUG=false
   ```

2. Run with process manager (PM2):
   ```bash
   pm2 start npm --name "zapimoveis" -- start
   ```

3. Schedule with cron:
   ```bash
   # Run daily at 3 AM
   0 3 * * * cd /path/to/scraper && npm start
   ```

## Related Scrapers

- [landomo-brazil-vivareal](../landomo-brazil-vivareal) - Viva Real (sister site, same parent company)
- [landomo-brazil-olx](../landomo-brazil-olx) - OLX Brazil
- [landomo-brazil-imovelweb](../landomo-brazil-imovelweb) - ImovelWeb

## Notes

- ZAP Imóveis and Viva Real share the same parent company (OLX Group)
- They use similar APIs but ZAP has stricter bot protection
- Data quality is generally high with detailed property information
- Images are plentiful (typically 10-30 per listing)
- Geo-coordinates are usually available

## License

UNLICENSED - Proprietary Landomo scraper

---

**Status**: ✅ Production Ready

**Last Updated**: 2026-02-04
