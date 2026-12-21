import 'dotenv/config';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import express from 'express';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import app from '../src/app.js';
import User from '../src/models/User.js';
import authMiddleware from '../src/middleware/authMiddleware.js';
import authorizeRoles from '../src/middleware/roleMiddleware.js';

const testEmail = `auth-test-${Date.now()}@example.test`;
const testPassword = 'PatientPass123';
const testDatabaseUri = process.env.MONGODB_TEST_URI;
const testDatabaseName = testDatabaseUri
  ? new URL(testDatabaseUri).pathname.replace(/^\//, '')
  : '';

describe('Authentication and role access', () => {
  beforeAll(async () => {
    if (!testDatabaseUri || testDatabaseName !== 'healthtokenvault_test') {
      throw new Error('MONGODB_TEST_URI must point to the healthtokenvault_test database.');
    }

    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET must be configured for authentication tests.');
    }

    await mongoose.connect(testDatabaseUri);
  });

  afterAll(async () => {
    if (mongoose.connection.readyState === 1) {
      await User.deleteMany({
        email: { $regex: /^auth-test-/ },
      });
      await mongoose.disconnect();
    }
  });

  it('registers a patient and never accepts a privileged self-selected role', async () => {
    const response = await request(app)
      .post('/api/v1/auth/register')
      .send({
        name: 'Test Patient',
        email: testEmail,
        phone: '5550100',
        password: testPassword,
        role: 'ADMIN',
      });

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.data.token).toEqual(expect.any(String));
    expect(response.body.data.user).toMatchObject({
      name: 'Test Patient',
      email: testEmail,
      role: 'PATIENT',
    });
    expect(response.body.data.user).not.toHaveProperty('password');
  });

  it('rejects duplicate email registration with 409', async () => {
    const response = await request(app)
      .post('/api/v1/auth/register')
      .send({
        name: 'Duplicate Patient',
        email: testEmail,
        password: testPassword,
      });

    expect(response.status).toBe(409);
  });

  it('logs in with valid credentials', async () => {
    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: testEmail, password: testPassword });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.token).toEqual(expect.any(String));
    expect(response.body.data.user.role).toBe('PATIENT');
  });

  it('returns the authenticated profile for a valid token', async () => {
    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: testEmail, password: testPassword });

    const response = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${login.body.data.token}`);

    expect(response.status).toBe(200);
    expect(response.body.data.user.email).toBe(testEmail);
    expect(response.body.data.user).not.toHaveProperty('password');
  });

  it('rejects /me without a token', async () => {
    const response = await request(app).get('/api/v1/auth/me');

    expect(response.status).toBe(401);
  });

  it('blocks a patient from a role-protected route with 403', async () => {
    const testApp = express();
    testApp.get('/admin-only', authMiddleware, authorizeRoles('ADMIN'), (req, res) => {
      res.status(200).json({ success: true });
    });
    const token = jwt.sign(
      { userId: (await User.findOne({ email: testEmail }))._id.toString() },
      process.env.JWT_SECRET,
      { algorithm: 'HS256' },
    );

    const response = await request(testApp)
      .get('/admin-only')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(403);
  });
});
