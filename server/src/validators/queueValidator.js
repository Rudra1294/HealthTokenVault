import mongoose from 'mongoose';
import { z } from 'zod';

export const callNextSchema = z.object({
  counterId: z.string().refine(
    (value) => mongoose.isValidObjectId(value),
    'Counter ID must be a valid ObjectId.',
  ),
}).strict();
