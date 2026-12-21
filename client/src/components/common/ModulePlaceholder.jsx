import { CheckCircle2, Layers } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

export function ModulePlaceholder({
  title,
  description,
  apiRoute,
  entities = [],
  plannedFeatures = [],
}) {
  return (
    <div>
      <PageHeader
        title={title}
        description={description}
        actions={
          <Badge variant="default" className="px-2.5 py-1">
            Scaffolded Module
          </Badge>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-primary" />
              Planned Capabilities
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="grid gap-2.5 sm:grid-cols-2">
              {plannedFeatures.map((feature) => (
                <li
                  key={feature}
                  className="flex items-start gap-2 rounded-md border border-border bg-slate-50/50 px-3 py-2.5 text-sm text-slate-700"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary/70" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Module Architecture</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                API Endpoint Base
              </p>
              <code className="mt-1 block rounded-md border border-border bg-slate-50 px-2.5 py-1.5 font-mono text-xs text-slate-800">
                {apiRoute}
              </code>
            </div>

            {entities.length > 0 && (
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Prisma Entities
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {entities.map((entity) => (
                    <Badge key={entity} variant="neutral">
                      {entity}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            <p className="text-xs leading-relaxed text-muted-foreground">
              This route is part of the foundation shell. Business logic, validated forms
              (React Hook Form + Zod), and Neon PostgreSQL queries will be wired in the
              next phase.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
