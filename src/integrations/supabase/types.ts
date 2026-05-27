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
      abuse_rate_limit_events: {
        Row: {
          created_at: string
          id: string
          identifier_hash: string
          metadata: Json
          scope: string
        }
        Insert: {
          created_at?: string
          id?: string
          identifier_hash: string
          metadata?: Json
          scope: string
        }
        Update: {
          created_at?: string
          id?: string
          identifier_hash?: string
          metadata?: Json
          scope?: string
        }
        Relationships: []
      }
      admin_logs: {
        Row: {
          action: string
          admin_id: string
          created_at: string
          details: Json | null
          id: string
          target_id: string | null
          target_type: string | null
        }
        Insert: {
          action: string
          admin_id: string
          created_at?: string
          details?: Json | null
          id?: string
          target_id?: string | null
          target_type?: string | null
        }
        Update: {
          action?: string
          admin_id?: string
          created_at?: string
          details?: Json | null
          id?: string
          target_id?: string | null
          target_type?: string | null
        }
        Relationships: []
      }
      agendamentos: {
        Row: {
          aceite_termos: boolean | null
          cliente_email: string | null
          cliente_nome: string
          cliente_telefone: string
          created_at: string
          cupom_aplicado: string | null
          data_fim: string
          data_hora: string
          id: string
          observacoes: string | null
          prestador_id: string
          profissional_id: string | null
          servico_id: string
          status: Database["public"]["Enums"]["status_agendamento"] | null
          token_avaliacao: string | null
          token_cancelamento: string | null
          updated_at: string
          valor_desconto: number | null
          valor_final: number | null
          valor_pago: number | null
        }
        Insert: {
          aceite_termos?: boolean | null
          cliente_email?: string | null
          cliente_nome: string
          cliente_telefone: string
          created_at?: string
          cupom_aplicado?: string | null
          data_fim: string
          data_hora: string
          id?: string
          observacoes?: string | null
          prestador_id: string
          profissional_id?: string | null
          servico_id: string
          status?: Database["public"]["Enums"]["status_agendamento"] | null
          token_avaliacao?: string | null
          token_cancelamento?: string | null
          updated_at?: string
          valor_desconto?: number | null
          valor_final?: number | null
          valor_pago?: number | null
        }
        Update: {
          aceite_termos?: boolean | null
          cliente_email?: string | null
          cliente_nome?: string
          cliente_telefone?: string
          created_at?: string
          cupom_aplicado?: string | null
          data_fim?: string
          data_hora?: string
          id?: string
          observacoes?: string | null
          prestador_id?: string
          profissional_id?: string | null
          servico_id?: string
          status?: Database["public"]["Enums"]["status_agendamento"] | null
          token_avaliacao?: string | null
          token_cancelamento?: string | null
          updated_at?: string
          valor_desconto?: number | null
          valor_final?: number | null
          valor_pago?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "agendamentos_profissional_id_fkey"
            columns: ["profissional_id"]
            isOneToOne: false
            referencedRelation: "profissionais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agendamentos_servico_id_fkey"
            columns: ["servico_id"]
            isOneToOne: false
            referencedRelation: "servicos"
            referencedColumns: ["id"]
          },
        ]
      }
      avaliacoes: {
        Row: {
          agendamento_id: string
          cliente_nome: string
          comentario: string | null
          created_at: string
          id: string
          nota: number
          prestador_id: string
          profissional_id: string | null
          token: string | null
        }
        Insert: {
          agendamento_id: string
          cliente_nome: string
          comentario?: string | null
          created_at?: string
          id?: string
          nota: number
          prestador_id: string
          profissional_id?: string | null
          token?: string | null
        }
        Update: {
          agendamento_id?: string
          cliente_nome?: string
          comentario?: string | null
          created_at?: string
          id?: string
          nota?: number
          prestador_id?: string
          profissional_id?: string | null
          token?: string | null
        }
        Relationships: []
      }
      bloqueio_horario: {
        Row: {
          ativo: boolean | null
          created_at: string
          data_fim: string
          data_inicio: string
          id: string
          motivo: string
          prestador_id: string
          profissional_id: string | null
          tipo: Database["public"]["Enums"]["tipo_bloqueio"] | null
        }
        Insert: {
          ativo?: boolean | null
          created_at?: string
          data_fim: string
          data_inicio: string
          id?: string
          motivo: string
          prestador_id: string
          profissional_id?: string | null
          tipo?: Database["public"]["Enums"]["tipo_bloqueio"] | null
        }
        Update: {
          ativo?: boolean | null
          created_at?: string
          data_fim?: string
          data_inicio?: string
          id?: string
          motivo?: string
          prestador_id?: string
          profissional_id?: string | null
          tipo?: Database["public"]["Enums"]["tipo_bloqueio"] | null
        }
        Relationships: [
          {
            foreignKeyName: "bloqueio_horario_profissional_id_fkey"
            columns: ["profissional_id"]
            isOneToOne: false
            referencedRelation: "profissionais"
            referencedColumns: ["id"]
          },
        ]
      }
      client_notes: {
        Row: {
          client_phone: string
          created_at: string
          id: string
          note: string | null
          tags: string[]
          updated_at: string
          user_id: string
        }
        Insert: {
          client_phone: string
          created_at?: string
          id?: string
          note?: string | null
          tags?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          client_phone?: string
          created_at?: string
          id?: string
          note?: string | null
          tags?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      client_profiles: {
        Row: {
          birthday: string | null
          client_phone: string
          created_at: string
          id: string
          loyalty_reward_claimed: boolean
          loyalty_threshold: number
          loyalty_visits: number
          updated_at: string
          user_id: string
        }
        Insert: {
          birthday?: string | null
          client_phone: string
          created_at?: string
          id?: string
          loyalty_reward_claimed?: boolean
          loyalty_threshold?: number
          loyalty_visits?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          birthday?: string | null
          client_phone?: string
          created_at?: string
          id?: string
          loyalty_reward_claimed?: boolean
          loyalty_threshold?: number
          loyalty_visits?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      client_segments: {
        Row: {
          created_at: string
          filters: Json
          id: string
          name: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          filters?: Json
          id?: string
          name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          filters?: Json
          id?: string
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      configuracao_horario: {
        Row: {
          ativo: boolean | null
          created_at: string
          dia_semana: number
          horario_fim: string
          horario_inicio: string
          id: string
          intervalo_fim: string | null
          intervalo_inicio: string | null
          prestador_id: string
          profissional_id: string | null
          tempo_buffer: number | null
        }
        Insert: {
          ativo?: boolean | null
          created_at?: string
          dia_semana: number
          horario_fim: string
          horario_inicio: string
          id?: string
          intervalo_fim?: string | null
          intervalo_inicio?: string | null
          prestador_id: string
          profissional_id?: string | null
          tempo_buffer?: number | null
        }
        Update: {
          ativo?: boolean | null
          created_at?: string
          dia_semana?: number
          horario_fim?: string
          horario_inicio?: string
          id?: string
          intervalo_fim?: string | null
          intervalo_inicio?: string | null
          prestador_id?: string
          profissional_id?: string | null
          tempo_buffer?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "configuracao_horario_profissional_id_fkey"
            columns: ["profissional_id"]
            isOneToOne: false
            referencedRelation: "profissionais"
            referencedColumns: ["id"]
          },
        ]
      }
      cupons: {
        Row: {
          ativo: boolean | null
          codigo: string
          created_at: string
          data_validade: string | null
          id: string
          prestador_id: string
          tipo_desconto: Database["public"]["Enums"]["tipo_desconto"]
          usos_atuais: number | null
          usos_maximos: number | null
          valor_desconto: number
        }
        Insert: {
          ativo?: boolean | null
          codigo: string
          created_at?: string
          data_validade?: string | null
          id?: string
          prestador_id: string
          tipo_desconto: Database["public"]["Enums"]["tipo_desconto"]
          usos_atuais?: number | null
          usos_maximos?: number | null
          valor_desconto: number
        }
        Update: {
          ativo?: boolean | null
          codigo?: string
          created_at?: string
          data_validade?: string | null
          id?: string
          prestador_id?: string
          tipo_desconto?: Database["public"]["Enums"]["tipo_desconto"]
          usos_atuais?: number | null
          usos_maximos?: number | null
          valor_desconto?: number
        }
        Relationships: []
      }
      external_api_keys: {
        Row: {
          created_at: string
          id: string
          key_hash: string
          key_prefix: string
          last_used_at: string | null
          name: string
          revoked_at: string | null
          scopes: string[]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          key_hash: string
          key_prefix: string
          last_used_at?: string | null
          name?: string
          revoked_at?: string | null
          scopes?: string[]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          key_hash?: string
          key_prefix?: string
          last_used_at?: string | null
          name?: string
          revoked_at?: string | null
          scopes?: string[]
          user_id?: string
        }
        Relationships: []
      }
      loja_publica: {
        Row: {
          agendamentos: Json | null
          ativa: boolean | null
          bloqueios_horario: Json | null
          configuracoes_horario_json: string | null
          created_at: string
          id: string
          prestador_id: string
          prestador_info: Json | null
          profissionais: Json | null
          servicos: Json | null
          slug: string | null
          updated_at: string
        }
        Insert: {
          agendamentos?: Json | null
          ativa?: boolean | null
          bloqueios_horario?: Json | null
          configuracoes_horario_json?: string | null
          created_at?: string
          id?: string
          prestador_id: string
          prestador_info?: Json | null
          profissionais?: Json | null
          servicos?: Json | null
          slug?: string | null
          updated_at?: string
        }
        Update: {
          agendamentos?: Json | null
          ativa?: boolean | null
          bloqueios_horario?: Json | null
          configuracoes_horario_json?: string | null
          created_at?: string
          id?: string
          prestador_id?: string
          prestador_info?: Json | null
          profissionais?: Json | null
          servicos?: Json | null
          slug?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      platform_notifications: {
        Row: {
          admin_id: string
          created_at: string
          id: string
          message: string
          read_by: string[] | null
          target: Database["public"]["Enums"]["notification_target"]
          title: string
        }
        Insert: {
          admin_id: string
          created_at?: string
          id?: string
          message: string
          read_by?: string[] | null
          target?: Database["public"]["Enums"]["notification_target"]
          title: string
        }
        Update: {
          admin_id?: string
          created_at?: string
          id?: string
          message?: string
          read_by?: string[] | null
          target?: Database["public"]["Enums"]["notification_target"]
          title?: string
        }
        Relationships: []
      }
      platform_settings: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value: Json
        }
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value?: Json
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: Json
        }
        Relationships: []
      }
      profiles: {
        Row: {
          banner_url: string | null
          bloqueado: boolean
          bloqueado_em: string | null
          cor_fundo: string | null
          cor_primaria: string | null
          cor_secundaria: string | null
          created_at: string
          descricao_negocio: string | null
          email: string | null
          endereco: string | null
          facebook: string | null
          full_name: string | null
          id: string
          instagram: string | null
          logo_url: string | null
          motivo_bloqueio: string | null
          nome_negocio: string | null
          politica_cancelamento: string | null
          politica_privacidade: string | null
          telefone: string | null
          termos_uso: string | null
          updated_at: string
          whatsapp: string | null
        }
        Insert: {
          banner_url?: string | null
          bloqueado?: boolean
          bloqueado_em?: string | null
          cor_fundo?: string | null
          cor_primaria?: string | null
          cor_secundaria?: string | null
          created_at?: string
          descricao_negocio?: string | null
          email?: string | null
          endereco?: string | null
          facebook?: string | null
          full_name?: string | null
          id: string
          instagram?: string | null
          logo_url?: string | null
          motivo_bloqueio?: string | null
          nome_negocio?: string | null
          politica_cancelamento?: string | null
          politica_privacidade?: string | null
          telefone?: string | null
          termos_uso?: string | null
          updated_at?: string
          whatsapp?: string | null
        }
        Update: {
          banner_url?: string | null
          bloqueado?: boolean
          bloqueado_em?: string | null
          cor_fundo?: string | null
          cor_primaria?: string | null
          cor_secundaria?: string | null
          created_at?: string
          descricao_negocio?: string | null
          email?: string | null
          endereco?: string | null
          facebook?: string | null
          full_name?: string | null
          id?: string
          instagram?: string | null
          logo_url?: string | null
          motivo_bloqueio?: string | null
          nome_negocio?: string | null
          politica_cancelamento?: string | null
          politica_privacidade?: string | null
          telefone?: string | null
          termos_uso?: string | null
          updated_at?: string
          whatsapp?: string | null
        }
        Relationships: []
      }
      profissionais: {
        Row: {
          ativo: boolean | null
          cor: string | null
          created_at: string
          descricao: string | null
          email: string | null
          foto_perfil_url: string | null
          id: string
          nome: string
          owner_id: string
          percentual_comissao: number | null
          servicos_ids: string[] | null
          telefone: string | null
          tipo_pagamento: Database["public"]["Enums"]["tipo_pagamento"] | null
          updated_at: string
          valor_fixo: number | null
        }
        Insert: {
          ativo?: boolean | null
          cor?: string | null
          created_at?: string
          descricao?: string | null
          email?: string | null
          foto_perfil_url?: string | null
          id?: string
          nome: string
          owner_id: string
          percentual_comissao?: number | null
          servicos_ids?: string[] | null
          telefone?: string | null
          tipo_pagamento?: Database["public"]["Enums"]["tipo_pagamento"] | null
          updated_at?: string
          valor_fixo?: number | null
        }
        Update: {
          ativo?: boolean | null
          cor?: string | null
          created_at?: string
          descricao?: string | null
          email?: string | null
          foto_perfil_url?: string | null
          id?: string
          nome?: string
          owner_id?: string
          percentual_comissao?: number | null
          servicos_ids?: string[] | null
          telefone?: string | null
          tipo_pagamento?: Database["public"]["Enums"]["tipo_pagamento"] | null
          updated_at?: string
          valor_fixo?: number | null
        }
        Relationships: []
      }
      servicos: {
        Row: {
          ativo: boolean | null
          categoria: string | null
          cor: string | null
          created_at: string
          descricao: string | null
          duracao: number
          id: string
          imagem_url: string | null
          imagens_adicionais: string[] | null
          nome: string
          preco: number
          prestador_id: string
          updated_at: string
        }
        Insert: {
          ativo?: boolean | null
          categoria?: string | null
          cor?: string | null
          created_at?: string
          descricao?: string | null
          duracao?: number
          id?: string
          imagem_url?: string | null
          imagens_adicionais?: string[] | null
          nome: string
          preco?: number
          prestador_id: string
          updated_at?: string
        }
        Update: {
          ativo?: boolean | null
          categoria?: string | null
          cor?: string | null
          created_at?: string
          descricao?: string | null
          duracao?: number
          id?: string
          imagem_url?: string | null
          imagens_adicionais?: string[] | null
          nome?: string
          preco?: number
          prestador_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      zapi_instances: {
        Row: {
          connected: boolean
          created_at: string
          id: string
          instance_id: string
          instance_name: string | null
          instance_token: string
          message_templates: Json
          phone_connected: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          connected?: boolean
          created_at?: string
          id?: string
          instance_id: string
          instance_name?: string | null
          instance_token: string
          message_templates?: Json
          phone_connected?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          connected?: boolean
          created_at?: string
          id?: string
          instance_id?: string
          instance_name?: string | null
          instance_token?: string
          message_templates?: Json
          phone_connected?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      zapi_message_log: {
        Row: {
          agendamento_id: string
          error_details: string | null
          id: string
          sent_at: string
          status: string
          telefone_destino: string
          tipo: string
          user_id: string
        }
        Insert: {
          agendamento_id: string
          error_details?: string | null
          id?: string
          sent_at?: string
          status?: string
          telefone_destino: string
          tipo: string
          user_id: string
        }
        Update: {
          agendamento_id?: string
          error_details?: string | null
          id?: string
          sent_at?: string
          status?: string
          telefone_destino?: string
          tipo?: string
          user_id?: string
        }
        Relationships: []
      }
      zapi_messages: {
        Row: {
          body: string | null
          contact_name: string | null
          created_at: string
          direction: string
          id: string
          is_automation: boolean
          media_mime: string | null
          media_url: string | null
          message_type: string
          phone: string
          user_id: string
          zapi_message_id: string | null
        }
        Insert: {
          body?: string | null
          contact_name?: string | null
          created_at?: string
          direction: string
          id?: string
          is_automation?: boolean
          media_mime?: string | null
          media_url?: string | null
          message_type?: string
          phone: string
          user_id: string
          zapi_message_id?: string | null
        }
        Update: {
          body?: string | null
          contact_name?: string | null
          created_at?: string
          direction?: string
          id?: string
          is_automation?: boolean
          media_mime?: string | null
          media_url?: string | null
          message_type?: string
          phone?: string
          user_id?: string
          zapi_message_id?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      cancel_by_token: { Args: { p_token: string }; Returns: boolean }
      create_public_agendamento: {
        Args: {
          p_aceite_termos?: boolean
          p_cliente_email?: string
          p_cliente_nome: string
          p_cliente_telefone: string
          p_cupom_codigo?: string
          p_data_hora: string
          p_observacoes?: string
          p_prestador_id: string
          p_profissional_id: string
          p_servico_id: string
        }
        Returns: {
          id: string
          token_avaliacao: string
          token_cancelamento: string
        }[]
      }
      enforce_abuse_rate_limit: {
        Args: {
          p_identifier: string
          p_max_attempts: number
          p_metadata?: Json
          p_scope: string
          p_window: string
        }
        Returns: undefined
      }
      generate_slug: { Args: { input_text: string }; Returns: string }
      get_agendamento_by_cancel_token: {
        Args: { p_token: string }
        Returns: {
          cliente_email: string
          cliente_nome: string
          cliente_telefone: string
          data_fim: string
          data_hora: string
          id: string
          observacoes: string
          prestador_id: string
          profissional_id: string
          servico_id: string
          status: Database["public"]["Enums"]["status_agendamento"]
          valor_final: number
        }[]
      }
      get_agendamento_by_eval_token: {
        Args: { p_token: string }
        Returns: {
          data_hora: string
          id: string
          prestador_id: string
          profissional_id: string
          servico_id: string
          status: Database["public"]["Enums"]["status_agendamento"]
        }[]
      }
      get_client_summary: {
        Args: { p_prestador_id: string }
        Returns: {
          cliente_email: string
          cliente_nome: string
          cliente_telefone: string
          dias_desde_ultimo: number
          nota_media: number
          primeiro_agendamento: string
          status_cliente: string
          ticket_medio: number
          total_agendamentos: number
          total_cancelamentos: number
          total_gasto: number
          ultimo_agendamento: string
        }[]
      }
      get_public_avaliacoes: {
        Args: { p_prestador_id: string }
        Returns: {
          agendamento_id: string
          cliente_nome: string
          comentario: string
          created_at: string
          id: string
          nota: number
          prestador_id: string
          profissional_id: string
        }[]
      }
      get_public_bloqueios: {
        Args: { p_prestador_id: string }
        Returns: {
          ativo: boolean
          data_fim: string
          data_inicio: string
          id: string
          prestador_id: string
          profissional_id: string
          tipo: Database["public"]["Enums"]["tipo_bloqueio"]
        }[]
      }
      get_public_servico_info: {
        Args: { p_servico_id: string }
        Returns: {
          duracao: number
          id: string
          nome: string
          preco: number
        }[]
      }
      get_slots_for_date: {
        Args: {
          p_date_end: string
          p_date_start: string
          p_prestador_id: string
        }
        Returns: {
          data_fim: string
          data_hora: string
          profissional_id: string
          status: Database["public"]["Enums"]["status_agendamento"]
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      increment_cupom_uso: { Args: { p_cupom_id: string }; Returns: undefined }
      submit_review: {
        Args: { p_comentario?: string; p_nota: number; p_token: string }
        Returns: boolean
      }
      sync_loja_publica: {
        Args: { p_prestador_id: string }
        Returns: undefined
      }
      validate_cupom: {
        Args: { p_codigo: string; p_prestador_id: string }
        Returns: {
          ativo: boolean
          codigo: string
          data_validade: string
          id: string
          tipo_desconto: Database["public"]["Enums"]["tipo_desconto"]
          usos_atuais: number
          usos_maximos: number
          valor_desconto: number
        }[]
      }
    }
    Enums: {
      app_role: "admin" | "user"
      notification_target: "all" | "prestadores"
      status_agendamento: "agendado" | "confirmado" | "realizado" | "cancelado"
      tipo_bloqueio: "pausa" | "compromisso" | "indisponivel" | "manutencao"
      tipo_desconto: "percentual" | "fixo"
      tipo_pagamento: "fixo" | "percentual"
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
      notification_target: ["all", "prestadores"],
      status_agendamento: ["agendado", "confirmado", "realizado", "cancelado"],
      tipo_bloqueio: ["pausa", "compromisso", "indisponivel", "manutencao"],
      tipo_desconto: ["percentual", "fixo"],
      tipo_pagamento: ["fixo", "percentual"],
    },
  },
} as const
