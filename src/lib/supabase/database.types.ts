export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export interface Database {
  public: {
    Tables: {
      games: {
        Row: {
          id: string;
          owner_id: string;
          type: string;
          title: string;
          settings: Json;
          words: Json;
          is_public: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          type: string;
          title: string;
          settings?: Json;
          words?: Json;
          is_public?: boolean;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["games"]["Insert"]>;
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          full_name: string;
          avatar_path: string | null;
          role: "super_admin" | "admin" | "teacher";
          locale: string;
          theme: string;
          notification_preferences: Json;
          created_at: string;
          updated_at: string;
          last_activity_at: string | null;
        };
        Insert: {
          id: string;
          full_name?: string;
          avatar_path?: string | null;
          role?: "super_admin" | "admin" | "teacher";
          locale?: string;
          theme?: string;
          notification_preferences?: Json;
          created_at?: string;
          updated_at?: string;
          last_activity_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["profiles"]["Insert"]>;
        Relationships: [];
      };
      user_documents: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          document_type: string;
          subject: string;
          content: Json;
          is_favorite: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          title: string;
          document_type: string;
          subject?: string;
          content?: Json;
          is_favorite?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["user_documents"]["Insert"]>;
        Relationships: [];
      };
      support_conversations: {
        Row: {
          id: string;
          user_id: string;
          subject: string;
          status: "open" | "closed";
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          subject: string;
          status?: "open" | "closed";
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["support_conversations"]["Insert"]>;
        Relationships: [];
      };
      support_messages: {
        Row: {
          id: string;
          conversation_id: string;
          sender_id: string;
          body: string;
          read_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          conversation_id: string;
          sender_id: string;
          body: string;
          read_at?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["support_messages"]["Insert"]>;
        Relationships: [];
      };
      notifications: {
        Row: {
          id: string;
          user_id: string;
          kind: string;
          title: string;
          body: string;
          href: string | null;
          metadata: Json;
          read_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          kind: string;
          title: string;
          body?: string;
          href?: string | null;
          metadata?: Json;
          read_at?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["notifications"]["Insert"]>;
        Relationships: [];
      };
      activity_logs: {
        Row: {
          id: string;
          actor_id: string | null;
          action: string;
          target_user_id: string | null;
          metadata: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          actor_id?: string | null;
          action: string;
          target_user_id?: string | null;
          metadata?: Json;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["activity_logs"]["Insert"]>;
        Relationships: [];
      };
      platform_settings: {
        Row: {
          key: string;
          value: Json;
          updated_by: string | null;
          updated_at: string;
        };
        Insert: {
          key: string;
          value?: Json;
          updated_by?: string | null;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["platform_settings"]["Insert"]>;
        Relationships: [];
      };
      quiz_sessions: {
        Row: {
          id: string;
          teacher_id: string;
          code: string;
          title: string;
          quiz: Json;
          status: "waiting" | "active" | "closed";
          current_question_index: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          teacher_id: string;
          code: string;
          title: string;
          quiz: Json;
          status?: "waiting" | "active" | "closed";
          current_question_index?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["quiz_sessions"]["Insert"]>;
        Relationships: [];
      };
      quiz_participants: {
        Row: {
          id: string;
          session_id: string;
          display_name: string;
          joined_at: string;
        };
        Insert: {
          id?: string;
          session_id: string;
          display_name: string;
          joined_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["quiz_participants"]["Insert"]>;
        Relationships: [];
      };
      quiz_answers: {
        Row: {
          id: string;
          participant_id: string;
          question_id: string;
          response: Json;
          is_correct: boolean;
          points_awarded: number;
          answered_at: string;
        };
        Insert: {
          id?: string;
          participant_id: string;
          question_id: string;
          response: Json;
          is_correct: boolean;
          points_awarded: number;
          answered_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["quiz_answers"]["Insert"]>;
        Relationships: [];
      };
      ai_conversations: {
        Row: {
          id: string;
          teacher_id: string;
          title: string;
          mode: "assistant" | "lesson_plan" | "open_lesson" | "tasks" | "presentation" | "document";
          context: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          teacher_id: string;
          title: string;
          mode?: "assistant" | "lesson_plan" | "open_lesson" | "tasks" | "presentation" | "document";
          context?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["ai_conversations"]["Insert"]>;
        Relationships: [];
      };
      ai_messages: {
        Row: {
          id: string;
          conversation_id: string;
          teacher_id: string;
          role: "user" | "assistant";
          content: string;
          status: "complete" | "failed";
          attachments: Json;
          metadata: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          conversation_id: string;
          teacher_id: string;
          role: "user" | "assistant";
          content: string;
          status?: "complete" | "failed";
          attachments?: Json;
          metadata?: Json;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["ai_messages"]["Insert"]>;
        Relationships: [];
      };
      ai_usage_logs: {
        Row: {
          id: string;
          teacher_id: string;
          provider: string;
          model: string;
          operation: string;
          status: "started" | "complete" | "failed" | "cancelled";
          usage_metadata: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          teacher_id: string;
          provider: string;
          model: string;
          operation: string;
          status: "started" | "complete" | "failed" | "cancelled";
          usage_metadata?: Json;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["ai_usage_logs"]["Insert"]>;
        Relationships: [];
      };
      generated_assets: {
        Row: {
          id: string;
          teacher_id: string;
          asset_type: "image";
          title: string;
          storage_path: string;
          prompt: string;
          model: string;
          metadata: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          teacher_id: string;
          asset_type: "image";
          title: string;
          storage_path: string;
          prompt: string;
          model: string;
          metadata?: Json;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["generated_assets"]["Insert"]>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      consume_request_limit: {
        Args: { p_key: string; p_limit: number };
        Returns: boolean;
      };
      start_ai_usage: {
        Args: {
          p_teacher_id: string;
          p_provider: string;
          p_model: string;
          p_operation: string;
          p_usage_metadata: Json;
        };
        Returns: string;
      };
      create_platform_notification: {
        Args: {
          p_user_id: string;
          p_kind: string;
          p_title: string;
          p_body?: string;
          p_href?: string | null;
          p_metadata?: Json;
        };
        Returns: string | null;
      };
      create_support_conversation: {
        Args: { p_subject: string; p_body: string };
        Returns: string;
      };
      notify_platform_admins: {
        Args: {
          p_kind: string;
          p_title: string;
          p_body?: string;
          p_href?: string | null;
          p_metadata?: Json;
        };
        Returns: number;
      };
      notify_support_admins: {
        Args: {
          p_conversation_id: string;
          p_message_id: string;
        };
        Returns: number;
      };
      touch_profile_activity: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };
      ensure_own_profile: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };
      get_platform_analytics: {
        Args: { p_days?: number };
        Returns: Json;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
