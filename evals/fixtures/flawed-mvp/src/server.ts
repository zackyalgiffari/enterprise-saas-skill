import express from 'express';
import { invoices } from './routes/invoices';
import { orders } from './routes/orders';
import { payments } from './routes/payments';
import { webhooks } from './routes/webhooks';
import { members } from './routes/members';
import { reports } from './routes/reports';

const app = express();
app.use(express.json());
[invoices, orders, payments, webhooks, members, reports].forEach((r) => app.use(r));

app.use((err: any, _req: any, res: any, _next: any) => {
  console.error(err);
  res.status(500).json({ success: false, error: err.message, stack: err.stack });
});

app.listen(3000);
