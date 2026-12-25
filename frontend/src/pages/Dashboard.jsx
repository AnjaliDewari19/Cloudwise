import { useEffect, useMemo, useState } from "react";
import { Line, Bar } from "react-chartjs-2";
import {
  Chart as ChartJS, CategoryScale, LinearScale, PointElement,
  LineElement, BarElement, Tooltip, Legend, Filler
} from "chart.js";
import { Activity, Wallet, Server, AlertTriangle, RefreshCw } from "lucide-react";
import { API_ROOT } from "../config/api";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Tooltip, Legend, Filler);
const money = (value) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number(value || 0));

export default function Dashboard() {
  const [scenarios, setScenarios] = useState([]);
  const [scenarioId, setScenarioId] = useState("");
  const [costs, setCosts] = useState(null);
  const [elasticity, setElasticity] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadDashboard(preferredId) {
    try {
      setLoading(true); setError("");
      const response = await fetch(`${API_ROOT}/scenarios`);
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Unable to load scenarios.");
      const list = result.scenarios || [];
      setScenarios(list);
      const chosen = preferredId || scenarioId || list[0]?.id;
      if (!chosen) { setScenarioId(""); setCosts(null); setElasticity(null); return; }
      setScenarioId(chosen);
      const [costResponse, elasticityResponse] = await Promise.all([
        fetch(`${API_ROOT}/scenarios/${chosen}/cost`),
        fetch(`${API_ROOT}/scenarios/${chosen}/elasticity`)
      ]);
      const [costData, elasticityData] = await Promise.all([costResponse.json(), elasticityResponse.json()]);
      if (!costResponse.ok || !costData.success) throw new Error(costData.message || "Unable to load cost data.");
      if (!elasticityResponse.ok || !elasticityData.success) throw new Error(elasticityData.message || "Unable to load elasticity data.");
      setCosts(costData.costs); setElasticity(elasticityData.elasticity);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }

  useEffect(() => { loadDashboard(); }, []);
  const activeScenario = scenarios.find(item => item.id === scenarioId);
  const comparisons = costs?.comparisons;
  const hours = elasticity?.hourly_results || [];
  const cheapest = useMemo(() => {
    if (!comparisons) return null;
    return Object.entries(comparisons).sort((a, b) => a[1].total - b[1].total)[0];
  }, [comparisons]);

  const commonOptions = { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: "bottom", labels: { usePointStyle: true, padding: 18 } } }, scales: { x: { grid: { display: false } }, y: { beginAtZero: true, grid: { color: "#ECEAE4" } } } };
  const trafficData = { labels: hours.map(item => `${item.hour}:00`), datasets: [
    { label: "Traffic (RPS)", data: hours.map(item => item.traffic_rps), borderColor: "#244C3D", backgroundColor: "rgba(36,76,61,.10)", fill: true, tension: .3 },
    { label: "Available capacity (RPS)", data: hours.map(item => item.effective_capacity_rps), borderColor: "#D5A044", borderDash: [6, 5], tension: .3 }
  ] };
  const instanceData = { labels: hours.map(item => `${item.hour}:00`), datasets: [
    { label: "Required", data: hours.map(item => item.required_instances), backgroundColor: "#244C3D", borderRadius: 4 },
    { label: "Available", data: hours.map(item => item.available_instances), backgroundColor: "#D5A044", borderRadius: 4 }
  ] };
  const costLabels = ["On-demand IaaS", "Reserved IaaS", "PaaS", "SaaS", "On-premise"];
  const costKeys = ["on_demand_iaas", "reserved_iaas", "paas", "saas", "on_premise"];
  const costData = { labels: costLabels, datasets: [{ label: "Monthly cost (₹)", data: costKeys.map(key => comparisons?.[key]?.total || 0), backgroundColor: ["#244C3D", "#78927F", "#D5A044", "#B9B4A8", "#A75B46"], borderRadius: 6 }] };

  if (loading) return <div className="loading-message">Loading your dashboard...</div>;
  if (error) return <div className="error-message">{error}<button onClick={() => loadDashboard()}>Retry</button></div>;
  if (!scenarios.length) return <div className="empty-state"><h2>Welcome to CloudWise</h2><p>Create your first scenario to see workload insights, cost estimates and scaling charts.</p><a href="/create-scenario">Create scenario</a></div>;

  return <div className="dashboard">
    <div className="page-heading"><div><p className="eyebrow">OVERVIEW</p><h1>Dashboard</h1><p className="subheading">Monitor workload, estimated cloud costs and resource usage.</p></div>
      <div className="dashboard-actions"><select value={scenarioId} onChange={e => loadDashboard(e.target.value)}>{scenarios.map(item => <option key={item.id} value={item.id}>{item.scenario_name}</option>)}</select><button onClick={() => loadDashboard(scenarioId)} aria-label="Refresh"><RefreshCw size={16}/></button></div>
    </div>
    <span className="scenario-tag">{activeScenario?.scenario_name || "Selected workload"}</span>
    <section className="summary-grid">
      <article className="summary-card"><div className="summary-icon green"><Wallet/></div><p>Lowest estimated option</p><h2>{money(cheapest?.[1]?.total)}</h2><span>{cheapest?.[0]?.replaceAll("_", " ") || "Monthly estimate"}</span></article>
      <article className="summary-card"><div className="summary-icon amber"><Activity/></div><p>Monthly scaling savings</p><h2>{money(elasticity.summary.monthly_money_saved)}</h2><span>Compared with fixed provisioning</span></article>
      <article className="summary-card"><div className="summary-icon green"><Server/></div><p>Peak instances</p><h2>{elasticity.peak_instances}</h2><span>PaaS instances required</span></article>
      <article className="summary-card"><div className="summary-icon red"><AlertTriangle/></div><p>SLA breach hours</p><h2>{elasticity.summary.sla_breach_hours}</h2><span>Due to one-hour scale-up delay</span></article>
    </section>
    <section className="chart-grid">
      <article className="chart-card chart-wide"><div className="chart-heading"><div><h3>Traffic vs available capacity</h3><p>Hourly workload and serving capacity</p></div></div><div className="chart-area"><Line data={trafficData} options={commonOptions}/></div></article>
      <article className="chart-card"><div className="chart-heading"><div><h3>Required vs available instances</h3><p>Elastic scaling by hour</p></div></div><div className="chart-area"><Bar data={instanceData} options={commonOptions}/></div></article>
      <article className="chart-card"><div className="chart-heading"><div><h3>Monthly cost comparison</h3><p>Five infrastructure choices</p></div></div><div className="chart-area"><Bar data={costData} options={commonOptions}/></div></article>
    </section>
    <section className="summary-card elasticity-summary"><h3>Elasticity summary</h3><p>Over-provisioning waste: <strong>{elasticity.summary.over_provisioning_waste_percent}%</strong></p><p>Fixed monthly cost: <strong>{money(elasticity.summary.fixed_monthly_cost)}</strong></p><p>Elastic monthly cost: <strong>{money(elasticity.summary.elastic_monthly_cost)}</strong></p><p>SLA breach hours: <strong>{elasticity.summary.sla_breach_hour_numbers.map(hour => `${hour}:00`).join(", ") || "None"}</strong></p></section>
  </div>;
}
