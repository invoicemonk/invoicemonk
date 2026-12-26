import { useMutation } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { gaEvents } from '@/hooks/use-google-analytics';
import { sanitizeErrorMessage } from '@/lib/error-utils';
import { captureError } from '@/lib/sentry';

interface GeneratePdfParams {
  invoiceId: string;
  invoiceNumber: string;
}

interface GeneratePdfVariables extends GeneratePdfParams {
  /** Opened synchronously on click so popup blockers allow it; filled once the invoice is ready. */
  printWindow?: Window | null;
}

const PREPARING_HTML =
  '<!doctype html><title>Preparing invoice…</title>' +
  '<body style="font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;color:#555">' +
  'Preparing your invoice…</body>';

const MAX_RETRIES = 2;
const RETRY_DELAY_MS = 1500;

async function generatePdfWithRetry(invoiceId: string, attempt = 0): Promise<string> {
  const { data, error } = await supabase.functions.invoke('generate-pdf', {
    body: { 
      invoice_id: invoiceId,
      app_url: window.location.origin
    }
  });

  if (error) {
    if (attempt < MAX_RETRIES) {
      await new Promise(resolve => setTimeout(resolve, RETRY_DELAY_MS * (attempt + 1)));
      return generatePdfWithRetry(invoiceId, attempt + 1);
    }
    throw new Error(error.message || 'Failed to generate PDF');
  }

  return typeof data === 'string' ? data : '';
}

export function useDownloadInvoicePdf() {
  const mutation = useMutation({
    mutationFn: async ({ invoiceId, invoiceNumber }: GeneratePdfVariables) => {
      const html = await generatePdfWithRetry(invoiceId);
      return { html, invoiceNumber };
    },
    onSuccess: ({ html, invoiceNumber }, variables) => {
      // Track PDF download event
      gaEvents.pdfDownloaded(variables.invoiceId);
      
      // Use the window opened on click (allowed by popup blockers); open one now as a fallback.
      const printWindow =
        variables.printWindow && !variables.printWindow.closed
          ? variables.printWindow
          : window.open('', '_blank');
      if (printWindow) {
        printWindow.document.open();
        printWindow.document.write(html);
        printWindow.document.close();
        
        // The window was already open, so onload will not fire again: give images and
        // fonts a moment, then show the print dialog (choose "Save as PDF" there).
        printWindow.focus();
        window.setTimeout(() => {
          try {
            printWindow.print();
          } catch {
            /* window closed by the user */
          }
        }, 600);

        toast({
          title: 'Invoice ready',
          description: `Invoice ${invoiceNumber} opened in a new tab. Choose "Save as PDF" in the print dialog.`,
        });
      } else {
        // Fallback: download as HTML file
        const blob = new Blob([html], { type: 'text/html' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${invoiceNumber}.html`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        
        toast({
          title: 'Invoice Downloaded',
          description: `Open ${invoiceNumber}.html and print to PDF.`,
        });
      }
    },
    onError: (error, variables) => {
      if (variables.printWindow && !variables.printWindow.closed) variables.printWindow.close();
      captureError(error, { hook: 'useDownloadInvoicePdf' });
      toast({
        title: 'PDF generation failed',
        description: sanitizeErrorMessage(error),
        variant: 'destructive',
      });
    },
  });

  // Open the print window synchronously inside the click, before any await.
  const mutate = (vars: GeneratePdfParams) => {
    const printWindow = window.open('', '_blank');
    if (printWindow) printWindow.document.write(PREPARING_HTML);
    mutation.mutate({ ...vars, printWindow });
  };

  return { ...mutation, mutate };
}
