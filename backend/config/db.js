const { Pool } = require('pg');
require('dotenv').config();

const connectionString = process.env.DATABASE_URL || '';
const needsSsl =
  connectionString.includes('neon.tech') ||
  connectionString.includes('supabase.') ||
  connectionString.includes('sslmode=require') ||
  process.env.PGSSLMODE === 'require';

const pool = new Pool({
  connectionString: connectionString || undefined,
  ssl: needsSsl ? { rejectUnauthorized: false } : undefined
});

pool.on('error', (err) => {
  console.error('Unexpected database error:', err.message);
});

module.exports = pool;
