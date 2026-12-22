import 'dotenv/config';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import app from '../src/app.js';
import Counter from '../src/models/Counter.js';
import Department from '../src/models/Department.js';
import User from '../src/models/User.js';

const runId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const emailPrefix = `dept-counter-${runId}-`;
const emails = {
  admin: `${emailPrefix}admin@example.test`,
  patient: `${emailPrefix}patient@example.test`,
  staff: `${emailPrefix}staff@example.test`,
  otherStaff: `${emailPrefix}other-staff@example.test`,
};
const departmentCode = `D${Array.from(
  { length: 4 },
  () => String.fromCharCode(65 + Math.floor(Math.random() * 26)),
).join('')}`;
const testDatabaseUri = process.env.MONGODB_TEST_URI;
const testDatabaseName = testDatabaseUri
  ? new URL(testDatabaseUri).pathname.replace(/^\//, '')
  : '';

let adminToken;
let patientToken;
let staffToken;
let otherStaffToken;
let staffUser;
let departmentId;
let counterId;

const tokenFor = (user) => jwt.sign(
  { userId: user._id.toString() },
  process.env.JWT_SECRET,
  { algorithm: 'HS256' },
);

const withToken = (token, method, path) => request(app)[method](path)
  .set('Authorization', `Bearer ${token}`);

describe('Department and counter management', () => {
  beforeAll(async () => {
    if (!testDatabaseUri || testDatabaseName !== 'healthtokenvault_test') {
      throw new Error('MONGODB_TEST_URI must point to the healthtokenvault_test database.');
    }

    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET must be configured for department/counter tests.');
    }

    await mongoose.connect(testDatabaseUri);
    const [admin, patient, staff, otherStaff] = await User.create([
      { name: 'Test Admin', email: emails.admin, password: 'unused', role: 'ADMIN' },
      { name: 'Test Patient', email: emails.patient, password: 'unused', role: 'PATIENT' },
      { name: 'Assigned Staff', email: emails.staff, password: 'unused', role: 'STAFF' },
      { name: 'Unassigned Staff', email: emails.otherStaff, password: 'unused', role: 'STAFF' },
    ]);

    staffUser = staff;
    adminToken = tokenFor(admin);
    patientToken = tokenFor(patient);
    staffToken = tokenFor(staff);
    otherStaffToken = tokenFor(otherStaff);
  });

  afterAll(async () => {
    if (mongoose.connection.readyState === 1) {
      await Counter.deleteMany({ counterName: { $regex: `^${emailPrefix}` } });
      await Department.deleteMany({ code: departmentCode });
      await User.deleteMany({ email: { $regex: `^${emailPrefix}` } });
      await mongoose.disconnect();
    }
  });

  it('lets an admin create, update, toggle a department and rejects duplicate codes', async () => {
    const created = await withToken(adminToken, 'post', '/api/v1/departments')
      .send({
        name: 'Test General Medicine',
        code: departmentCode,
        description: 'Department integration test',
        averageServiceTime: 12,
        openingTime: '09:00',
        closingTime: '17:00',
      });

    expect(created.status).toBe(201);
    expect(created.body.data.code).toBe(departmentCode);
    departmentId = created.body.data._id;

    const duplicate = await withToken(adminToken, 'post', '/api/v1/departments')
      .send({ name: 'Duplicate department', code: departmentCode });
    expect(duplicate.status).toBe(409);

    const updated = await withToken(adminToken, 'put', `/api/v1/departments/${departmentId}`)
      .send({ name: 'Updated Test Department', averageServiceTime: 15 });
    expect(updated.status).toBe(200);
    expect(updated.body.data.name).toBe('Updated Test Department');

    const toggled = await withToken(adminToken, 'patch', `/api/v1/departments/${departmentId}/toggle`)
      .send({ field: 'isActive' });
    expect(toggled.status).toBe(200);
    expect(toggled.body.data.isActive).toBe(false);
  });

  it('blocks non-admin department and counter creation', async () => {
    const departmentResponse = await withToken(patientToken, 'post', '/api/v1/departments')
      .send({ name: 'Forbidden', code: 'NOPE' });
    expect(departmentResponse.status).toBe(403);

    const counterResponse = await withToken(patientToken, 'post', '/api/v1/counters')
      .send({
        counterName: 'Forbidden counter',
        counterNumber: 92,
        departmentId: new mongoose.Types.ObjectId().toString(),
      });
    expect(counterResponse.status).toBe(403);
  });

  it('allows an admin to create a counter assigned to a STAFF user', async () => {
    const response = await withToken(adminToken, 'post', '/api/v1/counters')
      .send({
        counterName: `${emailPrefix}counter`,
        counterNumber: 1,
        departmentId,
        assignedStaffId: staffUser._id.toString(),
      });

    expect(response.status).toBe(201);
    expect(response.body.data.assignedStaffId).toMatchObject({
      name: 'Assigned Staff',
      email: emails.staff,
      role: 'STAFF',
    });
    counterId = response.body.data._id;
  });

  it('allows assigned staff to change availability and blocks unassigned staff', async () => {
    const assignedResponse = await withToken(
      staffToken,
      'patch',
      `/api/v1/counters/${counterId}/availability`,
    ).send({ isAvailable: false });
    expect(assignedResponse.status).toBe(200);
    expect(assignedResponse.body.data.isAvailable).toBe(false);

    const unassignedResponse = await withToken(
      otherStaffToken,
      'patch',
      `/api/v1/counters/${counterId}/availability`,
    ).send({ isAvailable: true });
    expect(unassignedResponse.status).toBe(403);
  });

  it('lists counters with department and assigned staff details', async () => {
    const response = await withToken(adminToken, 'get', `/api/v1/counters?departmentId=${departmentId}`);

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual(expect.arrayContaining([
      expect.objectContaining({
        _id: counterId,
        departmentId: expect.objectContaining({ code: departmentCode }),
        assignedStaffId: expect.objectContaining({ role: 'STAFF' }),
      }),
    ]));
  });
});
