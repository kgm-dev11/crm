import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Calculator, Loader2, Lock, Plus, Save, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Tabs } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { useCrm } from '@/context/CrmContext';
import { useToast } from '@/context/ToastContext';
import { crmApi } from '@/services/crmApi';
import { formatCurrency, generateId } from '@/lib/utils';

const TIERS = ['BUDGET', 'COMFORT', 'PREMIUM'];

function makeOptionState(optionType) {
  const defaults = {
    BUDGET: { title: 'Budget — Standard Stay', desc: 'Essential comfort with private AC transfers and key sightseeing.' },
    COMFORT: { title: 'Comfort — Deluxe Resort', desc: 'Upgraded hill-view rooms, breakfast & dinner, and curated experiences.' },
    PREMIUM: { title: 'Premium — Luxury Retreat', desc: 'Boutique resort stay, Innova Crysta chauffeur, and exclusive activities.' },
  }[optionType];

  return {
    optionType,
    optionTitle: defaults.title,
    customerDescription: defaults.desc,
    marginAmount: 0,
    discountType: 'NONE',
    discountValue: 0,
    taxRate: '',
    taxInclusive: false,
    inclusionsText: 'Hotel stay as described\nPrivate AC transportation\nDaily breakfast',
    exclusionsText: 'Airfare / train tickets\nPersonal expenses',
    items: [
      {
        localId: generateId('it'),
        category: 'Hotel Accommodation',
        description: '',
        unitType: 'PER_ROOM',
        quantity: 2,
        multiplier: 3,
        supplierCostPerUnit: 0,
        markupType: 'NONE',
        markupValue: 0,
        isTaxable: true,
      },
    ],
  };
}

function buildMunnarThreeOptions() {
  return {
    BUDGET: {
      optionType: 'BUDGET',
      optionTitle: 'Budget — Standard Munnar Stay',
      customerDescription: 'Clean 3★ hotel, private AC sedan, and essential Munnar sightseeing.',
      marginAmount: 4500,
      discountType: 'NONE',
      discountValue: 0,
      taxRate: '5',
      taxInclusive: false,
      inclusionsText: '3N stay in 3★ hotel (2 standard rooms)\nDaily breakfast\nPrivate AC sedan with Cochin transfers',
      exclusionsText: 'Lunch & dinner\nEntry tickets & boating fees',
      items: [
        { localId: generateId('b'), category: 'Hotel Accommodation', description: 'Standard 3★ Hotel (2 rooms × 3 nights)', unitType: 'PER_ROOM', quantity: 2, multiplier: 3, supplierCostPerUnit: 2000, markupType: 'NONE', markupValue: 0, isTaxable: true },
        { localId: generateId('b'), category: 'Transportation', description: 'Private AC Sedan (4 days)', unitType: 'PER_VEHICLE', quantity: 1, multiplier: 4, supplierCostPerUnit: 1800, markupType: 'NONE', markupValue: 0, isTaxable: true },
        { localId: generateId('b'), category: 'Activities & Sightseeing', description: 'Basic local sightseeing', unitType: 'PER_PERSON', quantity: 4, multiplier: 1, supplierCostPerUnit: 350, markupType: 'NONE', markupValue: 0, isTaxable: true },
      ],
    },
    COMFORT: {
      optionType: 'COMFORT',
      optionTitle: 'Comfort — Tea County Deluxe',
      customerDescription: '4★ hill-view resort with veg meals, Innova Crysta, and park passes.',
      marginAmount: 7000,
      discountType: 'NONE',
      discountValue: 0,
      taxRate: '5',
      taxInclusive: false,
      inclusionsText: '3N at Tea County Munnar (2 Deluxe rooms)\nDaily breakfast & dinner\nPrivate AC Innova Crysta\nEravikulam passes & boating',
      exclusionsText: 'Airfare / train tickets\nPersonal expenses & lunches',
      items: [
        { localId: generateId('c'), category: 'Hotel Accommodation', description: 'Tea County Munnar Deluxe (2 rooms × 3 nights)', unitType: 'PER_ROOM', quantity: 2, multiplier: 3, supplierCostPerUnit: 3000, markupType: 'NONE', markupValue: 0, isTaxable: true },
        { localId: generateId('c'), category: 'Transportation', description: 'Private AC Innova Crysta (4 days)', unitType: 'PER_VEHICLE', quantity: 1, multiplier: 4, supplierCostPerUnit: 2500, markupType: 'NONE', markupValue: 0, isTaxable: true },
        { localId: generateId('c'), category: 'Meals', description: 'Breakfast & dinner (pure veg)', unitType: 'PER_PERSON', quantity: 4, multiplier: 1, supplierCostPerUnit: 1000, markupType: 'NONE', markupValue: 0, isTaxable: true },
        { localId: generateId('c'), category: 'Activities & Sightseeing', description: 'Eravikulam & Mattupetty boating', unitType: 'PER_PERSON', quantity: 4, multiplier: 1, supplierCostPerUnit: 750, markupType: 'NONE', markupValue: 0, isTaxable: true },
      ],
    },
    PREMIUM: {
      optionType: 'PREMIUM',
      optionTitle: 'Premium — Luxury Valley Resort',
      customerDescription: '5★ valley-view suite resort, Innova Crysta, all meals & guided trails.',
      marginAmount: 12000,
      discountType: 'NONE',
      discountValue: 0,
      taxRate: '5',
      taxInclusive: false,
      inclusionsText: '3N at 5★ valley-view resort (2 suites)\nAll meals + candlelight dinner\nPrivate AC Innova Crysta\nGuided tea trail, safari & cultural show',
      exclusionsText: 'Airfare / train tickets\nSpa & personal shopping',
      items: [
        { localId: generateId('p'), category: 'Hotel Accommodation', description: 'Luxury 5★ Resort Suites (2 rooms × 3 nights)', unitType: 'PER_ROOM', quantity: 2, multiplier: 3, supplierCostPerUnit: 5500, markupType: 'NONE', markupValue: 0, isTaxable: true },
        { localId: generateId('p'), category: 'Transportation', description: 'Private AC Innova Crysta + VIP pickup', unitType: 'PER_VEHICLE', quantity: 1, multiplier: 4, supplierCostPerUnit: 3200, markupType: 'NONE', markupValue: 0, isTaxable: true },
        { localId: generateId('p'), category: 'Meals', description: 'All meals + special dinner', unitType: 'PER_PERSON', quantity: 4, multiplier: 1, supplierCostPerUnit: 2000, markupType: 'NONE', markupValue: 0, isTaxable: true },
        { localId: generateId('p'), category: 'Activities & Sightseeing', description: 'Guided tea trail, safari & cultural show', unitType: 'PER_PERSON', quantity: 4, multiplier: 1, supplierCostPerUnit: 1500, markupType: 'NONE', markupValue: 0, isTaxable: true },
      ],
    },
  };
}

export function ThreeOptionBuilderPage() {
  const navigate = useNavigate();
  const { apiConnected, customers, trips, itineraries, refreshFromApi } = useCrm();
  const { toast } = useToast();

  const [tripId, setTripId] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [itineraryId, setItineraryId] = useState('');
  const [validUntil, setValidUntil] = useState('2026-12-31');
  const [activeTier, setActiveTier] = useState('BUDGET');
  const [options, setOptions] = useState(() => ({
    BUDGET: makeOptionState('BUDGET'),
    COMFORT: makeOptionState('COMFORT'),
    PREMIUM: makeOptionState('PREMIUM'),
  }));
  const [calcs, setCalcs] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (tripId || !trips.length) return;
    const t = trips.find((r) => r.tripCode === 'TRP-2026-0181') || trips[0];
    if (t) {
      setTripId(t.id);
      setCustomerId(t.customerId);
      setItineraryId(itineraries.find((i) => i.tripId === t.id)?.id || '');
    }
  }, [trips, itineraries, tripId]);

  const toPayload = useCallback((opt) => ({
    optionType: opt.optionType,
    optionTitle: opt.optionTitle,
    customerDescription: opt.customerDescription,
    marginAmount: Number(opt.marginAmount) || 0,
    discountType: opt.discountType,
    discountValue: opt.discountType === 'NONE' ? 0 : Number(opt.discountValue) || 0,
    taxRate: opt.taxRate === '' ? null : Number(opt.taxRate),
    taxInclusive: opt.taxInclusive,
    inclusions: opt.inclusionsText.split('\n').map((s) => s.trim()).filter(Boolean),
    exclusions: opt.exclusionsText.split('\n').map((s) => s.trim()).filter(Boolean),
    items: opt.items.map((i) => ({
      category: i.category,
      description: i.description.trim() || `${i.category} Service`,
      unitType: i.unitType,
      quantity: Number(i.quantity),
      multiplier: Number(i.multiplier),
      supplierCostPerUnit: Number(i.supplierCostPerUnit),
      markupType: i.markupType,
      markupValue: Number(i.markupValue) || 0,
      isTaxable: i.isTaxable,
    })),
  }), []);

  // Calculate active tier independently via backend pricing engine
  const currentOpt = options[activeTier];
  useEffect(() => {
    if (!apiConnected || !currentOpt?.items?.length) return;
    const timer = setTimeout(async () => {
      try {
        const res = await crmApi.calculateQuotation(toPayload(currentOpt));
        setCalcs((prev) => ({ ...prev, [activeTier]: res }));
      } catch {
        setCalcs((prev) => ({ ...prev, [activeTier]: null }));
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [apiConnected, activeTier, currentOpt, toPayload]);

  function updateTier(field, value) {
    setOptions((prev) => ({
      ...prev,
      [activeTier]: { ...prev[activeTier], [field]: value },
    }));
  }

  function updateItem(localId, field, value) {
    setOptions((prev) => ({
      ...prev,
      [activeTier]: {
        ...prev[activeTier],
        items: prev[activeTier].items.map((item) =>
          item.localId === localId ? { ...item, [field]: value } : item
        ),
      },
    }));
  }

  function addItem() {
    setOptions((prev) => ({
      ...prev,
      [activeTier]: {
        ...prev[activeTier],
        items: [
          ...prev[activeTier].items,
          {
            localId: generateId('it'),
            category: 'Other Services',
            description: '',
            unitType: 'FIXED_PACKAGE',
            quantity: 1,
            multiplier: 1,
            supplierCostPerUnit: 0,
            markupType: 'NONE',
            markupValue: 0,
            isTaxable: true,
          },
        ],
      },
    }));
  }

  function removeItem(localId) {
    setOptions((prev) => ({
      ...prev,
      [activeTier]: {
        ...prev[activeTier],
        items: prev[activeTier].items.filter((i) => i.localId !== localId),
      },
    }));
  }

  function loadSample() {
    setOptions(buildMunnarThreeOptions());
    toast({
      title: 'Munnar 3-option sample loaded',
      description: 'Budget, Comfort & Premium packages populated with fictional demo costs.',
      variant: 'info',
    });
  }

  async function handleSaveGroup() {
    if (!customerId || !tripId) {
      toast({ title: 'Select a customer & trip', variant: 'error' });
      return;
    }
    setSaving(true);
    try {
      const result = await crmApi.createQuotationAlternatives({
        customerId,
        tripId,
        itineraryId: itineraryId || null,
        validUntil: validUntil || null,
        options: TIERS.map((tier) => toPayload(options[tier])),
      });
      await refreshFromApi();
      toast({
        title: '3-option quotation created',
        description: 'Budget, Comfort & Premium alternatives saved to Neon PostgreSQL.',
      });
      navigate(`/quotations/compare/${result.groupId}`);
    } catch (err) {
      toast({
        title: 'Failed to save alternatives',
        description: err.friendlyMessage || 'Check all 3 options and try again.',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  }

  const currentCalc = calcs[activeTier];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/quotations/new"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Single Quotation Builder
        </Link>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={loadSample}>
            <Calculator className="h-3.5 w-3.5" />
            Load Munnar 3-Option Sample
          </Button>
          <Button size="sm" disabled={saving} onClick={handleSaveGroup}>
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            {saving ? 'Saving…' : 'Save & Compare 3 Options'}
          </Button>
        </div>
      </div>

      <PageHeader
        title="Three-Option Quotation Builder"
        description="Create independent Budget, Comfort & Premium alternatives under one customer trip."
      />

      {/* Shared Trip Context */}
      <Card>
        <CardContent className="grid gap-3.5 p-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label required>Trip</Label>
            <Select
              value={tripId}
              onChange={(e) => {
                const t = trips.find((r) => r.id === e.target.value);
                setTripId(e.target.value);
                setCustomerId(t?.customerId || '');
                setItineraryId(itineraries.find((i) => i.tripId === e.target.value)?.id || '');
              }}
            >
              <option value="">Select trip…</option>
              {trips.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.tripCode} — {t.customerName} ({t.destination})
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Customer</Label>
            <Input
              readOnly
              className="bg-slate-50/70"
              value={customers.find((c) => c.id === customerId)?.name || '—'}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Valid Until</Label>
            <Input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} />
          </div>
        </CardContent>
      </Card>

      {/* Tier Switcher Tabs */}
      <Tabs
        activeTab={activeTier}
        onChange={setActiveTier}
        tabs={TIERS.map((tier) => ({
          id: tier,
          label: `${tier.charAt(0)}${tier.slice(1).toLowerCase()} Option`,
        }))}
      />

      {/* Independent Active Option Editor */}
      <div className="grid gap-5 xl:grid-cols-12">
        <div className="space-y-4 xl:col-span-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle>{activeTier} Package Details</CardTitle>
                <CardDescription>Changes here do not affect the other two options.</CardDescription>
              </div>
              <Button variant="outline" size="sm" onClick={addItem}>
                <Plus className="h-3.5 w-3.5" />
                Add Item
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>Option Title</Label>
                  <Input
                    value={currentOpt.optionTitle}
                    onChange={(e) => updateTier('optionTitle', e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Customer-Facing Summary</Label>
                  <Input
                    value={currentOpt.customerDescription}
                    onChange={(e) => updateTier('customerDescription', e.target.value)}
                  />
                </div>
              </div>

              {currentOpt.items.map((item, idx) => (
                <div key={item.localId} className="rounded-lg border border-border bg-slate-50/40 p-3.5 space-y-3">
                  <div className="flex items-center justify-between">
                    <Badge variant="neutral">Item {idx + 1}</Badge>
                    {currentOpt.items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeItem(item.localId)}
                        className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-4">
                    <Input
                      className="h-8 text-xs"
                      placeholder="Category"
                      value={item.category}
                      onChange={(e) => updateItem(item.localId, 'category', e.target.value)}
                    />
                    <Input
                      className="h-8 text-xs sm:col-span-3"
                      placeholder="Service description"
                      value={item.description}
                      onChange={(e) => updateItem(item.localId, 'description', e.target.value)}
                    />
                    <Input
                      type="number"
                      min="1"
                      className="h-8 text-xs"
                      placeholder="Qty"
                      value={item.quantity}
                      onChange={(e) => updateItem(item.localId, 'quantity', e.target.value)}
                    />
                    <Input
                      type="number"
                      min="1"
                      className="h-8 text-xs"
                      placeholder="Multiplier"
                      value={item.multiplier}
                      onChange={(e) => updateItem(item.localId, 'multiplier', e.target.value)}
                    />
                    <Input
                      type="number"
                      min="0"
                      className="h-8 text-xs sm:col-span-2"
                      placeholder="Supplier Cost / Unit (₹)"
                      value={item.supplierCostPerUnit}
                      onChange={(e) => updateItem(item.localId, 'supplierCostPerUnit', e.target.value)}
                    />
                  </div>
                </div>
              ))}

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label>Option Margin (₹)</Label>
                  <Input
                    type="number"
                    min="0"
                    value={currentOpt.marginAmount}
                    onChange={(e) => updateTier('marginAmount', e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Discount (₹)</Label>
                  <Input
                    type="number"
                    min="0"
                    value={currentOpt.discountValue}
                    onChange={(e) => {
                      updateTier('discountType', Number(e.target.value) > 0 ? 'FIXED' : 'NONE');
                      updateTier('discountValue', e.target.value);
                    }}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Tax Rate (%)</Label>
                  <Input
                    type="number"
                    min="0"
                    max="100"
                    placeholder="5"
                    value={currentOpt.taxRate}
                    onChange={(e) => updateTier('taxRate', e.target.value)}
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>Inclusions (one per line)</Label>
                  <Textarea
                    rows={3}
                    value={currentOpt.inclusionsText}
                    onChange={(e) => updateTier('inclusionsText', e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Exclusions (one per line)</Label>
                  <Textarea
                    rows={3}
                    value={currentOpt.exclusionsText}
                    onChange={(e) => updateTier('exclusionsText', e.target.value)}
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Live Pricing Summary Card for Active Tier */}
        <div className="xl:col-span-4">
          <Card className="sticky top-20">
            <CardHeader>
              <CardTitle className="text-sm">{activeTier} Live Pricing</CardTitle>
              <CardDescription>Calculated by backend Decimal engine</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5 text-xs">
              {currentCalc ? (
                <>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Internal Supplier Cost</span>
                    <span className="font-medium tabular-nums">
                      {formatCurrency(currentCalc.internal.supplierCostTotal)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Markup / Profit</span>
                    <span className="font-medium tabular-nums text-emerald-700">
                      {formatCurrency(currentCalc.internal.netProfit)} ({currentCalc.internal.profitMarginPercent}%)
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-border pt-2">
                    <span className="text-muted-foreground">Selling Subtotal</span>
                    <span className="tabular-nums">
                      {formatCurrency(currentCalc.customer.sellingSubtotal)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Tax ({currentCalc.customer.taxRate}%)</span>
                    <span className="tabular-nums">
                      {formatCurrency(currentCalc.customer.taxAmount)}
                    </span>
                  </div>
                  <div className="flex justify-between rounded-md bg-blue-50/70 px-3 py-2.5 text-sm font-bold">
                    <span>Customer Price</span>
                    <span className="tabular-nums text-primary">
                      {formatCurrency(currentCalc.customer.totalAmount)}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    <Lock className="mr-1 inline h-3 w-3" />
                    Supplier costs never appear on the comparison page.
                  </p>
                </>
              ) : (
                <p className="py-4 text-center text-muted-foreground">
                  Enter supplier costs to calculate…
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
