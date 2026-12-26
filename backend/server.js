const express = require('express');
const cors = require('cors');
const { execSync } = require('child_process');
require('dotenv').config();

const pool = require('./config/db');
const { SYSTEM_PARAMETERS, TIME_CONSTANTS, RATE_CARD } = require('./config/cloudConfig');

const scenariosRoutes = require('./routes/scenarios');
const calculateCosts = require('./services/costTemp');
const generateRecommendation = require('./services/recommendation');
const simulateElasticity = require('./services/elasticitySimulator');

const app = express();

function resolveCommitSha() {
  const envCommit =
    process.env.COMMIT_SHA ||
    process.env.RENDER_GIT_COMMIT ||
    process.env.VERCEL_GIT_COMMIT_SHA;
  if (envCommit) {
    return envCommit.slice(0, 7);
  }
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
  } catch {
    return 'local';
  }
}

const COMMIT_SHA = resolveCommitSha();

app.use(cors());
app.use(express.json({ limit: '256kb' }));

// Log every incoming request in the terminal
app.use((req, res, next) => {
  console.log(`${new Date().toLocaleString()} | ${req.method} ${req.originalUrl}`);
  next();
});

// Required hackathon health check
app.get('/health', (req, res) => {
  res.status(200).json({
    roll_no: process.env.ROLL_NO || 'ADD_YOUR_ROLL_NUMBER',
    problem: 2,
    commit: COMMIT_SHA
  });
});

// Basic root route
app.get('/', (req, res) => {
  res.json({
    service: 'CloudWise Backend API',
    status: 'running',
    problem: 2,
    endpoints: [
      'GET /health',
      'GET /api/config',
      'GET /api/db-test',
      'POST /api/estimate',
      'GET /api/scenarios',
      'POST /api/scenarios',
      'GET /api/scenarios/:id',
      'GET /api/scenarios/:id/analysis',
      'GET /api/scenarios/:id/cost',
      'GET /api/scenarios/:id/elasticity',
      'GET /api/scenarios/:id/recommendation',
      'DELETE /api/scenarios/:id'
    ]
  });
});

// Expose system parameters and rate card directly from single config file
app.get('/api/config', (req, res) => {
  res.status(200).json({
    success: true,
    system_parameters: SYSTEM_PARAMETERS,
    time_constants: TIME_CONSTANTS,
    rate_card: RATE_CARD
  });
});

// Test PostgreSQL connection
app.get('/api/db-test', async (req, res) => {
  try {
    const result = await pool.query('SELECT NOW() AS current_time');
    res.status(200).json({
      success: true,
      message: 'Neon PostgreSQL connected successfully!',
      database_time: result.rows[0].current_time
    });
  } catch (error) {
    console.error('Database error:', error.message);
    res.status(500).json({
      success: false,
      message: 'Database connection failed'
    });
  }
});

// Stateless estimate endpoint required by the CloudWise specification.
app.post('/api/estimate', (req, res) => {
  try {
    const workload = req.body || {};
    const costs = calculateCosts(workload);
    const recommendation = generateRecommendation(workload);
    const elasticity = simulateElasticity(workload);

    res.status(200).json({
      success: true,
      recommendation,
      costs,
      elasticity
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message || 'Invalid workload payload.'
    });
  }
});

app.use('/api/scenarios', scenariosRoutes);

// 404 handler for unknown API routes
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`
  });
});

// Global error handler (including invalid JSON bodies)
app.use((err, req, res, next) => {
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({
      success: false,
      message: 'Invalid JSON request body.'
    });
  }
  console.error('Unhandled error:', err?.message || err);
  res.status(500).json({
    success: false,
    message: 'Internal server error.'
  });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, "0.0.0.0", () => {
  console.log(`CloudWise server running on port ${PORT} (commit ${COMMIT_SHA})`);
  console.log(`Server running on port ${PORT}`);
});

