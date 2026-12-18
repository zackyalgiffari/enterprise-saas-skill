import { Router } from 'express';
import crypto from 'crypto';
import { pool } from '../db';

export const webhooks = Router();

webhooks.post('/webhooks/stripe', async (req, res) => {
  const expected = crypto.createHmac('sha256', process.env.STRIPE_WEBHOOK_SECRET!)
    .update(JSON.stringify(req.body)).digest('hex');
  if (req.headers['stripe-signature'] !== expected) return res.status(400).end();
  if (req.body.type === 'invoice.paid') {
    await pool.query("UPDATE invoices SET status = 'paid' WHERE id = $1", [req.body.data.object.metadata.invoiceId]);
  }
  res.json({ received: true });
});
