/**
 * CloudWise — Single Source of Truth for System Parameters & ABES Cloud Rate Card
 *
 * Official Cloud Hackathon 2026 (Problem 2) values.
 * Change parameters here to update cost calculations, elasticity simulations,
 * recommendations, and API metadata across the entire backend.
 */

const SYSTEM_PARAMETERS = {
  target_utilization: 0.70, // 70% per instance
  minimum_instances: 1, // 1 instance at every hour
  scale_up_delay_hours: 1 // A new instance serves traffic only from the next hour
};

const TIME_CONSTANTS = {
  hours_per_day: 24,
  days_per_month: 30,
  hours_per_month: 720
};

const RATE_CARD = {
  currency: 'INR',
  vm_options: [
    { name: 'Small', vcpu: 2, ram_gb: 4, capacity_rps: 100, price_per_hour: 4 },
    { name: 'Medium', vcpu: 4, ram_gb: 8, capacity_rps: 200, price_per_hour: 8 },
    { name: 'Large', vcpu: 8, ram_gb: 16, capacity_rps: 400, price_per_hour: 16 }
  ],
  reserved_discount_rate: 0.40, // 40% off, charged for all 720 hours of the month
  paas: {
    capacity_rps: 150,
    price_per_hour: 6
  },
  saas: {
    price_per_user_per_month: 150,
    unlimited_capacity: true
  },
  on_premise: {
    one_time_cost: 240000, // ₹2,40,000 one-time
    amortization_months: 36, // over 36 months
    monthly_upkeep: 3000, // ₹3,000/month for power and upkeep
    capacity_rps: 400 // equivalent to VM Large
  },
  storage_per_gb_month: 2, // ₹2 per GB-month
  data_transfer_out_per_gb: 5 // ₹5 per GB
};

/**
 * Helper: instances required for a given RPS and instance capacity.
 * Formula: ceiling(requests per second / (capacity * target_utilization)), min 1.
 */
function calculateRequiredInstances(requestsPerSecond, instanceCapacityRps) {
  const effectiveCapacity = instanceCapacityRps * SYSTEM_PARAMETERS.target_utilization;
  return Math.max(
    SYSTEM_PARAMETERS.minimum_instances,
    Math.ceil(requestsPerSecond / effectiveCapacity)
  );
}

module.exports = {
  SYSTEM_PARAMETERS,
  TIME_CONSTANTS,
  RATE_CARD,
  calculateRequiredInstances
};
