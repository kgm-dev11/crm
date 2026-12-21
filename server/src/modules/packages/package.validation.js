import { z } from 'zod';

export const packageIdSchema = z.object({
  id: z.string().uuid('Invalid package ID format'),
});

export const createPackageSchema = z.object({
  name: z.string().trim().min(2, 'Package name is required').max(150),
  destination: z.string().trim().min(2, 'Destination is required').max(150),
  category: z.string().trim().default('Family'),
  durationDays: z.coerce.number().int().min(1).default(4),
  durationNights: z.coerce.number().int().min(0).default(3),
  startingPrice: z.coerce.number().min(0).default(0),
  priceUnit: z.string().trim().default('per person'),
  accommodation: z.string().trim().max(500).optional().nullable(),
  transportation: z.string().trim().max(500).optional().nullable(),
  activities: z.array(z.string().trim()).optional().default([]),
  description: z.string().trim().max(2000).optional().nullable(),
  status: z.string().trim().optional().default('Active'),
});

export const updatePackageSchema = createPackageSchema.partial();

export const listPackagesQuerySchema = z.object({
  search: z.string().optional(),
  category: z.string().optional(),
  status: z.string().optional(),
  archived: z.enum(['false', 'true', 'only', 'all']).optional(),
});
