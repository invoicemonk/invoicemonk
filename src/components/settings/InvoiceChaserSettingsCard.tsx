import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, Plus, RotateCcw, Save, Trash2, Zap } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Separator } from '@/components/ui/separator';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useBusiness } from '@/contexts/BusinessContext';
import {
  useChaserEntitlement,
  useChaserSettings,
  useSaveChaserSettings,
} from '@/hooks/use-invoice-reminders';
import {
  CHASER_MIN_GAP_DAYS,
  CHASER_PLACEHOLDERS,
  DEFAULT_CHASER_STEPS,
  MAX_BODY_LENGTH,
  MAX_CHASER_STEPS,
  MAX_DAYS_OVERDUE,
  MAX_SUBJECT_LENGTH,
  defaultStepForTone,
  defaultToneForDays,
  fillTemplate,
  type ChaserStep,
  type ChaserTone,
} from '../../../supabase/functions/_shared/invoice-chaser';

const TONE_LABEL: Record<ChaserTone, string> = { friendly: 'Friendly', firm: 'Firm', final: 'Final notice' };

const SAMPLE_VARS = {
  client_name: 'Ada Lovelace',
  invoice_number: 'INV-0042',
  amount_due: 'NGN 250,000.00',
  due_date: 'December 1, 2026',
  days_overdue: '7',
  business_name: 'Your business',
};

function stepErrors(steps: ChaserStep[]): string | null {
  const days = steps.map((s) => s.days_overdue);
  if (days.some((d) => !Number.isInteger(d) || d < 1 || d > MAX_DAYS_OVERDUE)) {
    return `Days overdue must be a whole number from 1 to ${MAX_DAYS_OVERDUE}.`;
  }
  if (new Set(days).size !== days.length) return 'Two steps can’t use the same day.';
  if (steps.some((s) => !s.subject.trim() || !s.body.trim())) return 'Every step needs a subject and a message.';
  return null;
}

export function InvoiceChaserSettingsCard() {
  const { currentBusiness } = useBusiness();
  const businessId = currentBusiness?.id;
  const { data: entitled, isLoading: entitlementLoading } = useChaserEntitlement();
  const { data: settings, isLoading: settingsLoading } = useChaserSettings(entitled ? businessId : null);
  const save = useSaveChaserSettings(businessId);

  const [enabled, setEnabled] = useState(false);
  const [steps, setSteps] = useState<ChaserStep[]>(DEFAULT_CHASER_STEPS);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (settings) {
      setEnabled(settings.enabled);
      setSteps(settings.steps);
      setDirty(false);
    }
  }, [settings]);

  const update = (next: ChaserStep[]) => {
    setSteps(next);
    setDirty(true);
  };

  const updateStep = (index: number, patch: Partial<ChaserStep>) => {
    update(steps.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  };

  const addStep = () => {
    const last = steps[steps.length - 1]?.days_overdue ?? 0;
    const days = Math.min(MAX_DAYS_OVERDUE, last + 7);
    update([...steps, { ...defaultStepForTone(defaultToneForDays(days)), days_overdue: days }]);
  };

  const error = stepErrors(steps);

  const handleSave = () => {
    if (error) return;
    save.mutate({ enabled, steps: [...steps].sort((a, b) => a.days_overdue - b.days_overdue) });
  };

  return (
    <Card className="mt-6">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Zap className="h-5 w-5" />
          Late-invoice chaser
          <Badge variant="secondary">Paid plans</Badge>
        </CardTitle>
        <CardDescription>
          Chase overdue invoices automatically with reminders that get firmer over time: friendly, then firm, then a final
          notice. Each email includes a pay-now link when online payments are connected, or your bank details when they
          aren’t. Reminders stop as soon as the invoice is paid, voided or credited.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {entitlementLoading || (entitled && settingsLoading) ? (
          <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
        ) : !entitled ? (
          <div className="rounded-lg border border-border bg-muted/40 p-4 space-y-3">
            <p className="text-sm">
              The chaser is included in every paid plan. Your plan keeps the plain reminders you set up above.
            </p>
            {businessId && (
              <Button asChild size="sm"><Link to={`/b/${businessId}/billing`}>See plans</Link></Button>
            )}
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between gap-4">
              <div>
                <Label htmlFor="chaser-enabled" className="font-medium">Chase overdue invoices for {currentBusiness?.name ?? 'this business'}</Label>
                <p className="text-sm text-muted-foreground">
                  When on, these steps replace the plain overdue reminders. Reminders before the due date keep your schedule above.
                </p>
              </div>
              <Switch
                id="chaser-enabled"
                checked={enabled}
                onCheckedChange={(v) => { setEnabled(v); setDirty(true); }}
              />
            </div>

            <Separator />

            <div className="space-y-4">
              {steps.map((step, index) => (
                <div key={index} className="rounded-lg border border-border p-4 space-y-3">
                  <div className="flex flex-wrap items-end gap-3">
                    <div className="space-y-1">
                      <Label htmlFor={`chaser-days-${index}`} className="text-xs">Days overdue</Label>
                      <Input
                        id={`chaser-days-${index}`}
                        type="number"
                        min={1}
                        max={MAX_DAYS_OVERDUE}
                        className="w-24"
                        value={Number.isFinite(step.days_overdue) ? step.days_overdue : ''}
                        onChange={(e) => updateStep(index, { days_overdue: e.target.value === '' ? NaN : Math.round(Number(e.target.value)) })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Tone</Label>
                      <Select value={step.tone} onValueChange={(tone) => updateStep(index, { tone: tone as ChaserTone })}>
                        <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {(Object.keys(TONE_LABEL) as ChaserTone[]).map((t) => (
                            <SelectItem key={t} value={t}>{TONE_LABEL[t]}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="ml-auto flex gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        title="Use the default wording for this tone"
                        onClick={() => {
                          const d = defaultStepForTone(step.tone);
                          updateStep(index, { subject: d.subject, body: d.body });
                        }}
                      >
                        <RotateCcw className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        title="Remove step"
                        disabled={steps.length <= 1}
                        onClick={() => update(steps.filter((_, i) => i !== index))}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`chaser-subject-${index}`} className="text-xs">Subject</Label>
                    <Input
                      id={`chaser-subject-${index}`}
                      value={step.subject}
                      maxLength={MAX_SUBJECT_LENGTH}
                      onChange={(e) => updateStep(index, { subject: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`chaser-body-${index}`} className="text-xs">Message</Label>
                    <Textarea
                      id={`chaser-body-${index}`}
                      value={step.body}
                      maxLength={MAX_BODY_LENGTH}
                      className="min-h-[120px]"
                      onChange={(e) => updateStep(index, { body: e.target.value })}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    <span className="font-medium">Subject preview:</span>{' '}
                    {fillTemplate(step.subject, { ...SAMPLE_VARS, days_overdue: String(step.days_overdue || 0) })}
                  </p>
                </div>
              ))}

              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" onClick={addStep} disabled={steps.length >= MAX_CHASER_STEPS}>
                  <Plus className="h-4 w-4 mr-1" />Add step
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => update(DEFAULT_CHASER_STEPS.map((s) => ({ ...s })))}>
                  <RotateCcw className="h-4 w-4 mr-1" />Reset all to defaults
                </Button>
              </div>

              <p className="text-xs text-muted-foreground">
                Placeholders: {CHASER_PLACEHOLDERS.map((p) => `{${p}}`).join(', ')}. Steps go out in order, one email a day at most, and at
                least {CHASER_MIN_GAP_DAYS} days apart. You can pause reminders for one invoice or one client from their pages.
              </p>
            </div>

            {error && <p className="text-sm text-destructive">{error}</p>}

            <Button onClick={handleSave} disabled={save.isPending || !!error || (!dirty && !settings?.isDefault)}>
              {save.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
              Save chaser settings
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}
