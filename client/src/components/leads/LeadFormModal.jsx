import { useEffect, useState } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { LEAD_SOURCES, LEAD_STATUSES } from '@/data/seedData';
import { useCrm } from '@/context/CrmContext';
import { useToast } from '@/context/ToastContext';

const EMPTY_FORM = {
  customerName: '',
  phone: '',
  email: '',
  destination: '',
  travelDate: '',
  returnDate: '',
  adults: 2,
  children: 0,
  budget: '',
  source: 'WhatsApp',
  assignedTo: 'emp-karthik',
  status: 'New',
  notes: '',
};

export function LeadFormModal({ open, onClose, initialLead = null }) {
  const { employees, addLead, updateLead } = useCrm();
  const { toast } = useToast();
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});

  const isEditing = Boolean(initialLead);

  useEffect(() => {
    if (!open) return;
    if (initialLead) {
      setForm({
        customerName: initialLead.customerName || '',
        phone: initialLead.phone || '',
        email: initialLead.email || '',
        destination: initialLead.destination || '',
        travelDate: initialLead.travelDate || '',
        returnDate: initialLead.returnDate || '',
        adults: initialLead.adults ?? 2,
        children: initialLead.children ?? 0,
        budget: initialLead.budget ?? '',
        source: initialLead.source || 'WhatsApp',
        assignedTo: initialLead.assignedTo || 'emp-karthik',
        status: initialLead.status || 'New',
        notes: initialLead.notes || '',
      });
    } else {
      setForm(EMPTY_FORM);
    }
    setErrors({});
  }, [open, initialLead]);

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: null }));
  }

  function validate() {
    const next = {};
    if (!form.customerName.trim()) next.customerName = 'Customer name is required';
    if (!form.phone.trim() || form.phone.trim().length < 8) {
      next.phone = 'Valid phone number is required';
    }
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      next.email = 'Enter a valid email address';
    }
    if (!form.destination.trim()) next.destination = 'Destination is required';
    if (!form.travelDate) next.travelDate = 'Travel date is required';
    if (form.travelDate && form.returnDate && form.returnDate < form.travelDate) {
      next.returnDate = 'Return date must be after travel date';
    }
    if (Number(form.adults) < 1) next.adults = 'At least 1 adult required';
    if (form.budget && Number(form.budget) < 0) next.budget = 'Budget must be positive';
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!validate()) return;

    try {
      if (isEditing) {
        await updateLead(initialLead.id, {
          ...form,
          adults: Number(form.adults),
          children: Number(form.children),
          budget: Number(form.budget) || 0,
        });
        toast({
          title: 'Lead updated',
          description: `${form.customerName} — ${form.destination}`,
        });
      } else {
        const created = await addLead({
          ...form,
          adults: Number(form.adults),
          children: Number(form.children),
          budget: Number(form.budget) || 0,
        });
        toast({
          title: 'New lead created',
          description: `${created?.ref || ''} ${form.customerName} saved.`,
        });
      }
      onClose();
    } catch (err) {
      toast({
        title: 'Unable to save lead',
        description: err.friendlyMessage || 'Please check your input and try again.',
        variant: 'error',
      });
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={isEditing ? `Edit Lead · ${initialLead.ref}` : 'Create New Lead'}
      description="Capture enquiry details, travel dates, budget, and assign a travel consultant."
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="lead-form">
            {isEditing ? 'Save Changes' : 'Create Lead'}
          </Button>
        </>
      }
    >
      <form id="lead-form" onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="lead-name" required>
            Customer Name
          </Label>
          <Input
            id="lead-name"
            placeholder="e.g. Arun Kumar"
            value={form.customerName}
            onChange={(e) => updateField('customerName', e.target.value)}
          />
          {errors.customerName && (
            <p className="text-[11px] text-red-600">{errors.customerName}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="lead-phone" required>
            Phone Number
          </Label>
          <Input
            id="lead-phone"
            placeholder="+91 98401 44210"
            value={form.phone}
            onChange={(e) => updateField('phone', e.target.value)}
          />
          {errors.phone && <p className="text-[11px] text-red-600">{errors.phone}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="lead-email">Email Address</Label>
          <Input
            id="lead-email"
            type="email"
            placeholder="customer@example.in"
            value={form.email}
            onChange={(e) => updateField('email', e.target.value)}
          />
          {errors.email && <p className="text-[11px] text-red-600">{errors.email}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="lead-destination" required>
            Destination
          </Label>
          <Input
            id="lead-destination"
            placeholder="e.g. Munnar, Kerala"
            value={form.destination}
            onChange={(e) => updateField('destination', e.target.value)}
          />
          {errors.destination && (
            <p className="text-[11px] text-red-600">{errors.destination}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="lead-travel-date" required>
            Travel Date
          </Label>
          <Input
            id="lead-travel-date"
            type="date"
            value={form.travelDate}
            onChange={(e) => updateField('travelDate', e.target.value)}
          />
          {errors.travelDate && (
            <p className="text-[11px] text-red-600">{errors.travelDate}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="lead-return-date">Return Date</Label>
          <Input
            id="lead-return-date"
            type="date"
            value={form.returnDate}
            onChange={(e) => updateField('returnDate', e.target.value)}
          />
          {errors.returnDate && (
            <p className="text-[11px] text-red-600">{errors.returnDate}</p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="lead-adults" required>
              Adults
            </Label>
            <Input
              id="lead-adults"
              type="number"
              min="1"
              value={form.adults}
              onChange={(e) => updateField('adults', e.target.value)}
            />
            {errors.adults && <p className="text-[11px] text-red-600">{errors.adults}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="lead-children">Children</Label>
            <Input
              id="lead-children"
              type="number"
              min="0"
              value={form.children}
              onChange={(e) => updateField('children', e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="lead-budget">Estimated Budget (₹)</Label>
          <Input
            id="lead-budget"
            type="number"
            min="0"
            placeholder="48000"
            value={form.budget}
            onChange={(e) => updateField('budget', e.target.value)}
          />
          {errors.budget && <p className="text-[11px] text-red-600">{errors.budget}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="lead-source">Lead Source</Label>
          <Select
            id="lead-source"
            value={form.source}
            onChange={(e) => updateField('source', e.target.value)}
          >
            {LEAD_SOURCES.map((source) => (
              <option key={source} value={source}>
                {source}
              </option>
            ))}
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="lead-owner">Assigned Employee</Label>
          <Select
            id="lead-owner"
            value={form.assignedTo}
            onChange={(e) => updateField('assignedTo', e.target.value)}
          >
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.name} ({emp.role})
              </option>
            ))}
          </Select>
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="lead-status">Pipeline Status</Label>
          <Select
            id="lead-status"
            value={form.status}
            onChange={(e) => updateField('status', e.target.value)}
          >
            {LEAD_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </Select>
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="lead-notes">Notes &amp; Preferences</Label>
          <Textarea
            id="lead-notes"
            placeholder="Hotel preference, food notes, pickup location, special requests..."
            value={form.notes}
            onChange={(e) => updateField('notes', e.target.value)}
          />
        </div>
      </form>
    </Dialog>
  );
}
