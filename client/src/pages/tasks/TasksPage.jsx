import { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  List,
  Plus,
  Trash2,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs } from '@/components/ui/tabs';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useCrm } from '@/context/CrmContext';
import { useToast } from '@/context/ToastContext';
import { formatShortDate } from '@/lib/utils';

const EMPTY_TASK = {
  title: '',
  type: 'Call',
  customerName: '',
  bookingRef: '',
  assignedTo: 'emp-karthik',
  dueDate: '2026-12-22',
  priority: 'Medium',
  notes: '',
};

export function TasksPage() {
  const { tasks, employees, activities, addTask, toggleTaskComplete, deleteTask, getEmployeeName } = useCrm();
  const { toast } = useToast();

  const [tab, setTab] = useState('all');
  const [viewMode, setViewMode] = useState('list');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_TASK);

  const counts = useMemo(
    () => ({
      all: tasks.length,
      pending: tasks.filter((t) => t.status === 'Pending').length,
      overdue: tasks.filter((t) => t.status === 'Overdue').length,
      completed: tasks.filter((t) => t.status === 'Completed').length,
    }),
    [tasks]
  );

  const filteredTasks = useMemo(() => {
    if (tab === 'all') return tasks;
    return tasks.filter((t) => t.status.toLowerCase() === tab);
  }, [tasks, tab]);

  const calendarGroups = useMemo(() => {
    const map = {};
    filteredTasks.forEach((task) => {
      const key = task.dueDate || 'Unscheduled';
      if (!map[key]) map[key] = [];
      map[key].push(task);
    });
    return Object.entries(map).sort(([a], [b]) => a.localeCompare(b));
  }, [filteredTasks]);

  function handleCreate(e) {
    e.preventDefault();
    if (!form.title.trim()) return;
    addTask(form);
    toast({ title: 'Task added', description: form.title });
    setForm(EMPTY_TASK);
    setModalOpen(false);
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Follow-ups & Tasks"
        description="Manage customer callbacks, WhatsApp reminders, supplier follow-ups, and internal operational tasks."
        actions={
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-md border border-border bg-white p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium ${
                  viewMode === 'list' ? 'bg-slate-100 text-foreground' : 'text-muted-foreground'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                List
              </button>
              <button
                type="button"
                onClick={() => setViewMode('calendar')}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium ${
                  viewMode === 'calendar' ? 'bg-slate-100 text-foreground' : 'text-muted-foreground'
                }`}
              >
                <Calendar className="h-3.5 w-3.5" />
                Calendar
              </button>
            </div>
            <Button size="sm" onClick={() => setModalOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              New Task
            </Button>
          </div>
        }
      />

      <Tabs
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: 'all', label: 'All Tasks', count: counts.all },
          { id: 'pending', label: 'Pending', count: counts.pending },
          { id: 'overdue', label: 'Overdue', count: counts.overdue },
          { id: 'completed', label: 'Completed', count: counts.completed },
        ]}
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {viewMode === 'list' ? (
            <Card>
              <CardContent className="divide-y divide-border p-0">
                {filteredTasks.map((task) => {
                  const done = task.status === 'Completed';
                  return (
                    <div
                      key={task.id}
                      className="flex items-start gap-3 px-4 py-3.5 hover:bg-slate-50/60"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          toggleTaskComplete(task.id);
                          toast({
                            title: done ? 'Task reopened' : 'Task completed',
                            description: task.title,
                          });
                        }}
                        className="mt-0.5 text-slate-400 hover:text-primary"
                        aria-label="Toggle complete"
                      >
                        {done ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        ) : (
                          <Circle className="h-4 w-4" />
                        )}
                      </button>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p
                            className={`text-xs font-semibold ${
                              done ? 'text-muted-foreground line-through' : 'text-foreground'
                            }`}
                          >
                            {task.title}
                          </p>
                          <StatusBadge
                            status={task.status === 'Overdue' ? 'Overdue' : task.priority}
                          />
                        </div>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          {task.type}
                          {task.customerName ? ` · ${task.customerName}` : ''}
                          {task.bookingRef ? ` · ${task.bookingRef}` : ''}
                        </p>
                        {task.notes && (
                          <p className="mt-1 text-[11px] text-slate-500">{task.notes}</p>
                        )}
                      </div>

                      <div className="flex shrink-0 flex-col items-end gap-1.5">
                        <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                          <Clock className="h-3 w-3" />
                          {formatShortDate(task.dueDate)}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] text-slate-600">
                            {getEmployeeName(task.assignedTo).split(' ')[0]}
                          </span>
                          <button
                            type="button"
                            onClick={() => deleteTask(task.id)}
                            className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                            title="Delete task"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {calendarGroups.map(([dateKey, items]) => (
                <Card key={dateKey}>
                  <CardHeader className="pb-2">
                    <CardTitle className="flex items-center justify-between text-xs">
                      <span>{formatShortDate(dateKey)}</span>
                      <span className="text-muted-foreground">{items.length} task(s)</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {items.map((task) => (
                      <div
                        key={task.id}
                        className="rounded-md border border-border bg-slate-50/70 p-2.5 text-xs"
                      >
                        <p className="font-medium text-foreground">{task.title}</p>
                        <div className="mt-1.5 flex items-center justify-between text-[11px] text-muted-foreground">
                          <span>{task.customerName || task.type}</span>
                          <StatusBadge status={task.status === 'Overdue' ? 'Overdue' : task.priority} />
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>

        {/* Activity Timeline */}
        <Card>
          <CardHeader>
            <CardTitle>Activity Timeline</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3.5">
            {activities.slice(0, 6).map((act) => (
              <div key={act.id} className="flex gap-2.5">
                <div className="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary/80" />
                <div>
                  <p className="text-xs font-medium text-foreground">{act.title}</p>
                  <p className="text-[11px] text-muted-foreground">{act.detail}</p>
                  <p className="text-[10px] text-slate-400">{act.time}</p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Create Follow-up Task"
        description="Assign a call, WhatsApp message, email, or payment reminder."
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="task-form">
              Create Task
            </Button>
          </>
        }
      >
        <form id="task-form" onSubmit={handleCreate} className="grid gap-3.5 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="task-title" required>
              Task Title
            </Label>
            <Input
              id="task-title"
              required
              placeholder="e.g. Call Arun Kumar for advance confirmation"
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Type</Label>
            <Select
              value={form.type}
              onChange={(e) => setForm((p) => ({ ...p, type: e.target.value }))}
            >
              <option value="Call">Call</option>
              <option value="WhatsApp">WhatsApp</option>
              <option value="Email">Email</option>
              <option value="Payment Follow-up">Payment Follow-up</option>
              <option value="Supplier">Supplier</option>
              <option value="Internal">Internal</option>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Priority</Label>
            <Select
              value={form.priority}
              onChange={(e) => setForm((p) => ({ ...p, priority: e.target.value }))}
            >
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
              <option value="Urgent">Urgent</option>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Customer Name</Label>
            <Input
              placeholder="Arun Kumar"
              value={form.customerName}
              onChange={(e) => setForm((p) => ({ ...p, customerName: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Reference (Booking/Lead)</Label>
            <Input
              placeholder="PVB-2026-0181"
              value={form.bookingRef}
              onChange={(e) => setForm((p) => ({ ...p, bookingRef: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Due Date</Label>
            <Input
              type="date"
              value={form.dueDate}
              onChange={(e) => setForm((p) => ({ ...p, dueDate: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Assign To</Label>
            <Select
              value={form.assignedTo}
              onChange={(e) => setForm((p) => ({ ...p, assignedTo: e.target.value }))}
            >
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Notes</Label>
            <Textarea
              value={form.notes}
              onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
              placeholder="Additional follow-up context..."
            />
          </div>
        </form>
      </Dialog>
    </div>
  );
}
