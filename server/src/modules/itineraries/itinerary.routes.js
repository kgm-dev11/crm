import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/database.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { validate } from '../../middleware/validate.js';
import { ApiError } from '../../utils/ApiError.js';
import { requirePermission } from '../auth/auth.middleware.js';
import { dateToIsoDate } from '../../utils/enumMappers.js';

const router = Router();

const dayItemSchema = z.object({
  title: z.string().trim().min(1),
  type: z.enum(['SIGHTSEEING', 'TRANSFER', 'HOTEL_CHECKIN', 'HOTEL_CHECKOUT', 'MEAL', 'ACTIVITY', 'LEISURE', 'OTHER']).default('ACTIVITY'),
  description: z.string().optional().nullable(),
});

const daySchema = z.object({
  dayNumber: z.coerce.number().int().min(1),
  title: z.string().trim().min(1),
  hotelName: z.string().optional().nullable(),
  transport: z.string().optional().nullable(),
  meals: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  items: z.array(dayItemSchema).optional().default([]),
});

const createItinerarySchema = z.object({
  title: z.string().trim().min(2).max(160),
  summary: z.string().optional().nullable(),
  destination: z.string().trim().max(120).optional().nullable(),
  travelDate: z.string().optional().nullable(),
  returnDate: z.string().optional().nullable(),
  travellers: z.coerce.number().int().min(1).optional().nullable(),
  notes: z.string().optional().nullable(),
  tripId: z.string().uuid().optional().nullable(),
  packageId: z.string().uuid().optional().nullable(),
  days: z.array(daySchema).optional().default([]),
});

function formatItinerary(it) {
  return {
    id: it.id,
    title: it.title,
    summary: it.summary || '',
    notes: it.trip?.notes || it.summary || '',
    version: it.version,
    tripId: it.tripId,
    customerId: it.trip?.customerId || null,
    destination: it.trip?.destination || '',
    travelDate: dateToIsoDate(it.trip?.startDate),
    returnDate: dateToIsoDate(it.trip?.endDate),
    travellers: it.trip ? it.trip.adultsCount + it.trip.childrenCount : 0,
    durationDays: it.days.length,
    days: it.days.map((d) => ({
      id: d.id,
      dayNumber: d.dayNumber,
      title: d.title,
      hotel: d.hotelName || '',
      transport: d.transport || '',
      meals: d.meals || '',
      notes: d.notes || '',
      activities: d.items.map((item) => item.title),
      items: d.items.map((item) => ({
        id: item.id,
        title: item.title,
        type: item.type,
        description: item.description || '',
      })),
    })),
  };
}

const ITINERARY_INCLUDE = {
  trip: true,
  days: {
    orderBy: { dayNumber: 'asc' },
    include: { items: { orderBy: { sortOrder: 'asc' } } },
  },
};

router.get(
  '/',
  requirePermission('itinerary.view'),
  asyncHandler(async (_req, res) => {
    const rows = await prisma.itinerary.findMany({
      include: ITINERARY_INCLUDE,
      orderBy: { updatedAt: 'desc' },
    });
    res.status(200).json({ success: true, data: rows.map(formatItinerary) });
  })
);

router.get(
  '/:id',
  requirePermission('itinerary.view'),
  asyncHandler(async (req, res) => {
    const row = await prisma.itinerary.findUnique({
      where: { id: req.params.id },
      include: ITINERARY_INCLUDE,
    });
    if (!row) throw new ApiError(404, 'Itinerary not found');
    res.status(200).json({ success: true, data: formatItinerary(row) });
  })
);

router.post(
  '/',
  requirePermission('itinerary.create'),
  validate({ body: createItinerarySchema }),
  asyncHandler(async (req, res) => {
    const created = await prisma.$transaction(async (tx) => {
      const it = await tx.itinerary.create({
        data: {
          title: req.body.title,
          summary: req.body.summary || null,
          tripId: req.body.tripId || null,
          packageId: req.body.packageId || null,
        },
      });

      for (const day of req.body.days) {
        const createdDay = await tx.itineraryDay.create({
          data: {
            itineraryId: it.id,
            dayNumber: day.dayNumber,
            title: day.title,
            hotelName: day.hotelName || null,
            transport: day.transport || null,
            meals: day.meals || null,
            notes: day.notes || null,
          },
        });

        if (day.items?.length) {
          await tx.itineraryItem.createMany({
            data: day.items.map((item, idx) => ({
              itineraryDayId: createdDay.id,
              title: item.title,
              type: item.type || 'ACTIVITY',
              description: item.description || null,
              sortOrder: idx + 1,
            })),
          });
        }
      }

      return tx.itinerary.findUnique({ where: { id: it.id }, include: ITINERARY_INCLUDE });
    });

    res.status(201).json({ success: true, data: formatItinerary(created) });
  })
);

router.put(
  '/:id',
  requirePermission('itinerary.edit'),
  validate({ body: createItinerarySchema.partial() }),
  asyncHandler(async (req, res) => {
    const existing = await prisma.itinerary.findUnique({ where: { id: req.params.id } });
    if (!existing) throw new ApiError(404, 'Itinerary not found');

    const updated = await prisma.$transaction(async (tx) => {
      await tx.itinerary.update({
        where: { id: existing.id },
        data: {
          ...(req.body.title !== undefined ? { title: req.body.title } : {}),
          ...(req.body.summary !== undefined ? { summary: req.body.summary || null } : {}),
          ...(req.body.notes !== undefined && !existing.tripId ? { summary: req.body.notes || null } : {}),
          version: existing.version + 1,
        },
      });

      if (existing.tripId) {
        const tripPatch = {};
        if (req.body.destination) tripPatch.destination = req.body.destination;
        if (req.body.travelDate) tripPatch.startDate = new Date(req.body.travelDate);
        if (req.body.returnDate) tripPatch.endDate = new Date(req.body.returnDate);
        if (req.body.notes !== undefined) tripPatch.notes = req.body.notes || null;
        if (req.body.travellers !== undefined && req.body.travellers >= 1) {
          const currentTrip = await tx.trip.findUnique({ where: { id: existing.tripId } });
          if (currentTrip) {
            const nextAdults = Math.max(1, req.body.travellers - (currentTrip.childrenCount || 0));
            tripPatch.adultsCount = nextAdults;
          }
        }
        if (Object.keys(tripPatch).length > 0) {
          await tx.trip.update({ where: { id: existing.tripId }, data: tripPatch });
        }
      }

      if (Array.isArray(req.body.days)) {
        await tx.itineraryDay.deleteMany({ where: { itineraryId: existing.id } });
        for (const day of req.body.days) {
          const createdDay = await tx.itineraryDay.create({
            data: {
              itineraryId: existing.id,
              dayNumber: day.dayNumber,
              title: day.title,
              hotelName: day.hotelName || null,
              transport: day.transport || null,
              meals: day.meals || null,
              notes: day.notes || null,
            },
          });
          if (day.items?.length) {
            await tx.itineraryItem.createMany({
              data: day.items.map((item, idx) => ({
                itineraryDayId: createdDay.id,
                title: item.title,
                type: item.type || 'ACTIVITY',
                description: item.description || null,
                sortOrder: idx + 1,
              })),
            });
          }
        }
      }

      return tx.itinerary.findUnique({ where: { id: existing.id }, include: ITINERARY_INCLUDE });
    });

    res.status(200).json({ success: true, data: formatItinerary(updated) });
  })
);

export default router;
