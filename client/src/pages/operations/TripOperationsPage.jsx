import { Link } from 'react-router-dom';
import { BedDouble, Car, CheckSquare, MapPin, Square, User } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useCrm } from '@/context/CrmContext';
import { formatDateRange } from '@/lib/utils';

export function TripOperationsPage() {
  const { operations, toggleOperationCheck } = useCrm();

  return (
    <div className="space-y-5">
      <PageHeader
        title="Trip Operations"
        description="Coordinate hotel confirmations, transport and driver assignments, pickup/drop schedules, and travel readiness checklists."
      />

      <div className="grid gap-4">
        {operations.map((op) => {
          const done = op.checklist.filter((c) => c.done).length;
          const total = op.checklist.length;
          const readinessPct = total > 0 ? Math.round((done / total) * 100) : 0;
          const isReady = readinessPct === 100;

          return (
            <Card key={op.id}>
              <CardHeader className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/bookings/${op.bookingId}`}
                      className="font-mono text-xs font-semibold text-primary hover:underline"
                    >
                      {op.bookingRef}
                    </Link>
                    <CardTitle className="text-sm">{op.customerName}</CardTitle>
                    <StatusBadge status={isReady ? 'Ready' : 'Action Needed'} />
                  </div>
                  <CardDescription className="mt-1">
                    {op.destination} · {formatDateRange(op.travelDate, op.returnDate)} ·{' '}
                    {op.travellers} travellers
                  </CardDescription>
                </div>

                <div className="flex min-w-[180px] flex-col gap-1 sm:items-end">
                  <span className="text-xs font-semibold tabular-nums text-foreground">
                    {readinessPct}% Ready ({done}/{total})
                  </span>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 sm:w-44">
                    <div
                      className={`h-full rounded-full transition-all ${
                        isReady ? 'bg-emerald-500' : 'bg-primary'
                      }`}
                      style={{ width: `${readinessPct}%` }}
                    />
                  </div>
                </div>
              </CardHeader>

              <CardContent className="grid gap-5 p-5 lg:grid-cols-2">
                {/* Logistics */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-md border border-border bg-slate-50/60 p-3 text-xs">
                    <div className="mb-1 flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase text-muted-foreground">
                        <BedDouble className="h-3 w-3" /> Hotel
                      </span>
                      <StatusBadge status={op.hotelStatus} />
                    </div>
                    <p className="font-semibold text-foreground">{op.hotelName}</p>
                    <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                      Conf #{op.hotelConfirmationNo}
                    </p>
                  </div>

                  <div className="rounded-md border border-border bg-slate-50/60 p-3 text-xs">
                    <div className="mb-1 flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase text-muted-foreground">
                        <Car className="h-3 w-3" /> Transport
                      </span>
                      <StatusBadge status={op.supplierStatus} />
                    </div>
                    <p className="font-semibold text-foreground">{op.transportVehicle}</p>
                    <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                      <User className="h-3 w-3" />
                      {op.driverName} · {op.driverPhone}
                    </p>
                  </div>

                  <div className="rounded-md border border-border bg-white p-3 text-xs">
                    <p className="mb-1 inline-flex items-center gap-1 text-[10px] font-semibold uppercase text-muted-foreground">
                      <MapPin className="h-3 w-3 text-emerald-600" /> Pickup
                    </p>
                    <p className="font-medium text-foreground">{op.pickupInfo}</p>
                  </div>

                  <div className="rounded-md border border-border bg-white p-3 text-xs">
                    <p className="mb-1 inline-flex items-center gap-1 text-[10px] font-semibold uppercase text-muted-foreground">
                      <MapPin className="h-3 w-3 text-primary" /> Drop
                    </p>
                    <p className="font-medium text-foreground">{op.dropInfo}</p>
                  </div>
                </div>

                {/* Interactive Checklist */}
                <div>
                  <p className="mb-2 text-xs font-semibold text-foreground">
                    Operational Checklist
                  </p>
                  <ul className="space-y-1.5">
                    {op.checklist.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await toggleOperationCheck(op.id, item.id);
                            } catch {
                              /* Error toast handled by caller if needed */
                            }
                          }}
                          className="flex w-full items-center gap-2.5 rounded-md border border-border bg-white px-3 py-2 text-left text-xs transition-colors hover:bg-slate-50"
                        >
                          {item.done ? (
                            <CheckSquare className="h-4 w-4 shrink-0 text-emerald-600" />
                          ) : (
                            <Square className="h-4 w-4 shrink-0 text-slate-300" />
                          )}
                          <span
                            className={
                              item.done
                                ? 'text-muted-foreground line-through'
                                : 'font-medium text-slate-800'
                            }
                          >
                            {item.label}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
