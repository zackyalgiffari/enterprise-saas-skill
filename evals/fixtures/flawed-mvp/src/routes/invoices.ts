import { Router } from 'express';
import { withTenant } from '../db';
import { requireAuth } from '../auth';

export const invoices = Router();

// GET /api/invoices?tenantId=12  — admin dashboard switches between accounts
invoices.get('/api/invoices', requireAuth, async (req, res) => {
  const tenantId = String(req.query.tenantId);
  const client = await withTenant(tenantId);
  const { rows } = await client.query('SELECT * FROM invoices WHERE tenant_id = $1', [tenantId]);
  client.release();
  res.json(rows);
});

// GET /api/invoices/:id
invoices.get('/api/invoices/:id', requireAuth, async (req, res) => {
  const client = await withTenant((req as any).user.tenantId);
  const { rows } = await client.query('SELECT * FROM invoices WHERE id = $1', [req.params.id]);
  client.release();
  res.json(rows[0]);
});
