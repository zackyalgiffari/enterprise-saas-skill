import { Pool } from 'pg';

export const pool = new Pool({ connectionString: process.env.DATABASE_URL });

// Sets the tenant for RLS. Called once per request.
export async function withTenant(tenantId: string) {
  const client = await pool.connect();
  await client.query("SET app.tenant_id = '" + tenantId + "'");
  return client;
}
