import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
export async function authenticate(req, _res, next) {
  const token = req.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return next(new ApiError(401, 'Authentication required'));
  let payload;
  try { payload = jwt.verify(token, env.accessSecret, { issuer: 'chirp-api', audience: 'chirp-client' }); }
  catch { return next(new ApiError(401, 'Invalid or expired access token')); }
  try {
    const user = await User.findById(payload.sub).select('_id role isActive username name');
    if (!user || !user.isActive) throw new ApiError(401, 'Account unavailable');
    req.user = user; next();
  } catch (error) { next(error); }
}
export async function optionalAuthenticate(req, _res, next) {
  try {
    const token = req.get('authorization')?.replace(/^Bearer\s+/i, '');
    if (!token) return next();
    const payload = jwt.verify(token, env.accessSecret, { issuer: 'chirp-api', audience: 'chirp-client' });
    const user = await User.findById(payload.sub).select('_id role isActive username name');
    if (user?.isActive) req.user = user;
    next();
  } catch { next(); }
}
