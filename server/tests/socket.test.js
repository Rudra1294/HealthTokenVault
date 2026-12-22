import 'dotenv/config';
import { createServer } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { io as createSocketClient } from 'socket.io-client';
import app from '../src/app.js';
import { initSocket, getIO } from '../src/config/socket.js';
import Department from '../src/models/Department.js';
import QueueEvent from '../src/models/QueueEvent.js';
import QueueSequence from '../src/models/QueueSequence.js';
import Ticket from '../src/models/Ticket.js';
import User from '../src/models/User.js';

const runId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const prefix = `socket-test-${runId}-`;
const departmentCode = `S${Array.from(
  { length: 4 },
  () => String.fromCharCode(65 + Math.floor(Math.random() * 26)),
).join('')}`;

let httpServer;
let socketClient;
let department;
let patient;
let patientToken;

describe('Socket.IO real-time queue updates', () => {
  beforeAll(async () => {
    const testDatabaseUri = process.env.MONGODB_TEST_URI;
    const testDatabaseName = testDatabaseUri
      ? new URL(testDatabaseUri).pathname.replace(/^\//, '')
      : '';
    if (!testDatabaseUri || testDatabaseName !== 'healthtokenvault_test') {
      throw new Error('MONGODB_TEST_URI must point to the healthtokenvault_test database.');
    }
    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET must be configured for Socket.IO tests.');
    }

    await mongoose.connect(testDatabaseUri);
    patient = await User.create({
      name: 'Socket Patient',
      email: `${prefix}patient@example.test`,
      password: 'unused',
      role: 'PATIENT',
    });
    department = await Department.create({
      name: `${prefix}department`,
      code: departmentCode,
      averageServiceTime: 10,
    });
    patientToken = jwt.sign(
      { userId: patient._id.toString() },
      process.env.JWT_SECRET,
      { algorithm: 'HS256' },
    );

    httpServer = createServer(app);
    initSocket(httpServer);
    await new Promise((resolve) => httpServer.listen(0, '127.0.0.1', resolve));

    const address = httpServer.address();
    socketClient = createSocketClient(`http://127.0.0.1:${address.port}`, {
      transports: ['websocket'],
      reconnection: false,
    });
    await new Promise((resolve, reject) => {
      socketClient.once('connect', resolve);
      socketClient.once('connect_error', reject);
    });
    socketClient.emit('join:department', department._id.toString());
  });

  afterAll(async () => {
    if (socketClient?.connected) socketClient.disconnect();
    const io = getIO();
    if (io) await io.close();
    if (httpServer?.listening) {
      await new Promise((resolve) => httpServer.close(resolve));
    }

    if (mongoose.connection.readyState === 1) {
      const tickets = await Ticket.find({ departmentId: department?._id }).select('_id').lean();
      const ticketIds = tickets.map(({ _id }) => _id);
      if (ticketIds.length) {
        await QueueEvent.deleteMany({ ticketId: { $in: ticketIds } });
        await Ticket.deleteMany({ _id: { $in: ticketIds } });
      }
      if (department?._id) {
        await QueueSequence.deleteMany({ departmentId: department._id });
        await Department.deleteOne({ _id: department._id });
      }
      await User.deleteMany({ email: `${prefix}patient@example.test` });
      await mongoose.disconnect();
    }
  });

  it('broadcasts a privacy-safe queue update after real-time ticket creation', async () => {
    const eventPromise = new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Timed out waiting for queue:updated')), 3000);
      socketClient.once('queue:updated', (payload) => {
        clearTimeout(timeout);
        resolve(payload);
      });
    });

    const response = await request(app)
      .post('/api/v1/tickets')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        departmentId: department._id.toString(),
        patientName: 'Socket Private Patient',
        patientPhone: '5550199',
        entryMethod: 'ONLINE',
      });

    expect(response.status).toBe(201);
    const payload = await eventPromise;
    expect(payload.tokenNumber).toMatch(new RegExp(`^${departmentCode}-`));
    expect(payload.status).toBe('WAITING');
    expect(payload).not.toHaveProperty('patientName');
    expect(payload).not.toHaveProperty('patientPhone');
    expect(payload).not.toHaveProperty('email');
    expect(Object.keys(payload).sort()).toEqual([
      'counterId',
      'departmentId',
      'eventType',
      'status',
      'ticketId',
      'timestamp',
      'tokenNumber',
    ]);
  });
});
