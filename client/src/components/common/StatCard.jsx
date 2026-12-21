import { Card, CardContent } from '@/components/ui/card';
import { cn, formatCurrency } from '@/lib/utils';

export function StatCard({ label, value, isCurrency, change, trend, subtext, icon: Icon }) {
  const trendClasses = {
    up: 'text-emerald-600',
    warning: 'text-amber-600',
    neutral: 'text-slate-600',
  };

  return (
    <Card className="transition-colors hover:border-slate-300">
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-2">
          <p className="text-xs font-medium text-muted-foreground">{label}</p>
          {Icon && (
            <div className="rounded-md bg-slate-50 p-1.5 text-slate-500">
              <Icon className="h-3.5 w-3.5" />
            </div>
          )}
        </div>
        <p className="mt-2 text-2xl font-semibold tracking-tight text-foreground tabular-nums">
          {isCurrency ? formatCurrency(value) : value}
        </p>
        <div className="mt-1.5 flex items-center gap-1.5 text-xs">
          <span className={cn('font-medium', trendClasses[trend] || trendClasses.neutral)}>
            {change}
          </span>
          <span className="text-muted-foreground">{subtext}</span>
        </div>
      </CardContent>
    </Card>
  );
}
