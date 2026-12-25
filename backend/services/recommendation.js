
function generateRecommendation(workload) {
  const {
    users,
    requires_os_control,
    campus_data
  } = workload;

  // Service model recommendation
  let serviceModel;
  let serviceReason;

  if (requires_os_control) {
    serviceModel = 'IaaS';
    serviceReason =
      'IaaS is recommended because the workload requires OS-level control.';
  } else {
    serviceModel = 'PaaS';
    serviceReason =
      'PaaS is recommended because OS-level control is not required and it simplifies application management.';
  }

  // Deployment model recommendation
  let deploymentModel;
  let deploymentReason;

  if (campus_data) {
    deploymentModel = 'Private';
    deploymentReason =
      'Private cloud is recommended because the workload contains data that must stay on campus.';
  } else {
    deploymentModel = 'Public';
    deploymentReason =
      'Public cloud is recommended because no campus data restriction was specified.';
  }

  return {
    service_model: serviceModel,
    service_reason: serviceReason,
    deployment_model: deploymentModel,
    deployment_reason: deploymentReason,
    users
  };
}

module.exports = generateRecommendation;
