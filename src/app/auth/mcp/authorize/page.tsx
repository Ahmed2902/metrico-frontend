import { requestIdPattern } from '@/modules/mcp/mcp-oauth.api';

export const metadata = { title: 'Authorize Metrico MCP', robots: { index: false, follow: false }, referrer: 'no-referrer' };

export default async function McpAuthorizationHandoff({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const id = typeof params.request_id === 'string' && requestIdPattern.test(params.request_id) ? params.request_id : null;

  return <main className="min-h-screen bg-[#fafaf8] px-5 py-20 text-[#202124] sm:px-6 md:py-28">
    <section className="mx-auto max-w-2xl rounded-[20px] border border-[#d9d9d4] bg-white p-7 md:p-10">
      <p className="text-sm font-semibold text-[#4668d8]">MCP authorization</p>
      <h1 className="mt-5 text-4xl font-semibold tracking-[-0.045em]">Authorize Metrico in Shopify.</h1>
      {id ? <>
        <p className="mt-6 text-base leading-7 text-[#595d64]">Open Shopify Admin → Apps → Metrico → Developer → MCP access. Paste this request ID, review the client and store, then approve or deny access.</p>
        <label className="mt-7 block text-sm font-semibold text-[#42454a]">Authorization request ID<input className="mt-2 w-full rounded-lg border border-[#d9d9d4] bg-[#fafaf8] p-3 font-mono text-sm text-[#202124] outline-none focus:border-[#4668d8] focus:ring-2 focus:ring-[#4668d8]/15" readOnly value={id} /></label>
        <p className="mt-4 text-sm leading-6 text-[#767a81]">The request expires after 10 minutes. Keep your AI client open and use the return link after your decision.</p>
        <a className="mt-7 inline-flex min-h-12 items-center justify-center rounded-lg bg-[#202124] px-6 text-sm font-semibold !text-white transition-colors hover:bg-[#34363a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4668d8] focus-visible:ring-offset-2" href="https://admin.shopify.com" target="_blank" rel="noreferrer">Open Shopify Admin</a>
      </> : <p className="mt-6 rounded-xl border border-[#d9d9d4] bg-[#fafaf8] p-5 text-sm leading-6 text-[#595d64]" role="alert">This authorization link is invalid. Start a new Metrico connection in your AI client.</p>}
    </section>
  </main>;
}
