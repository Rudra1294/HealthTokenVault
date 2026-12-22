import { z } from 'zod';

const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM time format.');

const departmentFields = {
  name: z.string().trim().min(1, 'Name is required.'),
  code: z.string().trim().toUpperCase().regex(/^[A-Z]{2,5}$/, 'Code must contain 2–5 uppercase letters.'),
  description: z.string().trim().optional(),
  averageServiceTime: z.number().positive('Average service time must be positive.').optional(),
  noShowGraceMinutes: z.number().int('No-show grace period must be a whole number.')
    .min(0, 'No-show grace period cannot be negative.')
    .max(60, 'No-show grace period cannot exceed 60 minutes.')
    .optional(),
  openingTime: timeSchema.optional(),
  closingTime: timeSchema.optional(),
  isActive: z.boolean().optional(),
  acceptingTokens: z.boolean().optional(),
};

export const createDepartmentSchema = z.object(departmentFields).strict();

export const updateDepartmentSchema = z.object(
  Object.fromEntries(Object.entries(departmentFields).map(([key, schema]) => [key, schema.optional()])),
).strict().refine((value) => Object.keys(value).length > 0, 'At least one field is required.');

export const toggleDepartmentSchema = z.object({
  field: z.enum(['isActive', 'acceptingTokens']).optional(),
}).strict();
