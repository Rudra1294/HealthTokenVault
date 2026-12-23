import { describe, expect, it } from 'vitest';
import app from '../src/app.js';
import getCorsOptions, { normalizeClientOrigins } from '../src/config/cors.js';

describe('Production deployment readiness', () => {
  it('normalizes comma-separated CORS origins and trims trailing slashes', () => {
    expect(normalizeClientOrigins(
      ' http://localhost:5173/, https://healthtokenvault.onrender.com/// ',
    )).toEqual([
      'http://localhost:5173',
      'https://healthtokenvault.onrender.com',
    ]);
  });

  it('uses the normalized origin allowlist for Express and Socket.IO', () => {
    process.env.CLIENT_URL = 'http://localhost:5173/, https://healthtokenvault.onrender.com/';
    const options = getCorsOptions();
    expect(typeof options.origin).toBe('function');

    const allowed = options.origin('https://healthtokenvault.onrender.com/', (error, result) => {
      expect(error).toBeNull();
      expect(result).toBe(true);
    });
    expect(allowed).toBeUndefined();
  });

  it('sets Express trust proxy to one hop for Render', () => {
    expect(app.get('trust proxy')).toBe(1);
  });
});
