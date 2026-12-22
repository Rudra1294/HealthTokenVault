import mongoose from 'mongoose';
import { z } from 'zod';

export const ticketSchema = z.object({
  departmentId: z.string().refine(
    (value) => mongoose.isValidObjectId(value),
    'Department ID must be a valid ObjectId.',
  ),
  patientName: z.string().trim().min(2, 'Patient name must be at least 2 characters.')
    .max(100, 'Patient name must be 100 characters or fewer.')
    .transform((value) => value),
  patientPhone: z
  .string()
  .trim()
  .optional()
  .or(z.literal(""))
  .transform((val) => (val === "" ? undefined : val)),
  entryMethod: z.enum(['ONLINE', 'RECEPTION', 'KIOSK']).optional(),
}).strict();
