import jwt from 'jsonwebtoken';
import { Request, Response, NextFunction } from 'express';

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  try {
    (req as any).user = jwt.verify(token, process.env.JWT_SECRET!); // { userId, tenantId, role }
    next();
  } catch {
    res.status(401).json({ success: false });
  }
}
