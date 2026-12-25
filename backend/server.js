const express = require('express');
const cors = require('cors');
require('dotenv').config();

const pool = require('./config/db');

const app = express();

const scenariosRoutes = require('./routes/scenarios');
const calculateCosts = require('./services/costTemp');
const generateRecommendation = require('./services/recommendation');
const simulateElasticity = require('./services/elasticitySimulator');

app.use(cors());
app.use(express.json());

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
    commit: process.env.COMMIT_SHA || 'local'
  });
});

// Basic test route
app.get('/', (req, res) => {
  res.send('CloudWise Backend is running!');
});

// Test Neon database connection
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
    res.status(400).json({ success: false, message: error.message });
  }
});

app.use('/api/scenarios', scenariosRoutes);

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`CloudWise server running on port ${PORT}`);
});
