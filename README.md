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

   Open [http://localhost:5173](http://localhost:5173). Registration and password-reset OTP messages can be inspected in Mailpit.
6. To provision the first administrator, run `npm run admin:create` in a terminal and follow the prompts. The command creates no default credentials and does not expose a public admin-registration route.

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
- Checkout currently supports cash-on-delivery/demo payment status only. Integrate and verify a real payment provider before accepting online payments.
- Review privacy, retention, tax, shipping, and consumer-protection requirements for the markets where the store operates.
