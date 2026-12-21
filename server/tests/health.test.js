import { describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';

describe('GET /api/v1/health', () => {
  it('returns API health without starting the database server', async () => {
    const response = await request(app).get('/api/v1/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      message: 'HealthTokenVault API is healthy.',
      data: {
        status: 'ok',
        database: 'healthtokenvault',
      },
    });
  });
});
