import { z } from 'zod';

export const customerIdSchema = z.object({
  id: z.string().uuid('Invalid customer ID format'),
});

export const createCustomerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  phone: z.string().trim().min(7, 'Valid phone number is required').max(30),
  email: z.string().trim().email('Invalid email address').optional().or(z.literal('')),
  whatsappNumber: z.string().trim().max(30).optional().nullable(),
  address: z.string().trim().max(300).optional().nullable(),
  city: z.string().trim().max(80).optional().nullable(),
  state: z.string().trim().max(80).optional().nullable(),
  country: z.string().trim().max(80).default('India'),
  preferredDestination: z.string().trim().max(120).optional().nullable(),
  preferences: z.string().trim().max(1000).optional().nullable(),
  note: z.string().trim().max(2000).optional().nullable(),
});

export const updateCustomerSchema = createCustomerSchema.partial();

export const listCustomersQuerySchema = z.object({
  search: z.string().optional(),
  archived: z.enum(['false', 'true', 'only', 'all']).optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(50),
});
