import { requestIdPattern } from '@/modules/mcp/mcp-oauth.api';
import { McpAuthorizationHandoff } from '@/modules/mcp/McpAuthorizationHandoff';

export const metadata = { title: 'Authorize Metrico MCP', robots: { index: false, follow: false }, referrer: 'no-referrer' };

export default async function McpAuthorizationPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const id = typeof params.request_id === 'string' && requestIdPattern.test(params.request_id) ? params.request_id : null;

  return <main className="min-h-screen bg-[#fafaf8] px-5 py-20 text-[#202124] sm:px-6 md:py-28">
    <section className="mx-auto max-w-2xl rounded-[20px] border border-[#d9d9d4] bg-white p-7 md:p-10">
      <p className="text-sm font-semibold text-[#4668d8]">MCP authorization</p>
      <h1 className="mt-5 text-4xl font-semibold tracking-[-0.045em]">Authorize Metrico in Shopify.</h1>
      {id ? <McpAuthorizationHandoff requestId={id} /> : <p className="mt-6 rounded-xl border border-[#d9d9d4] bg-[#fafaf8] p-5 text-sm leading-6 text-[#595d64]" role="alert">This authorization link is invalid. Start a new Metrico connection in your AI client.</p>}
    </section>
  </main>;
}
