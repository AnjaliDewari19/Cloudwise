
import { useEffect, useState } from "react";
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
  AlertTriangle
} from "lucide-react";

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

const API = "http://localhost:5000/api";
const SCENARIO_ID = "a99ae74d-1413-4497-a3ed-d1d8ae4f0a8d";

const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(value ?? 0);

export default function Dashboard() {
  const [costs, setCosts] = useState(null);
  const [elasticity, setElasticity] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadDashboard() {
      try {
        const [costResponse, elasticityResponse] = await Promise.all([
          fetch(`${API}/scenarios/${SCENARIO_ID}/cost`),
          fetch(`${API}/scenarios/${SCENARIO_ID}/elasticity`)
        ]);

        if (!costResponse.ok || !elasticityResponse.ok) {
          throw new Error("Unable to load scenario data.");
        }

        const costData = await costResponse.json();
        const elasticityData = await elasticityResponse.json();

        if (!costData.success || !elasticityData.success) {
          throw new Error("The API returned an unsuccessful response.");
        }

        setCosts(costData.costs);
        setElasticity(elasticityData.elasticity);
      } catch (err) {
        setError(err.message);
      }
    }

    loadDashboard();
  }, []);

  if (error) {
    return <div className="error-message">{error}</div>;
  }

  if (!costs || !elasticity) {
    return <div className="loading-message">Loading your dashboard...</div>;
  }

  const hours = elasticity.hourly_results;

  const trafficChart = {
    labels: hours.map((item) => `${item.hour}:00`),
    datasets: [
      {
        label: "Traffic (RPS)",
        data: hours.map((item) => item.traffic_rps),
        borderColor: "#244C3D",
        backgroundColor: "rgba(36, 76, 61, 0.10)",
        fill: true,
        tension: 0.35,
        yAxisID: "y"
      },
      {
        label: "Available capacity (RPS)",
        data: hours.map((item) => item.effective_capacity_rps),
        borderColor: "#D5A044",
        backgroundColor: "#D5A044",
        borderDash: [6, 5],
        tension: 0.3,
        yAxisID: "y"
      }
    ]
  };

  const instanceChart = {
    labels: hours.map((item) => `${item.hour}:00`),
    datasets: [
      {
        label: "Required instances",
        data: hours.map((item) => item.required_instances),
        backgroundColor: "#244C3D",
        borderRadius: 5
      },
      {
        label: "Available instances",
        data: hours.map((item) => item.available_instances),
        backgroundColor: "#D5A044",
        borderRadius: 5
      }
    ]
  };

  const comparisons = costs.comparisons;
  const costEntries = [
    ["On-demand IaaS", comparisons.on_demand_iaas.total],
    ["Reserved IaaS", comparisons.reserved_iaas.total],
    ["PaaS", comparisons.paas.total],
    ["SaaS", comparisons.saas.total],
    ["On-premise", comparisons.on_premise.total]
  ];

  const costChart = {
    labels: costEntries.map(([name]) => name),
    datasets: [
      {
        label: "Monthly cost (₹)",
        data: costEntries.map(([, amount]) => amount),
        backgroundColor: [
          "#244C3D",
          "#78927F",
          "#D5A044",
          "#B9B4A8",
          "#A75B46"
        ],
        borderRadius: 6
      }
    ]
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: "bottom",
        labels: {
          usePointStyle: true,
          padding: 18
        }
      }
    },
    scales: {
      x: {
        grid: { display: false }
      },
      y: {
        beginAtZero: true,
        grid: { color: "#ECEAE4" }
      }
    }
  };

  const summary = elasticity.summary;

  return (
    <div className="dashboard">
      <div className="page-heading">
        <div>
          <p className="eyebrow">OVERVIEW</p>
          <h1>Dashboard</h1>
          <p className="subheading">
            Monitor your workload, cloud costs and resource usage.
          </p>
        </div>
        <span className="scenario-tag">College ERP</span>
      </div>

      <section className="summary-grid">
        <article className="summary-card">
          <div className="summary-icon green"><Wallet /></div>
          <p>Lowest cloud option</p>
          <h2>{money(comparisons.paas.total)}</h2>
          <span>Monthly PaaS estimate</span>
        </article>

        <article className="summary-card">
          <div className="summary-icon amber"><Activity /></div>
          <p>Monthly scaling savings</p>
          <h2>{money(summary.monthly_money_saved)}</h2>
          <span>Compared with fixed provisioning</span>
        </article>

        <article className="summary-card">
          <div className="summary-icon green"><Server /></div>
          <p>Peak instances</p>
          <h2>{elasticity.peak_instances}</h2>
          <span>PaaS instances required</span>
        </article>

        <article className="summary-card">
          <div className="summary-icon red"><AlertTriangle /></div>
          <p>SLA breach hours</p>
          <h2>{summary.sla_breach_hours}</h2>
          <span>Due to scale-up delay</span>
        </article>
      </section>

      <section className="chart-grid">
        <article className="chart-card chart-wide">
          <div className="chart-heading">
            <div>
              <h3>Traffic vs available capacity</h3>
              <p>Hourly workload and serving capacity</p>
            </div>
          </div>
          <div className="chart-area">
            <Line data={trafficChart} options={chartOptions} />
          </div>
        </article>

        <article className="chart-card">
          <div className="chart-heading">
            <div>
              <h3>Instance scaling</h3>
              <p>Required vs available instances</p>
            </div>
          </div>
          <div className="chart-area">
            <Bar data={instanceChart} options={chartOptions} />
          </div>
        </article>

        <article className="chart-card">
          <div className="chart-heading">
            <div>
              <h3>Monthly cost comparison</h3>
              <p>Estimated cost across five models</p>
            </div>
          </div>
          <div className="chart-area">
            <Bar
              data={costChart}
              options={{
                ...chartOptions,
                indexAxis: "y",
                plugins: {
                  legend: { display: false },
                  tooltip: {
                    callbacks: {
                      label: (context) => money(context.raw)
                    }
                  }
                }
              }}
            />
          </div>
        </article>
      </section>
    </div>
  );
}
