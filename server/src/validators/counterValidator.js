import mongoose from 'mongoose';
import { z } from 'zod';

const objectIdSchema = z.string().refine(
  (value) => mongoose.isValidObjectId(value),
  'Must be a valid ObjectId.',
);

const counterFields = {
  counterName: z.string().trim().min(1, 'Counter name is required.'),
  counterNumber: z.number().int().positive('Counter number must be a positive integer.'),
  departmentId: objectIdSchema,
  assignedStaffId: objectIdSchema.nullable().optional(),
};

export const createCounterSchema = z.object(counterFields).strict();

export const updateCounterSchema = z.object(
  Object.fromEntries(Object.entries(counterFields).map(([field, schema]) => [
    field,
    field === 'assignedStaffId' ? schema : schema.optional(),
  ])),
).strict().refine((value) => Object.keys(value).length > 0, 'At least one field is required.');

export const counterAvailabilitySchema = z.object({
  isAvailable: z.boolean(),
}).strict();
