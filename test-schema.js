require('dotenv').config();
const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error('DATABASE_URL is not set (put it in .env). Refusing to run.');
  process.exit(1);
}
const { Pool } = require('pg');
async function run() {
  const pool = new Pool({
    connectionString: DATABASE_URL,
    ssl: { rejectUnauthorized: false }
  });
  const res = await pool.query(`
    SELECT table_name 
    FROM information_schema.tables 
    WHERE table_schema = 'public' 
    AND table_name IN ('projects', 'meetings', 'tasks', 'subtasks', 'llm_chunks', 'chat_messages');
  `);
  console.log(res.rows);
  pool.end();
}
run();
