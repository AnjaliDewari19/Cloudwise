const { SYSTEM_PARAMETERS, RATE_CARD } = require('../config/cloudConfig');
const calculateCosts = require('./costTemp');

const ON_PREMISE_EFFECTIVE_CAPACITY =
  RATE_CARD.on_premise.capacity_rps * SYSTEM_PARAMETERS.target_utilization;

const DECISION_RULES = [
  'Service — If OS-level control is required, recommend IaaS because the team needs full operating system and VM control.',
  'Service — Else if user count is 50 or fewer AND SaaS is cheaper than or equal to PaaS, recommend SaaS to minimise operations overhead.',
  'Service — Otherwise recommend PaaS so the team gets a managed platform with elastic scaling and no OS patching.',
  `Deployment — If data must stay on campus AND peak traffic exceeds a single on-premise server's effective capacity (${ON_PREMISE_EFFECTIVE_CAPACITY} RPS) OR data transfer out exceeds 500 GB/month, recommend Hybrid cloud (keep sensitive data on campus, burst spikes to public cloud).`,
  'Deployment — Else if data must stay on campus, recommend Private cloud (single on-premise environment).',
  'Deployment — Otherwise recommend Public cloud for maximum elasticity and pay-as-you-go economics.',
  'Community cloud is documented as an alternative when multiple organisations share governance or compliance requirements.'
];

function generateRecommendation(workload) {
  const requiresOS = Boolean(workload.requires_os_control);
  const campusData = Boolean(workload.campus_data);
  const users = Number(workload.users);
  const dataOutGB = Number(workload.data_out_gb ?? 0);
  const hourlyTraffic = Array.isArray(workload.hourly_traffic)
    ? workload.hourly_traffic.map(Number)
    : [];
  const peakTraffic = hourlyTraffic.length ? Math.max(...hourlyTraffic) : 0;

  let saasTotal = null;
  let paasTotal = null;
  try {
    const costSnapshot = calculateCosts(workload);
    saasTotal = costSnapshot.comparisons.saas.total;
    paasTotal = costSnapshot.comparisons.paas.total;
  } catch {
    // Allow graceful fallback if called with partial data
  }

  // Service model decision
  let service;
  if (requiresOS) {
    service = {
      service_model: 'IaaS',
      service_reason: `IaaS is recommended because your workload requires OS-level control (${users} users, ${peakTraffic} RPS peak). Virtual machines let your team configure the operating system and runtime directly.`
    };
  } else if (
    users <= 50 &&
    saasTotal !== null &&
    paasTotal !== null &&
    saasTotal <= paasTotal
  ) {
    service = {
      service_model: 'SaaS',
      service_reason: `SaaS is recommended because OS-level control is not required, your team has ${users} users (≤ 50), and SaaS (₹${saasTotal.toLocaleString('en-IN')}/mo) costs no more than PaaS (₹${paasTotal.toLocaleString('en-IN')}/mo).`
    };
  } else {
    service = {
      service_model: 'PaaS',
      service_reason: `PaaS is recommended because OS-level control is not required for your ${users}-user workload (${peakTraffic} RPS peak). A managed platform simplifies deployment and supports elastic scaling.`
    };
  }

  // Deployment model decision
  let deployment;
  if (campusData && (peakTraffic > ON_PREMISE_EFFECTIVE_CAPACITY || dataOutGB > 500)) {
    const trigger =
      peakTraffic > ON_PREMISE_EFFECTIVE_CAPACITY
        ? `peak traffic (${peakTraffic} RPS) exceeds a single on-premise server's effective capacity (${ON_PREMISE_EFFECTIVE_CAPACITY} RPS)`
        : `monthly data transfer out (${dataOutGB} GB) exceeds 500 GB`;
    deployment = {
      deployment_model: 'Hybrid',
      deployment_reason: `Hybrid cloud is recommended because data must remain on campus, yet ${trigger}. Sensitive data stays on campus private hardware while burst workloads scale on public cloud.`
    };
  } else if (campusData) {
    deployment = {
      deployment_model: 'Private',
      deployment_reason: `Private cloud is recommended because data must remain on campus and peak traffic (${peakTraffic} RPS) fits within a single on-premise server's effective capacity (${ON_PREMISE_EFFECTIVE_CAPACITY} RPS).`
    };
  } else {
    deployment = {
      deployment_model: 'Public',
      deployment_reason: `Public cloud is recommended because no campus-only data restriction was specified (${users} users, ${dataOutGB} GB/mo transfer out). It delivers on-demand elasticity and pay-as-you-go pricing.`
    };
  }

  return {
    ...service,
    ...deployment,
    users,
    peak_traffic_rps: peakTraffic,
    requires_os_control: requiresOS,
    campus_data: campusData,
    decision_rules: DECISION_RULES,
    alternatives: {
      service_models: ['IaaS', 'PaaS', 'SaaS'],
      deployment_models: ['Public', 'Private', 'Hybrid', 'Community']
    }
  };
}

module.exports = generateRecommendation;
