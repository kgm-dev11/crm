import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  INITIAL_ACTIVITIES,
  INITIAL_BOOKINGS,
  INITIAL_CUSTOMERS,
  INITIAL_DOCUMENTS,
  INITIAL_EMPLOYEES,
  INITIAL_EXPENSES,
  INITIAL_INVOICES,
  INITIAL_ITINERARIES,
  INITIAL_LEADS,
  INITIAL_OPERATIONS,
  INITIAL_PACKAGES,
  INITIAL_PAYMENTS,
  INITIAL_QUOTATIONS,
  INITIAL_SUPPLIERS,
  INITIAL_TASKS,
  MONTHLY_TRENDS,
  POPULAR_DESTINATIONS,
} from '@/data/seedData';
import { crmApi } from '@/services/crmApi';
import { useAuth } from '@/context/AuthContext';
import { generateId } from '@/lib/utils';

const CrmContext = createContext(null);

function makeInitialState() {
  return {
    apiConnected: false,
    apiLoading: true,
    apiError: null,
    dashboardSummary: null,
    dashboardRevenue: null,
    upcomingTripsLive: null,

    employees: INITIAL_EMPLOYEES,
    customers: INITIAL_CUSTOMERS,
    leads: INITIAL_LEADS,
    trips: [],
    packages: INITIAL_PACKAGES,
    itineraries: INITIAL_ITINERARIES,
    quotations: INITIAL_QUOTATIONS,
    bookings: INITIAL_BOOKINGS,
    suppliers: INITIAL_SUPPLIERS,
    operations: INITIAL_OPERATIONS,
    invoices: INITIAL_INVOICES,
    payments: INITIAL_PAYMENTS,
    expenses: INITIAL_EXPENSES,
    tasks: INITIAL_TASKS,
    documents: INITIAL_DOCUMENTS,
    activities: INITIAL_ACTIVITIES,
    monthlyTrends: MONTHLY_TRENDS,
    popularDestinations: POPULAR_DESTINATIONS,
  };
}

export function CrmProvider({ children }) {
  const { authenticated, can } = useAuth();
  const [state, setState] = useState(makeInitialState);

  const safeFetch = useCallback((allowed, fn, fallback = []) => {
    if (!allowed) return Promise.resolve(fallback);
    return fn().catch(() => fallback);
  }, []);

  const refreshFromApi = useCallback(async () => {
    if (!authenticated) {
      setState((prev) => ({ ...prev, apiLoading: false }));
      return;
    }
    try {
      const [
        employees,
        customers,
        leads,
        trips,
        tasks,
        packages,
        itineraries,
        quotations,
        bookings,
        payments,
        operations,
        activities,
        dashboardSummary,
        dashboardRevenue,
        upcomingTripsLive,
      ] = await Promise.all([
        safeFetch(can('employee.view'), () => crmApi.getEmployees(), []),
        safeFetch(can('customer.view'), () => crmApi.getCustomers({ limit: 100 }), []),
        safeFetch(can('lead.view'), () => crmApi.getLeads({ limit: 100 }), []),
        safeFetch(can('trip.view'), () => crmApi.getTrips(), []),
        safeFetch(can('task.view'), () => crmApi.getTasks(), []),
        safeFetch(can('package.view'), () => crmApi.getPackages(), []),
        safeFetch(can('itinerary.view'), () => crmApi.getItineraries(), []),
        safeFetch(can('quotation.view'), () => crmApi.getQuotations(), []),
        safeFetch(can('booking.view'), () => crmApi.getBookings(), []),
        safeFetch(can('payment.view'), () => crmApi.getPayments(), []),
        safeFetch(can('operation.view'), () => crmApi.getOperations(), []),
        safeFetch(can('dashboard.view'), () => crmApi.getRecentActivities(), []),
        safeFetch(can('dashboard.view'), () => crmApi.getDashboardSummary(), null),
        safeFetch(can('dashboard.view'), () => crmApi.getDashboardRevenue(), null),
        safeFetch(can('dashboard.view'), () => crmApi.getUpcomingTrips(), null),
      ]);

      setState((prev) => ({
        ...prev,
        apiConnected: true,
        apiLoading: false,
        apiError: null,
        employees: employees?.length ? employees : prev.employees,
        customers: customers || [],
        leads: leads || [],
        trips: trips || [],
        tasks: tasks || [],
        packages: packages || [],
        itineraries: itineraries || [],
        quotations: quotations || [],
        bookings: bookings || [],
        payments: payments || [],
        operations: operations || [],
        activities: activities || [],
        dashboardSummary,
        dashboardRevenue,
        upcomingTripsLive,
      }));
    } catch (err) {
      setState((prev) => ({
        ...prev,
        apiConnected: false,
        apiLoading: false,
        apiError: err.friendlyMessage || 'Backend API unavailable — showing demo data.',
      }));
    }
  }, [authenticated, can, safeFetch]);

  useEffect(() => {
    if (authenticated) {
      refreshFromApi();
    } else {
      setState(makeInitialState());
    }
  }, [authenticated, refreshFromApi]);

  const pushActivity = useCallback((prev, title, detail, type = 'general', customerId = null) => {
    const entry = {
      id: generateId('act'),
      title,
      detail,
      time: 'Just now',
      type,
      customerId,
    };
    return [entry, ...prev.activities].slice(0, 30);
  }, []);

  // --- Leads (Real API when connected) ---
  const addLead = useCallback(
    async (payload) => {
      if (state.apiConnected) {
        const created = await crmApi.createLead({
          ...payload,
          assignedTo:
            payload.assignedTo && /^[0-9a-f-]{36}$/i.test(payload.assignedTo)
              ? payload.assignedTo
              : null,
        });
        await refreshFromApi();
        return created;
      }

      let created = null;
      setState((prev) => {
        const nextNum = 421 + prev.leads.length;
        created = {
          id: generateId('lead'),
          ref: `LD-2026-0${nextNum}`,
          customerId: payload.customerId || null,
          ...payload,
          adults: Number(payload.adults) || 1,
          children: Number(payload.children) || 0,
          budget: Number(payload.budget) || 0,
          createdAt: new Date().toISOString().slice(0, 10),
        };
        return {
          ...prev,
          leads: [created, ...prev.leads],
          activities: pushActivity(
            prev,
            'New lead created',
            `${created.ref} — ${created.customerName} · ${created.destination}`,
            'lead',
            created.customerId
          ),
        };
      });
      return created;
    },
    [state.apiConnected, refreshFromApi, pushActivity]
  );

  const updateLead = useCallback(
    async (id, patch) => {
      if (state.apiConnected) {
        if (Object.keys(patch).length === 1 && patch.status) {
          await crmApi.updateLeadStatus(id, patch.status);
        } else {
          await crmApi.updateLead(id, {
            ...patch,
            ...(patch.assignedTo !== undefined
              ? {
                  assignedTo:
                    patch.assignedTo && /^[0-9a-f-]{36}$/i.test(patch.assignedTo)
                      ? patch.assignedTo
                      : null,
                }
              : {}),
          });
        }
        await refreshFromApi();
        return;
      }

      setState((prev) => {
        const target = prev.leads.find((l) => l.id === id);
        if (!target) return prev;
        const updated = { ...target, ...patch };
        return {
          ...prev,
          leads: prev.leads.map((l) => (l.id === id ? updated : l)),
          activities: pushActivity(
            prev,
            patch.status && patch.status !== target.status
              ? `Lead moved to ${patch.status}`
              : 'Lead updated',
            `${target.ref} — ${updated.customerName} (${updated.destination})`,
            'lead',
            updated.customerId
          ),
        };
      });
    },
    [state.apiConnected, refreshFromApi, pushActivity]
  );

  const deleteLead = useCallback(
    async (id) => {
      if (state.apiConnected) {
        await crmApi.deleteLead(id);
        await refreshFromApi();
        return;
      }
      setState((prev) => ({
        ...prev,
        leads: prev.leads.filter((l) => l.id !== id),
      }));
    },
    [state.apiConnected, refreshFromApi]
  );

  const ensureCustomerFromLead = useCallback(
    async (leadId) => {
      const lead = state.leads.find((l) => l.id === leadId);
      if (!lead) return null;
      if (lead.customerId) return lead.customerId;

      if (state.apiConnected) {
        const created = await crmApi.createCustomer({
          fullName: lead.customerName,
          phone: lead.phone,
          email: lead.email || '',
          preferredDestination: lead.destination,
          note: lead.notes || '',
        });
        await crmApi.updateLead(lead.id, { customerId: created.id });
        await refreshFromApi();
        return created.id;
      }

      const customerId = generateId('cust');
      setState((prev) => {
        const newCustomer = {
          id: customerId,
          code: `PVC-2026-00${42 + prev.customers.length}`,
          name: lead.customerName,
          phone: lead.phone,
          email: lead.email || '',
          city: 'India',
          state: '',
          preferredDestination: lead.destination,
          preferences: '',
          notes: lead.notes || '',
          createdAt: new Date().toISOString().slice(0, 10),
          travellers: [],
        };
        return {
          ...prev,
          customers: [newCustomer, ...prev.customers],
          leads: prev.leads.map((l) => (l.id === leadId ? { ...l, customerId } : l)),
        };
      });
      return customerId;
    },
    [state.leads, state.apiConnected, refreshFromApi]
  );

  // --- Customers ---
  const addCustomerNote = useCallback(
    async (customerId, note) => {
      if (state.apiConnected) {
        await crmApi.updateCustomer(customerId, { note });
        await refreshFromApi();
        return;
      }
      setState((prev) => ({
        ...prev,
        customers: prev.customers.map((c) =>
          c.id === customerId ? { ...c, notes: note } : c
        ),
      }));
    },
    [state.apiConnected, refreshFromApi]
  );

  // --- Tasks (Real API when connected) ---
  const addTask = useCallback(
    async (payload) => {
      if (state.apiConnected) {
        await crmApi.createTask({
          ...payload,
          assignedTo:
            payload.assignedTo && /^[0-9a-f-]{36}$/i.test(payload.assignedTo)
              ? payload.assignedTo
              : null,
        });
        await refreshFromApi();
        return;
      }
      setState((prev) => ({
        ...prev,
        tasks: [{ id: generateId('task'), status: 'Pending', ...payload }, ...prev.tasks],
      }));
    },
    [state.apiConnected, refreshFromApi]
  );

  const updateTask = useCallback(
    async (id, patch) => {
      if (state.apiConnected) {
        await crmApi.updateTask(id, patch);
        await refreshFromApi();
        return;
      }
      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)),
      }));
    },
    [state.apiConnected, refreshFromApi]
  );

  const toggleTaskComplete = useCallback(
    async (id) => {
      if (state.apiConnected) {
        await crmApi.toggleTaskComplete(id);
        await refreshFromApi();
        return;
      }
      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === id
            ? { ...t, status: t.status === 'Completed' ? 'Pending' : 'Completed' }
            : t
        ),
      }));
    },
    [state.apiConnected, refreshFromApi]
  );

  const deleteTask = useCallback((id) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== id),
    }));
  }, []);

  // --- Packages (Real API when connected) ---
  const addPackage = useCallback(
    async (payload) => {
      if (state.apiConnected) {
        await crmApi.createPackage(payload);
        await refreshFromApi();
        return;
      }
      setState((prev) => ({
        ...prev,
        packages: [
          {
            id: generateId('pkg'),
            code: `PVP-NEW-0${prev.packages.length + 1}`,
            status: 'Active',
            priceUnit: 'per person',
            ...payload,
            durationDays: Number(payload.durationDays) || 4,
            durationNights: Number(payload.durationNights) || 3,
            startingPrice: Number(payload.startingPrice) || 0,
          },
          ...prev.packages,
        ],
      }));
    },
    [state.apiConnected, refreshFromApi]
  );

  const convertLeadToCustomerAndTrip = useCallback(
    async (leadId) => {
      if (state.apiConnected) {
        const result = await crmApi.convertLead(leadId, { createTrip: true });
        await refreshFromApi();
        return result;
      }
      const customerId = await ensureCustomerFromLead(leadId);
      return { customer: { id: customerId }, trip: null };
    },
    [state.apiConnected, refreshFromApi, ensureCustomerFromLead]
  );

  // --- Itineraries (Real API when connected) ---
  const saveItinerary = useCallback(
    async (itinerary) => {
      if (state.apiConnected) {
        const payload = {
          title: itinerary.title,
          summary: itinerary.summary || '',
          destination: itinerary.destination || undefined,
          travelDate: itinerary.travelDate || undefined,
          returnDate: itinerary.returnDate || undefined,
          travellers: Number(itinerary.travellers) || undefined,
          notes: itinerary.notes !== undefined ? itinerary.notes : undefined,
          days: (itinerary.days || []).map((d, idx) => ({
            dayNumber: idx + 1,
            title: d.title,
            hotelName: d.hotel || '',
            transport: d.transport || '',
            meals: d.meals || '',
            notes: d.notes || '',
            items: (d.activities || []).map((title) => ({
              title: typeof title === 'string' ? title : title.title,
              type: 'SIGHTSEEING',
            })),
          })),
        };
        if (itinerary.id && /^[0-9a-f-]{36}$/i.test(itinerary.id)) {
          await crmApi.updateItinerary(itinerary.id, payload);
        } else {
          await crmApi.createItinerary(payload);
        }
        await refreshFromApi();
        return;
      }
      setState((prev) => {
        const exists = prev.itineraries.some((i) => i.id === itinerary.id);
        return {
          ...prev,
          itineraries: exists
            ? prev.itineraries.map((i) => (i.id === itinerary.id ? itinerary : i))
            : [itinerary, ...prev.itineraries],
        };
      });
    },
    [state.apiConnected, refreshFromApi]
  );

  // --- Quotations (Real API when connected) ---
  const addQuotation = useCallback(
    async (payload) => {
      if (state.apiConnected) {
        const items = [];
        if (Number(payload.accommodationCost) > 0) {
          items.push({ category: 'Hotel', description: 'Accommodation & Meals', quantity: 1, unitCost: Number(payload.accommodationCost) });
        }
        if (Number(payload.transportCost) > 0) {
          items.push({ category: 'Transport', description: 'Private Transportation & Transfers', quantity: 1, unitCost: Number(payload.transportCost) });
        }
        if (Number(payload.activityCost) > 0) {
          items.push({ category: 'Activities', description: 'Sightseeing & Activities', quantity: 1, unitCost: Number(payload.activityCost) });
        }
        if (Number(payload.otherCharges) > 0) {
          items.push({ category: 'Other', description: 'Permits & Other Charges', quantity: 1, unitCost: Number(payload.otherCharges) });
        }
        if (items.length === 0) {
          items.push({ category: 'Package', description: payload.destination || 'Travel Package', quantity: 1, unitCost: Number(payload.totalAmount) || 0 });
        }
        const created = await crmApi.createQuotation({
          customerId: payload.customerId,
          tripId: payload.tripId,
          itineraryId: payload.itineraryId || null,
          validUntil: payload.expiryDate || null,
          marginAmount: Number(payload.profitMargin) || 0,
          discountAmount: Number(payload.discount) || 0,
          taxAmount: Number(payload.tax) || 0,
          items,
        });
        await refreshFromApi();
        return created;
      }
      let created = null;
      setState((prev) => {
        const nextNo = 306 + prev.quotations.length;
        created = {
          id: generateId('qt'),
          number: `QT-2026-0${nextNo}`,
          createdDate: new Date().toISOString().slice(0, 10),
          status: 'Draft',
          inclusions: payload.inclusions || [
            'Accommodation as per selected itinerary',
            'Private AC transportation & driver allowance',
            'Daily breakfast at hotel',
          ],
          exclusions: payload.exclusions || ['Airfare / rail tickets', 'Personal expenses'],
          ...payload,
        };
        return { ...prev, quotations: [created, ...prev.quotations] };
      });
      return created;
    },
    [state.apiConnected, refreshFromApi]
  );

  const updateQuotationStatus = useCallback(
    async (id, status) => {
      if (state.apiConnected) {
        await crmApi.updateQuotationStatus(id, status.toUpperCase());
        await refreshFromApi();
        return;
      }
      setState((prev) => ({
        ...prev,
        quotations: prev.quotations.map((item) => (item.id === id ? { ...item, status } : item)),
      }));
    },
    [state.apiConnected, refreshFromApi]
  );

  const approveQuotation = useCallback(
    async (id) => {
      if (state.apiConnected) {
        const res = await crmApi.approveQuotation(id);
        await refreshFromApi();
        return res;
      }
      updateQuotationStatus(id, 'Approved');
    },
    [state.apiConnected, refreshFromApi, updateQuotationStatus]
  );

  const convertQuotationToBooking = useCallback(
    async (id) => {
      if (state.apiConnected) {
        const res = await crmApi.convertQuotationToBooking(id);
        await refreshFromApi();
        return res;
      }
      throw new Error('Backend API connection is required to convert a quotation to a booking.');
    },
    [state.apiConnected, refreshFromApi]
  );

  // --- Bookings (Real API when connected) ---
  const updateBookingStatus = useCallback(
    async (id, status) => {
      if (state.apiConnected) {
        await crmApi.updateBookingStatus(id, status);
        await refreshFromApi();
        return;
      }
      setState((prev) => ({
        ...prev,
        bookings: prev.bookings.map((item) => (item.id === id ? { ...item, status } : item)),
      }));
    },
    [state.apiConnected, refreshFromApi]
  );

  // --- Operations (Real API when connected) ---
  const toggleOperationCheck = useCallback(
    async (opsId, checkId) => {
      if (state.apiConnected) {
        await crmApi.toggleOperationalTask(checkId);
        await refreshFromApi();
        return;
      }
      setState((prev) => ({
        ...prev,
        operations: prev.operations.map((op) =>
          op.id === opsId
            ? {
                ...op,
                checklist: op.checklist.map((item) =>
                  item.id === checkId ? { ...item, done: !item.done } : item
                ),
              }
            : op
        ),
      }));
    },
    [state.apiConnected, refreshFromApi]
  );

  const updateOperationRecord = useCallback((opsId, patch) => {
    setState((prev) => ({
      ...prev,
      operations: prev.operations.map((op) => (op.id === opsId ? { ...op, ...patch } : op)),
    }));
  }, []);

  const addSupplier = useCallback((payload) => {
    setState((prev) => ({
      ...prev,
      suppliers: [{ id: generateId('sup'), status: 'Active', ...payload }, ...prev.suppliers],
    }));
  }, []);

  const updateSupplier = useCallback((id, patch) => {
    setState((prev) => ({
      ...prev,
      suppliers: prev.suppliers.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
  }, []);

  const recordPayment = useCallback(
    async (payload) => {
      if (state.apiConnected) {
        const res = await crmApi.recordPayment({
          bookingId: payload.bookingId,
          amount: Number(payload.amount),
          method: payload.method,
          transactionRef: payload.reference || null,
          paidAt: payload.date || null,
          notes: payload.notes || null,
        });
        await refreshFromApi();
        return res;
      }
      setState((prev) => {
        const booking = prev.bookings.find((b) => b.id === payload.bookingId);
        const amount = Number(payload.amount) || 0;
        const payment = {
          id: generateId('pay'),
          receiptNumber: `PAY-2026-00${92 + prev.payments.length}`,
          customerId: booking?.customerId || null,
          customerName: booking?.customerName || payload.customerName,
          bookingId: payload.bookingId,
          bookingRef: booking?.ref || payload.bookingRef,
          amount,
          method: payload.method,
          date: payload.date || new Date().toISOString().slice(0, 10),
          reference: payload.reference || 'MANUAL-ENTRY',
          status: 'Verified',
          notes: payload.notes || '',
        };

        const bookings = prev.bookings.map((b) => {
          if (b.id !== payload.bookingId) return b;
          const nextPaid = b.advancePaid + amount;
          const nextBalance = Math.max(0, b.totalAmount - nextPaid);
          return {
            ...b,
            advancePaid: nextPaid,
            balance: nextBalance,
            status: b.status === 'Pending' && nextPaid > 0 ? 'Confirmed' : b.status,
          };
        });

        const invoices = prev.invoices.map((inv) => {
          if (inv.bookingId !== payload.bookingId) return inv;
          const nextPaid = inv.paidAmount + amount;
          const status = nextPaid >= inv.amount ? 'Paid' : nextPaid > 0 ? 'Partially Paid' : 'Unpaid';
          return { ...inv, paidAmount: nextPaid, status };
        });

        return { ...prev, payments: [payment, ...prev.payments], bookings, invoices };
      });
    },
    [state.apiConnected, refreshFromApi]
  );

  const addInvoice = useCallback((payload) => {
    setState((prev) => {
      const booking = prev.bookings.find((b) => b.id === payload.bookingId);
      const amount = Number(payload.amount) || 0;
      return {
        ...prev,
        invoices: [
          {
            id: generateId('inv'),
            number: `INV-2026-0${146 + prev.invoices.length}`,
            customerId: booking?.customerId || null,
            customerName: booking?.customerName || payload.customerName,
            bookingId: payload.bookingId,
            bookingRef: booking?.ref || payload.bookingRef,
            amount,
            paidAmount: booking?.advancePaid || 0,
            issuedDate: new Date().toISOString().slice(0, 10),
            dueDate: payload.dueDate,
            status: (booking?.advancePaid || 0) >= amount ? 'Paid' : 'Partially Paid',
          },
          ...prev.invoices,
        ],
      };
    });
  }, []);

  const addExpense = useCallback((payload) => {
    setState((prev) => ({
      ...prev,
      expenses: [{ id: generateId('exp'), ...payload, amount: Number(payload.amount) || 0 }, ...prev.expenses],
    }));
  }, []);

  const resetDemoData = useCallback(() => {
    setState(makeInitialState());
    refreshFromApi();
  }, [refreshFromApi]);

  const getEmployeeName = useCallback(
    (empId) => state.employees.find((e) => e.id === empId)?.name || 'Unassigned',
    [state.employees]
  );

  const value = useMemo(
    () => ({
      ...state,
      refreshFromApi,
      addLead,
      updateLead,
      deleteLead,
      ensureCustomerFromLead,
      convertLeadToCustomerAndTrip,
      addCustomerNote,
      addTask,
      updateTask,
      toggleTaskComplete,
      deleteTask,
      addPackage,
      saveItinerary,
      addQuotation,
      updateQuotationStatus,
      approveQuotation,
      convertQuotationToBooking,
      updateBookingStatus,
      toggleOperationCheck,
      updateOperationRecord,
      addSupplier,
      updateSupplier,
      recordPayment,
      addInvoice,
      addExpense,
      resetDemoData,
      getEmployeeName,
    }),
    [
      state,
      refreshFromApi,
      addLead,
      updateLead,
      deleteLead,
      ensureCustomerFromLead,
      convertLeadToCustomerAndTrip,
      addCustomerNote,
      addTask,
      updateTask,
      toggleTaskComplete,
      deleteTask,
      addPackage,
      saveItinerary,
      addQuotation,
      updateQuotationStatus,
      approveQuotation,
      convertQuotationToBooking,
      updateBookingStatus,
      toggleOperationCheck,
      updateOperationRecord,
      addSupplier,
      updateSupplier,
      recordPayment,
      addInvoice,
      addExpense,
      resetDemoData,
      getEmployeeName,
    ]
  );

  return <CrmContext.Provider value={value}>{children}</CrmContext.Provider>;
}

export function useCrm() {
  const ctx = useContext(CrmContext);
  if (!ctx) throw new Error('useCrm must be used within a CrmProvider');
  return ctx;
}
