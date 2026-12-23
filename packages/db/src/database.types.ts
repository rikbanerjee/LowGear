// Regenerate with `pnpm db:types` after every migration.
export type Database = {
  public: {
    Tables: {
      branding: {
        Row: {
          accent_color: string
          cover_url: string | null
          font: string | null
          logo_url: string | null
          primary_color: string
          restaurant_id: string
        }
        Insert: {
          accent_color?: string
          cover_url?: string | null
          font?: string | null
          logo_url?: string | null
          primary_color?: string
          restaurant_id: string
        }
        Update: {
          accent_color?: string
          cover_url?: string | null
          font?: string | null
          logo_url?: string | null
          primary_color?: string
          restaurant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "branding_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: true
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      opening_hours: {
        Row: {
          closes_at: string
          id: string
          opens_at: string
          restaurant_id: string
          weekday: number
        }
        Insert: {
          closes_at: string
          id?: string
          opens_at: string
          restaurant_id: string
          weekday: number
        }
        Update: {
          closes_at?: string
          id?: string
          opens_at?: string
          restaurant_id?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "opening_hours_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_members: {
        Row: {
          created_at: string
          restaurant_id: string
          role: Database["public"]["Enums"]["member_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          restaurant_id: string
          role: Database["public"]["Enums"]["member_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          restaurant_id?: string
          role?: Database["public"]["Enums"]["member_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_members_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurants: {
        Row: {
          address: string | null
          agent_ordering_enabled: boolean
          created_at: string
          cuisine: string
          description: string
          id: string
          lat: number | null
          lng: number | null
          name: string
          ordering_paused: boolean
          phone: string | null
          slug: string
          status: Database["public"]["Enums"]["restaurant_status"]
          timezone: string
        }
        Insert: {
          address?: string | null
          agent_ordering_enabled?: boolean
          created_at?: string
          cuisine?: string
          description?: string
          id?: string
          lat?: number | null
          lng?: number | null
          name: string
          ordering_paused?: boolean
          phone?: string | null
          slug: string
          status?: Database["public"]["Enums"]["restaurant_status"]
          timezone?: string
        }
        Update: {
          address?: string | null
          agent_ordering_enabled?: boolean
          created_at?: string
          cuisine?: string
          description?: string
          id?: string
          lat?: number | null
          lng?: number | null
          name?: string
          ordering_paused?: boolean
          phone?: string | null
          slug?: string
          status?: Database["public"]["Enums"]["restaurant_status"]
          timezone?: string
        }
        Relationships: []
      }
      special_hours: {
        Row: {
          closes_at: string | null
          date: string
          id: string
          note: string | null
          opens_at: string | null
          restaurant_id: string
        }
        Insert: {
          closes_at?: string | null
          date: string
          id?: string
          note?: string | null
          opens_at?: string | null
          restaurant_id: string
        }
        Update: {
          closes_at?: string | null
          date?: string
          id?: string
          note?: string | null
          opens_at?: string | null
          restaurant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "special_hours_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: { [_ in never]: never }
    Functions: { [_ in never]: never }
    Enums: {
      member_role: "owner" | "manager" | "staff"
      restaurant_status: "draft" | "published" | "suspended"
    }
    CompositeTypes: { [_ in never]: never }
  }
}
