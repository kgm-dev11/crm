import { z } from 'zod';

export const leadIdSchema = z.object({
  id: z.string().uuid('Invalid lead ID format'),
});

export const createLeadSchema = z.object({
  customerName: z.string().trim().min(2, 'Customer name is required').max(120),
  phone: z.string().trim().min(7, 'Valid phone number is required').max(30),
  email: z.string().trim().email('Invalid email address').optional().or(z.literal('')),
  destination: z.string().trim().min(2, 'Destination is required').max(120),
  travelDate: z.string().optional().nullable(),
  returnDate: z.string().optional().nullable(),
  adults: z.coerce.number().int().min(1).default(1),
  children: z.coerce.number().int().min(0).default(0),
  budget: z.coerce.number().min(0).optional().default(0),
  source: z.string().trim().optional().default('WhatsApp'),
  assignedTo: z.string().uuid().optional().nullable(),
  status: z.string().trim().optional().default('New'),
  notes: z.string().trim().max(2000).optional().nullable(),
  customerId: z.string().uuid().optional().nullable(),
});

export const updateLeadSchema = createLeadSchema.partial();

export const updateLeadStatusSchema = z.object({
  status: z.string().trim().min(1, 'Status is required'),
});

export const listLeadsQuerySchema = z.object({
  search: z.string().optional(),
  status: z.string().optional(),
  source: z.string().optional(),
  assignedTo: z.string().optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(50),
});
