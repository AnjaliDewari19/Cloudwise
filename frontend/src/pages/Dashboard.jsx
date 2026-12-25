import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Line, Bar } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Tooltip,
  Legend,
  Filler
} from "chart.js";
import {
  Activity,
  Wallet,
  Server,
  AlertTriangle,
  RefreshCw,
  Share2
} from "lucide-react";
import { API_ROOT } from "../config/api";

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Tooltip,
  Legend,
  Filler
);

const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(Number(value || 0));

export default function Dashboard() {
  const [scenarios, setScenarios] = useState([]);
  const [scenarioId, setScenarioId] = useState("");
  const [recommendation, setRecommendation] = useState(null);
  const [costs, setCosts] = useState(null);
  const [elasticity, setElasticity] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadDashboard(preferredId) {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(`${API_ROOT}/scenarios`);
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to load scenarios.");
      }

      const list = result.scenarios || [];
      setScenarios(list);

      const chosen = preferredId || scenarioId || list[0]?.id;
      if (!chosen) {
        setScenarioId("");
        setRecommendation(null);
        setCosts(null);
        setElasticity(null);
        return;
      }

      setScenarioId(chosen);
      const analysisResponse = await fetch(`${API_ROOT}/scenarios/${chosen}/analysis`);
      const analysisData = await analysisResponse.json();
      if (!analysisResponse.ok || !analysisData.success) {
        throw new Error(analysisData.message || "Unable to load scenario analysis.");
      }

      setRecommendation(analysisData.recommendation);
      setCosts(analysisData.costs);
      setElasticity(analysisData.elasticity);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        const response = await fetch(`${API_ROOT}/scenarios`);
        const result = await response.json();
        if (!response.ok || !result.success) {
          throw new Error(result.message || "Unable to load scenarios.");
        }
        const list = result.scenarios || [];
        if (cancelled) return;
        setScenarios(list);
        const chosen = list[0]?.id;
        if (!chosen) {
          setLoading(false);
          return;
        }
        setScenarioId(chosen);
        const analysisResponse = await fetch(`${API_ROOT}/scenarios/${chosen}/analysis`);
        const analysisData = await analysisResponse.json();
        if (!analysisResponse.ok || !analysisData.success) {
          throw new Error(analysisData.message || "Unable to load scenario analysis.");
        }
        if (!cancelled) {
          setRecommendation(analysisData.recommendation);
          setCosts(analysisData.costs);
          setElasticity(analysisData.elasticity);
        }
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    init();
    return () => {
      cancelled = true;
    };
  }, []);

  const activeScenario = scenarios.find((item) => item.id === scenarioId);
  const comparisons = costs?.comparisons;
  const hours = elasticity?.hourly_results || [];

  const cheapest = useMemo(() => {
    if (!comparisons) return null;
    return Object.entries(comparisons).sort((a, b) => a[1].total - b[1].total)[0];
  }, [comparisons]);

  const commonOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: "bottom", labels: { usePointStyle: true, padding: 16 } }
    },
    scales: {
      x: { grid: { display: false } },
      y: { beginAtZero: true, grid: { color: "#ECEAE4" } }
    }
  };

  const stackedOptions = {
    ...commonOptions,
    scales: {
      x: { stacked: true, grid: { display: false } },
      y: { stacked: true, beginAtZero: true, grid: { color: "#ECEAE4" } }
    }
  };

  const trafficData = {
    labels: hours.map((item) => `${String(item.hour).padStart(2, "0")}:00`),
    datasets: [
      {
        label: "Traffic (RPS)",
        data: hours.map((item) => item.traffic_rps),
        borderColor: "#244C3D",
        backgroundColor: "rgba(36,76,61,.10)",
        fill: true,
        tension: 0.3,
        pointRadius: hours.map((item) => (item.sla_breached ? 6 : 3)),
        pointBackgroundColor: hours.map((item) =>
          item.sla_breached ? "#A75B46" : "#244C3D"
        )
      },
      {
        label: "Available capacity (RPS)",
        data: hours.map((item) => item.effective_capacity_rps),
        borderColor: "#D5A044",
        borderDash: [6, 5],
        tension: 0.3
      }
    ]
  };

  const instanceData = {
    labels: hours.map((item) => `${String(item.hour).padStart(2, "0")}:00`),
    datasets: [
      {
        label: "Required",
        data: hours.map((item) => item.required_instances),
        backgroundColor: "#244C3D",
        borderRadius: 4
      },
      {
        label: "Available (1-hr delay)",
        data: hours.map((item) => item.available_instances),
        backgroundColor: "#D5A044",
        borderRadius: 4
      },
      {
        label: "Fixed peak",
        type: "line",
        data: hours.map(() => elasticity?.peak_instances || 0),
        borderColor: "#A75B46",
        borderDash: [5, 5],
        pointRadius: 0
      }
    ]
  };

  const costLabels = ["On-demand IaaS", "Reserved IaaS", "PaaS", "SaaS", "On-premise"];
  const costKeys = ["on_demand_iaas", "reserved_iaas", "paas", "saas", "on_premise"];
  const costData = {
    labels: costLabels,
    datasets: [
      {
        label: "Compute (₹)",
        data: costKeys.map((key) => comparisons?.[key]?.compute || 0),
        backgroundColor: "#244C3D",
        borderRadius: 4
      },
      {
        label: "Storage (₹)",
        data: costKeys.map((key) => comparisons?.[key]?.storage || 0),
        backgroundColor: "#78927F",
        borderRadius: 4
      },
      {
        label: "Data transfer (₹)",
        data: costKeys.map((key) => comparisons?.[key]?.data_transfer || 0),
        backgroundColor: "#D5A044",
        borderRadius: 4
      }
    ]
  };

  if (loading) return <div className="loading-message">Loading your dashboard...</div>;
  if (error) {
    return (
      <div className="error-message">
        {error}{" "}
        <button className="secondary-action" onClick={() => loadDashboard()}>
          Retry
        </button>
      </div>
    );
  }
  if (!scenarios.length) {
    return (
      <div className="empty-state">
        <h2>Welcome to CloudWise</h2>
        <p>
          Create your first workload scenario to see recommendations, cost estimates, and scaling
          charts.
        </p>
        <Link to="/create-scenario">Create scenario</Link>
      </div>
    );
  }

  return (
    <div className="dashboard">
      <div className="page-heading">
        <div>
          <p className="eyebrow">OVERVIEW</p>
          <h1>Dashboard</h1>
          <p className="subheading">
            Monitor workload recommendations, estimated cloud costs, and elastic scaling.
          </p>
        </div>

        <div className="dashboard-actions">
          <select value={scenarioId} onChange={(e) => loadDashboard(e.target.value)}>
            {scenarios.map((item) => (
              <option key={item.id} value={item.id}>
                {item.scenario_name}
              </option>
            ))}
          </select>
          <button onClick={() => loadDashboard(scenarioId)} aria-label="Refresh">
            <RefreshCw size={16} />
          </button>
          <Link className="secondary-action" to={`/scenario/${scenarioId}`}>
            <Share2 size={15} />
            Share report
          </Link>
        </div>
      </div>

      <span className="scenario-tag" style={{ display: "inline-block", marginBottom: 18 }}>
        {activeScenario?.scenario_name || "Selected workload"}
      </span>

      <section className="summary-grid">
        <article className="summary-card">
          <div className="summary-icon green">
            <Wallet />
          </div>
          <p>Lowest estimated option</p>
          <h2>{money(cheapest?.[1]?.total)}</h2>
          <span>{cheapest?.[0]?.replaceAll("_", " ").toUpperCase() || "Monthly estimate"}</span>
        </article>

        <article className="summary-card">
          <div className="summary-icon amber">
            <Activity />
          </div>
          <p>Monthly scaling savings</p>
          <h2>{money(elasticity.summary.monthly_money_saved)}</h2>
          <span>{elasticity.summary.over_provisioning_waste_percent}% over-provisioning waste</span>
        </article>

        <article className="summary-card">
          <div className="summary-icon green">
            <Server />
          </div>
          <p>Peak instances</p>
          <h2>{elasticity.peak_instances}</h2>
          <span>PaaS instances required</span>
        </article>

        <article className="summary-card">
          <div className="summary-icon red">
            <AlertTriangle />
          </div>
          <p>SLA breach hours</p>
          <h2>{elasticity.summary.sla_breach_hours}</h2>
          <span>Due to 1-hour scale-up delay</span>
        </article>
      </section>

      {recommendation && (
        <section className="decision-section" style={{ marginBottom: 20 }}>
          <h2>CloudWise Recommendation</h2>
          <div className="rec-grid">
            <div className="rec-card">
              <span>Recommended service model</span>
              <h3>{recommendation.service_model}</h3>
              <p>{recommendation.service_reason}</p>
            </div>
            <div className="rec-card">
              <span>Recommended deployment model</span>
              <h3>{recommendation.deployment_model} Cloud</h3>
              <p>{recommendation.deployment_reason}</p>
            </div>
          </div>
        </section>
      )}

      <section className="chart-grid">
        <article className="chart-card chart-wide">
          <div className="chart-heading">
            <h3>Traffic vs available capacity</h3>
            <p>Hourly workload and serving capacity (red dots = SLA breach hours)</p>
          </div>
          <div className="chart-area">
            <Line data={trafficData} options={commonOptions} />
          </div>
        </article>

        <article className="chart-card">
          <div className="chart-heading">
            <h3>Required vs available vs fixed instances</h3>
            <p>Elastic scaling over 24 hours</p>
          </div>
          <div className="chart-area">
            <Bar data={instanceData} options={commonOptions} />
          </div>
        </article>

        <article className="chart-card">
          <div className="chart-heading">
            <h3>Monthly cost breakdown</h3>
            <p>Compute, storage, and transfer separated</p>
          </div>
          <div className="chart-area">
            <Bar data={costData} options={stackedOptions} />
          </div>
        </article>
      </section>

      <section className="summary-card elasticity-summary">
        <h3>Elasticity &amp; bonus highlights</h3>
        <p>
          Over-provisioning waste:{" "}
          <strong>{elasticity.summary.over_provisioning_waste_percent}%</strong> · Fixed monthly
          cost: <strong>{money(elasticity.summary.fixed_monthly_cost)}</strong> · Elastic monthly
          cost: <strong>{money(elasticity.summary.elastic_monthly_cost)}</strong>
        </p>
        <p>
          SLA breach hours:{" "}
          <strong>
            {elasticity.summary.sla_breach_hour_numbers
              .map((hour) => `${String(hour).padStart(2, "0")}:00`)
              .join(", ") || "None"}
          </strong>
        </p>
        {costs?.mixed_plan && (
          <p>
            Optimal mixed plan (IaaS):{" "}
            <strong>
              {costs.mixed_plan.reserved_instances} reserved + up to{" "}
              {costs.mixed_plan.peak_on_demand_instances} on-demand ({costs.mixed_plan.vm_size}) ={" "}
              {money(costs.mixed_plan.total)}/mo
            </strong>
            {costs.break_even?.break_even_month
              ? ` · On-premise break-even: Month ${costs.break_even.break_even_month}`
              : " · On-premise does not break even within 60 months"}
          </p>
        )}
      </section>
    </div>
  );
}
