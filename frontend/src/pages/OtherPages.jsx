import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Bar } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend
} from "chart.js";
import {
  RefreshCw,
  Eye,
  Database,
  Users,
  HardDrive,
  ArrowLeftRight,
  Info,
  CheckCircle2,
  AlertCircle,
  Share2,
  Trash2,
  Copy,
  Check
} from "lucide-react";
import { API_ROOT } from "../config/api";
import "../styles/OtherPages.css";

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

function formatINR(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2
  }).format(Number(value || 0));
}

function getScenarioId(scenario) {
  return scenario.id || scenario.scenario_id;
}

function PageMessage({ error, loading, onRetry }) {
  if (loading) {
    return (
      <div className="page-message">
        <RefreshCw className="spin-icon" size={20} />
        Loading data...
      </div>
    );
  }

  if (error) {
    return (
      <div className="page-message page-error">
        <AlertCircle size={20} />
        <span>{error}</span>
        <button onClick={onRetry}>Retry</button>
      </div>
    );
  }

  return null;
}

// --------------------------------------------------
// SAVED SCENARIOS PAGE
// --------------------------------------------------

export function Scenarios() {
  const location = useLocation();
  const highlightId = location.state?.newScenarioId;

  const [scenarios, setScenarios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);
  const [costs, setCosts] = useState(null);
  const [costLoading, setCostLoading] = useState(false);
  const [costError, setCostError] = useState("");
  const [copiedId, setCopiedId] = useState("");

  async function loadScenarios() {
    try {
      setLoading(true);
      setError("");
      const response = await fetch(`${API_ROOT}/scenarios`);
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Could not load scenarios.");
      }
      setScenarios(result.scenarios || []);
    } catch (err) {
      setError(err.message || "Unable to connect to backend.");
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
          throw new Error(result.message || "Could not load scenarios.");
        }
        if (!cancelled) setScenarios(result.scenarios || []);
      } catch (err) {
        if (!cancelled) setError(err.message || "Unable to connect to backend.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    init();
    return () => {
      cancelled = true;
    };
  }, []);

  async function viewCosts(scenario) {
    const id = getScenarioId(scenario);
    try {
      setSelected(scenario);
      setCosts(null);
      setCostError("");
      setCostLoading(true);

      const response = await fetch(`${API_ROOT}/scenarios/${id}/cost`);
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Could not load costs.");
      }
      setCosts(result.costs);
    } catch (err) {
      setCostError(err.message);
    } finally {
      setCostLoading(false);
    }
  }

  async function handleDelete(scenario) {
    const id = getScenarioId(scenario);
    if (!window.confirm(`Delete scenario "${scenario.scenario_name}"?`)) return;
    try {
      const response = await fetch(`${API_ROOT}/scenarios/${id}`, {
        method: "DELETE"
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Could not delete scenario.");
      }
      setScenarios((prev) => prev.filter((item) => getScenarioId(item) !== id));
      if (selected && getScenarioId(selected) === id) {
        setSelected(null);
        setCosts(null);
      }
    } catch (err) {
      setError(err.message);
    }
  }

  function copyLink(id) {
    const url = `${window.location.origin}/scenario/${id}`;
    navigator.clipboard?.writeText(url).then(() => {
      setCopiedId(id);
      setTimeout(() => setCopiedId(""), 1800);
    });
  }

  return (
    <div className="other-page">
      <div className="other-page-heading">
        <div>
          <p className="eyebrow">WORKLOAD LIBRARY</p>
          <h1>Saved Scenarios</h1>
          <p className="subheading">
            Every scenario is stored in Neon PostgreSQL with its own shareable /scenario/&#123;id&#125; link.
          </p>
        </div>

        <div className="action-row">
          <Link className="primary-action" to="/create-scenario">
            New scenario
          </Link>
          <button className="secondary-action" onClick={loadScenarios}>
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>
      </div>

      <div className="scenario-count-card">
        <div className="count-icon">
          <Database size={21} />
        </div>
        <div>
          <span>Total saved scenarios</span>
          <h2>{scenarios.length}</h2>
        </div>
      </div>

      <PageMessage loading={loading} error={error} onRetry={loadScenarios} />

      {!loading && !error && scenarios.length === 0 && (
        <div className="empty-state">
          <Database size={35} />
          <h3>No scenarios saved yet</h3>
          <p>Create your first workload scenario to see it here.</p>
          <Link to="/create-scenario">Create scenario</Link>
        </div>
      )}

      <div className="scenario-list">
        {scenarios.map((scenario) => {
          const id = getScenarioId(scenario);
          const isNew = highlightId && String(id) === String(highlightId);
          return (
            <article className={`scenario-card ${isNew ? "highlight-new" : ""}`} key={id}>
              <div className="scenario-card-top">
                <div>
                  <span className="scenario-label">
                    {isNew ? "JUST SAVED" : "WORKLOAD"}
                  </span>
                  <h3>{scenario.scenario_name}</h3>
                  <p>
                    Created{" "}
                    {scenario.created_at
                      ? new Date(scenario.created_at).toLocaleDateString()
                      : "Date unavailable"}
                  </p>
                </div>

                <div className="scenario-actions">
                  <button className="view-button" onClick={() => viewCosts(scenario)}>
                    <Eye size={15} />
                    Costs
                  </button>
                  <button className="view-button" onClick={() => copyLink(id)}>
                    {copiedId === id ? <Check size={15} /> : <Copy size={15} />}
                    {copiedId === id ? "Copied" : "Copy link"}
                  </button>
                  <Link className="view-button scenario-share-link" to={`/scenario/${id}`}>
                    <Share2 size={15} />
                    Report
                  </Link>
                  <button
                    className="danger-button"
                    onClick={() => handleDelete(scenario)}
                    aria-label="Delete scenario"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>

              <div className="scenario-meta">
                <div>
                  <Users size={16} />
                  <span>{scenario.users} users</span>
                </div>
                <div>
                  <HardDrive size={16} />
                  <span>{scenario.storage_gb} GB storage</span>
                </div>
                <div>
                  <span>Data out</span>
                  <strong>{scenario.data_out_gb} GB</strong>
                </div>
                <div>
                  <span>Peak</span>
                  <strong>
                    {Math.max(0, ...(scenario.hourly_traffic || []).map(Number))} RPS
                  </strong>
                </div>
              </div>

              <div className="scenario-card-footer">
                <span className={`pill-tag ${scenario.campus_data ? "amber" : "green"}`}>
                  Campus data: {scenario.campus_data ? "Yes" : "No"}
                </span>
                <span className={`pill-tag ${scenario.requires_os_control ? "amber" : ""}`}>
                  OS control: {scenario.requires_os_control ? "Yes" : "No"}
                </span>
              </div>

              {selected && getScenarioId(selected) === id && (
                <div className="inline-cost-panel">
                  {costLoading && <p>Loading cost comparison...</p>}
                  {costError && <p className="inline-error">{costError}</p>}
                  {costs && (
                    <>
                      <h4>Monthly cost breakdown</h4>
                      <div className="mini-cost-grid">
                        {Object.entries(costs.comparisons || {}).map(([key, item]) => (
                          <div className="mini-cost" key={key}>
                            <span>{key.replaceAll("_", " ").toUpperCase()}</span>
                            <strong>{formatINR(item.total)}</strong>
                            <small>
                              C: {formatINR(item.compute)} · S: {formatINR(item.storage)} · T:{" "}
                              {formatINR(item.data_transfer)}
                            </small>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}

// --------------------------------------------------
// COMPARE PAGE
// --------------------------------------------------

export function Compare() {
  const [scenarios, setScenarios] = useState([]);
  const [firstId, setFirstId] = useState("");
  const [secondId, setSecondId] = useState("");
  const [comparison, setComparison] = useState(null);
  const [loading, setLoading] = useState(true);
  const [comparing, setComparing] = useState(false);
  const [error, setError] = useState("");

  async function loadScenarios() {
    try {
      setLoading(true);
      setError("");
      const response = await fetch(`${API_ROOT}/scenarios`);
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Could not load scenarios.");
      }

      const list = result.scenarios || [];
      setScenarios(list);
      if (list.length >= 2) {
        setFirstId(String(getScenarioId(list[0])));
        setSecondId(String(getScenarioId(list[1])));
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
        const response = await fetch(`${API_ROOT}/scenarios`);
        const result = await response.json();
        if (!response.ok || !result.success) {
          throw new Error(result.message || "Could not load scenarios.");
        }
        const list = result.scenarios || [];
        if (cancelled) return;
        setScenarios(list);
        if (list.length >= 2) {
          setFirstId(String(getScenarioId(list[0])));
          setSecondId(String(getScenarioId(list[1])));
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

  async function handleCompare() {
    if (!firstId || !secondId) {
      setError("Please select two scenarios.");
      return;
    }
    if (firstId === secondId) {
      setError("Please select two different scenarios.");
      return;
    }

    try {
      setComparing(true);
      setError("");
      setComparison(null);

      const [firstRes, secondRes] = await Promise.all([
        fetch(`${API_ROOT}/scenarios/${firstId}/analysis`),
        fetch(`${API_ROOT}/scenarios/${secondId}/analysis`)
      ]);
      const [firstData, secondData] = await Promise.all([
        firstRes.json(),
        secondRes.json()
      ]);

      if (!firstRes.ok || !firstData.success) {
        throw new Error(firstData.message || "First scenario failed.");
      }
      if (!secondRes.ok || !secondData.success) {
        throw new Error(secondData.message || "Second scenario failed.");
      }

      setComparison({ first: firstData, second: secondData });
    } catch (err) {
      setError(err.message || "Comparison failed.");
    } finally {
      setComparing(false);
    }
  }

  const firstScenario = scenarios.find((item) => String(getScenarioId(item)) === firstId);
  const secondScenario = scenarios.find((item) => String(getScenarioId(item)) === secondId);

  const comparisonRows = [
    ["On-demand IaaS", "on_demand_iaas"],
    ["Reserved IaaS", "reserved_iaas"],
    ["PaaS", "paas"],
    ["SaaS", "saas"],
    ["On-premise", "on_premise"]
  ];

  const chartData = comparison
    ? {
        labels: comparisonRows.map(([label]) => label),
        datasets: [
          {
            label: firstScenario?.scenario_name || "Scenario A",
            data: comparisonRows.map(([, key]) => comparison.first.costs.comparisons[key].total),
            backgroundColor: "#173d32",
            borderRadius: 5
          },
          {
            label: secondScenario?.scenario_name || "Scenario B",
            data: comparisonRows.map(([, key]) => comparison.second.costs.comparisons[key].total),
            backgroundColor: "#d5a044",
            borderRadius: 5
          }
        ]
      }
    : null;

  return (
    <div className="other-page">
      <div className="other-page-heading">
        <div>
          <p className="eyebrow">SIDE-BY-SIDE ANALYSIS</p>
          <h1>Compare Scenarios</h1>
          <p className="subheading">
            Compare recommendations, elasticity metrics, and monthly costs for any two saved workloads.
          </p>
        </div>
      </div>

      <PageMessage
        loading={loading}
        error={error && !comparison ? error : ""}
        onRetry={loadScenarios}
      />

      {!loading && scenarios.length < 2 && (
        <div className="empty-state">
          <ArrowLeftRight size={35} />
          <h3>Two scenarios are required</h3>
          <p>Save at least two different scenarios before comparing them side-by-side.</p>
          <Link to="/create-scenario">Create scenario</Link>
        </div>
      )}

      {!loading && scenarios.length >= 2 && (
        <>
          <div className="compare-selector">
            <div className="compare-select-field">
              <label>First scenario</label>
              <select
                value={firstId}
                onChange={(e) => {
                  setFirstId(e.target.value);
                  setComparison(null);
                }}
              >
                {scenarios.map((item) => (
                  <option key={getScenarioId(item)} value={getScenarioId(item)}>
                    {item.scenario_name}
                  </option>
                ))}
              </select>
            </div>

            <div className="versus">VS</div>

            <div className="compare-select-field">
              <label>Second scenario</label>
              <select
                value={secondId}
                onChange={(e) => {
                  setSecondId(e.target.value);
                  setComparison(null);
                }}
              >
                {scenarios.map((item) => (
                  <option key={getScenarioId(item)} value={getScenarioId(item)}>
                    {item.scenario_name}
                  </option>
                ))}
              </select>
            </div>

            <button className="primary-action" onClick={handleCompare} disabled={comparing}>
              <ArrowLeftRight size={17} />
              {comparing ? "Comparing..." : "Compare now"}
            </button>
          </div>

          {error && <div className="inline-error">{error}</div>}

          {firstScenario && secondScenario && (
            <div className="compare-overview">
              <div>
                <span>FIRST WORKLOAD</span>
                <h3>{firstScenario.scenario_name}</h3>
                <p>
                  {firstScenario.users} users · {firstScenario.storage_gb} GB storage ·{" "}
                  {firstScenario.data_out_gb} GB egress
                </p>
              </div>
              <div>
                <span>SECOND WORKLOAD</span>
                <h3>{secondScenario.scenario_name}</h3>
                <p>
                  {secondScenario.users} users · {secondScenario.storage_gb} GB storage ·{" "}
                  {secondScenario.data_out_gb} GB egress
                </p>
              </div>
            </div>
          )}

          {comparison && (
            <>
              <div className="comparison-results">
                <h2>Monthly cost comparison chart</h2>
                <div className="chart-box">
                  <Bar
                    data={chartData}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: { legend: { position: "bottom" } },
                      scales: {
                        x: { grid: { display: false } },
                        y: { beginAtZero: true, grid: { color: "#eceae4" } }
                      }
                    }}
                  />
                </div>
              </div>

              <div className="comparison-results">
                <h2>Cost &amp; architecture matrix</h2>
                <div className="comparison-table-wrapper">
                  <table className="comparison-table">
                    <thead>
                      <tr>
                        <th>Metric / Cloud option</th>
                        <th>{firstScenario?.scenario_name}</th>
                        <th>{secondScenario?.scenario_name}</th>
                        <th>Lower cost</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>Recommended service</td>
                        <td>{comparison.first.recommendation.service_model}</td>
                        <td>{comparison.second.recommendation.service_model}</td>
                        <td>—</td>
                      </tr>
                      <tr>
                        <td>Recommended deployment</td>
                        <td>{comparison.first.recommendation.deployment_model}</td>
                        <td>{comparison.second.recommendation.deployment_model}</td>
                        <td>—</td>
                      </tr>
                      <tr>
                        <td>Over-provisioning waste</td>
                        <td>
                          {comparison.first.elasticity.summary.over_provisioning_waste_percent}%
                        </td>
                        <td>
                          {comparison.second.elasticity.summary.over_provisioning_waste_percent}%
                        </td>
                        <td>—</td>
                      </tr>
                      <tr>
                        <td>SLA breach hours</td>
                        <td>{comparison.first.elasticity.summary.sla_breach_hours}</td>
                        <td>{comparison.second.elasticity.summary.sla_breach_hours}</td>
                        <td>—</td>
                      </tr>
                      {comparisonRows.map(([label, key]) => {
                        const firstTotal = comparison.first.costs.comparisons[key].total;
                        const secondTotal = comparison.second.costs.comparisons[key].total;
                        return (
                          <tr key={key}>
                            <td>{label}</td>
                            <td>{formatINR(firstTotal)}</td>
                            <td>{formatINR(secondTotal)}</td>
                            <td>
                              <span className="winner-label">
                                {firstTotal === secondTotal
                                  ? "Equal"
                                  : firstTotal < secondTotal
                                    ? firstScenario?.scenario_name
                                    : secondScenario?.scenario_name}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                      <tr className="row-highlight">
                        <td>Mixed Plan (IaaS)</td>
                        <td>{formatINR(comparison.first.costs.mixed_plan.total)}</td>
                        <td>{formatINR(comparison.second.costs.mixed_plan.total)}</td>
                        <td>
                          <span className="winner-label">
                            {comparison.first.costs.mixed_plan.total <
                            comparison.second.costs.mixed_plan.total
                              ? firstScenario?.scenario_name
                              : secondScenario?.scenario_name}
                          </span>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}

// --------------------------------------------------
// HOW WE DECIDE PAGE
// --------------------------------------------------

export function HowWeDecide() {
  const serviceRules = [
    {
      title: "1. IaaS (OS Control Required)",
      description:
        "If OS-level control is required, CloudWise recommends IaaS so your team has full control over virtual machines, operating systems, and runtime configuration."
    },
    {
      title: "2. SaaS (Small Team, Lowest Cost)",
      description:
        "Else if user count is 50 or fewer AND the monthly SaaS subscription (₹150/user) is cheaper than or equal to PaaS, CloudWise recommends SaaS to eliminate operational overhead."
    },
    {
      title: "3. PaaS (Default Managed Scaling)",
      description:
        "Otherwise CloudWise recommends PaaS so your startup gets a managed platform with automatic instance-by-instance elastic scaling."
    }
  ];

  const deploymentRules = [
    {
      title: "1. Hybrid Cloud (Campus Data + Burst)",
      description:
        "If data must stay on campus AND peak traffic exceeds a single on-premise server's effective capacity (280 RPS at 70% utilisation) OR monthly data out exceeds 500 GB, CloudWise recommends Hybrid cloud."
    },
    {
      title: "2. Private Cloud (Campus Data Only)",
      description:
        "Else if data must stay on campus and fits inside a single on-premise server's effective capacity (≤ 280 RPS), CloudWise recommends Private cloud."
    },
    {
      title: "3. Public Cloud (Elastic Pay-As-You-Go)",
      description:
        "Otherwise CloudWise recommends Public cloud for on-demand elasticity, measured service, and pay-as-you-go economics."
    },
    {
      title: "4. Community Cloud (Alternative)",
      description:
        "Shared infrastructure across organisations with common governance or compliance requirements (for example, a university consortium)."
    }
  ];

  const rates = [
    ["IaaS VM Small (2 vCPU, 4 GB)", "100 req/s", "₹4 / hour"],
    ["IaaS VM Medium (4 vCPU, 8 GB)", "200 req/s", "₹8 / hour"],
    ["IaaS VM Large (8 vCPU, 16 GB)", "400 req/s", "₹16 / hour"],
    ["Reserved IaaS (any size)", "Same as on-demand", "40% off, all 720 hours"],
    ["PaaS app instance", "150 req/s", "₹6 / hour (1 instance step)"],
    ["SaaS subscription", "Unlimited", "₹150 / user / month"],
    ["On-premise server (= VM Large)", "400 req/s", "₹2,40,000 / 36 mos + ₹3,000/mo"],
    ["Storage", "Per GB", "₹2 / GB-month"],
    ["Data transfer out", "Per GB", "₹5 / GB"]
  ];

  return (
    <div className="other-page">
      <div className="other-page-heading">
        <div>
          <p className="eyebrow">TRANSPARENCY &amp; DOCUMENTATION</p>
          <h1>How We Decide</h1>
          <p className="subheading">
            Every recommendation rule, system parameter, and ABES Cloud rate used by CloudWise.
          </p>
        </div>
      </div>

      <div className="decision-intro">
        <Info size={21} />
        <div>
          <strong>100% deterministic rule-based engine.</strong>
          <p>
            Every rule executed by the backend (<code>backend/services/recommendation.js</code>) is
            documented here, and all pricing constants live in one file (
            <code>backend/config/cloudConfig.js</code>).
          </p>
        </div>
      </div>

      <section className="decision-section">
        <h2>01. Service model rules</h2>
        <div className="decision-grid">
          {serviceRules.map((rule) => (
            <article className="decision-card" key={rule.title}>
              <CheckCircle2 size={20} />
              <h3>{rule.title}</h3>
              <p>{rule.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="decision-section">
        <h2>02. Deployment model rules</h2>
        <div className="decision-grid">
          {deploymentRules.map((rule) => (
            <article className="decision-card" key={rule.title}>
              <CheckCircle2 size={20} />
              <h3>{rule.title}</h3>
              <p>{rule.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="decision-section">
        <h2>03. System parameters (single config file)</h2>
        <div className="parameter-grid">
          <div className="parameter-card">
            <strong>70%</strong>
            <span>Target utilisation</span>
          </div>
          <div className="parameter-card">
            <strong>1</strong>
            <span>Minimum instances / hour</span>
          </div>
          <div className="parameter-card">
            <strong>1 hour</strong>
            <span>Scale-up delay</span>
          </div>
          <div className="parameter-card">
            <strong>720</strong>
            <span>Hours per billing month</span>
          </div>
        </div>
        <div className="decision-note">
          <strong>Instance formula:</strong>{" "}
          <code>instances = max(1, ceil(requests_per_second / (capacity × 0.70)))</code>. When
          demand increases, new instances only begin serving traffic from the following hour,
          creating measurable SLA breach hours during sudden spikes.
        </div>
      </section>

      <section className="decision-section">
        <h2>04. Official ABES Cloud rate card (fictional)</h2>
        <div className="comparison-table-wrapper">
          <table className="comparison-table">
            <thead>
              <tr>
                <th>Option</th>
                <th>Capacity</th>
                <th>Price</th>
              </tr>
            </thead>
            <tbody>
              {rates.map(([name, capacity, price]) => (
                <tr key={name}>
                  <td>{name}</td>
                  <td>{capacity}</td>
                  <td>{price}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="decision-section">
        <h2>05. Bonus models &amp; cost assumptions</h2>
        <ul className="assumption-list">
          <li>One billing month is 30 days (720 hours). The 24-hour curve repeats daily.</li>
          <li>Compute, storage (₹2/GB-mo), and data transfer out (₹5/GB) are reported separately.</li>
          <li>Reserved IaaS applies a 40% discount and charges all 720 hours of the month.</li>
          <li>
            <strong>Mixed Plan:</strong> evaluates every VM family (Small, Medium, Large) and every
            reserved base count from 0 to peak to minimise total monthly cost (reserved base +
            on-demand peak bursts).
          </li>
          <li>
            <strong>Break-Even Analysis:</strong> compares cumulative on-premise spend (upfront
            ₹2,40,000 per required server + recurring ₹3,000/mo upkeep + storage + transfer) against
            monthly cloud options over 60 months.
          </li>
        </ul>
      </section>
    </div>
  );
}
