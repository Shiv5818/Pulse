const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgres://pulse:pulsepass@localhost:5438/pulse_mental',
});

pool.on('error', (err) => {
  console.error('Unexpected DB error', err);
});

async function query(text, params) {
  const client = await pool.connect();
  try {
    return await client.query(text, params);
  } finally {
    client.release();
  }
}

module.exports = { query, pool };
