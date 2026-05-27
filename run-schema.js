const { Pool } = require('pg');
const fs = require('fs');

async function run() {
  const pool = new Pool({
    connectionString: "postgresql://postgres.pipkoksglgfufwswsfuo:PandaPalAuth2026!@aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres",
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
