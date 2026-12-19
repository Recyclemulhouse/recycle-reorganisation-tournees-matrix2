import { Pool } from 'pg';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: false,
});

export const sql = async (strings: TemplateStringsArray, ...values: any[]) => {
  const query = strings.reduce((acc, str, i) => acc + str + (values[i] !== undefined ? `$${i + 1}` : ''), '');
  const result = await pool.query(query, values);
  return { rows: result.rows };
};

sql.query = async (query: string, values?: any[]) => {
  const result = await pool.query(query, values);
  return { rows: result.rows };
};

export default pool;
