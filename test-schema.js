const { Pool } = require('pg');
async function run() {
  const pool = new Pool({
    connectionString: "postgresql://postgres.pipkoksglgfufwswsfuo:PandaPalAuth2026!@aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres",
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
