
const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();

app.use(cors());
app.use(express.json());

// Health check route required by the hackathon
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

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`CloudWise server running on port ${PORT}`);
});
