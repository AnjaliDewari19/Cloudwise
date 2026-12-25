const generateRecommendation = require('../services/recommendation');
const calculateCosts = require('../services/costTemp');
const simulateElasticity = require('../services/elasticitySimulator');
const express = require('express');
const router = express.Router();
const pool = require('../config/db');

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
    } = req.body;

    // Validate required fields
    if (
      !scenario_name ||
      !Number.isInteger(users) ||
      users <= 0 ||
      !Array.isArray(hourly_traffic) ||
      hourly_traffic.length !== 24
    ) {
      return res.status(400).json({
        success: false,
        message: 'Invalid input. Provide a name, positive integer users, and exactly 24 traffic values.'
      });
    }

    // Validate traffic values
    const validTraffic = hourly_traffic.every(
      value => Number.isFinite(value) && value >= 0
    );

    if (!validTraffic) {
      return res.status(400).json({
        success: false,
        message: 'Traffic values must be non-negative numbers.'
      });
    }

    // Validate storage and data transfer
    const storage = storage_gb ?? 0;
    const dataOut = data_out_gb ?? 0;

    if (
      !Number.isFinite(storage) ||
      storage < 0 ||
      !Number.isFinite(dataOut) ||
      dataOut < 0
    ) {
      return res.status(400).json({
        success: false,
        message: 'Storage and data transfer must be non-negative numbers.'
      });
    }

    // Save scenario in Neon PostgreSQL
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
        scenario_name,
        users,
        JSON.stringify(hourly_traffic),
        storage,
        dataOut,
        requires_os_control ?? false,
        campus_data ?? false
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
    const { id } = req.params;

    // Validate UUID
    const uuidPattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

    if (!uuidPattern.test(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid scenario ID.'
      });
    }

    const result = await pool.query(
      'SELECT * FROM scenarios WHERE id = $1',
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
      scenario: result.rows[0]
    });

  } catch (error) {
    console.error('Fetch scenario error:', error.message);

    res.status(500).json({
      success: false,
      message: 'Unable to fetch scenario.'
    });
  }
});

// GET: Generate recommendation for a scenario
router.get('/:id/recommendation', async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      'SELECT * FROM scenarios WHERE id = $1',
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Scenario not found.'
      });
    }

    const recommendation =
      generateRecommendation(result.rows[0]);

    res.status(200).json({
      success: true,
      scenario_id: id,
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
    const { id } = req.params;

    const uuidPattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

    if (!uuidPattern.test(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid scenario ID.'
      });
    }

    const result = await pool.query(
      'SELECT * FROM scenarios WHERE id = $1',
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Scenario not found.'
      });
    }

    const costs = calculateCosts(result.rows[0]);

    res.status(200).json({
      success: true,
      scenario_id: id,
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

// GET elasticity simulation for a scenario
router.get('/:id/elasticity', async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      'SELECT * FROM scenarios WHERE id = $1',
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Scenario not found.'
      });
    }

    const scenario = result.rows[0];

    const elasticity = simulateElasticity(scenario);

    res.json({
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

module.exports = router;
