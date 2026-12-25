import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { Bar, Line } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Tooltip,
  Legend
} from "chart.js";
import { AlertTriangle, Check, Copy, Printer } from "lucide-react";
import Header from "../components/Header";
import { API_ROOT } from "../config/api";

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Tooltip,
  Legend
);

const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2
  }).format(Number(value || 0));

export default function ScenarioDetails() {
  const { id } = useParams();
  const [analysis, setAnalysis] = useState(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch(`${API_ROOT}/scenarios/${id}/analysis`);
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.message || "Scenario not found.");
        }
        if (!cancelled) {
          setAnalysis(data);
        }
      } catch (e) {
        if (!cancelled) setError(e.message);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [id]);

  function copyShareLink() {
    navigator.clipboard?.writeText(window.location.href).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  }

  if (error) {
    return (
      <main className="other-page">
        <h1>Scenario unavailable</h1>
        <p className="inline-error">{error}</p>
        <Link className="secondary-action" to="/scenarios">
          Back to scenarios
        </Link>
      </main>
    );
  }

  if (!analysis) {
    return (
      <main className="other-page">
        <p className="page-message">Loading shared scenario report...</p>
      </main>
    );
  }

  const { scenario, costs, recommendation, elasticity } = analysis;
  const hours = elasticity.hourly_results || [];
  const summary = elasticity.summary || {};
  const mixed = costs.mixed_plan;
  const breakEven = costs.break_even;

  const scalingChart = {
    labels: hours.map((h) => `${String(h.hour).padStart(2, "0")}:00`),
    datasets: [
      {
        label: "Required instances",
        data: hours.map((h) => h.required_instances),
        backgroundColor: "#244c3d",
        borderRadius: 4
      },
      {
        label: "Available (1-hr delay)",
        data: hours.map((h) => h.available_instances),
        backgroundColor: "#d5a044",
        borderRadius: 4
      },
      {
        label: "Fixed peak",
        type: "line",
        data: hours.map(() => elasticity.peak_instances),
        borderColor: "#a75b46",
        borderDash: [6, 5],
        pointRadius: 0
      }
    ]
  };

  const breakEvenPoints = (breakEven?.series || []).filter(
    (p) => p.month === 1 || p.month % 3 === 0 || p.month === breakEven?.break_even_month
  );
  const breakEvenChart = {
    labels: breakEvenPoints.map((p) => `M${p.month}`),
    datasets: [
      {
        label: "On-premise cumulative",
        data: breakEvenPoints.map((p) => p.on_premise),
        borderColor: "#a75b46",
        tension: 0.25
      },
      {
        label: "On-demand IaaS",
        data: breakEvenPoints.map((p) => p.on_demand_iaas),
        borderColor: "#173d32",
        tension: 0.25
      },
      {
        label: "Mixed Plan (IaaS)",
        data: breakEvenPoints.map((p) => p.mixed_plan),
        borderColor: "#5b8a72",
        borderDash: [5, 4],
        tension: 0.25
      }
    ]
  };

  const chartOpts = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { position: "bottom" } },
    scales: {
      x: { grid: { display: false } },
      y: { beginAtZero: true, grid: { color: "#eceae4" } }
    }
  };

  return (
    <main className="other-page">
      <Header
        eyebrow="SHAREABLE SCENARIO REPORT"
        title={scenario.scenario_name}
        subtitle={`Scenario URL: /scenario/${scenario.id}`}
        actions={
          <>
            <button className="secondary-action" onClick={copyShareLink}>
              {copied ? <Check size={15} /> : <Copy size={15} />}
              {copied ? "Copied!" : "Copy share URL"}
            </button>
            <button className="primary-action" onClick={() => window.print()}>
              <Printer size={15} />
              Export PDF
            </button>
          </>
        }
      />

      <section className="decision-section">
        <h2>Workload inputs</h2>
        <div className="parameter-grid">
          <div className="parameter-card">
            <strong>{scenario.users}</strong>
            <span>Users</span>
          </div>
          <div className="parameter-card">
            <strong>{Math.max(...scenario.hourly_traffic.map(Number))} RPS</strong>
            <span>Peak traffic</span>
          </div>
          <div className="parameter-card">
            <strong>{scenario.storage_gb} GB</strong>
            <span>Storage</span>
          </div>
          <div className="parameter-card">
            <strong>{scenario.data_out_gb} GB</strong>
            <span>Data transfer out</span>
          </div>
        </div>
        <div className="breach-pills">
          <span className="pill-tag">
            OS control: {scenario.requires_os_control ? "Required" : "Not required"}
          </span>
          <span className="pill-tag">
            Campus data: {scenario.campus_data ? "Must stay on campus" : "No restriction"}
          </span>
        </div>
      </section>

      <section className="decision-section">
        <h2>CloudWise recommendation</h2>
        <div className="rec-grid">
          <div className="rec-card">
            <span>Service model</span>
            <h3>{recommendation.service_model}</h3>
            <p>{recommendation.service_reason}</p>
          </div>
          <div className="rec-card">
            <span>Deployment model</span>
            <h3>{recommendation.deployment_model} Cloud</h3>
            <p>{recommendation.deployment_reason}</p>
          </div>
        </div>
      </section>

      <section className="decision-section">
        <h2>Monthly cost breakdown (30 days / 720 hrs)</h2>
        <div className="comparison-table-wrapper">
          <table className="comparison-table">
            <thead>
              <tr>
                <th>Option</th>
                <th>Compute</th>
                <th>Storage</th>
                <th>Data transfer</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(costs.comparisons).map(([key, item]) => (
                <tr key={key}>
                  <td>{key.replaceAll("_", " ").toUpperCase()}</td>
                  <td>{money(item.compute)}</td>
                  <td>{money(item.storage)}</td>
                  <td>{money(item.data_transfer)}</td>
                  <td>
                    <strong>{money(item.total)}</strong>
                  </td>
                </tr>
              ))}
              {mixed && (
                <tr className="row-highlight">
                  <td>
                    MIXED PLAN (IaaS) — {mixed.reserved_instances} res. + ≤
                    {mixed.peak_on_demand_instances} on-demand ({mixed.vm_size})
                  </td>
                  <td>{money(mixed.compute)}</td>
                  <td>{money(mixed.storage)}</td>
                  <td>{money(mixed.data_transfer)}</td>
                  <td>
                    <strong>{money(mixed.total)}</strong>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="decision-section">
        <h2>Elasticity simulation</h2>
        <div className="parameter-grid">
          <div className="parameter-card">
            <strong>{summary.over_provisioning_waste_percent}%</strong>
            <span>Over-provisioning waste</span>
          </div>
          <div className="parameter-card">
            <strong>{money(summary.monthly_money_saved)}</strong>
            <span>Money saved / month</span>
          </div>
          <div className="parameter-card">
            <strong>{elasticity.peak_instances}</strong>
            <span>Peak PaaS instances</span>
          </div>
          <div className="parameter-card">
            <strong>{summary.sla_breach_hours}</strong>
            <span>SLA breach hours</span>
          </div>
        </div>
        {summary.sla_breach_hours > 0 && (
          <div className="breach-pills">
            {summary.sla_breach_hour_numbers.map((hr) => (
              <span className="pill-tag red" key={hr}>
                <AlertTriangle size={12} />
                Breach {String(hr).padStart(2, "0")}:00
              </span>
            ))}
          </div>
        )}
        <div className="chart-box">
          <Bar data={scalingChart} options={chartOpts} />
        </div>
      </section>

      {breakEven && (
        <section className="decision-section">
          <h2>Break-even projection</h2>
          <p className="section-description">
            {breakEven.break_even_month
              ? `On-premise becomes cheaper than ${breakEven.compared_cloud_option} at Month ${breakEven.break_even_month}.`
              : `On-premise does not break even against ${breakEven.compared_cloud_option} within ${breakEven.horizon_months} months.`}
          </p>
          <div className="chart-box">
            <Line data={breakEvenChart} options={chartOpts} />
          </div>
        </section>
      )}

      <p className="section-description">
        All prices are simulated using the fictional ABES Cloud rate card for Problem 2
        (CloudWise). No real cloud resource is provisioned or billed.
      </p>
    </main>
  );
}
