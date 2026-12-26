export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      accounting_preferences: {
        Row: {
          account_id: string
          account_type: string
          created_at: string
          default_accounting_period: string
          id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          account_type: string
          created_at?: string
          default_accounting_period?: string
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          account_id?: string
          account_type?: string
          created_at?: string
          default_accounting_period?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_discovery_prompts: {
        Row: {
          assistant: string | null
          created_at: string
          email: string | null
          id: string
          prompt: string
          source: string | null
        }
        ComputedFields: never
        Insert: {
          assistant?: string | null
          created_at?: string
          email?: string | null
          id?: string
          prompt: string
          source?: string | null
        }
        Update: {
          assistant?: string | null
          created_at?: string
          email?: string | null
          id?: string
          prompt?: string
          source?: string | null
        }
        Relationships: []
      }
      audit_logs: {
        Row: {
          actor_id: string | null
          actor_role: string | null
          business_id: string | null
          entity_id: string | null
          entity_type: string
          event_hash: string | null
          event_type: Database["public"]["Enums"]["audit_event_type"]
          id: string
          metadata: Json | null
          new_state: Json | null
          previous_state: Json | null
          source_ip: unknown
          timestamp_utc: string
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          actor_role?: string | null
          business_id?: string | null
          entity_id?: string | null
          entity_type: string
          event_hash?: string | null
          event_type: Database["public"]["Enums"]["audit_event_type"]
          id?: string
          metadata?: Json | null
          new_state?: Json | null
          previous_state?: Json | null
          source_ip?: unknown
          timestamp_utc?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          actor_id?: string | null
          actor_role?: string | null
          business_id?: string | null
          entity_id?: string | null
          entity_type?: string
          event_hash?: string | null
          event_type?: Database["public"]["Enums"]["audit_event_type"]
          id?: string
          metadata?: Json | null
          new_state?: Json | null
          previous_state?: Json | null
          source_ip?: unknown
          timestamp_utc?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      business_compliance_analytics: {
        Row: {
          artifact_count: number
          avg_score: number
          blocked_count: number
          business_id: string
          id: string
          last_updated: string
          period: string
          total_invoices: number
          warning_count: number
        }
        ComputedFields: never
        Insert: {
          artifact_count?: number
          avg_score?: number
          blocked_count?: number
          business_id: string
          id?: string
          last_updated?: string
          period?: string
          total_invoices?: number
          warning_count?: number
        }
        Update: {
          artifact_count?: number
          avg_score?: number
          blocked_count?: number
          business_id?: string
          id?: string
          last_updated?: string
          period?: string
          total_invoices?: number
          warning_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "business_compliance_analytics_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      business_members: {
        Row: {
          accepted_at: string | null
          business_id: string
          created_at: string
          id: string
          invited_at: string | null
          invited_by: string | null
          role: Database["public"]["Enums"]["business_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          business_id: string
          created_at?: string
          id?: string
          invited_at?: string | null
          invited_by?: string | null
          role?: Database["public"]["Enums"]["business_role"]
          user_id: string
        }
        Update: {
          accepted_at?: string | null
          business_id?: string
          created_at?: string
          id?: string
          invited_at?: string | null
          invited_by?: string | null
          role?: Database["public"]["Enums"]["business_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_members_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      business_sensitive_data: {
        Row: {
          business_id: string
          cac_number: string | null
          created_at: string
          flag_reason: string | null
          government_id_type: string | null
          government_id_value: string | null
          paystack_subaccount_code: string | null
          stripe_connect_account_id: string | null
          tax_id: string | null
          updated_at: string
          vat_registration_number: string | null
        }
        ComputedFields: never
        Insert: {
          business_id: string
          cac_number?: string | null
          created_at?: string
          flag_reason?: string | null
          government_id_type?: string | null
          government_id_value?: string | null
          paystack_subaccount_code?: string | null
          stripe_connect_account_id?: string | null
          tax_id?: string | null
          updated_at?: string
          vat_registration_number?: string | null
        }
        Update: {
          business_id?: string
          cac_number?: string | null
          created_at?: string
          flag_reason?: string | null
          government_id_type?: string | null
          government_id_value?: string | null
          paystack_subaccount_code?: string | null
          stripe_connect_account_id?: string | null
          tax_id?: string | null
          updated_at?: string
          vat_registration_number?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "business_sensitive_data_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      businesses: {
        Row: {
          address: Json | null
          allowed_currencies: string[] | null
          brand_color: string | null
          business_identity_level: string | null
          business_type: string | null
          compliance_status: string | null
          contact_email: string | null
          contact_phone: string | null
          created_at: string
          created_by: string | null
          currency_locked: boolean | null
          currency_locked_at: string | null
          default_currency: string | null
          document_verification_status: string
          entity_type: string
          id: string
          invoice_number_digits: number
          invoice_prefix: string | null
          is_default: boolean | null
          is_flagged: boolean
          is_government_id_verified: boolean
          is_vat_registered: boolean | null
          jurisdiction: string | null
          legal_name: string | null
          logo_url: string | null
          name: string
          next_invoice_number: number | null
          next_receipt_number: number
          onboarding_step: string | null
          online_payments_enabled: boolean
          paystack_subaccount_status: string
          registration_status: string | null
          regulator_code: string | null
          rejection_reason: string | null
          stripe_connect_status: string
          updated_at: string
          verification_notes: string | null
          verification_source: string
          verification_status: string
          verification_submitted_at: string | null
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          address?: Json | null
          allowed_currencies?: string[] | null
          brand_color?: string | null
          business_identity_level?: string | null
          business_type?: string | null
          compliance_status?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          created_by?: string | null
          currency_locked?: boolean | null
          currency_locked_at?: string | null
          default_currency?: string | null
          document_verification_status?: string
          entity_type?: string
          id?: string
          invoice_number_digits?: number
          invoice_prefix?: string | null
          is_default?: boolean | null
          is_flagged?: boolean
          is_government_id_verified?: boolean
          is_vat_registered?: boolean | null
          jurisdiction?: string | null
          legal_name?: string | null
          logo_url?: string | null
          name: string
          next_invoice_number?: number | null
          next_receipt_number?: number
          onboarding_step?: string | null
          online_payments_enabled?: boolean
          paystack_subaccount_status?: string
          registration_status?: string | null
          regulator_code?: string | null
          rejection_reason?: string | null
          stripe_connect_status?: string
          updated_at?: string
          verification_notes?: string | null
          verification_source?: string
          verification_status?: string
          verification_submitted_at?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          address?: Json | null
          allowed_currencies?: string[] | null
          brand_color?: string | null
          business_identity_level?: string | null
          business_type?: string | null
          compliance_status?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          created_by?: string | null
          currency_locked?: boolean | null
          currency_locked_at?: string | null
          default_currency?: string | null
          document_verification_status?: string
          entity_type?: string
          id?: string
          invoice_number_digits?: number
          invoice_prefix?: string | null
          is_default?: boolean | null
          is_flagged?: boolean
          is_government_id_verified?: boolean
          is_vat_registered?: boolean | null
          jurisdiction?: string | null
          legal_name?: string | null
          logo_url?: string | null
          name?: string
          next_invoice_number?: number | null
          next_receipt_number?: number
          onboarding_step?: string | null
          online_payments_enabled?: boolean
          paystack_subaccount_status?: string
          registration_status?: string | null
          regulator_code?: string | null
          rejection_reason?: string | null
          stripe_connect_status?: string
          updated_at?: string
          verification_notes?: string | null
          verification_source?: string
          verification_status?: string
          verification_submitted_at?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: []
      }
      churn_feedback: {
        Row: {
          created_at: string
          details: string | null
          id: string
          new_tier: string
          previous_tier: string
          reason: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: string | null
          id?: string
          new_tier: string
          previous_tier: string
          reason: string
          user_id: string
        }
        Update: {
          created_at?: string
          details?: string | null
          id?: string
          new_tier?: string
          previous_tier?: string
          reason?: string
          user_id?: string
        }
        Relationships: []
      }
      clients: {
        Row: {
          address: Json | null
          business_id: string | null
          cac_number: string | null
          client_type: string | null
          contact_person: string | null
          created_at: string
          email: string | null
          id: string
          name: string
          notes: string | null
          phone: string | null
          tax_id: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          address?: Json | null
          business_id?: string | null
          cac_number?: string | null
          client_type?: string | null
          contact_person?: string | null
          created_at?: string
          email?: string | null
          id?: string
          name: string
          notes?: string | null
          phone?: string | null
          tax_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          address?: Json | null
          business_id?: string | null
          cac_number?: string | null
          client_type?: string | null
          contact_person?: string | null
          created_at?: string
          email?: string | null
          id?: string
          name?: string
          notes?: string | null
          phone?: string | null
          tax_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "clients_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      commissions: {
        Row: {
          billing_event_id: string
          commission_amount: number
          commission_rate: number
          created_at: string
          currency: string
          gross_amount: number
          id: string
          locked_at: string | null
          paid_at: string | null
          partner_id: string
          payout_batch_id: string | null
          referral_id: string
          status: Database["public"]["Enums"]["commission_status"]
          subscription_id: string
        }
        ComputedFields: never
        Insert: {
          billing_event_id: string
          commission_amount: number
          commission_rate: number
          created_at?: string
          currency: string
          gross_amount: number
          id?: string
          locked_at?: string | null
          paid_at?: string | null
          partner_id: string
          payout_batch_id?: string | null
          referral_id: string
          status?: Database["public"]["Enums"]["commission_status"]
          subscription_id: string
        }
        Update: {
          billing_event_id?: string
          commission_amount?: number
          commission_rate?: number
          created_at?: string
          currency?: string
          gross_amount?: number
          id?: string
          locked_at?: string | null
          paid_at?: string | null
          partner_id?: string
          payout_batch_id?: string | null
          referral_id?: string
          status?: Database["public"]["Enums"]["commission_status"]
          subscription_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "commissions_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "referral_partners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commissions_payout_batch_id_fkey"
            columns: ["payout_batch_id"]
            isOneToOne: false
            referencedRelation: "payout_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commissions_referral_id_fkey"
            columns: ["referral_id"]
            isOneToOne: false
            referencedRelation: "referrals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commissions_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      compliance_artifacts: {
        Row: {
          artifact_data: NonNullable<Json>
          artifact_hash: string
          artifact_type: string
          business_id: string
          created_by: string | null
          generated_at: string
          id: string
          invoice_id: string
          schema_version: string | null
          xml_content: string | null
          xml_generated_at: string | null
          xml_hash: string | null
        }
        ComputedFields: never
        Insert: {
          artifact_data: NonNullable<Json>
          artifact_hash: string
          artifact_type: string
          business_id: string
          created_by?: string | null
          generated_at?: string
          id?: string
          invoice_id: string
          schema_version?: string | null
          xml_content?: string | null
          xml_generated_at?: string | null
          xml_hash?: string | null
        }
        Update: {
          artifact_data?: NonNullable<Json>
          artifact_hash?: string
          artifact_type?: string
          business_id?: string
          created_by?: string | null
          generated_at?: string
          id?: string
          invoice_id?: string
          schema_version?: string | null
          xml_content?: string | null
          xml_generated_at?: string | null
          xml_hash?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "compliance_artifacts_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compliance_artifacts_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      compliance_risks: {
        Row: {
          business_id: string | null
          created_at: string
          details: Json | null
          id: string
          invoice_id: string
          resolved: boolean
          risk_severity: string
          risk_type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          business_id?: string | null
          created_at?: string
          details?: Json | null
          id?: string
          invoice_id: string
          resolved?: boolean
          risk_severity: string
          risk_type: string
          user_id: string
        }
        Update: {
          business_id?: string | null
          created_at?: string
          details?: Json | null
          id?: string
          invoice_id?: string
          resolved?: boolean
          risk_severity?: string
          risk_type?: string
          user_id?: string
        }
        Relationships: []
      }
      compliance_system_policy: {
        Row: {
          id: boolean
          require_rules_for_jurisdiction: boolean
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          require_rules_for_jurisdiction?: boolean
        }
        Update: {
          id?: boolean
          require_rules_for_jurisdiction?: boolean
        }
        Relationships: []
      }
      compliance_validation_rules: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          jurisdiction: string
          rule_definition: NonNullable<Json>
          rule_key: string
          rule_type: string
          severity: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          jurisdiction: string
          rule_definition?: NonNullable<Json>
          rule_key: string
          rule_type: string
          severity: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          jurisdiction?: string
          rule_definition?: NonNullable<Json>
          rule_key?: string
          rule_type?: string
          severity?: string
        }
        Relationships: []
      }
      contact_messages: {
        Row: {
          created_at: string | null
          email: string
          first_name: string
          id: string
          last_name: string
          message: string
          status: string | null
          subject: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          email: string
          first_name: string
          id?: string
          last_name: string
          message: string
          status?: string | null
          subject: string
        }
        Update: {
          created_at?: string | null
          email?: string
          first_name?: string
          id?: string
          last_name?: string
          message?: string
          status?: string | null
          subject?: string
        }
        Relationships: []
      }
      conversion_events: {
        Row: {
          created_at: string
          cta_variant: string | null
          event_type: string
          extra: Json | null
          id: string
          magnet: string | null
          page_url: string | null
          pillar_id: string | null
          placement: string | null
          session_id: string | null
          slug: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          cta_variant?: string | null
          event_type: string
          extra?: Json | null
          id?: string
          magnet?: string | null
          page_url?: string | null
          pillar_id?: string | null
          placement?: string | null
          session_id?: string | null
          slug?: string | null
        }
        Update: {
          created_at?: string
          cta_variant?: string | null
          event_type?: string
          extra?: Json | null
          id?: string
          magnet?: string | null
          page_url?: string | null
          pillar_id?: string | null
          placement?: string | null
          session_id?: string | null
          slug?: string | null
        }
        Relationships: []
      }
      credit_notes: {
        Row: {
          amount: number
          business_id: string | null
          created_at: string
          credit_note_hash: string | null
          credit_note_number: string
          currency: string | null
          currency_account_id: string | null
          exchange_rate_to_primary: number | null
          id: string
          issued_at: string
          issued_by: string | null
          original_invoice_id: string
          reason: string
          retention_locked_until: string | null
          user_id: string | null
          verification_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          business_id?: string | null
          created_at?: string
          credit_note_hash?: string | null
          credit_note_number: string
          currency?: string | null
          currency_account_id?: string | null
          exchange_rate_to_primary?: number | null
          id?: string
          issued_at?: string
          issued_by?: string | null
          original_invoice_id: string
          reason: string
          retention_locked_until?: string | null
          user_id?: string | null
          verification_id?: string | null
        }
        Update: {
          amount?: number
          business_id?: string | null
          created_at?: string
          credit_note_hash?: string | null
          credit_note_number?: string
          currency?: string | null
          currency_account_id?: string | null
          exchange_rate_to_primary?: number | null
          id?: string
          issued_at?: string
          issued_by?: string | null
          original_invoice_id?: string
          reason?: string
          retention_locked_until?: string | null
          user_id?: string | null
          verification_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "credit_notes_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "credit_notes_currency_account_id_fkey"
            columns: ["currency_account_id"]
            isOneToOne: false
            referencedRelation: "currency_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "credit_notes_original_invoice_id_fkey"
            columns: ["original_invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      currency_accounts: {
        Row: {
          business_id: string
          created_at: string
          currency: string
          id: string
          is_default: boolean
          name: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          currency: string
          id?: string
          is_default?: boolean
          name?: string | null
          updated_at?: string
        }
        Update: {
          business_id?: string
          created_at?: string
          currency?: string
          id?: string
          is_default?: boolean
          name?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "currency_accounts_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      disposable_email_domains: {
        Row: {
          domain: string
        }
        ComputedFields: never
        Insert: {
          domain: string
        }
        Update: {
          domain?: string
        }
        Relationships: []
      }
      expense_inbox_items: {
        Row: {
          approved_expense_id: string | null
          business_id: string
          confidence: number | null
          created_at: string
          extracted_data: Json | null
          file_name: string
          file_size: number | null
          file_type: string | null
          handwriting_detected: boolean
          id: string
          reviewed_at: string | null
          reviewed_by: string | null
          scan_error: string | null
          status: Database["public"]["Enums"]["expense_inbox_status"]
          storage_path: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          approved_expense_id?: string | null
          business_id: string
          confidence?: number | null
          created_at?: string
          extracted_data?: Json | null
          file_name: string
          file_size?: number | null
          file_type?: string | null
          handwriting_detected?: boolean
          id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          scan_error?: string | null
          status?: Database["public"]["Enums"]["expense_inbox_status"]
          storage_path: string
          updated_at?: string
          user_id: string
        }
        Update: {
          approved_expense_id?: string | null
          business_id?: string
          confidence?: number | null
          created_at?: string
          extracted_data?: Json | null
          file_name?: string
          file_size?: number | null
          file_type?: string | null
          handwriting_detected?: boolean
          id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          scan_error?: string | null
          status?: Database["public"]["Enums"]["expense_inbox_status"]
          storage_path?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      expenses: {
        Row: {
          amount: number
          business_id: string | null
          category: string
          created_at: string
          currency: string
          currency_account_id: string | null
          description: string | null
          exchange_rate_to_primary: number | null
          expense_date: string
          id: string
          notes: string | null
          primary_currency: string | null
          product_service_id: string | null
          receipt_url: string | null
          tax_amount: number
          tax_rate: number | null
          updated_at: string
          user_id: string
          vendor: string | null
          vendor_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          business_id?: string | null
          category: string
          created_at?: string
          currency?: string
          currency_account_id?: string | null
          description?: string | null
          exchange_rate_to_primary?: number | null
          expense_date?: string
          id?: string
          notes?: string | null
          primary_currency?: string | null
          product_service_id?: string | null
          receipt_url?: string | null
          tax_amount?: number
          tax_rate?: number | null
          updated_at?: string
          user_id: string
          vendor?: string | null
          vendor_id?: string | null
        }
        Update: {
          amount?: number
          business_id?: string | null
          category?: string
          created_at?: string
          currency?: string
          currency_account_id?: string | null
          description?: string | null
          exchange_rate_to_primary?: number | null
          expense_date?: string
          id?: string
          notes?: string | null
          primary_currency?: string | null
          product_service_id?: string | null
          receipt_url?: string | null
          tax_amount?: number
          tax_rate?: number | null
          updated_at?: string
          user_id?: string
          vendor?: string | null
          vendor_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "expenses_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_currency_account_id_fkey"
            columns: ["currency_account_id"]
            isOneToOne: false
            referencedRelation: "currency_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_product_service_id_fkey"
            columns: ["product_service_id"]
            isOneToOne: false
            referencedRelation: "products_services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      export_manifests: {
        Row: {
          actor_email: string
          actor_id: string
          actor_role: string | null
          business_id: string | null
          export_type: string
          file_path: string | null
          file_url: string | null
          format: string
          id: string
          integrity_hash: string
          record_count: number
          scope: NonNullable<Json>
          source_ip: unknown
          timestamp_utc: string | null
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          actor_email: string
          actor_id: string
          actor_role?: string | null
          business_id?: string | null
          export_type: string
          file_path?: string | null
          file_url?: string | null
          format: string
          id?: string
          integrity_hash: string
          record_count: number
          scope: NonNullable<Json>
          source_ip?: unknown
          timestamp_utc?: string | null
          user_agent?: string | null
        }
        Update: {
          actor_email?: string
          actor_id?: string
          actor_role?: string | null
          business_id?: string | null
          export_type?: string
          file_path?: string | null
          file_url?: string | null
          format?: string
          id?: string
          integrity_hash?: string
          record_count?: number
          scope?: NonNullable<Json>
          source_ip?: unknown
          timestamp_utc?: string | null
          user_agent?: string | null
        }
        Relationships: []
      }
      fraud_flags: {
        Row: {
          business_id: string
          created_at: string
          id: string
          invoice_id: string | null
          metadata: NonNullable<Json>
          reason: string
          resolved: boolean
          resolved_at: string | null
          resolved_by: string | null
          severity: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          id?: string
          invoice_id?: string | null
          metadata?: NonNullable<Json>
          reason: string
          resolved?: boolean
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string
          user_id?: string | null
        }
        Update: {
          business_id?: string
          created_at?: string
          id?: string
          invoice_id?: string | null
          metadata?: NonNullable<Json>
          reason?: string
          resolved?: boolean
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fraud_flags_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fraud_flags_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_items: {
        Row: {
          amount: number
          created_at: string
          description: string
          discount_percent: number
          id: string
          invoice_id: string
          product_service_id: string | null
          quantity: number
          sort_order: number
          tax_amount: number
          tax_label: string | null
          tax_rate: number
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          description: string
          discount_percent?: number
          id?: string
          invoice_id: string
          product_service_id?: string | null
          quantity?: number
          sort_order?: number
          tax_amount?: number
          tax_label?: string | null
          tax_rate?: number
          unit_price: number
        }
        Update: {
          amount?: number
          created_at?: string
          description?: string
          discount_percent?: number
          id?: string
          invoice_id?: string
          product_service_id?: string | null
          quantity?: number
          sort_order?: number
          tax_amount?: number
          tax_label?: string | null
          tax_rate?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "invoice_items_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_items_product_service_id_fkey"
            columns: ["product_service_id"]
            isOneToOne: false
            referencedRelation: "products_services"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_templates: {
        Row: {
          created_at: string | null
          created_by: string | null
          description: string | null
          id: string
          is_active: boolean | null
          layout: NonNullable<Json>
          name: string
          preview_url: string | null
          sort_order: number | null
          styles: Json | null
          supports_branding: boolean | null
          tier_required: Database["public"]["Enums"]["subscription_tier"]
          updated_at: string | null
          watermark_required: boolean | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          layout?: NonNullable<Json>
          name: string
          preview_url?: string | null
          sort_order?: number | null
          styles?: Json | null
          supports_branding?: boolean | null
          tier_required?: Database["public"]["Enums"]["subscription_tier"]
          updated_at?: string | null
          watermark_required?: boolean | null
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          layout?: NonNullable<Json>
          name?: string
          preview_url?: string | null
          sort_order?: number | null
          styles?: Json | null
          supports_branding?: boolean | null
          tier_required?: Database["public"]["Enums"]["subscription_tier"]
          updated_at?: string | null
          watermark_required?: boolean | null
        }
        Relationships: []
      }
      invoice_chaser_settings: {
        Row: {
          business_id: string
          created_at: string
          enabled: boolean
          steps: Json | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          enabled?: boolean
          steps?: Json | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          business_id?: string
          created_at?: string
          enabled?: boolean
          steps?: Json | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invoice_chaser_settings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_reminders: {
        Row: {
          business_id: string | null
          created_at: string
          days_offset: number | null
          error: string | null
          id: string
          invoice_id: string
          kind: string
          provider_message_id: string | null
          provider_status: number | null
          recipient_email: string | null
          sent_by: string | null
          status: string
          step_index: number | null
          subject: string | null
          tone: string | null
        }
        ComputedFields: never
        Insert: {
          business_id?: string | null
          created_at?: string
          days_offset?: number | null
          error?: string | null
          id?: string
          invoice_id: string
          kind: string
          provider_message_id?: string | null
          provider_status?: number | null
          recipient_email?: string | null
          sent_by?: string | null
          status: string
          step_index?: number | null
          subject?: string | null
          tone?: string | null
        }
        Update: {
          business_id?: string | null
          created_at?: string
          days_offset?: number | null
          error?: string | null
          id?: string
          invoice_id?: string
          kind?: string
          provider_message_id?: string | null
          provider_status?: number | null
          recipient_email?: string | null
          sent_by?: string | null
          status?: string
          step_index?: number | null
          subject?: string | null
          tone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invoice_reminders_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_reminders_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          amount_paid: number
          business_id: string | null
          client_id: string
          compliance_hash: string | null
          compliance_result: Json | null
          created_at: string
          currency: string
          currency_account_id: string | null
          currency_locked_at: string | null
          deposit_percent: number | null
          discount_amount: number
          due_date: string | null
          exchange_rate_snapshot: Json | null
          exchange_rate_to_primary: number | null
          id: string
          invoice_hash: string | null
          invoice_number: string
          is_reverse_charge: boolean
          issue_date: string | null
          issued_at: string | null
          issued_by: string | null
          issuer_snapshot: Json | null
          kind: Database["public"]["Enums"]["invoice_kind"]
          last_reminder_sent_at: string | null
          notes: string | null
          parent_invoice_id: string | null
          payment_method_id: string | null
          payment_method_snapshot: Json | null
          recipient_snapshot: Json | null
          regulatory_status: string
          reminder_count: number
          retention_locked_until: string | null
          status: Database["public"]["Enums"]["invoice_status"]
          subtotal: number
          summary: string | null
          tax_amount: number
          tax_schema_id: string | null
          tax_schema_snapshot: Json | null
          tax_schema_version: string | null
          template_id: string | null
          template_snapshot: Json | null
          terms: string | null
          total_amount: number
          trust_score: number | null
          updated_at: string
          user_id: string | null
          verification_id: string | null
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        ComputedFields: never
        Insert: {
          amount_paid?: number
          business_id?: string | null
          client_id: string
          compliance_hash?: string | null
          compliance_result?: Json | null
          created_at?: string
          currency?: string
          currency_account_id?: string | null
          currency_locked_at?: string | null
          deposit_percent?: number | null
          discount_amount?: number
          due_date?: string | null
          exchange_rate_snapshot?: Json | null
          exchange_rate_to_primary?: number | null
          id?: string
          invoice_hash?: string | null
          invoice_number: string
          is_reverse_charge?: boolean
          issue_date?: string | null
          issued_at?: string | null
          issued_by?: string | null
          issuer_snapshot?: Json | null
          kind?: Database["public"]["Enums"]["invoice_kind"]
          last_reminder_sent_at?: string | null
          notes?: string | null
          parent_invoice_id?: string | null
          payment_method_id?: string | null
          payment_method_snapshot?: Json | null
          recipient_snapshot?: Json | null
          regulatory_status?: string
          reminder_count?: number
          retention_locked_until?: string | null
          status?: Database["public"]["Enums"]["invoice_status"]
          subtotal?: number
          summary?: string | null
          tax_amount?: number
          tax_schema_id?: string | null
          tax_schema_snapshot?: Json | null
          tax_schema_version?: string | null
          template_id?: string | null
          template_snapshot?: Json | null
          terms?: string | null
          total_amount?: number
          trust_score?: number | null
          updated_at?: string
          user_id?: string | null
          verification_id?: string | null
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          amount_paid?: number
          business_id?: string | null
          client_id?: string
          compliance_hash?: string | null
          compliance_result?: Json | null
          created_at?: string
          currency?: string
          currency_account_id?: string | null
          currency_locked_at?: string | null
          deposit_percent?: number | null
          discount_amount?: number
          due_date?: string | null
          exchange_rate_snapshot?: Json | null
          exchange_rate_to_primary?: number | null
          id?: string
          invoice_hash?: string | null
          invoice_number?: string
          is_reverse_charge?: boolean
          issue_date?: string | null
          issued_at?: string | null
          issued_by?: string | null
          issuer_snapshot?: Json | null
          kind?: Database["public"]["Enums"]["invoice_kind"]
          last_reminder_sent_at?: string | null
          notes?: string | null
          parent_invoice_id?: string | null
          payment_method_id?: string | null
          payment_method_snapshot?: Json | null
          recipient_snapshot?: Json | null
          regulatory_status?: string
          reminder_count?: number
          retention_locked_until?: string | null
          status?: Database["public"]["Enums"]["invoice_status"]
          subtotal?: number
          summary?: string | null
          tax_amount?: number
          tax_schema_id?: string | null
          tax_schema_snapshot?: Json | null
          tax_schema_version?: string | null
          template_id?: string | null
          template_snapshot?: Json | null
          terms?: string | null
          total_amount?: number
          trust_score?: number | null
          updated_at?: string
          user_id?: string | null
          verification_id?: string | null
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invoices_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_currency_account_id_fkey"
            columns: ["currency_account_id"]
            isOneToOne: false
            referencedRelation: "currency_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_parent_invoice_id_fkey"
            columns: ["parent_invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_payment_method_id_fkey"
            columns: ["payment_method_id"]
            isOneToOne: false
            referencedRelation: "payment_methods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_tax_schema_id_fkey"
            columns: ["tax_schema_id"]
            isOneToOne: false
            referencedRelation: "tax_schemas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "invoice_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      lifecycle_campaign_config: {
        Row: {
          cooldown_days: number
          id: boolean
          product_campaigns_enabled: boolean
          research_campaigns_enabled: boolean
          test_mode: boolean
          test_recipients: string[]
          updated_at: string
          updated_by: string | null
          upgrade_campaigns_enabled: boolean
        }
        ComputedFields: never
        Insert: {
          cooldown_days?: number
          id?: boolean
          product_campaigns_enabled?: boolean
          research_campaigns_enabled?: boolean
          test_mode?: boolean
          test_recipients?: string[]
          updated_at?: string
          updated_by?: string | null
          upgrade_campaigns_enabled?: boolean
        }
        Update: {
          cooldown_days?: number
          id?: boolean
          product_campaigns_enabled?: boolean
          research_campaigns_enabled?: boolean
          test_mode?: boolean
          test_recipients?: string[]
          updated_at?: string
          updated_by?: string | null
          upgrade_campaigns_enabled?: boolean
        }
        Relationships: []
      }
      lifecycle_email_deliveries: {
        Row: {
          campaign_key: string
          created_at: string
          delivery_status: string
          eligible: boolean
          id: string
          metadata: NonNullable<Json>
          product_area: string | null
          recipient_email: string
          suppression_reason: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          campaign_key: string
          created_at?: string
          delivery_status: string
          eligible?: boolean
          id?: string
          metadata?: NonNullable<Json>
          product_area?: string | null
          recipient_email: string
          suppression_reason?: string | null
          user_id: string
        }
        Update: {
          campaign_key?: string
          created_at?: string
          delivery_status?: string
          eligible?: boolean
          id?: string
          metadata?: NonNullable<Json>
          product_area?: string | null
          recipient_email?: string
          suppression_reason?: string | null
          user_id?: string
        }
        Relationships: []
      }
      lifecycle_events: {
        Row: {
          business_id: string | null
          created_at: string
          event_type: string
          id: string
          metadata: Json | null
          product_area: string | null
          source: string
          stage: string | null
          user_id: string
          workflow: string | null
        }
        ComputedFields: never
        Insert: {
          business_id?: string | null
          created_at?: string
          event_type: string
          id?: string
          metadata?: Json | null
          product_area?: string | null
          source?: string
          stage?: string | null
          user_id: string
          workflow?: string | null
        }
        Update: {
          business_id?: string | null
          created_at?: string
          event_type?: string
          id?: string
          metadata?: Json | null
          product_area?: string | null
          source?: string
          stage?: string | null
          user_id?: string
          workflow?: string | null
        }
        Relationships: []
      }
      notifications: {
        Row: {
          business_id: string | null
          created_at: string
          entity_id: string | null
          entity_type: string | null
          id: string
          is_read: boolean
          message: string
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          business_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          is_read?: boolean
          message: string
          title: string
          type: string
          user_id: string
        }
        Update: {
          business_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          is_read?: boolean
          message?: string
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      reminder_pauses: {
        Row: {
          business_id: string
          client_id: string | null
          created_at: string
          id: string
          invoice_id: string | null
          paused_by: string | null
        }
        ComputedFields: never
        Insert: {
          business_id: string
          client_id?: string | null
          created_at?: string
          id?: string
          invoice_id?: string | null
          paused_by?: string | null
        }
        Update: {
          business_id?: string
          client_id?: string | null
          created_at?: string
          id?: string
          invoice_id?: string | null
          paused_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reminder_pauses_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reminder_pauses_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reminder_pauses_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      online_payments: {
        Row: {
          amount: number
          business_id: string
          completed_at: string | null
          created_at: string
          currency: string
          id: string
          invoice_id: string
          provider: string
          provider_metadata: Json | null
          provider_reference: string | null
          provider_session_id: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          business_id: string
          completed_at?: string | null
          created_at?: string
          currency: string
          id?: string
          invoice_id: string
          provider: string
          provider_metadata?: Json | null
          provider_reference?: string | null
          provider_session_id?: string | null
          status?: string
        }
        Update: {
          amount?: number
          business_id?: string
          completed_at?: string | null
          created_at?: string
          currency?: string
          id?: string
          invoice_id?: string
          provider?: string
          provider_metadata?: Json | null
          provider_reference?: string | null
          provider_session_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "online_payments_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "online_payments_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      partner_applications: {
        Row: {
          created_at: string
          email: string
          id: string
          motivation: string | null
          name: string
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          motivation?: string | null
          name: string
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          motivation?: string | null
          name?: string
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      payment_methods: {
        Row: {
          business_id: string
          created_at: string
          currency_account_id: string
          display_name: string
          id: string
          instructions: NonNullable<Json>
          is_default: boolean
          provider_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          currency_account_id: string
          display_name: string
          id?: string
          instructions?: NonNullable<Json>
          is_default?: boolean
          provider_type: string
          updated_at?: string
        }
        Update: {
          business_id?: string
          created_at?: string
          currency_account_id?: string
          display_name?: string
          id?: string
          instructions?: NonNullable<Json>
          is_default?: boolean
          provider_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_methods_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_methods_currency_account_id_fkey"
            columns: ["currency_account_id"]
            isOneToOne: false
            referencedRelation: "currency_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_proofs: {
        Row: {
          business_id: string
          created_at: string
          file_name: string
          file_type: string | null
          file_url: string
          id: string
          invoice_id: string
          payment_id: string
          uploaded_by: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          file_name: string
          file_type?: string | null
          file_url: string
          id?: string
          invoice_id: string
          payment_id: string
          uploaded_by: string
        }
        Update: {
          business_id?: string
          created_at?: string
          file_name?: string
          file_type?: string | null
          file_url?: string
          id?: string
          invoice_id?: string
          payment_id?: string
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_proofs_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_proofs_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_proofs_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          created_at: string
          currency_account_id: string | null
          id: string
          invoice_id: string
          notes: string | null
          payment_date: string
          payment_method: string | null
          payment_reference: string | null
          recorded_by: string | null
          retention_locked_until: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          currency_account_id?: string | null
          id?: string
          invoice_id: string
          notes?: string | null
          payment_date?: string
          payment_method?: string | null
          payment_reference?: string | null
          recorded_by?: string | null
          retention_locked_until?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          currency_account_id?: string | null
          id?: string
          invoice_id?: string
          notes?: string | null
          payment_date?: string
          payment_method?: string | null
          payment_reference?: string | null
          recorded_by?: string | null
          retention_locked_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_currency_account_id_fkey"
            columns: ["currency_account_id"]
            isOneToOne: false
            referencedRelation: "currency_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      payout_batches: {
        Row: {
          created_at: string
          created_by: string | null
          currency: string
          id: string
          notes: string | null
          paid_at: string | null
          partner_id: string
          payment_method: string | null
          payment_reference: string | null
          status: Database["public"]["Enums"]["payout_batch_status"]
          total_amount: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          currency: string
          id?: string
          notes?: string | null
          paid_at?: string | null
          partner_id: string
          payment_method?: string | null
          payment_reference?: string | null
          status?: Database["public"]["Enums"]["payout_batch_status"]
          total_amount?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          currency?: string
          id?: string
          notes?: string | null
          paid_at?: string | null
          partner_id?: string
          payment_method?: string | null
          payment_reference?: string | null
          status?: Database["public"]["Enums"]["payout_batch_status"]
          total_amount?: number
        }
        Relationships: [
          {
            foreignKeyName: "payout_batches_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payout_batches_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "referral_partners"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_fee_config: {
        Row: {
          created_at: string
          fee_percent: number
          id: string
          is_active: boolean
          provider: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fee_percent?: number
          id?: string
          is_active?: boolean
          provider: string
        }
        Update: {
          created_at?: string
          fee_percent?: number
          id?: string
          is_active?: boolean
          provider?: string
        }
        Relationships: []
      }
      pricing_regions: {
        Row: {
          country_code: string
          created_at: string | null
          currency: string
          id: string
          is_default: boolean | null
          monthly_price: number
          stripe_price_id_monthly: string | null
          stripe_price_id_yearly: string | null
          tier: Database["public"]["Enums"]["subscription_tier"]
          updated_at: string | null
          yearly_price: number | null
        }
        ComputedFields: never
        Insert: {
          country_code: string
          created_at?: string | null
          currency: string
          id?: string
          is_default?: boolean | null
          monthly_price: number
          stripe_price_id_monthly?: string | null
          stripe_price_id_yearly?: string | null
          tier: Database["public"]["Enums"]["subscription_tier"]
          updated_at?: string | null
          yearly_price?: number | null
        }
        Update: {
          country_code?: string
          created_at?: string | null
          currency?: string
          id?: string
          is_default?: boolean | null
          monthly_price?: number
          stripe_price_id_monthly?: string | null
          stripe_price_id_yearly?: string | null
          tier?: Database["public"]["Enums"]["subscription_tier"]
          updated_at?: string | null
          yearly_price?: number | null
        }
        Relationships: []
      }
      product_activation: {
        Row: {
          abandoned_after_days: number
          activated_at: string | null
          business_id: string | null
          created_at: string
          id: string
          inactive_after_days: number
          last_active_at: string
          outcome_at: string | null
          product_area: string
          reactivated_at: string | null
          repeated_at: string | null
          started_at: string
          status: string
          stopped_step: string | null
          updated_at: string
          user_id: string
          workflow: string | null
        }
        ComputedFields: never
        Insert: {
          abandoned_after_days?: number
          activated_at?: string | null
          business_id?: string | null
          created_at?: string
          id?: string
          inactive_after_days?: number
          last_active_at: string
          outcome_at?: string | null
          product_area: string
          reactivated_at?: string | null
          repeated_at?: string | null
          started_at: string
          status?: string
          stopped_step?: string | null
          updated_at?: string
          user_id: string
          workflow?: string | null
        }
        Update: {
          abandoned_after_days?: number
          activated_at?: string | null
          business_id?: string | null
          created_at?: string
          id?: string
          inactive_after_days?: number
          last_active_at?: string
          outcome_at?: string | null
          product_area?: string
          reactivated_at?: string | null
          repeated_at?: string | null
          started_at?: string
          status?: string
          stopped_step?: string | null
          updated_at?: string
          user_id?: string
          workflow?: string | null
        }
        Relationships: []
      }
      product_activation_rules: {
        Row: {
          abandoned_after_days: number
          inactive_after_days: number
          product_area: string
          updated_at: string
          workflow: string
        }
        ComputedFields: never
        Insert: {
          abandoned_after_days: number
          inactive_after_days: number
          product_area: string
          updated_at?: string
          workflow?: string
        }
        Update: {
          abandoned_after_days?: number
          inactive_after_days?: number
          product_area?: string
          updated_at?: string
          workflow?: string
        }
        Relationships: []
      }
      product_feedback: {
        Row: {
          activation_id: string | null
          alternative_tool: string | null
          business_id: string
          created_at: string
          dismissed: boolean
          id: string
          product_area: string
          prompt_reason: string
          prompted_at: string
          responded_at: string | null
          response: string | null
          updated_at: string
          user_id: string
          workflow: string | null
        }
        ComputedFields: never
        Insert: {
          activation_id?: string | null
          alternative_tool?: string | null
          business_id: string
          created_at?: string
          dismissed?: boolean
          id?: string
          product_area: string
          prompt_reason: string
          prompted_at?: string
          responded_at?: string | null
          response?: string | null
          updated_at?: string
          user_id: string
          workflow?: string | null
        }
        Update: {
          activation_id?: string | null
          alternative_tool?: string | null
          business_id?: string
          created_at?: string
          dismissed?: boolean
          id?: string
          product_area?: string
          prompt_reason?: string
          prompted_at?: string
          responded_at?: string | null
          response?: string | null
          updated_at?: string
          user_id?: string
          workflow?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "product_feedback_activation_id_fkey"
            columns: ["activation_id"]
            isOneToOne: false
            referencedRelation: "product_activation"
            referencedColumns: ["id"]
          },
        ]
      }
      products_services: {
        Row: {
          business_id: string
          category: string | null
          created_at: string
          currency: string
          currency_account_id: string
          default_price: number
          description: string | null
          id: string
          income_account_id: string | null
          inventory_last_updated_at: string | null
          is_active: boolean
          low_stock_threshold: number | null
          name: string
          sku: string | null
          stock_quantity: number | null
          tax_applicable: boolean
          tax_rate: number | null
          track_inventory: boolean
          type: Database["public"]["Enums"]["product_service_type"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          category?: string | null
          created_at?: string
          currency: string
          currency_account_id: string
          default_price?: number
          description?: string | null
          id?: string
          income_account_id?: string | null
          inventory_last_updated_at?: string | null
          is_active?: boolean
          low_stock_threshold?: number | null
          name: string
          sku?: string | null
          stock_quantity?: number | null
          tax_applicable?: boolean
          tax_rate?: number | null
          track_inventory?: boolean
          type?: Database["public"]["Enums"]["product_service_type"]
          updated_at?: string
        }
        Update: {
          business_id?: string
          category?: string | null
          created_at?: string
          currency?: string
          currency_account_id?: string
          default_price?: number
          description?: string | null
          id?: string
          income_account_id?: string | null
          inventory_last_updated_at?: string | null
          is_active?: boolean
          low_stock_threshold?: number | null
          name?: string
          sku?: string | null
          stock_quantity?: number | null
          tax_applicable?: boolean
          tax_rate?: number | null
          track_inventory?: boolean
          type?: Database["public"]["Enums"]["product_service_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_services_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_services_currency_account_id_fkey"
            columns: ["currency_account_id"]
            isOneToOne: false
            referencedRelation: "currency_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          account_closed_at: string | null
          account_status: string | null
          avatar_url: string | null
          closed_by: string | null
          closure_reason: string | null
          created_at: string | null
          email: string
          email_verified: boolean | null
          failed_checkout_attempts: number
          full_name: string | null
          has_selected_plan: boolean
          id: string
          intended_billing_period: string | null
          intended_tier: string | null
          intended_tier_set_at: string | null
          last_failed_checkout_at: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          account_closed_at?: string | null
          account_status?: string | null
          avatar_url?: string | null
          closed_by?: string | null
          closure_reason?: string | null
          created_at?: string | null
          email: string
          email_verified?: boolean | null
          failed_checkout_attempts?: number
          full_name?: string | null
          has_selected_plan?: boolean
          id: string
          intended_billing_period?: string | null
          intended_tier?: string | null
          intended_tier_set_at?: string | null
          last_failed_checkout_at?: string | null
          updated_at?: string | null
        }
        Update: {
          account_closed_at?: string | null
          account_status?: string | null
          avatar_url?: string | null
          closed_by?: string | null
          closure_reason?: string | null
          created_at?: string | null
          email?: string
          email_verified?: boolean | null
          failed_checkout_attempts?: number
          full_name?: string | null
          has_selected_plan?: boolean
          id?: string
          intended_billing_period?: string | null
          intended_tier?: string | null
          intended_tier_set_at?: string | null
          last_failed_checkout_at?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      push_tokens: {
        Row: {
          created_at: string
          device_id: string | null
          id: string
          last_seen_at: string
          platform: string
          token: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_id?: string | null
          id?: string
          last_seen_at?: string
          platform: string
          token: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          device_id?: string | null
          id?: string
          last_seen_at?: string
          platform?: string
          token?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      rate_limit_log: {
        Row: {
          created_at: string
          endpoint: string
          id: string
          key: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          endpoint: string
          id?: string
          key: string
        }
        Update: {
          created_at?: string
          endpoint?: string
          id?: string
          key?: string
        }
        Relationships: []
      }
      receipts: {
        Row: {
          amount: number
          business_id: string
          created_at: string
          currency: string
          currency_account_id: string | null
          id: string
          invoice_id: string
          invoice_snapshot: NonNullable<Json>
          issued_at: string
          issuer_snapshot: NonNullable<Json>
          payer_snapshot: NonNullable<Json>
          payment_id: string
          payment_snapshot: NonNullable<Json>
          receipt_hash: string
          receipt_number: string
          retention_locked_until: string
          verification_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          business_id: string
          created_at?: string
          currency: string
          currency_account_id?: string | null
          id?: string
          invoice_id: string
          invoice_snapshot: NonNullable<Json>
          issued_at?: string
          issuer_snapshot: NonNullable<Json>
          payer_snapshot: NonNullable<Json>
          payment_id: string
          payment_snapshot: NonNullable<Json>
          receipt_hash: string
          receipt_number: string
          retention_locked_until: string
          verification_id?: string
        }
        Update: {
          amount?: number
          business_id?: string
          created_at?: string
          currency?: string
          currency_account_id?: string | null
          id?: string
          invoice_id?: string
          invoice_snapshot?: NonNullable<Json>
          issued_at?: string
          issuer_snapshot?: NonNullable<Json>
          payer_snapshot?: NonNullable<Json>
          payment_id?: string
          payment_snapshot?: NonNullable<Json>
          receipt_hash?: string
          receipt_number?: string
          retention_locked_until?: string
          verification_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "receipts_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "receipts_currency_account_id_fkey"
            columns: ["currency_account_id"]
            isOneToOne: false
            referencedRelation: "currency_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "receipts_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "receipts_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: true
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
        ]
      }
      recurring_expenses: {
        Row: {
          amount: number
          business_id: string | null
          category: string
          created_at: string
          currency: string
          currency_account_id: string | null
          description: string | null
          end_date: string | null
          frequency: string
          id: string
          is_active: boolean
          last_generated_at: string | null
          next_expense_date: string
          notes: string | null
          product_service_id: string | null
          receipt_url: string | null
          start_date: string
          updated_at: string
          user_id: string
          vendor: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          business_id?: string | null
          category: string
          created_at?: string
          currency?: string
          currency_account_id?: string | null
          description?: string | null
          end_date?: string | null
          frequency: string
          id?: string
          is_active?: boolean
          last_generated_at?: string | null
          next_expense_date?: string
          notes?: string | null
          product_service_id?: string | null
          receipt_url?: string | null
          start_date?: string
          updated_at?: string
          user_id: string
          vendor?: string | null
        }
        Update: {
          amount?: number
          business_id?: string | null
          category?: string
          created_at?: string
          currency?: string
          currency_account_id?: string | null
          description?: string | null
          end_date?: string | null
          frequency?: string
          id?: string
          is_active?: boolean
          last_generated_at?: string | null
          next_expense_date?: string
          notes?: string | null
          product_service_id?: string | null
          receipt_url?: string | null
          start_date?: string
          updated_at?: string
          user_id?: string
          vendor?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "recurring_expenses_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurring_expenses_currency_account_id_fkey"
            columns: ["currency_account_id"]
            isOneToOne: false
            referencedRelation: "currency_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurring_expenses_product_service_id_fkey"
            columns: ["product_service_id"]
            isOneToOne: false
            referencedRelation: "products_services"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_clicks: {
        Row: {
          created_at: string
          id: string
          ip_hash: string | null
          link_id: string
          referrer_url: string | null
          user_agent: string | null
          visitor_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          ip_hash?: string | null
          link_id: string
          referrer_url?: string | null
          user_agent?: string | null
          visitor_id: string
        }
        Update: {
          created_at?: string
          id?: string
          ip_hash?: string | null
          link_id?: string
          referrer_url?: string | null
          user_agent?: string | null
          visitor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "referral_clicks_link_id_fkey"
            columns: ["link_id"]
            isOneToOne: false
            referencedRelation: "referral_links"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_links: {
        Row: {
          code: string
          created_at: string
          id: string
          is_active: boolean
          landing_page: string | null
          partner_id: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          id?: string
          is_active?: boolean
          landing_page?: string | null
          partner_id: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          is_active?: boolean
          landing_page?: string | null
          partner_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "referral_links_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "referral_partners"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_partners: {
        Row: {
          commission_rate: number
          created_at: string
          created_by: string | null
          email: string
          id: string
          name: string
          payout_details: Json | null
          payout_method: string | null
          status: Database["public"]["Enums"]["partner_status"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          commission_rate?: number
          created_at?: string
          created_by?: string | null
          email: string
          id?: string
          name: string
          payout_details?: Json | null
          payout_method?: string | null
          status?: Database["public"]["Enums"]["partner_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          commission_rate?: number
          created_at?: string
          created_by?: string | null
          email?: string
          id?: string
          name?: string
          payout_details?: Json | null
          payout_method?: string | null
          status?: Database["public"]["Enums"]["partner_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "referral_partners_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_partners_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      referrals: {
        Row: {
          attributed_at: string
          commission_business_id: string | null
          created_at: string
          customer_ref: string
          first_click_at: string
          id: string
          is_self_referral: boolean
          link_id: string | null
          partner_id: string
          referred_user_id: string
        }
        ComputedFields: never
        Insert: {
          attributed_at?: string
          commission_business_id?: string | null
          created_at?: string
          customer_ref: string
          first_click_at: string
          id?: string
          is_self_referral?: boolean
          link_id?: string | null
          partner_id: string
          referred_user_id: string
        }
        Update: {
          attributed_at?: string
          commission_business_id?: string | null
          created_at?: string
          customer_ref?: string
          first_click_at?: string
          id?: string
          is_self_referral?: boolean
          link_id?: string | null
          partner_id?: string
          referred_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "referrals_commission_business_id_fkey"
            columns: ["commission_business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referrals_link_id_fkey"
            columns: ["link_id"]
            isOneToOne: false
            referencedRelation: "referral_links"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referrals_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "referral_partners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referrals_referred_user_id_fkey"
            columns: ["referred_user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      regulator_submissions: {
        Row: {
          artifact_id: string
          business_id: string
          created_at: string
          created_by: string | null
          id: string
          invoice_id: string
          jurisdiction: string
          max_retries: number
          regulator_code: string
          resolved_at: string | null
          retry_count: number
          submission_reference: string | null
          submission_response: Json | null
          submission_status: string
          submitted_at: string | null
        }
        ComputedFields: never
        Insert: {
          artifact_id: string
          business_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          invoice_id: string
          jurisdiction: string
          max_retries?: number
          regulator_code: string
          resolved_at?: string | null
          retry_count?: number
          submission_reference?: string | null
          submission_response?: Json | null
          submission_status?: string
          submitted_at?: string | null
        }
        Update: {
          artifact_id?: string
          business_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          invoice_id?: string
          jurisdiction?: string
          max_retries?: number
          regulator_code?: string
          resolved_at?: string | null
          retry_count?: number
          submission_reference?: string | null
          submission_response?: Json | null
          submission_status?: string
          submitted_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "regulator_submissions_artifact_id_fkey"
            columns: ["artifact_id"]
            isOneToOne: false
            referencedRelation: "compliance_artifacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "regulator_submissions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "regulator_submissions_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      regulatory_events: {
        Row: {
          business_id: string
          created_at: string
          event_payload: Json | null
          event_type: string
          id: string
          invoice_id: string | null
          submission_id: string | null
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          event_payload?: Json | null
          event_type: string
          id?: string
          invoice_id?: string | null
          submission_id?: string | null
        }
        Update: {
          business_id?: string
          created_at?: string
          event_payload?: Json | null
          event_type?: string
          id?: string
          invoice_id?: string | null
          submission_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "regulatory_events_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "regulatory_events_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "regulator_submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      retention_policies: {
        Row: {
          created_at: string | null
          entity_type: string
          id: string
          jurisdiction: string
          legal_basis: string | null
          retention_years: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          entity_type: string
          id?: string
          jurisdiction?: string
          legal_basis?: string | null
          retention_years?: number
        }
        Update: {
          created_at?: string | null
          entity_type?: string
          id?: string
          jurisdiction?: string
          legal_basis?: string | null
          retention_years?: number
        }
        Relationships: []
      }
      reviews: {
        Row: {
          author_name: string
          company: string | null
          created_at: string
          email: string
          id: string
          published_at: string | null
          rating: number
          review_text: string
          role: string | null
          status: string
          verified: boolean
        }
        ComputedFields: never
        Insert: {
          author_name: string
          company?: string | null
          created_at?: string
          email: string
          id?: string
          published_at?: string | null
          rating: number
          review_text: string
          role?: string | null
          status?: string
          verified?: boolean
        }
        Update: {
          author_name?: string
          company?: string | null
          created_at?: string
          email?: string
          id?: string
          published_at?: string | null
          rating?: number
          review_text?: string
          role?: string | null
          status?: string
          verified?: boolean
        }
        Relationships: []
      }
      scan_jobs: {
        Row: {
          business_id: string
          confidence: number | null
          created_at: string
          error: string | null
          extracted_json: Json | null
          id: string
          linked_expense_inbox_id: string | null
          linked_invoice_id: string | null
          source: Database["public"]["Enums"]["scan_source"]
          status: Database["public"]["Enums"]["scan_status"]
          storage_path: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          confidence?: number | null
          created_at?: string
          error?: string | null
          extracted_json?: Json | null
          id?: string
          linked_expense_inbox_id?: string | null
          linked_invoice_id?: string | null
          source: Database["public"]["Enums"]["scan_source"]
          status?: Database["public"]["Enums"]["scan_status"]
          storage_path: string
          updated_at?: string
          user_id: string
        }
        Update: {
          business_id?: string
          confidence?: number | null
          created_at?: string
          error?: string | null
          extracted_json?: Json | null
          id?: string
          linked_expense_inbox_id?: string | null
          linked_invoice_id?: string | null
          source?: Database["public"]["Enums"]["scan_source"]
          status?: Database["public"]["Enums"]["scan_status"]
          storage_path?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "scan_jobs_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      submission_queue: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          processed_at: string | null
          scheduled_at: string
          submission_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          processed_at?: string | null
          scheduled_at?: string
          submission_id: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          processed_at?: string | null
          scheduled_at?: string
          submission_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "submission_queue_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "regulator_submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          billing_currency: string | null
          business_id: string | null
          cancelled_at: string | null
          created_at: string
          current_period_end: string | null
          current_period_start: string | null
          id: string
          paid_through: string | null
          paid_through_granted_at: string | null
          paid_through_granted_by: string | null
          paid_through_reason: string | null
          pricing_region: string | null
          revenuecat_app_user_id: string | null
          revenuecat_product_id: string | null
          starter_grace_expires_at: string | null
          status: Database["public"]["Enums"]["subscription_status"]
          store: string | null
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          tier: Database["public"]["Enums"]["subscription_tier"]
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          billing_currency?: string | null
          business_id?: string | null
          cancelled_at?: string | null
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          id?: string
          paid_through?: string | null
          paid_through_granted_at?: string | null
          paid_through_granted_by?: string | null
          paid_through_reason?: string | null
          pricing_region?: string | null
          revenuecat_app_user_id?: string | null
          revenuecat_product_id?: string | null
          starter_grace_expires_at?: string | null
          status?: Database["public"]["Enums"]["subscription_status"]
          store?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          tier?: Database["public"]["Enums"]["subscription_tier"]
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          billing_currency?: string | null
          business_id?: string | null
          cancelled_at?: string | null
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          id?: string
          paid_through?: string | null
          paid_through_granted_at?: string | null
          paid_through_granted_by?: string | null
          paid_through_reason?: string | null
          pricing_region?: string | null
          revenuecat_app_user_id?: string | null
          revenuecat_product_id?: string | null
          starter_grace_expires_at?: string | null
          status?: Database["public"]["Enums"]["subscription_status"]
          store?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          tier?: Database["public"]["Enums"]["subscription_tier"]
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      support_ticket_messages: {
        Row: {
          attachments: string[] | null
          created_at: string
          id: string
          is_admin: boolean
          message: string
          sender_id: string
          ticket_id: string
        }
        ComputedFields: never
        Insert: {
          attachments?: string[] | null
          created_at?: string
          id?: string
          is_admin?: boolean
          message: string
          sender_id: string
          ticket_id: string
        }
        Update: {
          attachments?: string[] | null
          created_at?: string
          id?: string
          is_admin?: boolean
          message?: string
          sender_id?: string
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_ticket_messages_sender_id_profiles_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_ticket_messages_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      support_tickets: {
        Row: {
          assigned_to: string | null
          attachments: string[] | null
          business_id: string | null
          category: string
          created_at: string
          description: string
          id: string
          priority: string
          resolved_at: string | null
          status: string
          subject: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          attachments?: string[] | null
          business_id?: string | null
          category?: string
          created_at?: string
          description: string
          id?: string
          priority?: string
          resolved_at?: string | null
          status?: string
          subject: string
          updated_at?: string
          user_id: string
        }
        Update: {
          assigned_to?: string | null
          attachments?: string[] | null
          business_id?: string | null
          category?: string
          created_at?: string
          description?: string
          id?: string
          priority?: string
          resolved_at?: string | null
          status?: string
          subject?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_tickets_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_tickets_user_id_profiles_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      sync_subscription_runs: {
        Row: {
          downgraded: number
          duration_ms: number | null
          errors: Json | null
          id: string
          ran_at: string
          renewed: number
          repointed: number
          synced: number
          triggered_by: string
          triggered_by_user: string | null
        }
        ComputedFields: never
        Insert: {
          downgraded?: number
          duration_ms?: number | null
          errors?: Json | null
          id?: string
          ran_at?: string
          renewed?: number
          repointed?: number
          synced?: number
          triggered_by?: string
          triggered_by_user?: string | null
        }
        Update: {
          downgraded?: number
          duration_ms?: number | null
          errors?: Json | null
          id?: string
          ran_at?: string
          renewed?: number
          repointed?: number
          synced?: number
          triggered_by?: string
          triggered_by_user?: string | null
        }
        Relationships: []
      }
      tax_report_mappings: {
        Row: {
          created_at: string
          deductible_percent: number
          expense_category: string
          id: string
          jurisdiction: string
          notes: string | null
          report_line_code: string
          report_line_label: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deductible_percent?: number
          expense_category: string
          id?: string
          jurisdiction: string
          notes?: string | null
          report_line_code: string
          report_line_label: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          deductible_percent?: number
          expense_category?: string
          id?: string
          jurisdiction?: string
          notes?: string | null
          report_line_code?: string
          report_line_label?: string
          sort_order?: number
        }
        Relationships: []
      }
      tax_schemas: {
        Row: {
          created_at: string | null
          created_by: string | null
          effective_from: string
          effective_until: string | null
          id: string
          is_active: boolean | null
          jurisdiction: string
          name: string
          rates: NonNullable<Json>
          rules: Json | null
          version: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          created_by?: string | null
          effective_from: string
          effective_until?: string | null
          id?: string
          is_active?: boolean | null
          jurisdiction: string
          name: string
          rates: NonNullable<Json>
          rules?: Json | null
          version: string
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          effective_from?: string
          effective_until?: string | null
          id?: string
          is_active?: boolean | null
          jurisdiction?: string
          name?: string
          rates?: NonNullable<Json>
          rules?: Json | null
          version?: string
        }
        Relationships: []
      }
      tier_limits: {
        Row: {
          created_at: string | null
          description: string | null
          feature: string
          id: string
          limit_type: string
          limit_value: number | null
          tier: Database["public"]["Enums"]["subscription_tier"]
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          feature: string
          id?: string
          limit_type?: string
          limit_value?: number | null
          tier: Database["public"]["Enums"]["subscription_tier"]
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          feature?: string
          id?: string
          limit_type?: string
          limit_value?: number | null
          tier?: Database["public"]["Enums"]["subscription_tier"]
          updated_at?: string | null
        }
        Relationships: []
      }
      user_activity_state: {
        Row: {
          created_at: string
          email_verified: boolean
          has_business: boolean
          last_abandoned_draft_email_at: string | null
          last_business_created_at: string | null
          last_first_invoice_email_at: string | null
          last_inactivity_email_at: string | null
          last_invoice_at: string | null
          last_login_at: string | null
          last_no_business_email_at: string | null
          last_no_invoice_email_at: string | null
          last_overdue_email_at: string | null
          last_unverified_email_at: string | null
          last_upgrade_cta_email_at: string | null
          last_weekly_summary_email_at: string | null
          overdue_count: number
          total_invoices: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email_verified?: boolean
          has_business?: boolean
          last_abandoned_draft_email_at?: string | null
          last_business_created_at?: string | null
          last_first_invoice_email_at?: string | null
          last_inactivity_email_at?: string | null
          last_invoice_at?: string | null
          last_login_at?: string | null
          last_no_business_email_at?: string | null
          last_no_invoice_email_at?: string | null
          last_overdue_email_at?: string | null
          last_unverified_email_at?: string | null
          last_upgrade_cta_email_at?: string | null
          last_weekly_summary_email_at?: string | null
          overdue_count?: number
          total_invoices?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          email_verified?: boolean
          has_business?: boolean
          last_abandoned_draft_email_at?: string | null
          last_business_created_at?: string | null
          last_first_invoice_email_at?: string | null
          last_inactivity_email_at?: string | null
          last_invoice_at?: string | null
          last_login_at?: string | null
          last_no_business_email_at?: string | null
          last_no_invoice_email_at?: string | null
          last_overdue_email_at?: string | null
          last_unverified_email_at?: string | null
          last_upgrade_cta_email_at?: string | null
          last_weekly_summary_email_at?: string | null
          overdue_count?: number
          total_invoices?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_intents: {
        Row: {
          created_at: string
          id: string
          intent: string
          is_primary: boolean
          other_text: string | null
          source: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          intent: string
          is_primary?: boolean
          other_text?: string | null
          source?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          intent?: string
          is_primary?: boolean
          other_text?: string | null
          source?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_login_events: {
        Row: {
          created_at: string
          event_type: string
          id: string
          ip_address: unknown
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_type: string
          id?: string
          ip_address?: unknown
          user_agent?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          event_type?: string
          id?: string
          ip_address?: unknown
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_preferences: {
        Row: {
          browser_notifications: boolean
          created_at: string
          email_invoice_issued: boolean
          email_overdue_alerts: boolean
          email_payment_received: boolean
          email_payment_reminders: boolean
          email_product_tips: boolean
          overdue_reminder_enabled: boolean | null
          overdue_reminder_schedule: Json | null
          reminder_days_before: number
          reminder_email_template: string | null
          reminder_schedule: Json | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          browser_notifications?: boolean
          created_at?: string
          email_invoice_issued?: boolean
          email_overdue_alerts?: boolean
          email_payment_received?: boolean
          email_payment_reminders?: boolean
          email_product_tips?: boolean
          overdue_reminder_enabled?: boolean | null
          overdue_reminder_schedule?: Json | null
          reminder_days_before?: number
          reminder_email_template?: string | null
          reminder_schedule?: Json | null
          updated_at?: string
          user_id: string
        }
        Update: {
          browser_notifications?: boolean
          created_at?: string
          email_invoice_issued?: boolean
          email_overdue_alerts?: boolean
          email_payment_received?: boolean
          email_payment_reminders?: boolean
          email_product_tips?: boolean
          overdue_reminder_enabled?: boolean | null
          overdue_reminder_schedule?: Json | null
          reminder_days_before?: number
          reminder_email_template?: string | null
          reminder_schedule?: Json | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string | null
          id: string
          org_id: string | null
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          org_id?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          org_id?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_tour_progress: {
        Row: {
          created_at: string
          id: string
          last_step: number
          status: string
          tour_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          last_step?: number
          status?: string
          tour_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          last_step?: number
          status?: string
          tour_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      vendors: {
        Row: {
          address: Json | null
          business_id: string
          created_at: string
          created_by: string | null
          email: string | null
          id: string
          name: string
          notes: string | null
          phone: string | null
          tax_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: Json | null
          business_id: string
          created_at?: string
          created_by?: string | null
          email?: string | null
          id?: string
          name: string
          notes?: string | null
          phone?: string | null
          tax_id?: string | null
          updated_at?: string
        }
        Update: {
          address?: Json | null
          business_id?: string
          created_at?: string
          created_by?: string | null
          email?: string | null
          id?: string
          name?: string
          notes?: string | null
          phone?: string | null
          tax_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "vendors_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      verification_access_logs: {
        Row: {
          accessed_at: string
          entity_id: string
          entity_type: string
          id: string
          metadata: Json | null
          verification_id: string
        }
        ComputedFields: never
        Insert: {
          accessed_at?: string
          entity_id: string
          entity_type: string
          id?: string
          metadata?: Json | null
          verification_id: string
        }
        Update: {
          accessed_at?: string
          entity_id?: string
          entity_type?: string
          id?: string
          metadata?: Json | null
          verification_id?: string
        }
        Relationships: []
      }
      verification_documents: {
        Row: {
          business_id: string
          created_at: string
          document_type: string
          file_name: string
          file_path: string | null
          file_url: string
          id: string
          review_notes: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          uploaded_by: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          document_type: string
          file_name: string
          file_path?: string | null
          file_url: string
          id?: string
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          uploaded_by: string
        }
        Update: {
          business_id?: string
          created_at?: string
          document_type?: string
          file_name?: string
          file_path?: string | null
          file_url?: string
          id?: string
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "verification_documents_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      public_reviews: {
        Row: {
          author_name: string | null
          company: string | null
          id: string | null
          published_at: string | null
          rating: number | null
          review_text: string | null
          role: string | null
          verified: boolean | null
        }
        ComputedFields: never
        Insert: {
          author_name?: string | null
          company?: string | null
          id?: string | null
          published_at?: never
          rating?: number | null
          review_text?: string | null
          role?: string | null
          verified?: boolean | null
        }
        Update: {
          author_name?: string | null
          company?: string | null
          id?: string | null
          published_at?: never
          rating?: number | null
          review_text?: string | null
          role?: string | null
          verified?: boolean | null
        }
        Relationships: []
      }
    }
    Functions: {
      admin_get_business_documents: {
        Args: { _business_id: string }
        Returns: {
          business_id: string
          created_at: string
          document_type: string
          file_name: string
          file_path: string
          file_url: string
          id: string
          review_notes: string
          reviewed_at: string
          reviewed_by: string
          status: string
          uploaded_by: string
        }[]
      }
      admin_get_verification_queue: {
        Args: { _status_filter?: string }
        Returns: {
          created_at: string
          document_count: number
          document_verification_status: string
          entity_type: string
          government_id_type: string
          government_id_value: string
          id: string
          jurisdiction: string
          legal_name: string
          name: string
          rejection_reason: string
          verification_notes: string
          verification_status: string
          verification_submitted_at: string
        }[]
      }
      admin_log_research_response: {
        Args: {
          _alternative_tool?: string
          _response: string
          _user_id: string
        }
        Returns: string
      }
      admin_paid_intent_lost_count: { Args: { days?: number }; Returns: number }
      admin_product_discovery_overview: {
        Args: {
          _area?: string
          _business_id?: string
          _days?: number
          _intent?: string
          _status?: string
          _workflow?: string
        }
        Returns: Json
      }
      admin_set_verification: {
        Args: {
          _business_id: string
          _notes?: string
          _reason?: string
          _source?: string
          _status: string
        }
        Returns: undefined
      }
      admin_user_product_timeline: { Args: { _email: string }; Returns: Json }
      ban_user: {
        Args: { _reason: string; _user_id: string }
        Returns: undefined
      }
      canonicalize_jsonb: { Args: { p_input: Json }; Returns: string }
      check_currency_account_limit: {
        Args: { _business_id: string }
        Returns: Json
      }
      check_payment_method_limit: {
        Args: { _business_id: string; _currency_account_id: string }
        Returns: Json
      }
      check_rate_limit: {
        Args: {
          p_endpoint: string
          p_key: string
          p_max_requests: number
          p_window_seconds: number
        }
        Returns: boolean
      }
      check_tier_limit: {
        Args: { _feature: string; _user_id: string }
        Returns: Json
      }
      check_tier_limit_business: {
        Args: { _business_id: string; _feature: string }
        Returns: Json
      }
      cleanup_rate_limit_log: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      close_account: {
        Args: { _reason?: string; _user_id: string }
        Returns: undefined
      }
      create_notification: {
        Args: {
          _business_id?: string
          _entity_id?: string
          _entity_type?: string
          _message: string
          _title: string
          _type: string
          _user_id: string
        }
        Returns: string
      }
      create_receipt_from_payment: {
        Args: { _payment_id: string }
        Returns: string
      }
      create_regulatory_submission: {
        Args: {
          p_artifact_id: string
          p_business_id: string
          p_created_by?: string
          p_invoice_id: string
          p_jurisdiction: string
          p_regulator_code: string
        }
        Returns: string
      }
      delete_empty_business: {
        Args: { _business_id: string }
        Returns: undefined
      }
      evaluate_product_abandonment: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      generate_invoice_number: {
        Args: { _business_id: string }
        Returns: string
      }
      get_accounting_stats: {
        Args: {
          _business_id: string
          _currency_account_id?: string
          _date_end?: string
          _date_start?: string
        }
        Returns: Json
      }
      get_business_sensitive: {
        Args: { _business_id: string }
        Returns: {
          business_id: string
          cac_number: string | null
          created_at: string
          flag_reason: string | null
          government_id_type: string | null
          government_id_value: string | null
          paystack_subaccount_code: string | null
          stripe_connect_account_id: string | null
          tax_id: string | null
          updated_at: string
          vat_registration_number: string | null
        }
        SetofOptions: {
          from: "*"
          to: "business_sensitive_data"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      get_business_sensitive_fields: {
        Args: { _business_id: string }
        Returns: {
          business_id: string
          cac_number: string
          government_id_type: string
          government_id_value: string
          tax_id: string
        }[]
      }
      get_cashflow_summary: {
        Args: {
          _business_id: string
          _currency_account_id?: string
          _end_date?: string
          _start_date?: string
        }
        Returns: Json
      }
      get_dashboard_stats: {
        Args: {
          _business_id: string
          _currency_account_id?: string
          _date_end?: string
          _date_start?: string
        }
        Returns: Json
      }
      get_dormant_research_candidates: {
        Args: { _days?: number }
        Returns: {
          alternative_tool: string
          cancellation_details: string
          cancellation_reason: string
          email: string
          excluded_reason: string
          full_name: string
          has_open_abandonment: boolean
          last_active_at: string
          last_research_at: string
          last_research_step: string
          research_sent_count: number
          responded_at: string
          response: string
          segment: string
          user_id: string
        }[]
      }
      get_due_date_stats: {
        Args: { _business_id: string; _currency_account_id?: string }
        Returns: Json
      }
      get_expenses_by_category: {
        Args: {
          _business_id: string
          _currency_account_id?: string
          _date_end?: string
          _date_start?: string
        }
        Returns: {
          amount: number
          category: string
        }[]
      }
      get_platform_admin_emails: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          user_id: string
        }[]
      }
      get_product_feedback_prompt: {
        Args: { _business_id: string }
        Returns: {
          activation_id: string
          product_area: string
          prompt_reason: string
          workflow: string
        }[]
      }
      get_profitability_stats: {
        Args: {
          _business_id: string
          _currency_account_id?: string
          _end_date?: string
          _start_date?: string
        }
        Returns: Json
      }
      get_receivables_intelligence: {
        Args: {
          _business_id: string
          _currency_account_id?: string
          _end_date?: string
          _start_date?: string
        }
        Returns: Json
      }
      get_revenue_trend: {
        Args: {
          _business_id: string
          _currency_account_id?: string
          _months?: number
        }
        Returns: {
          invoice_count: number
          month: string
          revenue: number
        }[]
      }
      get_upgrade_candidates: {
        Args: Record<PropertyKey, never>
        Returns: {
          business_id: string
          email: string
          excluded_reason: string
          full_name: string
          has_open_abandonment: boolean
          invoices_this_month: number
          issued_invoices: number
          last_upgrade_at: string
          receipts_count: number
          research_active: boolean
          sent_triggers: string[]
          tier: string
          triggers: string[]
          upgrade_sent_count: number
          user_id: string
        }[]
      }
      has_audit_access: { Args: { _user_id: string }; Returns: boolean }
      has_business_role: {
        Args: {
          _business_id: string
          _role: Database["public"]["Enums"]["business_role"]
          _user_id: string
        }
        Returns: boolean
      }
      has_role: {
        Args: {
          _org_id?: string
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      has_tier: {
        Args: {
          _required_tier: Database["public"]["Enums"]["subscription_tier"]
          _user_id: string
        }
        Returns: boolean
      }
      is_business_member: {
        Args: { _business_id: string; _user_id: string }
        Returns: boolean
      }
      issue_invoice: { Args: { _invoice_id: string }; Returns: Json }
      log_audit_event: {
        Args: {
          _business_id?: string
          _entity_id?: string
          _entity_type: string
          _event_type: Database["public"]["Enums"]["audit_event_type"]
          _metadata?: Json
          _new_state?: Json
          _previous_state?: Json
          _user_id?: string
        }
        Returns: string
      }
      log_product_event: {
        Args: {
          _area: string
          _business_id: string
          _event: string
          _metadata?: Json
          _milestone?: string
          _source?: string
          _user_id: string
          _workflow: string
        }
        Returns: undefined
      }
      nextval: { Args: { seq_name: string }; Returns: number }
      notify_admin_first_invoice_issued: {
        Args: {
          _business_id: string
          _invoice_id: string
          _invoice_number: string
        }
        Returns: undefined
      }
      notify_admin_paid_downgrade: {
        Args: {
          _business_name: string
          _previous_tier: string
          _reason: string
          _subscription_id: string
        }
        Returns: undefined
      }
      notify_admin_payment_failed: {
        Args: { _business_name: string; _subscription_id: string }
        Returns: undefined
      }
      set_default_currency_account: {
        Args: { _account_id: string; _business_id: string }
        Returns: undefined
      }
      subscription_has_prepaid_coverage: {
        Args: { _subscription_id: string }
        Returns: boolean
      }
      track_product_event: {
        Args: {
          _area: string
          _business_id?: string
          _event: string
          _metadata?: Json
          _milestone?: string
          _workflow: string
        }
        Returns: undefined
      }
      unban_user: { Args: { _user_id: string }; Returns: undefined }
      update_compliance_analytics: {
        Args: { p_business_id: string; p_compliance_result: Json }
        Returns: undefined
      }
      update_submission_status: {
        Args: {
          p_new_status: string
          p_reference?: string
          p_response?: Json
          p_submission_id: string
        }
        Returns: undefined
      }
      validate_compliance: { Args: { p_invoice_id: string }; Returns: Json }
    }
    Enums: {
      app_role:
        | "user"
        | "business_admin"
        | "team_member"
        | "auditor"
        | "platform_admin"
        | "partner"
      audit_event_type:
        | "USER_LOGIN"
        | "USER_LOGOUT"
        | "USER_SIGNUP"
        | "EMAIL_VERIFIED"
        | "PASSWORD_RESET"
        | "INVOICE_CREATED"
        | "INVOICE_UPDATED"
        | "INVOICE_ISSUED"
        | "INVOICE_SENT"
        | "INVOICE_VIEWED"
        | "INVOICE_VOIDED"
        | "INVOICE_CREDITED"
        | "PAYMENT_RECORDED"
        | "CLIENT_CREATED"
        | "CLIENT_UPDATED"
        | "BUSINESS_CREATED"
        | "BUSINESS_UPDATED"
        | "TEAM_MEMBER_ADDED"
        | "TEAM_MEMBER_REMOVED"
        | "ROLE_CHANGED"
        | "DATA_EXPORTED"
        | "SUBSCRIPTION_CHANGED"
        | "SETTINGS_UPDATED"
        | "ACCOUNT_CLOSED"
        | "RECEIPT_ISSUED"
        | "RECEIPT_VIEWED"
        | "RECEIPT_EXPORTED"
        | "RETENTION_CLEANUP"
        | "BUSINESS_DELETED"
        | "SUPPORT_TICKET_CREATED"
        | "SUPPORT_TICKET_REPLY"
        | "PAYMENT_METHOD_CREATED"
        | "PAYMENT_METHOD_UPDATED"
        | "PAYMENT_METHOD_DELETED"
        | "PROOF_UPLOADED"
        | "PARTNER_CREATED"
        | "PARTNER_UPDATED"
        | "COMMISSION_CREATED"
        | "COMMISSION_LOCKED"
        | "COMMISSION_VOIDED"
        | "PAYOUT_CREATED"
        | "PAYOUT_PAID"
        | "REFERRAL_ATTRIBUTED"
        | "XML_ARTIFACT_GENERATED"
        | "REGULATORY_SUBMISSION_CREATED"
        | "REGULATORY_STATUS_CHANGED"
        | "USER_SUSPENDED"
        | "USER_REACTIVATED"
        | "SELF_PAYMENT_BLOCKED"
        | "PAYMENT_FLAGGED"
        | "BUSINESS_VERIFICATION_CHANGED"
      business_role: "owner" | "admin" | "member" | "auditor"
      commission_status: "pending" | "locked" | "paid" | "voided"
      expense_inbox_status:
        | "pending"
        | "scanning"
        | "failed"
        | "approved"
        | "rejected"
      invoice_kind: "standard" | "deposit" | "final"
      invoice_status:
        | "draft"
        | "issued"
        | "sent"
        | "viewed"
        | "paid"
        | "voided"
        | "credited"
      partner_status: "active" | "paused" | "suspended"
      payout_batch_status: "draft" | "processing" | "paid" | "cancelled"
      product_service_type: "product" | "service"
      scan_source: "receipt" | "invoice"
      scan_status: "pending" | "processing" | "done" | "failed"
      subscription_status: "active" | "cancelled" | "past_due" | "trialing"
      subscription_tier:
        | "starter"
        | "starter_paid"
        | "professional"
        | "business"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: [
        "user",
        "business_admin",
        "team_member",
        "auditor",
        "platform_admin",
        "partner",
      ],
      audit_event_type: [
        "USER_LOGIN",
        "USER_LOGOUT",
        "USER_SIGNUP",
        "EMAIL_VERIFIED",
        "PASSWORD_RESET",
        "INVOICE_CREATED",
        "INVOICE_UPDATED",
        "INVOICE_ISSUED",
        "INVOICE_SENT",
        "INVOICE_VIEWED",
        "INVOICE_VOIDED",
        "INVOICE_CREDITED",
        "PAYMENT_RECORDED",
        "CLIENT_CREATED",
        "CLIENT_UPDATED",
        "BUSINESS_CREATED",
        "BUSINESS_UPDATED",
        "TEAM_MEMBER_ADDED",
        "TEAM_MEMBER_REMOVED",
        "ROLE_CHANGED",
        "DATA_EXPORTED",
        "SUBSCRIPTION_CHANGED",
        "SETTINGS_UPDATED",
        "ACCOUNT_CLOSED",
        "RECEIPT_ISSUED",
        "RECEIPT_VIEWED",
        "RECEIPT_EXPORTED",
        "RETENTION_CLEANUP",
        "BUSINESS_DELETED",
        "SUPPORT_TICKET_CREATED",
        "SUPPORT_TICKET_REPLY",
        "PAYMENT_METHOD_CREATED",
        "PAYMENT_METHOD_UPDATED",
        "PAYMENT_METHOD_DELETED",
        "PROOF_UPLOADED",
        "PARTNER_CREATED",
        "PARTNER_UPDATED",
        "COMMISSION_CREATED",
        "COMMISSION_LOCKED",
        "COMMISSION_VOIDED",
        "PAYOUT_CREATED",
        "PAYOUT_PAID",
        "REFERRAL_ATTRIBUTED",
        "XML_ARTIFACT_GENERATED",
        "REGULATORY_SUBMISSION_CREATED",
        "REGULATORY_STATUS_CHANGED",
        "USER_SUSPENDED",
        "USER_REACTIVATED",
        "SELF_PAYMENT_BLOCKED",
        "PAYMENT_FLAGGED",
        "BUSINESS_VERIFICATION_CHANGED",
      ],
      business_role: ["owner", "admin", "member", "auditor"],
      commission_status: ["pending", "locked", "paid", "voided"],
      expense_inbox_status: [
        "pending",
        "scanning",
        "failed",
        "approved",
        "rejected",
      ],
      invoice_kind: ["standard", "deposit", "final"],
      invoice_status: [
        "draft",
        "issued",
        "sent",
        "viewed",
        "paid",
        "voided",
        "credited",
      ],
      partner_status: ["active", "paused", "suspended"],
      payout_batch_status: ["draft", "processing", "paid", "cancelled"],
      product_service_type: ["product", "service"],
      scan_source: ["receipt", "invoice"],
      scan_status: ["pending", "processing", "done", "failed"],
      subscription_status: ["active", "cancelled", "past_due", "trialing"],
      subscription_tier: [
        "starter",
        "starter_paid",
        "professional",
        "business",
      ],
    },
  },
} as const
