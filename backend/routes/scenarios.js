const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const { TIME_CONSTANTS } = require('../config/cloudConfig');
const generateRecommendation = require('../services/recommendation');
const calculateCosts = require('../services/costTemp');
const simulateElasticity = require('../services/elasticitySimulator');

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isValidUuid(id) {
  return UUID_PATTERN.test(String(id || ''));
}

async function fetchScenarioById(id, res) {
  if (!isValidUuid(id)) {
    res.status(400).json({
      success: false,
      message: 'Invalid scenario ID format.'
    });
    return null;
  }

  const result = await pool.query('SELECT * FROM scenarios WHERE id = $1', [id]);
  if (result.rows.length === 0) {
    res.status(404).json({
      success: false,
      message: 'Scenario not found.'
    });
    return null;
  }

  return result.rows[0];
}

// POST: Save a new workload scenario
router.post('/', async (req, res) => {
  try {
    const {
      scenario_name,
      users,
      hourly_traffic,
      storage_gb,
      data_out_gb,
      requires_os_control,
      campus_data
    } = req.body || {};

    const cleanName = typeof scenario_name === 'string' ? scenario_name.trim() : '';
    const parsedUsers = Number(users);

    if (
      !cleanName ||
      cleanName.length > 100 ||
      !Number.isInteger(parsedUsers) ||
      parsedUsers <= 0 ||
      !Array.isArray(hourly_traffic) ||
      hourly_traffic.length !== TIME_CONSTANTS.hours_per_day
    ) {
      return res.status(400).json({
        success: false,
        message:
          'Invalid input. Provide a name (1–100 chars), positive integer users, and exactly 24 traffic values.'
      });
    }

    const parsedTraffic = hourly_traffic.map((v) =>
      v === '' || v === null || v === undefined ? NaN : Number(v)
    );
    if (!parsedTraffic.every((value) => Number.isFinite(value) && value >= 0)) {
      return res.status(400).json({
        success: false,
        message: 'Traffic values must be non-negative numbers.'
      });
    }

    const storage = Number(storage_gb ?? 0);
    const dataOut = Number(data_out_gb ?? 0);

    if (!Number.isFinite(storage) || storage < 0 || !Number.isFinite(dataOut) || dataOut < 0) {
      return res.status(400).json({
        success: false,
        message: 'Storage and data transfer must be non-negative numbers.'
      });
    }

    const result = await pool.query(
      `INSERT INTO scenarios
      (
        scenario_name,
        users,
        hourly_traffic,
        storage_gb,
        data_out_gb,
        requires_os_control,
        campus_data
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *`,
      [
        cleanName,
        parsedUsers,
        JSON.stringify(parsedTraffic),
        storage,
        dataOut,
        Boolean(requires_os_control),
        Boolean(campus_data)
      ]
    );

    res.status(201).json({
      success: true,
      message: 'Scenario saved successfully!',
      scenario: result.rows[0]
    });
  } catch (error) {
    console.error('Save scenario error:', error.message);
    res.status(500).json({
      success: false,
      message: 'Unable to save scenario.'
    });
  }
});

// GET: Retrieve all saved scenarios
router.get('/', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM scenarios ORDER BY created_at DESC'
    );
    res.status(200).json({
      success: true,
      total: result.rows.length,
      scenarios: result.rows
    });
  } catch (error) {
    console.error('Fetch scenarios error:', error.message);
    res.status(500).json({
      success: false,
      message: 'Unable to fetch scenarios.'
    });
  }
});

// GET: Retrieve one scenario by ID
router.get('/:id', async (req, res) => {
  try {
    const scenario = await fetchScenarioById(req.params.id, res);
    if (!scenario) return;

    res.status(200).json({
      success: true,
      scenario
    });
  } catch (error) {
    console.error('Fetch scenario error:', error.message);
    res.status(500).json({
      success: false,
      message: 'Unable to fetch scenario.'
    });
  }
});

// GET: Full combined analysis for a scenario (single round-trip)
router.get('/:id/analysis', async (req, res) => {
  try {
    const scenario = await fetchScenarioById(req.params.id, res);
    if (!scenario) return;

    const costs = calculateCosts(scenario);
    const recommendation = generateRecommendation(scenario);
    const elasticity = simulateElasticity(scenario);

    res.status(200).json({
      success: true,
      scenario,
      recommendation,
      costs,
      elasticity
    });
  } catch (error) {
    console.error('Analysis error:', error.message);
    res.status(400).json({
      success: false,
      message: error.message || 'Unable to compute scenario analysis.'
    });
  }
});

// GET: Generate recommendation for a scenario
router.get('/:id/recommendation', async (req, res) => {
  try {
    const scenario = await fetchScenarioById(req.params.id, res);
    if (!scenario) return;

    const recommendation = generateRecommendation(scenario);
    res.status(200).json({
      success: true,
      scenario_id: scenario.id,
      recommendation
    });
  } catch (error) {
    console.error('Recommendation error:', error.message);
    res.status(500).json({
      success: false,
      message: 'Unable to generate recommendation.'
    });
  }
});

// GET: Calculate monthly costs for a scenario
router.get('/:id/cost', async (req, res) => {
  try {
    const scenario = await fetchScenarioById(req.params.id, res);
    if (!scenario) return;

    const costs = calculateCosts(scenario);
    res.status(200).json({
      success: true,
      scenario_id: scenario.id,
      costs
    });
  } catch (error) {
    console.error('Cost calculation error:', error.message);
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
});

// GET: Elasticity simulation for a scenario
router.get('/:id/elasticity', async (req, res) => {
  try {
    const scenario = await fetchScenarioById(req.params.id, res);
    if (!scenario) return;

    const elasticity = simulateElasticity(scenario);
    res.status(200).json({
      success: true,
      scenario_id: scenario.id,
      elasticity
    });
  } catch (error) {
    console.error('Elasticity simulation error:', error.message);
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
});

// DELETE: Remove a scenario by ID
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidUuid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid scenario ID format.'
      });
    }

    const result = await pool.query(
      'DELETE FROM scenarios WHERE id = $1 RETURNING id',
      [id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Scenario not found.'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Scenario deleted successfully.',
      deleted_id: id
    });
  } catch (error) {
    console.error('Delete scenario error:', error.message);
    res.status(500).json({
      success: false,
      message: 'Unable to delete scenario.'
    });
  }
});

module.exports = router;
