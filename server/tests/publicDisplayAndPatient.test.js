import 'dotenv/config';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import app from '../src/app.js';
import Counter from '../src/models/Counter.js';
import Department from '../src/models/Department.js';
import QueueEvent from '../src/models/QueueEvent.js';
import QueueSequence from '../src/models/QueueSequence.js';
import Ticket from '../src/models/Ticket.js';
import User from '../src/models/User.js';

const runId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const prefix = `public-patient-test-${runId}-`;
const departmentCode = `P${Array.from(
  { length: 4 },
  () => String.fromCharCode(65 + Math.floor(Math.random() * 26)),
).join('')}`;
const testDatabaseUri = process.env.MONGODB_TEST_URI;
const testDatabaseName = testDatabaseUri
  ? new URL(testDatabaseUri).pathname.replace(/^\//, '')
  : '';

let department;
let patientA;
let patientB;
let staff;
let receptionist;
let counter;
let patientAToken;
let patientBToken;
let staffToken;
let receptionistToken;

const tokenFor = (user) => jwt.sign(
  { userId: user._id.toString() },
  process.env.JWT_SECRET,
  { algorithm: 'HS256' },
);

const authorized = (token, method, path) => request(app)[method](path)
  .set('Authorization', `Bearer ${token}`);

const createTicket = (token, patientName, entryMethod) => authorized(
  token,
  'post',
  '/api/v1/tickets',
).send({
  departmentId: department._id.toString(),
  patientName,
  patientPhone: '5550123',
  ...(entryMethod ? { entryMethod } : {}),
});

describe('Public display and patient queue tracking', () => {
  beforeAll(async () => {
    if (!testDatabaseUri || testDatabaseName !== 'healthtokenvault_test') {
      throw new Error('MONGODB_TEST_URI must point to the healthtokenvault_test database.');
    }
    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET must be configured for public display and patient tests.');
    }

    await mongoose.connect(testDatabaseUri);
    [patientA, patientB, staff, receptionist] = await User.create([
      { name: 'Public Patient A', email: `${prefix}patient-a@example.test`, password: 'unused', role: 'PATIENT' },
      { name: 'Public Patient B', email: `${prefix}patient-b@example.test`, password: 'unused', role: 'PATIENT' },
      { name: 'Public Staff', email: `${prefix}staff@example.test`, password: 'unused', role: 'STAFF' },
      { name: 'Public Receptionist', email: `${prefix}reception@example.test`, password: 'unused', role: 'RECEPTIONIST' },
    ]);
    department = await Department.create({
      name: `${prefix}department`,
      code: departmentCode,
      averageServiceTime: 10,
    });
    counter = await Counter.create({
      counterName: `${prefix}counter`,
      counterNumber: 1,
      departmentId: department._id,
      assignedStaffId: staff._id,
    });

    patientAToken = tokenFor(patientA);
    patientBToken = tokenFor(patientB);
    staffToken = tokenFor(staff);
    receptionistToken = tokenFor(receptionist);
  });

  beforeEach(async () => {
    const tickets = await Ticket.find({ departmentId: department._id }).select('_id').lean();
    const ticketIds = tickets.map(({ _id }) => _id);
    if (ticketIds.length) {
      await QueueEvent.deleteMany({ ticketId: { $in: ticketIds } });
      await Ticket.deleteMany({ _id: { $in: ticketIds } });
    }
    await QueueSequence.deleteMany({ departmentId: department._id });
  });

  afterAll(async () => {
    if (mongoose.connection.readyState === 1) {
      const tickets = await Ticket.find({ departmentId: department?._id }).select('_id').lean();
      const ticketIds = tickets.map(({ _id }) => _id);
      if (ticketIds.length) {
        await QueueEvent.deleteMany({ ticketId: { $in: ticketIds } });
        await Ticket.deleteMany({ _id: { $in: ticketIds } });
      }
      if (department?._id) {
        await QueueSequence.deleteMany({ departmentId: department._id });
        await Counter.deleteMany({ departmentId: department._id });
        await Department.deleteOne({ _id: department._id });
      }
      await User.deleteMany({ email: { $in: [
        `${prefix}patient-a@example.test`,
        `${prefix}patient-b@example.test`,
        `${prefix}staff@example.test`,
        `${prefix}reception@example.test`,
      ] } });
      await mongoose.disconnect();
    }
  });

  it('serves complete public queue data without authentication or patient PII', async () => {
    const first = await createTicket(patientAToken, 'Private Public Patient A');
    const second = await createTicket(patientBToken, 'Private Public Patient B');
    expect(first.status).toBe(201);
    expect(second.status).toBe(201);

    const called = await authorized(
      staffToken,
      'post',
      '/api/v1/queues/call-next',
    ).send({ counterId: counter._id.toString() });
    expect(called.status).toBe(200);

    const response = await request(app).get(`/api/v1/queues/${department._id}/status`);
    expect(response.status).toBe(200);
    expect(response.body.data.department).toMatchObject({
      _id: department._id.toString(),
      name: department.name,
      code: department.code,
      isActive: true,
      acceptingTokens: true,
      averageServiceTime: 10,
    });
    expect(response.body.data.nowServing).toEqual(expect.arrayContaining([
      expect.objectContaining({
        tokenNumber: first.body.data.tokenNumber,
        status: 'CALLED',
        counter: {
          counterName: counter.counterName,
          counterNumber: counter.counterNumber,
        },
      }),
    ]));
    expect(response.body.data.recentlyCalled).toEqual(expect.arrayContaining([
      expect.objectContaining({
        tokenNumber: first.body.data.tokenNumber,
        status: 'CALLED',
      }),
    ]));
    expect(response.body.data.waitingCount).toBe(1);
    expect(response.body.data.activeCounters).toBe(1);
    expect(response.body.data.estimatedWaitMinutes).toBe(10);

    for (const ticket of [...response.body.data.nowServing, ...response.body.data.recentlyCalled]) {
      expect(ticket).not.toHaveProperty('patientName');
      expect(ticket).not.toHaveProperty('patientPhone');
      expect(ticket).not.toHaveProperty('patientId');
    }

    const start = await authorized(
      staffToken,
      'patch',
      `/api/v1/queues/${called.body.data._id}/start`,
    ).send({});
    expect(start.status).toBe(200);
    const complete = await authorized(
      staffToken,
      'patch',
      `/api/v1/queues/${called.body.data._id}/complete`,
    ).send({});
    expect(complete.status).toBe(200);

    const afterCompletion = await request(app).get(`/api/v1/queues/${department._id}/status`);
    expect(afterCompletion.body.data.nowServing).not.toEqual(expect.arrayContaining([
      expect.objectContaining({ tokenNumber: first.body.data.tokenNumber }),
    ]));
    expect(afterCompletion.body.data.recentlyCalled).toEqual(expect.arrayContaining([
      expect.objectContaining({
        tokenNumber: first.body.data.tokenNumber,
        status: 'COMPLETED',
      }),
    ]));
  });

  it('updates a waiting patient’s queue position when an earlier ticket is called', async () => {
    const first = await createTicket(patientAToken, 'Queue Position Patient A');
    const second = await createTicket(patientBToken, 'Queue Position Patient B');
    expect(first.status).toBe(201);
    expect(second.status).toBe(201);

    const before = await authorized(
      patientBToken,
      'get',
      '/api/v1/tickets/my-tickets',
    );
    const beforeTicket = before.body.data.find((ticket) => ticket._id === second.body.data._id);
    expect(before.status).toBe(200);
    expect(beforeTicket.queuePosition).toBe(2);
    expect(beforeTicket.estimatedWaitMinutes).toBe(10);
    expect(beforeTicket.departmentId).toMatchObject({
      name: department.name,
      code: department.code,
      averageServiceTime: 10,
    });
    expect(beforeTicket.counterId).toBeNull();

    const called = await authorized(
      staffToken,
      'post',
      '/api/v1/queues/call-next',
    ).send({ counterId: counter._id.toString() });
    expect(called.status).toBe(200);

    const after = await authorized(
      patientBToken,
      'get',
      '/api/v1/tickets/my-tickets',
    );
    const afterTicket = after.body.data.find((ticket) => ticket._id === second.body.data._id);
    expect(after.status).toBe(200);
    expect(afterTicket.queuePosition).toBe(1);
    expect(afterTicket.estimatedWaitMinutes).toBe(0);

    const singleTicket = await authorized(
      patientBToken,
      'get',
      `/api/v1/tickets/${second.body.data._id}`,
    );
    expect(singleTicket.status).toBe(200);
    expect(singleTicket.body.data.queuePosition).toBe(1);
    expect(singleTicket.body.data.departmentId.averageServiceTime).toBe(10);
  });

  it('returns only Patient A’s completed ticket, excluding walk-ins and Patient B tickets', async () => {
    const patientATicket = await createTicket(patientAToken, 'Owned Patient A');
    expect(patientATicket.status).toBe(201);
    expect(patientATicket.body.data.patientId).toBe(patientA._id.toString());

    const called = await authorized(
      staffToken,
      'post',
      '/api/v1/queues/call-next',
    ).send({ counterId: counter._id.toString() });
    expect(called.status).toBe(200);
    const started = await authorized(
      staffToken,
      'patch',
      `/api/v1/queues/${patientATicket.body.data._id}/start`,
    ).send({});
    expect(started.status).toBe(200);
    const completed = await authorized(
      staffToken,
      'patch',
      `/api/v1/queues/${patientATicket.body.data._id}/complete`,
    ).send({});
    expect(completed.status).toBe(200);

    const walkInTicket = await createTicket(
      receptionistToken,
      'Reception Walk-In',
      'RECEPTION',
    );
    expect(walkInTicket.status).toBe(201);
    expect(walkInTicket.body.data.patientId).toBeNull();

    const patientBTicket = await createTicket(patientBToken, 'Owned Patient B');
    expect(patientBTicket.status).toBe(201);
    expect(patientBTicket.body.data.patientId).toBe(patientB._id.toString());

    const response = await authorized(
      patientAToken,
      'get',
      '/api/v1/tickets/my-tickets',
    );
    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0]._id).toBe(patientATicket.body.data._id);
    expect(response.body.data[0].status).toBe('COMPLETED');
    expect(response.body.data.map((ticket) => ticket._id)).not.toContain(walkInTicket.body.data._id);
    expect(response.body.data.map((ticket) => ticket._id)).not.toContain(patientBTicket.body.data._id);
  });
});
