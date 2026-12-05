# Kaziranga Flavours — Project Status & AI Handoff

_Last updated: 2026-12-05 (customer-journey pass done)._ Read this first, then the repo's `AI_INSTRUCTIONS.md`. Many other `*.md` files in the repos (COMPLETION_REPORT, FINAL_SUMMARY, etc.) are old auto-generated reports and are **out of date** — trust this file and the code._

## 1. What this is
Multi-vendor e-commerce store for authentic Assamese food (tea, spices, rice, pickles, sweets, honey, ghee, nuts), sold across India (₹, GST, PIN codes).

| Folder | What | Status |
|---|---|---|
| `KazirangaFlavourWebFE` | React 19 + Vite 7 + Tailwind 4 + Redux Toolkit + TanStack Query web app | **Focus. Storefront + seller + admin working against real API** |
| `KazirangaFlavourBE` | Fastify 5 + TypeScript + MongoDB (Mongoose) + JWT + Zod, Swagger at `/documentation` | **Focus. Working, hardened (see §5)** |
| `KaziangaFlavoursFE`, `KazirangaFlavoursMobile` | Expo / React Native apps | Not touched, out of scope for now |

Goal: make FE+BE production-grade, then deploy (S3 images, email, payments, hosting).

## 2. Running it locally
- **Backend**: `cd KazirangaFlavourBE && npm run dev` (port 3001, API under `/api`). Needs `.env` (see below). Data lives in MongoDB Atlas (`cluster0.bvaaxv2.mongodb.net`, db `kaziranga-flavours`), already seeded (`npm run seed:full` re-seeds; `npx tsx src/scripts/fix-images.ts` repairs dead image URLs).
- **Frontend**: `cd KazirangaFlavourWebFE && npm run dev` (port 5173). `VITE_API_BASE_URL` defaults to `http://localhost:3001/api`.
- **`.env` for the backend** (the AI session could NOT create it — the user's Claude permission rules deny reading/writing `.env*`; the user must create it, or the AI can pass values inline as process env vars). Variables: `NODE_ENV, PORT, MONGODB_URI, JWT_SECRET, REFRESH_TOKEN_SECRET, FRONTEND_URL (comma-separated allowed), ADMIN_EMAIL, ADMIN_PASSWORD`, and optional email: `SMTP_HOST, SMTP_PORT (587), SMTP_USER, SMTP_PASS, MAIL_FROM` (any SMTP: Amazon SES, Resend, SendGrid, Gmail app password). **Without `SMTP_HOST` emails are only printed in the server console** (dev mode) — including the password-reset link. `MONGODB_URI` password must be URL-encoded. **In production the server refuses to start with weak/default JWT secrets or the default admin password.**
- Atlas **Network Access** must include the machine's public IP (this was the cause of every connection failure; the dev machine's CLI IP differed from the browser's IP).
- Test accounts (seeded): `admin@kazirangaflavours.com / Admin@123456`, `vendor@kazirangaflavours.com / Vendor@123`, `customer@kazirangaflavours.com / Customer@123`. **Change/rotate before any public deploy.**
- Login is rate-limited (10 / 15 min / IP) and register (20) — restart the BE to reset the in-memory counter while testing.

## 3. Frontend architecture (WebFE)
- **Theme**: single token system in `src/index.css` (RGB triplets: `--background, --foreground, --card, --primary, --secondary, --muted, --accent, …`) mapped in `@theme inline`. Palette: tea-leaf green `#1f4d3a` primary, turmeric gold, warm cream bg, terracotta accent. `.dark` class overrides (ThemeProvider toggles it). Fonts: **Fraunces** (headings, `font-display`) + **Inter**.
  - Theme-**independent** brand surfaces: `bg-brand` (deep green, hero/footer/banners) and `text-gold`/`bg-gold`. Never use `bg-primary-dark`/`bg-secondary` for hero-like surfaces — they flip in dark mode.
  - Legacy aliases (`bg-light-bg`, `text-light-text`, `dark:bg-dark-surface`, …) still exist in `index.css` only for backwards compatibility; don't use them in new code.
  - Deleted: `src/theme/`, `tailwind.config.js` (Tailwind 4 doesn't read it), `useTheme`, `useHeaderTheme`.
- **Data layer**: `src/api/client.ts` (axios, bearer token from localStorage `auth_token`, 401 → clear + redirect to `/login?next=`), `src/api/services.ts` (auth, catalog, orders, user/wishlist), `src/api/dashboard.ts` (admin + vendor + category admin). Types for API payloads: `src/types/api.ts`. (`src/types/index.ts` is legacy.) Server state via TanStack Query; auth + cart via Redux (`store/slices`).
- **Cart** is client-side only (Redux + localStorage, `CartLine`), sent to `POST /orders` at checkout; the backend ignores client prices. Server-side cart endpoints exist but are unused.
- **Routing** (`src/App.tsx`, `createBrowserRouter`): public storefront under `layout/Layout` (Header/Footer); `ProtectedRoute` guards checkout/orders/wishlist/profile; `/vendor/*` (role vendor) and `/admin/*` (role admin) use `layout/DashboardLayout` (sidebar).
- **Pages**: client — Home, Products (URL-driven filters/sort/pagination), ProductDetail (+reviews, related), Cart, Checkout (COD), OrderSuccess, Orders, Wishlist, Profile, About, Contact (mailto), ForgotPassword (placeholder). Auth — Login, Register (`?role=vendor` for seller signup). Vendor — Dashboard, Products (inline stock, soft-delete), AddProduct (image **URL** field), Orders (status dropdown). Admin — Dashboard, Orders, Products (toggle), Categories (add/delete), Sellers (approve/reject), Users (activate/deactivate).
- Shared UI: `components/ui/*` (shadcn), `components/common/{Section,Dash,Logo,ProtectedRoute}`, `components/client/{ProductCard,ProductGrid}`, helpers in `lib/format.ts` (₹ formatting, `formatWeight`, GST/shipping constants, `FALLBACK_IMAGE` placeholder, `getErrorMessage`).
- Constants that must match the backend: free shipping ≥ ₹499, flat shipping ₹49, GST 5% (`lib/format.ts` ↔ `orderController.ts`).
- Quality gates: `npx tsc -b`, `npx eslint .` and `npm run build` all pass (0 problems as of this date). Bundle is one ~780 kB chunk (no code-splitting yet).

## 4. Backend notes (BE)
- Routes under `/api`: `auth, products, cart, orders, user, categories, vendor, admin, notifications` (+ `/health`). Response envelope: `{ success, message?, data }`; paginated product list returns `{ success, data: Product[], pagination:{total,page,limit,pages} }`; admin vendor list uses `totalPages`.
- Roles: `customer | vendor | admin`. Vendors register inactive and need admin approval (`PUT /admin/vendors/:id/verify` with `status: 'verified'|'rejected'`). Registration cannot create admins.
- Product delete is a soft delete (`isActive=false`). Product category filter takes the category **ObjectId**.
- Order creation (`orderController.createOrder`): prices from DB (never client), duplicate lines merged, stock reserved atomically with rollback, totals = subtotal + shipping + 5% GST. COD → `confirmed`; online methods are accepted by the schema but there is **no payment gateway**.
- Known cosmetic: Mongoose "duplicate schema index" warnings on startup (Coupon.code, Payment.paymentId, SupportTicket.ticketId).

## 5. Work done so far (chronological summary)
1. Audited both repos. Found: FE was a UI shell on dummy data (no API calls, broken build, 40 lint errors, mixed theme systems, endpoint mismatches); BE solid but missing auth features and with an order-pricing vulnerability.
2. FE: new design system + brand, rebuilt every storefront/auth page, real API integration, route guards, TanStack Query, dashboards for seller/admin rewritten on real endpoints (all fake/random dashboards deleted), dark mode fixed, unit formatting, placeholder image, theme toggle restyled.
3. BE: order pricing/stock fix; `@fastify/helmet`; stricter rate limits (global 300/15min prod, login 10, register 20); production config validation; no admin password logging; prod error masking; multi-origin CORS; fixed dead seed image URLs + `fix-images.ts`.
4. Verified over real HTTP against Atlas: tampered-price order, stock decrement, oversell rejection, no role escalation, vendor product create/stock/delete, admin product toggle, vendor/admin order status, customer 403 on admin API.
5. **Not verified visually by the AI** (no working browser/headless in its sandbox). The user reviews UI and reports back with screenshots.

**Test data left in Atlas**: order `ORD-IKW-SURD95`, an inactive product "ZZ Test Product", and one order status re-saved as `processing`.

### Customer-journey pass (latest)
- **Cart** now re-syncs live price/stock/availability from the catalogue (`hooks/useCartSync.ts`, `syncLine` in cartSlice); unavailable/out-of-stock lines block checkout; low-stock warnings; guest message about signing in at checkout.
- **Checkout**: saved addresses picker, "save this address", blocked when cart has issues; redirects to `/order-success/:id` (Mongo `_id`) which shows an order summary.
- **Order detail** page `/orders/:id`: status timeline, tracking number, address, price breakdown, **cancel** (customer, only pending/confirmed/processing), **write a review** per item once delivered. Orders list links to it.
- **Account** page tabs: personal details, **address book (CRUD)**, **change password**.
- **Header**: live search suggestions (debounced, 5 hits + "see all"); per-page `document.title`s (`layout/Layout.tsx`, `hooks/usePageTitle.ts`).
- **Backend fixes found while walking the journey**: (a) review purchase check queried a non-existent `userId` field on orders (so *anyone* could review anything once any delivered order existed) → now uses `customerId`; (b) new `POST /orders/:id/cancel` (owner only, restores stock once); (c) vendor/admin status change to `cancelled` no longer restores stock twice.
- Verified over HTTP: cancel/restore stock, cancel-twice 400, other customer 404, cancel delivered 400, review rules (403 before delivery / not purchased, 201 after), address add/delete, wrong current password 400. Leftover test data: one delivered test order for customer@ (took 1 unit stock).

### Order lifecycle + live updates (latest)
- **One place changes order status**: `KazirangaFlavourBE/src/services/orderLifecycle.ts` (`transitionOrder`). Enforced flow: `pending → confirmed → processing → shipped → out_for_delivery → delivered` (cancel allowed until processing; `returned` after shipping/delivery; terminal states can't change). It records `statusHistory` (status, time, note, by role), restores stock once on cancel, sets COD `paymentStatus=paid` on delivery, stores `courier`/`trackingNumber`/`estimatedDelivery`, sends the notification and pushes the live event. Customer cancel, vendor, admin and `/orders/:id/status` handlers all call it.
- **All new orders start `pending`** (even COD) until a seller/admin confirms.
- **Live updates = Server-Sent Events**: `GET /api/events?token=<JWT>` (`routes/eventRoutes.ts`, hub in `services/events.ts`). Events `order:new` / `order:updated` go to the order's customer, the sellers involved, and all admins. In-memory hub → **single-instance only; use Redis pub/sub before scaling to multiple servers.** FE: `hooks/useLiveUpdates.ts` (mounted once via `components/common/LiveUpdates.tsx`) invalidates TanStack Query caches and shows toasts (customers: status messages; seller/admin: new orders). `EventSource` auto-reconnects.
- **Customer** `/orders/:id`: live pill, vertical timeline from `statusHistory` with timestamps, "out for delivery" banner (reminds cash amount for COD), courier + tracking + ETA, cancel until processing, review when delivered.
- **Admin & seller** Orders page (`pages/admin/Orders.tsx`, reused by vendor): status filter chips, "awaiting confirmation" counter, primary next-step button per row, details dialog (customer, address, items, payment, history) with only valid next actions; "Mark shipped" asks for courier/tracking/ETA.
- Verified over HTTP + real SSE streams: invalid jump rejected (400), full happy path with correct history/roles, events received by customer/vendor/admin, bad token 401, CORS header on the stream. Leftover test data: a delivered test order for customer@.
- Not built yet: map-based GPS tracking (needs a courier integration — currently courier + tracking number only), notification bell UI (API exists), email/SMS on status change.

### Email, notification bell, password reset (latest)
- `services/mailer.ts` (nodemailer, never throws) + `services/emails.ts` (branded HTML templates). Emails sent: order placed, and every status change (confirmed, packing, shipped with courier/tracking/ETA, out for delivery, delivered, cancelled, returned), password reset. Triggered from `orderController.createOrder` and `transitionOrder`.
- **Notification bell** (`components/common/NotificationBell.tsx`) in the store header and the admin/seller dashboard header: unread badge, list, mark read, mark all read, click navigates to the order. Updates live: `createNotification` pushes an SSE `notification` event; `useLiveUpdates` invalidates the `notifications` queries.
- **Password reset**: `POST /auth/forgot-password` (always 200, no account enumeration, 5/15 min) and `POST /auth/reset-password` (token stored as SHA-256 hash, 1 h expiry, single use). FE pages `/forgot-password`, `/reset-password?token=`. Password minimum is now **8** everywhere (register, change, reset).
- Verified over HTTP: reset works once, reuse/invalid token 400, old password 401, new 200; order placed/confirmed/cancelled each produced an email (console) + a bell notification + live events; mark-all-read works. Test user was deleted.
- Next on this track: real SMTP credentials + verified sender domain (SPF/DKIM) at deploy, email verification at signup, SMS (optional), notification preferences.

## 6. Security TODO (do before any public deploy)
- The old Atlas DB password was committed in plain text in `KazirangaFlavourBE/BACKEND_FIXES.md` (and appeared in chat). **Rotate it, delete it from the doc, and scrub git history.** Also don't leave `0.0.0.0/0` in Atlas Network Access.
- Change seeded account passwords; set real `JWT_SECRET`/`REFRESH_TOKEN_SECRET` (32+ random chars).
- JWT currently lives in localStorage (XSS risk); consider httpOnly cookies when adding refresh tokens.

## 7. What's next (suggested order)
1. **User visual review** of the new UI (home, shop, product, cart, checkout, auth, seller/admin); polish spacing/typography per feedback. Add per-product real photos (seed gives one photo per category).
2. **Auth completion (BE+FE)**: refresh tokens, email verification at signup (forgot/reset password, change password and address book are done; SMTP creds needed to actually send mail).
3. **Payments**: Razorpay (India) — create order → verify signature webhook → mark `paymentStatus`; enable the UPI/online option in `Checkout.tsx`. Payment model exists but unused.
4. **Images**: S3 (or Cloudinary) upload endpoint + presigned URLs; replace local `/uploads` and the image-URL input in `AddProduct.tsx`; also product edit form (only create/stock/remove exist) and multiple images.
5. Coupons (Coupon model exists), notifications UI (API exists), vendor earnings/analytics (BE endpoints `/vendor/analytics`, `/vendor/earnings`, `/admin/analytics` exist but no FE).
6. **Quality**: automated tests (BE integration tests with vitest + mongodb-memory-server; FE component tests + Playwright e2e), code-splitting (`React.lazy` per route group), SEO (per-page titles/meta, sitemap), accessibility pass, remove stale docs, fix Mongoose duplicate-index warnings, Dockerfile + CI (lint/typecheck/build), structured logging, health/readiness checks, Swagger server URL per env.
7. **Deploy**: BE on Render/Railway/Fly/ECS with env vars; FE on Vercel/Netlify/S3+CloudFront with SPA fallback; custom domain + HTTPS; Atlas production cluster with restricted network access and backups; monitoring (Sentry).

## 8. Working agreements / gotchas for the next AI
- The user wants **less token use but good quality**; keep explanations short, verify with real commands.
- Windows + Git Bash. `.env*` files are permission-denied for the AI — never try to bypass; pass env inline or ask the user.
- No browser is available to the AI; headless Edge crashes. Verify by API calls + `tsc`/`eslint`/`vite build`, and ask the user for screenshots.
- Fastify rejects requests that have `content-type: application/json` with an empty body (axios omits it when no data, so the FE is fine; raw `fetch`/curl tests must not send it).
- Clean up any test data you create in Atlas.

## Notifications & admin upgrade (latest)
**Backend**
- `notifyAdmins()` (utils/notificationHelper) notifies every active admin: new order, sell-out ("Out of stock"), new seller application. `createNotification` also pushes an SSE `notification` event (`kind`, `title`, `actionUrl`).
- `GET /notifications` supports `type`, `unreadOnly`, `page`, `limit`; `DELETE /notifications/:id` and `DELETE /notifications/read` exist.
- `GET /admin/insights` → 14-day series, today vs yesterday, 7d vs prev 7d, statusCounts, topProducts, lowStock (≤10), recentOrders, pendingSellers. `GET /admin/orders` accepts `status` + `search`; `GET /admin/users` accepts `role` + `search`.

**Frontend**
- `pages/Notifications.tsx`: full page (All/Unread, type chips, day groups, delete, clear read, load more). Routes: `/notifications`, `/vendor/notifications`, `/admin/notifications` (sidebar link added).
- Bell: per-type icons, "View all" footer. Staff get live toasts for non-order notifications.
- `pages/admin/Dashboard.tsx` rebuilt: alert tiles, KPI trends, `RevenueChart` (SVG bars, hover tooltip, sr-only table), status breakdown, recent orders, best sellers, low stock. Admin Orders/Users now use server-side search/filter.
- NOT visually verified (no browser available to the AI) — check in the browser.

## Mobile app (KazirangaFlavoursMobile, Expo SDK 54 / React Native) — aligned with the BE
Run: `npm install --legacy-peer-deps`, copy `.env.example` → `.env` and set `EXPO_PUBLIC_API_URL` to the PC's LAN IP (phone/emulator cannot use localhost; Android emulator: `10.0.2.2`), then `npx expo start`. `npx tsc --noEmit` is clean and `npx expo export --platform android` bundles. NOT yet run on a device/emulator by the AI; live API test was blocked by the Atlas IP allowlist (see below).

**Done**
- API layer matched to the BE contract (`src/services/api/*`): orders (`orderId`, `finalPrice`, statusHistory, POST cancel, staff list/status endpoints for admin/vendor), auth (`getMe` fixed), addresses (mobile `fullName/pincode` ⇄ BE `name/postalCode`), wishlist (delete by row id), reviews (title), products (`/admin|vendor/products`), admin insights.
- HTTP client: no default JSON Content-Type (Fastify rejects it on bodyless POSTs such as cancel/logout); 401 now signs out of Redux too; `.env`-driven base URL.
- Cart: keyed by `_id`, uses discount price, persisted in AsyncStorage, re-validated against live catalogue (`useCartSync`); pricing mirrors BE (₹499 free shipping else ₹49, 5% GST) in `lib/pricing.ts`.
- Live updates: `contexts/LiveContext.tsx` opens the same SSE stream as the web (`react-native-sse`), provides unread badge, in-app banner and `useLiveRefresh()`; used by orders, order detail, staff orders, notifications, admin dashboard.
- Customer: order list + order detail with tracking timeline (`components/OrderTimeline.tsx`), cancel, checkout lands on the live order page, server-side product search/category, forgot password.
- Staff: shared `screens/shared/StaffOrdersScreen.tsx` (admin + vendor; search, status filters, valid transitions, courier/tracking/ETA on ship); admin dashboard on `/admin/insights`; sellers approve/reject via `/admin/vendors/:id/verify`; admin tabs: Dashboard, Orders, Products, Alerts, More (Users, Sellers, Account).
- Notifications screen for all roles with tab badge (`screens/shared/NotificationsScreen.tsx`).
- Brand theme: palette in `src/theme/colors.ts` + screens recoloured to tea-green/gold/cream.

**Next (mobile)**: run on device and fix visual issues; dark mode (ThemeContext exists but screens use a static light theme); push notifications (expo-notifications needs EAS project id + a BE device-token endpoint); vendor add/edit product form against `ProductInput`; image upload (S3); profile edit; real payments; Expo EAS build + HTTPS API URL for release.

## Seeding test data
`npm run seed` (BE) runs `src/scripts/seed-demo.ts`: **wipes every collection** then creates admin, 2 approved sellers + 1 pending seller application, 5 customers with addresses, ~160 products (a few low-stock/sold-out/hidden), 30 orders in every lifecycle state over the last 14 days (with status history, courier/tracking), reviews, wishlists, carts, coupons (WELCOME10, FLAT50, expired OLDDEAL) and notifications for every role. It prints the demo accounts when done and refuses to run with NODE_ENV=production unless `--force`. `npm run seed:basic` is the old catalogue-only seed; `seed:full` / `seed:prod` are unchanged. Needs MONGODB_URI etc. from `.env`.
Accounts: admin@ / Admin@123456; vendor@, vendor2@, vendor3@(pending) / Vendor@123; customer@ … customer5@ / Customer@123 (all @kazirangaflavours.com).
