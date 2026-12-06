# Premium Technology Commerce

The storefront now includes home, personal care, winterwear, fitness, travel and automotive collections alongside tech. For production hosting, use [the deployment guide](DEPLOYMENT.md).

Phase 01 established the MERN foundation; Phase 02 added the premium design system; Phase 03 added Mongoose persistence; Phase 04 added the versioned REST API; Phase 05 added customer and admin authentication; Phase 06 added product management; Phase 07 adds professional gadget discovery; Phase 08 adds the premium customer storefront; and Phase 10 adds the server-authoritative cart and one-page checkout.

## Architecture

```text
.
├── client/                 React + TypeScript + Vite storefront shell
│   └── src/
│       ├── app/            Providers and routing
│       ├── components/     Reusable layout, media, state, and UI components
│       ├── config/         Runtime application configuration
│       ├── contexts/       Cross-cutting React state
│       ├── hooks/          Reusable query and UI hooks
│       ├── i18n/           English and Bangla message catalogs
│       ├── layouts/        Route layout shells
│       ├── lib/            Shared client utilities and library setup
│       ├── pages/          Route-level components
│       ├── motion/         Shared Framer Motion presets
│       ├── services/       API clients and external service adapters
│       ├── styles/         Tailwind entry and global styles
│       ├── theme/          Typed theme configuration and CSS-variable provider
│       ├── types/          Client-specific TypeScript types
│       └── utils/          Pure client helpers
├── server/                 Express + TypeScript + MongoDB API
│   └── src/
│       ├── config/         Validated environment and database setup
│       ├── controllers/    HTTP request handlers
│       ├── middleware/     Auth, RBAC, validation, errors, and security
│       ├── models/         Validated domain persistence models and indexes
│       ├── repositories/   Focused MongoDB read/write queries
│       ├── routes/         Versioned API route composition
│       ├── seeds/          Explicit, idempotent demo catalog definitions
│       ├── services/       Business services and integration contracts
│       ├── types/          Express and server type augmentation
│       ├── utils/          Errors, logging, and async helpers
│       └── validators/     Zod request schemas
└── shared/                 Frontend/backend API and authentication contracts
```

The repository uses npm workspaces so dependency installation and quality checks run from the root.

## Phase 03 database architecture

The model exports are in `server/src/models/index.ts`. Collections are consolidated where a separate model would duplicate data:

| Area | Models and embedded data |
| --- | --- |
| Identity | `User` with customer profile, saved addresses, role, and admin permissions |
| Catalog | Hierarchical `Category`, `Brand`, `Product`, flexible `ProductVariant`, `InventoryMovement` audit |
| Shopping | `Cart`, `Wishlist`, `Order` with embedded item, address, and delivery snapshots |
| Fulfillment | `DeliveryZone`, `DeliveryRule`, `CourierProvider`, `Payment`, `Shipment` with embedded status history |
| Experience | `Coupon`, `Review` (including rating), `CmsBlock` (banner/section), `SiteSettings` (including theme), `MediaAsset`, `Notification`, `AnalyticsEvent` |

- Money is stored as non-negative integer minor units (for example, 349000 represents BDT 3,490.00). Simple products keep stock on `Product`; products with variants keep it only on `ProductVariant`, avoiding duplicate balances. Inventory movements audit changes. Future stock-writing services must update the balance and movement together in a MongoDB transaction.
- Order items retain product name, SKU, variant attributes, unit price, cost price, and optional image snapshots. Orders also retain shipping address and delivery-rule fee/ETA snapshots. Model-level save and query-update guards prevent editing those snapshots and totals after creation, so later catalog or rule edits cannot rewrite historical values. Direct native-driver writes must still be restricted by application permissions.
- Delivery fees live in editable `DeliveryRule` documents, never in component constants. Geographic scopes support area, district, division, zone, and default. The later delivery resolver must apply that precedence and snapshot the selected rule on the order.
- Schema validation covers required fields, enums, safe-integer prices/stock, sale-price bounds, flexible variant attributes, object ID casting, and cross-field totals. MongoDB indexes enforce unique fields. Mongoose references are not foreign keys: future write services must verify referenced records, use transactions where multiple collections change, and enable validators on query updates.
- No startup reset is present. The explicit Phase 06 demo seed uses stable keys, inserts missing definitions only, and never updates or deletes an existing product.

Production startup does not build indexes implicitly. After the server build, provision declared indexes with the add-only command below. It creates missing indexes and does not drop collections or unrelated indexes:

```bash
npm run db:indexes -w @tech-commerce/server
```

The regular test suite runs schema and HTTP validation tests without MongoDB. To include real uniqueness, population, snapshot, catalog, health, and authorization integration checks, set `MONGODB_TEST_URI` to an isolated local database whose name contains `test` (for example `mongodb://127.0.0.1:27019/tech-commerce-tests`) before running `npm test`. Integration tests do not reset or drop that database; their small test records remain there for inspection.

## Phase 04 API architecture

All routes are under `/api/v1`. Routes compose Zod validators and controllers; controllers handle HTTP, services coordinate behavior, and repositories own MongoDB queries. Success responses use `{ success: true, message, data, meta? }`; errors use `{ success: false, message, error: { code, details? } }`. Validation errors include field-level details. Internal stack traces are never sent to clients.

- `GET /api/v1/health` reports API status, MongoDB connection state, environment, and timestamp. It returns 503 when the database is not connected, without exposing the database URI.
- `GET /api/v1/products` lists active products only. Phase 07 extends its validated server-side query with category, subcategory, brand, effective price, approved rating, stock availability, variant attributes, warranty, discount, and discovery sorts. Pagination is capped at 50 records and cost prices are never selected for the public response.
- `GET /api/v1/products/:slug` returns one active product or a consistent 404. Draft and archived products are not public.
- Bearer-token middleware verifies HS256 signature, issuer, audience, expiration, and a valid user ID, then checks the account's current status and role in MongoDB. `authorize(...)` provides role gates for later protected routes. Token issuance and sign-in are deliberately not part of Phase 04.
- Helmet, compression, structured request logging, strict CORS origin allowlisting, a 300-request/15-minute rate limit, body-size limits, strict query schemas, and centralized error translation are applied at the app boundary. The allowlist uses `CORS_ORIGINS` (comma-separated) or `CLIENT_ORIGIN`. Production requires explicit database URI, CORS origin, and unique `JWT_ACCESS_SECRET`; local runs without a configured secret use a new ephemeral random secret per process.

Production startup does not build the product text-search index implicitly. Run the add-only `db:indexes` command above when deploying this phase.

## Phase 05 authentication

Customer and Admin authentication uses short-lived signed access tokens plus rotating opaque refresh credentials stored as hashes and delivered in an HTTP-only, same-site cookie. Passwords use Node's scrypt implementation with per-password random salts. Access checks reload the account and session so logout, password changes, disabled users, and role changes take effect without waiting for the access token to expire.

- Customer APIs cover registration, login/logout, session refresh, profile updates, password change, enumeration-safe forgot/reset password, and email/phone verification foundations.
- Admin login rejects customer accounts. Admin routes require an admin role and then a named permission; product management is available to Super Admin, Admin, and Product Manager roles.
- Verification and reset tokens are single-use, expire, and are stored only as SHA-256 hashes. Delivery is represented by an integration boundary; production must attach real email/SMS providers.
- The client keeps access tokens in memory and restores sessions through the secure refresh cookie. `/login`, `/register`, `/forgot-password`, `/reset-password`, `/account`, and `/admin/login` provide the corresponding responsive flows.

## Phase 06 product management

The protected Admin catalog is available at `/admin/products`. Its responsive list and React Hook Form + Zod editor cover Basic Information, Pricing, Inventory, Variants, Images, Specifications, Warranty, SEO, and Visibility.

- `GET/POST /api/v1/admin/products`, `GET/PATCH/DELETE /api/v1/admin/products/:id`, and action endpoints for `archive`, `restore`, `enable`, `disable`, `duplicate`, and `inventory` are protected by `products:manage`.
- Variants use arbitrary name/value attributes rather than category-specific columns. Each variant supports SKU, barcode, prices, audited stock, ready image assets, weight, dimensions, and enabled/disabled status.
- Admin delete is always a soft delete. Public queries require `status: active` and no `deletedAt`; Admin can include deleted records and restore them. Product and variant documents stay in place, while immutable embedded order snapshots preserve the historical name, SKU, attributes, prices, cost, and image.
- Catalog writes verify Brand, Category, Subcategory, and ready MediaAsset references. Unique slug, SKU, barcode, seed key, and variant-combination indexes provide database-level conflict protection. Stock changes through the inventory endpoint or editor produce `InventoryMovement` records.
- Duplication creates a draft with fresh identifiers and zero stock so it cannot accidentally publish or clone inventory. Omitted variants are disabled rather than physically deleted.

The demo catalog is never run during startup. After building the server, invoke it explicitly:

```bash
npm run build -w @tech-commerce/server
npm run db:seed-demo -w @tech-commerce/server
```

Running the command again creates no duplicates. Existing records are skipped wholesale, so Admin edits, archives, and soft deletes are preserved.

## Phase 07 gadget discovery

The customer catalog is available at `/shop`. Search is debounced in the browser and executed on the server across product name, brand, SKU, category, and tags. Results remain server-paginated and support category, subcategory, brand, effective price, approved rating, availability, Color, Storage, RAM, Capacity, warranty, and discount filters.

- Sort choices are Most Relevant, Newest, Oldest, Price Low to High, Price High to Low, Highest Rated, and Best Selling. Relevance gives exact SKU/name and name-prefix matches priority; best-selling uses the product sales counter with the existing bestseller signal as a fallback.
- Variant stock and attribute filters are resolved inside the MongoDB aggregation before pagination. Approved review aggregates are used before rating filters and rating sorting, so the browser never downloads the full catalog.
- `GET /api/v1/catalog/facets` supplies active category trees, brands, product counts, effective price bounds, warranty choices, and flexible variant values for the filter UI.
- `/admin/taxonomy` and the protected `/api/v1/admin/taxonomy/*` routes provide category, subcategory, and brand management to roles with `products:manage`. A category supports one subcategory level. Deletion fails closed when products or children still reference the record; Admin can hide it instead.
- Category/brand status lookups, subcategory-price queries, sales sorting, warranty, and flexible variant-attribute access have focused indexes. The existing add-only `db:indexes` deployment command provisions them without destructive reset behavior.
- Desktop uses a sticky discovery sidebar. Mobile uses a dedicated filter drawer with touch-sized controls rather than an overflowing desktop layout. Filter state is URL-addressable and pagination stays bounded for large result sets.

## Phase 08 customer storefront

The homepage at `/` is the primary customer experience. It includes the hero, featured products, new arrivals, best sellers, trending products, flash deals, category and brand discovery, the tech-deal editorial, accessories, value proposition, testimonials, trust signals, newsletter, and the full customer footer.

- Product collections are loaded through TanStack Query from the public catalog API. The API enriches each safe public product with brand/category display data, ready media URLs and dimensions, available stock, and approved review aggregates; cost and admin-only fields remain excluded.
- Product cards provide lazy-loaded dimensioned images, sale pricing, rating, stock state, wishlist motion, and cart integration. Phase 10 replaces the earlier quick-add placeholder with persistent server-backed cart mutations and exact variant selection; wishlist persistence remains for its dedicated phase.
- The hero uses the local optimized `client/public/images/storefront/hero-tech-collection.jpg` asset, while all layout color, spacing, radius, and motion choices continue to consume the Phase 02 theme system.
- Product rows become touch-friendly snap rails on small screens and intentional grids on desktop. The homepage was checked at 320, 375, 390, 430, 768, 1024, 1280, and 1440 pixels with no page-level horizontal overflow.

## Phase 10 cart and one-page checkout

- `GET /api/v1/cart` creates or resumes an HTTP-only guest cart. Customer sign-in merges that cart into the authenticated customer cart without trusting browser prices.
- Cart item, quantity, exact variant, stock, coupon, and current-price validation live under `/api/v1/cart`. Variant products open an on-demand option picker instead of guessing a color, capacity, layout, or other flexible combination.
- `POST /api/v1/checkout/quote` calculates subtotal, coupon discount, delivery, payment charge, and grand total on the server. Delivery precedence is area → district → division → zone → default using editable `DeliveryRule` records.
- `POST /api/v1/checkout/orders` uses a client idempotency key and MongoDB transaction to revalidate and decrement stock, append inventory movements, consume a coupon, create immutable order/payment snapshots, and clear the cart atomically. Production MongoDB must run as a replica set for transaction support.
- `SiteSettings.checkout` controls guest checkout and payment method records. COD is enabled by default; bKash, Nagad, SSLCommerz, and future providers remain disabled until their real provider flow is configured.
- The storefront now includes a responsive cart drawer, full cart page, one-page checkout, mobile sticky order CTA, animated confirmation, and private tracking lookup using order number plus delivery phone.
- The demo seed creates one editable default delivery rule only when none exists. It never overwrites an Admin-managed rule or resets database data.

## Phase 02 design system

Open `/design-system` in the running storefront to inspect all reusable components, design tokens, typography, Bangla text, light/dark themes, and interactive states. The page uses illustrative product content only; it is not a product catalog.

- `client/src/theme/config.ts` contains the typed light/dark palettes, button style, English/Bangla font stacks, type scale, spacing, radius, shadows, and timing tokens. `ThemeProvider` applies these as CSS variables, so components use semantic token classes rather than embedded color values. It accepts a `config` prop for a future validated Admin-supplied configuration; Admin controls are not implemented in Phase 02.
- `client/src/components/ui/` contains the reusable action, form, commerce, navigation, overlay, feedback, and loading components. `client/src/components/states/` contains empty, error, and loading states.
- `client/src/motion/presets.ts` centralizes restrained Framer Motion transitions. Components also respect `prefers-reduced-motion`.
- The responsive layout was checked at 320, 375, 390, 430, 768, 1024, 1280, and 1440 pixels. Mobile navigation uses a drawer instead of compressing desktop navigation.

## Requirements

- Node.js 20 or newer
- npm 10 or newer
- MongoDB 7 or newer, local or hosted

## Local setup

1. Install all workspace dependencies:

   ```bash
   npm install
   ```

2. Create local environment files:

   ```bash
   cp server/.env.example server/.env
   cp client/.env.example client/.env
   ```

   On Windows PowerShell, use `Copy-Item` instead of `cp` if aliases are disabled.

3. Replace `JWT_ACCESS_SECRET` with a random value of at least 32 characters. Set `MONGODB_URI`, `CLIENT_ORIGIN`, and `VITE_API_URL` for your environment.

4. Start MongoDB, then run both applications:

   ```bash
   npm run dev
   ```

   Run this command from the project root in the VS Code terminal with the MongoDB replica set from `server/.env` running. It starts both Vite and Express. Open the URL printed by Vite. It normally uses `http://localhost:5173` and may pick another port if a preview is already open. Go to `/api/v1/health` on that same URL to check the database connection. An existing development server on port 4000 should be reused or stopped before launching a second copy.

   Upload a custom logo under **Admin → Settings → Store logo**. If the store has no uploaded logo, it shows the animated shop initial. The animation respects the device's reduced-motion setting.

## Quality commands

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

To preview the production client build:

```bash
npm run preview -w @tech-commerce/client
```

To run the compiled API, make sure its environment and MongoDB are available, then use:

```bash
npm start
```

## Configuration and future integrations

- Secrets and deployment values belong in environment variables. Real `.env` files are ignored by Git.
- Client and server responses share typed contracts from `@tech-commerce/shared`.
- Authentication, refresh sessions, verification foundations, and role/permission authorization protect customer and Admin routes.
- Payment, courier, and cloud-image providers can implement the contracts in `server/src/services/integrations.ts`; no provider credentials or business configuration are hardcoded.
- The frontend includes React Router, TanStack Query, Axios, React Hook Form, Zod, Framer Motion, Lottie, Tailwind CSS, and Radix accessibility primitives for later feature phases.

## API

### `GET /api/v1/health`

Returns connection-state health without exposing configuration. When MongoDB is disconnected the status is `degraded` and the HTTP status is 503:

```json
{
  "success": true,
  "message": "API is healthy.",
  "data": {
    "status": "healthy",
    "database": "connected",
    "environment": "development",
    "timestamp": "2026-01-01T00:00:00.000Z",
    "uptimeSeconds": 10
  }
}
```

The server connects to MongoDB before it starts listening; the endpoint also reflects a later connection loss.

