import { z } from 'zod';

export const taskIdSchema = z.object({
  id: z.string().uuid('Invalid task ID format'),
});

export const createTaskSchema = z.object({
  title: z.string().trim().min(2, 'Task title is required').max(200),
  description: z.string().trim().max(2000).optional().nullable(),
  notes: z.string().trim().max(2000).optional().nullable(),
  type: z.string().trim().optional().default('Call'),
  priority: z.string().trim().optional().default('Medium'),
  status: z.string().trim().optional().default('Pending'),
  dueDate: z.string().optional().nullable(),
  referenceRef: z.string().trim().optional().nullable(),
  bookingRef: z.string().trim().optional().nullable(),
  assignedTo: z.string().uuid().optional().nullable(),
  customerId: z.string().uuid().optional().nullable(),
  leadId: z.string().uuid().optional().nullable(),
  tripId: z.string().uuid().optional().nullable(),
});

export const updateTaskSchema = createTaskSchema.partial();

export const listTasksQuerySchema = z.object({
  status: z.string().optional(),
  priority: z.string().optional(),
  assignedTo: z.string().optional(),
});
