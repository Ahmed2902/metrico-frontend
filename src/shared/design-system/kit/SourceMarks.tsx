import { ChannelMark } from "../Visuals";
import { sourceBrand, sourceName } from "./metric";

const MARK: Record<string, string> = { SHOPIFY: "shopify", META: "meta", TIKTOK: "tiktok", GOOGLE_ADS: "google", GOOGLE: "google", BOSTA: "bosta" };

/** Small marks for the connections that fed a number. Each carries its name in text for assistive technology; Manual has no brand, so it is a word. */
export function SourceMarks({ sources: raw }: { sources: string[] }) {
  const sources = [...new Set(raw.map(sourceBrand))];
  if (sources.length === 0) return null;
  return (
    <ul className="mx-sources" aria-label={`Sources: ${sources.map(sourceName).join(", ")}`}>
      {sources.map((source) => (
        <li key={source} title={sourceName(source)}>
          {MARK[source] ? <ChannelMark channel={MARK[source]!} size={18} /> : <span className="mx-source-word">{sourceName(source)}</span>}
        </li>
      ))}
    </ul>
  );
}
