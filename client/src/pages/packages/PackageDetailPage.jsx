import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BedDouble, Car, CheckCircle2, Clock, Compass } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { useCrm } from '@/context/CrmContext';
import { formatCurrency } from '@/lib/utils';

export function PackageDetailPage() {
  const { packageId } = useParams();
  const { packages } = useCrm();
  const pkg = packages.find((p) => p.id === packageId);

  if (!pkg) {
    return (
      <EmptyState
        icon={Compass}
        title="Package not found"
        description="This travel package could not be located."
        action={
          <Link to="/packages">
            <Button variant="outline" size="sm">
              Back to Packages
            </Button>
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-5">
      <Link
        to="/packages"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Travel Packages
      </Link>

      <PageHeader
        title={pkg.name}
        description={`${pkg.code} · ${pkg.destination} · ${pkg.category}`}
        actions={
          <div className="flex items-center gap-2">
            <StatusBadge status={pkg.status} />
            <Link to="/itineraries">
              <Button size="sm">Use in Itinerary Builder</Button>
            </Link>
          </div>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Package Overview</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm leading-relaxed text-slate-700">{pkg.description}</p>

            <div className="grid gap-3 rounded-lg border border-border bg-slate-50/60 p-4 sm:grid-cols-2">
              <div className="flex items-start gap-2.5">
                <Clock className="mt-0.5 h-4 w-4 text-primary" />
                <div>
                  <p className="text-[11px] font-medium uppercase text-muted-foreground">Duration</p>
                  <p className="text-xs font-semibold text-foreground">
                    {pkg.durationDays} Days / {pkg.durationNights} Nights
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <BedDouble className="mt-0.5 h-4 w-4 text-primary" />
                <div>
                  <p className="text-[11px] font-medium uppercase text-muted-foreground">Accommodation</p>
                  <p className="text-xs font-medium text-foreground">{pkg.accommodation}</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5 sm:col-span-2">
                <Car className="mt-0.5 h-4 w-4 text-primary" />
                <div>
                  <p className="text-[11px] font-medium uppercase text-muted-foreground">Transportation</p>
                  <p className="text-xs font-medium text-foreground">{pkg.transportation}</p>
                </div>
              </div>
            </div>

            <div>
              <h4 className="mb-2 text-xs font-semibold text-foreground">Included Highlights &amp; Activities</h4>
              <ul className="grid gap-2 sm:grid-cols-2">
                {pkg.activities.map((act) => (
                  <li
                    key={act}
                    className="flex items-center gap-2 rounded-md border border-border bg-white px-3 py-2 text-xs text-slate-700"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    {act}
                  </li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Pricing Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-lg border border-blue-200/80 bg-blue-50/40 p-4">
              <p className="text-[11px] font-medium uppercase text-muted-foreground">Starting Price</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">
                {formatCurrency(pkg.startingPrice)}
              </p>
              <p className="text-xs text-muted-foreground">{pkg.priceUnit}</p>
            </div>
            <div className="space-y-2 text-xs text-slate-600">
              <p>Estimated cost for 2 adults: <strong className="text-foreground">{formatCurrency(pkg.startingPrice * 2)}</strong></p>
              <p>Estimated cost for 4 travellers: <strong className="text-foreground">{formatCurrency(pkg.startingPrice * 4)}</strong></p>
            </div>
            <Link to="/quotations" className="block">
              <Button variant="outline" className="w-full" size="sm">
                Create Quotation from Package
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
