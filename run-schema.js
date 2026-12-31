require('dotenv').config();
const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error('DATABASE_URL is not set (put it in .env). Refusing to run.');
  process.exit(1);
}
const { Pool } = require('pg');
const fs = require('fs');

async function run() {
  const pool = new Pool({
    connectionString: DATABASE_URL,
    ssl: { rejectUnauthorized: false }
  });
  
  try {
    const sql = fs.readFileSync('../AI_Calendar/supabase_schema.sql', 'utf8');
    await pool.query(sql);
    console.log("✅ Schema created successfully");
  } catch (err) {
    console.error("❌ Error running schema:", err);
  } finally {
    pool.end();
  }
}
run();
