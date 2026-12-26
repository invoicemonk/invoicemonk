import { useState, useRef } from 'react';
import { INPUT_LIMITS, splitLineItemDescription } from '@/lib/input-limits';
import { getBusinessProfileMissingFields } from '@/lib/business-profile-guard';
import { motion } from 'framer-motion';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { 
  ArrowLeft, Lock, Download, Send, FileText, History, CheckCircle2,
  Ban, DollarSign, Loader2, Clock, AlertCircle, AlertTriangle, Building2, User, Shield, Eye, FileX, Upload, Paperclip, Bell, ExternalLink, Plus, Copy
} from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useInvoice, useIssueInvoice, useVoidInvoice, useRecordPayment } from '@/hooks/use-invoices';
import { useInvoiceTemplates } from '@/hooks/use-invoice-templates';
import { useInvoiceAuditLogs } from '@/hooks/use-audit-logs';
import { useDownloadInvoicePdf } from '@/hooks/use-invoice-pdf';
import { ConfirmIssueDialog } from '@/components/invoices/ConfirmIssueDialog';
import { useCreditNoteByInvoice } from '@/hooks/use-credit-notes';
import { useInvoicePayments } from '@/hooks/use-payments';
import { useInvoicePaymentProofs, useUploadPaymentProof } from '@/hooks/use-payment-proofs';
import { useReceiptsByInvoice, useGenerateReceipt, useDownloadReceiptPdf } from '@/hooks/use-receipts';
import { useParentDepositInvoice, useChildFinalInvoices } from '@/hooks/use-parent-deposit-invoice';
import { InvoicePreviewDialog } from '@/components/invoices/InvoicePreviewDialog';
import { ComplianceArtifactsSection } from '@/components/invoices/ComplianceArtifactsSection';
import { RegulatoryStatusSection } from '@/components/invoices/RegulatoryStatusSection';
import { SendInvoiceDialog } from '@/components/invoices/SendInvoiceDialog';
import { ReminderTimelineCard } from '@/components/invoices/ReminderTimelineCard';
import { useQueryClient } from '@tanstack/react-query';
import { useBusiness } from '@/contexts/BusinessContext';
import { useAuth } from '@/contexts/AuthContext';
import { BusinessAccessGuard } from '@/components/app/BusinessAccessGuard';
import { PaymentMethodCard } from '@/components/payment-methods/PaymentMethodCard';
import { usePaymentMethods, usePaymentMethodsByBusiness } from '@/hooks/use-payment-methods';

import { supabase } from '@/integrations/supabase/client';
import { Receipt as ReceiptIcon } from 'lucide-react';
import { toast } from 'sonner';
import type { Database } from '@/integrations/supabase/types';

type InvoiceStatus = Database['public']['Enums']['invoice_status'];

interface IssuerSnapshot {
  legal_name?: string;
  name?: string;
  tax_id?: string;
  address?: Record<string, unknown>;
  jurisdiction?: string;
  contact_email?: string;
  contact_phone?: string;
}

interface RecipientSnapshot {
  name?: string;
  email?: string;
  tax_id?: string;
  address?: Record<string, unknown>;
  phone?: string;
}

const statusColors: Record<InvoiceStatus, string> = {
  draft: 'bg-muted text-muted-foreground',
  issued: 'bg-blue-500/10 text-blue-600',
  sent: 'bg-amber-500/10 text-amber-600',
  viewed: 'bg-purple-500/10 text-purple-600',
  paid: 'bg-emerald-500/10 text-emerald-600',
  voided: 'bg-destructive/10 text-destructive',
  credited: 'bg-orange-500/10 text-orange-600',
};

export default function InvoiceDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data: invoice, isLoading, error, refetch: refetchInvoice } = useInvoice(id);
  const queryClient = useQueryClient();
  const { data: auditLogs } = useInvoiceAuditLogs(id);
  const { data: creditNote } = useCreditNoteByInvoice(id);
  const { data: payments } = useInvoicePayments(id);
  const { data: paymentProofs } = useInvoicePaymentProofs(id);
  const { data: invoiceReceipts } = useReceiptsByInvoice(id);
  // Deposit / final invoice linkage
  const invoiceKind = (invoice as unknown as { kind?: string })?.kind || 'standard';
  const parentInvoiceId = (invoice as unknown as { parent_invoice_id?: string | null })?.parent_invoice_id || null;
  const { data: parentDeposit } = useParentDepositInvoice(invoiceKind === 'final' ? parentInvoiceId : null);
  const { data: childFinals } = useChildFinalInvoices(invoiceKind === 'deposit' ? id : null);
  const issueInvoice = useIssueInvoice();
  const voidInvoice = useVoidInvoice();
  const recordPayment = useRecordPayment();
  const downloadPdf = useDownloadInvoicePdf();
  const downloadReceiptPdf = useDownloadReceiptPdf();
  const generateReceipt = useGenerateReceipt();
  const uploadProof = useUploadPaymentProof();
  const { isStarter, isProfessional, currentBusiness } = useBusiness();
  const { data: templates } = useInvoiceTemplates();

  // For drafts without a template_snapshot, look up the live template by template_id
  const draftTemplateConfig = (() => {
    if (invoice?.template_snapshot) return undefined; // issued invoices already have snapshot
    if (!invoice?.template_id || !templates) return undefined;
    const tpl = templates.find(t => t.id === invoice.template_id);
    if (!tpl) return undefined;
    return { layout: tpl.layout, styles: tpl.styles };
  })();

  // For drafts (no payment_method_snapshot yet) resolve the live payment method so the
  // preview shows the same instructions the issued invoice will carry.
  const invoiceCurrencyAccountId = (invoice as unknown as { currency_account_id?: string | null })?.currency_account_id || undefined;
  const { data: accountPaymentMethods } = usePaymentMethods(invoiceCurrencyAccountId);
  const { data: businessPaymentMethods } = usePaymentMethodsByBusiness(
    !invoiceCurrencyAccountId ? currentBusiness?.id : undefined
  );
  const draftPaymentMethod = (() => {
    if (invoice?.payment_method_snapshot) return undefined; // issued: snapshot wins
    const pool = (accountPaymentMethods?.length ? accountPaymentMethods : businessPaymentMethods) || [];
    if (pool.length === 0) return undefined;
    const selectedId = (invoice as unknown as { payment_method_id?: string | null })?.payment_method_id;
    return pool.find(m => m.id === selectedId) || pool.find(m => m.is_default) || pool[0];
  })();



  const [voidDialogOpen, setVoidDialogOpen] = useState(false);
  const [issueConfirmOpen, setIssueConfirmOpen] = useState(false);
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [sendDialogOpen, setSendDialogOpen] = useState(false);
  const [voidReason, setVoidReason] = useState('');
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [paymentReference, setPaymentReference] = useState('');
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0]);
  const [paymentNotes, setPaymentNotes] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const proofFileRef = useRef<HTMLInputElement>(null);
  const [sendingReminder, setSendingReminder] = useState(false);

  // Overdue and cooldown logic
  const isOverdue = invoice && (invoice.status === 'issued' || invoice.status === 'sent' || invoice.status === 'viewed') && invoice.due_date && invoice.due_date < new Date().toISOString().split('T')[0];
  const lastReminderAt = invoice?.last_reminder_sent_at ? new Date(invoice.last_reminder_sent_at).getTime() : null;
  const cooldownActive = lastReminderAt ? (Date.now() - lastReminderAt) < 24 * 60 * 60 * 1000 : false;
  const hoursAgo = lastReminderAt ? Math.floor((Date.now() - lastReminderAt) / (1000 * 60 * 60)) : null;

  const handleSendReminder = async () => {
    if (!id) return;
    setSendingReminder(true);
    try {
      const { data, error } = await supabase.functions.invoke('send-invoice-reminder', {
        body: { invoice_id: id }
      });
      if (error) throw error;
      if (data?.error) {
        toast.error(data.error);
      } else {
        toast.success('Payment reminder sent successfully');
        refetchInvoice();
        queryClient.invalidateQueries({ queryKey: ['invoice-reminders', id] });
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to send reminder');
    } finally {
      setSendingReminder(false);
    }
  };

  const formatCurrency = (amount: number, currency: string = 'USD') => {
    return new Intl.NumberFormat('en-NG', { style: 'currency', currency }).format(amount);
  };

  const formatDate = (date: string | null) => {
    if (!date) return '-';
    return new Date(date).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  };

  const formatDateTime = (date: string) => {
    return new Date(date).toLocaleString('en-US', { 
      year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' 
    });
  };

  const isImmutable = invoice?.status !== 'draft';
  
  // Parse snapshots
  const issuerSnapshot = invoice?.issuer_snapshot as IssuerSnapshot | null;
  const recipientSnapshot = invoice?.recipient_snapshot as RecipientSnapshot | null;
  const hasSnapshots = !!issuerSnapshot || !!recipientSnapshot;

  const profileMissingFields = getBusinessProfileMissingFields(currentBusiness);
  const isProfileIncomplete = profileMissingFields.length > 0;

  const handleIssue = async () => {
    if (isProfileIncomplete) {
      toast.error(`Complete your business profile (${profileMissingFields.length} field${profileMissingFields.length === 1 ? '' : 's'} remaining)`, {
        description: `You need to add: ${profileMissingFields.join(', ')} before you can issue invoices. Go to Business Settings to complete your profile.`,
      });
      return;
    }
    setIssueConfirmOpen(true);
  };

  const confirmIssue = async () => {
    setIssueConfirmOpen(false);
    if (id) {
      await issueInvoice.mutateAsync(id);
      await refetchInvoice();
    }
  };

  const handleDownloadPdf = () => {
    if (id && invoice) {
      downloadPdf.mutate({ invoiceId: id, invoiceNumber: invoice.invoice_number });
    }
  };

  const handleVoid = async () => {
    if (id && voidReason.trim()) {
      await voidInvoice.mutateAsync({ invoiceId: id, reason: voidReason });
      setVoidDialogOpen(false);
    }
  };

  const handleRecordPayment = async () => {
    if (id && paymentAmount && invoice) {
      const result = await recordPayment.mutateAsync({ 
        invoiceId: id, 
        amount: parseFloat(paymentAmount),
        paymentMethod: paymentMethod || undefined,
        paymentReference: paymentReference || undefined,
        paymentDate: paymentDate,
        notes: paymentNotes || undefined
      });

      // Upload proof of payment if a file was selected
      const paymentId = result?.payment_id;
      if (proofFile && paymentId && user?.id) {
        await uploadProof.mutateAsync({
          paymentId,
          invoiceId: id,
          businessId: invoice.business_id || '',
          file: proofFile,
          userId: user.id,
        });
      }

      setPaymentDialogOpen(false);
      setPaymentAmount('');
      setPaymentMethod('');
      setPaymentReference('');
      setPaymentDate(new Date().toISOString().split('T')[0]);
      setPaymentNotes('');
      setProofFile(null);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error || !invoice) {
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}><ArrowLeft className="h-4 w-4" /></Button>
          <h1 className="text-3xl font-bold">Invoice Not Found</h1>
        </div>
        <Card>
          <CardContent className="flex flex-col items-center py-12">
            <FileText className="h-12 w-12 text-muted-foreground mb-4" />
            <p className="text-muted-foreground mb-4">This invoice doesn't exist or you don't have access.</p>
            <Button onClick={() => navigate('/invoices')}>Back to Invoices</Button>
          </CardContent>
        </Card>
      </motion.div>
    );
  }

  return (
    <BusinessAccessGuard businessId={invoice.business_id} resourceType="invoice">
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}><ArrowLeft className="h-4 w-4" /></Button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-3xl font-bold">{invoice.invoice_number}</h1>
              <Badge className={statusColors[invoice.status]}>
                {isImmutable && <Lock className="h-3 w-3 mr-1" />}
                {invoice.status.charAt(0).toUpperCase() + invoice.status.slice(1)}
              </Badge>
            </div>
            <p className="text-muted-foreground">{invoice.clients?.name}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" onClick={() => setPreviewOpen(true)}>
            <Eye className="h-4 w-4 mr-2" />
            Preview
          </Button>
          <Button variant="outline" asChild>
            <Link to={`/b/${currentBusiness?.id}/invoices/new?duplicateFrom=${invoice.id}`}>
              <Copy className="h-4 w-4 mr-2" />
              Duplicate
            </Link>
          </Button>
          {invoice.status === 'draft' && (
            <>
              <Button variant="outline" onClick={() => navigate(`/invoices/${id}/edit`)}>
                Edit Draft
              </Button>
              <Button onClick={handleIssue} disabled={issueInvoice.isPending || isProfileIncomplete}
                title={isProfileIncomplete ? `Complete your profile — ${profileMissingFields.length} field${profileMissingFields.length === 1 ? '' : 's'} remaining: ${profileMissingFields.join(', ')}` : undefined}
              >
                {issueInvoice.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Send className="h-4 w-4 mr-2" />}
                Issue Invoice
              </Button>
            </>
          )}
          {isImmutable && (
            <>
              <Button variant="outline" onClick={handleDownloadPdf} disabled={downloadPdf.isPending}>
                {downloadPdf.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Download className="h-4 w-4 mr-2" />}
                Download PDF
              </Button>
              {(invoice.status === 'issued' || invoice.status === 'sent' || invoice.status === 'viewed') && (
                <Button variant="outline" onClick={() => setSendDialogOpen(true)}>
                  <Send className="h-4 w-4 mr-2" />
                  Send
                </Button>
              )}
              {isOverdue && (
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    className="border-destructive/50 text-destructive hover:bg-destructive/10"
                    onClick={handleSendReminder}
                    disabled={sendingReminder || cooldownActive}
                  >
                    {sendingReminder ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Bell className="h-4 w-4 mr-2" />}
                    Send Payment Reminder
                  </Button>
                  {cooldownActive && hoursAgo !== null && (
                    <span className="text-xs text-muted-foreground">Reminder sent {hoursAgo}h ago</span>
                  )}
                </div>
              )}
              {/* Payment Link button - for non-draft, non-voided, non-paid invoices with online payments enabled */}
              {invoice.verification_id && (currentBusiness as any)?.online_payments_enabled && 
                ['issued', 'sent', 'viewed'].includes(invoice.status) && 
                (Number(invoice.total_amount) - Number(invoice.amount_paid)) > 0 && (
                <Button
                  variant="outline"
                  onClick={() => window.open(`/invoice/view/${invoice.verification_id}`, '_blank')}
                >
                  <ExternalLink className="h-4 w-4 mr-2" />
                  Payment Link
                </Button>
              )}
              {invoice.status !== 'voided' && invoice.status !== 'paid' && (
                <>
                  <Button variant="outline" onClick={() => setPaymentDialogOpen(true)}>
                    <DollarSign className="h-4 w-4 mr-2" />Record Payment
                  </Button>
                  <Button variant="destructive" onClick={() => setVoidDialogOpen(true)}>
                    <Ban className="h-4 w-4 mr-2" />Void
                  </Button>
                </>
              )}
            </>
          )}
        </div>
      </div>

      {/* Incomplete Profile Banner */}
      {isProfileIncomplete && invoice.status === 'draft' && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            Complete these {profileMissingFields.length} field{profileMissingFields.length === 1 ? '' : 's'} to issue invoices: {profileMissingFields.join(', ')}.{' '}
            <Link to={`/b/${currentBusiness?.id}/settings`} className="underline font-medium">
              Go to Business Settings
            </Link>
          </AlertDescription>
        </Alert>
      )}

      {/* Immutability Notice */}
      {isImmutable && invoice.status !== 'voided' && (
        <Card className="bg-blue-500/5 border-blue-500/20">
          <CardContent className="flex items-center gap-4 py-4">
            <Lock className="h-5 w-5 text-blue-500" />
            <div>
              <p className="font-medium text-blue-700 dark:text-blue-400">This invoice is immutable</p>
              <p className="text-sm text-muted-foreground">
                Issued on {formatDateTime(invoice.issued_at || invoice.created_at)} and cannot be altered.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Overdue Banner */}
      {isOverdue && (
        <Card className="border-destructive/50 bg-destructive/5">
          <CardContent className="flex items-center justify-between gap-4 py-4">
            <div className="flex items-center gap-4">
              <AlertCircle className="h-5 w-5 text-destructive shrink-0" />
              <div>
                <p className="font-medium text-destructive">This invoice is overdue</p>
                <p className="text-sm text-muted-foreground">
                  Due date was {formatDate(invoice.due_date)}
                  {cooldownActive && hoursAgo !== null && ` · Reminder sent ${hoursAgo}h ago`}
                </p>
              </div>
            </div>
            <Button
              onClick={handleSendReminder}
              disabled={sendingReminder || cooldownActive}
              className="shrink-0"
            >
              {sendingReminder ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Bell className="h-4 w-4 mr-2" />}
              Send Reminder
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Credit Note Notice for Voided Invoices */}
      {invoice.status === 'voided' && creditNote && (
        <Card className="bg-destructive/5 border-destructive/20">
          <CardContent className="flex items-center justify-between gap-4 py-4">
            <div className="flex items-center gap-4">
              <FileX className="h-5 w-5 text-destructive" />
              <div>
                <p className="font-medium text-destructive">This invoice has been voided</p>
                <p className="text-sm text-muted-foreground">
                  Credit note {creditNote.credit_note_number} was created on {formatDateTime(creditNote.issued_at)}.
                  Reason: {creditNote.reason}
                </p>
              </div>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link to={`/credit-notes/${creditNote.id}`}>
                View Credit Note
              </Link>
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Invoice Content */}
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader><CardTitle>Line Items</CardTitle></CardHeader>
            <CardContent>
              {invoice.invoice_items && invoice.invoice_items.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Description</TableHead>
                      <TableHead className="text-right">Qty</TableHead>
                      <TableHead className="text-right">Price</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {invoice.invoice_items.map((item) => {
                      const { heading, description } = splitLineItemDescription(item.description);
                      return (
                      <TableRow key={item.id}>
                        <TableCell>
                          <p className="font-medium">{heading}</p>
                          {description && (
                            <p className="text-xs text-muted-foreground whitespace-pre-line mt-1">{description}</p>
                          )}
                        </TableCell>
                        <TableCell className="text-right">{item.quantity}</TableCell>
                        <TableCell className="text-right">{formatCurrency(Number(item.unit_price), invoice.currency)}</TableCell>
                        <TableCell className="text-right">{formatCurrency(Number(item.amount), invoice.currency)}</TableCell>
                      </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              ) : (
                <p className="text-muted-foreground text-center py-8">No line items</p>
              )}
              <Separator className="my-4" />
              <div className="space-y-2">
                <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span>{formatCurrency(Number(invoice.subtotal), invoice.currency)}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Tax</span><span>{formatCurrency(Number(invoice.tax_amount), invoice.currency)}</span></div>
                <Separator />
                <div className="flex justify-between font-bold text-lg"><span>Total</span><span>{formatCurrency(Number(invoice.total_amount), invoice.currency)}</span></div>
                {Number(invoice.amount_paid) > 0 && (
                  <div className="flex justify-between text-emerald-600"><span>Paid</span><span>-{formatCurrency(Number(invoice.amount_paid), invoice.currency)}</span></div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Legal Identity Snapshots - Only shown for issued invoices */}
          {isImmutable && hasSnapshots && (
            <Card className="border-green-200 dark:border-green-800 bg-green-50/50 dark:bg-green-950/20">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Shield className="h-5 w-5 text-green-600" />
                  Legal Identity Records
                </CardTitle>
                <CardDescription className="flex items-center gap-2">
                  <Lock className="h-3 w-3" />
                  Identity recorded at time of issuance ({formatDateTime(invoice.issued_at || invoice.created_at)})
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Issuer Snapshot */}
                {issuerSnapshot && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-sm font-medium">
                      <Building2 className="h-4 w-4 text-muted-foreground" />
                      Issuer (Business)
                    </div>
                    <div className="grid gap-2 text-sm pl-6">
                      {issuerSnapshot.legal_name && (
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Legal Name</span>
                          <span className="font-medium">{issuerSnapshot.legal_name}</span>
                        </div>
                      )}
                      {issuerSnapshot.name && (
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Business Name</span>
                          <span>{issuerSnapshot.name}</span>
                        </div>
                      )}
                      {issuerSnapshot.tax_id && (
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Tax ID</span>
                          <span className="font-mono text-xs">{issuerSnapshot.tax_id}</span>
                        </div>
                      )}
                      {issuerSnapshot.jurisdiction && (
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Jurisdiction</span>
                          <span>{issuerSnapshot.jurisdiction}</span>
                        </div>
                      )}
                      {issuerSnapshot.contact_email && (
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Email</span>
                          <span>{issuerSnapshot.contact_email}</span>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {issuerSnapshot && recipientSnapshot && <Separator />}

                {/* Recipient Snapshot */}
                {recipientSnapshot && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-sm font-medium">
                      <User className="h-4 w-4 text-muted-foreground" />
                      Recipient (Client)
                    </div>
                    <div className="grid gap-2 text-sm pl-6">
                      {recipientSnapshot.name && (
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Name</span>
                          <span className="font-medium">{recipientSnapshot.name}</span>
                        </div>
                      )}
                      {recipientSnapshot.email && (
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Email</span>
                          <span>{recipientSnapshot.email}</span>
                        </div>
                      )}
                      {recipientSnapshot.tax_id && (
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Tax ID</span>
                          <span className="font-mono text-xs">{recipientSnapshot.tax_id}</span>
                        </div>
                      )}
                      {recipientSnapshot.phone && (
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Phone</span>
                          <span>{recipientSnapshot.phone}</span>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Deposit / Final invoice linkage */}
          {(invoiceKind === 'deposit' || invoiceKind === 'final') && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  {invoiceKind === 'deposit' ? 'Deposit Invoice' : 'Final Invoice'}
                </CardTitle>
                <CardDescription>
                  {invoiceKind === 'deposit'
                    ? 'This invoice collects an advance/down payment. A future final invoice will credit the amount paid here.'
                    : 'This invoice consumes a previously issued deposit invoice. The deposit amount is credited against the total below.'}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                {invoiceKind === 'final' && parentDeposit && (
                  <div className="rounded-lg border bg-muted/30 p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs text-muted-foreground uppercase tracking-wider">Linked deposit</p>
                        <Link
                          to={`/b/${currentBusiness?.id}/invoices/${parentDeposit.id}`}
                          className="font-mono text-base font-semibold text-primary hover:underline"
                        >
                          {parentDeposit.invoice_number}
                        </Link>
                      </div>
                      <Badge variant="outline">{parentDeposit.status}</Badge>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Deposit total</span>
                      <span className="tabular-nums">
                        {new Intl.NumberFormat('en-US', { style: 'currency', currency: parentDeposit.currency || invoice.currency }).format(Number(parentDeposit.total_amount))}
                      </span>
                    </div>
                    <div className="flex justify-between font-medium">
                      <span className="text-muted-foreground">Amount credited (paid on deposit)</span>
                      <span className="tabular-nums" style={{ color: '#0369a1' }}>
                        -{new Intl.NumberFormat('en-US', { style: 'currency', currency: parentDeposit.currency || invoice.currency }).format(Number(parentDeposit.amount_paid || 0))}
                      </span>
                    </div>
                    {parentDeposit.deposit_percent != null && (
                      <p className="text-xs text-muted-foreground">Deposit was {parentDeposit.deposit_percent}% of project value</p>
                    )}
                  </div>
                )}
                {invoiceKind === 'final' && !parentDeposit && parentInvoiceId && (
                  <p className="text-muted-foreground italic">Loading linked deposit…</p>
                )}
                {invoiceKind === 'deposit' && (childFinals?.length ?? 0) === 0 && (
                  <p className="text-muted-foreground italic">No final invoice has consumed this deposit yet.</p>
                )}
                {invoiceKind === 'deposit' && childFinals && childFinals.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs uppercase tracking-wider text-muted-foreground">Consumed by final invoice{childFinals.length > 1 ? 's' : ''}</p>
                    {childFinals.map((c) => (
                      <Link
                        key={c.id}
                        to={`/b/${currentBusiness?.id}/invoices/${c.id}`}
                        className="flex items-center justify-between rounded border p-3 hover:bg-muted/40"
                      >
                        <div className="flex items-center gap-2">
                          <FileText className="h-4 w-4 text-muted-foreground" />
                          <span className="font-mono font-medium">{c.invoice_number}</span>
                          <Badge variant="outline" className="text-xs">{c.status}</Badge>
                        </div>
                        <span className="tabular-nums text-sm">
                          {new Intl.NumberFormat('en-US', { style: 'currency', currency: c.currency }).format(Number(c.total_amount))}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Compliance Artifacts Section */}
          {isImmutable && (
            <ComplianceArtifactsSection
              invoiceId={invoice.id}
              invoiceStatus={invoice.status}
              complianceResult={invoice.compliance_result as {
                score?: number;
                result?: string;
                checks?: Array<{ rule_key: string; rule_type: string; severity: string; passed: boolean; message: string }>;
              } | null}
            />
          )}

          {/* Regulatory Status Section */}
          {isImmutable && (
            <RegulatoryStatusSection
              invoiceId={invoice.id}
              invoiceStatus={invoice.status}
              regulatoryStatus={(invoice as any).regulatory_status || 'not_required'}
              jurisdiction={(issuerSnapshot?.jurisdiction as string) || undefined}
            />
          )}

          {/* Payment Instructions - from snapshot */}
          {isImmutable && invoice.payment_method_snapshot && (
            <PaymentMethodCard
              snapshot={invoice.payment_method_snapshot as { provider_type: string; display_name: string; instructions: Record<string, string> }}
              invoiceNumber={invoice.invoice_number}
            />
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle>Details</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">Issue Date</span><span>{formatDate(invoice.issue_date)}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Due Date</span><span>{formatDate(invoice.due_date)}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Currency</span><span>{invoice.currency}</span></div>
              {invoice.tax_schema_version && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Tax Schema</span>
                  <span className="font-mono text-xs">{invoice.tax_schema_version}</span>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Payment History - Show for all issued invoices */}
          {isImmutable && invoice.status !== 'voided' && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <DollarSign className="h-5 w-5" />
                  Payment History
                </CardTitle>
                <CardDescription>
                  {payments?.length || 0} payment{(payments?.length || 0) !== 1 ? 's' : ''} recorded
                </CardDescription>
              </CardHeader>
              <CardContent>
                {payments && payments.length > 0 ? (
                  <>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Date</TableHead>
                          <TableHead>Method</TableHead>
                          <TableHead className="text-right">Amount</TableHead>
                          <TableHead className="text-right">Receipt</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {payments.map((payment) => {
                          const receipt = invoiceReceipts?.find(r => r.payment_id === payment.id);
                          return (
                            <TableRow key={payment.id}>
                              <TableCell>{formatDate(payment.payment_date)}</TableCell>
                              <TableCell className="capitalize">
                                {payment.payment_method?.replace('_', ' ') || '-'}
                              </TableCell>
                              <TableCell className="text-right font-medium text-emerald-600">
                                {formatCurrency(Number(payment.amount), invoice.currency)}
                              </TableCell>
                              <TableCell className="text-right">
                                {receipt ? (
                                  <div className="flex items-center justify-end gap-1">
                                    <Button variant="ghost" size="sm" asChild>
                                      <Link to={`/b/${invoice.business_id}/receipts/${receipt.id}`}>
                                        <Eye className="h-3 w-3 mr-1" />
                                        {receipt.receipt_number}
                                      </Link>
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-7 w-7"
                                      onClick={() => downloadReceiptPdf.mutate({ receiptId: receipt.id, receiptNumber: receipt.receipt_number })}
                                      disabled={downloadReceiptPdf.isPending}
                                    >
                                      <Download className="h-3 w-3" />
                                    </Button>
                                  </div>
                                ) : (
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => generateReceipt.mutate(payment.id)}
                                    disabled={generateReceipt.isPending}
                                  >
                                    {generateReceipt.isPending ? (
                                      <Loader2 className="h-3 w-3 animate-spin mr-1" />
                                    ) : (
                                      <Plus className="h-3 w-3 mr-1" />
                                    )}
                                    Generate
                                  </Button>
                                )}
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                    
                    {/* Payment Notes Section */}
                    {payments.some(p => p.notes) && (
                      <div className="mt-4 p-3 bg-muted/50 rounded-lg space-y-2">
                        <p className="text-xs font-medium text-muted-foreground">Payment Notes</p>
                        {payments.filter(p => p.notes).map(p => (
                          <p key={p.id} className="text-sm">
                            <span className="font-medium">{formatDate(p.payment_date)}:</span> {p.notes}
                          </p>
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground text-center py-6">
                    No payments recorded yet
                  </p>
                )}
                {/* Payment Proofs */}
                {paymentProofs && paymentProofs.length > 0 && (
                  <div className="mt-4 p-3 bg-muted/50 rounded-lg space-y-2">
                    <p className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                      <Paperclip className="h-3 w-3" /> Payment Proofs
                    </p>
                    {paymentProofs.map(proof => (
                      <a
                        key={proof.id}
                        href={proof.file_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 text-sm text-primary hover:underline"
                      >
                        <Upload className="h-3 w-3" />
                        {proof.file_name}
                      </a>
                    ))}
                  </div>
                )}

                {/* Summary Section */}
                <Separator className="my-4" />
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Total Invoice</span>
                    <span className="font-medium">{formatCurrency(Number(invoice.total_amount), invoice.currency)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Total Paid</span>
                    <span className="font-medium text-emerald-600">{formatCurrency(Number(invoice.amount_paid), invoice.currency)}</span>
                  </div>
                  <div className="flex justify-between text-sm font-medium">
                    <span className="text-muted-foreground">Outstanding</span>
                    <span className={Number(invoice.total_amount) - Number(invoice.amount_paid) > 0 ? 'text-amber-600' : 'text-emerald-600'}>
                      {formatCurrency(Number(invoice.total_amount) - Number(invoice.amount_paid), invoice.currency)}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {invoice.status !== 'draft' && (
            <ReminderTimelineCard
              invoiceId={invoice.id}
              clientId={invoice.client_id}
              businessId={invoice.business_id ?? currentBusiness?.id}
              remindable={['issued', 'sent', 'viewed'].includes(invoice.status)}
            />
          )}

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><History className="h-5 w-5" />Audit Trail</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {auditLogs?.slice(0, 5).map((log) => (
                  <div key={log.id} className="flex gap-3">
                    <div className="w-2 h-2 bg-primary rounded-full mt-2" />
                    <div>
                      <p className="text-sm font-medium">{log.event_type.replace(/_/g, ' ')}</p>
                      <p className="text-xs text-muted-foreground">{formatDateTime(log.timestamp_utc)}</p>
                    </div>
                  </div>
                ))}
              </div>
              <Button variant="outline" size="sm" className="w-full mt-4" asChild>
                <Link to="/audit-logs">View Full Log</Link>
              </Button>
            </CardContent>
          </Card>

          {invoice.verification_id && (
            <Card>
              <CardHeader><CardTitle>Verification</CardTitle></CardHeader>
              <CardContent>
                <div className="text-xs font-mono bg-muted p-2 rounded break-all mb-2">
                  ID: {invoice.verification_id.slice(0, 8)}...
                </div>
                <p className="text-xs text-muted-foreground">This invoice can be publicly verified.</p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Void Dialog */}
      <ConfirmIssueDialog
        open={issueConfirmOpen}
        onOpenChange={setIssueConfirmOpen}
        onConfirm={confirmIssue}
        summary={invoice.clients?.name ? `Invoice for ${invoice.clients.name}` : undefined}
        total={formatCurrency(Number(invoice.total_amount), invoice.currency)}
      />

      <AlertDialog open={voidDialogOpen} onOpenChange={setVoidDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2"><Ban className="h-5 w-5 text-destructive" />Void Invoice</AlertDialogTitle>
            <AlertDialogDescription>
              This does not erase the original invoice. A credit note will be created.
            </AlertDialogDescription>
          </AlertDialogHeader>

          {/* Cascade warning: voiding a deposit that has been consumed by final invoice(s) */}
          {invoiceKind === 'deposit' && childFinals && childFinals.length > 0 && (
            <Alert variant="destructive" className="mt-2">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription className="space-y-2">
                <p className="font-semibold">
                  This deposit invoice has been consumed by {childFinals.length} final invoice{childFinals.length > 1 ? 's' : ''}.
                </p>
                <p className="text-sm">
                  Voiding it will leave the linked final invoice{childFinals.length > 1 ? 's' : ''} crediting an amount that no longer represents a valid receivable. You should review and likely void {childFinals.length > 1 ? 'them' : 'it'} as well:
                </p>
                <ul className="text-sm list-disc pl-5">
                  {childFinals.map((c) => (
                    <li key={c.id} className="font-mono">
                      {c.invoice_number} <span className="font-sans text-xs">({c.status})</span>
                    </li>
                  ))}
                </ul>
              </AlertDescription>
            </Alert>
          )}

          {/* Informational warning: voiding a final invoice that consumed a deposit */}
          {invoiceKind === 'final' && parentDeposit && (
            <Alert className="mt-2 border-amber-500/40 bg-amber-500/5">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              <AlertDescription className="text-sm">
                This final invoice credits deposit{' '}
                <span className="font-mono font-medium">{parentDeposit.invoice_number}</span>.
                The deposit invoice itself will remain valid and stay marked as paid — only this final invoice will be voided.
              </AlertDescription>
            </Alert>
          )}

          <div className="py-4">
            <Label>Reason (required)</Label>
            <Textarea value={voidReason} onChange={(e) => setVoidReason(e.target.value)} className="mt-2" placeholder="Enter reason..." maxLength={INPUT_LIMITS.TEXTAREA} />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleVoid} disabled={!voidReason.trim()} className="bg-destructive text-destructive-foreground">
              Void Invoice
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Payment Dialog */}
      <AlertDialog open={paymentDialogOpen} onOpenChange={setPaymentDialogOpen}>
        <AlertDialogContent className="sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <DollarSign className="h-5 w-5" />
              Record Payment
            </AlertDialogTitle>
            <AlertDialogDescription>
              Outstanding: {formatCurrency(Number(invoice.total_amount) - Number(invoice.amount_paid), invoice.currency)}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="amount">Amount *</Label>
              <Input 
                id="amount"
                type="number" 
                value={paymentAmount} 
                onChange={(e) => setPaymentAmount(e.target.value)}
                placeholder="0.00"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="method">Payment Method</Label>
              <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                <SelectTrigger>
                  <SelectValue placeholder="Select method..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="card">Card</SelectItem>
                  <SelectItem value="cheque">Cheque</SelectItem>
                  <SelectItem value="mobile_money">Mobile Money</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="reference">Reference / Transaction ID</Label>
              <Input 
                id="reference"
                value={paymentReference} 
                onChange={(e) => setPaymentReference(e.target.value)}
                placeholder="e.g., TXN123456789"
                maxLength={INPUT_LIMITS.SHORT_TEXT}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="date">Payment Date</Label>
              <Input 
                id="date"
                type="date" 
                value={paymentDate} 
                onChange={(e) => setPaymentDate(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="notes">Notes</Label>
              <Textarea 
                id="notes"
                value={paymentNotes} 
                onChange={(e) => setPaymentNotes(e.target.value)}
                placeholder="Additional notes..."
                rows={2}
                maxLength={INPUT_LIMITS.TEXTAREA}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="proof">Proof of Payment (optional)</Label>
              <div className="flex items-center gap-2">
                <Input
                  ref={proofFileRef}
                  id="proof"
                  type="file"
                  accept="image/*,.pdf"
                  onChange={(e) => setProofFile(e.target.files?.[0] || null)}
                  className="text-xs"
                />
                {proofFile && (
                  <Badge variant="secondary" className="text-xs shrink-0">
                    <Paperclip className="h-3 w-3 mr-1" />
                    {proofFile.name.slice(0, 20)}
                  </Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground">Upload a screenshot or PDF of the payment confirmation.</p>
            </div>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleRecordPayment} 
              disabled={!paymentAmount || recordPayment.isPending}
            >
              {recordPayment.isPending ? 'Recording...' : 'Record Payment'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Invoice Preview Dialog - passes business and template snapshot for accurate preview */}
      {invoice && (
        <InvoicePreviewDialog
          open={previewOpen}
          onOpenChange={setPreviewOpen}
          invoice={invoice}
          showWatermark={!isProfessional}
          business={currentBusiness ? {
            name: currentBusiness.name,
            legal_name: currentBusiness.legal_name,
            tax_id: currentBusiness.tax_id,
            address: currentBusiness.address as any,
            contact_email: currentBusiness.contact_email,
            contact_phone: currentBusiness.contact_phone,
            logo_url: currentBusiness.logo_url,
          } : undefined}
          templateConfig={draftTemplateConfig}
          paymentMethod={draftPaymentMethod}

        />
      )}

      {/* Send Invoice Dialog */}
      {invoice && (
        <SendInvoiceDialog
          open={sendDialogOpen}
          onOpenChange={setSendDialogOpen}
          invoice={invoice}
        />
      )}
    </motion.div>
    </BusinessAccessGuard>
  );
}
