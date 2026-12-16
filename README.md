# Walmart TrustLens

A Next.js shopping companion. Sign in, scan a barcode to see real product details, ask an AI assistant a question, and get a simple eco tip for an item.

The app shows only real data. When a lookup finds nothing, it says so. AI scores are labelled as estimates. Canned fallback replies are labelled in the chat.

## What works today

- **Accounts**: email and password in MongoDB. Passwords use bcrypt (cost 12). Sessions use a random token in an httpOnly, SameSite=Lax cookie for 30 days. Only the SHA-256 hash of the token is stored.
- **Barcode scanner** (`/scanner`): phone camera (ZXing) or a typed barcode. Lookup order:
  1. the `products` collection in MongoDB,
  2. the Walmart Affiliate API (result cached in MongoDB),
  3. the barcode lookup service, when `BARCODE_API_KEY` is set.
  With no match, the route returns 404. Each hit is saved to the account's `scans` history, shown as **Recent scans** and refreshed right after a scan.
- **AI assistant** (`/assistant`): chat on Groq (`openai/gpt-oss-120b` by default), with Gemini as fallback. Without a key, the server sends a labelled basic reply. The chat sends up to five recent scans as context.
- **Eco guidance** (`/sustainability`): Gemini image analysis gives a tip plus a score, confidence and carbon impact. The UI labels these as AI estimates. No value is made up when the model answer cannot be read.
- **Sign-in gates**: `/scanner`, `/assistant`, `/sustainability`, `/social` and `/achievements` ask for an account.
- **Home page**: explains the tools and changes its buttons when a session is active.

## Preview pages

`/social` and `/achievements` are previews only. Community posting is not open, and badge progress is not tracked. The community page labels its sample post as an example.

## Not built yet

- No email verification, password reset or profile editing.
- No live Walmart stock or price feed beyond the lookup APIs.
- Rate limits live in the memory of one server process. A restart resets them; several instances do not share them.
- The camera needs HTTPS or `localhost` in the browser.

## Tech stack

- Next.js 16.5 (App Router), React 19.3, TypeScript 5.6
- Tailwind CSS 3.4, Radix UI, lucide-react
- MongoDB Node driver 7, bcryptjs, zod
- `@zxing/library` for barcode decoding
- `@google/genai` for Gemini, plain `fetch` for Groq
- Vitest 5, ESLint 9 (`eslint-config-next`)

## Quick start

Node.js 20.9 or newer is needed (22 is recommended).

```bash
npm install
cp .env.example .env.local   # fill in the keys you have
npm run dev                  # http://localhost:3000
```

The app runs without keys, with reduced features. See [SETUP.md](SETUP.md) for how to get each key.

### Environment variables

| Name | Needed for | Notes |
| --- | --- | --- |
| `MONGODB_URI` | Accounts, sessions, scan history, product cache | App creates the collections and indexes on first use |
| `GEMINI_API_KEY` | Eco scanner images, chat fallback | Image routes answer 503 without it |
| `GROQ_API_KEY` | Assistant chat | Chat falls back to Gemini, then to a basic reply |
| `WALMART_CONSUMER_ID`, `WALMART_PRIVATE_KEY` | Walmart product lookups | Needs an approved app at walmart.io |
| `BARCODE_API_KEY` | Barcode lookup service | Optional, used after MongoDB and Walmart |
| `GEMINI_CHAT_MODEL`, `GEMINI_VISION_MODEL`, `GROQ_MODEL` | Model choice | Defaults: `gemini-3.8-flash`, `openai/gpt-oss-120b` |
| `MONGODB_DB` | Database name | Defaults to `trustlens` |
| `NEXT_PUBLIC_APP_URL` | Public URL in page metadata | Set to your `https://` domain in production. Set it when you build, because the home page is prebuilt. Defaults to `http://localhost:3000` |

`WALMART_KEY_VERSION` and `WALMART_PUBLISHER_ID` are optional. Keep all server keys out of `NEXT_PUBLIC_` names. The server reads environment variables at request time, so a host that fills `process.env` at runtime (for example Cloudflare Workers) works without a rebuild.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm test` | Vitest (unit and route tests) |

## API routes

| Route | Auth | Purpose |
| --- | --- | --- |
| `GET /api/health` | No | Which services are configured (never returns key values) |
| `POST /api/auth/signup` | No | Create an account and start a session |
| `POST /api/auth/signin` | No | Start a session |
| `POST /api/auth/signout` | Cookie | End the session and clear the cookie |
| `GET /api/auth/me` | Cookie | Current user or `null` |
| `GET /api/barcode-lookup?barcode=` | Yes | Product details and scan history write |
| `GET /api/scans` | Yes | The account's newest scans |
| `POST /api/chat` | Yes | One chat turn |
| `POST /api/realtime-scan` | Yes | One image analysis (`product` or `eco` mode) |

Limits per signed-in user and address: chat 20 messages/min, barcode 30 lookups/min, image scan 30/min. Sign-up is limited to 5/hour per address. Sign-in is limited to 10 per 15 minutes per address and 10 per 15 minutes per email. These counters live in server memory, so each instance counts on its own; use your proxy or firewall for limits shared across instances.

## Security notes

- Sign-in uses the same error message and similar work for a wrong email and a wrong password.
- Request bodies are parsed and checked before use: JSON shape, message count and size, image type and size, barcode format.
- Product rows and sessions are keyed by unique indexes. A repeat barcode moves to the top of the history instead of adding a row.
- `next.config.mjs` sets `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, a camera-only `Permissions-Policy` and `Strict-Transport-Security`. All `/api/*` responses send `Cache-Control: no-store`.
- Calls to Groq, Gemini, Walmart and the barcode service have a timeout. A slow provider fails with a clear error instead of hanging the request.
- The session cookie is `Secure` when `NODE_ENV=production`, so production must be served over HTTPS.

## Tests

`npm test` runs without network access or a database:

- route tests for chat, realtime scan, barcode lookup, scans, health and auth flows (the auth flow test uses an in-memory stand-in for MongoDB),
- helper tests for password hashing, validation, Walmart signing, Gemini and Groq guards, rate limits and scan storage.

CI runs typecheck, lint, tests and build on Node 22.

## Production checklist

1. **Set the environment variables** on the host's production environment: `MONGODB_URI`, `GEMINI_API_KEY`, `GROQ_API_KEY`. Add `WALMART_CONSUMER_ID` and `WALMART_PRIVATE_KEY` if your Walmart app is approved. Add `BARCODE_API_KEY` if you use that service. Set `NEXT_PUBLIC_APP_URL` to your public `https://` URL.
2. **Allow the host in MongoDB Atlas.** Add your host's outbound addresses to the Atlas IP access list, or use a VPC/private endpoint. A hosted server with a dynamic address needs that address range allowed.
3. **Use HTTPS.** In production the session cookie has `Secure`, and the camera works only on HTTPS or `localhost`.
4. **Build and start.** Run `npm run build`, then `npm start`. The app also runs on Vercel and on Cloudflare Workers through OpenNext; Node.js 20.9 or newer is required.
5. **Check the connections.** Open `/api/health`. It should say `"status":"healthy"` and show every service as `configured`. It never returns key values.
6. **Run a quick check by hand.** Create an account, sign in, scan a known barcode (the product must exist in MongoDB, Walmart or the barcode service), send one chat message and sign out.

Notes for hosted deployments:

- Accounts, sessions, scan history and the product cache are in MongoDB, so several instances share the same data.
- Rate-limit counters are in server memory and are not shared between instances. Add shared limits at your host, CDN or firewall if you need them.
- The build works without keys. Until keys are set, chat sends labelled basic replies, image scans answer 503, and accounts answer 503 when MongoDB is missing.
