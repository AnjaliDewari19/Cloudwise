import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { API } from "../config/api";

const money = value => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(Number(value || 0));

export default function ScenarioDetails() {
  const { id } = useParams();
  const [scenario, setScenario] = useState(null);
  const [costs, setCosts] = useState(null);
  const [recommendation, setRecommendation] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [s, c, r] = await Promise.all([
          fetch(`${API}/scenarios/${id}`),
          fetch(`${API}/scenarios/${id}/cost`),
          fetch(`${API}/scenarios/${id}/recommendation`)
        ]);
        const [sd, cd, rd] = await Promise.all([s.json(), c.json(), r.json()]);
        if (!s.ok || !sd.success) throw new Error(sd.message || "Scenario not found.");
        if (!c.ok || !cd.success) throw new Error(cd.message || "Cost estimate unavailable.");
        if (!r.ok || !rd.success) throw new Error(rd.message || "Recommendation unavailable.");
        if (!cancelled) { setScenario(sd.scenario); setCosts(cd.costs); setRecommendation(rd.recommendation); }
      } catch (e) { if (!cancelled) setError(e.message); }
    }
    load(); return () => { cancelled = true; };
  }, [id]);

  if (error) return <main className="other-page"><h1>Scenario unavailable</h1><p>{error}</p><Link to="/scenarios">Back to scenarios</Link></main>;
  if (!scenario || !costs || !recommendation) return <main className="other-page"><p>Loading shared scenario...</p></main>;

  return <main className="other-page">
    <div className="other-page-heading"><div><p className="eyebrow">SHARED WORKLOAD</p><h1>{scenario.scenario_name}</h1><p className="subheading">Read-only scenario summary and estimated cloud costs.</p></div><button className="secondary-action" onClick={() => window.print()}>Export / Print report</button></div>
    <section className="decision-section"><h2>Workload details</h2><div className="parameter-grid"><div className="parameter-card"><strong>{scenario.users}</strong><span>Users</span></div><div className="parameter-card"><strong>{Math.max(...scenario.hourly_traffic.map(Number))}</strong><span>Peak RPS</span></div><div className="parameter-card"><strong>{scenario.storage_gb} GB</strong><span>Storage</span></div><div className="parameter-card"><strong>{scenario.data_out_gb} GB</strong><span>Data out</span></div></div></section>
    <section className="decision-section"><h2>CloudWise recommendation</h2><p><strong>{recommendation.service_model}</strong> — {recommendation.service_reason}</p><p><strong>{recommendation.deployment_model} cloud</strong> — {recommendation.deployment_reason}</p></section>
    <section className="decision-section"><h2>Monthly cost estimates</h2><div className="comparison-table-wrapper"><table className="comparison-table"><thead><tr><th>Option</th><th>Compute</th><th>Storage</th><th>Data transfer</th><th>Total</th></tr></thead><tbody>{Object.entries(costs.comparisons).map(([key, item]) => <tr key={key}><td>{key.replaceAll("_", " ").toUpperCase()}</td><td>{money(item.compute)}</td><td>{money(item.storage)}</td><td>{money(item.data_transfer)}</td><td><strong>{money(item.total)}</strong></td></tr>)}</tbody></table></div></section>
    <p className="section-description">Estimate only. Uses the fictional ABES Cloud rate card and a 30-day billing month.</p>
  </main>;
}
