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
const prefix = `no-show-test-${runId}-`;
const departmentCode = `N${Array.from(
  { length: 4 },
  () => String.fromCharCode(65 + Math.floor(Math.random() * 26)),
).join('')}`;

let department;
let patientA;
let patientB;
let receptionist;
let staffA;
let staffB;
let unassignedStaff;
let counterA;
let counterB;
let patientAToken;
let patientBToken;
let receptionistToken;
let staffAToken;
let staffBToken;
let unassignedStaffToken;

const tokenFor = (user) => jwt.sign(
  { userId: user._id.toString() },
  process.env.JWT_SECRET,
  { algorithm: 'HS256' },
);

const authorized = (token, method, path) => request(app)[method](path)
  .set('Authorization', `Bearer ${token}`);

const createTicket = (token, name, entryMethod) => authorized(
  token,
  'post',
  '/api/v1/tickets',
).send({
  departmentId: department._id.toString(),
  patientName: name,
  patientPhone: '5550190',
  ...(entryMethod ? { entryMethod } : {}),
});

describe('No-show and recall lifecycle', () => {
  beforeAll(async () => {
    const testDatabaseUri = process.env.MONGODB_TEST_URI;
    const testDatabaseName = testDatabaseUri
      ? new URL(testDatabaseUri).pathname.replace(/^\//, '')
      : '';
    if (!testDatabaseUri || testDatabaseName !== 'healthtokenvault_test') {
      throw new Error('MONGODB_TEST_URI must point to the healthtokenvault_test database.');
    }
    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET must be configured for no-show tests.');
    }

    await mongoose.connect(testDatabaseUri);
    [patientA, patientB, receptionist, staffA, staffB, unassignedStaff] = await User.create([
      { name: 'NoShow Patient A', email: `${prefix}patient-a@example.test`, password: 'unused', role: 'PATIENT' },
      { name: 'NoShow Patient B', email: `${prefix}patient-b@example.test`, password: 'unused', role: 'PATIENT' },
      { name: 'NoShow Reception', email: `${prefix}reception@example.test`, password: 'unused', role: 'RECEPTIONIST' },
      { name: 'NoShow Staff A', email: `${prefix}staff-a@example.test`, password: 'unused', role: 'STAFF' },
      { name: 'NoShow Staff B', email: `${prefix}staff-b@example.test`, password: 'unused', role: 'STAFF' },
      { name: 'NoShow Unassigned', email: `${prefix}unassigned@example.test`, password: 'unused', role: 'STAFF' },
    ]);
    department = await Department.create({
      name: `${prefix}department`,
      code: departmentCode,
      averageServiceTime: 10,
      noShowGraceMinutes: 2,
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
    unassignedStaffToken = tokenFor(unassignedStaff);
  });

  beforeEach(async () => {
    department.noShowGraceMinutes = 2;
    await department.save();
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
      await User.deleteMany({ email: { $regex: `^${prefix}` } });
      await mongoose.disconnect();
    }
  });

  it('enforces the grace period, marks NO_SHOW after it expires, and frees the counter', async () => {
    const first = await createTicket(patientAToken, 'Grace Patient A');
    const second = await createTicket(patientBToken, 'Grace Patient B');
    expect(first.status).toBe(201);
    expect(second.status).toBe(201);

    const called = await authorized(staffAToken, 'post', '/api/v1/queues/call-next')
      .send({ counterId: counterA._id.toString() });
    expect(called.status).toBe(200);

    const tooSoon = await authorized(
      staffAToken,
      'patch',
      `/api/v1/queues/${called.body.data._id}/no-show`,
    ).send({});
    expect(tooSoon.status).toBe(409);
    expect(tooSoon.body.message).toMatch(/remaining/i);

    await Ticket.updateOne(
      { _id: called.body.data._id },
      { $set: { calledAt: new Date(Date.now() - 3 * 60 * 1000) } },
    );
    const noShow = await authorized(
      staffAToken,
      'patch',
      `/api/v1/queues/${called.body.data._id}/no-show`,
    ).send({ remarks: 'Did not answer' });
    expect(noShow.status).toBe(200);
    expect(noShow.body.data.status).toBe('NO_SHOW');

    const next = await authorized(staffAToken, 'post', '/api/v1/queues/call-next')
      .send({ counterId: counterA._id.toString() });
    expect(next.status).toBe(200);
    expect(next.body.data._id).toBe(second.body.data._id);

    const event = await QueueEvent.findOne({
      ticketId: called.body.data._id,
      eventType: 'TICKET_NO_SHOW',
    });
    expect(event).not.toBeNull();
    expect(event.previousStatus).toBe('CALLED');
    expect(event.newStatus).toBe('NO_SHOW');
  });

  it('supports NO_SHOW to RECALLED to SERVING to COMPLETED and records every transition', async () => {
    department.noShowGraceMinutes = 0;
    await department.save();
    const ticket = await createTicket(patientAToken, 'Recall Lifecycle Patient');
    expect(ticket.status).toBe(201);
    const called = await authorized(staffAToken, 'post', '/api/v1/queues/call-next')
      .send({ counterId: counterA._id.toString() });
    expect(called.status).toBe(200);

    const noShow = await authorized(
      staffAToken,
      'patch',
      `/api/v1/queues/${ticket.body.data._id}/no-show`,
    ).send({});
    expect(noShow.status).toBe(200);

    const recalled = await authorized(
      staffAToken,
      'patch',
      `/api/v1/tickets/${ticket.body.data._id}/recall`,
    ).send({ counterId: counterA._id.toString(), remarks: 'Patient returned' });
    expect(recalled.status).toBe(200);
    expect(recalled.body.data.status).toBe('RECALLED');

    const serving = await authorized(
      staffAToken,
      'patch',
      `/api/v1/queues/${ticket.body.data._id}/start`,
    ).send({});
    expect(serving.status).toBe(200);
    expect(serving.body.data.status).toBe('SERVING');

    const completed = await authorized(
      staffAToken,
      'patch',
      `/api/v1/queues/${ticket.body.data._id}/complete`,
    ).send({});
    expect(completed.status).toBe(200);
    expect(completed.body.data.status).toBe('COMPLETED');

    const events = await authorized(
      staffAToken,
      'get',
      `/api/v1/tickets/${ticket.body.data._id}/events`,
    );
    expect(events.status).toBe(200);
    expect(events.body.data.map((event) => event.eventType)).toEqual([
      'TOKEN_GENERATED',
      'QUEUE_CALLED',
      'TICKET_NO_SHOW',
      'TICKET_RECALLED',
      'QUEUE_SERVING',
      'QUEUE_COMPLETED',
    ]);
  });

  it('allows CALLED to RECALLED on the assigned counter', async () => {
    const ticket = await createTicket(patientAToken, 'Called Recall Patient');
    await authorized(staffAToken, 'post', '/api/v1/queues/call-next')
      .send({ counterId: counterA._id.toString() });

    const recalled = await authorized(
      staffAToken,
      'patch',
      `/api/v1/tickets/${ticket.body.data._id}/recall`,
    ).send({ counterId: counterA._id.toString() });
    expect(recalled.status).toBe(200);
    expect(recalled.body.data.status).toBe('RECALLED');

    const publicStatus = await request(app).get(`/api/v1/queues/${department._id}/status`);
    expect(publicStatus.status).toBe(200);
    expect(publicStatus.body.data.nowServing).toEqual(expect.arrayContaining([
      expect.objectContaining({
        tokenNumber: ticket.body.data.tokenNumber,
        status: 'RECALLED',
      }),
    ]));
    for (const item of publicStatus.body.data.nowServing) {
      expect(item).not.toHaveProperty('patientName');
      expect(item).not.toHaveProperty('patientPhone');
      expect(item).not.toHaveProperty('patientId');
    }
  });

  it('rejects recalls for busy counters and invalid statuses', async () => {
    department.noShowGraceMinutes = 0;
    await department.save();
    const noShowTicket = await createTicket(patientAToken, 'Busy Recall A');
    await authorized(staffAToken, 'post', '/api/v1/queues/call-next')
      .send({ counterId: counterA._id.toString() });
    await authorized(
      staffAToken,
      'patch',
      `/api/v1/queues/${noShowTicket.body.data._id}/no-show`,
    ).send({});

    const activeTicket = await createTicket(patientBToken, 'Busy Recall B');
    await authorized(staffAToken, 'post', '/api/v1/queues/call-next')
      .send({ counterId: counterA._id.toString() });

    const waitingTicket = await createTicket(patientBToken, 'Waiting Invalid Recall');
    const busyRecall = await authorized(
      staffAToken,
      'patch',
      `/api/v1/tickets/${noShowTicket.body.data._id}/recall`,
    ).send({ counterId: counterA._id.toString() });
    expect(busyRecall.status).toBe(409);
    expect(busyRecall.body.message).toMatch(/busy/i);

    const waitingRecall = await authorized(
      staffAToken,
      'patch',
      `/api/v1/tickets/${waitingTicket.body.data._id}/recall`,
    ).send({ counterId: counterA._id.toString() });
    expect(waitingRecall.status).toBe(409);
  });

  it('denies patients and unassigned staff', async () => {
    const ticket = await createTicket(patientAToken, 'Unauthorized Patient');
    await authorized(staffAToken, 'post', '/api/v1/queues/call-next')
      .send({ counterId: counterA._id.toString() });

    const patientNoShow = await authorized(
      patientAToken,
      'patch',
      `/api/v1/queues/${ticket.body.data._id}/no-show`,
    ).send({});
    expect(patientNoShow.status).toBe(403);

    const patientRecall = await authorized(
      patientAToken,
      'patch',
      `/api/v1/tickets/${ticket.body.data._id}/recall`,
    ).send({});
    expect(patientRecall.status).toBe(403);

    const unassignedNoShow = await authorized(
      unassignedStaffToken,
      'patch',
      `/api/v1/queues/${ticket.body.data._id}/no-show`,
    ).send({});
    expect(unassignedNoShow.status).toBe(403);

    const unassignedRecall = await authorized(
      unassignedStaffToken,
      'patch',
      `/api/v1/tickets/${ticket.body.data._id}/recall`,
    ).send({ counterId: counterA._id.toString() });
    expect(unassignedRecall.status).toBe(403);
  });
});
