import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bar, Line } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Tooltip,
  Legend
} from "chart.js";
import { AlertCircle, Printer, RefreshCw, Sparkles, TrendingUp } from "lucide-react";
import Header from "../components/Header";
import { API_ROOT } from "../config/api";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Tooltip,
  Legend
);

const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2
  }).format(Number(value || 0));

const OPTION_LABELS = {
  on_demand_iaas: "On-demand IaaS",
  reserved_iaas: "Reserved IaaS",
  paas: "PaaS",
  saas: "SaaS",
  on_premise: "On-premise"
};

export default function CostAnalysis() {
  const [scenarios, setScenarios] = useState([]);
  const [scenarioId, setScenarioId] = useState("");
  const [costs, setCosts] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadCosts(preferredId) {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(`${API_ROOT}/scenarios`);
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to load scenarios.");
      }

      const list = data.scenarios || [];
      setScenarios(list);
      const chosen = preferredId || scenarioId || list[0]?.id;
      if (!chosen) {
        setScenarioId("");
        setCosts(null);
        return;
      }

      setScenarioId(chosen);
      const costRes = await fetch(`${API_ROOT}/scenarios/${chosen}/cost`);
      const costJson = await costRes.json();
      if (!costRes.ok || !costJson.success) {
        throw new Error(costJson.message || "Unable to load cost breakdown.");
      }
      setCosts(costJson.costs);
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
        const data = await response.json();
        if (!response.ok || !data.success) {
          throw new Error(data.message || "Unable to load scenarios.");
        }
        const list = data.scenarios || [];
        if (cancelled) return;
        setScenarios(list);
        const chosen = list[0]?.id;
        if (!chosen) {
          setLoading(false);
          return;
        }
        setScenarioId(chosen);
        const costRes = await fetch(`${API_ROOT}/scenarios/${chosen}/cost`);
        const costJson = await costRes.json();
        if (!costRes.ok || !costJson.success) {
          throw new Error(costJson.message || "Unable to load cost breakdown.");
        }
        if (!cancelled) setCosts(costJson.costs);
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

  if (loading) {
    return (
      <div className="page-message">
        <RefreshCw className="spin-icon" size={18} />
        Loading cost analysis...
      </div>
    );
  }

  if (error) {
    return (
      <div className="page-message page-error">
        <AlertCircle size={18} />
        <span>{error}</span>
        <button onClick={() => loadCosts(scenarioId)}>Retry</button>
      </div>
    );
  }

  if (!scenarios.length || !costs) {
    return (
      <div className="empty-state">
        <h2>No scenarios yet</h2>
        <p>Create a workload scenario to inspect cost breakdowns and break-even projections.</p>
        <Link to="/create-scenario">Create scenario</Link>
      </div>
    );
  }

  const keys = Object.keys(OPTION_LABELS);
  const stackedData = {
    labels: keys.map((k) => OPTION_LABELS[k]),
    datasets: [
      {
        label: "Compute (₹)",
        data: keys.map((k) => costs.comparisons[k]?.compute || 0),
        backgroundColor: "#173d32",
        borderRadius: 4
      },
      {
        label: "Storage (₹)",
        data: keys.map((k) => costs.comparisons[k]?.storage || 0),
        backgroundColor: "#78927f",
        borderRadius: 4
      },
      {
        label: "Data transfer (₹)",
        data: keys.map((k) => costs.comparisons[k]?.data_transfer || 0),
        backgroundColor: "#d5a044",
        borderRadius: 4
      }
    ]
  };

  const stackedOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { position: "bottom" } },
    scales: {
      x: { stacked: true, grid: { display: false } },
      y: { stacked: true, beginAtZero: true, grid: { color: "#eceae4" } }
    }
  };

  const breakEven = costs.break_even;
  const breakEvenPoints = (breakEven?.series || []).filter(
    (point) => point.month === 1 || point.month % 3 === 0 || point.month === breakEven?.break_even_month
  );

  const breakEvenData = {
    labels: breakEvenPoints.map((p) => `M${p.month}`),
    datasets: [
      {
        label: `On-premise (${breakEven?.servers_needed || 1} server${(breakEven?.servers_needed || 1) > 1 ? "s" : ""})`,
        data: breakEvenPoints.map((p) => p.on_premise),
        borderColor: "#a75b46",
        backgroundColor: "rgba(167,91,70,0.08)",
        tension: 0.25
      },
      {
        label: "On-demand IaaS",
        data: breakEvenPoints.map((p) => p.on_demand_iaas),
        borderColor: "#173d32",
        tension: 0.25
      },
      {
        label: "PaaS",
        data: breakEvenPoints.map((p) => p.paas),
        borderColor: "#d5a044",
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

  const breakEvenOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { position: "bottom" } },
    scales: {
      x: { grid: { display: false } },
      y: { beginAtZero: true, grid: { color: "#eceae4" } }
    }
  };

  const mixed = costs.mixed_plan;
  const onPremExceeded = costs.comparisons.on_premise.capacity_exceeded;
  const cheapestEntry = keys
    .map((k) => ({ key: k, total: costs.comparisons[k].total }))
    .sort((a, b) => a.total - b.total)[0];

  return (
    <div className="other-page">
      <Header
        eyebrow="COST BREAKDOWN & ECONOMICS"
        title="Cost Analysis"
        subtitle="30-day (720 hour) billing comparison with compute, storage, and transfer separated."
        actions={
          <>
            <select
              className="secondary-action"
              value={scenarioId}
              onChange={(e) => loadCosts(e.target.value)}
            >
              {scenarios.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.scenario_name}
                </option>
              ))}
            </select>
            <button className="secondary-action" onClick={() => loadCosts(scenarioId)}>
              <RefreshCw size={15} />
              Refresh
            </button>
            <button className="primary-action" onClick={() => window.print()}>
              <Printer size={15} />
              Export PDF
            </button>
          </>
        }
      />

      <section className="decision-section">
        <h2>Stacked monthly cost breakdown</h2>
        <p className="section-description">
          Compute, storage ({costs.usage?.storage_gb ?? 0} GB × ₹2/GB-mo), and data transfer out (
          {costs.usage?.data_out_gb ?? 0} GB × ₹5/GB) plotted separately.
        </p>
        <div className="chart-box">
          <Bar data={stackedData} options={stackedOptions} />
        </div>
      </section>

      <section className="decision-section">
        <h2>Detailed option comparison</h2>
        <div className="comparison-table-wrapper">
          <table className="comparison-table">
            <thead>
              <tr>
                <th>Deployment / Model</th>
                <th>Compute</th>
                <th>Storage</th>
                <th>Data transfer</th>
                <th>Monthly total</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              {keys.map((key) => {
                const row = costs.comparisons[key];
                const isLowest = key === cheapestEntry.key;
                let note = "Pay-as-you-go";
                if (key === "reserved_iaas") {
                  note = `${row.instances}× ${row.vm_size} (40% off, 720 hrs)`;
                } else if (key === "saas") {
                  note = `${row.users} users × ₹${row.price_per_user}/mo`;
                } else if (key === "on_premise") {
                  note = `₹${row.server_amortization.toLocaleString("en-IN")} amort. + ₹${row.power_and_upkeep.toLocaleString("en-IN")} upkeep`;
                }
                return (
                  <tr key={key} className={isLowest ? "row-highlight" : ""}>
                    <td>
                      {OPTION_LABELS[key]}{" "}
                      {isLowest && <span className="winner-label">Lowest</span>}
                    </td>
                    <td>{money(row.compute)}</td>
                    <td>{money(row.storage)}</td>
                    <td>{money(row.data_transfer)}</td>
                    <td>
                      <strong>{money(row.total)}</strong>
                    </td>
                    <td>{note}</td>
                  </tr>
                );
              })}
              {mixed && (
                <tr>
                  <td>
                    Mixed Plan (IaaS) <span className="pill-tag green">Bonus</span>
                  </td>
                  <td>{money(mixed.compute)}</td>
                  <td>{money(mixed.storage)}</td>
                  <td>{money(mixed.data_transfer)}</td>
                  <td>
                    <strong>{money(mixed.total)}</strong>
                  </td>
                  <td>
                    {mixed.reserved_instances} reserved + up to {mixed.peak_on_demand_instances} on-demand ({mixed.vm_size})
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {onPremExceeded && (
          <div className="warning-banner">
            <AlertCircle size={17} />
            <span>
              Peak traffic ({costs.peak_traffic_rps} RPS) exceeds a single on-premise server&apos;s
              effective capacity ({costs.comparisons.on_premise.effective_capacity_rps} RPS at 70%
              utilisation). You would need{" "}
              <strong>{costs.comparisons.on_premise.servers_needed} on-premise servers</strong> to
              handle the peak safely.
            </span>
          </div>
        )}
      </section>

      {mixed && (
        <section className="decision-section">
          <h2>
            <Sparkles size={17} style={{ verticalAlign: "middle", marginRight: 6 }} />
            Optimal Mixed Plan (Reserved Base + On-Demand Peaks)
          </h2>
          <p className="section-description">
            Automatically evaluated every VM family and every reserved count from 0 to peak to find
            the cheapest hybrid pricing combination.
          </p>
          <div className="mixed-plan-banner">
            <div>
              <span>Optimal VM family</span>
              <strong>{mixed.vm_size}</strong>
            </div>
            <div>
              <span>Base reserved / Peak on-demand</span>
              <strong>
                {mixed.reserved_instances} / {mixed.peak_on_demand_instances}
              </strong>
            </div>
            <div>
              <span>Mixed monthly total</span>
              <strong>{money(mixed.total)}</strong>
            </div>
            <div>
              <span>Savings vs best pure IaaS</span>
              <strong>{money(mixed.savings_vs_best_pure_iaas)}</strong>
            </div>
          </div>
        </section>
      )}

      {breakEven && (
        <section className="decision-section">
          <h2>
            <TrendingUp size={17} style={{ verticalAlign: "middle", marginRight: 6 }} />
            On-Premise vs Cloud Break-Even Analysis
          </h2>
          <p className="section-description">
            Cumulative cost over {breakEven.horizon_months} months (₹
            {breakEven.upfront_cost.toLocaleString("en-IN")} upfront for {breakEven.servers_needed}{" "}
            server{breakEven.servers_needed > 1 ? "s" : ""} +{" "}
            {money(breakEven.monthly_recurring_on_premise)}/mo upkeep, storage &amp; transfer).
          </p>

          <div className="parameter-grid">
            <div className="parameter-card">
              <strong>
                {breakEven.break_even_month ? `Month ${breakEven.break_even_month}` : "> 60 mos"}
              </strong>
              <span>Break-even vs cheapest cloud ({breakEven.compared_cloud_option})</span>
            </div>
            <div className="parameter-card">
              <strong>
                {breakEven.break_even_month_vs_on_demand
                  ? `Month ${breakEven.break_even_month_vs_on_demand}`
                  : "> 60 mos"}
              </strong>
              <span>Break-even vs On-demand IaaS</span>
            </div>
            <div className="parameter-card">
              <strong>
                {breakEven.break_even_month_vs_paas
                  ? `Month ${breakEven.break_even_month_vs_paas}`
                  : "> 60 mos"}
              </strong>
              <span>Break-even vs PaaS</span>
            </div>
            <div className="parameter-card">
              <strong>{breakEven.servers_needed}</strong>
              <span>On-premise servers required</span>
            </div>
          </div>

          <div className="chart-box">
            <Line data={breakEvenData} options={breakEvenOptions} />
          </div>
        </section>
      )}
    </div>
  );
}
