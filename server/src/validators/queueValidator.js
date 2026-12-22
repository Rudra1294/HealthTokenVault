import mongoose from 'mongoose';
import { z } from 'zod';

export const callNextSchema = z.object({
  counterId: z.string().refine(
    (value) => mongoose.isValidObjectId(value),
    'Counter ID must be a valid ObjectId.',
  ),
}).strict();

export const noShowSchema = z.object({
  remarks: z.string().trim().max(200, 'Remarks cannot exceed 200 characters.').optional(),
}).strict();
