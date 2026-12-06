# Production Readiness Audit

## Deployment preparation · 2026-12-04

- Admin Settings now stores separate public phone and WhatsApp numbers. Browser inspection verified the settings form, and tests verified the saved numbers, clearing the buttons, and their storefront link destinations.
- The deployment guide now covers Atlas access, Cloudinary credentials, and how to carry over the existing store data. The MongoDB transaction check passed against an isolated local replica set. Running the demo seed twice created 24 products on the first run and zero duplicates on the second.
- The brand-media migration dry run found a saved test logo and confirmed its MongoDB reference stayed intact. The production check can verify a temporary cloud upload, public access, and cleanup once credentials are available.
- All 111 automated tests passed. TypeScript, lint, both production builds, and the production dependency audit also passed.
- The deployed domain, production MongoDB connection, and cloud storage access still need configuration and a staging check. No public deployment was made during this pass. [Deployment guide](DEPLOYMENT.md)

## Follow-up audit · 2026-12-04

**Release status: NOT READY for public production.** The local storefront, Admin, and MongoDB are running. The deployment guide covers the target setup. A Docker image build and staging smoke test remain pending because Docker and a configured production environment were unavailable. [Deployment guide](DEPLOYMENT.md)

- **Branding.** Admin Settings includes an image chooser, preview, and Save logo action. The upload pipeline validates and optimizes the image, and MongoDB stores the storefront logo reference. An isolated test signed in as an admin, uploaded a PNG, saved it as the logo, confirmed the MongoDB reference, fetched the public WebP, and checked that the media library protects the referenced logo from deletion.
- **Automated checks.** The frontend suite passed 26 tests and the MongoDB-backed backend suite passed 82 tests. TypeScript, lint, and both production builds passed. The dependency audit reported zero known vulnerabilities.
- **Storefront.** Product detail pages now show available options, imagery, stock, pricing, reviews and product information. Quick checkout preserves the selected option and quantity. Wishlist buttons save to the signed-in customer account, and guests are prompted to sign in. Combined attribute filters match one real variant.
- **Responsive browser checks.** At 320 px, the homepage, catalog, product detail, checkout, Admin Settings, and Admin Orders showed no page overflow. The catalog filter drawer opened at that width. At 390 px, catalog search opened a product detail page, and a two-unit quick order displayed its server-calculated subtotal and delivery charge. The storefront menu exposed categories and wishlist at 768 px. Admin’s logo form was visible at 1440 px. Results are from desktop browser emulation.
- **Security and data integrity.** Compatible dependency updates cleared the reported vulnerabilities. Logo images use the existing authenticated upload endpoint and approved media formats. The checkout regression suite covers duplicate delivery-area listings, persisted rates, order snapshots, stock and duplicate submissions.
- **Production configuration.** A public HTTPS deployment, production MongoDB and backups, encryption secrets, Cloudinary or S3, and email/SMS delivery still require host configuration and verification. Keep unverified live payment and courier integrations disabled. Local checkout and test integrations do not establish live provider readiness.

The original Phase 20 results follow as historical context.

Audit date: 2026-10-23  
Application timezone: `Asia/Dhaka`  
Scope: Phase 20 final production-readiness audit  
Final status: **NOT READY**

## Executive summary

The application has a substantial production-grade foundation: the TypeScript, lint, automated test, production build, dependency audit, database-backed integration suite, responsive shell, guest checkout, order snapshots, Admin modules, analytics, and demo integration boundaries all pass the checks recorded below.

Release is blocked by two incomplete core customer flows:

1. There is no customer product-detail page or `/products/:slug` route. A customer cannot open the required gallery, specifications, reviews, delivery information, or dynamic variant experience from a product card.
2. Wishlist controls on storefront product cards only update component-local state. They do not persist to the authenticated customer's wishlist API, although the account wishlist page and backend architecture exist.

No payment or courier provider was tested with real provider credentials or an official live/sandbox environment. Live integrations are therefore **not verified**. Email/SMS token delivery and production media storage are also not configured in the audited environment.

These are release blockers, not reasons to discard the existing architecture. The current codebase should be completed in place.

## Audit fixes applied

- Redacted access tokens, refresh cookies, `Set-Cookie`, payment signatures, courier signatures, and guest confirmation tokens from structured HTTP logs.
- Added a regression test proving sensitive values do not survive request/response log serialization.
- Separated anonymous session-refresh throttling from password-login throttling. Background refresh failures can no longer consume the 20-attempt password login allowance; refresh now has its own 120-request/15-minute limiter.
- Added a regression test proving 21 anonymous refresh failures do not lock the password-login endpoint.
- Repaired the review integration fixture so it references the required historical order.
- Added the current payment/courier encryption and Cloudinary/S3 settings to `server/.env.example`.
- Added `rel="noreferrer"` to the Admin storefront preview link opened in a new tab.

## Completed feature inventory

### Customer-facing

- CMS/theme-driven homepage and premium responsive storefront shell.
- Server-side catalog search, filtering, sorting, pagination, and facets.
- Product cards with pricing, sale badges, stock state, quick add, responsive images, and variant picker.
- Cart drawer and full cart page with server-authoritative cart calculations.
- One-page checkout with Bangladesh phone validation, searchable delivery location, delivery quote, coupons, payment methods, and guest checkout.
- Duplicate-order protection through checkout idempotency.
- Order confirmation and public order tracking guarded by order number plus delivery phone.
- Customer authentication, profile, orders, order details, tracking, saved addresses, reviews, returns, wishlist account page, and security pages.
- Demo payment and demo courier states are clearly labeled as simulated.

### Admin

- Persistent responsive Admin shell with direct-route support, mobile navigation, breadcrumb, search, notifications, and profile controls.
- Products, categories, subcategories, brands, orders, customers, payments, coupons, reviews, media, homepage, theme, analytics, settings, delivery, courier, returns, and invoices.
- Role- and permission-aware protected routes.
- Product archive/restore and immutable historical order snapshots.
- Delivery rules, checkout/payment configuration, encrypted courier configuration, media references, homepage CMS, and dynamic theme settings.
- Server-side sales/profit analytics using stored `costPriceSnapshot` values.

### Platform and data

- Express `/api/v1` architecture with controllers, services, middleware, validation, consistent errors, health checks, logging, compression, Helmet, CORS, and rate limiting.
- Mongoose schemas with validation, references, targeted indexes, timestamps, and unique constraints.
- MongoDB transactions for checkout and other multi-record financial/order operations.
- Idempotent demo product seed command that creates missing demo definitions without overwriting Admin edits.
- Explicit index provisioning command; production does not rely on automatic index creation.
- Cloudinary and S3-compatible media adapters with MIME/content/dimension validation and generated image derivatives.

## Test results

### Final automated results

| Check | Result |
| --- | --- |
| TypeScript | Passed |
| ESLint | Passed |
| Client tests | 26 passed |
| Server tests with fresh MongoDB replica-set database | 78 passed |
| Server test files | 15 passed |
| Production client build | Passed |
| Production server build | Passed |
| Dependency audit | Passed: 0 known vulnerabilities |

The database-backed test suite covers model validation and uniqueness, authentication and role restrictions, catalog/discovery combinations, cart and checkout, stock, coupons, delivery rules, payments, webhook idempotency, couriers, media, customer accounts, returns, Admin platform functions, historical snapshots, and analytics.

### Browser and responsive results

Browser checks ran against the real local Vite client, Express API, and an isolated MongoDB replica set.

- Public routes: 30 checks across `320`, `375`, `390`, `430`, `768`, `1024`, `1280`, and `1440` px.
- Admin: 64 responsive checks plus 32 direct module-route checks across mobile and desktop.
- Customer account: 20 responsive checks plus 18 direct route checks at mobile and desktop widths.
- No horizontal overflow, missing image `alt`, unnamed visible form/button/link controls, visible error states, console errors, or same-origin request failures were observed in these checks.
- Reduced-motion media preference was detected and respected.
- Keyboard Tab navigation produced a visible focus indicator.
- Mobile end-to-end flow passed: search -> debounced result -> filter drawer -> in-stock filter -> variant picker -> cart -> server delivery quote -> guest COD order -> confirmation -> public tracking.
- Admin login and shell were visually checked; authentication and authorization behavior is also covered by integration tests.

This is strong release evidence, but it is not a substitute for testing on physical iOS/Android devices and the final production hosting stack.

### Initial failures found during the audit

The following failures occurred during diagnosis and were resolved before the final run:

- A review integration fixture omitted its newly required order reference. The fixture now creates and references a valid delivered, paid order snapshot.
- A regression assertion expected HTTP 400 while the established request-validation contract correctly returns HTTP 422. The test now asserts the actual API contract.
- A repeated run reused an already-populated audit database, causing duplicate fixtures and analytics contamination. The final 78-test result used a fresh isolated database. Production startup code did not delete or reset any data.
- Browser automation exposed session-refresh requests exhausting password-login throttling. Refresh and password-login throttling are now isolated and regression-tested.

There are no failed automated tests in the final run. The unresolved items are functional release blockers listed below.

## Core flow audit

| Flow | Status | Evidence/limitation |
| --- | --- | --- |
| Homepage | Passed | Responsive browser checks and live data rendering. |
| Category/search/filters/sort | Passed | Server-side integration tests and mobile filter browser flow. |
| Product detail | **Failed / missing** | API detail endpoint exists, but no customer detail page or route is registered. |
| Variant selection | Passed in quick-add flow | Valid selectable combinations and server stock checks are exercised; full product-page experience is blocked by the missing page. |
| Cart | Passed | Browser flow and integration tests. |
| Checkout and guest checkout | Passed | Server-authoritative quote/order flow completed in browser and tests. |
| Customer login/account | Passed | Auth integration suite plus protected account route checks. |
| Wishlist | **Partial** | Account backend/page exist; storefront hearts are not persisted. |
| Reviews | Passed backend/account flow | Purchase eligibility and ownership are tested; product-page review presentation is blocked by missing detail page. |
| Tracking | Passed | Public phone-verified tracking and account tracking routes checked. |
| Admin login and shell | Passed | Visual login/shell check, direct routes, refresh behavior, and API auth tests. |
| Admin modules | Passed for route/load smoke | All requested modules loaded at mobile and desktop widths; destructive and historical-data operations remain guarded. |
| Analytics | Passed | Known-data aggregation suite verifies sales, costs, profit, refunds, period comparison, and access control. |

## Security audit

### Verified controls

- Passwords use a salted memory-hard hash; plaintext passwords are not stored.
- JWT access tokens enforce algorithm, issuer, audience, expiry, session, user status, and auth-version checks.
- Refresh sessions are stored and rotated; logout invalidates the session.
- Admin routes require authentication plus extensible roles/permissions.
- Customers are restricted to their own account, orders, addresses, reviews, returns, and wishlist data.
- Password-recovery response does not disclose account existence.
- Helmet security headers, strict origin allowlisting, credential-aware CORS, API/body limits, global throttling, auth throttling, recovery throttling, checkout throttling, and webhook throttling are present.
- Zod validators reject unknown input and MongoDB operator-shaped fields; ObjectIds, prices, stock, filters, and enums are validated.
- React does not use unsafe raw HTML rendering in the audited application code.
- File uploads are memory-bound and validate declared type, decoded image content, dimensions, animation state, and maximum size before storage.
- Payment and courier credentials are encrypted at rest using dedicated production secrets and excluded from normal query results.
- Payment verification checks order, amount, provider, transaction identity, state, and idempotency. Webhook transitions are transactionally guarded.
- Payment/courier credentials and media storage secrets are not returned to the frontend.
- Structured request/response logging now redacts authorization, cookies, signatures, and confirmation tokens.
- Production errors do not expose stack traces.

### Security limitations requiring deployment work

- Rotate and provision unique production values for every encryption/signing secret; never copy values from examples or tests.
- Set `TRUST_PROXY=true` only behind a trusted reverse proxy that overwrites forwarding headers. Keep it false otherwise.
- Terminate TLS at the deployment edge and enforce HTTPS-only cookies in production.
- Configure provider-specific webhook verification only after obtaining official provider documentation and credentials.
- Configure real email/SMS delivery for password-reset and verification tokens. The current non-test delivery boundary only records a token-delivery request in server logs and does not send a message.
- Run an infrastructure-level WAF/DDoS and malware scanning policy appropriate to the selected media provider; these are outside this repository.

## Performance audit

- Customer and Admin pages are route-level lazy loaded with Suspense fallbacks.
- Product and CMS images use lazy loading, responsive `sizes`, dimensions where available, and Cloudinary/S3 derivative architecture.
- React Query applies finite stale times to reduce repeat API calls.
- Catalog and Admin lists use server-side pagination, filtering, sorting, and indexed queries.
- Storefront configuration responses provide explicit caching behavior; transactional and health responses remain non-cacheable where appropriate.
- Production client output is split into route chunks and dedicated React, UI, motion, and data vendor chunks.
- Largest observed core chunks: React vendor about 318 kB raw / 100 kB gzip; UI vendor about 175 kB raw / 57 kB gzip; motion vendor about 137 kB raw / 45 kB gzip. No individual audited initial chunk exceeded the configured split architecture unexpectedly.
- Image aspect ratios and skeletons reduce layout shift.

Recommended post-deployment monitoring: real-user Core Web Vitals, API p95/p99 latency, Mongo slow-query logs, cache hit rate, storage transformation cost, and bundle regression budgets.

## Accessibility audit

- Semantic headings, labels, buttons, links, tables, and dialog primitives are used throughout the checked routes.
- Visible keyboard focus is implemented and observed.
- Dialogs/drawers use accessible primitives with focus management and escape behavior.
- `prefers-reduced-motion` is consumed by page, reveal, modal, and interaction animation paths.
- Form errors use field associations and alert/status semantics.
- Images observed in the audited routes had alternative text.
- Theme colors are tokenized, but final contrast must be revalidated whenever an Admin changes brand colors. The theme editor should not be treated as proof that every arbitrary color combination is accessible.

## Data integrity and safety

- No `dropDatabase()`, startup `deleteMany({})`, collection drop, or destructive startup seed behavior is present.
- Demo seed execution is explicit (`db:seed-demo`), idempotent, and does not overwrite Admin edits.
- Production Mongoose `autoIndex` is disabled; indexes are created explicitly during deployment.
- Orders retain item name, SKU, variant attributes, image, unit price, discounts, and `costPriceSnapshot`, so catalog/cost changes do not alter historical orders or profit.
- Delivery rule and charge data used at checkout are snapshotted on the order.
- Payment and shipment records are separate durable records with idempotency/transaction identifiers and status history.
- Product removal uses archival/soft-delete behavior where historical records depend on the product.
- Historical order records remain available for invoices, customer/payment history, and analytics.
- MongoDB must run as a replica set (or Atlas equivalent) because checkout/payment/order workflows use transactions.

## External integration status

| Integration | Status | Audit conclusion |
| --- | --- | --- |
| Cash on Delivery | DEMO/locally verified | Order creation, totals, stock checks, confirmation, and tracking passed in isolated QA. Production operations still require deployment smoke testing. |
| bKash | DEMO | Demo architecture is explicit. Live adapter deliberately returns `LIVE_PROVIDER_NOT_VERIFIED`. |
| Nagad | DEMO | Demo architecture is explicit. Live adapter deliberately returns `LIVE_PROVIDER_NOT_VERIFIED`. |
| SSLCommerz | DEMO | Demo architecture is explicit. Live adapter deliberately returns `LIVE_PROVIDER_NOT_VERIFIED`. |
| Generic signed payment webhook | Architecture tested | HMAC/idempotency behavior is tested, but no named provider live contract was verified. |
| Steadfast | DEMO | Simulated shipment/tracking only; no verified live adapter. |
| Pathao Courier | DEMO | Simulated shipment/tracking only; no verified live adapter. |
| RedX | DEMO | Simulated shipment/tracking only; no verified live adapter. |
| Cloudinary | NOT CONFIGURED | Adapter exists; no credentials/upload environment was provided. |
| S3-compatible storage | NOT CONFIGURED | Adapter exists; no bucket/credentials/public URL was provided. |
| Email delivery | NOT CONFIGURED | Secure token boundary exists; no delivery provider adapter is active. |
| SMS/phone verification | NOT CONFIGURED | Secure token boundary exists; no delivery provider adapter is active. |

**VERIFIED LIVE integrations: none.**

## Required environment variables

### Server

| Variable | Production requirement |
| --- | --- |
| `NODE_ENV` | Set to `production`. |
| `PORT` | API listener port; defaults to `4000`. |
| `MONGODB_URI` | Required explicit replica-set/Atlas connection string. |
| `CLIENT_ORIGIN` | Canonical HTTPS storefront/Admin origin. |
| `CORS_ORIGINS` | Optional comma-separated exact HTTP(S) origins; no wildcard or path. Use when more than one origin is required. |
| `APP_TIMEZONE` | Set to a valid IANA zone, normally `Asia/Dhaka`. |
| `JWT_ACCESS_SECRET` | Required unique random value of at least 32 characters. |
| `PAYMENT_CONFIG_SECRET` | Required dedicated random value of at least 32 characters; do not reuse JWT secret. |
| `COURIER_CONFIG_SECRET` | Required dedicated random value of at least 32 characters; do not reuse other secrets. |
| `JWT_ISSUER`, `JWT_AUDIENCE` | Stable deployment identifiers. |
| `JWT_ACCESS_TTL_MINUTES` | 5-60; default 10. |
| `REFRESH_TOKEN_TTL_DAYS` | 1-90; default 30. |
| `RESET_TOKEN_TTL_MINUTES` | 5-60; default 20. |
| `VERIFICATION_TOKEN_TTL_MINUTES` | 5-1440; default 30. |
| `LOG_LEVEL` | Production logging level, normally `info` or `warn`. |
| `TRUST_PROXY` | `true` only behind a trusted proxy; otherwise `false`. |
| `MEDIA_STORAGE_PROVIDER` | Required in production: `cloudinary` or `s3`. |
| `MEDIA_MAX_UPLOAD_MB` | 1-25; default 12. |

For Cloudinary also set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, and optionally `CLOUDINARY_FOLDER`.

For S3-compatible storage also set `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_PUBLIC_BASE_URL`, and `S3_FORCE_PATH_STYLE` as required by the provider.

Payment and courier provider credentials are entered through protected Admin settings and stored encrypted; they are not frontend environment variables.

### Client build

| Variable | Production requirement |
| --- | --- |
| `VITE_API_URL` | Public HTTPS API base ending in `/api/v1`. |

## MongoDB setup

1. Provision MongoDB Atlas or a secured MongoDB replica set with backups and point-in-time recovery appropriate to the business.
2. Create a least-privilege application database user. Do not use an administrative/root account in the API.
3. Set `MONGODB_URI` with replica-set/TLS settings supplied by the provider.
4. Build before running deployment scripts:

   ```powershell
   npm ci
   npm run build
   npm run db:indexes -w @tech-commerce/server
   ```

5. Run `npm run db:seed-demo -w @tech-commerce/server` only when demo products are intentionally required. It is not a startup command.
6. Verify backups, restore procedure, transaction support, index build completion, and the production `/api/v1/health` database status before accepting traffic.

## Payment setup

1. Set a unique `PAYMENT_CONFIG_SECRET` before any credential is stored.
2. Obtain official merchant credentials, test account, webhook signing specification, allowed callback URLs, and reconciliation requirements from the chosen provider.
3. Implement/enable the named live adapter and provider-specific signature verification; the current service intentionally blocks unverified live initiation.
4. Test successful, failed, cancelled, replayed, duplicate, wrong-order, and wrong-amount callbacks in the provider's official environment.
5. Reconcile the resulting payment state against provider reports before marking the provider VERIFIED LIVE.

Until all five steps pass, keep the payment method disabled or clearly in DEMO mode.

## Courier setup

1. Set a unique `COURIER_CONFIG_SECRET` before any courier credential is stored.
2. Obtain official API credentials, store/merchant identifiers, test environment, webhook specification, and allowed status transitions.
3. Implement/enable the named live adapter. Current Steadfast, Pathao, and RedX behavior is demo-only.
4. Verify create, retry/idempotency, cancel, tracking, webhook replay, restart recovery, return, and delivered transitions with the provider.
5. Reconcile consignment identifiers and statuses before marking the provider VERIFIED LIVE.

## Media storage setup

1. Select `cloudinary` or `s3` and configure the matching server variables.
2. Restrict credentials to the required bucket/folder and operations.
3. Configure CORS, signed upload/access policy as appropriate, CDN cache policy, lifecycle rules, and backup/versioning.
4. Run real upload, generated derivative, preview, copy URL, replacement, referenced-delete protection, and final deletion tests.
5. Confirm public URLs use HTTPS and the production CSP/CDN configuration permits only the intended media hosts.

## Deployment instructions

1. Resolve the product-detail and persistent storefront wishlist blockers.
2. Provision production MongoDB, media storage, secrets, HTTPS domains, and trusted proxy settings.
3. Install exactly from the lockfile with `npm ci`.
4. Run the release gates:

   ```powershell
   npm run typecheck
   npm run lint
   npm test
   npm run build
   npm audit --omit=dev
   ```

   Database integration tests should use a dedicated disposable replica-set database, never the production database.

5. Run `npm run db:indexes -w @tech-commerce/server` against the production database as a controlled deployment step.
6. Deploy `client/dist` to a static/CDN host configured with SPA fallback to `index.html` for direct routes.
7. Start the API with `npm start`; run it under a supervised process/container with graceful restart, log collection, health monitoring, and resource limits.
8. Route `/api/v1` to the API over HTTPS and verify exact CORS origins, secure cookies, proxy IP handling, request size limits, and health status.
9. Perform a production-environment smoke test using test products/orders: customer login, Admin login, direct route refresh, cart, quote, checkout, order confirmation, invoice, and tracking.
10. Keep live payment/courier methods disabled until provider-specific verification succeeds. Label demo integrations clearly in any non-production demonstration environment.
11. Enable error/latency monitoring, database alerts, backup alerts, uptime checks, and financial/courier reconciliation procedures before launch.

## Remaining production blockers

### Application blockers

- Configure real email and phone verification/reset delivery adapters before relying on those flows operationally.

### Infrastructure/integration blockers

- Configure and verify production media storage.
- Complete provider-specific live payment adapters and official-environment tests for every enabled online payment method.
- Complete provider-specific live courier adapters and official-environment tests for every enabled courier.
- Provision production MongoDB replica set, secrets, TLS, domains, monitoring, backups, and restore drills.
- Repeat smoke, responsive, accessibility, and reconciliation checks in the actual production-like hosting environment and on representative physical mobile devices.

## Final status

# NOT READY

The local build is available for review. Public production readiness depends on a successful staging deployment, verified cloud media storage and notification delivery, and provider-environment testing for every live payment or courier method the store enables.
