import { useState } from 'react';
import { KeyRound, Loader2, Mail, Phone, Plus, ShieldCheck, UserCheck, UserX } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { useAuth } from '@/context/AuthContext';
import { useCrm } from '@/context/CrmContext';
import { useToast } from '@/context/ToastContext';
import { crmApi } from '@/services/crmApi';
import { getInitials } from '@/lib/utils';

const ROLE_OPTIONS = ['OWNER', 'ADMIN', 'SALES', 'OPERATIONS', 'ACCOUNTS'];

const EMPTY_EMP = {
  fullName: '',
  email: '',
  phone: '',
  department: 'Sales',
  jobTitle: 'Travel Consultant',
  role: 'SALES',
  password: '',
};

export function EmployeesPage() {
  const { user, can } = useAuth();
  const { employees, leads, bookings, refreshFromApi } = useCrm();
  const { toast } = useToast();

  const canManage = can('employee.manage');
  const canManageOwner = can('employee.manage_owner');

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_EMP);
  const [resetTarget, setResetTarget] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [busyId, setBusyId] = useState(null);

  const availableRoles = canManageOwner
    ? ROLE_OPTIONS
    : ROLE_OPTIONS.filter((r) => r !== 'OWNER');

  async function handleCreate(e) {
    e.preventDefault();
    setBusyId('create');
    try {
      const created = await crmApi.createEmployee(form);
      await refreshFromApi();
      toast({
        title: 'Employee created',
        description: `${created.name} added as ${created.roleCode}.`,
      });
      setCreateOpen(false);
      setForm(EMPTY_EMP);
    } catch (err) {
      toast({
        title: 'Could not create employee',
        description: err.friendlyMessage || 'Please check all fields and try again.',
        variant: 'error',
      });
    } finally {
      setBusyId(null);
    }
  }

  async function handleRoleChange(emp, role) {
    setBusyId(`role-${emp.id}`);
    try {
      await crmApi.updateEmployeeRole(emp.id, role);
      await refreshFromApi();
      toast({
        title: 'Role updated',
        description: `${emp.name} is now assigned ${role}.`,
      });
    } catch (err) {
      toast({
        title: 'Role change blocked',
        description: err.friendlyMessage || 'Could not update employee role.',
        variant: 'error',
      });
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleActive(emp) {
    const nextActive = emp.status !== 'Active';
    setBusyId(`status-${emp.id}`);
    try {
      await crmApi.updateEmployeeStatus(emp.id, nextActive);
      await refreshFromApi();
      toast({
        title: nextActive ? 'Employee activated' : 'Employee deactivated',
        description: nextActive
          ? `${emp.name} can sign in again.`
          : `${emp.name} has been deactivated and all active sessions were revoked.`,
      });
    } catch (err) {
      toast({
        title: 'Status change blocked',
        description: err.friendlyMessage || 'Could not change employee status.',
        variant: 'error',
      });
    } finally {
      setBusyId(null);
    }
  }

  async function handleResetPassword(e) {
    e.preventDefault();
    if (!resetTarget) return;
    setBusyId('reset');
    try {
      await crmApi.resetEmployeePassword(resetTarget.id, newPassword);
      toast({
        title: 'Password reset',
        description: `Reset password for ${resetTarget.name} and revoked their active sessions.`,
      });
      setResetTarget(null);
      setNewPassword('');
    } catch (err) {
      toast({
        title: 'Reset failed',
        description: err.friendlyMessage || 'Could not reset password.',
        variant: 'error',
      });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Employees & Roles"
        description="Manage PV Holidays & Trips staff accounts, RBAC roles, activation status, and password resets."
        actions={
          canManage && (
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Add Employee
            </Button>
          )
        }
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {employees.map((emp) => {
          const leadCount = leads.filter((l) => l.assignedTo === emp.id).length;
          const bookingCount = bookings.filter((b) => b.assignedTo === emp.id).length;
          const isActive = emp.status === 'Active';
          const isOwner = emp.roleCode === 'OWNER';
          const isSelf = emp.id === user?.id;
          const canEditThis = canManage && (!isOwner || canManageOwner);

          return (
            <Card key={emp.id}>
              <CardContent className="p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white">
                      {getInitials(emp.name)}
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-foreground">{emp.name}</h3>
                      <p className="text-xs text-muted-foreground">{emp.role}</p>
                    </div>
                  </div>
                  <StatusBadge status={emp.status} />
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <Badge variant={isOwner ? 'default' : 'neutral'} className="gap-1 text-[10px]">
                    <ShieldCheck className="h-3 w-3" />
                    {emp.roleCode || 'SALES'}
                  </Badge>
                  {emp.department && (
                    <Badge variant="neutral" className="text-[10px]">
                      {emp.department}
                    </Badge>
                  )}
                </div>

                <div className="mt-3 space-y-1.5 text-xs text-slate-600">
                  <p className="flex items-center gap-2">
                    <Mail className="h-3.5 w-3.5 text-slate-400" />
                    {emp.email}
                  </p>
                  <p className="flex items-center gap-2">
                    <Phone className="h-3.5 w-3.5 text-slate-400" />
                    {emp.phone || '—'}
                  </p>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 rounded-md border border-border bg-slate-50/70 p-2.5 text-xs">
                  <div>
                    <p className="text-[10px] uppercase text-muted-foreground">Leads</p>
                    <p className="font-semibold text-foreground">{leadCount}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-muted-foreground">Bookings</p>
                    <p className="font-semibold text-foreground">{bookingCount}</p>
                  </div>
                </div>

                {canEditThis && (
                  <div className="mt-4 space-y-2 border-t border-border pt-3">
                    <div className="flex items-center gap-2">
                      <Select
                        value={emp.roleCode || 'SALES'}
                        disabled={busyId === `role-${emp.id}`}
                        onChange={(e) => handleRoleChange(emp, e.target.value)}
                        className="h-8 flex-1 text-xs"
                      >
                        {(isOwner ? ROLE_OPTIONS : availableRoles).map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </Select>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 px-2"
                        title="Reset Password"
                        onClick={() => {
                          setResetTarget(emp);
                          setNewPassword('');
                        }}
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                    {!isSelf && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full h-7 text-xs"
                        disabled={busyId === `status-${emp.id}`}
                        onClick={() => handleToggleActive(emp)}
                      >
                        {busyId === `status-${emp.id}` ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : isActive ? (
                          <UserX className="h-3 w-3 text-red-600" />
                        ) : (
                          <UserCheck className="h-3 w-3 text-emerald-600" />
                        )}
                        {isActive ? 'Deactivate Account' : 'Reactivate Account'}
                      </Button>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Create Employee Modal */}
      <Dialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add Employee Account"
        description="Accounts are created by authorized administrators only. Passwords are stored using bcrypt (12 rounds)."
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="create-emp-form" disabled={busyId === 'create'}>
              {busyId === 'create' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Create Employee
            </Button>
          </>
        }
      >
        <form id="create-emp-form" onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1 sm:col-span-2">
            <Label required>Full Name</Label>
            <Input
              value={form.fullName}
              onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))}
              required
            />
          </div>
          <div className="space-y-1">
            <Label required>Email</Label>
            <Input
              type="email"
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
              required
            />
          </div>
          <div className="space-y-1">
            <Label>Phone</Label>
            <Input
              value={form.phone}
              onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
            />
          </div>
          <div className="space-y-1">
            <Label>Department</Label>
            <Input
              value={form.department}
              onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
            />
          </div>
          <div className="space-y-1">
            <Label>Job Title</Label>
            <Input
              value={form.jobTitle}
              onChange={(e) => setForm((p) => ({ ...p, jobTitle: e.target.value }))}
            />
          </div>
          <div className="space-y-1">
            <Label required>Role</Label>
            <Select
              value={form.role}
              onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))}
            >
              {availableRoles.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1">
            <Label required>Initial Password (min 8 chars)</Label>
            <Input
              type="password"
              minLength={8}
              value={form.password}
              onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
              required
            />
          </div>
        </form>
      </Dialog>

      {/* Reset Password Modal */}
      <Dialog
        open={Boolean(resetTarget)}
        onClose={() => setResetTarget(null)}
        title={`Reset Password — ${resetTarget?.name || ''}`}
        description="Resetting the password immediately revokes all active sessions for this employee."
        maxWidth="max-w-sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setResetTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" form="reset-pw-form" disabled={busyId === 'reset'}>
              {busyId === 'reset' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Reset Password
            </Button>
          </>
        }
      >
        <form id="reset-pw-form" onSubmit={handleResetPassword} className="space-y-2">
          <Label required>New Password (min 8 chars)</Label>
          <Input
            type="password"
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
          />
        </form>
      </Dialog>
    </div>
  );
}
