import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useBusiness } from '@/contexts/BusinessContext';
import { toast } from 'sonner';
import { captureError } from '@/lib/sentry';
import type { Json } from '@/integrations/supabase/types';
import {
  normalizeChaserSteps,
  type ChaserStep,
} from '../../supabase/functions/_shared/invoice-chaser';

export interface InvoiceReminder {
  id: string;
  kind: 'before_due' | 'overdue' | 'chaser' | 'manual' | string;
  tone: string | null;
  step_index: number | null;
  days_offset: number | null;
  recipient_email: string | null;
  subject: string | null;
  status: 'sent' | 'failed' | string;
  created_at: string;
}

/** Every reminder attempt for an invoice, newest first. */
export function useInvoiceReminders(invoiceId: string | undefined) {
  return useQuery({
    queryKey: ['invoice-reminders', invoiceId],
    enabled: !!invoiceId,
    queryFn: async (): Promise<InvoiceReminder[]> => {
      const { data, error } = await supabase
        .from('invoice_reminders')
        .select('id, kind, tone, step_index, days_offset, recipient_email, subject, status, created_at')
        .eq('invoice_id', invoiceId!)
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw error;
      return data ?? [];
    },
  });
}

export type PauseTarget = { invoiceId: string; clientId?: never } | { clientId: string; invoiceId?: never };

function pauseKey(target: PauseTarget) {
  return ['reminder-pause', target.invoiceId ? `invoice:${target.invoiceId}` : `client:${target.clientId}`];
}

/** Whether automatic reminders are paused for an invoice or a client. */
export function useReminderPause(target: PauseTarget | null) {
  return useQuery({
    queryKey: target ? pauseKey(target) : ['reminder-pause', 'none'],
    enabled: !!target,
    queryFn: async (): Promise<boolean> => {
      let query = supabase.from('reminder_pauses').select('id');
      query = target!.invoiceId ? query.eq('invoice_id', target!.invoiceId) : query.eq('client_id', target!.clientId!);
      const { data, error } = await query.maybeSingle();
      if (error) throw error;
      return !!data;
    },
  });
}

export function useSetReminderPause(target: PauseTarget | null, businessId: string | null | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (paused: boolean) => {
      if (!target || !businessId) throw new Error('Missing invoice or client');
      if (paused) {
        const { error } = await supabase.from('reminder_pauses').insert({
          business_id: businessId,
          invoice_id: target.invoiceId ?? null,
          client_id: target.clientId ?? null,
        });
        // 23505: already paused (unique index), which is the state we wanted.
        if (error && error.code !== '23505') throw error;
      } else {
        let query = supabase.from('reminder_pauses').delete();
        query = target.invoiceId ? query.eq('invoice_id', target.invoiceId) : query.eq('client_id', target.clientId!);
        const { error } = await query;
        if (error) throw error;
      }
      return paused;
    },
    onSuccess: (paused) => {
      if (target) queryClient.setQueryData(pauseKey(target), paused);
      toast.success(paused ? 'Automatic reminders paused' : 'Automatic reminders resumed');
    },
    onError: (error) => {
      captureError(error, { context: 'set-reminder-pause' });
      toast.error('Could not change the reminder setting. Please try again.');
    },
  });
}

/** Whether the current business's plan includes the late-invoice chaser. */
export function useChaserEntitlement() {
  const { currentBusiness, checkTierLimit } = useBusiness();
  return useQuery({
    queryKey: ['tier-feature', currentBusiness?.id, 'invoice_chaser_enabled'],
    enabled: !!currentBusiness?.id,
    queryFn: async () => (await checkTierLimit('invoice_chaser_enabled')).allowed === true,
  });
}

export interface ChaserSettings {
  enabled: boolean;
  steps: ChaserStep[];
  /** True when the business never saved settings (defaults shown). */
  isDefault: boolean;
}

export function useChaserSettings(businessId: string | null | undefined) {
  return useQuery({
    queryKey: ['invoice-chaser-settings', businessId],
    enabled: !!businessId,
    queryFn: async (): Promise<ChaserSettings> => {
      const { data, error } = await supabase
        .from('invoice_chaser_settings')
        .select('enabled, steps')
        .eq('business_id', businessId!)
        .maybeSingle();
      if (error) throw error;
      return {
        enabled: data?.enabled ?? false,
        steps: normalizeChaserSteps(data?.steps ?? null),
        isDefault: !data,
      };
    },
  });
}

export function useSaveChaserSettings(businessId: string | null | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (settings: { enabled: boolean; steps: ChaserStep[] }) => {
      if (!businessId) throw new Error('No business selected');
      const steps = normalizeChaserSteps(settings.steps);
      const { error } = await supabase
        .from('invoice_chaser_settings')
        .upsert({ business_id: businessId, enabled: settings.enabled, steps: steps as unknown as Json }, { onConflict: 'business_id' });
      if (error) throw error;
      return { enabled: settings.enabled, steps, isDefault: false } satisfies ChaserSettings;
    },
    onSuccess: (saved) => {
      queryClient.setQueryData(['invoice-chaser-settings', businessId], saved);
      toast.success('Late-invoice chaser saved');
    },
    onError: (error) => {
      captureError(error, { context: 'save-chaser-settings' });
      toast.error('Could not save the chaser settings. Please try again.');
    },
  });
}
