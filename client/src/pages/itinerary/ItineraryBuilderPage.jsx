import { useEffect, useState } from 'react';
import { BedDouble, Car, Plus, Save, Trash2, Utensils } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { useCrm } from '@/context/CrmContext';
import { useToast } from '@/context/ToastContext';
import { generateId } from '@/lib/utils';

export function ItineraryBuilderPage() {
  const { itineraries, saveItinerary } = useCrm();
  const { toast } = useToast();

  const [selectedId, setSelectedId] = useState(itineraries[0]?.id || '');
  const [draft, setDraft] = useState(() => (itineraries[0] ? structuredClone(itineraries[0]) : null));
  const [newActivityText, setNewActivityText] = useState({});

  useEffect(() => {
    if (!itineraries.length) return;
    const match = itineraries.find((i) => i.id === selectedId) || itineraries[0];
    if (match && match.id !== selectedId) {
      setSelectedId(match.id);
      setDraft(structuredClone(match));
    } else if (match && !draft) {
      setDraft(structuredClone(match));
    }
  }, [itineraries, selectedId, draft]);

  function handleSelect(id) {
    const found = itineraries.find((i) => i.id === id);
    if (!found) return;
    setSelectedId(id);
    setDraft(structuredClone(found));
  }

  function updateHeader(field, value) {
    setDraft((prev) => ({ ...prev, [field]: value }));
  }

  function updateDay(dayId, field, value) {
    setDraft((prev) => ({
      ...prev,
      days: prev.days.map((d) => (d.id === dayId ? { ...d, [field]: value } : d)),
    }));
  }

  function addDay() {
    setDraft((prev) => {
      const nextNum = prev.days.length + 1;
      return {
        ...prev,
        days: [
          ...prev.days,
          {
            id: generateId('day'),
            dayNumber: nextNum,
            title: `Day ${nextNum} Sightseeing`,
            hotel: '',
            transport: '',
            meals: 'Breakfast',
            activities: [],
            notes: '',
          },
        ],
      };
    });
  }

  function removeDay(dayId) {
    setDraft((prev) => {
      const filtered = prev.days.filter((d) => d.id !== dayId);
      return {
        ...prev,
        days: filtered.map((d, idx) => ({ ...d, dayNumber: idx + 1 })),
      };
    });
  }

  function addActivity(dayId) {
    const text = (newActivityText[dayId] || '').trim();
    if (!text) return;
    setDraft((prev) => ({
      ...prev,
      days: prev.days.map((d) =>
        d.id === dayId ? { ...d, activities: [...d.activities, text] } : d
      ),
    }));
    setNewActivityText((p) => ({ ...p, [dayId]: '' }));
  }

  function removeActivity(dayId, idx) {
    setDraft((prev) => ({
      ...prev,
      days: prev.days.map((d) =>
        d.id === dayId ? { ...d, activities: d.activities.filter((_, i) => i !== idx) } : d
      ),
    }));
  }

  async function handleSave() {
    try {
      await saveItinerary(draft);
      toast({
        title: 'Itinerary saved',
        description: `${draft.title} (${draft.days.length} days) saved.`,
      });
    } catch (err) {
      toast({
        title: 'Failed to save itinerary',
        description: err.friendlyMessage || 'Please try again.',
        variant: 'error',
      });
    }
  }

  if (!draft) return null;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Itinerary Builder"
        description="Build structured day-by-day travel plans with hotels, transport, meals, and activities."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={selectedId}
              onChange={(e) => handleSelect(e.target.value)}
              className="h-8 w-64 text-xs"
            >
              {itineraries.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.title}
                </option>
              ))}
            </Select>
            <Button variant="outline" size="sm" onClick={addDay}>
              <Plus className="h-3.5 w-3.5" />
              Add Day
            </Button>
            <Button size="sm" onClick={handleSave}>
              <Save className="h-3.5 w-3.5" />
              Save Itinerary
            </Button>
          </div>
        }
      />

      {/* Trip Overview Card */}
      <Card>
        <CardContent className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Itinerary Title</Label>
            <Input
              value={draft.title}
              onChange={(e) => updateHeader('title', e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Destination</Label>
            <Input
              value={draft.destination}
              onChange={(e) => updateHeader('destination', e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Travellers</Label>
            <Input
              type="number"
              min="1"
              value={draft.travellers}
              onChange={(e) => updateHeader('travellers', Number(e.target.value))}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Travel Date</Label>
            <Input
              type="date"
              value={draft.travelDate}
              onChange={(e) => updateHeader('travelDate', e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Return Date</Label>
            <Input
              type="date"
              value={draft.returnDate}
              onChange={(e) => updateHeader('returnDate', e.target.value)}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>General Trip Notes</Label>
            <Input
              value={draft.notes}
              onChange={(e) => updateHeader('notes', e.target.value)}
              placeholder="Dietary notes, pickup notes, pace preference..."
            />
          </div>
        </CardContent>
      </Card>

      {/* Day-wise Cards */}
      <div className="space-y-4">
        {draft.days.map((day) => (
          <Card key={day.id}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b border-border pb-3">
              <div className="flex flex-1 items-center gap-3">
                <Badge variant="default" className="shrink-0">
                  Day {day.dayNumber}
                </Badge>
                <Input
                  value={day.title}
                  onChange={(e) => updateDay(day.id, 'title', e.target.value)}
                  className="h-8 max-w-md border-transparent bg-transparent px-2 text-sm font-semibold shadow-none hover:border-border focus-visible:border-primary focus-visible:bg-white"
                />
              </div>
              {draft.days.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeDay(day.id)}
                  className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  title="Remove day"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </CardHeader>

            <CardContent className="grid gap-4 p-5 lg:grid-cols-2">
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <Label className="inline-flex items-center gap-1.5">
                    <BedDouble className="h-3.5 w-3.5 text-slate-400" />
                    Hotel Details
                  </Label>
                  <Input
                    value={day.hotel}
                    onChange={(e) => updateDay(day.id, 'hotel', e.target.value)}
                    placeholder="Hotel name & room category"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="inline-flex items-center gap-1.5">
                    <Car className="h-3.5 w-3.5 text-slate-400" />
                    Transport
                  </Label>
                  <Input
                    value={day.transport}
                    onChange={(e) => updateDay(day.id, 'transport', e.target.value)}
                    placeholder="Vehicle type & route"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="inline-flex items-center gap-1.5">
                    <Utensils className="h-3.5 w-3.5 text-slate-400" />
                    Meals Included
                  </Label>
                  <Input
                    value={day.meals}
                    onChange={(e) => updateDay(day.id, 'meals', e.target.value)}
                    placeholder="Breakfast & Dinner"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <div className="space-y-1.5">
                  <Label>Planned Activities</Label>
                  <ul className="space-y-1.5">
                    {day.activities.map((act, idx) => (
                      <li
                        key={`${day.id}-act-${idx}`}
                        className="flex items-center justify-between gap-2 rounded-md border border-border bg-slate-50/70 px-3 py-1.5 text-xs text-slate-700"
                      >
                        <span>{act}</span>
                        <button
                          type="button"
                          onClick={() => removeActivity(day.id, idx)}
                          className="text-slate-400 hover:text-red-600"
                          aria-label="Remove activity"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </li>
                    ))}
                  </ul>
                  <div className="flex gap-2 pt-1">
                    <Input
                      className="h-8 text-xs"
                      placeholder="Add activity (e.g. Echo Point)"
                      value={newActivityText[day.id] || ''}
                      onChange={(e) =>
                        setNewActivityText((p) => ({ ...p, [day.id]: e.target.value }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addActivity(day.id);
                        }
                      }}
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 shrink-0"
                      onClick={() => addActivity(day.id)}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add
                    </Button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label>Day Notes</Label>
                  <Textarea
                    rows={2}
                    value={day.notes}
                    onChange={(e) => updateDay(day.id, 'notes', e.target.value)}
                    placeholder="Operational reminders, entry ticket notes..."
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
