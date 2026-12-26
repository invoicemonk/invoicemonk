import { Lock } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

interface ConfirmIssueDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  /** e.g. "INV-0063 for Mr Olayokun Bami" */
  summary?: string;
  /** Formatted total, e.g. "₦1,000.00" */
  total?: string;
}

/**
 * Issuing makes an invoice a permanent financial record, so we ask once before doing it.
 */
export function ConfirmIssueDialog({ open, onOpenChange, onConfirm, summary, total }: ConfirmIssueDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <Lock className="h-5 w-5" />
            Issue this invoice?
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-2">
              {(summary || total) && (
                <p className="font-medium text-foreground">
                  {summary}
                  {summary && total ? ' · ' : ''}
                  {total}
                </p>
              )}
              <p>
                Once issued, it gets a permanent invoice number and can't be edited or deleted. To correct it later
                you'd need to void it or raise a credit note.
              </p>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep as draft</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>Issue invoice</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
