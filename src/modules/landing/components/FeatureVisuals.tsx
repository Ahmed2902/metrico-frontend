import Image from "next/image";
import { SAMPLE_CAMPAIGNS, SAMPLE_DEVICES, SAMPLE_FUNNEL, SAMPLE_LABEL, SAMPLE_STAGES, SAMPLE_STATEMENT, SAMPLE_STOCK, sampleMoney } from "../landing-sample-data";

/* Small drawn product panels for the feature blocks. Sample numbers only, and each says so. */

function Panel({ title, label, children }: { title: string; label: string; children: React.ReactNode }) {
  return (
    <figure className="lp-panel" aria-label={`${label}, shown with sample data`}>
      <div className="lp-panel-head"><span>{title}</span><span className="lp-pill lp-pill-sample">{SAMPLE_LABEL}</span></div>
      <div className="lp-panel-body">{children}</div>
    </figure>
  );
}

export function MoneyVisual() {
  const parts = ["cogs", "ads", "shipping", "fees", "contribution"].map((id) => SAMPLE_STATEMENT.find((r) => r.id === id)!);
  const net = SAMPLE_STATEMENT.find((r) => r.id === "net")!.amount;
  return (
    <Panel title="Where net revenue goes" label="Where net revenue goes">
      <p className="lp-panel-total"><span>Net revenue</span><strong>{sampleMoney(net)}</strong></p>
      <ul className="lp-bars">
        {parts.map((row) => (
          <li key={row.id} data-kind={row.kind}>
            <span>{row.label}</span>
            <i aria-hidden="true"><b style={{ width: `${(Math.abs(row.amount) / net) * 100}%` }} /></i>
            <strong>{sampleMoney(Math.abs(row.amount))}</strong>
          </li>
        ))}
      </ul>
      <p className="lp-panel-note">A cost Metrico does not have yet shows as Unknown, and the total reads “At least”. Never 0.</p>
    </Panel>
  );
}

export function StockVisual() {
  return (
    <Panel title="Stock and cover" label="Stock and cover">
      <ul className="lp-rows">
        {SAMPLE_STOCK.map((p) => (
          <li key={p.name}>
            <span className="lp-row-name">{p.name}</span>
            <span className="lp-row-meta">{p.onHand} on hand · {p.coverDays} days of cover</span>
            <span className="lp-chip" data-tone={p.tone}>{p.status}</span>
          </li>
        ))}
      </ul>
      <p className="lp-panel-note">Linen shirt has 3 days of cover left and still has ads running.</p>
    </Panel>
  );
}

export function AdsVisual() {
  return (
    <Panel title="Campaigns" label="Campaign decisions">
      <table className="lp-mini-table">
        <caption className="lp-sr">Campaigns with spend, platform-reported ROAS and a suggestion, sample data</caption>
        <thead><tr><th scope="col">Campaign and suggestion</th><th scope="col" className="lp-num">Spend</th><th scope="col" className="lp-num">ROAS<span className="lp-sr"> reported by the platform</span></th></tr></thead>
        <tbody>
          {SAMPLE_CAMPAIGNS.map((c) => (
            <tr key={c.name}>
              <th scope="row"><Image src={`/brand/providers/${c.provider}.svg`} alt="" width={16} height={16} /><span>{c.name}<small>{c.channelName}</small><em className="lp-chip" data-tone="info">{c.suggestion}</em></span></th>
              <td className="lp-num">{sampleMoney(c.spend)}</td>
              <td className="lp-num">{c.roas}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="lp-panel-note">ROAS is what each platform reports. It sits beside your Shopify numbers and is never added to them.</p>
    </Panel>
  );
}

export function JourneyVisual() {
  const top = SAMPLE_FUNNEL[0].value;
  return (
    <Panel title="Where visitors drop off" label="Visitor journey and device">
      <ul className="lp-funnel">
        {SAMPLE_FUNNEL.map((s) => (
          <li key={s.label}><span>{s.label}</span><i aria-hidden="true"><b style={{ width: `${(s.value / top) * 100}%` }} /></i><strong>{s.value.toLocaleString("en-US")}</strong></li>
        ))}
      </ul>
      <div className="lp-devices" role="group" aria-label="Sessions by device, sample data">
        {SAMPLE_DEVICES.map((d) => <span key={d.label}><b>{d.share}%</b> {d.label}</span>)}
      </div>
      <p className="lp-panel-note">Device is recorded for new visits only. Earlier sessions stay Not captured.</p>
    </Panel>
  );
}

export function StageVisual() {
  return (
    <Panel title="Where the money is" label="Money by stage">
      <ul className="lp-flow">
        {SAMPLE_STAGES.map((stage) => (
          <li key={stage.id} data-muted={stage.muted || undefined}>
            <span>{stage.label}{stage.beta ? <em className="lp-beta">Beta</em> : null}</span>
            <strong>{stage.value}</strong>
            <small>{stage.note}</small>
          </li>
        ))}
      </ul>
      <p className="lp-panel-note">Gateway fees reduce profit. A source that is not connected says so, and a partly known amount reads “At least”, never 0.</p>
    </Panel>
  );
}
