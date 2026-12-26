import { Bell } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { useReminderPause, useSetReminderPause } from '@/hooks/use-invoice-reminders';

interface Props {
  clientId: string;
  businessId: string | null | undefined;
}

/** Per-client "pause reminders" switch. Pauses every automatic reminder for the client's invoices. */
export function ClientRemindersCard({ clientId, businessId }: Props) {
  const target = { clientId };
  const { data: paused } = useReminderPause(target);
  const setPause = useSetReminderPause(target, businessId);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm flex items-center gap-2"><Bell className="h-4 w-4" />Payment reminders</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <Label htmlFor="client-reminders-switch" className="text-sm">Automatic reminders</Label>
          <Switch
            id="client-reminders-switch"
            checked={!paused}
            disabled={setPause.isPending || paused === undefined || !businessId}
            onCheckedChange={(on) => setPause.mutate(!on)}
          />
        </div>
        <p className="text-xs text-muted-foreground">
          {paused
            ? 'Paused. This client gets no automatic reminders for any invoice. You can still send one by hand from an invoice.'
            : 'This client gets your scheduled payment reminders for unpaid invoices.'}
        </p>
      </CardContent>
    </Card>
  );
}
