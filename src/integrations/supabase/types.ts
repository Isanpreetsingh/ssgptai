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
    PostgrestVersion: "13.0.4"
  }
  public: {
    Tables: {
      aeterna_sonic_waitlist: {
        Row: {
          created_at: string
          genre: string
          id: string
          mood: string
          requested_prompt: string
          status: string
          user_id: string
        }
        Insert: {
          created_at?: string
          genre?: string
          id?: string
          mood?: string
          requested_prompt: string
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          genre?: string
          id?: string
          mood?: string
          requested_prompt?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      daily_hustles: {
        Row: {
          created_at: string
          generated_at: string
          id: string
          is_read: boolean
          strategies: Json
          user_id: string
        }
        Insert: {
          created_at?: string
          generated_at?: string
          id?: string
          is_read?: boolean
          strategies?: Json
          user_id: string
        }
        Update: {
          created_at?: string
          generated_at?: string
          id?: string
          is_read?: boolean
          strategies?: Json
          user_id?: string
        }
        Relationships: []
      }
      payment_submissions: {
        Row: {
          amount: number
          created_at: string
          id: string
          is_fraudulent: boolean
          screenshot_url: string | null
          status: string
          transaction_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          amount?: number
          created_at?: string
          id?: string
          is_fraudulent?: boolean
          screenshot_url?: string | null
          status?: string
          transaction_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          is_fraudulent?: boolean
          screenshot_url?: string | null
          status?: string
          transaction_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          rank_points: number
          show_on_leaderboard: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          rank_points?: number
          show_on_leaderboard?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          rank_points?: number
          show_on_leaderboard?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      shared_conversations: {
        Row: {
          created_at: string
          expires_at: string | null
          id: string
          is_active: boolean | null
          messages: Json
          share_id: string
          title: string
          user_id: string
          view_count: number | null
        }
        Insert: {
          created_at?: string
          expires_at?: string | null
          id?: string
          is_active?: boolean | null
          messages: Json
          share_id: string
          title: string
          user_id: string
          view_count?: number | null
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          id?: string
          is_active?: boolean | null
          messages?: Json
          share_id?: string
          title?: string
          user_id?: string
          view_count?: number | null
        }
        Relationships: []
      }
      user_conversations: {
        Row: {
          conversation_id: string
          created_at: string
          document_context: Json | null
          id: string
          is_shared: boolean | null
          last_message: string | null
          messages: Json
          share_expires_at: string | null
          share_id: string | null
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          conversation_id: string
          created_at?: string
          document_context?: Json | null
          id?: string
          is_shared?: boolean | null
          last_message?: string | null
          messages?: Json
          share_expires_at?: string | null
          share_id?: string | null
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          conversation_id?: string
          created_at?: string
          document_context?: Json | null
          id?: string
          is_shared?: boolean | null
          last_message?: string | null
          messages?: Json
          share_expires_at?: string | null
          share_id?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_creations: {
        Row: {
          created_at: string
          id: string
          metadata: Json | null
          prompt: string
          type: string
          url: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          metadata?: Json | null
          prompt: string
          type: string
          url: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          metadata?: Json | null
          prompt?: string
          type?: string
          url?: string
          user_id?: string
        }
        Relationships: []
      }
      user_referrals: {
        Row: {
          converted_at: string | null
          created_at: string
          id: string
          referral_code: string
          referred_user_id: string | null
          referrer_user_id: string
        }
        Insert: {
          converted_at?: string | null
          created_at?: string
          id?: string
          referral_code: string
          referred_user_id?: string | null
          referrer_user_id: string
        }
        Update: {
          converted_at?: string | null
          created_at?: string
          id?: string
          referral_code?: string
          referred_user_id?: string | null
          referrer_user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_subscriptions: {
        Row: {
          created_at: string
          daily_image_count: number
          daily_image_reset_at: string
          daily_video_count: number
          daily_video_reset_at: string
          id: string
          message_count: number
          period_end: string
          period_start: string
          plan: string
          razorpay_customer_id: string | null
          razorpay_subscription_id: string | null
          updated_at: string
          user_id: string
          video_credits: number
        }
        Insert: {
          created_at?: string
          daily_image_count?: number
          daily_image_reset_at?: string
          daily_video_count?: number
          daily_video_reset_at?: string
          id?: string
          message_count?: number
          period_end?: string
          period_start?: string
          plan?: string
          razorpay_customer_id?: string | null
          razorpay_subscription_id?: string | null
          updated_at?: string
          user_id: string
          video_credits?: number
        }
        Update: {
          created_at?: string
          daily_image_count?: number
          daily_image_reset_at?: string
          daily_video_count?: number
          daily_video_reset_at?: string
          id?: string
          message_count?: number
          period_end?: string
          period_start?: string
          plan?: string
          razorpay_customer_id?: string | null
          razorpay_subscription_id?: string | null
          updated_at?: string
          user_id?: string
          video_credits?: number
        }
        Relationships: []
      }
      vault_entries: {
        Row: {
          content: string
          created_at: string
          file_mime: string | null
          file_name: string | null
          file_size: number | null
          file_url: string | null
          id: string
          is_active: boolean
          kind: string
          metadata: Json
          source_conversation_id: string | null
          tags: string[]
          title: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          content?: string
          created_at?: string
          file_mime?: string | null
          file_name?: string | null
          file_size?: number | null
          file_url?: string | null
          id?: string
          is_active?: boolean
          kind: string
          metadata?: Json
          source_conversation_id?: string | null
          tags?: string[]
          title?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          file_mime?: string | null
          file_name?: string | null
          file_size?: number | null
          file_url?: string | null
          id?: string
          is_active?: boolean
          kind?: string
          metadata?: Json
          source_conversation_id?: string | null
          tags?: string[]
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      video_generation_jobs: {
        Row: {
          aspect_ratio: string
          completed_at: string | null
          created_at: string
          error_message: string | null
          id: string
          model_used: string | null
          prompt: string
          started_at: string | null
          status: string
          trace_id: string
          updated_at: string
          user_id: string
          video_url: string | null
        }
        Insert: {
          aspect_ratio?: string
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          model_used?: string | null
          prompt: string
          started_at?: string | null
          status?: string
          trace_id: string
          updated_at?: string
          user_id: string
          video_url?: string | null
        }
        Update: {
          aspect_ratio?: string
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          model_used?: string | null
          prompt?: string
          started_at?: string | null
          status?: string
          trace_id?: string
          updated_at?: string
          user_id?: string
          video_url?: string | null
        }
        Relationships: []
      }
      war_room_messages: {
        Row: {
          content: string
          created_at: string
          display_name: string
          id: string
          is_ai: boolean
          room_id: string
          user_id: string | null
        }
        Insert: {
          content: string
          created_at?: string
          display_name?: string
          id?: string
          is_ai?: boolean
          room_id: string
          user_id?: string | null
        }
        Update: {
          content?: string
          created_at?: string
          display_name?: string
          id?: string
          is_ai?: boolean
          room_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "war_room_messages_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "war_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      war_room_participants: {
        Row: {
          display_name: string
          id: string
          joined_at: string
          room_id: string
          user_id: string
        }
        Insert: {
          display_name?: string
          id?: string
          joined_at?: string
          room_id: string
          user_id: string
        }
        Update: {
          display_name?: string
          id?: string
          joined_at?: string
          room_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "war_room_participants_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "war_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      war_rooms: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          max_participants: number
          name: string
          owner_id: string
          room_code: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          max_participants?: number
          name?: string
          owner_id: string
          room_code: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          max_participants?: number
          name?: string
          owner_id?: string
          room_code?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      public_shared_conversations: {
        Row: {
          created_at: string | null
          expires_at: string | null
          id: string | null
          is_active: boolean | null
          messages: Json | null
          share_id: string | null
          title: string | null
          view_count: number | null
        }
        Insert: {
          created_at?: string | null
          expires_at?: string | null
          id?: string | null
          is_active?: boolean | null
          messages?: Json | null
          share_id?: string | null
          title?: string | null
          view_count?: number | null
        }
        Update: {
          created_at?: string | null
          expires_at?: string | null
          id?: string | null
          is_active?: boolean | null
          messages?: Json | null
          share_id?: string | null
          title?: string | null
          view_count?: number | null
        }
        Relationships: []
      }
    }
    Functions: {
      add_rank_points: {
        Args: { p_points: number; p_user_id: string }
        Returns: Json
      }
      admin_approve_payment: {
        Args: { p_submission_id: string }
        Returns: Json
      }
      admin_approve_topup: { Args: { p_submission_id: string }; Returns: Json }
      admin_get_all_conversations: {
        Args: never
        Returns: {
          conversation_id: string
          created_at: string
          document_context: Json | null
          id: string
          is_shared: boolean | null
          last_message: string | null
          messages: Json
          share_expires_at: string | null
          share_id: string | null
          title: string
          updated_at: string
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "user_conversations"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      admin_get_conversation_detail: { Args: { p_id: string }; Returns: Json }
      admin_get_conversations_with_users: { Args: never; Returns: Json }
      admin_get_fraud_users: { Args: never; Returns: Json }
      admin_get_user_stats: { Args: never; Returns: Json }
      admin_list_conversations: { Args: { p_limit?: number }; Returns: Json }
      admin_reject_payment: {
        Args: { p_is_fraud?: boolean; p_submission_id: string }
        Returns: Json
      }
      admin_unfraud_user: { Args: { p_user_id: string }; Returns: Json }
      check_fraud_status: { Args: { p_user_id: string }; Returns: boolean }
      check_image_limit: { Args: { p_user_id: string }; Returns: Json }
      check_video_limit: { Args: { p_user_id: string }; Returns: Json }
      get_active_vault_context: { Args: { p_user_id: string }; Returns: Json }
      get_leaderboard: { Args: { p_limit?: number }; Returns: Json }
      get_referral_stats: { Args: { p_user_id: string }; Returns: Json }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      increment_message_count: { Args: { p_user_id: string }; Returns: Json }
      increment_share_view_count: {
        Args: { p_share_id: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "user"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      app_role: ["admin", "user"],
    },
  },
} as const
