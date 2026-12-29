import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';
import { getOrCreateUser } from '../db/users.ts';

export interface DbUserRecord {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  role: string;
  phone: string | null;
  shippingAddress: string | null;
  createdAt: Date;
}

export interface AuthRequest extends Request {
  firebaseUser?: DecodedIdToken;
  dbUser?: DbUserRecord;
}

export const optionalAuth = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }

  const token = authHeader.split('Bearer ')[1];
  if (!token) {
    return next();
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.firebaseUser = decoded;
    if (decoded.email) {
      req.dbUser = await getOrCreateUser(decoded.uid, decoded.email, decoded.name);
    }
  } catch (error) {
    console.warn('Optional auth token verification failed:', error);
  }
  next();
};

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }

  const token = authHeader.split('Bearer ')[1];
  let decoded: DecodedIdToken;
  try {
    decoded = await adminAuth.verifyIdToken(token);
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code)
        : '';
    return res.status(401).json({
      error: code
        ? `Session verification failed (${code}). Please sign in again.`
        : 'Invalid or expired session. Please sign in again.',
    });
  }

  try {
    req.firebaseUser = decoded;
    const email = decoded.email || `${decoded.uid}@urbanflex.user`;
    req.dbUser = await getOrCreateUser(decoded.uid, email, decoded.name);
    next();
  } catch (error) {
    console.error('Error syncing authenticated user to database:', error);
    const msg =
      error instanceof Error
        ? error.message
        : 'Unable to sync your account with the database.';
    return res.status(500).json({ error: msg });
  }
};

export const requireAdmin = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  await requireAuth(req, res, () => {
    if (!req.dbUser || req.dbUser.role !== 'admin') {
      return res.status(403).json({ error: 'Admin access required.' });
    }
    next();
  });
};
