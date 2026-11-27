import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { env } from '../config/env.js';

export const hashToken = token => crypto.createHash('sha256').update(token).digest('hex');
export function makeAccessToken(user) { return jwt.sign({ sub: user.id, role: user.role }, env.accessSecret, { expiresIn: env.accessTtl, issuer: 'chirp-api', audience: 'chirp-client' }); }
export function makeRefreshToken(user) { return jwt.sign({ sub: user.id, typ: 'refresh', jti: crypto.randomUUID() }, env.refreshSecret, { expiresIn: env.refreshTtl, issuer: 'chirp-api', audience: 'chirp-client' }); }
