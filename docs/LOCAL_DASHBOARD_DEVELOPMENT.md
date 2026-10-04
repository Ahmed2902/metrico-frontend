# Local dashboard development outside Shopify Admin

Metrico remains Shopify-native for production merchants. Local `next dev` now opens the real `/app` workspace automatically so dashboard UI can be tested without a manual sign-in flow or Shopify App Bridge.

## Frontend

In `.env.local`, only point the frontend at the local backend:

```env
NEXT_PUBLIC_API_URL=http://localhost:3001
```

Run:

```bash
npm run dev
```

Then open any workspace URL directly, for example:

```text
http://localhost:3000/app/overview
http://localhost:3000/app/orders
```

When `NODE_ENV=development`, the frontend automatically requests `POST /v1/auth/dev-session`, keeps the returned short-lived access token in the existing session store, and loads the selected development Store. There is no local login screen.

## Backend

Run the matching backend branch with `NODE_ENV=development`. Development auto-session is enabled by default only in that environment.

No additional configuration is required when the local database contains at least one Store with a membership. If several Stores exist, the backend selects the most recently updated Store automatically.

To pin development to another Store, optionally set:

```env
DEV_AUTO_SESSION_STORE_ID=<store uuid>
```

You can explicitly turn the convenience flow off with:

```env
DEV_AUTO_SESSION_ENABLED=false
```

## What the local session does

The backend does not remove store authorization. It chooses a real local Store membership and mints the same short-lived access-token shape already understood by normal store-scoped middleware. The frontend transparently renews that local token if it expires during a development session.

## Production boundary

A production or test build does not enable this behavior by default. Setting `DEV_AUTO_SESSION_ENABLED=true` outside `NODE_ENV=development` is rejected during backend configuration startup. Production `/app` continues to use Shopify App Bridge and Shopify session bootstrap.

No password, reusable token, user ID, or Store credential belongs in a `NEXT_PUBLIC_*` variable.
