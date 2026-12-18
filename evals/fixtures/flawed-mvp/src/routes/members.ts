import { Router } from 'express';
import { pool } from '../db';
import { requireAuth } from '../auth';

export const members = Router();

// Change a member's role. Only admins see this button in the UI.
members.post('/api/members/:userId/role', requireAuth, async (req, res) => {
  await pool.query('UPDATE users SET role = $1 WHERE id = $2', [req.body.role, req.params.userId]);
  res.json({ success: true });
});
