import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().trim().min(1, 'Name is required.'),
  email: z.string().trim().email('A valid email is required.').transform((value) => value.toLowerCase()),
  phone: z.string().trim().optional(),
  password: z.string()
    .min(8, 'Password must be at least 8 characters.')
    .regex(/[A-Za-z]/, 'Password must contain at least one letter.')
    .regex(/[0-9]/, 'Password must contain at least one number.'),
});

export const loginSchema = z.object({
  email: z.string().trim().email('A valid email is required.').transform((value) => value.toLowerCase()),
  password: z.string().min(1, 'Password is required.'),
});
