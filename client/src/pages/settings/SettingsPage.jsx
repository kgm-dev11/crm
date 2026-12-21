import { useOutletContext } from 'react-router-dom';
import { Database, RefreshCw, RotateCcw } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useCrm } from '@/context/CrmContext';
import { useToast } from '@/context/ToastContext';
import { cn } from '@/lib/utils';

export function SettingsPage() {
  const { health } = useOutletContext();
  const { resetDemoData } = useCrm();
  const { toast } = useToast();

  function handleReset() {
    resetDemoData();
    toast({
      title: 'Demo data reset',
      description: 'Restored initial Arun Kumar (Munnar) walkthrough dataset.',
      variant: 'info',
    });
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Settings"
        description="Company branding details, backend/Neon PostgreSQL diagnostics, and demo workspace controls."
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Company Profile</CardTitle>
            <CardDescription>Displayed on quotation previews and customer vouchers</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-1.5">
              <Label>Company Name</Label>
              <Input defaultValue="PV Holidays & Trips" readOnly />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Default Currency</Label>
                <Input defaultValue="INR (₹)" readOnly />
              </div>
              <div className="space-y-1.5">
                <Label>Primary Office</Label>
                <Input defaultValue="Chennai, Tamil Nadu" readOnly />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Contact Email</Label>
                <Input defaultValue="sales@pvholidays.in" readOnly />
              </div>
              <div className="space-y-1.5">
                <Label>Contact Phone</Label>
                <Input defaultValue="+91 98400 11200" readOnly />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="h-4 w-4 text-primary" />
              Backend &amp; Neon Database Status
            </CardTitle>
            <CardDescription>Live health check against /api/v1/health/db</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={health.apiStatus === 'online' ? 'success' : 'danger'}>
                API: {health.apiStatus}
              </Badge>
              <Badge
                variant={
                  health.dbStatus === 'connected'
                    ? 'success'
                    : health.dbStatus === 'unconfigured'
                      ? 'warning'
                      : 'danger'
                }
              >
                Database: {health.dbStatus}
              </Badge>
            </div>

            <p className="text-xs leading-relaxed text-muted-foreground">
              {health.dbStatus === 'connected'
                ? `Connected to Neon PostgreSQL database "${health.dbInfo?.database}".`
                : 'Currently running in frontend demo data mode. Once the Express server and Neon PostgreSQL connection are active, live health metrics will display here.'}
            </p>

            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" onClick={health.refresh}>
                <RefreshCw className={cn('h-3.5 w-3.5', health.loading && 'animate-spin')} />
                Re-check Connection
              </Button>
              <Button variant="outline" size="sm" onClick={handleReset}>
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Demo Data
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
