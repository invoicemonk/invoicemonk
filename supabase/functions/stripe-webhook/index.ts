import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@14.21.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { initSentry, captureException } from '../_shared/sentry.ts'
import { buildSignatureDiagnostics, logSignatureDiagnostics } from '../_shared/webhook-diagnostics.ts'
import { decideDeletionOutcome, type SiblingSub } from './deletion-decision.ts'


initSentry()

function safeISODate(epochSeconds: number | undefined | null): string | undefined {
  if (!epochSeconds) return undefined;
  const d = new Date(epochSeconds * 1000);
  return isNaN(d.getTime()) ? undefined : d.toISOString();
}


const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, stripe-signature",
};

// Send email via Brevo
async function sendBrevoEmail(
  brevoApiKey: string,
  toEmail: string,
  toName: string,
  subject: string,
  htmlContent: string
): Promise<boolean> {
  try {
    const smtpFrom = Deno.env.get("SMTP_FROM") || "noreply@invoicemonk.com";
    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        accept: "application/json",
        "api-key": brevoApiKey,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        sender: { name: "Invoicemonk", email: smtpFrom },
        to: [{ email: toEmail, name: toName }],
        subject,
        htmlContent,
      }),
    });
    if (!response.ok) {
      const errorText = await response.text();
      console.error(`Brevo API error (${response.status}):`, errorText);
      return false;
    }
    return true;
  } catch (err) {
    console.error("Brevo email send error:", err);
    captureException(err, { function_name: 'stripe-webhook' })
    return false;
  }
}

function professionalUpgradeEmailTemplate(userName: string, nextBillingDate: string): string {
  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; background: #f5f5f5;">
  <div style="background: #ffffff; padding: 20px 30px; border-radius: 12px 12px 0 0; text-align: center; border-bottom: 1px solid #e5e7eb;">
    <img src="https://app.invoicemonk.com/invoicemonk-logo.png" alt="Invoicemonk" style="height: 36px;" />
  </div>
  <div style="background: linear-gradient(135deg, #1d6b5a 0%, #155a4a 100%); color: white; padding: 24px 30px; text-align: center;">
    <h1 style="margin: 0; font-size: 22px;">🎉 Welcome to Professional!</h1>
    <p style="margin: 8px 0 0; font-size: 14px; opacity: 0.9;">Your upgrade is confirmed and active</p>
  </div>
  <div style="background: white; padding: 30px; border-radius: 0 0 12px 12px;">
    <p>Hi ${userName},</p>
    <p>I'm Olayinka, the founder of Invoicemonk. Thank you for upgrading to Professional — you've just unlocked the full power of the platform. Here's everything you can now do:</p>

    <div style="background: #f0fdf4; padding: 15px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #1d6b5a;">
      <p style="margin: 0; color: #155a4a; font-size: 14px;">
        <strong>Plan:</strong> Professional<br>
        <strong>Next billing date:</strong> ${nextBillingDate}
      </p>
    </div>

    <h2 style="font-size: 16px; color: #1d6b5a; margin: 25px 0 10px;">✨ What's Now Unlocked</h2>

    <table style="width: 100%; border-collapse: collapse;">
      <tr>
        <td style="padding: 10px 12px; border-bottom: 1px solid #f0f0f0; vertical-align: top; width: 28px;">👥</td>
        <td style="padding: 10px 0; border-bottom: 1px solid #f0f0f0;">
          <strong>Team Collaboration</strong> — Invite up to 5 team members<br>
          <a href="https://app.invoicemonk.com/team" style="color: #1d6b5a; font-size: 13px;">Invite your team →</a>
        </td>
      </tr>
      <tr>
        <td style="padding: 10px 12px; border-bottom: 1px solid #f0f0f0; vertical-align: top;">🎨</td>
        <td style="padding: 10px 0; border-bottom: 1px solid #f0f0f0;">
          <strong>Custom Branding</strong> — Remove the watermark, add your logo & brand color<br>
          <a href="https://app.invoicemonk.com/settings" style="color: #1d6b5a; font-size: 13px;">Set up branding →</a>
        </td>
      </tr>
      <tr>
        <td style="padding: 10px 12px; border-bottom: 1px solid #f0f0f0; vertical-align: top;">📄</td>
        <td style="padding: 10px 0; border-bottom: 1px solid #f0f0f0;">
          <strong>Unlimited Invoices & Receipts</strong> — No more monthly limits<br>
          <a href="https://app.invoicemonk.com/invoices/new" style="color: #1d6b5a; font-size: 13px;">Create an invoice →</a>
        </td>
      </tr>
      <tr>
        <td style="padding: 10px 12px; border-bottom: 1px solid #f0f0f0; vertical-align: top;">💱</td>
        <td style="padding: 10px 0; border-bottom: 1px solid #f0f0f0;">
          <strong>Unlimited Currency Accounts</strong> — Invoice in any currency<br>
          <a href="https://app.invoicemonk.com/settings" style="color: #1d6b5a; font-size: 13px;">Add currencies →</a>
        </td>
      </tr>
      <tr>
        <td style="padding: 10px 12px; border-bottom: 1px solid #f0f0f0; vertical-align: top;">📸</td>
        <td style="padding: 10px 0; border-bottom: 1px solid #f0f0f0;">
          <strong>AI Receipt Scanning</strong> — Snap a receipt, auto-extract data<br>
          <a href="https://app.invoicemonk.com/expenses" style="color: #1d6b5a; font-size: 13px;">Scan a receipt →</a>
        </td>
      </tr>
      <tr>
        <td style="padding: 10px 12px; border-bottom: 1px solid #f0f0f0; vertical-align: top;">📊</td>
        <td style="padding: 10px 0; border-bottom: 1px solid #f0f0f0;">
          <strong>Advanced Accounting</strong> — Profitability, income & expense analysis<br>
          <a href="https://app.invoicemonk.com/accounting" style="color: #1d6b5a; font-size: 13px;">View accounting →</a>
        </td>
      </tr>
      <tr>
        <td style="padding: 10px 12px; border-bottom: 1px solid #f0f0f0; vertical-align: top;">🔒</td>
        <td style="padding: 10px 0; border-bottom: 1px solid #f0f0f0;">
          <strong>Audit Logs & Compliance</strong> — Full activity trail for regulatory compliance<br>
          <a href="https://app.invoicemonk.com/audit-logs" style="color: #1d6b5a; font-size: 13px;">View audit logs →</a>
        </td>
      </tr>
      <tr>
        <td style="padding: 10px 12px; vertical-align: top;">📥</td>
        <td style="padding: 10px 0;">
          <strong>Data Exports</strong> — Export invoices, expenses, and reports<br>
          <a href="https://app.invoicemonk.com/reports" style="color: #1d6b5a; font-size: 13px;">Generate reports →</a>
        </td>
      </tr>
    </table>

    <h2 style="font-size: 16px; color: #1d6b5a; margin: 25px 0 10px;">🏁 Recommended First Steps</h2>

    <div style="background: #f8f9fa; padding: 15px 20px; border-radius: 8px; margin: 15px 0;">
      <p style="margin: 0 0 8px;"><strong>1.</strong> <a href="https://app.invoicemonk.com/settings" style="color: #1d6b5a;">Upload your logo</a> to remove the Invoicemonk watermark</p>
      <p style="margin: 0 0 8px;"><strong>2.</strong> <a href="https://app.invoicemonk.com/team" style="color: #1d6b5a;">Invite a team member</a> to help with invoicing</p>
      <p style="margin: 0;"><strong>3.</strong> <a href="https://app.invoicemonk.com/expenses" style="color: #1d6b5a;">Try AI Receipt Scanning</a> — snap a physical receipt and watch it auto-fill</p>
    </div>

    <div style="text-align: center; margin: 25px 0;">
      <a href="https://app.invoicemonk.com/dashboard" style="display: inline-block; background: #1d6b5a; color: white; padding: 12px 30px; border-radius: 8px; text-decoration: none; font-weight: bold;">Go to Dashboard →</a>
    </div>

    <p>If you ever need help, just reply to this email or use the chat widget on the platform.</p>

    <p style="margin-top: 25px;">
      Cheers,<br>
      <strong>Olayinka</strong><br>
      <span style="color: #666; font-size: 13px;">Founder, Invoicemonk</span>
    </p>

    <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">
    <p style="color: #999; font-size: 11px; text-align: center;">
      Sent by Invoicemonk · <a href="https://invoicemonk.com" style="color: #999;">invoicemonk.com</a>
    </p>
  </div>
</body>
</html>`;
}

function businessUpgradeEmailTemplate(userName: string, nextBillingDate: string): string {
  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; background: #f5f5f5;">
  <div style="background: #ffffff; padding: 20px 30px; border-radius: 12px 12px 0 0; text-align: center; border-bottom: 1px solid #e5e7eb;">
    <img src="https://app.invoicemonk.com/invoicemonk-logo.png" alt="Invoicemonk" style="height: 36px;" />
  </div>
  <div style="background: linear-gradient(135deg, #1d6b5a 0%, #155a4a 100%); color: white; padding: 24px 30px; text-align: center;">
    <h1 style="margin: 0; font-size: 22px;">🎉 Welcome to Business!</h1>
    <p style="margin: 8px 0 0; font-size: 14px; opacity: 0.9;">You've unlocked the most powerful Invoicemonk plan</p>
  </div>
  <div style="background: white; padding: 30px; border-radius: 0 0 12px 12px;">
    <p>Hi ${userName},</p>
    <p>I'm Ayo, the founder of Invoicemonk. Thank you for upgrading to the Business plan — you now have access to absolutely everything on the platform. Here's what's included:</p>

    <div style="background: #f0fdf4; padding: 15px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #1d6b5a;">
      <p style="margin: 0; color: #155a4a; font-size: 14px;">
        <strong>Plan:</strong> Business<br>
        <strong>Next billing date:</strong> ${nextBillingDate}
      </p>
    </div>

    <h2 style="font-size: 16px; color: #1d6b5a; margin: 25px 0 10px;">✨ Business-Exclusive Features</h2>

    <table style="width: 100%; border-collapse: collapse;">
      <tr>
        <td style="padding: 10px 12px; border-bottom: 1px solid #f0f0f0; vertical-align: top; width: 28px;">👥</td>
        <td style="padding: 10px 0; border-bottom: 1px solid #f0f0f0;">
          <strong>Unlimited Team Members</strong> — Invite your entire team<br>
          <a href="https://app.invoicemonk.com/team" style="color: #1d6b5a; font-size: 13px;">Manage your team →</a>
        </td>
      </tr>
      <tr>
        <td style="padding: 10px 12px; border-bottom: 1px solid #f0f0f0; vertical-align: top;">🔌</td>
        <td style="padding: 10px 0; border-bottom: 1px solid #f0f0f0;">
          <strong>API Access</strong> — Integrate Invoicemonk into your workflows<br>
          <a href="https://app.invoicemonk.com/docs/api" style="color: #1d6b5a; font-size: 13px;">View API docs →</a>
        </td>
      </tr>
    </table>

    <h2 style="font-size: 16px; color: #1d6b5a; margin: 25px 0 10px;">Plus Everything in Professional</h2>

    <table style="width: 100%; border-collapse: collapse; color: #555;">
      <tr><td style="padding: 6px 0;">🎨 Custom Branding — <a href="https://app.invoicemonk.com/settings" style="color: #1d6b5a;">Set up →</a></td></tr>
      <tr><td style="padding: 6px 0;">📄 Unlimited Invoices & Receipts — <a href="https://app.invoicemonk.com/invoices/new" style="color: #1d6b5a;">Create →</a></td></tr>
      <tr><td style="padding: 6px 0;">💱 Unlimited Currency Accounts — <a href="https://app.invoicemonk.com/settings" style="color: #1d6b5a;">Add currencies →</a></td></tr>
      <tr><td style="padding: 6px 0;">📸 AI Receipt Scanning — <a href="https://app.invoicemonk.com/expenses" style="color: #1d6b5a;">Scan a receipt →</a></td></tr>
      <tr><td style="padding: 6px 0;">📊 Advanced Accounting — <a href="https://app.invoicemonk.com/accounting" style="color: #1d6b5a;">View →</a></td></tr>
      <tr><td style="padding: 6px 0;">🔒 Audit Logs & Compliance — <a href="https://app.invoicemonk.com/audit-logs" style="color: #1d6b5a;">View →</a></td></tr>
      <tr><td style="padding: 6px 0;">📥 Data Exports — <a href="https://app.invoicemonk.com/reports" style="color: #1d6b5a;">Reports →</a></td></tr>
    </table>

    <h2 style="font-size: 16px; color: #1d6b5a; margin: 25px 0 10px;">🏁 Recommended First Steps</h2>

    <div style="background: #f8f9fa; padding: 15px 20px; border-radius: 8px; margin: 15px 0;">
      <p style="margin: 0 0 8px;"><strong>1.</strong> <a href="https://app.invoicemonk.com/team" style="color: #1d6b5a;">Invite your team</a> — unlimited seats on Business</p>
      <p style="margin: 0 0 8px;"><strong>2.</strong> <a href="https://app.invoicemonk.com/settings" style="color: #1d6b5a;">Upload your logo</a> to remove the watermark</p>
      <p style="margin: 0;"><strong>3.</strong> <a href="https://app.invoicemonk.com/docs/api" style="color: #1d6b5a;">Explore the API</a> for custom integrations</p>
    </div>

    <div style="text-align: center; margin: 25px 0;">
      <a href="https://app.invoicemonk.com/dashboard" style="display: inline-block; background: #1d6b5a; color: white; padding: 12px 30px; border-radius: 8px; text-decoration: none; font-weight: bold;">Go to Dashboard →</a>
    </div>

    <p>If you ever need help, just reply to this email or use the chat widget on the platform.</p>

    <p style="margin-top: 25px;">
      Cheers,<br>
      <strong>Ayo</strong><br>
      <span style="color: #666; font-size: 13px;">Founder, Invoicemonk</span>
    </p>

    <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">
    <p style="color: #999; font-size: 11px; text-align: center;">
      Sent by Invoicemonk · <a href="https://invoicemonk.com" style="color: #999;">invoicemonk.com</a>
    </p>
  </div>
</body>
</html>`;
}

function starterUpgradeEmailTemplate(userName: string, nextBillingDate: string): string {
  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; background: #f5f5f5;">
  <div style="background: #ffffff; padding: 20px 30px; border-radius: 12px 12px 0 0; text-align: center; border-bottom: 1px solid #e5e7eb;">
    <img src="https://app.invoicemonk.com/invoicemonk-logo.png" alt="Invoicemonk" style="height: 36px;" />
  </div>
  <div style="background: linear-gradient(135deg, #1d6b5a 0%, #155a4a 100%); color: white; padding: 24px 30px; text-align: center;">
    <h1 style="margin: 0; font-size: 22px;">🎉 Upgrade Confirmed!</h1>
  </div>
  <div style="background: white; padding: 30px; border-radius: 0 0 12px 12px;">
    <p>Hi ${userName},</p>
    <p>Thank you for upgrading to the <strong>Starter</strong> plan! Your subscription is now active.</p>
    <div style="background: #f0fdf4; padding: 15px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #1d6b5a;">
      <p style="margin: 0; color: #155a4a; font-size: 14px;">
        <strong>Plan:</strong> Starter<br>
        <strong>Next billing date:</strong> ${nextBillingDate}
      </p>
    </div>
    <p>You now have access to unlimited invoices and receipts, plus up to 3 currency accounts and 2 payment methods.</p>
    <div style="text-align: center; margin: 25px 0;">
      <a href="https://app.invoicemonk.com/dashboard" style="display: inline-block; background: #1d6b5a; color: white; padding: 12px 30px; border-radius: 8px; text-decoration: none; font-weight: bold;">Go to Dashboard →</a>
    </div>
    <p style="margin-top: 25px;">
      Cheers,<br>
      <strong>Ayo</strong><br>
      <span style="color: #666; font-size: 13px;">Founder, Invoicemonk</span>
    </p>
    <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">
    <p style="color: #999; font-size: 11px; text-align: center;">
      Sent by Invoicemonk · <a href="https://invoicemonk.com" style="color: #999;">invoicemonk.com</a>
    </p>
  </div>
</body>
</html>`;
}

function getUpgradeEmailTemplate(userName: string, tier: string, nextBillingDate: string): { subject: string; html: string } {
  const tierLower = tier.toLowerCase();
  if (tierLower === 'professional') {
    return {
      subject: `Welcome to Professional, ${userName}! Here's everything you've unlocked`,
      html: professionalUpgradeEmailTemplate(userName, nextBillingDate),
    };
  }
  if (tierLower === 'business') {
    return {
      subject: `Welcome to Business, ${userName}! You've unlocked the full platform`,
      html: businessUpgradeEmailTemplate(userName, nextBillingDate),
    };
  }
  // Starter or fallback
  const tierName = tier.charAt(0).toUpperCase() + tier.slice(1);
  return {
    subject: `Your Invoicemonk ${tierName} plan is now active!`,
    html: starterUpgradeEmailTemplate(userName, nextBillingDate),
  };
}

async function sendUpgradeEmail(
  supabase: any,
  businessId: string,
  tier: string,
  periodEnd: string
) {
  const brevoApiKey = Deno.env.get("BREVO_API_KEY");
  if (!brevoApiKey) {
    console.log("BREVO_API_KEY not configured, skipping upgrade email");
    return;
  }

  try {
    // Find business owner
    const { data: ownerMember } = await supabase
      .from("business_members")
      .select("user_id")
      .eq("business_id", businessId)
      .eq("role", "owner")
      .maybeSingle();

    if (!ownerMember?.user_id) {
      console.log("No owner found for business:", businessId);
      return;
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("email, full_name")
      .eq("id", ownerMember.user_id)
      .maybeSingle();

    if (!profile?.email) {
      console.log("No email found for owner:", ownerMember.user_id);
      return;
    }

    const name = profile.full_name || "there";
    const nextBilling = new Date(periodEnd).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });

    const { subject, html } = getUpgradeEmailTemplate(name, tier, nextBilling);

    const sent = await sendBrevoEmail(
      brevoApiKey,
      profile.email,
      name,
      subject,
      html
    );

    console.log(sent ? "Upgrade email sent to:" : "Failed to send upgrade email to:", profile.email);
  } catch (err) {
    console.error("Error sending upgrade email:", err);
    captureException(err, { function_name: 'stripe-webhook' })
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
  if (!stripeKey) {
    console.error("Stripe secret key not configured");
    return new Response("Stripe not configured", { status: 500 });
  }

  const stripe = new Stripe(stripeKey, {
    apiVersion: "2023-10-16",
  });

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
  );

  try {
    const body = await req.text();
    const signature = req.headers.get("stripe-signature");

    let event: Stripe.Event;
    
    const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
    
    if (!webhookSecret) {
      console.error("CRITICAL: STRIPE_WEBHOOK_SECRET is not configured. Rejecting webhook.");
      return new Response(
        JSON.stringify({ error: "Webhook signature verification not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    
    if (!signature) {
      console.error("Missing stripe-signature header");
      return new Response(
        JSON.stringify({ error: "Missing stripe-signature header" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    
    try {
      // Use constructEventAsync for Deno's async SubtleCrypto
      event = await stripe.webhooks.constructEventAsync(body, signature, webhookSecret);
    } catch (err) {
      const diag = buildSignatureDiagnostics({
        functionName: 'stripe-webhook',
        secretEnvVar: 'STRIPE_WEBHOOK_SECRET',
        secret: webhookSecret,
        signatureHeader: signature,
        body,
        error: err,
      });
      logSignatureDiagnostics(diag);
      captureException(err, diag as unknown as Record<string, unknown>)
      return new Response(
        JSON.stringify({
          error: "Webhook signature verification failed",
          reason: "signature_mismatch",
          function_name: diag.function_name,
          event_id: diag.event_id,
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }


    console.log("Received webhook event:", event.type);

    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        console.log("Checkout session completed:", session.id);

        // === INVOICE PAYMENT via Stripe Checkout ===
        if (session.mode === "payment" && session.metadata?.type === "invoice_payment") {
          const invoiceId = session.metadata.invoice_id;
          const businessId = session.metadata.business_id;
          const verificationId = session.metadata.verification_id;
          const invoiceNumber = session.metadata.invoice_number;
          const providerReference = session.id;

          console.log("Processing invoice payment:", invoiceNumber, "session:", session.id);

          // Idempotency: check if already processed
          const { data: existingOp } = await supabase
            .from("online_payments")
            .select("id, status")
            .eq("provider_reference", providerReference)
            .maybeSingle();

          if (existingOp?.status === "completed") {
            console.log("Already processed Stripe invoice payment:", providerReference);
            break;
          }

          // Fetch invoice
          const { data: inv } = await supabase
            .from("invoices")
            .select("id, total_amount, amount_paid, currency, status, user_id, business_id, invoice_number")
            .eq("id", invoiceId)
            .maybeSingle();

          if (!inv || ["draft", "voided"].includes(inv.status)) {
            console.warn("Invoice not payable:", invoiceId, inv?.status);
            break;
          }

          // Currency mismatch check
          const paymentCurrency = (session.currency || "").toUpperCase();
          if (paymentCurrency && paymentCurrency !== inv.currency) {
            console.error(`Currency mismatch: payment=${paymentCurrency}, invoice=${inv.currency}`);
            if (existingOp) {
              await supabase.from("online_payments").update({ status: "failed" }).eq("id", existingOp.id);
            }
            break;
          }

          const amountPaid = (session.amount_total || 0) / 100;
          const remainingBalance = inv.total_amount - (inv.amount_paid || 0);
          const effectiveAmount = Math.min(amountPaid, remainingBalance);

          if (effectiveAmount <= 0) {
            console.log("Invoice already fully paid:", invoiceId);
            if (existingOp) {
              await supabase.from("online_payments").update({ status: "completed", completed_at: new Date().toISOString() }).eq("id", existingOp.id);
            }
            break;
          }

          // Update online_payments
          if (existingOp) {
            await supabase.from("online_payments").update({
              status: "completed",
              completed_at: new Date().toISOString(),
              provider_metadata: { session_id: session.id, payment_intent: session.payment_intent },
            }).eq("id", existingOp.id);
          } else {
            await supabase.from("online_payments").insert({
              invoice_id: inv.id,
              business_id: inv.business_id,
              provider: "stripe",
              provider_reference: providerReference,
              provider_session_id: session.id,
              amount: effectiveAmount,
              currency: inv.currency,
              status: "completed",
              completed_at: new Date().toISOString(),
              provider_metadata: { session_id: session.id, payment_intent: session.payment_intent },
            });
          }

          // Record payment
          const paymentDate = new Date().toISOString().split("T")[0];
          const { data: paymentRecord } = await supabase
            .from("payments")
            .insert({
              invoice_id: inv.id,
              amount: effectiveAmount,
              payment_method: "stripe_online",
              payment_reference: `Stripe: ${session.id}`,
              payment_date: paymentDate,
              notes: "Online payment via Stripe",
              recorded_by: inv.user_id,
            })
            .select("id")
            .single();

          // Update invoice
          const newAmountPaid = (inv.amount_paid || 0) + effectiveAmount;
          const isFullyPaid = newAmountPaid >= inv.total_amount;
          const newStatus = isFullyPaid ? "paid" : inv.status;

          await supabase
            .from("invoices")
            .update({ amount_paid: newAmountPaid, status: newStatus })
            .eq("id", inv.id);

          // Create receipt
          if (paymentRecord?.id) {
            try {
              await supabase.rpc("create_receipt_from_payment", { _payment_id: paymentRecord.id });
            } catch (receiptErr) {
              console.error("Receipt creation failed:", receiptErr);
              captureException(receiptErr, { function_name: 'stripe-webhook' })
            }
          }

          // Notification
          try {
            let formattedAmount: string;
            try {
              formattedAmount = new Intl.NumberFormat("en", { style: "currency", currency: inv.currency }).format(effectiveAmount);
            } catch {
              formattedAmount = `${inv.currency} ${effectiveAmount}`;
            }
            await supabase.from("notifications").insert({
              user_id: inv.user_id,
              business_id: inv.business_id,
              type: "ONLINE_PAYMENT_RECEIVED",
              title: "Online Payment Received",
              message: `Payment of ${formattedAmount} received via Stripe for invoice ${inv.invoice_number}. ${isFullyPaid ? "Invoice is now fully paid!" : ""}`,
              entity_type: "invoice",
              entity_id: inv.id,
            });
          } catch (notifErr) {
            console.error("Notification error:", notifErr);
            captureException(notifErr, { function_name: 'stripe-webhook' })
          }

          // Audit log
          await supabase.rpc("log_audit_event", {
            _event_type: "PAYMENT_RECORDED",
            _entity_type: "payment",
            _entity_id: paymentRecord?.id,
            _user_id: inv.user_id,
            _business_id: inv.business_id,
            _new_state: { status: newStatus, amount_paid: newAmountPaid },
            _metadata: {
              provider: "stripe",
              provider_reference: providerReference,
              invoice_id: inv.id,
              invoice_number: inv.invoice_number,
              fully_paid: isFullyPaid,
              online_payment: true,
            },
          });

          console.log(`Stripe invoice payment processed: ${effectiveAmount} ${inv.currency} for ${inv.invoice_number}`);

          // Post-payment fraud flagging: check if payer email matches business contact email
          try {
            const payerEmail = (session.customer_details?.email || '').toLowerCase().trim()
            if (payerEmail && businessId) {
              const { data: biz } = await supabase
                .from('businesses')
                .select('contact_email')
                .eq('id', businessId)
                .maybeSingle()

              if (biz?.contact_email && biz.contact_email.toLowerCase().trim() === payerEmail) {
                await supabase.from('fraud_flags').insert({
                  business_id: businessId,
                  invoice_id: inv.id,
                  reason: 'PAYER_EMAIL_MATCHES_BUSINESS',
                  severity: 'high',
                  metadata: { payer_email: payerEmail, business_email: biz.contact_email, invoice_number: inv.invoice_number, provider: 'stripe' },
                })

                await supabase.rpc('log_audit_event', {
                  _event_type: 'PAYMENT_FLAGGED',
                  _entity_type: 'online_payment',
                  _entity_id: inv.id,
                  _business_id: businessId,
                  _metadata: { reason: 'PAYER_EMAIL_MATCHES_BUSINESS', payer_email: payerEmail },
                })

                console.log(`Fraud flag: payer email matches business email for invoice ${inv.invoice_number}`)
              }
            }
          } catch (flagErr) {
            console.error('Fraud flagging error:', flagErr)
          }

          break;
        }

        if (session.mode === "subscription" && session.subscription) {
          const subscriptionId = typeof session.subscription === "string" 
            ? session.subscription 
            : session.subscription.id;

          const subscription = await stripe.subscriptions.retrieve(subscriptionId, {
            expand: ["latest_invoice.payment_intent"],
          });

          // IDEMPOTENCY GUARD #1: ignore replayed/stale checkout events whose
          // referenced Stripe subscription is no longer live (e.g. the customer
          // was refunded and the sub was cancelled before the webhook arrived
          // or was redelivered later).
          if (subscription.status !== "active" && subscription.status !== "trialing") {
            console.log(
              `[idempotency] Skipping checkout.session.completed for ${subscriptionId}: ` +
              `Stripe status is "${subscription.status}", not active/trialing. ` +
              `Refusing to overwrite DB row with a dead subscription.`
            );
            break;
          }

          // PAYMENT GUARD: even when Stripe reports the subscription as "active",
          // the initial invoice may not have been paid (async/3DS/retry). Only
          // grant the upgrade after we've confirmed actual payment.
          // Trialing subs with no amount due are exempt.
          const latestInvoice: any = (subscription as any).latest_invoice;
          const invoiceStatus: string | undefined = latestInvoice?.status;
          const piStatus: string | undefined = latestInvoice?.payment_intent?.status;
          const amountDue: number = latestInvoice?.amount_due ?? 0;
          const paymentConfirmed = invoiceStatus === "paid" || piStatus === "succeeded";

          if (!paymentConfirmed) {
            console.warn(
              `[payment-guard] Refusing to upgrade ${subscriptionId}: invoice.status=${invoiceStatus}, ` +
              `payment_intent.status=${piStatus}, amount_due=${amountDue}. Stripe will re-emit when paid.`
            );
            break;
          }

          // DUPLICATE-SUB GUARD: if this customer already has another live
          // subscription on the same price (typical double-click or webhook
          // race), cancel the newly-created one and skip DB updates. The
          // customer keeps the existing sub and won't be charged twice going
          // forward. The already-paid initial invoice becomes credit that
          // support can apply via trial_end / balance transaction.
          try {
            const incomingPriceId = subscription.items?.data?.[0]?.price?.id;
            const siblings = await stripe.subscriptions.list({
              customer: session.customer as string,
              status: "all",
              limit: 20,
            });
            const livePeer = siblings.data.find((s) =>
              s.id !== subscription.id &&
              (s.status === "active" || s.status === "trialing") &&
              s.items?.data?.[0]?.price?.id === incomingPriceId
            );
            if (livePeer) {
              console.warn(
                `[duplicate-guard] Customer ${session.customer} already has live sub ${livePeer.id} ` +
                `on price ${incomingPriceId}. Cancelling newly-created duplicate ${subscription.id}.`
              );
              try {
                await stripe.subscriptions.update(subscription.id, {
                  metadata: {
                    cancellation_reason: `duplicate_of_${livePeer.id}`,
                    handled_by: "stripe-webhook_duplicate_guard",
                  },
                });
                await stripe.subscriptions.cancel(subscription.id, {
                  invoice_now: false,
                  prorate: false,
                });
              } catch (cancelErr) {
                console.error("[duplicate-guard] cancel failed:", (cancelErr as Error).message);
                captureException(cancelErr, { function_name: 'stripe-webhook' });
              }
              try {
                await supabase.rpc("log_audit_event", {
                  _event_type: "SUBSCRIPTION_CHANGED",
                  _entity_type: "subscription",
                  _metadata: {
                    source: "stripe-webhook",
                    action: "duplicate_subscription_cancelled",
                    kept: livePeer.id,
                    cancelled: subscription.id,
                    customer: session.customer,
                    price: incomingPriceId,
                  },
                });
              } catch (_) { /* ignore */ }
              break;
            }
          } catch (guardErr) {
            console.error("[duplicate-guard] lookup failed:", (guardErr as Error).message);
            // Fail-open — better to process than to lose a legit upgrade.
          }


          const userId = session.metadata?.user_id || subscription.metadata?.user_id;
          const businessId = session.metadata?.business_id || subscription.metadata?.business_id;
          const tier = session.metadata?.tier || subscription.metadata?.tier || "professional";
          const pricingRegion = subscription.metadata?.pricing_region;
          const billingCurrency = subscription.metadata?.billing_currency;
          const periodEnd = new Date(subscription.current_period_end * 1000).toISOString();

          if (!businessId) {
            console.log("No business_id in metadata - checking for an existing workspace or saving a user-level subscription");
            if (userId) {
              const { data: userBusiness, error: userBusinessError } = await supabase
                .from("business_members")
                .select("business_id, businesses(is_default)")
                .eq("user_id", userId)
                .limit(10);

              if (userBusinessError) throw userBusinessError;
              
              const defaultBusiness = userBusiness?.find((m: any) => m.businesses?.is_default) || userBusiness?.[0];
              if (defaultBusiness) {
                const { data: existingStripeSub, error: stripeSubLookupError } = await supabase
                  .from("subscriptions")
                  .select("id, business_id")
                  .eq("stripe_subscription_id", subscriptionId)
                  .maybeSingle();

                if (stripeSubLookupError) throw stripeSubLookupError;

                let subscriptionBusinessId = defaultBusiness.business_id;
                if (existingStripeSub) {
                  subscriptionBusinessId = existingStripeSub.business_id || defaultBusiness.business_id;
                  const { error: linkError } = await supabase
                    .from("subscriptions")
                    .update({
                      business_id: subscriptionBusinessId,
                      user_id: userId,
                      tier,
                      status: "active",
                      stripe_customer_id: session.customer as string,
                      stripe_subscription_id: subscriptionId,
                      current_period_start: new Date(subscription.current_period_start * 1000).toISOString(),
                      current_period_end: periodEnd,
                      pricing_region: pricingRegion,
                      billing_currency: billingCurrency,
                      updated_at: new Date().toISOString(),
                    })
                    .eq("id", existingStripeSub.id);

                  if (linkError) throw linkError;

                  if (!existingStripeSub.business_id) {
                    const { error: starterError } = await supabase
                      .from("subscriptions")
                      .update({ status: "cancelled", updated_at: new Date().toISOString() })
                      .eq("business_id", subscriptionBusinessId)
                      .eq("tier", "starter")
                      .is("stripe_subscription_id", null)
                      .neq("id", existingStripeSub.id);

                    if (starterError) throw starterError;
                  }
                } else {
                  await updateSubscriptionByBusiness(supabase, subscription, subscriptionBusinessId, tier, pricingRegion, billingCurrency, session.customer as string, userId);
                }

                await sendUpgradeEmail(supabase, subscriptionBusinessId, tier, periodEnd);
              } else {
                const { data: existingUserSub, error: lookupError } = await supabase
                  .from("subscriptions")
                  .select("id, business_id")
                  .eq("stripe_subscription_id", subscriptionId)
                  .maybeSingle();

                if (lookupError) throw lookupError;

                const userSubscriptionData = {
                  business_id: existingUserSub?.business_id ?? null,
                  user_id: userId,
                  tier,
                  status: "active",
                  stripe_customer_id: session.customer as string,
                  stripe_subscription_id: subscriptionId,
                  current_period_start: new Date(subscription.current_period_start * 1000).toISOString(),
                  current_period_end: periodEnd,
                  pricing_region: pricingRegion,
                  billing_currency: billingCurrency,
                  updated_at: new Date().toISOString(),
                };

                const { error: persistError } = existingUserSub
                  ? await supabase.from("subscriptions").update(userSubscriptionData).eq("id", existingUserSub.id)
                  : await supabase.from("subscriptions").insert(userSubscriptionData);

                if (persistError) throw persistError;
                console.log("Saved paid subscription for user before workspace creation:", userId);
              }

              const { error: profileError } = await supabase
                .from("profiles")
                .update({
                  intended_tier: null,
                  intended_billing_period: null,
                  intended_tier_set_at: null,
                  failed_checkout_attempts: 0,
                  has_selected_plan: true,
                })
                .eq("id", userId);

              if (profileError) throw profileError;
            } else {
              console.error("Cannot persist pre-workspace subscription: checkout metadata has no user_id");
            }
            break;
          }

          // Resolve the business owner's user_id to populate on the subscription
          let resolvedUserId = userId;
          if (!resolvedUserId) {
            const { data: ownerMember } = await supabase
              .from("business_members")
              .select("user_id")
              .eq("business_id", businessId)
              .eq("role", "owner")
              .maybeSingle();
            resolvedUserId = ownerMember?.user_id || null;
          }

          // Check if business has existing subscription
          const { data: existingSub } = await supabase
            .from("subscriptions")
            .select("id, stripe_subscription_id")
            .eq("business_id", businessId)
            .maybeSingle();

          // IDEMPOTENCY GUARD #2: if we're about to repoint to a *different*
          // Stripe sub than the one we already track, verify the existing one
          // is actually dead in Stripe before clobbering it. Otherwise a
          // replayed checkout for an old sub could overwrite a live one.
          if (
            existingSub &&
            existingSub.stripe_subscription_id &&
            existingSub.stripe_subscription_id !== subscriptionId
          ) {
            try {
              const existingStripe = await stripe.subscriptions.retrieve(existingSub.stripe_subscription_id);
              if (existingStripe.status === "active" || existingStripe.status === "trialing") {
                console.log(
                  `[idempotency] Refusing to overwrite live sub ${existingSub.stripe_subscription_id} ` +
                  `(Stripe status="${existingStripe.status}") with incoming ${subscriptionId}.`
                );
                break;
              }
              console.log(
                `[idempotency] Existing tracked sub ${existingSub.stripe_subscription_id} is "${existingStripe.status}" in Stripe — safe to repoint to ${subscriptionId}.`
              );
            } catch (lookupErr) {
              console.log(
                `[idempotency] Existing sub ${existingSub.stripe_subscription_id} not retrievable from Stripe — proceeding with repoint.`,
                (lookupErr as Error).message
              );
            }
          }

          if (existingSub) {
            await supabase
              .from("subscriptions")
              .update({
                tier,
                status: "active",
                user_id: resolvedUserId,
                stripe_customer_id: session.customer as string,
                stripe_subscription_id: subscriptionId,
                current_period_start: new Date(subscription.current_period_start * 1000).toISOString(),
                current_period_end: periodEnd,
                pricing_region: pricingRegion,
                billing_currency: billingCurrency,
                updated_at: new Date().toISOString(),
              })
              .eq("id", existingSub.id);

            console.log("Updated subscription for business:", businessId, "user_id:", resolvedUserId);
          } else {
            await supabase
              .from("subscriptions")
              .insert({
                business_id: businessId,
                user_id: resolvedUserId,
                tier,
                status: "active",
                stripe_customer_id: session.customer as string,
                stripe_subscription_id: subscriptionId,
                current_period_start: new Date(subscription.current_period_start * 1000).toISOString(),
                current_period_end: periodEnd,
                pricing_region: pricingRegion,
                billing_currency: billingCurrency,
              });

            console.log("Created subscription for business:", businessId, "user_id:", resolvedUserId);
          }

          // Send upgrade confirmation email
          await sendUpgradeEmail(supabase, businessId, tier, periodEnd);

          // Clear paid intent + reset failed checkout counter on success.
          if (resolvedUserId) {
            await supabase
              .from("profiles")
              .update({
                intended_tier: null,
                intended_billing_period: null,
                intended_tier_set_at: null,
                failed_checkout_attempts: 0,
                has_selected_plan: true,
              })
              .eq("id", resolvedUserId);
          }

          // Log audit event
          await supabase.rpc("log_audit_event", {
            _event_type: "SUBSCRIPTION_CHANGED",
            _entity_type: "subscription",
            _user_id: userId,
            _business_id: businessId,
            _metadata: { tier, action: "upgraded", stripe_subscription_id: subscriptionId },
          });

          // Post-payment: cancel any *other* live subs on the same customer
          // that have a conflicting currency. Doing this here (after payment
          // is confirmed) avoids stranding the customer if checkout had failed.
          try {
            const customerSubs = await stripe.subscriptions.list({
              customer: session.customer as string,
              status: "active",
              limit: 10,
            });
            const newCurrency = (subscription.currency || "").toLowerCase();
            for (const other of customerSubs.data) {
              if (other.id === subscriptionId) continue;
              const otherCurrency = (other.currency || "").toLowerCase();
              if (otherCurrency && newCurrency && otherCurrency !== newCurrency) {
                console.log(`[post-payment] Cancelling conflicting-currency sub ${other.id} (${otherCurrency}) on customer ${session.customer}`);
                await stripe.subscriptions.cancel(other.id, { prorate: false });
              }
            }
          } catch (cleanupErr) {
            console.error("Post-payment currency cleanup error:", cleanupErr);
            captureException(cleanupErr, { function_name: 'stripe-webhook' });
          }
        }
        break;
      }

      case "customer.subscription.updated": {
        const subscription = event.data.object as Stripe.Subscription;
        console.log("Subscription updated:", subscription.id);

        const businessId = subscription.metadata?.business_id;
        const userId = subscription.metadata?.user_id;
        
        if (businessId) {
          await doUpdateSubscriptionByBusiness(supabase, subscription, businessId);
        } else if (userId) {
          const { data: sub } = await supabase
            .from("subscriptions")
            .select("business_id")
            .eq("stripe_subscription_id", subscription.id)
            .maybeSingle();

          if (sub?.business_id) {
            await doUpdateSubscriptionByBusiness(supabase, subscription, sub.business_id);
          } else {
            await doUpdateSubscription(supabase, subscription, userId);
          }
        } else {
          const { data: sub } = await supabase
            .from("subscriptions")
            .select("business_id, user_id")
            .eq("stripe_subscription_id", subscription.id)
            .maybeSingle();

          if (sub?.business_id) {
            await doUpdateSubscriptionByBusiness(supabase, subscription, sub.business_id);
          } else if (sub?.user_id) {
            await doUpdateSubscription(supabase, subscription, sub.user_id);
          }
        }
        break;
      }

      case "customer.subscription.deleted": {
        const subscription = event.data.object as Stripe.Subscription;
        const customerId = typeof subscription.customer === "string" ? subscription.customer : null;
        console.log(`[sub.deleted] incoming=${subscription.id} customer=${customerId}`);

        // Decision logging helper — every deletion event now leaves a trail,
        // whatever the outcome.
        const logDeletion = async (
          businessId: string | null,
          outcome:
            | "ignored_untracked"
            | "ignored_duplicate"
            | "repointed"
            | "blocked_by_paid_through"
            | "downgraded_terminal"
            | "error",
          meta: Record<string, unknown>,
        ) => {
          console.log(`[sub.deleted] outcome=${outcome} ${JSON.stringify(meta)}`);
          try {
            await supabase.rpc("log_audit_event", {
              _event_type: "SUBSCRIPTION_CHANGED",
              _entity_type: "subscription",
              _business_id: businessId,
              _metadata: {
                source: "stripe-webhook",
                event: "customer.subscription.deleted",
                incoming_stripe_subscription_id: subscription.id,
                stripe_customer_id: customerId,
                outcome,
                ...meta,
              },
            });
          } catch (e) {
            console.error("[sub.deleted] audit write failed:", (e as Error).message);
          }
        };

        // FAIL CLOSED: only the local row that actually tracks THIS Stripe
        // subscription may be cancelled. The old customer-ID fallback let a
        // late deletion event for an unrelated/duplicate subscription clobber
        // a live paying customer's row (Rico, 1 Sep 2026).
        const { data: cancelledSub, error: lookupErr } = await supabase
          .from("subscriptions")
          .select("id, business_id, tier, status, paid_through, stripe_customer_id, stripe_subscription_id")
          .eq("stripe_subscription_id", subscription.id)
          .maybeSingle();

        if (lookupErr) {
          console.error("[sub.deleted] lookup failed:", lookupErr.message);
          await logDeletion(null, "error", { stage: "lookup", message: lookupErr.message });
          break;
        }

        // Gather the facts the decision needs, then let the pure helper decide.
        let customerHasOtherRows = false;
        let customerRowBusinessId: string | null = null;
        if (!cancelledSub && customerId) {
          const { data: customerRows } = await supabase
            .from("subscriptions")
            .select("id, business_id, stripe_subscription_id, tier, status")
            .eq("stripe_customer_id", customerId);
          if (customerRows && customerRows.length > 0) {
            customerHasOtherRows = true;
            customerRowBusinessId = customerRows[0].business_id ?? null;
          }
        }

        let siblings: SiblingSub[] | null = [];
        let siblingLookupFailed = false;
        if (cancelledSub?.stripe_customer_id) {
          try {
            const list = await stripe.subscriptions.list({
              customer: cancelledSub.stripe_customer_id,
              status: "all",
              limit: 20,
            });
            siblings = list.data.map((s) => ({
              id: s.id,
              status: s.status,
              current_period_start: (s as any).current_period_start ?? null,
              current_period_end: (s as any).current_period_end ?? null,
            }));
          } catch (siblingErr) {
            console.error("[sub.deleted] sibling lookup failed:", (siblingErr as Error).message);
            captureException(siblingErr, { function_name: "stripe-webhook", stage: "sub.deleted.siblings" });
            siblings = null;
            siblingLookupFailed = true;
          }
        }

        const decision = decideDeletionOutcome({
          incomingSubscriptionId: subscription.id,
          trackedRow: cancelledSub as any,
          customerHasOtherRows,
          siblings,
          siblingLookupFailed,
        });

        if (decision.outcome === "ignored_untracked" || decision.outcome === "ignored_duplicate") {
          await logDeletion(customerRowBusinessId, decision.outcome, { reason: decision.reason });
          break;
        }

        if (decision.outcome === "blocked_by_paid_through") {
          await logDeletion(cancelledSub!.business_id, "blocked_by_paid_through", {
            subscription_row_id: cancelledSub!.id,
            paid_through: cancelledSub!.paid_through,
          });
          break;
        }

        if (decision.outcome === "error") {
          // Never downgrade on an inconclusive Stripe lookup.
          await logDeletion(cancelledSub!.business_id, "error", {
            stage: "sibling_lookup",
            reason: decision.reason,
            action: "left_entitlement_untouched",
          });
          break;
        }

        if (decision.outcome === "repointed" && decision.repointTo) {
          const liveSibling = decision.repointTo;
          const patch: Record<string, unknown> = {
            stripe_subscription_id: liveSibling.id,
            status: liveSibling.status === "past_due" ? "past_due" : "active",
            cancelled_at: null,
            updated_at: new Date().toISOString(),
          };
          const ps = safeISODate(liveSibling.current_period_start ?? undefined);
          const pe = safeISODate(liveSibling.current_period_end ?? undefined);
          if (ps) patch.current_period_start = ps;
          if (pe) patch.current_period_end = pe;

          const { error: repointErr } = await supabase
            .from("subscriptions")
            .update(patch)
            .eq("id", cancelledSub!.id);

          if (repointErr) {
            await logDeletion(cancelledSub!.business_id, "error", {
              stage: "repoint",
              message: repointErr.message,
            });
          } else {
            await logDeletion(cancelledSub!.business_id, "repointed", {
              subscription_row_id: cancelledSub!.id,
              new_stripe_subscription_id: liveSibling.id,
              sibling_status: liveSibling.status,
            });
          }
          break;
        }


        // Terminal: this exact subscription ended, no live replacement, no
        // prepaid coverage.
        const previousTier = cancelledSub.tier;
        const { error } = await supabase
          .from("subscriptions")
          .update({
            tier: "starter",
            status: "cancelled",
            cancelled_at: new Date().toISOString(),
            stripe_subscription_id: null,
            updated_at: new Date().toISOString(),
          })
          .eq("id", cancelledSub.id);

        if (error) {
          console.error("Error updating cancelled subscription:", error);
          await logDeletion(cancelledSub.business_id, "error", {
            stage: "downgrade",
            message: error.message,
          });
          break;
        }

        // Void any pending/locked commissions tied to this subscription
        const { data: voidedComms, error: voidErr } = await supabase
          .from("commissions")
          .update({ status: "voided" as const })
          .eq("subscription_id", cancelledSub.id)
          .in("status", ["pending", "locked"])
          .select("id");
        if (voidErr) console.error("Error voiding commissions:", voidErr);

        await logDeletion(cancelledSub.business_id, "downgraded_terminal", {
          subscription_row_id: cancelledSub.id,
          previous_tier: previousTier,
          voided_commissions: voidedComms?.length ?? 0,
        });

        // Tell admins whenever a paying customer loses access.
        if (previousTier && previousTier !== "starter" && previousTier !== "starter_paid") {
          try {
            const { data: biz } = await supabase
              .from("businesses")
              .select("name")
              .eq("id", cancelledSub.business_id)
              .maybeSingle();
            await supabase.rpc("notify_admin_paid_downgrade", {
              _subscription_id: cancelledSub.id,
              _business_name: biz?.name ?? null,
              _previous_tier: previousTier,
              _reason: `Stripe subscription ${subscription.id} ended with no live replacement and no prepaid coverage`,
            });

          } catch (notifyErr) {
            console.error("[sub.deleted] admin notify failed:", (notifyErr as Error).message);
          }
        }
        break;
      }


      case "invoice.payment_action_required":
      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice;
        console.log("Payment failed for invoice:", invoice.id);

        if (invoice.subscription) {
          const subscriptionId = typeof invoice.subscription === "string"
            ? invoice.subscription
            : invoice.subscription.id;

          const { data: subData } = await supabase
            .from("subscriptions")
            .select("id, business_id, businesses(name)")
            .eq("stripe_subscription_id", subscriptionId)
            .maybeSingle();

          await supabase
            .from("subscriptions")
            .update({
              status: "past_due",
              updated_at: new Date().toISOString(),
            })
            .eq("stripe_subscription_id", subscriptionId);

          if (subData?.id) {
            const businessName = (subData.businesses as any)?.name || 'Unknown business';
            await supabase.rpc('notify_admin_payment_failed', {
              _subscription_id: subData.id,
              _business_name: businessName
            });
            console.log("Admin notification created for payment failure");
          }
        }
        break;
      }

      case "invoice.paid": {
        const invoice = event.data.object as Stripe.Invoice;
        console.log("Invoice paid:", invoice.id);

        if (invoice.subscription) {
          const subscriptionId = typeof invoice.subscription === "string"
            ? invoice.subscription
            : invoice.subscription.id;

          // Persist advanced billing period on every successful renewal so the
          // local row doesn't rot when customer.subscription.updated is delayed
          // or dropped (which hides the subscription from the app UI).
          const patch: Record<string, unknown> = {
            status: "active",
            updated_at: new Date().toISOString(),
          };
          try {
            const liveSub = await stripe.subscriptions.retrieve(subscriptionId);
            const ps = safeISODate(liveSub.current_period_start);
            const pe = safeISODate(liveSub.current_period_end);
            if (ps) patch.current_period_start = ps;
            if (pe) patch.current_period_end = pe;
          } catch (retrieveErr) {
            console.error("Failed to retrieve subscription for period sync:", (retrieveErr as Error).message);
            captureException(retrieveErr, { function_name: 'stripe-webhook', stage: 'invoice.paid.retrieve' });
          }

          await supabase
            .from("subscriptions")
            .update(patch)
            .eq("stripe_subscription_id", subscriptionId);

          // --- REFERRAL COMMISSION LOGIC ---
          try {
            const { data: subRecord } = await supabase
              .from("subscriptions")
              .select("id, business_id, tier, billing_currency")
              .eq("stripe_subscription_id", subscriptionId)
              .maybeSingle();

            if (subRecord?.business_id) {
              const { data: ownerMember } = await supabase
                .from("business_members")
                .select("user_id")
                .eq("business_id", subRecord.business_id)
                .eq("role", "owner")
                .maybeSingle();

              if (ownerMember?.user_id) {
                const { data: referral } = await supabase
                  .from("referrals")
                  .select("id, partner_id, commission_business_id, is_self_referral")
                  .eq("referred_user_id", ownerMember.user_id)
                  .maybeSingle();

                if (referral && !referral.is_self_referral) {
                  if (!referral.commission_business_id) {
                    await supabase
                      .from("referrals")
                      .update({ commission_business_id: subRecord.business_id })
                      .eq("id", referral.id);
                    referral.commission_business_id = subRecord.business_id;
                    console.log("Locked commission_business_id:", subRecord.business_id);
                  }

                  if (referral.commission_business_id === subRecord.business_id) {
                    const { data: partner } = await supabase
                      .from("referral_partners")
                      .select("id, commission_rate, status")
                      .eq("id", referral.partner_id)
                      .maybeSingle();

                    if (partner && partner.status === "active") {
                      const grossAmount = (invoice.amount_paid || 0) / 100;
                      const commissionRate = Number(partner.commission_rate);
                      const commissionAmount = Math.round(grossAmount * commissionRate * 100) / 100;
                      const currency = subRecord.billing_currency || invoice.currency?.toUpperCase() || "USD";

                      const { data: existingComm } = await supabase
                        .from("commissions")
                        .select("id")
                        .eq("billing_event_id", invoice.id)
                        .maybeSingle();

                      if (!existingComm) {
                        const { data: newComm } = await supabase.from("commissions").insert({
                          partner_id: partner.id,
                          referral_id: referral.id,
                          subscription_id: subRecord.id,
                          billing_event_id: invoice.id,
                          gross_amount: grossAmount,
                          commission_rate: commissionRate,
                          commission_amount: commissionAmount,
                          currency: currency,
                        }).select("id").single();

                        console.log("Commission created:", commissionAmount, currency, "for partner:", partner.id);

                        // Notify the partner about the new commission
                        const { data: partnerProfile } = await supabase
                          .from("referral_partners")
                          .select("user_id")
                          .eq("id", partner.id)
                          .single();

                        if (partnerProfile?.user_id) {
                          await supabase.from("notifications").insert({
                            user_id: partnerProfile.user_id,
                            type: "partner",
                            title: "Commission Earned!",
                            message: `You earned a commission of ${commissionAmount.toFixed(2)} ${currency} from a referral payment.`,
                            entity_type: "commission",
                            entity_id: newComm?.id || null,
                          });
                        }
                      }
                    }
                  }
                }
              }
            }
          } catch (commErr) {
            console.error("Commission processing error:", commErr);
            captureException(commErr, { function_name: 'stripe-webhook' })
          }
        }
        break;
      }

      case "charge.refunded": {
        const charge = event.data.object as any;
        console.log("Charge refunded:", charge.id);

        // Find subscription via the charge's invoice
        if (charge.invoice) {
          const stripeInvoice = await stripe.invoices.retrieve(
            typeof charge.invoice === "string" ? charge.invoice : charge.invoice.id
          );

          if (stripeInvoice.subscription) {
            const subId = typeof stripeInvoice.subscription === "string"
              ? stripeInvoice.subscription
              : stripeInvoice.subscription.id;

            const { data: subRecord } = await supabase
              .from("subscriptions")
              .select("id, status, cancelled_at")
              .eq("stripe_subscription_id", subId)
              .maybeSingle();

            if (subRecord?.id) {
              // Void commissions linked to this billing event
              const { data: voidedComms, error: voidErr } = await supabase
                .from("commissions")
                .update({ status: "voided" as const })
                .eq("billing_event_id", stripeInvoice.id)
                .in("status", ["pending", "locked"])
                .select("id");

              if (voidErr) {
                console.error("Error voiding commissions on refund:", voidErr);
              } else {
                console.log(`Voided ${voidedComms?.length || 0} commissions for refunded charge`);
              }

              // Sync subscription status from Stripe — a refund can accompany a
              // cancellation; if Stripe shows the sub is canceled, mirror it locally
              // so revenue snapshots stop counting it. If Stripe still shows live,
              // do NOT cancel locally (one-off invoice refund only).
              try {
                const liveSub = await stripe.subscriptions.retrieve(subId);
                if (
                  (liveSub.status === "canceled" || liveSub.status === "incomplete_expired") &&
                  subRecord.status !== "cancelled"
                ) {
                  const cancelledAt = liveSub.canceled_at
                    ? new Date(liveSub.canceled_at * 1000).toISOString()
                    : new Date().toISOString();
                  const { error: syncErr } = await supabase
                    .from("subscriptions")
                    .update({
                      status: "cancelled",
                      cancelled_at: cancelledAt,
                    })
                    .eq("id", subRecord.id);
                  if (syncErr) {
                    console.error("Error syncing cancelled status from Stripe:", syncErr);
                  } else {
                    console.log(`Synced subscription ${subRecord.id} to cancelled (Stripe status: ${liveSub.status})`);
                  }
                } else {
                  console.log(`Refund processed but subscription still live in Stripe (status: ${liveSub.status}); not cancelling locally`);
                }
              } catch (syncErr) {
                console.error("Error fetching live Stripe subscription for refund sync:", syncErr);
                captureException(syncErr, { function_name: 'stripe-webhook' });
              }

              // Audit log
              await supabase.rpc("log_audit_event", {
                _event_type: "COMMISSION_VOIDED",
                _entity_type: "commission",
                _user_id: null,
                _metadata: {
                  reason: "charge_refunded",
                  charge_id: charge.id,
                  invoice_id: stripeInvoice.id,
                  voided_count: voidedComms?.length || 0,
                },
              });
            }
          }
        }
        break;
      }

      default:
        console.log("Unhandled event type:", event.type);
    }

    return new Response(JSON.stringify({ received: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    console.error("Webhook error:", error);
    captureException(error, { function_name: 'stripe-webhook' })
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: message }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      }
    );
  }
});

const TIER_ORDER: Record<string, number> = { starter: 0, starter_paid: 1, professional: 2, business: 3 };

async function doUpdateSubscription(
  supabase: any,
  subscription: Stripe.Subscription,
  userId: string
) {
  const metadataTier = subscription.metadata?.tier || "professional";

  // Check current DB tier to prevent downgrading manual upgrades
  const { data: currentSub } = await supabase
    .from("subscriptions")
    .select("tier")
    .eq("user_id", userId)
    .maybeSingle();

  const dbTier = currentSub?.tier || "starter";
  const tier = (TIER_ORDER[dbTier] ?? 0) > (TIER_ORDER[metadataTier] ?? 0) ? dbTier : metadataTier;

  if (tier !== metadataTier) {
    console.log("Tier-downgrade protection: keeping DB tier", dbTier, "instead of metadata tier", metadataTier);
  }

  const status = subscription.status === "active" ? "active" 
    : subscription.status === "past_due" ? "past_due"
    : subscription.status === "canceled" ? "cancelled"
    : subscription.status === "trialing" ? "trialing"
    : "active";

  const updateData: Record<string, any> = { tier, status, updated_at: new Date().toISOString() };
  const periodStart = safeISODate(subscription.current_period_start);
  const periodEnd = safeISODate(subscription.current_period_end);
  if (periodStart) updateData.current_period_start = periodStart;
  if (periodEnd) updateData.current_period_end = periodEnd;

  await supabase
    .from("subscriptions")
    .update(updateData)
    .eq("user_id", userId);

  console.log("Updated subscription for user:", userId, "tier:", tier, "status:", status);
}

async function doUpdateSubscriptionByBusiness(
  supabase: any,
  subscription: Stripe.Subscription,
  businessId: string
) {
  const metadataTier = subscription.metadata?.tier || "professional";

  // Check current DB tier and tracked Stripe sub
  const { data: currentSub } = await supabase
    .from("subscriptions")
    .select("tier, stripe_subscription_id, paid_through")
    .eq("business_id", businessId)
    .maybeSingle();

  // IDEMPOTENCY GUARD: don't let a stale/redelivered customer.subscription.updated
  // event for an old Stripe sub mutate a row that's tracking a different (live) sub.
  if (
    currentSub?.stripe_subscription_id &&
    currentSub.stripe_subscription_id !== subscription.id
  ) {
    console.log(
      `[idempotency] Ignoring customer.subscription.updated for ${subscription.id} ` +
      `because business ${businessId} now tracks ${currentSub.stripe_subscription_id}.`
    );
    return;
  }

  const dbTier = currentSub?.tier || "starter";
  const stripeStatus = subscription.status;
  const hasPrepaidCoverage = !!currentSub?.paid_through &&
    new Date(currentSub.paid_through).getTime() > Date.now();

  // Map Stripe status -> our local status, and decide whether to keep tier
  // or revert to starter. We treat past_due as a grace period (keep tier).
  // unpaid / incomplete / incomplete_expired / canceled all mean the customer
  // is not paying — revert tier to starter so paid features are revoked,
  // UNLESS durable prepaid coverage is still valid.
  let status: string;
  let tier: string;
  if (stripeStatus === "active") {
    status = "active";
    tier = (TIER_ORDER[dbTier] ?? 0) > (TIER_ORDER[metadataTier] ?? 0) ? dbTier : metadataTier;
  } else if (stripeStatus === "trialing") {
    status = "trialing";
    tier = (TIER_ORDER[dbTier] ?? 0) > (TIER_ORDER[metadataTier] ?? 0) ? dbTier : metadataTier;
  } else if (stripeStatus === "past_due") {
    status = "past_due";
    tier = dbTier; // keep tier during retry grace period
  } else if (hasPrepaidCoverage) {
    // Paid in advance — keep entitlement no matter what Stripe says.
    status = "active";
    tier = dbTier;
    console.log(
      `[entitlement] Stripe status="${stripeStatus}" for sub ${subscription.id} but business ${businessId} ` +
      `is paid through ${currentSub?.paid_through} — keeping tier ${dbTier}.`
    );
  } else {
    // unpaid | incomplete | incomplete_expired | canceled | paused
    status = stripeStatus === "canceled" ? "cancelled" : "past_due";
    tier = "starter";
    console.log(
      `[entitlement] Stripe status="${stripeStatus}" for sub ${subscription.id} — reverting business ${businessId} to starter.`
    );
  }


  if (tier !== metadataTier) {
    console.log("Tier-protection applied: keeping/forcing tier", tier, "(metadata wanted", metadataTier + ")");
  }

  const updateData2: Record<string, any> = { tier, status, updated_at: new Date().toISOString() };
  const ps2 = safeISODate(subscription.current_period_start);
  const pe2 = safeISODate(subscription.current_period_end);
  if (ps2) updateData2.current_period_start = ps2;
  if (pe2) updateData2.current_period_end = pe2;
  if (status === "cancelled") {
    updateData2.cancelled_at = subscription.canceled_at
      ? new Date(subscription.canceled_at * 1000).toISOString()
      : new Date().toISOString();
  }

  await supabase
    .from("subscriptions")
    .update(updateData2)
    .eq("business_id", businessId);

  // Audit trail so future incidents are reconstructable
  await supabase.rpc("log_audit_event", {
    _event_type: "SUBSCRIPTION_CHANGED",
    _entity_type: "subscription",
    _business_id: businessId,
    _metadata: {
      action: "stripe_subscription_updated",
      stripe_subscription_id: subscription.id,
      stripe_status: subscription.status,
      tier,
      status,
    },
  });

  // Alert admins whenever a paying customer loses paid features.
  if (tier === "starter" && dbTier !== "starter" && dbTier !== "starter_paid") {
    try {
      const { data: bizRow } = await supabase
        .from("businesses").select("name").eq("id", businessId).maybeSingle();
      const { data: subRow } = await supabase
        .from("subscriptions").select("id").eq("business_id", businessId).maybeSingle();
      await supabase.rpc("notify_admin_paid_downgrade", {
        _subscription_id: subRow?.id ?? null,
        _business_name: bizRow?.name ?? null,
        _previous_tier: dbTier,
        _reason: `Stripe status "${stripeStatus}" on subscription ${subscription.id}`,
      });
    } catch (notifyErr) {
      console.error("[entitlement] admin notify failed:", (notifyErr as Error).message);
    }
  }



  console.log("Updated subscription for business:", businessId, "tier:", tier, "status:", status);
}

async function updateSubscriptionByBusiness(
  supabase: any,
  subscription: Stripe.Subscription,
  businessId: string,
  tier: string,
  pricingRegion: string | undefined,
  billingCurrency: string | undefined,
  stripeCustomerId: string,
  userId?: string,
) {
  const { data: existingSub } = await supabase
    .from("subscriptions")
    .select("id")
    .eq("business_id", businessId)
    .maybeSingle();

  if (existingSub) {
    const upd: Record<string, any> = {
      tier, status: "active", stripe_customer_id: stripeCustomerId,
      stripe_subscription_id: subscription.id,
      pricing_region: pricingRegion, billing_currency: billingCurrency,
      updated_at: new Date().toISOString(),
    };
    if (userId) upd.user_id = userId;
    const ps3 = safeISODate(subscription.current_period_start);
    const pe3 = safeISODate(subscription.current_period_end);
    if (ps3) upd.current_period_start = ps3;
    if (pe3) upd.current_period_end = pe3;

    await supabase.from("subscriptions").update(upd).eq("id", existingSub.id);
  } else {
    const ins: Record<string, any> = {
      business_id: businessId, tier, status: "active",
      stripe_customer_id: stripeCustomerId, stripe_subscription_id: subscription.id,
      pricing_region: pricingRegion, billing_currency: billingCurrency,
    };
    if (userId) ins.user_id = userId;
    const ps4 = safeISODate(subscription.current_period_start);
    const pe4 = safeISODate(subscription.current_period_end);
    if (ps4) ins.current_period_start = ps4;
    if (pe4) ins.current_period_end = pe4;

    await supabase.from("subscriptions").insert(ins);
  }
  console.log("Updated subscription for business:", businessId);
}
