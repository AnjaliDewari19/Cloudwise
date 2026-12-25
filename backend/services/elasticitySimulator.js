const {
  SYSTEM_PARAMETERS,
  TIME_CONSTANTS,
  RATE_CARD,
  calculateRequiredInstances
} = require('../config/cloudConfig');

function simulateElasticity(workload) {
  const { hourly_traffic } = workload || {};
  const { hours_per_day, days_per_month } = TIME_CONSTANTS;
  const { capacity_rps: paasCapacity, price_per_hour: paasPrice } = RATE_CARD.paas;
  const {
    target_utilization: targetUtilization,
    minimum_instances: minInstances,
    scale_up_delay_hours: scaleUpDelayHours
  } = SYSTEM_PARAMETERS;

  // Validate the 24-hour traffic curve.
  if (
    !Array.isArray(hourly_traffic) ||
    hourly_traffic.length !== hours_per_day ||
    !hourly_traffic.every(
      (value) =>
        value !== '' &&
        value !== null &&
        value !== undefined &&
        Number.isFinite(Number(value)) &&
        Number(value) >= 0
    )
  ) {
    throw new Error(
      `Invalid hourly traffic data. Provide exactly ${hours_per_day} non-negative numbers.`
    );
  }

  const traffic = hourly_traffic.map(Number);

  // Required instances each hour (no delay applied yet)
  const requiredInstances = traffic.map((requests) =>
    calculateRequiredInstances(requests, paasCapacity)
  );

  const peakInstances = Math.max(...requiredInstances);

  // Track scale-up delay using a sliding queue of previous required counts.
  // With scale_up_delay_hours = 1, a scale-up requested in hour t-1 takes effect in hour t.
  let runningInstances = minInstances;

  const hourlyResults = traffic.map((requests, hour) => {
    const required = requiredInstances[hour];

    let availableInstances;
    if (scaleUpDelayHours <= 0 || hour === 0) {
      availableInstances =
        hour === 0 && scaleUpDelayHours > 0
          ? Math.min(required, minInstances)
          : required;
    } else {
      const delayedTarget = requiredInstances[Math.max(0, hour - scaleUpDelayHours)];
      if (required > runningInstances) {
        availableInstances = Math.min(required, Math.max(runningInstances, delayedTarget));
      } else {
        availableInstances = required;
      }
    }

    runningInstances = availableInstances;

    const effectiveCapacity = Number(
      (availableInstances * paasCapacity * targetUtilization).toFixed(2)
    );
    const slaBreached = requests > effectiveCapacity;

    return {
      hour,
      traffic_rps: requests,
      required_instances: required,
      available_instances: availableInstances,
      fixed_instances: peakInstances,
      effective_capacity_rps: effectiveCapacity,
      sla_breached: slaBreached
    };
  });

  // Fixed provisioning: keep enough instances running for the peak hour all day.
  const fixedInstanceHours = peakInstances * hours_per_day;

  // Elastic provisioning: count instances actually running each hour.
  const elasticInstanceHours = hourlyResults.reduce(
    (total, item) => total + item.available_instances,
    0
  );

  const requiredInstanceHours = requiredInstances.reduce(
    (total, count) => total + count,
    0
  );

  const fixedDailyCost = fixedInstanceHours * paasPrice;
  const elasticDailyCost = elasticInstanceHours * paasPrice;
  const requiredDailyCost = requiredInstanceHours * paasPrice;

  const fixedMonthlyCost = fixedDailyCost * days_per_month;
  const elasticMonthlyCost = elasticDailyCost * days_per_month;
  const requiredMonthlyCost = requiredDailyCost * days_per_month;

  const overProvisioningWaste =
    fixedInstanceHours === 0
      ? 0
      : ((fixedInstanceHours - requiredInstanceHours) / fixedInstanceHours) * 100;

  const slaBreachHours = hourlyResults
    .filter((item) => item.sla_breached)
    .map((item) => item.hour);

  return {
    currency: RATE_CARD.currency,
    scaling_model: 'PaaS',
    system_parameters: {
      target_utilization: targetUtilization,
      minimum_instances: minInstances,
      scale_up_delay_hours: scaleUpDelayHours,
      instance_capacity_rps: paasCapacity,
      instance_price_per_hour: paasPrice
    },
    peak_instances: peakInstances,
    hourly_results: hourlyResults,
    summary: {
      fixed_instance_hours: fixedInstanceHours,
      elastic_instance_hours: elasticInstanceHours,
      required_instance_hours: requiredInstanceHours,
      over_provisioning_waste_percent: Number(overProvisioningWaste.toFixed(2)),
      fixed_monthly_cost: Number(fixedMonthlyCost.toFixed(2)),
      elastic_monthly_cost: Number(elasticMonthlyCost.toFixed(2)),
      required_monthly_cost: Number(requiredMonthlyCost.toFixed(2)),
      monthly_money_saved: Number((fixedMonthlyCost - elasticMonthlyCost).toFixed(2)),
      sla_breach_hours: slaBreachHours.length,
      sla_breach_hour_numbers: slaBreachHours
    }
  };
}

module.exports = simulateElasticity;
