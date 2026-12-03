// Tipos do banco. Escrito à mão a partir de supabase/migrations; quando o
// projeto estiver ligado, regenere com:
//   npx supabase gen types typescript --project-id ublmnybcognkqcnpqpnz > app/types/database.types.ts

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type MemberRole = 'personal' | 'nutri' | 'aluno'
export type LinkStatus = 'ativo' | 'pausado' | 'encerrado'
export type PlanKindDb = 'treino' | 'dieta'
export type Sentimento = 'leve' | 'na_medida' | 'pesado'

/** O que o painel /admin recebe de admin_overview(). */
export type AdminOverview = {
  organizations: {
    id: string
    name: string
    created_at: string
    owner_name: string
    owner_email: string
    personais: number
    nutris: number
    alunos: number
    anamneses_enviadas: number
  }[]
  users: {
    id: string
    full_name: string
    email: string
    phone: string | null
    created_at: string | null
    last_sign_in_at: string | null
    confirmed: boolean
    roles: { organization: string; role: MemberRole; is_admin: boolean }[]
  }[]
}

/** Respostas da anamnese (fase 2). Tudo pode ficar vazio até o envio. */
export type AnamneseAnswers = {
  goal: 'emagrecer' | 'massa' | 'condicionamento' | 'saude' | null
  goal_notes: string | null
  sex: 'feminino' | 'masculino' | null
  birth_date: string | null
  height_cm: number | null
  weight_kg: number | null
  training_days: number | null
  training_place: 'academia' | 'casa' | 'livre' | null
  session_minutes: number | null
  training_time: 'manha' | 'tarde' | 'noite' | 'variado' | null
  experience: 'iniciante' | 'intermediario' | 'avancado' | null
  pain: string | null
  conditions: string | null
  medications: string | null
  diet_restrictions: string | null
  food_dislikes: string | null
  meals_per_day: number | null
  water_liters: number | null
  activity_level: 'sedentario' | 'leve' | 'moderado' | 'intenso' | null
  sleep_hours: number | null
  notes: string | null
}

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          full_name: string
          phone: string | null
          timezone: string
          created_at: string
          updated_at: string
        }
        Insert: never
        Update: {
          full_name?: string
          phone?: string | null
          timezone?: string
        }
        Relationships: []
      }
      organizations: {
        Row: {
          id: string
          name: string
          owner_id: string
          created_at: string
        }
        Insert: never
        Update: { name?: string }
        Relationships: []
      }
      memberships: {
        Row: {
          organization_id: string
          user_id: string
          role: MemberRole
          is_admin: boolean
          registry: string | null
          created_at: string
        }
        Insert: never
        Update: never
        Relationships: [
          {
            foreignKeyName: 'memberships_organization_id_fkey'
            columns: ['organization_id']
            isOneToOne: false
            referencedRelation: 'organizations'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'memberships_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      coach_students: {
        Row: {
          organization_id: string
          professional_id: string
          student_id: string
          status: LinkStatus
          since: string
        }
        Insert: never
        Update: { status?: LinkStatus }
        Relationships: [
          {
            foreignKeyName: 'coach_students_professional_id_fkey'
            columns: ['professional_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'coach_students_student_id_fkey'
            columns: ['student_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      invites: {
        Row: {
          id: string
          organization_id: string
          invited_by: string
          role: MemberRole
          name: string | null
          code: string
          expires_at: string
          accepted_by: string | null
          accepted_at: string | null
          created_at: string
        }
        Insert: {
          organization_id: string
          invited_by: string
          role: MemberRole
          name?: string | null
        }
        Update: never
        Relationships: []
      }
      exercises: {
        Row: {
          id: string
          organization_id: string | null
          name_en: string | null
          name_pt: string | null
          category: string | null
          level: string | null
          equipment: string | null
          mechanic: string | null
          force: string | null
          primary_muscles: string[]
          secondary_muscles: string[]
          instructions_en: string[]
          instructions_pt: string[]
          images: string[]
          source: string
          created_at: string
        }
        Insert: {
          id: string
          organization_id?: string | null
          name_en?: string | null
          name_pt?: string | null
          category?: string | null
          level?: string | null
          equipment?: string | null
          primary_muscles?: string[]
          secondary_muscles?: string[]
          instructions_pt?: string[]
          images?: string[]
          source?: string
        }
        Update: {
          name_pt?: string | null
          category?: string | null
          level?: string | null
          equipment?: string | null
          mechanic?: string | null
          force?: string | null
          primary_muscles?: string[]
          secondary_muscles?: string[]
          instructions_pt?: string[]
          images?: string[]
        }
        Relationships: []
      }
      organization_exercises: {
        Row: {
          organization_id: string
          exercise_id: string
          enabled: boolean
          custom_name: string | null
          video_url: string | null
          updated_at: string
        }
        Insert: {
          organization_id: string
          exercise_id: string
          enabled?: boolean
          custom_name?: string | null
          video_url?: string | null
        }
        Update: { enabled?: boolean; custom_name?: string | null; video_url?: string | null }
        Relationships: []
      }
      exercise_swaps: {
        Row: {
          id: string
          organization_id: string
          coach_id: string
          student_id: string
          from_name: string
          to_name: string
          created_at: string
        }
        Insert: {
          organization_id: string
          coach_id: string
          student_id: string
          from_name: string
          to_name: string
        }
        Update: never
        Relationships: []
      }
      agent_rules: {
        Row: {
          id: string
          user_id: string
          kind: PlanKindDb
          from_name: string
          to_name: string
          status: 'ativa' | 'desligada' | 'recusada'
          created_at: string
        }
        Insert: {
          user_id: string
          kind?: PlanKindDb
          from_name: string
          to_name: string
          status?: 'ativa' | 'desligada' | 'recusada'
        }
        Update: { status?: 'ativa' | 'desligada' | 'recusada' }
        Relationships: []
      }
      agent_instructions: {
        Row: { user_id: string; kind: PlanKindDb; instructions: string; updated_at: string }
        Insert: { user_id: string; kind: PlanKindDb; instructions?: string }
        Update: { instructions?: string }
        Relationships: []
      }
      billing_settings: {
        Row: {
          organization_id: string
          pix_key: string | null
          charge_message: string | null
          fixed_cost: number
          updated_at: string
        }
        Insert: {
          organization_id: string
          pix_key?: string | null
          charge_message?: string | null
          fixed_cost?: number
        }
        Update: {
          pix_key?: string | null
          charge_message?: string | null
          fixed_cost?: number
        }
        Relationships: []
      }
      billing_plans: {
        Row: {
          id: string
          organization_id: string
          name: string
          days: number
          created_at: string
        }
        Insert: {
          organization_id: string
          name: string
          days: number
        }
        Update: {
          name?: string
          days?: number
        }
        Relationships: []
      }
      student_billing: {
        Row: {
          organization_id: string
          student_id: string
          plan_id: string | null
          amount: number
          method: string | null
          notes: string | null
          updated_at: string
        }
        Insert: {
          organization_id: string
          student_id: string
          plan_id?: string | null
          amount?: number
          method?: string | null
          notes?: string | null
        }
        Update: {
          plan_id?: string | null
          amount?: number
          method?: string | null
          notes?: string | null
        }
        Relationships: []
      }
      payments: {
        Row: {
          id: string
          organization_id: string
          student_id: string | null
          paid_on: string
          amount: number
          method: string | null
          created_by: string | null
          created_at: string
        }
        Insert: {
          organization_id: string
          student_id: string
          paid_on: string
          amount: number
          method?: string | null
        }
        Update: {
          paid_on?: string
          amount?: number
          method?: string | null
        }
        Relationships: []
      }
      expenses: {
        Row: {
          id: string
          organization_id: string
          spent_on: string
          description: string
          amount: number
          created_by: string | null
          created_at: string
        }
        Insert: {
          organization_id: string
          spent_on: string
          description: string
          amount: number
        }
        Update: {
          spent_on?: string
          description?: string
          amount?: number
        }
        Relationships: []
      }
      schedule_slots: {
        Row: {
          id: string
          organization_id: string
          professional_id: string
          student_id: string
          weekday: number
          starts_at: string
          created_at: string
        }
        Insert: {
          organization_id: string
          professional_id: string
          student_id: string
          weekday: number
          starts_at: string
        }
        Update: {
          weekday?: number
          starts_at?: string
          student_id?: string
        }
        Relationships: []
      }
      slot_exceptions: {
        Row: {
          slot_id: string
          on_date: string
          reason: string | null
          created_by: string | null
          created_at: string
        }
        Insert: {
          slot_id: string
          on_date: string
          reason?: string | null
        }
        Update: {
          reason?: string | null
        }
        Relationships: []
      }
      extra_sessions: {
        Row: {
          id: string
          organization_id: string
          professional_id: string
          student_id: string
          on_date: string
          starts_at: string
          kind: 'reposicao' | 'avulsa'
          created_at: string
        }
        Insert: {
          organization_id: string
          professional_id: string
          student_id: string
          on_date: string
          starts_at: string
          kind?: 'reposicao' | 'avulsa'
        }
        Update: {
          on_date?: string
          starts_at?: string
        }
        Relationships: []
      }
      workout_logs: {
        Row: {
          id: string
          student_id: string
          organization_id: string
          day_index: number
          day_name: string
          exercises: Json
          started_at: string
          finished_at: string | null
          feeling: Sentimento | null
        }
        Insert: {
          student_id: string
          organization_id: string
          day_index: number
          day_name: string
          exercises?: Json
          started_at?: string
        }
        Update: {
          exercises?: Json
          finished_at?: string | null
          feeling?: Sentimento | null
        }
        Relationships: []
      }
      plan_templates: {
        Row: {
          id: string
          organization_id: string | null
          kind: PlanKindDb
          name: string
          description: string | null
          goal: AnamneseAnswers['goal']
          experience: AnamneseAnswers['experience']
          days_per_week: number | null
          place: AnamneseAnswers['training_place']
          content: Json
          times_used: number
          created_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          organization_id: string | null
          kind?: PlanKindDb
          name: string
          description?: string | null
          goal?: AnamneseAnswers['goal']
          experience?: AnamneseAnswers['experience']
          days_per_week?: number | null
          place?: AnamneseAnswers['training_place']
          content: Json
        }
        Update: {
          name?: string
          description?: string | null
          goal?: AnamneseAnswers['goal']
          experience?: AnamneseAnswers['experience']
          days_per_week?: number | null
          place?: AnamneseAnswers['training_place']
          content?: Json
        }
        Relationships: []
      }
      plans: {
        Row: {
          student_id: string
          kind: PlanKindDb
          organization_id: string
          draft: Json | null
          draft_by_agent: boolean
          draft_updated_at: string | null
          draft_updated_by: string | null
          published: Json | null
          published_at: string | null
          published_by: string | null
          template_id: string | null
          /** Início do plano aprovado ('AAAA-MM-DD'). */
          starts_on: string | null
          /** Quando revisar o plano aprovado ('AAAA-MM-DD'). */
          review_on: string | null
          /** O rascunho veio do treino deste aluno (base parecida). */
          base_student_id: string | null
          /** O rascunho como saiu da IA, do modelo ou da base (para achar as trocas do personal). */
          draft_origin: Json | null
          /** Mudanças que a IA fez no último ajuste (MudancaAplicada[]). */
          agent_changes: Json | null
          created_at: string
        }
        Insert: {
          student_id: string
          kind: PlanKindDb
          organization_id: string
          draft?: Json | null
          draft_by_agent?: boolean
          draft_updated_at?: string | null
          draft_updated_by?: string | null
          template_id?: string | null
          base_student_id?: string | null
          draft_origin?: Json | null
          agent_changes?: Json | null
        }
        Update: {
          draft?: Json | null
          draft_by_agent?: boolean
          draft_updated_at?: string | null
          draft_updated_by?: string | null
          template_id?: string | null
          review_on?: string | null
          base_student_id?: string | null
          draft_origin?: Json | null
          agent_changes?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: 'plans_draft_updated_by_fkey'
            columns: ['draft_updated_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'plans_published_by_fkey'
            columns: ['published_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      anamneses: {
        Row: AnamneseAnswers & {
          student_id: string
          organization_id: string
          step: number
          submitted_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: Partial<AnamneseAnswers> & {
          student_id: string
          organization_id: string
          step?: number
        }
        Update: Partial<AnamneseAnswers> & {
          step?: number
          submitted_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'anamneses_student_id_fkey'
            columns: ['student_id']
            isOneToOne: true
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
    }
    Views: { [_ in never]: never }
    Functions: {
      create_organization: {
        Args: { org_name: string; cref?: string | null }
        Returns: string
      }
      get_invite: {
        Args: { invite_code: string }
        Returns: {
          organization_name: string
          role: MemberRole
          invited_by_name: string
          name: string | null
          valid: boolean
        }[]
      }
      accept_invite: {
        Args: { invite_code: string; registry?: string | null }
        Returns: string
      }
      link_student: {
        Args: { org: string; professional: string; student: string }
        Returns: undefined
      }
      can_manage_plan: {
        Args: { org: string; student: string; k: PlanKindDb }
        Returns: boolean
      }
      can_instruct: {
        Args: { k: PlanKindDb }
        Returns: boolean
      }
      treinos_parecidos: {
        Args: { student: string }
        Returns: {
          student_id: string
          full_name: string
          content: Json
          published_at: string
          goal: string | null
          experience: string | null
          training_days: number | null
          training_place: string | null
          session_minutes: number | null
        }[]
      }
      apply_template: {
        Args: { template: string; student: string }
        Returns: Json
      }
      can_author_template: {
        Args: { org: string; k: PlanKindDb }
        Returns: boolean
      }
      approve_plan: {
        Args: { student: string; k: PlanKindDb; starts?: string; review?: string }
        Returns: string
      }
      my_plans: {
        Args: Record<string, never>
        Returns: { kind: PlanKindDb; content: Json; published_at: string; published_by_name: string | null; starts_on: string | null; review_on: string | null }[]
      }
      is_platform_admin: {
        Args: Record<string, never>
        Returns: boolean
      }
      my_billing: {
        Args: Record<string, never>
        Returns: {
          plan_name: string | null
          plan_days: number | null
          amount: number
          method: string | null
          last_paid_on: string | null
          pix_key: string | null
          organization_name: string
        }[]
      }
      can_manage_billing: {
        Args: { org: string; student: string }
        Returns: boolean
      }
      admin_overview: {
        Args: Record<string, never>
        Returns: AdminOverview
      }
    }
    Enums: {
      member_role: MemberRole
      link_status: LinkStatus
      plan_kind: PlanKindDb
    }
    CompositeTypes: { [_ in never]: never }
  }
}
