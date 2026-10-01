# Local dashboard development outside Shopify Admin

Stride merchant authentication is Shopify-native in production. The frontend can still expose the real `/app` workspace during local development through an explicit, development-only bridge to the existing legacy local account flow.

## Frontend

In `.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:3001
NEXT_PUBLIC_DEV_STANDALONE_AUTH=true
```

Run the frontend with `npm run dev`, then open `http://localhost:3000/app/overview`. When no local session exists, the workspace gate exposes **Sign in locally** and routes to `/login`.

## Backend

The local backend must also opt into the temporary legacy path:

```env
NODE_ENV=development
LEGACY_MERCHANT_AUTH_ENABLED=true
```

Use an existing local account that already has access to a seeded/development Store. After sign-in, the frontend uses that short-lived legacy access token for local API calls and exposes the normal store switcher.

## Safety boundary

The bridge requires both `NODE_ENV=development` and `NEXT_PUBLIC_DEV_STANDALONE_AUTH=true`. A production build ignores the frontend flag and continues to require Shopify App Bridge. The backend production readiness checks already require `LEGACY_MERCHANT_AUTH_ENABLED=false`.

Do not put credentials or a reusable access token in any `NEXT_PUBLIC_*` variable. The bridge only switches which normal browser auth flow supplies the request token.

## Returning to Shopify-native behavior

Set:

```env
NEXT_PUBLIC_DEV_STANDALONE_AUTH=false
```

or run a non-development build. `/login` returns to the Shopify install entry and `/app` requires the Shopify session bootstrap again.
