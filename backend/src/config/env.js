import 'dotenv/config';

const required = ['MONGODB_URI', 'JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'];
for (const key of required) {
  if (!process.env[key]) throw new Error(`Missing required environment variable: ${key}`);
  if (process.env.NODE_ENV === 'production' && process.env[key].length < 32) throw new Error(`${key} must be at least 32 characters in production`);
  if (process.env.NODE_ENV === 'production' && /replace|example|change.?me|your.?secret/i.test(process.env[key])) throw new Error(`${key} must not use a placeholder value in production`);
}
if (process.env.JWT_ACCESS_SECRET && process.env.JWT_ACCESS_SECRET === process.env.JWT_REFRESH_SECRET) throw new Error('Access and refresh JWT secrets must be different');
export const env = {
  port: Number(process.env.PORT || 5000), nodeEnv: process.env.NODE_ENV || 'development',
  mongoUri: process.env.MONGODB_URI, accessSecret: process.env.JWT_ACCESS_SECRET, refreshSecret: process.env.JWT_REFRESH_SECRET,
  accessTtl: process.env.ACCESS_TOKEN_EXPIRES_IN || '15m', refreshTtl: process.env.REFRESH_TOKEN_EXPIRES_IN || '7d',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173', secureCookies: process.env.NODE_ENV === 'production'
};
