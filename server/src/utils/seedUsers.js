import 'dotenv/config';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import connectDB from '../config/db.js';
import User from '../models/User.js';

const demoUsers = [
  {
    name: 'HealthTokenVault Demo Admin',
    email: 'admin@healthtokenvault.local',
    password: 'DemoAdmin2026!',
    role: 'ADMIN',
  },
  {
    name: 'HealthTokenVault Demo Receptionist',
    email: 'receptionist@healthtokenvault.local',
    password: 'DemoReception2026!',
    role: 'RECEPTIONIST',
  },
  {
    name: 'HealthTokenVault Demo Staff',
    email: 'staff@healthtokenvault.local',
    password: 'DemoStaff2026!',
    role: 'STAFF',
  },
];

const seedUsers = async () => {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Demo users cannot be seeded in production.');
  }

  await connectDB();

  for (const demoUser of demoUsers) {
    const password = await bcrypt.hash(demoUser.password, 12);
    await User.updateOne(
      { email: demoUser.email },
      {
        $setOnInsert: {
          ...demoUser,
          password,
          isActive: true,
        },
      },
      { upsert: true },
    );
  }

  console.info('Development-only HealthTokenVault demo credentials:');
  for (const { email, password, role } of demoUsers) {
    console.info(`${role}: ${email} / ${password}`);
  }
};

seedUsers()
  .catch((error) => {
    console.error(`Demo user seeding failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
