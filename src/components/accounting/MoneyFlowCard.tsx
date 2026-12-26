import { Card, CardContent } from '@/components/ui/card';
import { cn, formatCurrency, formatCompactCurrency, getCurrencySymbol } from '@/lib/utils';
import { LucideIcon } from 'lucide-react';

interface Props {
  title: string;
  amount: number;
  currency: string;
  count?: number;
  countLabel?: string;
  icon: LucideIcon;
  variant?: 'default' | 'success' | 'warning' | 'danger';
  className?: string;
}


const variantStyles = {
  default: 'text-foreground',
  success: 'text-emerald-600 dark:text-emerald-400',
  warning: 'text-amber-600 dark:text-amber-400',
  danger: 'text-red-600 dark:text-red-400',
};

const iconBgStyles = {
  default: 'bg-muted',
  success: 'bg-emerald-100 dark:bg-emerald-500/20',
  warning: 'bg-amber-100 dark:bg-amber-500/20',
  danger: 'bg-red-100 dark:bg-red-500/20',
};

const iconColorStyles = {
  default: 'text-muted-foreground',
  success: 'text-emerald-600 dark:text-emerald-400',
  warning: 'text-amber-600 dark:text-amber-400',
  danger: 'text-red-600 dark:text-red-400',
};

export function MoneyFlowCard({ 
  title, 
  amount, 
  currency, 
  count, 
  countLabel,
  icon: Icon,
  variant = 'default',
  className 
}: Props) {
  return (
    <Card className={cn("overflow-hidden", className)}>
      <CardContent className="p-6">
        <div className="flex items-start justify-between">
          <div className="space-y-1 min-w-0">
            <p className="text-sm font-medium text-muted-foreground">{title}</p>
            <p className={cn("text-xl md:text-2xl font-bold tracking-tight truncate", variantStyles[variant])} title={formatCurrency(amount, currency)}>
              {formatCompactCurrency(amount, currency)}
            </p>
            {count !== undefined && (
              <p className="text-xs text-muted-foreground">
                {count} {count === 1 ? singularize(countLabel || 'items') : countLabel || 'items'}
              </p>
            )}
          </div>
          <div className={cn("p-3 rounded-lg", iconBgStyles[variant])}>
            <Icon className={cn("h-5 w-5", iconColorStyles[variant])} />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// "1 invoices" -> "1 invoice"; labels that are not plural nouns (e.g. "paid") stay as they are.
function singularize(label: string): string {
  if (label.endsWith('ses')) return label.slice(0, -1); // expenses -> expense
  if (label.endsWith('s') && !label.endsWith('ss')) return label.slice(0, -1);
  return label;
}
