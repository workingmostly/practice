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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      bank_accounts: {
        Row: {
          account_name: string
          account_number: string | null
          bank_id: string | null
          bic: string | null
          iban: string | null
          kind: string
          sort_code: string | null
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          account_name: string
          account_number?: string | null
          bank_id?: string | null
          bic?: string | null
          iban?: string | null
          kind: string
          sort_code?: string | null
          updated_at?: string
          workspace_id: string
        }
        Update: {
          account_name?: string
          account_number?: string | null
          bank_id?: string | null
          bic?: string | null
          iban?: string | null
          kind?: string
          sort_code?: string | null
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bank_accounts_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: true
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      check_ins: {
        Row: {
          client_id: string
          created_at: string
          event_id: string | null
          id: string
          notes: string | null
          scheduled_at: string | null
          status: string
          transcript: string | null
          transcript_fetched_at: string | null
          transcript_source: string | null
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          event_id?: string | null
          id?: string
          notes?: string | null
          scheduled_at?: string | null
          status?: string
          transcript?: string | null
          transcript_fetched_at?: string | null
          transcript_source?: string | null
          updated_at?: string
          workspace_id: string
        }
        Update: {
          client_id?: string
          created_at?: string
          event_id?: string | null
          id?: string
          notes?: string | null
          scheduled_at?: string | null
          status?: string
          transcript?: string | null
          transcript_fetched_at?: string | null
          transcript_source?: string | null
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "check_ins_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "check_ins_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: true
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "check_ins_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      client_nutrition: {
        Row: {
          client_id: string
          created_at: string
          ends_on: string | null
          id: string
          is_current: boolean
          nutrition_plan_id: string
          starts_on: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          ends_on?: string | null
          id?: string
          is_current?: boolean
          nutrition_plan_id: string
          starts_on?: string
          workspace_id: string
        }
        Update: {
          client_id?: string
          created_at?: string
          ends_on?: string | null
          id?: string
          is_current?: boolean
          nutrition_plan_id?: string
          starts_on?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_nutrition_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_nutrition_nutrition_plan_id_fkey"
            columns: ["nutrition_plan_id"]
            isOneToOne: false
            referencedRelation: "nutrition_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_nutrition_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      client_programs: {
        Row: {
          client_id: string
          created_at: string
          ends_on: string | null
          id: string
          is_current: boolean
          program_id: string
          share_token: string
          starts_on: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          ends_on?: string | null
          id?: string
          is_current?: boolean
          program_id: string
          share_token?: string
          starts_on?: string
          workspace_id: string
        }
        Update: {
          client_id?: string
          created_at?: string
          ends_on?: string | null
          id?: string
          is_current?: boolean
          program_id?: string
          share_token?: string
          starts_on?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_programs_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_programs_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "programs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_programs_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      clients: {
        Row: {
          avatar_url: string | null
          contact_handle: string | null
          created_at: string
          email: string | null
          goals: string[]
          id: string
          name: string
          notes: string | null
          nutrition_app: string | null
          nutrition_token: string
          waiver_token: string
          phone: string | null
          preferred_contact: string | null
          started_on: string | null
          status: string
          tags: string[]
          training_app: string | null
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          contact_handle?: string | null
          created_at?: string
          email?: string | null
          goals?: string[]
          id?: string
          name: string
          notes?: string | null
          nutrition_app?: string | null
          nutrition_token?: string
          waiver_token?: string
          phone?: string | null
          preferred_contact?: string | null
          started_on?: string | null
          status?: string
          tags?: string[]
          training_app?: string | null
          updated_at?: string
          workspace_id: string
        }
        Update: {
          avatar_url?: string | null
          contact_handle?: string | null
          created_at?: string
          email?: string | null
          goals?: string[]
          id?: string
          name?: string
          notes?: string | null
          nutrition_app?: string | null
          nutrition_token?: string
          waiver_token?: string
          phone?: string | null
          preferred_contact?: string | null
          started_on?: string | null
          status?: string
          tags?: string[]
          training_app?: string | null
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "clients_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      content_folder_items: {
        Row: {
          added_at: string
          content_id: string
          folder_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          content_id: string
          folder_id: string
          workspace_id: string
        }
        Update: {
          added_at?: string
          content_id?: string
          folder_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_folder_items_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_folder_items_folder_id_fkey"
            columns: ["folder_id"]
            isOneToOne: false
            referencedRelation: "content_folders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_folder_items_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      content_folder_shares: {
        Row: {
          client_id: string
          folder_id: string
          share_token: string
          shared_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          folder_id: string
          share_token?: string
          shared_at?: string
          workspace_id: string
        }
        Update: {
          client_id?: string
          folder_id?: string
          share_token?: string
          shared_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_folder_shares_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_folder_shares_folder_id_fkey"
            columns: ["folder_id"]
            isOneToOne: false
            referencedRelation: "content_folders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_folder_shares_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      content_folders: {
        Row: {
          created_at: string
          description: string | null
          id: string
          name: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          name: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_folders_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      content_items: {
        Row: {
          created_at: string
          description: string | null
          id: string
          kind: string
          provider: string | null
          tags: string[]
          thumbnail_url: string | null
          title: string
          url: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          kind?: string
          provider?: string | null
          tags?: string[]
          thumbnail_url?: string | null
          title: string
          url: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          kind?: string
          provider?: string | null
          tags?: string[]
          thumbnail_url?: string | null
          title?: string
          url?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_items_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      content_shares: {
        Row: {
          client_id: string
          content_id: string
          shared_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          content_id: string
          shared_at?: string
          workspace_id: string
        }
        Update: {
          client_id?: string
          content_id?: string
          shared_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_shares_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_shares_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_shares_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          all_day: boolean
          client_id: string | null
          created_at: string
          ends_at: string
          google_calendar_id: string | null
          google_etag: string | null
          google_dirty: boolean
          google_event_id: string | null
          google_meet: string
          google_updated_at: string | null
          id: string
          kind: string
          location: string | null
          meet_url: string | null
          notes: string | null
          source: string
          starts_at: string
          status: string
          title: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          all_day?: boolean
          client_id?: string | null
          created_at?: string
          ends_at: string
          google_calendar_id?: string | null
          google_etag?: string | null
          google_dirty?: boolean
          google_event_id?: string | null
          google_meet?: string
          google_updated_at?: string | null
          id?: string
          kind?: string
          location?: string | null
          meet_url?: string | null
          notes?: string | null
          source?: string
          starts_at: string
          status?: string
          title: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          all_day?: boolean
          client_id?: string | null
          created_at?: string
          ends_at?: string
          google_calendar_id?: string | null
          google_etag?: string | null
          google_dirty?: boolean
          google_event_id?: string | null
          google_meet?: string
          google_updated_at?: string | null
          id?: string
          kind?: string
          location?: string | null
          meet_url?: string | null
          notes?: string | null
          source?: string
          starts_at?: string
          status?: string
          title?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      feedback: {
        Row: {
          created_at: string
          id: string
          kind: string
          message: string
          page: string | null
          user_id: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          message: string
          page?: string | null
          user_id?: string
          workspace_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          message?: string
          page?: string | null
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "feedback_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      inbox_items: {
        Row: {
          archived_at: string | null
          body: string | null
          client_id: string | null
          data: NonNullable<Json>
          external_id: string | null
          from_email: string | null
          from_name: string | null
          id: string
          kind: string
          read_at: string | null
          received_at: string
          source: string
          subject: string | null
          thread_url: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          body?: string | null
          client_id?: string | null
          data?: NonNullable<Json>
          external_id?: string | null
          from_email?: string | null
          from_name?: string | null
          id?: string
          kind?: string
          read_at?: string | null
          received_at?: string
          source: string
          subject?: string | null
          thread_url?: string | null
          workspace_id: string
        }
        Update: {
          archived_at?: string | null
          body?: string | null
          client_id?: string | null
          data?: NonNullable<Json>
          external_id?: string | null
          from_email?: string | null
          from_name?: string | null
          id?: string
          kind?: string
          read_at?: string | null
          received_at?: string
          source?: string
          subject?: string | null
          thread_url?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "inbox_items_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inbox_items_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      identity_checks: {
        Row: {
          workspace_id: string
          status: string
          evidence: string | null
          requested_at: string | null
          checked_name: string | null
          reviewed_by: string | null
          reviewed_at: string | null
          review_note: string | null
        }
        Insert: never
        Update: never
        Relationships: []
      }
      intake_forms: {
        Row: {
          fields: NonNullable<Json>
          id: string
          intro: string | null
          published: boolean
          success_message: string
          title: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          fields?: NonNullable<Json>
          id?: string
          intro?: string | null
          published?: boolean
          success_message?: string
          title?: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          fields?: NonNullable<Json>
          id?: string
          intro?: string | null
          published?: boolean
          success_message?: string
          title?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "intake_forms_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: true
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      integrations: {
        Row: {
          account_label: string | null
          id: string
          last_error: string | null
          provider: string
          scopes: string[]
          secret_id: string | null
          settings: NonNullable<Json>
          status: string
          sync_state: NonNullable<Json>
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          account_label?: string | null
          id?: string
          last_error?: string | null
          provider: string
          scopes?: string[]
          secret_id?: string | null
          settings?: NonNullable<Json>
          status?: string
          sync_state?: NonNullable<Json>
          updated_at?: string
          workspace_id: string
        }
        Update: {
          account_label?: string | null
          id?: string
          last_error?: string | null
          provider?: string
          scopes?: string[]
          secret_id?: string | null
          settings?: NonNullable<Json>
          status?: string
          sync_state?: NonNullable<Json>
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "integrations_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          amount_pence: number
          checkout_session_id: string | null
          client_id: string | null
          created_at: string
          currency: string
          description: string
          due_on: string | null
          id: string
          kind: string
          paid_at: string | null
          pay_token: string
          reference: string | null
          reminded_at: string | null
          service_id: string | null
          status: string
          stripe_object_id: string | null
          subscription_id: string | null
          transfer_sent_at: string | null
          updated_at: string
          url: string | null
          ways: string[]
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          amount_pence: number
          checkout_session_id?: string | null
          client_id?: string | null
          created_at?: string
          currency?: string
          description: string
          due_on?: string | null
          id?: string
          kind?: string
          paid_at?: string | null
          pay_token?: string
          reference?: string | null
          reminded_at?: string | null
          service_id?: string | null
          status?: string
          stripe_object_id?: string | null
          subscription_id?: string | null
          transfer_sent_at?: string | null
          updated_at?: string
          url?: string | null
          ways?: string[]
          workspace_id: string
        }
        Update: {
          amount_pence?: number
          checkout_session_id?: string | null
          client_id?: string | null
          created_at?: string
          currency?: string
          description?: string
          due_on?: string | null
          id?: string
          kind?: string
          paid_at?: string | null
          pay_token?: string
          reference?: string | null
          reminded_at?: string | null
          service_id?: string | null
          status?: string
          stripe_object_id?: string | null
          subscription_id?: string | null
          transfer_sent_at?: string | null
          updated_at?: string
          url?: string | null
          ways?: string[]
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoices_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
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
            foreignKeyName: "invoices_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      client_supplements: {
        Row: {
          answer: string | null
          answer_note: string | null
          answered_at: string | null
          client_id: string
          items: Json | null
          notes: string | null
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          answer?: string | null
          answer_note?: string | null
          answered_at?: string | null
          client_id: string
          items?: Json | null
          notes?: string | null
          updated_at?: string
          workspace_id: string
        }
        Update: {
          answer?: string | null
          answer_note?: string | null
          answered_at?: string | null
          client_id?: string
          items?: Json | null
          notes?: string | null
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_supplements_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: true
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_supplements_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      own_supplements: {
        Row: {
          created_at: string
          id: string
          link_url: string | null
          name: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          link_url?: string | null
          name: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          id?: string
          link_url?: string | null
          name?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "own_supplements_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      supplement_stacks: {
        Row: {
          created_at: string
          id: string
          items: Json
          name: string
          notes: string | null
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          items?: Json
          name: string
          notes?: string | null
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          id?: string
          items?: Json
          name?: string
          notes?: string | null
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplement_stacks_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      nutrition_plans: {
        Row: {
          archived_at: string | null
          calories: number | null
          carbs_g: number | null
          created_at: string
          extras: Json
          fat_g: number | null
          id: string
          is_template: boolean
          link_url: string | null
          name: string
          notes: string | null
          protein_g: number | null
          supplements: Json
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          calories?: number | null
          carbs_g?: number | null
          created_at?: string
          extras?: Json
          fat_g?: number | null
          id?: string
          is_template?: boolean
          link_url?: string | null
          name: string
          notes?: string | null
          protein_g?: number | null
          supplements?: Json
          updated_at?: string
          workspace_id: string
        }
        Update: {
          archived_at?: string | null
          calories?: number | null
          carbs_g?: number | null
          created_at?: string
          extras?: Json
          fat_g?: number | null
          id?: string
          is_template?: boolean
          link_url?: string | null
          name?: string
          notes?: string | null
          protein_g?: number | null
          supplements?: Json
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nutrition_plans_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      practice_domains: {
        Row: {
          created_at: string
          domain: string
          live_at: string | null
          proof: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          domain: string
          live_at?: string | null
          proof?: string | null
          workspace_id: string
        }
        Update: {
          created_at?: string
          domain?: string
          live_at?: string | null
          proof?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_domains_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: true
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_settings: {
        Row: {
          user_id: string
          email: string[]
          push: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          user_id?: string
          email: string[]
          push: string[]
          updated_at?: string
        }
        Update: {
          user_id?: string
          email?: string[]
          push?: string[]
          updated_at?: string
        }
        Relationships: []
      }
      waitlist: {
        Row: { email: string; source: string; created_at: string; invited_at: string | null }
        ComputedFields: never
        Insert: { email: string; source?: string; created_at?: string; invited_at?: string | null }
        Update: { email?: string; source?: string; created_at?: string; invited_at?: string | null }
        Relationships: []
      }
      daily_activity: {
        Row: { user_id: string; day: string }
        ComputedFields: never
        Insert: { user_id: string; day?: string }
        Update: { user_id?: string; day?: string }
        Relationships: []
      }
      notifications_sent: {
        Row: {
          key: string
          workspace_id: string | null
          sent_at: string
        }
        ComputedFields: never
        Insert: {
          key: string
          workspace_id?: string | null
          sent_at?: string
        }
        Update: {
          key?: string
          workspace_id?: string | null
          sent_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_sent_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      push_devices: {
        Row: {
          id: string
          user_id: string
          endpoint: string
          p256dh: string
          auth: string
          created_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          user_id: string
          endpoint: string
          p256dh: string
          auth: string
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          endpoint?: string
          p256dh?: string
          auth?: string
          created_at?: string
        }
        Relationships: []
      }
      phone_devices: {
        Row: {
          token: string
          user_id: string
          sandbox: boolean
          created_at: string
        }
        ComputedFields: never
        Insert: {
          token: string
          user_id: string
          sandbox?: boolean
          created_at?: string
        }
        Update: {
          token?: string
          user_id?: string
          sandbox?: boolean
          created_at?: string
        }
        Relationships: []
      }
      referrals: {
        Row: { created_at: string; id: string; paid_at: string | null; referrer_id: string; user_id: string | null }
        ComputedFields: never
        Insert: { created_at?: string; id?: string; paid_at?: string | null; referrer_id: string; user_id?: string | null }
        Update: { created_at?: string; id?: string; paid_at?: string | null; referrer_id?: string; user_id?: string | null }
        Relationships: []
      }
      referral_rewards: {
        Row: { applied_at: string | null; earned_at: string; number: number; pence: number; workspace_id: string }
        ComputedFields: never
        Insert: { applied_at?: string | null; earned_at?: string; number: number; pence: number; workspace_id: string }
        Update: { applied_at?: string | null; earned_at?: string; number?: number; pence?: number; workspace_id?: string }
        Relationships: []
      }
      practice_plans: {
        Row: {
          cancel_at_period_end: boolean
          card_brand: string | null
          card_issuer: string | null
          card_last4: string | null
          checkout_session_id: string | null
          credit_pence: number
          period_end: string | null
          reserved: number
          seats: number
          status: string | null
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          cancel_at_period_end?: boolean
          card_brand?: string | null
          card_issuer?: string | null
          card_last4?: string | null
          checkout_session_id?: string | null
          credit_pence?: number
          period_end?: string | null
          reserved?: number
          seats?: number
          status?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          workspace_id: string
        }
        Update: {
          cancel_at_period_end?: boolean
          card_brand?: string | null
          card_issuer?: string | null
          card_last4?: string | null
          checkout_session_id?: string | null
          credit_pence?: number
          period_end?: string | null
          reserved?: number
          seats?: number
          status?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_plans_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: true
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          full_name: string | null
          id: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
        }
        Relationships: []
      }
      program_days: {
        Row: {
          id: string
          name: string
          position: number
          program_id: string
          session: Json | null
          strong_for: string | null
          strong_url: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          name?: string
          position?: number
          program_id: string
          session?: Json | null
          strong_for?: string | null
          strong_url?: string | null
          workspace_id: string
        }
        Update: {
          id?: string
          name?: string
          position?: number
          program_id?: string
          session?: Json | null
          strong_for?: string | null
          strong_url?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "program_days_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "programs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "program_days_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      program_exercises: {
        Row: {
          day_id: string
          id: string
          load: string | null
          name: string
          notes: string | null
          position: number
          reps: string | null
          rest: string | null
          sets: number | null
          workspace_id: string
          exercise_id: string | null
          measure: string | null
          rest_seconds: number | null
          set_list: Json | null
          superset: string | null
        }
        ComputedFields: never
        Insert: {
          day_id: string
          id?: string
          load?: string | null
          name: string
          notes?: string | null
          position?: number
          reps?: string | null
          rest?: string | null
          sets?: number | null
          workspace_id: string
          exercise_id?: string | null
          measure?: string | null
          rest_seconds?: number | null
          set_list?: Json | null
          superset?: string | null
        }
        Update: {
          day_id?: string
          id?: string
          load?: string | null
          name?: string
          notes?: string | null
          position?: number
          reps?: string | null
          rest?: string | null
          sets?: number | null
          workspace_id?: string
          exercise_id?: string | null
          measure?: string | null
          rest_seconds?: number | null
          set_list?: Json | null
          superset?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "program_exercises_day_id_fkey"
            columns: ["day_id"]
            isOneToOne: false
            referencedRelation: "program_days"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "program_exercises_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      programs: {
        Row: {
          archived_at: string | null
          created_at: string
          description: string | null
          id: string
          is_template: boolean
          name: string
          updated_at: string
          weeks: number | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_template?: boolean
          name: string
          updated_at?: string
          weeks?: number | null
          workspace_id: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_template?: boolean
          name?: string
          updated_at?: string
          weeks?: number | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "programs_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      qualifications: {
        Row: {
          awarding_body: string
          certificate_number: string | null
          certificate_path: string | null
          created_at: string
          id: string
          position: number
          published: boolean
          register_url: string | null
          requested_at: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          title: string
          updated_at: string
          verified_method: string | null
          workspace_id: string
          year: number | null
        }
        ComputedFields: never
        Insert: {
          awarding_body: string
          certificate_number?: string | null
          certificate_path?: string | null
          created_at?: string
          id?: string
          position?: number
          published?: boolean
          register_url?: string | null
          requested_at?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          title: string
          updated_at?: string
          verified_method?: string | null
          workspace_id: string
          year?: number | null
        }
        Update: {
          awarding_body?: string
          certificate_number?: string | null
          certificate_path?: string | null
          created_at?: string
          id?: string
          position?: number
          published?: boolean
          register_url?: string | null
          requested_at?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          title?: string
          updated_at?: string
          verified_method?: string | null
          workspace_id?: string
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "qualifications_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      services: {
        Row: {
          billing_interval: string
          created_at: string
          description: string | null
          id: string
          name: string
          position: number
          price_pence: number
          published: boolean
          stripe_price_id: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          billing_interval?: string
          created_at?: string
          description?: string | null
          id?: string
          name: string
          position?: number
          price_pence: number
          published?: boolean
          stripe_price_id?: string | null
          workspace_id: string
        }
        Update: {
          billing_interval?: string
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          position?: number
          price_pence?: number
          published?: boolean
          stripe_price_id?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "services_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      stripe_accounts: {
        Row: {
          account_id: string
          charges_enabled: boolean
          details_submitted: boolean
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          charges_enabled?: boolean
          details_submitted?: boolean
          updated_at?: string
          workspace_id: string
        }
        Update: {
          account_id?: string
          charges_enabled?: boolean
          details_submitted?: boolean
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stripe_accounts_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: true
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          amount_pence: number
          billing_interval: string
          cancelled_at: string | null
          client_id: string | null
          created_at: string
          currency: string
          description: string
          id: string
          method: string
          next_due_on: string | null
          service_id: string | null
          started_on: string
          status: string
          stripe_subscription_id: string | null
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          amount_pence: number
          billing_interval: string
          cancelled_at?: string | null
          client_id?: string | null
          created_at?: string
          currency?: string
          description: string
          id?: string
          method: string
          next_due_on?: string | null
          service_id?: string | null
          started_on?: string
          status?: string
          stripe_subscription_id?: string | null
          updated_at?: string
          workspace_id: string
        }
        Update: {
          amount_pence?: number
          billing_interval?: string
          cancelled_at?: string | null
          client_id?: string | null
          created_at?: string
          currency?: string
          description?: string
          id?: string
          method?: string
          next_due_on?: string | null
          service_id?: string | null
          started_on?: string
          status?: string
          stripe_subscription_id?: string | null
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workout_logs: {
        Row: {
          client_id: string
          created_at: string
          day_name: string
          day_position: number | null
          entries: Json
          finished_at: string
          id: string
          logged_by: string
          program_id: string | null
          started_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          day_name: string
          day_position?: number | null
          entries?: Json
          finished_at?: string
          id?: string
          logged_by?: string
          program_id?: string | null
          started_at: string
          workspace_id: string
        }
        Update: {
          client_id?: string
          created_at?: string
          day_name?: string
          day_position?: number | null
          entries?: Json
          finished_at?: string
          id?: string
          logged_by?: string
          program_id?: string | null
          started_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workout_logs_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workout_logs_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "programs"
            referencedColumns: ["id"]
          },
        ]
      }
      signed_waivers: {
        Row: {
          answers: Json | null
          client_id: string
          document: Json
          emergency_name: string | null
          emergency_phone: string | null
          health: string
          id: string
          needs_review: boolean
          reviewed_at: string | null
          reviewed_by: string | null
          signed_as: string
          signed_at: string
          signer_name: string
          withdrawn_at: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          answers?: Json | null
          client_id: string
          document: Json
          emergency_name?: string | null
          emergency_phone?: string | null
          health: string
          id?: string
          needs_review?: boolean
          reviewed_at?: string | null
          reviewed_by?: string | null
          signed_as: string
          signed_at?: string
          signer_name: string
          withdrawn_at?: string | null
          workspace_id: string
        }
        Update: {
          answers?: Json | null
          client_id?: string
          document?: Json
          emergency_name?: string | null
          emergency_phone?: string | null
          health?: string
          id?: string
          needs_review?: boolean
          reviewed_at?: string | null
          reviewed_by?: string | null
          signed_as?: string
          signed_at?: string
          signer_name?: string
          withdrawn_at?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "signed_waivers_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "signed_waivers_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      waivers: {
        Row: {
          agreement: string
          draw_signature: boolean
          questions: Json
          updated_at: string
          version: number
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          agreement: string
          draw_signature?: boolean
          questions: Json
          updated_at?: string
          version?: number
          workspace_id: string
        }
        Update: {
          agreement?: string
          draw_signature?: boolean
          questions?: Json
          updated_at?: string
          version?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "waivers_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: true
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      nutrition_logs: {
        Row: {
          calories: number | null
          carbs_g: number | null
          client_id: string
          created_at: string
          day: string
          fat_g: number | null
          food_code: string | null
          grams: number | null
          id: string
          meal: string
          name: string
          nutrients: Json | null
          protein_g: number | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          calories?: number | null
          carbs_g?: number | null
          client_id: string
          created_at?: string
          day: string
          fat_g?: number | null
          food_code?: string | null
          grams?: number | null
          id?: string
          meal: string
          name: string
          nutrients?: Json | null
          protein_g?: number | null
          workspace_id: string
        }
        Update: {
          calories?: number | null
          carbs_g?: number | null
          client_id?: string
          created_at?: string
          day?: string
          fat_g?: number | null
          food_code?: string | null
          grams?: number | null
          id?: string
          meal?: string
          name?: string
          nutrients?: Json | null
          protein_g?: number | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nutrition_logs_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      nutrition_notes: {
        Row: {
          client_id: string
          day: string
          hunger: string | null
          meal: string
          mood: string | null
          note: string | null
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          day: string
          hunger?: string | null
          meal: string
          mood?: string | null
          note?: string | null
          updated_at?: string
          workspace_id: string
        }
        Update: {
          client_id?: string
          day?: string
          hunger?: string | null
          meal?: string
          mood?: string | null
          note?: string | null
          updated_at?: string
          workspace_id?: string
        }
        Relationships: []
      }
      workspace_members: {
        Row: {
          created_at: string
          role: string
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          role?: string
          user_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          role?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_members_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspaces: {
        Row: {
          apps: string[]
          accepting_clients: boolean
          bio: string | null
          bonus_free_clients: number
          founder: boolean
          unlimited: boolean
          booking_url: string | null
          created_at: string
          currency: string
          handle: string
          headline: string | null
          id: string
          links: NonNullable<Json>
          socials: Json
          location: string | null
          logo_url: string | null
          name: string
          offers_online: boolean
          offers: string
          coaches: string[] | null
          payment_note: string | null
          profile_accent: string
          profile_appearance: string
          profile_background: string
          profile_button_fill: string
          profile_button_shape: string
          profile_cover_url: string | null
          profile_page_color: string | null
          profile_page_pattern: string
          profile_powered_by: boolean
          profile_font: string
          profile_published: boolean
          specialisms: string[]
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          apps?: string[]
          accepting_clients?: boolean
          bio?: string | null
          bonus_free_clients?: number
          founder?: boolean
          unlimited?: boolean
          booking_url?: string | null
          created_at?: string
          currency?: string
          handle: string
          headline?: string | null
          id?: string
          links?: NonNullable<Json>
          socials?: Json
          location?: string | null
          logo_url?: string | null
          name: string
          offers?: string
          coaches?: string[] | null
          payment_note?: string | null
          profile_accent?: string
          profile_appearance?: string
          profile_background?: string
          profile_button_fill?: string
          profile_button_shape?: string
          profile_cover_url?: string | null
          profile_page_color?: string | null
          profile_page_pattern?: string
          profile_powered_by?: boolean
          profile_font?: string
          profile_published?: boolean
          specialisms?: string[]
          timezone?: string
          updated_at?: string
        }
        Update: {
          apps?: string[]
          accepting_clients?: boolean
          bio?: string | null
          bonus_free_clients?: number
          founder?: boolean
          unlimited?: boolean
          booking_url?: string | null
          created_at?: string
          currency?: string
          handle?: string
          headline?: string | null
          id?: string
          links?: NonNullable<Json>
          socials?: Json
          location?: string | null
          logo_url?: string | null
          name?: string
          offers_online?: boolean
          offers?: string
          coaches?: string[] | null
          payment_note?: string | null
          profile_accent?: string
          profile_appearance?: string
          profile_background?: string
          profile_button_fill?: string
          profile_button_shape?: string
          profile_cover_url?: string | null
          profile_page_color?: string | null
          profile_page_pattern?: string
          profile_powered_by?: boolean
          profile_font?: string
          profile_published?: boolean
          specialisms?: string[]
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      drop_integration_secret: {
        Args: { p_workspace: string; p_provider: string }
        Returns: string
      }
      refresh_integration_secret: { Args: { p_workspace: string; p_provider: string; p_secret: string }; Returns: undefined }
      merge_sync_state: { Args: { p_workspace: string; p_provider: string; p_patch: Json }; Returns: undefined }
      prepare_google_events: { Args: { p_workspace: string; p_account: string }; Returns: undefined }
      forget_google_events: { Args: { p_workspace: string }; Returns: undefined }
      apply_google_events: {
        Args: { p_workspace: string; p_account: string; p_events: Json; p_from: string; p_to: string; p_full?: boolean; p_started?: string }
        Returns: undefined
      }
      read_integration_secret: {
        Args: { p_workspace: string; p_provider: string }
        Returns: string
      }
      store_integration_secret: {
        Args: { p_workspace: string; p_provider: string; p_secret: string; p_label: string; p_scopes: string[] }
        Returns: undefined
      }
      admin_accounts: {
        Args: never
        Returns: {
          user_id: string
          email: string | null
          name: string | null
          practice: string | null
          handle: string | null
          clients: number
          signed_up_at: string
          last_sign_in_at: string | null
          workspace_id: string | null
          active_clients: number
          extra_seats: number | null
          paid_seats: number | null
          founder: boolean | null
          unlimited: boolean | null
        }[]
      }
      claim_referral: { Args: { p_code: string }; Returns: undefined }
      referral_counts: { Args: { p_workspace: string }; Returns: { joined: number; paid: number }[] }
      referral_paid: { Args: { p_workspace: string; p_every: number; p_pence: number }; Returns: { workspace_id: string; number: number }[] }
      admin_set_perks: { Args: { p_workspace: string; p_founder: boolean | null; p_unlimited: boolean | null }; Returns: undefined }
      admin_set_extra_seats: { Args: { p_workspace: string; p_seats: number }; Returns: undefined }
      team_summary: { Args: never; Returns: Json }
      admin_invite: { Args: { p_email: string }; Returns: undefined }
      admin_remove_from_waitlist: { Args: { p_email: string }; Returns: undefined }
      admin_uninvite: { Args: { p_email: string }; Returns: undefined }
      admin_qualifications: {
        Args: never
        Returns: {
          id: string
          practice: string
          handle: string
          title: string
          awarding_body: string
          year: number | null
          certificate_number: string | null
          register_url: string | null
          certificate_path: string | null
          status: string
          requested_at: string | null
          verified_method: string | null
          reviewed_at: string | null
          reviewer: string | null
          review_note: string | null
        }[]
      }
      admin_review_qualification: {
        Args: { p_decision: string; p_id: string; p_method: string | null; p_note: string | null }
        Returns: undefined
      }
      admin_identity_checks: {
        Args: never
        Returns: {
          workspace_id: string
          practice: string
          handle: string
          owner_name: string | null
          owner_email: string | null
          joined_at: string
          evidence: string | null
          verified_qualifications: number
          links: Json
          status: string
          requested_at: string | null
          reviewed_at: string | null
          reviewer: string | null
          review_note: string | null
        }[]
      }
      admin_review_identity: {
        Args: { p_decision: string; p_note: string | null; p_workspace: string }
        Returns: undefined
      }
      request_identity_check: { Args: { p_evidence: string; p_workspace: string }; Returns: undefined }
      withdraw_identity_check: { Args: { p_workspace: string }; Returns: undefined }
      admin_waitlist: {
        Args: never
        Returns: {
          email: string
          name: string | null
          source: string
          joined_at: string
          invited_at: string | null
          signed_up_at: string | null
          has_practice: boolean
        }[]
      }
      has_access: { Args: never; Returns: boolean }
      is_platform_admin: { Args: never; Returns: boolean }
      create_workspace: {
        Args: { p_handle: string; p_name: string }
        Returns: string
      }
      duplicate_program: {
        Args: { p_name: string; p_program: string; p_template?: boolean }
        Returns: string
      }
      get_payment_request: { Args: { p_token: string }; Returns: Json }
      domain_profile: { Args: { p_domain: string }; Returns: Json }
      profile_domain: { Args: { p_handle: string }; Returns: string | null }
      get_public_profile: { Args: { p_handle: string }; Returns: Json }
      get_shared_folder: { Args: { p_token: string }; Returns: Json }
      get_shared_nutrition: { Args: { p_token: string; p_day: string }; Returns: Json }
      log_shared_food: { Args: { p_token: string; p_day: string; p_meal: string; p_name: string; p_calories: number | null; p_protein: number | null; p_carbs: number | null; p_fat: number | null; p_code?: string; p_grams?: number; p_nutrients?: Json }; Returns: string }
      note_shared_meal: { Args: { p_token: string; p_day: string; p_meal: string; p_hunger: string | null; p_mood: string | null; p_note: string | null }; Returns: boolean }
      answer_shared_supplements: { Args: { p_token: string; p_answer: string; p_note: string }; Returns: boolean }
      remove_shared_food: { Args: { p_token: string; p_id: string }; Returns: boolean }
      get_shared_waiver: { Args: { p_token: string }; Returns: Json }
      sign_shared_waiver: { Args: { p_token: string; p_version: number; p_signer: string; p_signed_as: string; p_answers: Json | null; p_consent: boolean; p_emergency_name: string | null; p_emergency_phone: string | null; p_signature?: string }; Returns: undefined }
      withdraw_shared_waiver: { Args: { p_token: string }; Returns: boolean }
      review_waiver: { Args: { p_id: string }; Returns: boolean }
      get_shared_program: { Args: { p_token: string }; Returns: Json }
      handle_available: { Args: { p_handle: string }; Returns: boolean }
      handle_reserved: { Args: { p_handle: string }; Returns: boolean }
      mark_transfer_sent: { Args: { p_token: string }; Returns: boolean }
      is_member: { Args: { ws: string }; Returns: boolean }
      is_owner: { Args: { ws: string }; Returns: boolean }
      log_shared_workout: { Args: { p_token: string; p_day_position: number; p_day_name: string; p_started_at: string; p_entries: Json }; Returns: string }
      save_program_days: {
        Args: { p_days: Json; p_program: string }
        Returns: undefined
      }
      search_workspace: {
        Args: { q: string; ws: string }
        Returns: {
          id: string
          kind: string
          subtitle: string
          title: string
        }[]
      }
      submit_intake: {
        Args: { p_answers: Json; p_handle: string }
        Returns: boolean
      }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
