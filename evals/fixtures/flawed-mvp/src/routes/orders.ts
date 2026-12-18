import { Router } from 'express';
import { pool } from '../db';
import { publish } from '../queue';
import { requireAuth } from '../auth';

export const orders = Router();

orders.post('/api/orders', requireAuth, async (req, res) => {
  const { tenantId } = (req as any).user;
  const { rows } = await pool.query(
    'INSERT INTO orders (tenant_id, total) VALUES ($1, $2) RETURNING *', [tenantId, req.body.total]);
  await publish('order.created', rows[0]);   // notify billing + email services
  res.status(201).json(rows[0]);
});
