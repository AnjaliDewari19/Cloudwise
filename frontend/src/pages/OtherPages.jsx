import { API } from "../config/api";

import { useEffect, useState } from "react";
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
  Share2
} from "lucide-react";
import { Link } from "react-router-dom";

import "../styles/OtherPages.css";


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
  const [scenarios, setScenarios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);
  const [costs, setCosts] = useState(null);
  const [costLoading, setCostLoading] = useState(false);
  const [costError, setCostError] = useState("");

  async function loadScenarios() {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(`${API}/scenarios`);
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
    loadScenarios();
  }, []);

  async function viewCosts(scenario) {
    const id = getScenarioId(scenario);

    if (!id) {
      setCostError("Scenario ID is missing.");
      return;
    }

    try {
      setSelected(scenario);
      setCosts(null);
      setCostError("");
      setCostLoading(true);

      const response = await fetch(
        `${API}/scenarios/${id}/cost`
      );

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

  return (
    <div className="other-page">
      <div className="other-page-heading">
        <div>
          <p className="eyebrow">WORKLOAD LIBRARY</p>
          <h1>Saved Scenarios</h1>
          <p className="subheading">
            Browse your saved workloads and view their cloud cost estimates.
          </p>
        </div>

        <button className="secondary-action" onClick={loadScenarios}>
          <RefreshCw size={16} />
          Refresh
        </button>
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

      <PageMessage
        loading={loading}
        error={error}
        onRetry={loadScenarios}
      />

      {!loading && !error && scenarios.length === 0 && (
        <div className="empty-state">
          <Database size={35} />
          <h3>No scenarios saved yet</h3>
          <p>Create your first workload scenario to see it here.</p>
        </div>
      )}

      <div className="scenario-list">
        {scenarios.map((scenario) => (
          <article
            className="scenario-card"
            key={getScenarioId(scenario)}
          >
            <div className="scenario-card-top">
              <div>
                <span className="scenario-label">WORKLOAD</span>
                <h3>{scenario.scenario_name}</h3>
                <p>
                  Created{" "}
                  {scenario.created_at
                    ? new Date(scenario.created_at).toLocaleDateString()
                    : "Date unavailable"}
                </p>
              </div>

              <div className="scenario-actions">
                <button
                  className="view-button"
                  onClick={() => viewCosts(scenario)}
                >
                  <Eye size={16} />
                  View costs
                </button>
                <Link className="view-button scenario-share-link" to={`/scenario/${getScenarioId(scenario)}`}>
                  <Share2 size={15} />
                  Share view
                </Link>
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
                <span>Peak traffic</span>
                <strong>
                  {Math.max(
                    0,
                    ...(scenario.hourly_traffic || []).map(Number)
                  )} RPS
                </strong>
              </div>
            </div>

            <div className="scenario-card-footer">
              <span>
                Campus data: {scenario.campus_data ? "Yes" : "No"}
              </span>
              <span>
                OS control: {scenario.requires_os_control ? "Yes" : "No"}
              </span>
            </div>

            {selected &&
              getScenarioId(selected) === getScenarioId(scenario) && (
                <div className="inline-cost-panel">
                  {costLoading && <p>Loading cost comparison...</p>}

                  {costError && (
                    <p className="inline-error">{costError}</p>
                  )}

                  {costs && (
                    <>
                      <h4>Monthly cost comparison</h4>

                      <div className="mini-cost-grid">
                        {Object.entries(costs.comparisons || {}).map(
                          ([key, item]) => (
                            <div className="mini-cost" key={key}>
                              <span>
                                {key.replaceAll("_", " ").toUpperCase()}
                              </span>
                              <strong>{formatINR(item.total)}</strong>
                            </div>
                          )
                        )}
                      </div>
                    </>
                  )}
                </div>
              )}
          </article>
        ))}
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

      const response = await fetch(`${API}/scenarios`);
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
    loadScenarios();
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

      const [firstResponse, secondResponse] = await Promise.all([
        fetch(`${API}/scenarios/${firstId}/cost`),
        fetch(`${API}/scenarios/${secondId}/cost`)
      ]);

      const [firstResult, secondResult] = await Promise.all([
        firstResponse.json(),
        secondResponse.json()
      ]);

      if (!firstResponse.ok || !firstResult.success) {
        throw new Error(firstResult.message || "First scenario failed.");
      }

      if (!secondResponse.ok || !secondResult.success) {
        throw new Error(secondResult.message || "Second scenario failed.");
      }

      setComparison({
        first: firstResult.costs,
        second: secondResult.costs
      });
    } catch (err) {
      setError(err.message || "Comparison failed.");
    } finally {
      setComparing(false);
    }
  }

  const firstScenario = scenarios.find(
    (item) => String(getScenarioId(item)) === firstId
  );

  const secondScenario = scenarios.find(
    (item) => String(getScenarioId(item)) === secondId
  );

  const comparisonRows = [
    ["On-demand IaaS", "on_demand_iaas"],
    ["Reserved IaaS", "reserved_iaas"],
    ["PaaS", "paas"],
    ["SaaS", "saas"],
    ["On-premise", "on_premise"]
  ];

  return (
    <div className="other-page">
      <div className="other-page-heading">
        <div>
          <p className="eyebrow">COST ANALYSIS</p>
          <h1>Compare Scenarios</h1>
          <p className="subheading">
            Compare monthly cloud costs for two saved workloads.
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
          <p>
            Save at least two different scenarios before comparing costs.
          </p>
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
                  <option
                    key={getScenarioId(item)}
                    value={getScenarioId(item)}
                  >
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
                  <option
                    key={getScenarioId(item)}
                    value={getScenarioId(item)}
                  >
                    {item.scenario_name}
                  </option>
                ))}
              </select>
            </div>

            <button
              className="primary-action"
              onClick={handleCompare}
              disabled={comparing}
            >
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
                <p>{firstScenario.users} users</p>
              </div>

              <div>
                <span>SECOND WORKLOAD</span>
                <h3>{secondScenario.scenario_name}</h3>
                <p>{secondScenario.users} users</p>
              </div>
            </div>
          )}

          {comparison && (
            <div className="comparison-results">
              <h2>Monthly cost comparison</h2>
              <p className="subheading">
                All values include compute, storage and data transfer.
              </p>

              <div className="comparison-table-wrapper">
                <table className="comparison-table">
                  <thead>
                    <tr>
                      <th>Cloud option</th>
                      <th>{firstScenario?.scenario_name}</th>
                      <th>{secondScenario?.scenario_name}</th>
                      <th>Lower cost</th>
                    </tr>
                  </thead>

                  <tbody>
                    {comparisonRows.map(([label, key]) => {
                      const firstTotal =
                        comparison.first.comparisons[key].total;

                      const secondTotal =
                        comparison.second.comparisons[key].total;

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
                  </tbody>
                </table>
              </div>
            </div>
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
      title: "IaaS",
      description:
        "Recommended when OS-level control is required. It provides control over virtual machines, operating systems and infrastructure."
    },
    {
      title: "PaaS",
      description:
        "Recommended when OS-level control is not required and the user wants a managed application platform."
    },
    {
      title: "SaaS",
      description:
        "A managed software subscription option. Its monthly estimate is calculated using the number of users and the ₹150 per-user rate."
    }
  ];

  const deploymentRules = [
    {
      title: "Private cloud",
      description:
        "Recommended when data must stay on campus or the workload has a strict location restriction."
    },
    {
      title: "Public cloud",
      description:
        "Suitable when no campus data restriction is specified and shared cloud infrastructure is acceptable."
    },
    {
      title: "Hybrid cloud",
      description:
        "Combines private infrastructure for restricted data with public cloud resources for other workloads."
    },
    {
      title: "Community cloud",
      description:
        "Shared infrastructure for organisations with common security, policy or compliance requirements."
    }
  ];

  const rates = [
    ["IaaS VM Small", "100 RPS", "₹4/hour"],
    ["IaaS VM Medium", "200 RPS", "₹8/hour"],
    ["IaaS VM Large", "400 RPS", "₹16/hour"],
    ["Reserved IaaS", "Same VM capacities", "40% discount"],
    ["PaaS instance", "150 RPS", "₹6/hour"],
    ["SaaS", "Unlimited capacity", "₹150/user/month"],
    ["On-premise server", "400 RPS", "₹2,40,000 / 36 months + ₹3,000/month"],
    ["Storage", "Per GB", "₹2/GB-month"],
    ["Data transfer out", "Per GB", "₹5/GB"]
  ];

  return (
    <div className="other-page">
      <div className="other-page-heading">
        <div>
          <p className="eyebrow">TRANSPARENCY & DOCUMENTATION</p>
          <h1>How We Decide</h1>
          <p className="subheading">
            Understand the rules, assumptions and pricing behind CloudWise.
          </p>
        </div>
      </div>

      <div className="decision-intro">
        <Info size={21} />
        <div>
          <strong>Our recommendations are rule-based.</strong>
          <p>
            CloudWise uses the workload information provided by the user.
            It applies documented decision rules and the official fictional
            ABES Cloud rate card to estimate costs.
          </p>
        </div>
      </div>

      <section className="decision-section">
        <h2>01. Service model selection</h2>
        <p className="section-description">
          The service model describes how much infrastructure management
          responsibility the user needs.
        </p>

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
        <h2>02. Deployment model selection</h2>
        <p className="section-description">
          The deployment model describes where and how cloud infrastructure
          is made available.
        </p>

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
        <h2>03. System parameters</h2>

        <div className="parameter-grid">
          <div className="parameter-card">
            <strong>70%</strong>
            <span>Target utilisation</span>
          </div>
          <div className="parameter-card">
            <strong>1</strong>
            <span>Minimum instance per hour</span>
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
          Required instances = ceiling of traffic divided by
          (instance capacity × 70%), with at least one instance.
          New instances become available from the next hour.
        </div>
      </section>

      <section className="decision-section">
        <h2>04. Official rate card</h2>
        <p className="section-description">
          All cost estimates use the fictional ABES Cloud pricing.
        </p>

        <div className="comparison-table-wrapper">
          <table className="comparison-table">
            <thead>
              <tr>
                <th>Resource</th>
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
        <h2>05. Cost calculation assumptions</h2>

        <ul className="assumption-list">
          <li>One month is treated as 30 days or 720 hours.</li>
          <li>Storage and data transfer are added separately to compute cost.</li>
          <li>Reserved IaaS receives a 40% discount and is charged for all 720 hours.</li>
          <li>SaaS is estimated at ₹150 per user per month.</li>
          <li>On-premise server cost is amortised over 36 months, plus monthly upkeep.</li>
          <li>The entered 24-hour traffic curve is treated as a repeating daily pattern for monthly estimates.</li>
        </ul>
      </section>
    </div>
  );
}
