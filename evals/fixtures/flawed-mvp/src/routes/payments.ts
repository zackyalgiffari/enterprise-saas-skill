import { Router } from 'express';
import Stripe from 'stripe';
import { requireAuth } from '../auth';

const stripe = new Stripe(process.env.STRIPE_KEY!);
export const payments = Router();

// Charge the org's card for an order. Client retries on timeout.
payments.post('/api/payments', requireAuth, async (req, res) => {
  const charge = await stripe.paymentIntents.create({
    amount: Math.round(parseFloat(req.body.amount) * 100), currency: 'usd',
    customer: req.body.customerId, confirm: true,
  });
  res.json({ id: charge.id });
});
