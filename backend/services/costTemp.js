const {
  SYSTEM_PARAMETERS,
  TIME_CONSTANTS,
  RATE_CARD,
  calculateRequiredInstances
} = require('../config/cloudConfig');

const BREAK_EVEN_HORIZON_MONTHS = 60;

/**
 * Normalize and validate workload inputs for cost estimation.
 */
function normalizeWorkload(workload) {
  if (!workload || typeof workload !== 'object') {
    throw new Error('Workload payload must be a JSON object.');
  }

  const rawUsers = Number(workload.users);
  if (!Number.isInteger(rawUsers) || rawUsers <= 0) {
    throw new Error('Users must be a positive integer.');
  }

  if (
    !Array.isArray(workload.hourly_traffic) ||
    workload.hourly_traffic.length !== TIME_CONSTANTS.hours_per_day
  ) {
    throw new Error(
      `hourly_traffic must contain exactly ${TIME_CONSTANTS.hours_per_day} hourly values.`
    );
  }

  const hourlyTraffic = workload.hourly_traffic.map((value) => {
    if (value === '' || value === null || value === undefined) {
      throw new Error('All 24 hourly traffic values must be valid numbers.');
    }
    const num = Number(value);
    if (!Number.isFinite(num) || num < 0) {
      throw new Error('Hourly traffic values must be non-negative numbers.');
    }
    return num;
  });

  const storageGB = Number(workload.storage_gb ?? 0);
  const dataOutGB = Number(workload.data_out_gb ?? 0);

  if (!Number.isFinite(storageGB) || storageGB < 0) {
    throw new Error('storage_gb must be a non-negative number.');
  }
  if (!Number.isFinite(dataOutGB) || dataOutGB < 0) {
    throw new Error('data_out_gb must be a non-negative number.');
  }

  return {
    users: rawUsers,
    hourlyTraffic,
    storageGB,
    dataOutGB
  };
}

/**
 * Bonus feature: Mixed plan (Reserved instances for base load + On-demand for peaks).
 * Automatically evaluates every VM size and every reserved instance count from 0 to peak
 * to find the lowest possible monthly compute cost.
 */
function calculateMixedPlan(hourlyTraffic, storageCost, transferCost) {
  const { hours_per_month, days_per_month } = TIME_CONSTANTS;
  const discountFactor = 1 - RATE_CARD.reserved_discount_rate;
  let best = null;

  for (const vm of RATE_CARD.vm_options) {
    const requiredPerHour = hourlyTraffic.map((rps) =>
      calculateRequiredInstances(rps, vm.capacity_rps)
    );
    const maxRequired = Math.max(...requiredPerHour);

    for (let reservedCount = 0; reservedCount <= maxRequired; reservedCount += 1) {
      const reservedMonthlyCompute =
        reservedCount * vm.price_per_hour * discountFactor * hours_per_month;

      let onDemandDailyCompute = 0;
      let peakOnDemandInstances = 0;

      for (const required of requiredPerHour) {
        const extra = Math.max(0, required - reservedCount);
        if (extra > peakOnDemandInstances) {
          peakOnDemandInstances = extra;
        }
        onDemandDailyCompute += extra * vm.price_per_hour;
      }

      const onDemandMonthlyCompute = onDemandDailyCompute * days_per_month;
      const totalCompute = reservedMonthlyCompute + onDemandMonthlyCompute;

      if (!best || totalCompute < best.compute) {
        best = {
          vm_size: vm.name,
          reserved_instances: reservedCount,
          peak_on_demand_instances: peakOnDemandInstances,
          discount_percent: RATE_CARD.reserved_discount_rate * 100,
          reserved_compute: Number(reservedMonthlyCompute.toFixed(2)),
          on_demand_compute: Number(onDemandMonthlyCompute.toFixed(2)),
          compute: Number(totalCompute.toFixed(2)),
          storage: Number(storageCost.toFixed(2)),
          data_transfer: Number(transferCost.toFixed(2)),
          total: Number((totalCompute + storageCost + transferCost).toFixed(2))
        };
      }
    }
  }

  return best;
}

/**
 * Bonus feature: Break-even analysis showing the month when on-premise
 * cumulative cost becomes less than or equal to cloud cumulative cost.
 */
function calculateBreakEven({
  comparisons,
  mixedPlan,
  storageCost,
  transferCost,
  peakTraffic
}) {
  const {
    one_time_cost,
    monthly_upkeep,
    capacity_rps
  } = RATE_CARD.on_premise;

  const effectiveSingleServerCap =
    capacity_rps * SYSTEM_PARAMETERS.target_utilization;
  const serversNeeded = Math.max(
    1,
    Math.ceil(peakTraffic / effectiveSingleServerCap)
  );

  // Single-server upfront cost matches the rate card directly.
  // When peak traffic exceeds 1 server's effective capacity, we also compute scaled hardware.
  const upfrontCost = one_time_cost * serversNeeded;
  const monthlyRecurringOnPrem =
    monthly_upkeep * serversNeeded + storageCost + transferCost;

  const cheapestCloudEntries = [
    { key: 'on_demand_iaas', label: 'On-demand IaaS', total: comparisons.on_demand_iaas.total },
    { key: 'reserved_iaas', label: 'Reserved IaaS', total: comparisons.reserved_iaas.total },
    { key: 'paas', label: 'PaaS', total: comparisons.paas.total },
    { key: 'mixed_plan', label: 'Mixed Plan (IaaS)', total: mixedPlan.total }
  ].sort((a, b) => a.total - b.total);

  const cheapestCloud = cheapestCloudEntries[0];

  const series = [];
  let breakEvenVsCheapestCloud = null;
  let breakEvenVsOnDemand = null;
  let breakEvenVsPaas = null;

  for (let month = 1; month <= BREAK_EVEN_HORIZON_MONTHS; month += 1) {
    const onPremCumulative = upfrontCost + monthlyRecurringOnPrem * month;
    const onDemandCumulative = comparisons.on_demand_iaas.total * month;
    const reservedCumulative = comparisons.reserved_iaas.total * month;
    const paasCumulative = comparisons.paas.total * month;
    const mixedCumulative = mixedPlan.total * month;
    const cheapestCloudCumulative = cheapestCloud.total * month;

    if (
      breakEvenVsCheapestCloud === null &&
      onPremCumulative <= cheapestCloudCumulative
    ) {
      breakEvenVsCheapestCloud = month;
    }
    if (
      breakEvenVsOnDemand === null &&
      onPremCumulative <= onDemandCumulative
    ) {
      breakEvenVsOnDemand = month;
    }
    if (breakEvenVsPaas === null && onPremCumulative <= paasCumulative) {
      breakEvenVsPaas = month;
    }

    series.push({
      month,
      on_premise: Number(onPremCumulative.toFixed(2)),
      on_demand_iaas: Number(onDemandCumulative.toFixed(2)),
      reserved_iaas: Number(reservedCumulative.toFixed(2)),
      paas: Number(paasCumulative.toFixed(2)),
      mixed_plan: Number(mixedCumulative.toFixed(2))
    });
  }

  return {
    horizon_months: BREAK_EVEN_HORIZON_MONTHS,
    servers_needed: serversNeeded,
    upfront_cost: upfrontCost,
    monthly_recurring_on_premise: Number(monthlyRecurringOnPrem.toFixed(2)),
    compared_cloud_option: cheapestCloud.label,
    compared_cloud_monthly_cost: cheapestCloud.total,
    break_even_month: breakEvenVsCheapestCloud,
    break_even_month_vs_on_demand: breakEvenVsOnDemand,
    break_even_month_vs_paas: breakEvenVsPaas,
    series
  };
}

function calculateCosts(workload) {
  const { users, hourlyTraffic, storageGB, dataOutGB } =
    normalizeWorkload(workload);

  const { days_per_month, hours_per_month } = TIME_CONSTANTS;
  const discountFactor = 1 - RATE_CARD.reserved_discount_rate;
  const peakTraffic = Math.max(...hourlyTraffic);

  // Shared monthly costs (shown separately from compute)
  const storageCost = storageGB * RATE_CARD.storage_per_gb_month;
  const transferCost = dataOutGB * RATE_CARD.data_transfer_out_per_gb;
  const additionalCost = storageCost + transferCost;

  // 1. On-demand IaaS (pick cheapest VM size each hour)
  let onDemandCompute = 0;
  const hourlyIaasPlan = hourlyTraffic.map((requests, hour) => {
    const options = RATE_CARD.vm_options.map((vm) => {
      const instances = calculateRequiredInstances(requests, vm.capacity_rps);
      return {
        vm: vm.name,
        instances,
        hourlyCost: instances * vm.price_per_hour
      };
    });

    const cheapest = options.reduce((best, current) =>
      current.hourlyCost < best.hourlyCost ? current : best
    );

    onDemandCompute += cheapest.hourlyCost;
    return { hour, ...cheapest };
  });
  onDemandCompute *= days_per_month;

  // 2. Reserved IaaS (40% off, charged for all 720 hours of the month)
  const reservedOptions = RATE_CARD.vm_options.map((vm) => {
    const instances = calculateRequiredInstances(peakTraffic, vm.capacity_rps);
    const monthlyCompute =
      instances * vm.price_per_hour * discountFactor * hours_per_month;

    return {
      vm: vm.name,
      instances,
      monthlyCompute
    };
  });

  const reserved = reservedOptions.reduce((best, current) =>
    current.monthlyCompute < best.monthlyCompute ? current : best
  );

  // 3. PaaS (scales one instance at a time)
  let paasCompute = 0;
  hourlyTraffic.forEach((requests) => {
    const instances = calculateRequiredInstances(
      requests,
      RATE_CARD.paas.capacity_rps
    );
    paasCompute += instances * RATE_CARD.paas.price_per_hour;
  });
  paasCompute *= days_per_month;

  // 4. SaaS (per user per month, unlimited capacity)
  const saasCompute = users * RATE_CARD.saas.price_per_user_per_month;

  // 5. On-premise (= VM Large, amortized over 36 months + upkeep)
  const serverAmortization =
    RATE_CARD.on_premise.one_time_cost / RATE_CARD.on_premise.amortization_months;
  const onPremiseCompute =
    serverAmortization + RATE_CARD.on_premise.monthly_upkeep;
  const onPremiseCapacity =
    RATE_CARD.on_premise.capacity_rps * SYSTEM_PARAMETERS.target_utilization;
  const onPremiseExceeded = peakTraffic > onPremiseCapacity;
  const onPremiseServersNeeded = Math.max(
    1,
    Math.ceil(peakTraffic / onPremiseCapacity)
  );

  function makeBreakdown(compute) {
    return {
      compute: Number(compute.toFixed(2)),
      storage: Number(storageCost.toFixed(2)),
      data_transfer: Number(transferCost.toFixed(2)),
      total: Number((compute + additionalCost).toFixed(2))
    };
  }

  const comparisons = {
    on_demand_iaas: {
      ...makeBreakdown(onDemandCompute)
    },
    reserved_iaas: {
      vm_size: reserved.vm,
      instances: reserved.instances,
      discount_percent: RATE_CARD.reserved_discount_rate * 100,
      ...makeBreakdown(reserved.monthlyCompute)
    },
    paas: {
      ...makeBreakdown(paasCompute)
    },
    saas: {
      users,
      price_per_user: RATE_CARD.saas.price_per_user_per_month,
      unlimited_capacity: true,
      ...makeBreakdown(saasCompute)
    },
    on_premise: {
      server_amortization: Number(serverAmortization.toFixed(2)),
      power_and_upkeep: RATE_CARD.on_premise.monthly_upkeep,
      capacity_rps: RATE_CARD.on_premise.capacity_rps,
      effective_capacity_rps: onPremiseCapacity,
      capacity_exceeded: onPremiseExceeded,
      servers_needed: onPremiseServersNeeded,
      ...makeBreakdown(onPremiseCompute)
    }
  };

  // Bonus 1: Optimal Mixed Plan (Reserved base + On-demand peaks)
  const mixedPlan = calculateMixedPlan(hourlyTraffic, storageCost, transferCost);
  const bestPureIaasTotal = Math.min(
    comparisons.on_demand_iaas.total,
    comparisons.reserved_iaas.total
  );
  mixedPlan.savings_vs_best_pure_iaas = Number(
    (bestPureIaasTotal - mixedPlan.total).toFixed(2)
  );

  // Bonus 2: Break-even chart data (On-premise vs Cloud over 60 months)
  const breakEven = calculateBreakEven({
    comparisons,
    mixedPlan,
    storageCost,
    transferCost,
    peakTraffic
  });

  return {
    currency: RATE_CARD.currency,
    billing_period: `${days_per_month} days (${hours_per_month} hours)`,
    system_parameters: { ...SYSTEM_PARAMETERS },
    usage: {
      users,
      storage_gb: storageGB,
      data_out_gb: dataOutGB
    },
    peak_traffic_rps: peakTraffic,
    comparisons,
    mixed_plan: mixedPlan,
    break_even: breakEven,
    hourly_iaas_plan: hourlyIaasPlan
  };
}

module.exports = calculateCosts;
