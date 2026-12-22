import 'dotenv/config';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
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
import { getTodayQueueDate } from '../src/services/tokenService.js';

const runId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const prefix = `queue-test-${runId}-`;
const emails = {
  patientA: `${prefix}patient-a@example.test`,
  patientB: `${prefix}patient-b@example.test`,
  receptionist: `${prefix}reception@example.test`,
  staffA: `${prefix}staff-a@example.test`,
  staffB: `${prefix}staff-b@example.test`,
};
const departmentCode = `Q${Array.from(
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
let receptionist;
let staffA;
let staffB;
let counterA;
let counterB;
let patientAToken;
let patientBToken;
let receptionistToken;
let staffAToken;
let staffBToken;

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
  patientPhone: '5550100',
  ...(entryMethod ? { entryMethod } : {}),
});

describe('Token generation and atomic queue engine', () => {
  beforeAll(async () => {
    if (!testDatabaseUri || testDatabaseName !== 'healthtokenvault_test') {
      throw new Error('MONGODB_TEST_URI must point to the healthtokenvault_test database.');
    }
    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET must be configured for queue engine tests.');
    }

    await mongoose.connect(testDatabaseUri);
    [patientA, patientB, receptionist, staffA, staffB] = await User.create([
      { name: 'Queue Patient A', email: emails.patientA, password: 'unused', role: 'PATIENT' },
      { name: 'Queue Patient B', email: emails.patientB, password: 'unused', role: 'PATIENT' },
      { name: 'Queue Receptionist', email: emails.receptionist, password: 'unused', role: 'RECEPTIONIST' },
      { name: 'Queue Staff A', email: emails.staffA, password: 'unused', role: 'STAFF' },
      { name: 'Queue Staff B', email: emails.staffB, password: 'unused', role: 'STAFF' },
    ]);

    department = await Department.create({
      name: `${prefix}department`,
      code: departmentCode,
      averageServiceTime: 10,
    });
    [counterA, counterB] = await Counter.create([
      {
        counterName: `${prefix}counter-a`,
        counterNumber: 1,
        departmentId: department._id,
        assignedStaffId: staffA._id,
      },
      {
        counterName: `${prefix}counter-b`,
        counterNumber: 2,
        departmentId: department._id,
        assignedStaffId: staffB._id,
      },
    ]);

    patientAToken = tokenFor(patientA);
    patientBToken = tokenFor(patientB);
    receptionistToken = tokenFor(receptionist);
    staffAToken = tokenFor(staffA);
    staffBToken = tokenFor(staffB);
  });

  afterAll(async () => {
    if (mongoose.connection.readyState === 1) {
      const testTickets = await Ticket.find({ departmentId: department?._id }).select('_id').lean();
      const ticketIds = testTickets.map(({ _id }) => _id);
      if (ticketIds.length) {
        await QueueEvent.deleteMany({ ticketId: { $in: ticketIds } });
        await Ticket.deleteMany({ _id: { $in: ticketIds } });
      }
      if (department?._id) {
        await QueueSequence.deleteMany({ departmentId: department._id });
        await Counter.deleteMany({ departmentId: department._id });
        await Department.deleteOne({ _id: department._id });
      }
      await User.deleteMany({ email: { $in: Object.values(emails) } });
      await mongoose.disconnect();
    }
  });

  it('creates five simultaneous tickets with unique sequential numbers', async () => {
    const responses = await Promise.all(
      Array.from({ length: 5 }, (_, index) => createTicket(
        patientAToken,
        `Queue Patient ${index + 1}`,
      )),
    );

    expect(responses.map((response) => response.status)).toEqual([201, 201, 201, 201, 201]);
    const sequences = responses.map((response) => response.body.data.sequenceNumber).sort((a, b) => a - b);
    expect(sequences).toEqual([1, 2, 3, 4, 5]);
    const numbers = responses.map((response) => response.body.data.tokenNumber);
    expect(new Set(numbers).size).toBe(5);
    expect(numbers).toContain(`${departmentCode}-001`);
  });

  it('shares one FIFO sequence between online patients and reception walk-ins', async () => {
    const online = await createTicket(patientAToken, 'Online Queue Patient');
    const walkIn = await createTicket(receptionistToken, 'Reception Walk-In', 'RECEPTION');

    expect(online.status).toBe(201);
    expect(walkIn.status).toBe(201);
    expect(online.body.data.tokenNumber).toBe(`${departmentCode}-006`);
    expect(walkIn.body.data.tokenNumber).toBe(`${departmentCode}-007`);
    expect(walkIn.body.data.patientId).toBeNull();
    expect(walkIn.body.data.entryMethod).toBe('RECEPTION');
  });

  it('atomically lets two counters claim different tickets in parallel', async () => {
    const calls = await Promise.all([
      authorized(staffAToken, 'post', '/api/v1/queues/call-next').send({ counterId: counterA._id.toString() }),
      authorized(staffBToken, 'post', '/api/v1/queues/call-next').send({ counterId: counterB._id.toString() }),
    ]);

    expect(calls.map((response) => response.status)).toEqual([200, 200]);
    expect(calls[0].body.data._id).not.toBe(calls[1].body.data._id);
    expect(calls.map((response) => response.body.data.sequenceNumber).sort((a, b) => a - b))
      .toEqual([1, 2]);

    const busy = await authorized(
      staffAToken,
      'post',
      '/api/v1/queues/call-next',
    ).send({ counterId: counterA._id.toString() });
    expect(busy.status).toBe(409);
    expect(busy.body.message).toMatch(/busy/i);
  });

  it('completes WAITING → CALLED → SERVING → COMPLETED and rejects invalid cancellation', async () => {
    const calledTicket = await Ticket.findOne({
      counterId: counterA._id,
      queueDate: getTodayQueueDate(),
      status: 'CALLED',
    });
    expect(calledTicket).not.toBeNull();
    const ticketId = calledTicket._id.toString();

    const started = await authorized(staffAToken, 'patch', `/api/v1/queues/${ticketId}/start`).send({});
    expect(started.status).toBe(200);
    expect(started.body.data.status).toBe('SERVING');

    const completed = await authorized(staffAToken, 'patch', `/api/v1/queues/${ticketId}/complete`).send({});
    expect(completed.status).toBe(200);
    expect(completed.body.data.status).toBe('COMPLETED');

    const cancelled = await authorized(patientAToken, 'patch', `/api/v1/tickets/${ticketId}/cancel`).send({});
    expect(cancelled.status).toBe(409);

    const activeCounterTicket = await Ticket.findOne({
      counterId: counterA._id,
      queueDate: getTodayQueueDate(),
      status: { $in: ['CALLED', 'SERVING'] },
    });
    expect(activeCounterTicket).toBeNull();
  });

  it('isolates patient tickets and omits patient PII from public queue status', async () => {
    const ownTicket = await createTicket(patientAToken, 'Private Patient A');
    expect(ownTicket.status).toBe(201);

    const forbidden = await authorized(
      patientBToken,
      'get',
      `/api/v1/tickets/${ownTicket.body.data._id}`,
    );
    expect(forbidden.status).toBe(403);

    const called = await authorized(
      staffAToken,
      'post',
      '/api/v1/queues/call-next',
    ).send({ counterId: counterA._id.toString() });
    expect(called.status).toBe(200);

    const status = await request(app).get(`/api/v1/queues/${department._id}/status`);
    expect(status.status).toBe(200);
    expect(status.body.data.department).toMatchObject({
      _id: department._id.toString(),
      name: department.name,
      code: department.code,
      isActive: true,
      acceptingTokens: true,
      averageServiceTime: 10,
    });
    expect(status.body.data.nowServing).toEqual(expect.arrayContaining([
      expect.objectContaining({
        tokenNumber: called.body.data.tokenNumber,
        status: 'CALLED',
        counter: {
          counterName: counterA.counterName,
          counterNumber: counterA.counterNumber,
        },
      }),
    ]));
    expect(status.body.data.recentlyCalled.length).toBeGreaterThan(0);
    expect(status.body.data.waitingCount).toBeGreaterThan(0);
    expect(status.body.data.activeCounters).toBe(2);
    expect(typeof status.body.data.estimatedWaitMinutes).toBe('number');

    for (const ticket of [...status.body.data.nowServing, ...status.body.data.recentlyCalled]) {
      expect(ticket).not.toHaveProperty('patientName');
      expect(ticket).not.toHaveProperty('patientPhone');
      expect(ticket).not.toHaveProperty('patientId');
    }
  });
});
