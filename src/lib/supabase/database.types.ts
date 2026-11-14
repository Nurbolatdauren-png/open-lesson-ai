export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export interface Database {
  public: {
    Tables: {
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
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
