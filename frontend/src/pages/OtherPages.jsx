
function PageLayout({ title, description }) {
  return (
    <div className="dashboard">
      <p className="eyebrow">CLOUDWISE WORKSPACE</p>
      <h1>{title}</h1>
      <p className="subheading">{description}</p>

      <div className="chart-card" style={{ marginTop: 28 }}>
        <h3>{title}</h3>
        <p className="subheading">
          This section is ready for implementation.
          We will add its features in the next development steps.
        </p>
      </div>
    </div>
  );
}

export function CreateScenario() {
  return (
    <PageLayout
      title="Create Scenario"
      description="Define your workload and estimate cloud requirements."
    />
  );
}

export function Scenarios() {
  return (
    <PageLayout
      title="Saved Scenarios"
      description="View and manage your saved cloud workload scenarios."
    />
  );
}

export function Compare() {
  return (
    <PageLayout
      title="Compare Scenarios"
      description="Compare workload costs and cloud recommendations."
    />
  );
}

export function HowWeDecide() {
  return (
    <PageLayout
      title="How We Decide"
      description="Understand the rules behind CloudWise recommendations."
    />
  );
}
