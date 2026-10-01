import { requestIdPattern } from '@/modules/mcp/mcp-oauth.api';
export const metadata = { title: 'Authorize Stride MCP', robots: { index: false, follow: false }, referrer: 'no-referrer' };
export default async function McpAuthorizationHandoff({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const id = typeof params.request_id === 'string' && requestIdPattern.test(params.request_id) ? params.request_id : null;
  return <main className="mx-auto max-w-2xl px-6 py-24">
    <h1 className="text-4xl font-semibold">Authorize Stride in Shopify.</h1>
    {id ? <><p className="mt-6">Open Shopify Admin → Apps → Stride → Developer → MCP access. Paste this request ID, review the client and store, then approve or deny access.</p>
      <label className="mt-6 block">Authorization request ID<input className="mt-2 w-full rounded border p-3 font-mono" readOnly value={id} /></label>
      <p className="mt-4">The request expires after 10 minutes. Keep your AI client open and use the return link after your decision.</p>
      <a className="primary-button mt-6" href="https://admin.shopify.com" target="_blank" rel="noreferrer">Open Shopify Admin</a></>
      : <p className="mt-6" role="alert">This authorization link is invalid. Start a new Stride connection in your AI client.</p>}
  </main>;
}
