import { prisma } from '../../config/database.js';
import { ApiError } from '../../utils/ApiError.js';
import {
  dateToIsoDate,
  LABEL_TO_TASK_PRIORITY,
  LABEL_TO_TASK_STATUS,
  LABEL_TO_TASK_TYPE,
  normalizeEnumInput,
  TASK_PRIORITY_TO_LABEL,
  TASK_STATUS_TO_LABEL,
  TASK_TYPE_TO_LABEL,
} from '../../utils/enumMappers.js';

function formatTask(t) {
  return {
    id: t.id,
    title: t.title,
    notes: t.description || '',
    type: TASK_TYPE_TO_LABEL[t.type] || t.type,
    status: TASK_STATUS_TO_LABEL[t.status] || t.status,
    priority: TASK_PRIORITY_TO_LABEL[t.priority] || t.priority,
    dueDate: dateToIsoDate(t.dueDate),
    completedAt: t.completedAt ? t.completedAt.toISOString() : null,
    bookingRef: t.referenceRef || '',
    customerName: t.customer?.fullName || t.lead?.customerName || '',
    customerId: t.customerId,
    leadId: t.leadId,
    tripId: t.tripId,
    assignedTo: t.assignedToId || null,
    assignedToName: t.assignedTo?.fullName || 'Unassigned',
  };
}

const TASK_INCLUDE = {
  assignedTo: { select: { id: true, fullName: true } },
  customer: { select: { id: true, fullName: true } },
  lead: { select: { id: true, customerName: true } },
};

export async function listTasks({ status, priority, assignedTo }) {
  const where = {};
  if (status && status !== 'All' && status !== 'all') {
    where.status = normalizeEnumInput(status, LABEL_TO_TASK_STATUS, 'PENDING');
  }
  if (priority && priority !== 'All') {
    where.priority = normalizeEnumInput(priority, LABEL_TO_TASK_PRIORITY, 'MEDIUM');
  }
  if (assignedTo && assignedTo !== 'All') {
    where.assignedToId = assignedTo;
  }

  const rows = await prisma.task.findMany({
    where,
    include: TASK_INCLUDE,
    orderBy: [{ dueDate: 'asc' }, { createdAt: 'desc' }],
  });

  return rows.map(formatTask);
}

export async function getTaskById(id) {
  const task = await prisma.task.findUnique({ where: { id }, include: TASK_INCLUDE });
  if (!task) throw new ApiError(404, 'Task not found');
  return formatTask(task);
}

export async function createTask(payload) {
  const task = await prisma.$transaction(async (tx) => {
    const created = await tx.task.create({
      data: {
        title: payload.title,
        description: payload.description || payload.notes || null,
        type: normalizeEnumInput(payload.type, LABEL_TO_TASK_TYPE, 'CALL'),
        priority: normalizeEnumInput(payload.priority, LABEL_TO_TASK_PRIORITY, 'MEDIUM'),
        status: normalizeEnumInput(payload.status, LABEL_TO_TASK_STATUS, 'PENDING'),
        dueDate: payload.dueDate ? new Date(payload.dueDate) : null,
        referenceRef: payload.referenceRef || payload.bookingRef || null,
        assignedToId: payload.assignedTo || null,
        customerId: payload.customerId || null,
        leadId: payload.leadId || null,
        tripId: payload.tripId || null,
      },
      include: TASK_INCLUDE,
    });

    await tx.activity.create({
      data: {
        type: 'task',
        title: 'Task created',
        detail: `${created.title}${created.dueDate ? ` (Due: ${dateToIsoDate(created.dueDate)})` : ''}`,
        entityType: 'Task',
        entityId: created.id,
        customerId: created.customerId,
      },
    });

    return created;
  });

  return formatTask(task);
}

export async function updateTask(id, payload) {
  const existing = await prisma.task.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, 'Task not found');

  const data = {};
  if (payload.title !== undefined) data.title = payload.title;
  if (payload.description !== undefined || payload.notes !== undefined) {
    data.description = payload.description ?? payload.notes ?? null;
  }
  if (payload.type !== undefined) data.type = normalizeEnumInput(payload.type, LABEL_TO_TASK_TYPE, existing.type);
  if (payload.priority !== undefined) data.priority = normalizeEnumInput(payload.priority, LABEL_TO_TASK_PRIORITY, existing.priority);
  if (payload.status !== undefined) data.status = normalizeEnumInput(payload.status, LABEL_TO_TASK_STATUS, existing.status);
  if (payload.dueDate !== undefined) data.dueDate = payload.dueDate ? new Date(payload.dueDate) : null;
  if (payload.referenceRef !== undefined || payload.bookingRef !== undefined) {
    data.referenceRef = payload.referenceRef ?? payload.bookingRef ?? null;
  }
  if (payload.assignedTo !== undefined) data.assignedToId = payload.assignedTo || null;

  const updated = await prisma.task.update({ where: { id }, data, include: TASK_INCLUDE });
  return formatTask(updated);
}

export async function toggleCompleteTask(id) {
  const existing = await prisma.task.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, 'Task not found');

  const isCompleting = existing.status !== 'COMPLETED';
  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.task.update({
      where: { id },
      data: {
        status: isCompleting ? 'COMPLETED' : 'PENDING',
        completedAt: isCompleting ? new Date() : null,
      },
      include: TASK_INCLUDE,
    });

    if (isCompleting) {
      await tx.activity.create({
        data: {
          type: 'task',
          title: 'Task completed',
          detail: row.title,
          entityType: 'Task',
          entityId: row.id,
          customerId: row.customerId,
        },
      });
    }

    return row;
  });

  return formatTask(updated);
}
