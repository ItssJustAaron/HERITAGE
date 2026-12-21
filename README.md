# Heritage House Removals

A responsive, sixteen-page removals website with service pages, moving guides and a four-step quote request. The design uses Heritage's existing logo and truck photograph.

## Quote requests

- On `*.github.io`, the quote form prepares a WhatsApp message addressed to the existing business number. The customer must open WhatsApp and press Send. The site does not claim that a request has been received or stored.
- On an HTTPS PHP host, the form posts JSON to the existing `booking.php` endpoint. The original service categories and database schema are retained. Inventory, access, packing and street address information are included in `details`, within the existing byte limit.
- PHP booking administration is hidden on GitHub Pages because Pages does not execute PHP.
- Prices, availability and bookings must be confirmed by the team. No automated pricing, payment, driver tracking or customer account service is represented as available.

## Postcodes

UK postcode suggestions use Postcodes.io. An exact postcode shows its approximate location in Google Maps, with an external Maps link. Customers can enter towns and countries manually. A postcode map is not an individual house location; street addresses are collected separately. These features depend on the third-party services being reachable.

## Development

Run `python build_site.py` to regenerate the sixteen HTML pages and shared `site.js`. Edit the generator when changing page markup. The stylesheet, quote script and postcode script are maintained separately. Existing PHP files are unchanged.

Run `python tests/validate_site.py` for local links, headings, identifiers, service mappings and form integration checks. Run `node --test tests/quote.test.cjs` for quote navigation, payloads, validation, retries and the GitHub Pages WhatsApp handoff. Run `node --check quote.js`, `node --check postcode.js` and `node --check site.js` for syntax.

Preview locally using any static web server; PHP booking persistence requires an HTTPS PHP server with PDO SQLite, and write access to the private directory above the document root as required by the existing backend. A static development server will not save bookings.
