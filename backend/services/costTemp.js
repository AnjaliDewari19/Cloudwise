const TARGET_UTILIZATION = 0.70;
const HOURS_PER_DAY = 24;
const DAYS_PER_MONTH = 30;
const HOURS_PER_MONTH = 720;

const VM_OPTIONS = [
  { name: 'Small', capacity: 100, price: 4 },
  { name: 'Medium', capacity: 200, price: 8 },
  { name: 'Large', capacity: 400, price: 16 }
];

const PAAS_CAPACITY = 150;
const PAAS_PRICE = 6;
const SAAS_PRICE_PER_USER = 150;

const STORAGE_PRICE = 2;
const DATA_TRANSFER_PRICE = 5;

const ON_PREMISE_MONTHLY_COST =
  (240000 / 36) + 3000;

function getInstances(requests, capacity) {
  return Math.max(
    1,
    Math.ceil(requests / (capacity * TARGET_UTILIZATION))
  );
}

function calculateCosts(workload) {
  const {
  users,
  hourly_traffic,
  storage_gb = 0,
  data_out_gb = 0
} = workload;

const storageGB = Number(storage_gb);
const dataOutGB = Number(data_out_gb);

  if (
    !Number.isInteger(users) ||
    users <= 0 ||
    !Array.isArray(hourly_traffic) ||
    hourly_traffic.length !== HOURS_PER_DAY ||
    !hourly_traffic.every(
      value => Number.isFinite(value) && value >= 0
    ) ||
    !Number.isFinite(storageGB) || storageGB < 0 ||
    !Number.isFinite(dataOutGB) || dataOutGB < 0
  ) {
    throw new Error('Invalid workload data.');
  }

  const peakTraffic = Math.max(...hourly_traffic);

  // Shared monthly costs
  const storageCost = storageGB * STORAGE_PRICE;
  const transferCost = dataOutGB * DATA_TRANSFER_PRICE;
  const additionalCost = storageCost + transferCost;

  // 1. On-demand IaaS
  let onDemandCompute = 0;

  hourly_traffic.forEach(requests => {
    const options = VM_OPTIONS.map(vm => {
      const instances = getInstances(
        requests,
        vm.capacity
      );

      return {
        vm: vm.name,
        instances,
        hourlyCost: instances * vm.price
      };
    });

    const cheapest = options.reduce(
      (best, current) =>
        current.hourlyCost < best.hourlyCost
          ? current
          : best
    );

    onDemandCompute += cheapest.hourlyCost;
  });

  onDemandCompute *= DAYS_PER_MONTH;

  // 2. Reserved IaaS
  const reservedOptions = VM_OPTIONS.map(vm => {
    const instances = getInstances(
      peakTraffic,
      vm.capacity
    );

    const monthlyCompute =
      instances *
      vm.price *
      (1 - 0.40) *
      HOURS_PER_MONTH;

    return {
      vm: vm.name,
      instances,
      monthlyCompute
    };
  });

  const reserved = reservedOptions.reduce(
    (best, current) =>
      current.monthlyCompute < best.monthlyCompute
        ? current
        : best
  );

  // 3. PaaS
  let paasCompute = 0;

  hourly_traffic.forEach(requests => {
    const instances = getInstances(
      requests,
      PAAS_CAPACITY
    );

    paasCompute += instances * PAAS_PRICE;
  });

  paasCompute *= DAYS_PER_MONTH;

  // 4. SaaS
  const saasCompute = users * SAAS_PRICE_PER_USER;

  // 5. On-premise
  const onPremiseCompute = ON_PREMISE_MONTHLY_COST;

  const onPremiseCapacity =
    400 * TARGET_UTILIZATION;

  const onPremiseExceeded =
    peakTraffic > onPremiseCapacity;

  function makeBreakdown(compute) {
    return {
      compute: Number(compute.toFixed(2)),
      storage: Number(storageCost.toFixed(2)),
      data_transfer: Number(transferCost.toFixed(2)),
      total: Number(
        (compute + additionalCost).toFixed(2)
      )
    };
  }

  return {
    currency: 'INR',
    billing_period: '30 days (720 hours)',

    system_parameters: {
      target_utilization: TARGET_UTILIZATION,
      minimum_instances: 1,
      scale_up_delay_hours: 1
    },

    peak_traffic_rps: peakTraffic,

    comparisons: {
      on_demand_iaas: {
        ...makeBreakdown(onDemandCompute)
      },

      reserved_iaas: {
        vm_size: reserved.vm,
        instances: reserved.instances,
        discount_percent: 40,
        ...makeBreakdown(reserved.monthlyCompute)
      },

      paas: {
        ...makeBreakdown(paasCompute)
      },

      saas: {
        users,
        price_per_user: SAAS_PRICE_PER_USER,
        unlimited_capacity: true,
        ...makeBreakdown(saasCompute)
      },

      on_premise: {
        server_amortization: Number(
          (240000 / 36).toFixed(2)
        ),
        power_and_upkeep: 3000,
        capacity_rps: 400,
        effective_capacity_rps: onPremiseCapacity,
        capacity_exceeded: onPremiseExceeded,
        ...makeBreakdown(onPremiseCompute)
      }
    }
  };
}

module.exports = calculateCosts;
