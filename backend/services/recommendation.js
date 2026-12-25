function generateRecommendation(workload) {
  const requiresOS = Boolean(workload.requires_os_control);
  const campusData = Boolean(workload.campus_data);

  const service = requiresOS
    ? {
        service_model: 'IaaS',
        service_reason: 'IaaS is recommended because the workload requires OS-level control. The user can manage the operating system and virtual-machine environment.'
      }
    : {
        service_model: 'PaaS',
        service_reason: 'PaaS is recommended because OS-level control is not required. The managed platform reduces infrastructure administration.'
      };

  const deployment = campusData
    ? {
        deployment_model: 'Private',
        deployment_reason: 'Private cloud is recommended because the workload data must remain on campus.'
      }
    : {
        deployment_model: 'Public',
        deployment_reason: 'Public cloud is recommended because no campus-only data restriction was specified.'
      };

  return {
    ...service,
    ...deployment,
    users: Number(workload.users),
    decision_rules: [
      'If OS-level control is required, recommend IaaS; otherwise recommend PaaS.',
      'If data must stay on campus, recommend Private cloud; otherwise recommend Public cloud.',
      'SaaS remains available as a per-user cost-comparison option; the current input form does not claim it is the best-fit service model.',
      'Hybrid and Community are valid deployment alternatives when a workload has mixed data-location needs or shared governance requirements; those requirements are not currently collected by the form.'
    ],
    alternatives: {
      service_models: ['IaaS', 'PaaS', 'SaaS'],
      deployment_models: ['Public', 'Private', 'Hybrid', 'Community']
    }
  };
}

module.exports = generateRecommendation;
