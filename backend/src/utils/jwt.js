import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export function signToken(payload) {
  return jwt.sign(payload, env.jwtSecret, { expiresIn: '7d', algorithm: 'HS256' });
}

export function verifyToken(token) {
  if (typeof token !== 'string' || !token.trim()) {
    throw new Error('Token rỗng hoặc không hợp lệ.');
  }
  return jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
}
