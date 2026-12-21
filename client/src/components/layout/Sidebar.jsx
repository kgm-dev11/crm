import { NavLink } from 'react-router-dom';
import { PanelLeftClose, PanelLeftOpen, Plane, X } from 'lucide-react';
import { NAVIGATION_GROUPS } from '@/routes/navigation';
import { cn } from '@/lib/utils';

export function Sidebar({ open, onClose, collapsed, onToggleCollapse }) {
  return (
    <>
      {/* Mobile backdrop */}
      {open && (
        <div
          className="no-print fixed inset-0 z-40 bg-slate-900/25 backdrop-blur-[1px] lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={cn(
          'no-print fixed inset-y-0 left-0 z-50 flex flex-col border-r border-border bg-white transition-all duration-200 ease-out lg:static lg:translate-x-0',
          collapsed ? 'lg:w-[68px]' : 'lg:w-60',
          'w-60',
          open ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {/* Brand Header */}
        <div
          className={cn(
            'flex h-14 shrink-0 items-center border-b border-border px-3.5',
            collapsed ? 'lg:justify-center' : 'justify-between'
          )}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-white shadow-subtle">
              <Plane className="h-4 w-4" />
            </div>
            <div className={cn('leading-tight', collapsed && 'lg:hidden')}>
              <p className="truncate text-[13px] font-semibold tracking-tight text-foreground">
                PV Holidays &amp; Trips
              </p>
              <p className="text-[11px] text-muted-foreground">Travel CRM</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-muted-foreground hover:bg-slate-100 hover:text-foreground lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Groups */}
        <nav className="flex-1 overflow-y-auto px-2.5 py-3">
          <div className="space-y-4">
            {NAVIGATION_GROUPS.map((group) => (
              <div key={group.label}>
                <p
                  className={cn(
                    'mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400',
                    collapsed && 'lg:hidden'
                  )}
                >
                  {group.label}
                </p>
                <ul className="space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <li key={item.path}>
                        <NavLink
                          to={item.path}
                          end={item.path === '/'}
                          onClick={onClose}
                          title={collapsed ? item.title : undefined}
                          className={({ isActive }) =>
                            cn(
                              'flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors',
                              collapsed && 'lg:justify-center lg:px-0',
                              isActive
                                ? 'bg-blue-50 text-primary'
                                : 'text-slate-600 hover:bg-slate-100/80 hover:text-foreground'
                            )
                          }
                        >
                          <Icon className="h-4 w-4 shrink-0" />
                          <span className={cn('truncate', collapsed && 'lg:hidden')}>
                            {item.title}
                          </span>
                        </NavLink>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </nav>

        {/* Collapse toggle (desktop) & Version */}
        <div className="shrink-0 border-t border-border p-2.5">
          <button
            type="button"
            onClick={onToggleCollapse}
            className={cn(
              'hidden w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-foreground lg:flex',
              collapsed && 'justify-center px-0'
            )}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <>
                <PanelLeftClose className="h-4 w-4" />
                <span>Collapse sidebar</span>
              </>
            )}
          </button>
        </div>
      </aside>
    </>
  );
}
