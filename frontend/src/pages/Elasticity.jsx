import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bar, Line } from "react-chartjs-2";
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
import { AlertCircle, AlertTriangle, RefreshCw } from "lucide-react";
import Header from "../components/Header";
import Slider from "../components/Slider";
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
    maximumFractionDigits: 2
  }).format(Number(value || 0));

export default function Elasticity() {
  const [scenarios, setScenarios] = useState([]);
  const [scenarioId, setScenarioId] = useState("");
  const [elasticity, setElasticity] = useState(null);
  const [trafficMultiplier, setTrafficMultiplier] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadScenariosAndSim(preferredId, multiplier = trafficMultiplier) {
    try {
      setLoading(true);
      setError("");

      const res = await fetch(`${API_ROOT}/scenarios`);
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Unable to load scenarios.");
      }
      const list = data.scenarios || [];
      setScenarios(list);

      const chosen = preferredId || scenarioId || list[0]?.id;
      if (!chosen) {
        setScenarioId("");
        setElasticity(null);
        return;
      }
      setScenarioId(chosen);

      const active = list.find((item) => item.id === chosen);
      if (multiplier === 1) {
        const elRes = await fetch(`${API_ROOT}/scenarios/${chosen}/elasticity`);
        const elData = await elRes.json();
        if (!elRes.ok || !elData.success) {
          throw new Error(elData.message || "Unable to load elasticity simulation.");
        }
        setElasticity(elData.elasticity);
      } else {
        // What-if stress test via stateless POST /api/estimate
        const scaledTraffic = active.hourly_traffic.map((v) =>
          Math.round(Number(v) * multiplier)
        );
        const estRes = await fetch(`${API_ROOT}/estimate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            users: Number(active.users),
            hourly_traffic: scaledTraffic,
            storage_gb: Number(active.storage_gb),
            data_out_gb: Number(active.data_out_gb),
            requires_os_control: Boolean(active.requires_os_control),
            campus_data: Boolean(active.campus_data)
          })
        });
        const estData = await estRes.json();
        if (!estRes.ok || !estData.success) {
          throw new Error(estData.message || "Unable to run what-if simulation.");
        }
        setElasticity(estData.elasticity);
      }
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
        const res = await fetch(`${API_ROOT}/scenarios`);
        const data = await res.json();
        if (!res.ok || !data.success) {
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
        const elRes = await fetch(`${API_ROOT}/scenarios/${chosen}/elasticity`);
        const elData = await elRes.json();
        if (!elRes.ok || !elData.success) {
          throw new Error(elData.message || "Unable to load elasticity simulation.");
        }
        if (!cancelled) setElasticity(elData.elasticity);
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

  function handleMultiplierChange(val) {
    setTrafficMultiplier(val);
    if (scenarioId) {
      loadScenariosAndSim(scenarioId, val);
    }
  }

  if (loading && !elasticity) {
    return (
      <div className="page-message">
        <RefreshCw className="spin-icon" size={18} />
        Loading elasticity simulator...
      </div>
    );
  }

  if (error) {
    return (
      <div className="page-message page-error">
        <AlertCircle size={18} />
        <span>{error}</span>
        <button onClick={() => loadScenariosAndSim(scenarioId)}>Retry</button>
      </div>
    );
  }

  if (!scenarios.length || !elasticity) {
    return (
      <div className="empty-state">
        <h2>No scenarios yet</h2>
        <p>Create a workload scenario to simulate elastic scaling and SLA breaches.</p>
        <Link to="/create-scenario">Create scenario</Link>
      </div>
    );
  }

  const hours = elasticity.hourly_results || [];
  const summary = elasticity.summary || {};

  const scalingData = {
    labels: hours.map((h) => `${String(h.hour).padStart(2, "0")}:00`),
    datasets: [
      {
        label: "Required instances",
        data: hours.map((h) => h.required_instances),
        borderColor: "#173d32",
        backgroundColor: "rgba(23,61,50,0.08)",
        fill: true,
        tension: 0.2,
        pointRadius: hours.map((h) => (h.sla_breached ? 6 : 3)),
        pointBackgroundColor: hours.map((h) =>
          h.sla_breached ? "#a75b46" : "#173d32"
        )
      },
      {
        label: "Available instances (1-hr delay)",
        data: hours.map((h) => h.available_instances),
        borderColor: "#d5a044",
        tension: 0.2
      },
      {
        label: "Fixed peak provisioning",
        data: hours.map(() => elasticity.peak_instances),
        borderColor: "#a75b46",
        borderDash: [6, 5],
        pointRadius: 0
      }
    ]
  };

  const trafficVsCapData = {
    labels: hours.map((h) => `${String(h.hour).padStart(2, "0")}:00`),
    datasets: [
      {
        label: "Traffic (RPS)",
        data: hours.map((h) => h.traffic_rps),
        backgroundColor: hours.map((h) =>
          h.sla_breached ? "#a75b46" : "#244c3d"
        ),
        borderRadius: 4
      },
      {
        label: "Available capacity (RPS)",
        data: hours.map((h) => h.effective_capacity_rps),
        backgroundColor: "#d5a044",
        borderRadius: 4
      }
    ]
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { position: "bottom" } },
    scales: {
      x: { grid: { display: false } },
      y: { beginAtZero: true, grid: { color: "#eceae4" } }
    }
  };

  return (
    <div className="other-page">
      <Header
        eyebrow="AUTO-SCALING SIMULATION"
        title="Elasticity Simulator"
        subtitle="24-hour scaling curve comparing elastic instances against fixed provisioning for the peak."
        actions={
          <>
            <select
              className="secondary-action"
              value={scenarioId}
              onChange={(e) => loadScenariosAndSim(e.target.value, trafficMultiplier)}
            >
              {scenarios.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.scenario_name}
                </option>
              ))}
            </select>
            <Slider
              label="What-if traffic scale"
              value={trafficMultiplier}
              min={0.5}
              max={2.5}
              step={0.25}
              unit="×"
              onChange={handleMultiplierChange}
            />
          </>
        }
      />

      <section className="parameter-grid" style={{ marginBottom: 20 }}>
        <div className="parameter-card">
          <strong>{summary.over_provisioning_waste_percent}%</strong>
          <span>Over-provisioning waste (fixed vs needed)</span>
        </div>
        <div className="parameter-card">
          <strong>{money(summary.monthly_money_saved)}</strong>
          <span>Monthly money saved by scaling</span>
        </div>
        <div className="parameter-card">
          <strong>{elasticity.peak_instances}</strong>
          <span>Peak instances (PaaS, 150 RPS @ 70%)</span>
        </div>
        <div className="parameter-card">
          <strong style={{ color: summary.sla_breach_hours > 0 ? "#a75b46" : "#244c3d" }}>
            {summary.sla_breach_hours}
          </strong>
          <span>SLA breach hours (1-hr scale-up delay)</span>
        </div>
      </section>

      <section className="decision-section">
        <h2>Instances needed vs fixed provisioning</h2>
        <p className="section-description">
          Red dots mark hours where traffic exceeds effective serving capacity due to the 1-hour
          scale-up delay.
        </p>
        <div className="chart-box">
          <Line data={scalingData} options={chartOptions} />
        </div>
        {summary.sla_breach_hours > 0 && (
          <div className="breach-pills">
            {summary.sla_breach_hour_numbers.map((hr) => (
              <span className="pill-tag red" key={hr}>
                <AlertTriangle size={12} />
                SLA Breach at {String(hr).padStart(2, "0")}:00
              </span>
            ))}
          </div>
        )}
      </section>

      <section className="decision-section">
        <h2>Hourly traffic vs serving capacity (RPS)</h2>
        <p className="section-description">
          Red bars indicate hours where demand exceeded available capacity (105 RPS per PaaS
          instance at 70% target utilisation).
        </p>
        <div className="chart-box">
          <Bar data={trafficVsCapData} options={chartOptions} />
        </div>
      </section>

      <section className="decision-section">
        <h2>Hour-by-hour log</h2>
        <div className="comparison-table-wrapper">
          <table className="comparison-table">
            <thead>
              <tr>
                <th>Hour</th>
                <th>Traffic (RPS)</th>
                <th>Required</th>
                <th>Available</th>
                <th>Fixed (Peak)</th>
                <th>Capacity (RPS)</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {hours.map((h) => (
                <tr key={h.hour}>
                  <td>{String(h.hour).padStart(2, "0")}:00</td>
                  <td>{h.traffic_rps}</td>
                  <td>{h.required_instances}</td>
                  <td>{h.available_instances}</td>
                  <td>{h.fixed_instances}</td>
                  <td>{h.effective_capacity_rps}</td>
                  <td className={h.sla_breached ? "breach-cell" : ""}>
                    {h.sla_breached ? "SLA Breach" : "OK"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
