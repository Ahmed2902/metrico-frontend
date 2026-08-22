import { activity } from "@/modules/application/app-data";

export default function ActivityPage() {
  return (
    <>
      <div className="page-head"><div><span className="page-eyebrow">MONITORING</span><h1>Activity</h1><p>A readable event trail for inventory, orders, refunds, syncs, and later Meta/recommendation changes.</p></div></div>
      <section className="panel"><div className="panel-head"><div><small>LATEST EVENTS</small><strong>Store activity</strong></div></div><div className="activity-list">{activity.map((item) => <div className="activity-item" key={`${item.time}-${item.title}`}><time>{item.time}</time><span className="activity-node" /><p><strong>{item.title}</strong><small>{item.detail}</small></p></div>)}</div></section>
    </>
  );
}
