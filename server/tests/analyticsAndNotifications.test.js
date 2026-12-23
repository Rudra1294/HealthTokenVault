import 'dotenv/config';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import app from '../src/app.js';
import Counter from '../src/models/Counter.js';
import Department from '../src/models/Department.js';
import Notification from '../src/models/Notification.js';
import QueueEvent from '../src/models/QueueEvent.js';
import QueueSequence from '../src/models/QueueSequence.js';
import Ticket from '../src/models/Ticket.js';
import User from '../src/models/User.js';
import { getTodayQueueDate } from '../src/services/tokenService.js';
import { notifyApproachingTurns } from '../src/services/notificationService.js';

const runId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const prefix = `phase9-test-${runId}-`;
const testDatabaseUri = process.env.MONGODB_TEST_URI;
const testDatabaseName = testDatabaseUri
  ? new URL(testDatabaseUri).pathname.replace(/^\//, '')
  : '';

let admin;
let patientA;
let patientB;
let staffA;
let departmentA;
let departmentB;
let counterA;
let counterB;

const tokenFor = (user) => jwt.sign(
  { userId: user._id.toString() },
  process.env.JWT_SECRET,
  { algorithm: 'HS256' },
);
const authorized = (token, method, path) => request(app)[method](path)
  .set('Authorization', `Bearer ${token}`);

describe('Phase 9 analytics and notifications', () => {
  beforeAll(async () => {
    if (!testDatabaseUri || testDatabaseName !== 'healthtokenvault_test') {
      throw new Error('MONGODB_TEST_URI must point to the healthtokenvault_test database.');
    }
    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET must be configured for Phase 9 tests.');
    }
    await mongoose.connect(testDatabaseUri);
    [admin, patientA, patientB, staffA] = await User.create([
      { name: 'Phase9 Admin', email: `${prefix}admin@example.test`, password: 'unused', role: 'ADMIN' },
      { name: 'Phase9 Patient A', email: `${prefix}patient-a@example.test`, phone: '5551001', password: 'unused', role: 'PATIENT' },
      { name: 'Phase9 Patient B', email: `${prefix}patient-b@example.test`, phone: '5551002', password: 'unused', role: 'PATIENT' },
      { name: 'Phase9 Staff A', email: `${prefix}staff@example.test`, password: 'unused', role: 'STAFF' },
    ]);
    [departmentA, departmentB] = await Department.create([
      { name: `${prefix}General`, code: `A${runId.slice(-4)}`.toUpperCase(), averageServiceTime: 10 },
      { name: `${prefix}Dental`, code: `B${runId.slice(-4)}`.toUpperCase(), averageServiceTime: 8 },
    ]);
    [counterA, counterB] = await Counter.create([
      { counterName: `${prefix}Counter A`, counterNumber: 1, departmentId: departmentA._id, assignedStaffId: staffA._id },
      { counterName: `${prefix}Counter B`, counterNumber: 2, departmentId: departmentB._id, assignedStaffId: null },
    ]);
  });

  beforeEach(async () => {
    const departments = [departmentA._id, departmentB._id];
    const tickets = await Ticket.find({ departmentId: { $in: departments } }).select('_id').lean();
    const ticketIds = tickets.map((ticket) => ticket._id);
    if (ticketIds.length) {
      await Notification.deleteMany({ ticketId: { $in: ticketIds } });
      await QueueEvent.deleteMany({ ticketId: { $in: ticketIds } });
      await Ticket.deleteMany({ _id: { $in: ticketIds } });
    }
    await Notification.deleteMany({ patientId: { $in: [patientA._id, patientB._id] } });
    await QueueSequence.deleteMany({ departmentId: { $in: departments } });
  });

  afterAll(async () => {
    if (mongoose.connection.readyState === 1) {
      const departments = [departmentA?._id, departmentB?._id].filter(Boolean);
      const tickets = await Ticket.find({ departmentId: { $in: departments } }).select('_id').lean();
      const ticketIds = tickets.map((ticket) => ticket._id);
      if (ticketIds.length) {
        await Notification.deleteMany({ ticketId: { $in: ticketIds } });
        await QueueEvent.deleteMany({ ticketId: { $in: ticketIds } });
        await Ticket.deleteMany({ _id: { $in: ticketIds } });
      }
      await Notification.deleteMany({ patientId: { $in: [patientA?._id, patientB?._id].filter(Boolean) } });
      await QueueSequence.deleteMany({ departmentId: { $in: departments } });
      await Counter.deleteMany({ departmentId: { $in: departments } });
      await Department.deleteMany({ _id: { $in: departments } });
      await User.deleteMany({ email: { $regex: `^${prefix}` } });
      await mongoose.disconnect();
    }
  });

  it('returns exact analytics counts and durations across two departments', async () => {
    const queueDate = '2025-01-02';
    const base = new Date('2025-01-01T10:00:00.000Z');
    await QueueEvent.deleteMany({ ticketId: { $in: (await Ticket.find({
      departmentId: { $in: [departmentA._id, departmentB._id] },
    }).select('_id').lean()).map((ticket) => ticket._id) } });
    await Notification.deleteMany({ patientId: { $in: [patientA._id, patientB._id] } });
    await Ticket.deleteMany({ departmentId: { $in: [departmentA._id, departmentB._id] } });
    await Ticket.create([
      {
        tokenNumber: `${departmentA.code}-001`, sequenceNumber: 1, queueDate,
        patientId: patientA._id, patientName: 'Analytics A1', patientPhone: '5551001',
        departmentId: departmentA._id, counterId: counterA._id, entryMethod: 'ONLINE',
        status: 'COMPLETED', createdAt: base, calledAt: new Date(base.getTime() + 10 * 60000),
        servingAt: new Date(base.getTime() + 20 * 60000), completedAt: new Date(base.getTime() + 35 * 60000),
      },
      {
        tokenNumber: `${departmentA.code}-002`, sequenceNumber: 2, queueDate,
        patientId: patientA._id, patientName: 'Analytics A2',
        departmentId: departmentA._id, counterId: counterA._id, entryMethod: 'RECEPTION',
        status: 'COMPLETED', createdAt: base, calledAt: new Date(base.getTime() + 20 * 60000),
        servingAt: new Date(base.getTime() + 30 * 60000), completedAt: new Date(base.getTime() + 40 * 60000),
      },
      {
        tokenNumber: `${departmentA.code}-003`, sequenceNumber: 3, queueDate,
        patientName: 'Analytics No Show', departmentId: departmentA._id, counterId: counterA._id,
        entryMethod: 'RECEPTION', status: 'NO_SHOW', createdAt: base,
        calledAt: new Date(base.getTime() + 15 * 60000),
      },
      {
        tokenNumber: `${departmentA.code}-004`, sequenceNumber: 4, queueDate,
        patientName: 'Analytics Waiting', departmentId: departmentA._id,
        entryMethod: 'RECEPTION', status: 'WAITING', createdAt: base,
      },
      {
        tokenNumber: `${departmentA.code}-005`, sequenceNumber: 5, queueDate,
        patientName: 'Analytics Cancelled', departmentId: departmentA._id,
        entryMethod: 'RECEPTION', status: 'CANCELLED', createdAt: base,
      },
      {
        tokenNumber: `${departmentB.code}-001`, sequenceNumber: 1, queueDate,
        patientName: 'Analytics B1', departmentId: departmentB._id, counterId: counterB._id,
        entryMethod: 'ONLINE', status: 'COMPLETED', createdAt: base,
        calledAt: new Date(base.getTime() + 5 * 60000),
        servingAt: new Date(base.getTime() + 10 * 60000), completedAt: new Date(base.getTime() + 15 * 60000),
      },
    ]);

    const adminToken = tokenFor(admin);
    const overview = await authorized(adminToken, 'get', `/api/v1/dashboard/stats?queueDate=${queueDate}`);
    expect(overview.status).toBe(200);
    expect(overview.body.data).toEqual({
      totalTickets: 6,
      totalServed: 3,
      waitingCount: 1,
      activeCount: 0,
      noShowCount: 1,
      cancelledCount: 1,
      calledTickets: 4,
      averageWaitMinutes: 12.5,
      averageServiceMinutes: 10,
      noShowRate: 25,
    });

    const departments = await authorized(adminToken, 'get', `/api/v1/dashboard/department-stats?queueDate=${queueDate}`);
    expect(departments.status).toBe(200);
    expect(departments.body.data.departments).toEqual(expect.arrayContaining([
      expect.objectContaining({
        code: departmentA.code,
        totalTickets: 5,
        served: 2,
        waiting: 1,
        noShow: 1,
        cancelled: 1,
        averageWaitMinutes: 15,
        averageServiceMinutes: 12.5,
      }),
      expect.objectContaining({
        code: departmentB.code,
        totalTickets: 1,
        served: 1,
        waiting: 0,
        noShow: 0,
        cancelled: 0,
        averageWaitMinutes: 5,
        averageServiceMinutes: 5,
      }),
    ]));
    expect(departments.body.data.counterPerformance).toEqual(expect.arrayContaining([
      expect.objectContaining({ counterId: counterA._id.toString(), servedCount: 2, averageServiceMinutes: 12.5 }),
      expect.objectContaining({ counterId: counterB._id.toString(), servedCount: 1, averageServiceMinutes: 5 }),
    ]));

    const waiting = await authorized(adminToken, 'get', `/api/v1/dashboard/waiting-time?queueDate=${queueDate}`);
    expect(waiting.status).toBe(200);
    expect(waiting.body.data.overall).toEqual({
      averageWaitMinutes: 12.5,
      averageServiceMinutes: 10,
    });

    const noShow = await authorized(adminToken, 'get', `/api/v1/dashboard/no-show-rate?queueDate=${queueDate}`);
    expect(noShow.status).toBe(200);
    expect(noShow.body.data.overall).toEqual({
      noShowCount: 1,
      calledTickets: 4,
      noShowRate: 25,
    });
  });

  it('rejects PATIENT and STAFF from analytics endpoints', async () => {
    const patientToken = tokenFor(patientA);
    const staffToken = tokenFor(staffA);
    for (const token of [patientToken, staffToken]) {
      const response = await authorized(token, 'get', '/api/v1/dashboard/stats');
      expect(response.status).toBe(403);
    }
  });

  it('records notification lifecycle, SMS, deduplicates approaching turns, and isolates patients', async () => {
    const patientAToken = tokenFor(patientA);
    const patientBToken = tokenFor(patientB);
    const staffToken = tokenFor(staffA);

    const ticketA = await authorized(patientAToken, 'post', '/api/v1/tickets').send({
      departmentId: departmentA._id.toString(),
      patientName: 'Phase9 Patient A',
      patientPhone: '5551001',
    });
    expect(ticketA.status).toBe(201);
    const generated = await Notification.findOne({
      ticketId: ticketA.body.data._id,
      type: 'TOKEN_GENERATED',
      channel: 'IN_APP',
    });
    expect(generated).not.toBeNull();

    const called = await authorized(staffToken, 'post', '/api/v1/queues/call-next')
      .send({ counterId: counterA._id.toString() });
    expect(called.status).toBe(200);
    expect(called.body.data._id).toBe(ticketA.body.data._id);

    const calledRecords = await Notification.find({
      ticketId: ticketA.body.data._id,
      type: 'TOKEN_CALLED',
    });
    expect(calledRecords.some((record) => record.channel === 'IN_APP')).toBe(true);
    expect(calledRecords.some((record) => record.channel === 'SMS' && record.deliveryStatus === 'SIMULATED')).toBe(true);

    const ticketB = await authorized(patientBToken, 'post', '/api/v1/tickets').send({
      departmentId: departmentA._id.toString(),
      patientName: 'Phase9 Patient B',
      patientPhone: '5551002',
    });
    expect(ticketB.status).toBe(201);

    await notifyApproachingTurns({
      departmentId: departmentA._id,
      queueDate: getTodayQueueDate(),
      threshold: 2,
    });
    await notifyApproachingTurns({
      departmentId: departmentA._id,
      queueDate: getTodayQueueDate(),
      threshold: 2,
    });
    const approachingCount = await Notification.countDocuments({
      ticketId: ticketB.body.data._id,
      type: 'TURN_APPROACHING',
      channel: 'IN_APP',
    });
    expect(approachingCount).toBe(1);

    const forbidden = await authorized(patientBToken, 'get', `/api/v1/notifications/ticket/${ticketA.body.data._id}`);
    expect(forbidden.status).toBe(403);

    const myA = await authorized(patientAToken, 'get', '/api/v1/notifications/my');
    expect(myA.status).toBe(200);
    expect(myA.body.data.length).toBeGreaterThan(0);
    expect(myA.body.data.every((notification) => notification.patientId.toString() === patientA._id.toString())).toBe(true);
    expect(myA.body.data.every((notification) => notification.channel === 'IN_APP')).toBe(true);

    const ticketANotifications = await authorized(patientAToken, 'get', `/api/v1/notifications/ticket/${ticketA.body.data._id}`);
    expect(ticketANotifications.status).toBe(200);
    expect(ticketANotifications.body.data.every((notification) => notification.channel === 'IN_APP')).toBe(true);

    const start = await authorized(staffToken, 'patch', `/api/v1/queues/${ticketA.body.data._id}/start`).send({});
    expect(start.status).toBe(200);
    const complete = await authorized(staffToken, 'patch', `/api/v1/queues/${ticketA.body.data._id}/complete`).send({});
    expect(complete.status).toBe(200);
    expect(await Notification.exists({ ticketId: ticketA.body.data._id, type: 'TOKEN_COMPLETED', channel: 'IN_APP' })).not.toBeNull();

    const cancelled = await authorized(patientBToken, 'patch', `/api/v1/tickets/${ticketB.body.data._id}/cancel`).send({});
    expect(cancelled.status).toBe(200);
    expect(await Notification.exists({ ticketId: ticketB.body.data._id, type: 'TOKEN_CANCELLED', channel: 'IN_APP' })).not.toBeNull();

    const recallCandidate = await authorized(patientAToken, 'post', '/api/v1/tickets').send({
      departmentId: departmentA._id.toString(),
      patientName: 'Phase9 Recall',
      patientPhone: '5551001',
    });
    await authorized(staffToken, 'post', '/api/v1/queues/call-next')
      .send({ counterId: counterA._id.toString() });
    const recalled = await authorized(staffToken, 'patch', `/api/v1/tickets/${recallCandidate.body.data._id}/recall`)
      .send({ counterId: counterA._id.toString() });
    expect(recalled.status).toBe(200);
    expect(await Notification.exists({ ticketId: recallCandidate.body.data._id, type: 'TOKEN_CALLED', channel: 'IN_APP' })).not.toBeNull();
  });
});
