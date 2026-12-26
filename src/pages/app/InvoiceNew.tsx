import { useState, useEffect, useRef } from 'react';
import { ConfirmIssueDialog } from '@/components/invoices/ConfirmIssueDialog';
import { UnsavedChangesGuard } from '@/components/common/UnsavedChangesGuard';
import { INPUT_LIMITS, combineLineItemDescription, splitLineItemDescription } from '@/lib/input-limits';
import { getBusinessProfileMissingFields } from '@/lib/business-profile-guard';
import { motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { 
  Plus, 
  Trash2, 
  Save,
  Send,
  ArrowLeft,
  Calculator,
  AlertCircle,
  Loader2,
  Lock,
  HelpCircle,
  Sparkles,
  Eye,
  Info,
  Building2,
  Copy
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Switch } from '@/components/ui/switch';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { useAuth } from '@/contexts/AuthContext';
import { useBusiness } from '@/contexts/BusinessContext';
import { useCurrencyAccount } from '@/contexts/CurrencyAccountContext';
import { useClients, useCreateClient } from '@/hooks/use-clients';
import { useCreateInvoice, useIssueInvoice, useInvoice } from '@/hooks/use-invoices';
import { useInvoiceTemplates, TemplateWithAccess } from '@/hooks/use-invoice-templates';
import { useBusinessCurrency, getPermittedCurrencies } from '@/hooks/use-business-currency';
import { useActiveTaxSchema } from '@/hooks/use-tax-schemas';
import { InvoiceLimitBanner } from '@/components/app/InvoiceLimitBanner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { toast } from '@/hooks/use-toast';
import { InvoicePreviewDialog } from '@/components/invoices/InvoicePreviewDialog';
import type { Tables } from '@/integrations/supabase/types';
import { gaEvents } from '@/hooks/use-google-analytics';
import { usePaymentMethods, usePaymentMethodsByBusiness } from '@/hooks/use-payment-methods';
import { ProductServiceCombobox } from '@/components/products/ProductServiceCombobox';
import { useProductsServices } from '@/hooks/use-products-services';
import { supabase } from '@/integrations/supabase/client';
import { getCountryName } from '@/lib/countries';
import { AddClientDialog } from '@/components/clients/AddClientDialog';
import { stripUrls } from '@/lib/utils';
import { validateLineItems, getValidLineItems, hasValidLineItems } from '@/lib/line-item-validation';

import { DepositInvoiceSection } from '@/components/invoices/DepositInvoiceSection';
import { LineItemDescriptionField } from '@/components/invoices/LineItemDescriptionField';
import { InvoiceAdvancedSection } from '@/components/invoices/InvoiceAdvancedSection';
import { InvoiceSectionHeader } from '@/components/invoices/InvoiceSectionHeader';
import type { Database } from '@/integrations/supabase/types';

type InvoiceKind = Database['public']['Enums']['invoice_kind'];


interface InvoiceItem {
  id: string;
  productServiceId?: string | null;
  /** Short title / heading for the line item (first line of stored description). */
  description: string;
  /** Optional multi-line itemised description (stored after the first newline). */
  longDescription?: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
  taxLabel?: string;
  isVatExempt?: boolean;
}

export default function InvoiceNew() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const duplicateFromId = searchParams.get('duplicateFrom') || undefined;
  const { data: sourceInvoice, isLoading: isLoadingSource } = useInvoice(duplicateFromId);
  const [issueConfirmOpen, setIssueConfirmOpen] = useState(false);
  const [duplicationApplied, setDuplicationApplied] = useState(false);
  const { user } = useAuth();
  const isEmailVerified = user?.email_confirmed_at;

  // Use BusinessContext for current business and subscription
  const { 
    currentBusiness, 
    isStarter, 
    isProfessional,
    checkTierLimit 
  } = useBusiness();
  
  // Pre-fetch products for the combobox (cached — no extra calls per line item interaction)
  useProductsServices(currentBusiness?.id);
  
  // Currency account context
  const { currentCurrencyAccount, activeCurrency } = useCurrencyAccount();
  
  const { data: clients, isLoading: clientsLoading } = useClients(currentBusiness?.id);
  const { data: templates } = useInvoiceTemplates();
  const { data: businessCurrency } = useBusinessCurrency(currentBusiness?.id);
  const createClient = useCreateClient();
  const createInvoice = useCreateInvoice();
  const issueInvoice = useIssueInvoice();

  // Nigerian VAT compliance
  const isNigerianBusiness = currentBusiness?.jurisdiction === 'NG';
  const isVatRegistered = (currentBusiness as any)?.is_vat_registered || false;
  const isNigerianVatRegistered = isNigerianBusiness && isVatRegistered;
  const { data: activeTaxSchema } = useActiveTaxSchema(currentBusiness?.jurisdiction || '');
  const defaultVatRate = isNigerianVatRegistered && activeTaxSchema?.rates?.vat 
    ? Number(activeTaxSchema.rates.vat) 
    : 0;

  // B2B Transaction state
  const [isB2BTransaction, setIsB2BTransaction] = useState(false);

  // Reverse Charge state
  const [isReverseCharge, setIsReverseCharge] = useState(false);

  // Show tax label for non-Nigerian businesses
  const showTaxLabel = !isNigerianBusiness;

  // First invoice detection for smart prefill
  const { data: invoiceCount } = useQuery({
    queryKey: ['invoice-count', currentBusiness?.id],
    queryFn: async () => {
      const { count } = await supabase
        .from('invoices')
        .select('id', { count: 'exact', head: true })
        .eq('business_id', currentBusiness!.id);
      return count ?? 0;
    },
    enabled: !!currentBusiness?.id,
  });
  const isFirstInvoice = invoiceCount === 0;

  // Currency lock state
  const isCurrencyLocked = businessCurrency?.currency_locked || false;
  const lockedCurrency = businessCurrency?.default_currency;

  const [selectedClientId, setSelectedClientId] = useState<string>('');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [currency, setCurrency] = useState(activeCurrency || '');
  const [issueDate, setIssueDate] = useState(new Date().toISOString().split('T')[0]);
  const [dueDate, setDueDate] = useState('');
  const [notes, setNotes] = useState('');
  const [terms, setTerms] = useState('');
  const [summary, setSummary] = useState('');
  const [brandColorOverride, setBrandColorOverride] = useState('');
  const [items, setItems] = useState<InvoiceItem[]>([
    { id: '1', description: '', quantity: 1, unitPrice: 0, taxRate: defaultVatRate, isVatExempt: false }
  ]);

  // Deposit / final invoice state
  const [invoiceKind, setInvoiceKind] = useState<InvoiceKind>('standard');
  const [depositPercent, setDepositPercent] = useState<number | null>(null);
  const [parentInvoiceId, setParentInvoiceId] = useState<string | null>(null);
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(false);

  useEffect(() => {
    if (invoiceKind !== 'standard' || isReverseCharge || brandColorOverride || depositPercent !== null || parentInvoiceId) {
      setIsAdvancedOpen(true);
    }
  }, [invoiceKind, isReverseCharge, brandColorOverride, depositPercent, parentInvoiceId]);

  // The template must be chosen explicitly — no silent default.
  const templateSectionRef = useRef<HTMLDivElement | null>(null);
  const templateTriggerRef = useRef<HTMLButtonElement | null>(null);

  const focusTemplateSection = () => {
    templateSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    window.setTimeout(() => templateTriggerRef.current?.focus(), 400);
  };

  const selectedTemplate = templates?.find(t => t.id === selectedTemplateId);
  const templateReady = Boolean(selectedTemplate?.available);

  const requireSelectedTemplate = () => {
    if (!selectedTemplateId) {
      toast({
        title: 'Template required',
        description: 'Please choose an invoice template.',
        variant: 'destructive',
      });
      focusTemplateSection();
      return null;
    }
    if (!selectedTemplate || !selectedTemplate.available) {
      toast({
        title: 'Template unavailable',
        description: 'Your selected template could not be verified. Please choose it again.',
        variant: 'destructive',
      });
      focusTemplateSection();
      return null;
    }
    return selectedTemplate;
  };

  // Update default tax rate when business or tax schema changes
  useEffect(() => {
    if (isNigerianVatRegistered && activeTaxSchema?.rates?.vat) {
      const vatRate = Number(activeTaxSchema.rates.vat);
      setItems(prev => prev.map(item => 
        item.isVatExempt ? item : { ...item, taxRate: vatRate }
      ));
    }
  }, [isNigerianVatRegistered, activeTaxSchema]);

  // Sync currency state when active currency account changes
  useEffect(() => {
    if (activeCurrency) {
      setCurrency(activeCurrency);
    }
  }, [activeCurrency]);




  const [isAddClientDialogOpen, setIsAddClientDialogOpen] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [selectedPaymentMethodId, setSelectedPaymentMethodId] = useState<string>('');

  // Fetch payment methods for the active currency account
  const { data: paymentMethods } = usePaymentMethods(currentCurrencyAccount?.id);
  // Business-wide methods, used only to explain a currency-account mismatch
  const { data: businessPaymentMethods } = usePaymentMethodsByBusiness(currentBusiness?.id);
  const hasMethodsOnOtherAccounts =
    (paymentMethods?.length ?? 0) === 0 && (businessPaymentMethods?.length ?? 0) > 0;


  // Auto-inherit default payment method when currency account changes
  useEffect(() => {
    if (paymentMethods?.length) {
      const defaultMethod = paymentMethods.find(m => m.is_default);
      if (defaultMethod) {
        setSelectedPaymentMethodId(defaultMethod.id);
      } else {
        setSelectedPaymentMethodId(paymentMethods[0].id);
      }
    } else {
      setSelectedPaymentMethodId('');
    }
  }, [paymentMethods]);

  // Duplication: prefill form from a source invoice when ?duplicateFrom=<id> is present
  useEffect(() => {
    if (!duplicateFromId || duplicationApplied || isLoadingSource) return;
    if (!sourceInvoice || !currentBusiness?.id) return;

    // Guard: source must belong to current business
    if (sourceInvoice.business_id !== currentBusiness.id) {
      toast({
        title: 'Invoice not found',
        description: 'That invoice does not belong to this business.',
        variant: 'destructive',
      });
      searchParams.delete('duplicateFrom');
      setSearchParams(searchParams, { replace: true });
      setDuplicationApplied(true);
      return;
    }

    setSelectedClientId(sourceInvoice.client_id || '');
    setNotes(sourceInvoice.notes || '');
    setTerms(sourceInvoice.terms || '');
    setSummary(sourceInvoice.summary || '');
    setSelectedPaymentMethodId(sourceInvoice.payment_method_id || '');
    setIssueDate(new Date().toISOString().split('T')[0]);
    setDueDate('');
    // Deposit / final chains require explicit reselection to preserve parent/child integrity
    setInvoiceKind('standard');
    setDepositPercent(null);
    setParentInvoiceId(null);
    if (sourceInvoice.kind && sourceInvoice.kind !== 'standard') {
      toast({
        title: 'Invoice kind reset',
        description: 'Deposit/final links were cleared — reselect a parent invoice if needed.',
      });
    }

    // Currency: fall back to business default if no longer permitted
    const permitted = getPermittedCurrencies(businessCurrency).map(c => c.value);
    if (sourceInvoice.currency && (permitted.length === 0 || permitted.includes(sourceInvoice.currency))) {
      setCurrency(sourceInvoice.currency);
    } else if (businessCurrency?.default_currency) {
      setCurrency(businessCurrency.default_currency);
      toast({
        title: 'Currency changed',
        description: `${sourceInvoice.currency} is no longer permitted — switched to ${businessCurrency.default_currency}.`,
      });
    }

    // Line items
    const srcItems = (sourceInvoice.invoice_items || []).slice().sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
    if (srcItems.length > 0) {
      setItems(srcItems.map((it, idx) => {
        const { heading, description } = splitLineItemDescription(it.description);
        return {
          id: `${Date.now()}-${idx}`,
          productServiceId: it.product_service_id || null,
          description: heading,
          longDescription: description,
          quantity: Number(it.quantity),
          unitPrice: Number(it.unit_price),
          taxRate: Number(it.tax_rate) || 0,
          taxLabel: it.tax_label || undefined,
          isVatExempt: Number(it.tax_rate) === 0 && defaultVatRate > 0,
        };
      }));
    }

    setDuplicationApplied(true);
  }, [duplicateFromId, duplicationApplied, isLoadingSource, sourceInvoice, currentBusiness?.id, businessCurrency, defaultVatRate, searchParams, setSearchParams]);



  // Get selected client for preview
  const selectedClient = clients?.find(c => c.id === selectedClientId);
  const clientHasTin = !!selectedClient?.tax_id;
  const showTinWarning = isNigerianBusiness && isB2BTransaction && selectedClientId && !clientHasTin;

  // Build a preview invoice object from current form state
  const buildPreviewInvoice = (): Tables<'invoices'> & { clients?: Tables<'clients'> | null; invoice_items?: Tables<'invoice_items'>[] } => {
    const validItems = items.filter(item => item.description || item.unitPrice > 0);
    return {
      id: 'preview',
      invoice_number: 'PREVIEW',
      user_id: user?.id || null,
      business_id: currentBusiness?.id || null,
      client_id: selectedClientId || '',
      status: 'draft',
      currency: isCurrencyLocked && lockedCurrency ? lockedCurrency : currency,
      issue_date: issueDate,
      due_date: dueDate || null,
      notes: notes || null,
      terms: terms || null,
      summary: summary || null,
      subtotal: calculateSubtotal(),
      tax_amount: calculateTax(),
      discount_amount: 0,
      total_amount: calculateTotal(),
      amount_paid: 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      issued_at: null,
      issued_by: null,
      voided_at: null,
      voided_by: null,
      void_reason: null,
      invoice_hash: null,
      compliance_result: null,
      compliance_hash: null,
      verification_id: null,
      template_id: selectedTemplateId || null,
      template_snapshot: null,
      tax_schema_id: null,
      tax_schema_snapshot: null,
      tax_schema_version: null,
      exchange_rate_to_primary: null,
      exchange_rate_snapshot: null,
      issuer_snapshot: currentBusiness ? {
        name: currentBusiness.name,
        legal_name: currentBusiness.legal_name,
        tax_id: currentBusiness.tax_id,
        address: currentBusiness.address,
        contact_email: currentBusiness.contact_email,
        contact_phone: currentBusiness.contact_phone,
        jurisdiction: currentBusiness.jurisdiction,
        logo_url: currentBusiness.logo_url,
        // VAT fields for Nigerian compliance
        is_vat_registered: (currentBusiness as any).is_vat_registered,
        vat_registration_number: (currentBusiness as any).vat_registration_number,
      } : null,
      recipient_snapshot: selectedClient ? {
        name: selectedClient.name,
        email: selectedClient.email,
        phone: selectedClient.phone,
        tax_id: selectedClient.tax_id,
        address: selectedClient.address,
      } : null,
      retention_locked_until: null,
      currency_locked_at: null,
      currency_account_id: null,
      payment_method_id: selectedPaymentMethodId || null,
      payment_method_snapshot: (() => {
        const pm = paymentMethods?.find(m => m.id === selectedPaymentMethodId);
        return pm ? {
          provider_type: pm.provider_type,
          display_name: pm.display_name,
          instructions: pm.instructions,
        } : null;
      })(),
      regulatory_status: 'not_required',
      reminder_count: 0,
      trust_score: 100,
      last_reminder_sent_at: null,
      kind: invoiceKind,
      parent_invoice_id: parentInvoiceId,
      deposit_percent: depositPercent,
      clients: selectedClient || null,
      is_reverse_charge: isReverseCharge,
      invoice_items: validItems.map((item, index) => ({
        id: `item-${index}`,
        invoice_id: 'preview',
        description: combineLineItemDescription(item.description, item.longDescription || ''),
        quantity: item.quantity,
        unit_price: item.unitPrice,
        tax_rate: item.taxRate,
        tax_label: item.taxLabel || null,
        tax_amount: (item.quantity * item.unitPrice * item.taxRate) / 100,
        discount_percent: 0,
        amount: item.quantity * item.unitPrice,
        sort_order: index,
        created_at: new Date().toISOString(),
        product_service_id: (item as any).productServiceId || null,
      })),
    };
  };

  const addItem = () => {
    setItems([
      ...items,
      { 
        id: Date.now().toString(), 
        description: '', 
        quantity: 1, 
        unitPrice: 0, 
        taxRate: defaultVatRate,
        isVatExempt: false
      }
    ]);
  };

  const removeItem = (id: string) => {
    if (items.length > 1) {
      setItems(items.filter(item => item.id !== id));
    }
  };

  const updateItem = (id: string, field: keyof InvoiceItem, value: string | number | boolean) => {
    setItems(items.map(item => {
      if (item.id !== id) return item;
      
      // Handle VAT exempt toggle
      if (field === 'isVatExempt') {
        const isExempt = value as boolean;
        return { 
          ...item, 
          isVatExempt: isExempt,
          taxRate: isExempt ? 0 : defaultVatRate
        };
      }
      
      return { ...item, [field]: value };
    }));
  };

  const calculateSubtotal = () => {
    return items.reduce((sum, item) => sum + (item.quantity * item.unitPrice), 0);
  };

  const calculateTax = () => {
    return items.reduce((sum, item) => {
      const lineTotal = item.quantity * item.unitPrice;
      return sum + (lineTotal * item.taxRate / 100);
    }, 0);
  };

  const calculateTotal = () => {
    return calculateSubtotal() + calculateTax();
  };

  const formatCurrency = (amount: number) => {
    const currencyCode = currency || activeCurrency || 'USD';
    return new Intl.NumberFormat('en-NG', {
      style: 'currency',
      currency: currencyCode,
    }).format(amount);
  };

  const validateForm = () => {
    if (!selectedClientId) {
      toast({
        title: 'Client required',
        description: 'Please select or create a client.',
        variant: 'destructive',
      });
      return false;
    }
    if (!requireSelectedTemplate()) return false;
    const lineItemCheck = validateLineItems(items);
    if (!lineItemCheck.valid) {
      toast({
        title: lineItemCheck.title,
        description: lineItemCheck.description,
        variant: 'destructive',
      });
      return false;
    }
    // B2B validation for Nigerian businesses
    if (isNigerianBusiness && isB2BTransaction && !clientHasTin) {
      toast({
        title: 'Client TIN required',
        description: 'B2B transactions require the client\'s Tax Identification Number for compliance.',
        variant: 'destructive',
      });
      return false;
    }
    return true;
  };

  const handleClientCreated = (clientId: string) => {
    setSelectedClientId(clientId);
  };

  const handleSaveDraft = async () => {
    // Validate business exists
    if (!currentBusiness?.id) {
      toast({
        title: 'Business profile required',
        description: 'Please complete your business profile before creating invoices.',
        variant: 'destructive',
      });
      navigate(`/b/${currentBusiness?.id}/settings`);
      return;
    }

    if (!validateForm()) return;
    const template = requireSelectedTemplate();
    if (!template) return;

    const validItems = getValidLineItems(items);
    // Use currency from active currency account
    const effectiveCurrency = currentCurrencyAccount?.currency || activeCurrency || (isCurrencyLocked && lockedCurrency ? lockedCurrency : currency);

    // Final invoice must have a linked parent
    if (invoiceKind === 'final' && !parentInvoiceId) {
      toast({
        title: 'Deposit invoice required',
        description: 'A final invoice must reference a previously paid deposit invoice.',
        variant: 'destructive',
      });
      return;
    }

    try {
      const invoice = await createInvoice.mutateAsync({
        invoice: {
          business_id: currentBusiness.id,
          client_id: selectedClientId,
          currency: effectiveCurrency,
          currency_account_id: currentCurrencyAccount?.id || null,
          issue_date: issueDate,
          due_date: dueDate || null,
          notes: notes ? stripUrls(notes) : null,
          terms: terms ? stripUrls(terms) : null,
          summary: summary ? stripUrls(summary) : null,
          subtotal: calculateSubtotal(),
          tax_amount: calculateTax(),
          total_amount: calculateTotal(),
          template_id: template.id,
          // Legacy FX fields - null for new records created through currency accounts
          exchange_rate_to_primary: null,
          exchange_rate_snapshot: null,
          payment_method_id: selectedPaymentMethodId || null,
          kind: invoiceKind,
          parent_invoice_id: parentInvoiceId,
          deposit_percent: depositPercent,
        },
        items: validItems.map(item => ({
          description: combineLineItemDescription(item.description, item.longDescription || ''),
          quantity: item.quantity,
          unit_price: item.unitPrice,
          tax_rate: item.taxRate,
          tax_label: item.taxLabel || null,
          tax_amount: (item.quantity * item.unitPrice * item.taxRate) / 100,
          amount: item.quantity * item.unitPrice,
          product_service_id: item.productServiceId || null,
        })),
      });

      if (invoice) {
        if (invoice.template_id !== template.id) {
          throw new Error(`Template mismatch: ${template.name} was selected but was not saved. Please try again.`);
        }
        // Track invoice created as draft
        gaEvents.invoiceCreated(invoice.id);
      }
      navigate('/invoices');
    } catch (err) {
      console.error('Save draft failed:', err);
      toast({
        title: 'Could not save draft',
        description: err instanceof Error ? err.message : 'Something went wrong. Your form is still here — please try again.',
        variant: 'destructive',
      });
    }
  };


  const profileMissingFields = getBusinessProfileMissingFields(currentBusiness);
  const isProfileIncomplete = profileMissingFields.length > 0;

  // Ask once before issuing: an issued invoice is permanent.
  const handleIssue = () => {
    if (!validateForm()) return;
    setIssueConfirmOpen(true);
  };

  const performIssue = async () => {
    setIssueConfirmOpen(false);
    // Validate business exists
    if (!currentBusiness?.id) {
      toast({
        title: 'Business profile required',
        description: 'Please complete your business profile before issuing invoices.',
        variant: 'destructive',
      });
      navigate(`/b/${currentBusiness?.id}/settings`);
      return;
    }

    // Check business profile completeness
    if (isProfileIncomplete) {
      toast({
        title: `Complete your business profile (${profileMissingFields.length} field${profileMissingFields.length === 1 ? '' : 's'} remaining)`,
        description: `You need to add: ${profileMissingFields.join(', ')} before you can issue invoices.`,
        variant: 'destructive',
      });
      return;
    }

    if (!isEmailVerified) {
      toast({
        title: 'Email verification required',
        description: 'Please verify your email before issuing invoices.',
        variant: 'destructive',
      });
      return;
    }

    // Check invoice limit before issuing using BusinessContext
    const limitResult = await checkTierLimit('invoices_per_month');
    if (!limitResult.allowed) {
      toast({
        title: 'Invoice limit reached',
        description: `You have issued ${limitResult.current_count || 0} of ${limitResult.limit_value || 0} invoices this month. Upgrade to Professional for unlimited invoices.`,
        variant: 'destructive',
      });
      return;
    }

    if (!validateForm()) return;
    const template = requireSelectedTemplate();
    if (!template) return;

    // Final invoice must have a linked parent
    if (invoiceKind === 'final' && !parentInvoiceId) {
      toast({
        title: 'Deposit invoice required',
        description: 'A final invoice must reference a previously paid deposit invoice.',
        variant: 'destructive',
      });
      return;
    }

    const validItems = getValidLineItems(items);
    // Use currency from active currency account
    const effectiveCurrency = currentCurrencyAccount?.currency || activeCurrency || (isCurrencyLocked && lockedCurrency ? lockedCurrency : currency);

    // First create the invoice with template
    try {
      const invoice = await createInvoice.mutateAsync({
        invoice: {
          business_id: currentBusiness.id,
          client_id: selectedClientId,
          currency: effectiveCurrency,
          currency_account_id: currentCurrencyAccount?.id || null,
          issue_date: issueDate,
          due_date: dueDate || null,
          notes: notes ? stripUrls(notes) : null,
          terms: terms ? stripUrls(terms) : null,
          summary: summary ? stripUrls(summary) : null,
          subtotal: calculateSubtotal(),
          tax_amount: calculateTax(),
          total_amount: calculateTotal(),
          template_id: template.id,
          // Legacy FX fields - null for new records created through currency accounts
          exchange_rate_to_primary: null,
          exchange_rate_snapshot: null,
          payment_method_id: selectedPaymentMethodId || null,
          kind: invoiceKind,
          parent_invoice_id: parentInvoiceId,
          deposit_percent: depositPercent,
        },
        items: validItems.map(item => ({
          description: combineLineItemDescription(item.description, item.longDescription || ''),
          quantity: item.quantity,
          unit_price: item.unitPrice,
          tax_rate: item.taxRate,
          tax_label: item.taxLabel || null,
          tax_amount: (item.quantity * item.unitPrice * item.taxRate) / 100,
          amount: item.quantity * item.unitPrice,
          product_service_id: item.productServiceId || null,
        })),
      });

      if (invoice) {
        if (invoice.template_id !== template.id) {
          throw new Error(`Template mismatch: ${template.name} was selected but was not saved. The invoice was not issued.`);
        }
        // Track invoice issued event
        gaEvents.invoiceIssued(invoice.id, calculateTotal());
        // Then issue it
        await issueInvoice.mutateAsync(invoice.id);
        navigate(`/b/${currentBusiness.id}/invoices/${invoice.id}`);
      }
    } catch (err) {
      console.error('Issue invoice failed:', err);
      toast({
        title: 'Could not issue invoice',
        description: err instanceof Error ? err.message : 'Something went wrong. Your form is still here — please try again.',
        variant: 'destructive',
      });
    }
  };


  const isLoading = createInvoice.isPending || issueInvoice.isPending;
  const lineItemsReady = hasValidLineItems(items);

  // Baseline for unsaved-changes detection
  const baselineItemsRef = useRef<string>(JSON.stringify(items));
  useEffect(() => {
    if (duplicationApplied) {
      baselineItemsRef.current = JSON.stringify(items);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [duplicationApplied]);

  const hasUnsavedChanges =
    !isLoading &&
    (!!selectedClientId ||
      notes.trim() !== '' ||
      terms.trim() !== '' ||
      summary.trim() !== '' ||
      JSON.stringify(items) !== baselineItemsRef.current);

  // Invoice limit is now checked dynamically at issue time using checkTierLimit

  return (

    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      <UnsavedChangesGuard when={hasUnsavedChanges} entity="invoice" />

      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1">
          <h1 className="text-3xl font-bold tracking-tight">New Invoice</h1>
          <p className="text-muted-foreground mt-1">
            Create a new draft invoice
          </p>
        </div>
      </div>

      {/* Duplication banner */}
      {duplicationApplied && sourceInvoice && sourceInvoice.business_id === currentBusiness?.id && (
        <Alert className="border-primary/20 bg-primary/5">
          <Copy className="h-4 w-4" />
          <AlertDescription className="flex items-center justify-between gap-4">
            <span>
              Duplicated from{' '}
              <Link
                to={`/b/${currentBusiness?.id}/invoices/${sourceInvoice.id}`}
                className="font-medium underline"
              >
                {sourceInvoice.invoice_number}
              </Link>
              {' '}— review and save. A new invoice number will be assigned.
            </span>
          </AlertDescription>
        </Alert>
      )}


      {/* First invoice helper banner */}
      {isFirstInvoice && currentBusiness?.jurisdiction && (
        <Alert className="border-primary/20 bg-primary/5">
          <Info className="h-4 w-4" />
          <AlertDescription>
            This invoice is automatically formatted for {getCountryName(currentBusiness.jurisdiction)}. All fields are editable.
          </AlertDescription>
        </Alert>
      )}

      {/* Invoice Limit Banner */}
      <InvoiceLimitBanner />

      {/* Email verification warning */}
      {!isEmailVerified && (
        <Card className="border-amber-500/50 bg-amber-500/5">
          <CardContent className="flex items-center gap-4 py-4">
            <AlertCircle className="h-5 w-5 text-amber-500 shrink-0" />
            <div className="flex-1">
              <p className="font-medium text-amber-700 dark:text-amber-400">
                Email verification required to issue invoices
              </p>
              <p className="text-sm text-muted-foreground">
                You can save drafts, but issuing requires email verification.
              </p>
            </div>
          </CardContent>
        </Card>
      )}


      {/* Starter tier watermark notice */}
      {isStarter && (
        <Card className="border-primary/30 bg-primary/5">
          <CardContent className="flex items-center gap-4 py-4">
            <Sparkles className="h-5 w-5 text-primary shrink-0" />
            <div className="flex-1">
              <p className="font-medium text-primary">
                Free plan: Basic template with Invoicemonk watermark
              </p>
              <p className="text-sm text-muted-foreground">
                Your invoices use the Basic template. Upgrade to remove the watermark and unlock premium templates.
              </p>
            </div>
            <Button variant="outline" size="sm" asChild>
              <a href="/billing">Upgrade</a>
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Nigerian VAT Tax Schema Info */}
      {isNigerianVatRegistered && activeTaxSchema && (
        <Alert className="border-blue-500/50 bg-blue-500/5">
          <Info className="h-4 w-4 text-blue-500" />
          <AlertTitle className="text-blue-700 dark:text-blue-400">
            Tax Schema: {activeTaxSchema.name} ({activeTaxSchema.rates?.vat}%)
          </AlertTitle>
          <AlertDescription className="text-muted-foreground">
            Items are automatically taxed at the current Nigerian VAT rate. Toggle "VAT Exempt" for goods/services exempt from VAT.
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main Form */}
        <div className="lg:col-span-2 flex flex-col gap-6">
          {/* Client Selection */}
          <Card data-tour="invoice-form-client">
            <CardHeader>
              <InvoiceSectionHeader
                title="Client"
                description="Choose who will receive this invoice."
                help="Required. The selected client appears on the invoice and receives it when you send it. You can create a new client if they are not listed."
                required
              />
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="client">Client</Label>
                <Select value={selectedClientId} onValueChange={setSelectedClientId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a client..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="new" onClick={() => setIsAddClientDialogOpen(true)}>
                      + Add New Client
                    </SelectItem>
                    {clientsLoading ? (
                      <SelectItem value="loading" disabled>Loading...</SelectItem>
                    ) : (
                      clients?.map((client) => (
                        <SelectItem key={client.id} value={client.id}>
                          {client.name} {client.email && `(${client.email})`}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
                <Button 
                  variant="link" 
                  className="px-0 h-auto" 
                  onClick={() => setIsAddClientDialogOpen(true)}
                >
                  + Create new client
                </Button>
              </div>

              {/* B2B Transaction Toggle - Only for Nigerian businesses */}
              {isNigerianBusiness && selectedClientId && (
                <div className="space-y-3 pt-4 border-t">
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label htmlFor="b2b-toggle" className="flex items-center gap-2">
                        <Building2 className="h-4 w-4" />
                        B2B Transaction
                      </Label>
                      <p className="text-xs text-muted-foreground">
                        This is a business-to-business transaction
                      </p>
                    </div>
                    <Switch 
                      id="b2b-toggle"
                      checked={isB2BTransaction}
                      onCheckedChange={setIsB2BTransaction}
                    />
                  </div>

                  {/* TIN Warning */}
                  {showTinWarning && (
                    <Alert variant="destructive" className="mt-2">
                      <AlertCircle className="h-4 w-4" />
                      <AlertTitle>Client TIN Required</AlertTitle>
                      <AlertDescription className="flex items-center justify-between">
                        <span>B2B transactions require the client's Tax ID for compliance.</span>
                        <Button variant="outline" size="sm" asChild className="ml-2">
                          <Link to={`/clients/${selectedClientId}/edit`}>
                            Edit Client
                          </Link>
                        </Button>
                      </AlertDescription>
                    </Alert>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Invoice Details */}
          <Card className="order-3">
            <CardHeader>
              <InvoiceSectionHeader
                title="Invoice details"
                description="Set the dates, currency, and a short summary."
                help="Required for a clear, accurate record. The issue date identifies when the invoice was created; the due date tells your client when payment is expected."
                dataTour="invoice-form-dates"
                required
              />
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="issueDate">Issue Date</Label>
                  <Input 
                    id="issueDate" 
                    type="date" 
                    value={issueDate}
                    onChange={(e) => setIssueDate(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="dueDate">Due Date</Label>
                  <Input 
                    id="dueDate" 
                    type="date" 
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="currency">Currency</Label>
                {isCurrencyLocked && lockedCurrency ? (
                  <div className="flex items-center gap-2 p-3 bg-muted rounded-lg border">
                    <Lock className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium">{lockedCurrency}</span>
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <HelpCircle className="h-4 w-4 text-muted-foreground cursor-help" />
                        </TooltipTrigger>
                        <TooltipContent className="max-w-xs">
                          <p>Your business currency is permanently locked to {lockedCurrency} after issuing your first invoice. This ensures consistency across all financial records for compliance.</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </div>
                ) : (
                  <>
                    <Select value={currency} onValueChange={setCurrency}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {getPermittedCurrencies(businessCurrency).map(c => (
                          <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground">
                      Currency will be locked after your first issued invoice
                    </p>
                  </>
                )}
              </div>


              {/* Summary / Description */}
              <div className="space-y-2">
                <Label htmlFor="summary">Summary / Description</Label>
                <Textarea
                  id="summary"
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Brief description of what this invoice is for..."
                  className="min-h-[80px]"
                  maxLength={INPUT_LIMITS.TEXTAREA}
                />
                <p className="text-xs text-muted-foreground text-right">{summary.length}/{INPUT_LIMITS.TEXTAREA}</p>
              </div>

            </CardContent>
          </Card>

          {/* Payment Method Selector */}
          {paymentMethods && paymentMethods.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Payment Method</CardTitle>
                <CardDescription>How should your client pay this invoice?</CardDescription>
              </CardHeader>
              <CardContent>
                <Select value={selectedPaymentMethodId} onValueChange={setSelectedPaymentMethodId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select payment method..." />
                  </SelectTrigger>
                  <SelectContent>
                    {paymentMethods.map(pm => (
                      <SelectItem key={pm.id} value={pm.id}>
                        {pm.display_name}{pm.is_default ? ' (Default)' : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </CardContent>
            </Card>
          )}
          {paymentMethods && paymentMethods.length === 0 && currentCurrencyAccount && (
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                {hasMethodsOnOtherAccounts ? (
                  <>
                    Your payment methods are saved under a different currency account, so they can't be
                    attached to this {currentCurrencyAccount.currency} invoice. Your client won't see payment instructions.{' '}
                    <Link to={`/b/${currentBusiness?.id}/settings`} className="underline font-medium">Add one for {currentCurrencyAccount.currency}</Link>
                  </>
                ) : (
                  <>
                    No payment method configured for {currentCurrencyAccount.currency}. Your client won't see payment instructions.{' '}
                    <Link to={`/b/${currentBusiness?.id}/settings`} className="underline font-medium">Add one</Link>
                  </>
                )}

              </AlertDescription>
            </Alert>
          )}

          {/* Line Items */}
          <Card>
            <CardHeader>
              <CardTitle data-tour="invoice-form-items">Line Items</CardTitle>
              <CardDescription>
                Add what you're billing for — description, quantity and unit price. Every line must reflect
                real goods or services supplied.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {!lineItemsReady && (
                <Alert>
                  <Info className="h-4 w-4" />
                  <AlertDescription className="text-xs">
                    Add at least one line item with a description, quantity and a unit price above zero before
                    saving or issuing this invoice.
                  </AlertDescription>
                </Alert>
              )}

              {items.map((item) => (
                <div key={item.id} className="space-y-4 pb-4 border-b last:border-0 last:pb-0">
                  <div className="flex items-start gap-4">
                    <div className="flex-1 space-y-4">
                      {/* Product/Service selector — optional, auto-fills fields below */}
                      <ProductServiceCombobox
                        selectedId={item.productServiceId}
                        onSelect={(ps) => {
                          if (ps) {
                            setItems(prev => prev.map(i => i.id !== item.id ? i : {
                              ...i,
                              productServiceId: ps.id,
                              description: ps.name,
                              unitPrice: ps.defaultPrice,
                              taxRate: ps.taxApplicable ? (ps.taxRate ?? 0) : 0,
                            }));
                          } else {
                            setItems(prev => prev.map(i => i.id !== item.id ? i : { ...i, productServiceId: null }));
                          }
                        }}
                      />
                      <div className="space-y-2">
                        <Label>Item / Heading</Label>
                        <Input
                          placeholder="e.g. Website Redesign Package"
                          value={item.description}
                          onChange={(e) => updateItem(item.id, 'description', e.target.value)}
                          maxLength={INPUT_LIMITS.LINE_ITEM_HEADING}
                        />
                      </div>
                      <LineItemDescriptionField
                        value={item.longDescription || ''}
                        onChange={(val) => updateItem(item.id, 'longDescription', val)}
                      />
                      <div className="grid gap-4 sm:grid-cols-3">
                        <div className="space-y-2">
                          <Label>Quantity</Label>
                          <Input
                            type="number"
                            min="1"
                            value={item.quantity}
                            onChange={(e) => updateItem(item.id, 'quantity', parseFloat(e.target.value) || 0)}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>Unit Price</Label>
                          <Input
                            type="number"
                            min="0"
                            step="0.01"
                            value={item.unitPrice}
                            onChange={(e) => updateItem(item.id, 'unitPrice', parseFloat(e.target.value) || 0)}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>
                            {isNigerianVatRegistered ? 'VAT Rate (%)' : 'Tax Rate (%)'}
                          </Label>
                          <Input
                            type="number"
                            min="0"
                            max="100"
                            value={item.taxRate}
                            onChange={(e) => updateItem(item.id, 'taxRate', parseFloat(e.target.value) || 0)}
                            disabled={isNigerianVatRegistered && !item.isVatExempt}
                          />
                        </div>
                      </div>
                      {/* Tax Label for multi-country VAT (non-Nigerian businesses) */}
                      {showTaxLabel && item.taxRate > 0 && (
                        <div className="space-y-2">
                          <Label>Tax Label</Label>
                          <Input
                            placeholder="e.g. DE VAT, NL BTW"
                            value={item.taxLabel || ''}
                            onChange={(e) => updateItem(item.id, 'taxLabel', e.target.value)}
                            maxLength={INPUT_LIMITS.SHORT_TEXT}
                          />
                        </div>
                      )}
                      {/* VAT Exempt toggle for Nigerian businesses */}
                      {isNigerianVatRegistered && (
                        <div className="flex items-center space-x-2">
                          <Checkbox
                            id={`vat-exempt-${item.id}`}
                            checked={item.isVatExempt || false}
                            onCheckedChange={(checked) => updateItem(item.id, 'isVatExempt', checked as boolean)}
                          />
                          <label 
                            htmlFor={`vat-exempt-${item.id}`}
                            className="text-sm text-muted-foreground cursor-pointer"
                          >
                            VAT Exempt (for goods/services exempt from VAT)
                          </label>
                        </div>
                      )}
                    </div>
                    {items.length > 1 && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive hover:text-destructive"
                        onClick={() => removeItem(item.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                  <div className="text-right text-sm text-muted-foreground">
                    Line total: {formatCurrency(item.quantity * item.unitPrice)}
                    {item.taxRate > 0 && (
                      <span className="ml-2">
                        ({isNigerianVatRegistered ? 'VAT' : 'Tax'}: {formatCurrency(item.quantity * item.unitPrice * item.taxRate / 100)})
                      </span>
                    )}
                  </div>
                </div>
              ))}
              
              <Button variant="outline" onClick={addItem} className="w-full">
                <Plus className="h-4 w-4 mr-2" />
                Add Line Item
              </Button>
            </CardContent>
          </Card>

          {/* Reverse Charge Toggle (non-Nigerian businesses) */}
          {showTaxLabel && (
            <Card>
              <CardContent className="py-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="reverse-charge-toggle" className="flex items-center gap-2">
                      Reverse Charge
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      Enable for B2B cross-border EU transactions where the recipient is liable for VAT
                    </p>
                  </div>
                  <Switch 
                    id="reverse-charge-toggle"
                    checked={isReverseCharge}
                    onCheckedChange={(checked) => {
                      setIsReverseCharge(checked);
                      if (checked) {
                        // Set all tax rates to 0% and append legal note
                        setItems(prev => prev.map(item => ({ ...item, taxRate: 0, taxLabel: item.taxLabel || '' })));
                        const reverseChargeNote = 'VAT reverse charge applies per EU Directive 2006/112/EC, Article 196. The recipient is liable for VAT.';
                        if (!notes.includes(reverseChargeNote)) {
                          setNotes(prev => prev ? `${prev}\n\n${reverseChargeNote}` : reverseChargeNote);
                        }
                      }
                    }}
                  />
                </div>
              </CardContent>
            </Card>
          )}

          {/* Invoice template — required step */}
          <Card ref={templateSectionRef} className={!templateReady ? 'border-primary/40' : undefined}>
            <CardHeader>
              <InvoiceSectionHeader
                title="Invoice template"
                description="Choose the layout used for the invoice PDF and the copy emailed to your client."
                help="The template controls how the invoice looks: header, layout and typography. Templates above your plan are locked — upgrade to use them. You must pick a template before you can preview, save, or issue an invoice."
                required
              />
            </CardHeader>
            <CardContent className="space-y-4">
              <Select
                value={selectedTemplateId}
                onValueChange={(v) => setSelectedTemplateId(v)}
              >
                <SelectTrigger ref={templateTriggerRef} aria-label="Invoice template">
                  <SelectValue placeholder="Select a template" />
                </SelectTrigger>
                <SelectContent>
                  {(templates || []).map((t: TemplateWithAccess) => (
                    <SelectItem key={t.id} value={t.id} disabled={!t.available}>
                      <span className="flex items-center gap-2">
                        <span>{t.name}</span>
                        {!t.available && (
                          <Badge variant="outline" className="text-xs">
                            {t.locked_reason}
                          </Badge>
                        )}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {!templateReady && (
                <p className="text-xs text-muted-foreground">
                  Pick a template to unlock preview, save as draft, and issue.
                </p>
              )}

              {selectedTemplate?.watermark_required && (
                <p className="text-xs text-muted-foreground">
                  The {selectedTemplate.name} template includes the Invoicemonk watermark on the
                  invoice PDF and emailed copy. Upgrade to remove it.
                </p>
              )}
            </CardContent>
          </Card>

          {/* Advanced options */}
          <InvoiceAdvancedSection open={isAdvancedOpen} onOpenChange={setIsAdvancedOpen}>
            <DepositInvoiceSection
              businessId={currentBusiness?.id}
              clientId={selectedClientId}
              currency={currency}
              kind={invoiceKind}
              depositPercent={depositPercent}
              parentInvoiceId={parentInvoiceId}
              onKindChange={setInvoiceKind}
              onDepositPercentChange={setDepositPercent}
              onParentInvoiceIdChange={setParentInvoiceId}
            />

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Presentation</CardTitle>
                <CardDescription>Fine-tune how this single invoice looks.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">


                {/* Brand Color Override */}
                <div className="space-y-2">
                  <Label>Brand Color</Label>
                  <div className="flex items-center gap-3">
                    <input
                      type="color"
                      value={brandColorOverride || (currentBusiness as any)?.brand_color || '#1d6b5a'}
                      onChange={(e) => setBrandColorOverride(e.target.value)}
                      className="h-10 w-12 rounded border border-input cursor-pointer bg-transparent p-0.5"
                    />
                    <Input
                      value={brandColorOverride}
                      onChange={(e) => setBrandColorOverride(e.target.value)}
                      placeholder={(currentBusiness as any)?.brand_color || 'Default'}
                      className="w-32 font-mono text-sm"
                      maxLength={7}
                    />
                    {brandColorOverride && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setBrandColorOverride('')}
                        className="text-muted-foreground"
                      >
                        Reset
                      </Button>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Override the accent color for this invoice only.
                  </p>
                </div>
              </CardContent>
            </Card>
          </InvoiceAdvancedSection>

          {/* Notes & Terms */}

          <Card>
            <CardHeader>
              <CardTitle>Notes & Terms</CardTitle>
              <CardDescription>Add any additional information</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="notes">Notes</Label>
                <Textarea 
                  id="notes" 
                  placeholder="Additional notes for the client..."
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  maxLength={INPUT_LIMITS.TEXTAREA}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="terms">Payment Terms</Label>
                <Textarea 
                  id="terms" 
                  placeholder="Payment terms and conditions..."
                  rows={3}
                  value={terms}
                  onChange={(e) => setTerms(e.target.value)}
                  maxLength={INPUT_LIMITS.TEXTAREA}
                />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Summary Sidebar */}
        <div className="space-y-6">
          <Card className="sticky top-6" data-tour="invoice-form-totals">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calculator className="h-5 w-5" />
                Summary
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {isReverseCharge && (
                <Badge variant="outline" className="w-full justify-center text-amber-600 border-amber-300">
                  Reverse Charge
                </Badge>
              )}
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">
                    {isNigerianVatRegistered ? 'Subtotal (excl. VAT)' : 'Subtotal'}
                  </span>
                  <span>{formatCurrency(calculateSubtotal())}</span>
                </div>
                {/* Grouped VAT breakdown by tax label */}
                {(() => {
                  const taxGroups: Record<string, { label: string; rate: number; amount: number }> = {};
                  items.forEach(item => {
                    if (item.taxRate > 0) {
                      const key = item.taxLabel || `Tax @ ${item.taxRate}%`;
                      if (!taxGroups[key]) {
                        taxGroups[key] = { label: key, rate: item.taxRate, amount: 0 };
                      }
                      taxGroups[key].amount += (item.quantity * item.unitPrice * item.taxRate) / 100;
                    }
                  });
                  const groups = Object.values(taxGroups);
                  if (groups.length <= 1) {
                    // Single tax line (or no tax)
                    return (
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">
                          {isNigerianVatRegistered ? `VAT @ ${defaultVatRate}%` : groups.length === 1 ? `${groups[0].label} @ ${groups[0].rate}%` : 'Tax'}
                        </span>
                        <span>{formatCurrency(calculateTax())}</span>
                      </div>
                    );
                  }
                  // Multiple tax groups
                  return groups.map((g, i) => (
                    <div key={i} className="flex justify-between text-sm">
                      <span className="text-muted-foreground">{g.label} @ {g.rate}%</span>
                      <span>{formatCurrency(g.amount)}</span>
                    </div>
                  ));
                })()}
                <Separator />
                <div className="flex justify-between font-semibold text-lg">
                  <span>{isNigerianVatRegistered ? 'Total (incl. VAT)' : 'Total'}</span>
                  <span>{formatCurrency(calculateTotal())}</span>
                </div>
              </div>

              <Separator />

              <div className="space-y-3">
                <Button
                  variant="ghost"
                  className="w-full"
                  disabled={!templateReady}
                  onClick={() => {
                    const template = requireSelectedTemplate();
                    if (!template) return;
                    gaEvents.invoicePreviewed();
                    setIsPreviewOpen(true);
                  }}
                >
                  <Eye className="h-4 w-4 mr-2" />
                  Preview as Recipient
                </Button>
                <Button 
                  variant="outline" 
                  className="w-full"
                  data-tour="invoice-form-actions"
                  onClick={handleSaveDraft}
                  disabled={isLoading || !lineItemsReady || !templateReady}
                >
                  {createInvoice.isPending && !issueInvoice.isPending ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4 mr-2" />
                  )}
                  Save as Draft
                </Button>
                <Button 
                  className="w-full"
                  onClick={handleIssue}
                  disabled={isLoading || !lineItemsReady || !templateReady || !isEmailVerified || showTinWarning || isProfileIncomplete}
                >
                  {issueInvoice.isPending ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4 mr-2" />
                  )}
                  Issue Invoice
                </Button>
              </div>

              {selectedTemplate?.available && (
                <p className="text-xs text-muted-foreground text-center">
                  Selected template: <span className="font-medium text-foreground">{selectedTemplate.name}</span>
                </p>
              )}

              {!templateReady && (
                <Alert className="mt-2">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription className="text-xs">
                    Choose an invoice template to preview, save, or issue this invoice.{' '}
                    <button
                      type="button"
                      onClick={focusTemplateSection}
                      className="underline font-medium"
                    >
                      Choose template
                    </button>
                  </AlertDescription>
                </Alert>
              )}


              {isProfileIncomplete && (
                <Alert variant="destructive" className="mt-2">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription className="text-xs">
                    Complete these {profileMissingFields.length} fields to issue invoices: {profileMissingFields.join(', ')}. <Link to={`/b/${currentBusiness?.id}/settings`} className="underline font-medium">Complete your profile</Link>
                  </AlertDescription>
                </Alert>
              )}

              <p className="text-xs text-muted-foreground text-center">
                Once issued, this invoice becomes an immutable financial record.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Add Client Dialog */}
      <AddClientDialog
        open={isAddClientDialogOpen}
        onOpenChange={setIsAddClientDialogOpen}
        onClientCreated={handleClientCreated}
      />

      {/* Invoice Preview Dialog */}
      <InvoicePreviewDialog
        open={isPreviewOpen}
        onOpenChange={setIsPreviewOpen}
        invoice={buildPreviewInvoice()}
        showWatermark={!isProfessional}
        business={currentBusiness ? {
          name: currentBusiness.name,
          legal_name: currentBusiness.legal_name,
          tax_id: currentBusiness.tax_id,
          address: currentBusiness.address as { street?: string; city?: string; state?: string; postal_code?: string; country?: string } | null,
          contact_email: currentBusiness.contact_email,
          contact_phone: currentBusiness.contact_phone,
          logo_url: currentBusiness.logo_url,
        } : null}
        templateConfig={(() => {
          if (!selectedTemplate?.available) return null;
          const styles = (selectedTemplate.styles as Record<string, unknown>) || {};
          const effectiveBrandColor = brandColorOverride || (currentBusiness as any)?.brand_color || styles.primary_color;
          return {
            layout: selectedTemplate.layout as Record<string, unknown>,
            styles: { ...styles, primary_color: effectiveBrandColor },
          };
        })()}
      />

      <ConfirmIssueDialog
        open={issueConfirmOpen}
        onOpenChange={setIssueConfirmOpen}
        onConfirm={() => { void performIssue(); }}
        total={formatCurrency(calculateTotal())}
      />
    </motion.div>
  );
}
