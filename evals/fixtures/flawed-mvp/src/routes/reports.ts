import { Router } from 'express';
import { pool } from '../db';
import { requireAuth } from '../auth';
import { getDashboard } from '../cache';

export const reports = Router();

reports.get('/api/reports/:reportId', requireAuth, async (req, res) => {
  const { tenantId } = (req as any).user;
  const org = (await pool.query('SELECT plan FROM orgs WHERE id = $1', [tenantId])).rows[0];
  if (org.plan !== 'pro') return res.status(402).json({ success: false, error: 'Upgrade to Pro' });
  const data = await getDashboard(req.params.reportId, async () =>
    (await pool.query('SELECT status, count(*) FROM invoices WHERE tenant_id = $1 GROUP BY status', [tenantId])).rows);
  res.json(data);
});
