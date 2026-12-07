# Bulldozed Industrial Storefront

React storefront with an Express, TypeScript, and MongoDB API. The API owns account authentication, catalogue data, customer carts and wishlists, checkout pricing, orders, invoices, and admin actions. Customer order reads are scoped to the signed-in account; admin routes require a server-verified admin role.

## Local development

Requirements: Node.js 24+, npm, and Docker Compose.

1. Copy `.env.example` to `.env` only if you do not already have a configured `.env`. Replace every placeholder with a unique random secret. Keep `.env` private; it is ignored by Git.
2. Start local MongoDB and the email capture service:

   ```sh
   docker compose up -d
   ```

   MongoDB is bound to loopback and keeps its data in a named volume. Mailpit accepts development email at [http://127.0.0.1:8025](http://127.0.0.1:8025).
3. Install dependencies if needed:

   ```sh
   npm install
   ```
4. In a terminal, start the API:

   ```sh
   npm run dev:api
   ```
5. In another terminal, start the storefront:

   ```sh
   npm run dev
   ```

   Open [http://localhost:5173](http://localhost:5173). Registration, password-reset, and email-change OTP messages can be inspected in Mailpit.
6. To provision the first administrator, run `npm run admin:create` in a terminal and follow the prompts. The command creates no default credentials and does not expose a public admin-registration route.

Uploaded product images can be uploaded and managed from Admin > Media library. Images assigned to products cannot be deleted until those products use another image. Files are written to `PRODUCT_IMAGE_DIRECTORY` (default: `./data/product-images`) and their metadata is stored in MongoDB. Keep this directory persistent and back it up alongside MongoDB; the image records in the database refer to files in that directory.

Collections are stored in MongoDB and are available in product management and storefront filters. A collection cannot be deleted while products still reference it; move those products to another collection first.

Stop the local services with `docker compose down`; this keeps the database volume.

## Verification

With MongoDB, Mailpit, and the API running, check the authorization boundaries using:

```sh
npm run test:security
```

The test uses temporary customer accounts and an order, checks cookie attributes and origin enforcement, and verifies that one customer cannot retrieve another customer's order or use admin routes.

Other useful checks:

```sh
npm run typecheck:api
npm run lint
npm run build
```

## Production checklist

- Deploy behind HTTPS and set `NODE_ENV=production`, `APP_ORIGINS` to exact HTTPS storefront origins, and a production `MONGODB_URI` with TLS enabled. Configure a trusted single reverse proxy hop, or adjust `trust proxy` to match the deployment.
- Use a managed MongoDB deployment or private network, restricted database credentials, encrypted backups, monitoring, and a tested restore process. Never expose MongoDB publicly.
- Configure a real SMTP provider and domain authentication. Mailpit is for local development only.
- Set production-only random session and OTP secrets; rotate them using a planned session invalidation. Do not copy local `.env` values into a public repository.
- Configure deployment-specific API hosting and ensure the frontend is served with the API behind the same origin or a strict allowlist.
- Set `PRODUCT_IMAGE_DIRECTORY` to a writable persistent file-storage volume. Back up and restore it together with MongoDB so product-image metadata never points to missing files.
- Checkout currently supports cash-on-delivery/demo payment status only. Integrate and verify a real payment provider before accepting online payments.
- Review privacy, retention, tax, shipping, and consumer-protection requirements for the markets where the store operates.

## AI coding assistant handoff

Use this section as an orientation guide, not as a substitute for reading the current implementation. Confirm behavior and existing worktree changes before editing.

### Project map

- `src/App.tsx`: customer routes, admin route handoff, global store provider, and shared layout.
- `src/pages/ShopPages.tsx`: customer storefront pages, including cart, checkout, account, order confirmation, and invoices.
- `src/pages/admin/`: admin dashboard sections. `AdminShared.tsx` contains reusable order tables, headings, and order detail dialogs.
- `src/components/`: reusable UI. `AddressFields.tsx` is shared by checkout and the account address editor.
- `src/store/StoreContext.tsx`: frontend application state and API-backed operations.
- `src/lib/api.ts`: shared browser API client; requests use `/api`, JSON, and session cookies.
- `api/app.ts`: Express middleware and route mounting. In development, Vite proxies `/api` to the API server.
- `api/routes/`: endpoint handlers and Zod input/query validation. `customer.ts` contains customer checkout/address endpoints and admin order/customer endpoints.
- `api/models.ts`: MongoDB/Mongoose schemas. `api/serializers.ts` defines safe API response shapes.
- `api/middleware.ts` and `api/security.ts`: authentication, authorization, origin checks, and security helpers.
- `api/tests/security.test.ts`: API integration/security tests; the API, MongoDB, and configured test services must be available.

### Request and authorization flow

Browser pages should use `StoreContext` operations or the shared `apiRequest` helper rather than creating a separate fetch pattern. The browser sends same-origin `/api/...` requests; Express validates inputs, applies session and role checks, then reads or updates MongoDB. Customer-owned records must always be queried with the authenticated user ID. Admin endpoints must use `requireAdmin`; hiding an admin control in the frontend is not authorization.

Validate request bodies and query parameters on the API using Zod. Do not rely on browser form validation for security or data integrity. When adding MongoDB operator objects (for example `$gte`, `$in`, or `$or`) with Mongoose 9, follow existing usage of `mongoose.trusted(...)` for server-constructed operators.

### Existing behavior worth preserving

- Checkout totals, stock checks, and order creation are performed by the API; the client should not be treated as authoritative for prices or inventory.
- Order creation uses an idempotency key and clears the cart after a successful order.
- Saved addresses have a primary flag. The first saved address becomes primary; a user can choose another in their account. Removing the primary promotes a remaining address.
- Checkout pre-fills the primary address, lets the customer select another saved address, and saves a newly entered, labeled address after successful order placement. Existing selected addresses are not duplicated.
- `AddressFields.tsx` is shared between checkout and account address editing; keep the two flows consistent by reusing it.
- Admin order listing is server-paginated. `GET /api/admin/orders` accepts `page`, `limit` (30, 50, or 100), `search` (up to 100 characters), `status`, and optional inclusive `from`/`to` dates in `YYYY-MM-DD` form. The API validates the range and filters before pagination.
- Order status values are `Confirmed`, `Processing`, `Shipped`, `Delivered`, and `Cancelled`. The UI uses blue, orange, purple, green, and red respectively.
- Payment remains a demo/COD flow. Do not imply that online payments are being processed.

### Working and verifying changes

1. Check `git status --short` and inspect the target files before editing; do not revert unrelated or pre-existing changes.
2. Keep changes focused and follow existing TypeScript, React, API validation, error-handling, and CSS patterns.
3. Run the smallest useful checks, then escalate as needed:

   ```sh
   npm run build
   npm run typecheck:api
   npm run lint
   npm run test:security
   ```

   `npm run test:security` requires a reachable API and MongoDB configured by the local environment. It uses `TEST_API_URL` when set, otherwise the API host/port from configuration.
