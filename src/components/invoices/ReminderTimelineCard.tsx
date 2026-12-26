import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { Bell, Loader2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import {
  useInvoiceReminders,
  useReminderPause,
  useSetReminderPause,
  type InvoiceReminder,
} from '@/hooks/use-invoice-reminders';

const TONE_LABEL: Record<string, string> = {
  friendly: 'Friendly reminder',
  firm: 'Firm reminder',
  final: 'Final notice',
};

function reminderLabel(r: Pick<InvoiceReminder, 'kind' | 'tone' | 'days_offset'>): string {
  if (r.kind === 'chaser') return TONE_LABEL[r.tone ?? ''] ?? 'Automatic reminder';
  if (r.kind === 'manual') return 'Reminder sent by hand';
  if (r.kind === 'before_due') {
    const d = Math.abs(r.days_offset ?? 0);
    return `Upcoming due date (${d} day${d === 1 ? '' : 's'} before)`;
  }
  const d = r.days_offset ?? 0;
  return `Overdue reminder (${d} day${d === 1 ? '' : 's'} late)`;
}

interface Props {
  invoiceId: string;
  clientId: string | null;
  businessId: string | null | undefined;
  /** Issued, sent or viewed: the pause switch only matters while the invoice can be chased. */
  remindable: boolean;
}

export function ReminderTimelineCard({ invoiceId, clientId, businessId, remindable }: Props) {
  const { data: reminders, isLoading } = useInvoiceReminders(invoiceId);
  const invoiceTarget = { invoiceId };
  const { data: invoicePaused } = useReminderPause(invoiceTarget);
  const { data: clientPaused } = useReminderPause(clientId ? { clientId } : null);
  const setPause = useSetReminderPause(invoiceTarget, businessId);

  if (!remindable && !isLoading && (reminders?.length ?? 0) === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Bell className="h-5 w-5" />Reminders</CardTitle>
        <CardDescription>Payment reminders emailed to the client for this invoice.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {remindable && (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="invoice-reminders-switch" className="text-sm font-medium">
                Automatic reminders
              </Label>
              <Switch
                id="invoice-reminders-switch"
                checked={!invoicePaused}
                disabled={setPause.isPending || invoicePaused === undefined}
                onCheckedChange={(on) => setPause.mutate(!on)}
              />
            </div>
            {invoicePaused && (
              <p className="text-xs text-muted-foreground">Paused. No automatic reminders go out for this invoice. You can still send one by hand.</p>
            )}
            {!invoicePaused && clientPaused && clientId && businessId && (
              <p className="text-xs text-muted-foreground">
                Paused for all of this client's invoices.{' '}
                <Link to={`/b/${businessId}/clients/${clientId}`} className="underline">Change on the client page</Link>
              </p>
            )}
          </div>
        )}

        {isLoading ? (
          <div className="flex justify-center py-2"><Loader2 className="h-4 w-4 animate-spin text-muted-foreground" /></div>
        ) : !reminders?.length ? (
          <p className="text-sm text-muted-foreground">No reminders sent yet.</p>
        ) : (
          <ol className="space-y-3">
            {reminders.map((r) => (
              <li key={r.id} className="flex gap-3">
                <div className={`w-2 h-2 rounded-full mt-2 shrink-0 ${r.status === 'sent' ? 'bg-primary' : 'bg-destructive'}`} />
                <div className="min-w-0">
                  <p className="text-sm font-medium flex items-center gap-2 flex-wrap">
                    {reminderLabel(r)}
                    {r.status !== 'sent' && <Badge variant="destructive" className="text-[10px] px-1.5 py-0">Not delivered</Badge>}
                  </p>
                  <p className="text-xs text-muted-foreground break-all">
                    {format(new Date(r.created_at), 'd MMM yyyy, HH:mm')}
                    {r.recipient_email ? ` · to ${r.recipient_email}` : ''}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
