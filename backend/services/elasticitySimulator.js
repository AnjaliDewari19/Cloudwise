const TARGET_UTILIZATION = 0.70;
const MIN_INSTANCES = 1;
const SCALE_UP_DELAY_HOURS = 1;

const PAAS_CAPACITY = 150;
const PAAS_PRICE_PER_HOUR = 6;

const HOURS_PER_DAY = 24;
const DAYS_PER_MONTH = 30;

function getRequiredInstances(requests) {
  return Math.max(
    MIN_INSTANCES,
    Math.ceil(requests / (PAAS_CAPACITY * TARGET_UTILIZATION))
  );
}

function simulateElasticity(workload) {
  const { hourly_traffic } = workload;

  // Validate the 24-hour traffic curve.
  if (
    !Array.isArray(hourly_traffic) ||
    hourly_traffic.length !== HOURS_PER_DAY ||
    !hourly_traffic.every(
      value => Number.isFinite(Number(value)) && Number(value) >= 0
    )
  ) {
    throw new Error('Invalid hourly traffic data.');
  }

  const traffic = hourly_traffic.map(Number);

  // Calculate how many instances are required in each hour.
  const requiredInstances = traffic.map(getRequiredInstances);

  const peakInstances = Math.max(...requiredInstances);

  // Calculate available instances, considering the 1-hour delay.
  let previousRequiredInstances = MIN_INSTANCES;

    const hourlyResults = traffic.map((requests, hour) => {
        const required = requiredInstances[hour];

  // Scale up takes one hour; scale down is immediate.
    const availableInstances =
        required > previousRequiredInstances ? previousRequiredInstances : required;

    const effectiveCapacity = availableInstances * PAAS_CAPACITY * TARGET_UTILIZATION;

    const slaBreached = requests > effectiveCapacity;

    previousRequiredInstances = required;

    return {
    hour,
    traffic_rps: requests,
    required_instances: required,
    available_instances: availableInstances,
    effective_capacity_rps: effectiveCapacity,
    sla_breached: slaBreached
    };
    });

  // Fixed provisioning: keep enough instances for peak traffic.
  const fixedInstanceHours = peakInstances * HOURS_PER_DAY;

  // Elastic provisioning: count instances actually available each hour.
  const elasticInstanceHours = hourlyResults.reduce(
    (total, item) => total + item.available_instances,
    0
  );

  const requiredInstanceHours = requiredInstances.reduce(
    (total, count) => total + count,
    0
  );

  const fixedDailyCost = fixedInstanceHours * PAAS_PRICE_PER_HOUR;
  const elasticDailyCost = elasticInstanceHours * PAAS_PRICE_PER_HOUR;

  const fixedMonthlyCost = fixedDailyCost * DAYS_PER_MONTH;
  const elasticMonthlyCost = elasticDailyCost * DAYS_PER_MONTH;

  const overProvisioningWaste =
    fixedInstanceHours === 0
      ? 0
      : ((fixedInstanceHours - requiredInstanceHours) /
          fixedInstanceHours) *
        100;

  const slaBreachHours = hourlyResults
    .filter(item => item.sla_breached)
    .map(item => item.hour);

  return {
    currency: 'INR',
    scaling_model: 'PaaS',
    system_parameters: {
      target_utilization: TARGET_UTILIZATION,
      minimum_instances: MIN_INSTANCES,
      scale_up_delay_hours: SCALE_UP_DELAY_HOURS,
      instance_capacity_rps: PAAS_CAPACITY,
      instance_price_per_hour: PAAS_PRICE_PER_HOUR
    },
    peak_instances: peakInstances,
    hourly_results: hourlyResults,
    summary: {
      fixed_instance_hours: fixedInstanceHours,
      elastic_instance_hours: elasticInstanceHours,
      required_instance_hours: requiredInstanceHours,
      over_provisioning_waste_percent: Number(
        overProvisioningWaste.toFixed(2)
      ),
      fixed_monthly_cost: Number(fixedMonthlyCost.toFixed(2)),
      elastic_monthly_cost: Number(elasticMonthlyCost.toFixed(2)),
      monthly_money_saved: Number(
        (fixedMonthlyCost - elasticMonthlyCost).toFixed(2)
      ),
      sla_breach_hours: slaBreachHours.length,
      sla_breach_hour_numbers: slaBreachHours
    }
  };
}

module.exports = simulateElasticity;