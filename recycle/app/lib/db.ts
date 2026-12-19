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

/**
 * Transaction sur UNE connexion du pool. `sql.query('BEGIN')` passe par une connexion
 * quelconque du pool : les requêtes suivantes ne sont donc pas dans la transaction.
 * Toujours terminer par commit() ou rollback(), qui rendent la connexion au pool.
 */
export async function ouvrirTransaction() {
  const client = await pool.connect();
  let liberee = false;
  const liberer = () => { if (!liberee) { liberee = true; client.release(); } };
  try {
    await client.query('BEGIN');
  } catch (e) {
    liberer();
    throw e;
  }
  const tx = async (strings: TemplateStringsArray, ...values: any[]) => {
    const query = strings.reduce((acc, str, i) => acc + str + (i < values.length ? `$${i + 1}` : ''), '');
    const result = await client.query(query, values);
    return { rows: result.rows };
  };
  return Object.assign(tx, {
    query: async (query: string, values?: any[]) => ({ rows: (await client.query(query, values)).rows }),
    commit: async () => { try { await client.query('COMMIT'); } finally { liberer(); } },
    rollback: async () => { try { await client.query('ROLLBACK'); } catch { /* connexion déjà cassée */ } finally { liberer(); } },
  });
}
