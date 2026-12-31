export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      board_sessions: {
        Row: {
          id: string;
          last_seen: string;
          restaurant_id: string;
          started_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          id: string;
          last_seen?: string;
          restaurant_id: string;
          started_at?: string;
          user_id: string;
        };
        Update: {
          id?: string;
          last_seen?: string;
          restaurant_id?: string;
          started_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "board_sessions_restaurant_id_fkey";
            columns: ["restaurant_id"];
            isOneToOne: false;
            referencedRelation: "restaurants";
            referencedColumns: ["id"];
          },
        ];
      };
      branding: {
        Row: {
          accent_color: string;
          announcement: string;
          cover_url: string | null;
          faqs: NonNullable<Json>;
          headline: string;
          logo_url: string | null;
          offers_catering: boolean;
          owner_photo_url: string | null;
          primary_color: string;
          restaurant_id: string;
          story: string;
          story_by: string;
          style: string;
        };
        ComputedFields: never;
        Insert: {
          accent_color?: string;
          announcement?: string;
          cover_url?: string | null;
          faqs?: NonNullable<Json>;
          headline?: string;
          logo_url?: string | null;
          offers_catering?: boolean;
          owner_photo_url?: string | null;
          primary_color?: string;
          restaurant_id: string;
          story?: string;
          story_by?: string;
          style?: string;
        };
        Update: {
          accent_color?: string;
          announcement?: string;
          cover_url?: string | null;
          faqs?: NonNullable<Json>;
          headline?: string;
          logo_url?: string | null;
          offers_catering?: boolean;
          owner_photo_url?: string | null;
          primary_color?: string;
          restaurant_id?: string;
          story?: string;
          story_by?: string;
          style?: string;
        };
        Relationships: [
          {
            foreignKeyName: "branding_restaurant_id_fkey";
            columns: ["restaurant_id"];
            isOneToOne: true;
            referencedRelation: "restaurants";
            referencedColumns: ["id"];
          },
        ];
      };
      customer_consents: {
        Row: {
          channel: Database["public"]["Enums"]["contact_channel"];
          customer_id: string;
          granted_at: string;
          id: string;
          restaurant_id: string;
          revoked_at: string | null;
          wording: string;
        };
        ComputedFields: never;
        Insert: {
          channel: Database["public"]["Enums"]["contact_channel"];
          customer_id: string;
          granted_at?: string;
          id?: string;
          restaurant_id: string;
          revoked_at?: string | null;
          wording: string;
        };
        Update: {
          channel?: Database["public"]["Enums"]["contact_channel"];
          customer_id?: string;
          granted_at?: string;
          id?: string;
          restaurant_id?: string;
          revoked_at?: string | null;
          wording?: string;
        };
        Relationships: [
          {
            foreignKeyName: "customer_consents_restaurant_id_customer_id_fkey";
            columns: ["restaurant_id", "customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["restaurant_id", "id"];
          },
          {
            foreignKeyName: "customer_consents_restaurant_id_fkey";
            columns: ["restaurant_id"];
            isOneToOne: false;
            referencedRelation: "restaurants";
            referencedColumns: ["id"];
          },
        ];
      };
      customers: {
        Row: {
          created_at: string;
          email: string | null;
          id: string;
          name: string;
          phone: string | null;
          restaurant_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          email?: string | null;
          id?: string;
          name: string;
          phone?: string | null;
          restaurant_id: string;
        };
        Update: {
          created_at?: string;
          email?: string | null;
          id?: string;
          name?: string;
          phone?: string | null;
          restaurant_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "customers_restaurant_id_fkey";
            columns: ["restaurant_id"];
            isOneToOne: false;
            referencedRelation: "restaurants";
            referencedColumns: ["id"];
          },
        ];
      };
      menu_categories: {
        Row: {
          description: string;
          id: string;
          is_active: boolean;
          name: string;
          position: number;
          restaurant_id: string;
        };
        ComputedFields: never;
        Insert: {
          description?: string;
          id?: string;
          is_active?: boolean;
          name: string;
          position?: number;
          restaurant_id: string;
        };
        Update: {
          description?: string;
          id?: string;
          is_active?: boolean;
          name?: string;
          position?: number;
          restaurant_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "menu_categories_restaurant_id_fkey";
            columns: ["restaurant_id"];
            isOneToOne: false;
            referencedRelation: "restaurants";
            referencedColumns: ["id"];
          },
        ];
      };
      menu_item_modifier_groups: {
        Row: {
          group_id: string;
          item_id: string;
          position: number;
          restaurant_id: string;
        };
        ComputedFields: never;
        Insert: {
          group_id: string;
          item_id: string;
          position?: number;
          restaurant_id: string;
        };
        Update: {
          group_id?: string;
          item_id?: string;
          position?: number;
          restaurant_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "menu_item_modifier_groups_restaurant_id_fkey";
            columns: ["restaurant_id"];
            isOneToOne: false;
            referencedRelation: "restaurants";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "menu_item_modifier_groups_restaurant_id_group_id_fkey";
            columns: ["restaurant_id", "group_id"];
            isOneToOne: false;
            referencedRelation: "modifier_groups";
            referencedColumns: ["restaurant_id", "id"];
          },
          {
            foreignKeyName: "menu_item_modifier_groups_restaurant_id_item_id_fkey";
            columns: ["restaurant_id", "item_id"];
            isOneToOne: false;
            referencedRelation: "menu_items";
            referencedColumns: ["restaurant_id", "id"];
          },
        ];
      };
      menu_items: {
        Row: {
          allergens: string[] | null;
          category_id: string;
          description: string;
          dietary_tags: string[];
          id: string;
          is_available: boolean;
          name: string;
          photo_url: string | null;
          portions_left: number | null;
          position: number;
          price_cents: number;
          restaurant_id: string;
        };
        ComputedFields: never;
        Insert: {
          allergens?: string[] | null;
          category_id: string;
          description?: string;
          dietary_tags?: string[];
          id?: string;
          is_available?: boolean;
          name: string;
          photo_url?: string | null;
          portions_left?: number | null;
          position?: number;
          price_cents: number;
          restaurant_id: string;
        };
        Update: {
          allergens?: string[] | null;
          category_id?: string;
          description?: string;
          dietary_tags?: string[];
          id?: string;
          is_available?: boolean;
          name?: string;
          photo_url?: string | null;
          portions_left?: number | null;
          position?: number;
          price_cents?: number;
          restaurant_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "menu_items_restaurant_id_category_id_fkey";
            columns: ["restaurant_id", "category_id"];
            isOneToOne: false;
            referencedRelation: "menu_categories";
            referencedColumns: ["restaurant_id", "id"];
          },
          {
            foreignKeyName: "menu_items_restaurant_id_fkey";
            columns: ["restaurant_id"];
            isOneToOne: false;
            referencedRelation: "restaurants";
            referencedColumns: ["id"];
          },
        ];
      };
      menu_snapshots: {
        Row: {
          data: NonNullable<Json>;
          published_at: string;
          published_by: string | null;
          restaurant_id: string;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          data: NonNullable<Json>;
          published_at?: string;
          published_by?: string | null;
          restaurant_id: string;
          version: number;
        };
        Update: {
          data?: NonNullable<Json>;
          published_at?: string;
          published_by?: string | null;
          restaurant_id?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "menu_snapshots_restaurant_id_fkey";
            columns: ["restaurant_id"];
            isOneToOne: false;
            referencedRelation: "restaurants";
            referencedColumns: ["id"];
          },
        ];
      };
      modifier_groups: {
        Row: {
          id: string;
          max_select: number;
          min_select: number;
          name: string;
          restaurant_id: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          max_select?: number;
          min_select?: number;
          name: string;
          restaurant_id: string;
        };
        Update: {
          id?: string;
          max_select?: number;
          min_select?: number;
          name?: string;
          restaurant_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "modifier_groups_restaurant_id_fkey";
            columns: ["restaurant_id"];
            isOneToOne: false;
            referencedRelation: "restaurants";
            referencedColumns: ["id"];
          },
        ];
      };
      modifiers: {
        Row: {
          group_id: string;
          id: string;
          is_available: boolean;
          name: string;
          position: number;
          price_cents: number;
          restaurant_id: string;
        };
        ComputedFields: never;
        Insert: {
          group_id: string;
          id?: string;
          is_available?: boolean;
          name: string;
          position?: number;
          price_cents?: number;
          restaurant_id: string;
        };
        Update: {
          group_id?: string;
          id?: string;
          is_available?: boolean;
          name?: string;
          position?: number;
          price_cents?: number;
          restaurant_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "modifiers_restaurant_id_fkey";
            columns: ["restaurant_id"];
            isOneToOne: false;
            referencedRelation: "restaurants";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "modifiers_restaurant_id_group_id_fkey";
            columns: ["restaurant_id", "group_id"];
            isOneToOne: false;
            referencedRelation: "modifier_groups";
            referencedColumns: ["restaurant_id", "id"];
          },
        ];
      };
      opening_hours: {
        Row: {
          closes_at: string;
          id: string;
          opens_at: string;
          restaurant_id: string;
          weekday: number;
        };
        ComputedFields: never;
        Insert: {
          closes_at: string;
          id?: string;
          opens_at: string;
          restaurant_id: string;
          weekday: number;
        };
        Update: {
          closes_at?: string;
          id?: string;
          opens_at?: string;
          restaurant_id?: string;
          weekday?: number;
        };
        Relationships: [
          {
            foreignKeyName: "opening_hours_restaurant_id_fkey";
            columns: ["restaurant_id"];
            isOneToOne: false;
            referencedRelation: "restaurants";
            referencedColumns: ["id"];
          },
        ];
      };
      order_events: {
        Row: {
          actor: string | null;
          at: string;
          from_status: Database["public"]["Enums"]["order_status"] | null;
          id: number;
          note: string;
          order_id: string;
          restaurant_id: string;
          to_status: Database["public"]["Enums"]["order_status"];
        };
        ComputedFields: never;
        Insert: {
          actor?: string | null;
          at?: string;
          from_status?: Database["public"]["Enums"]["order_status"] | null;
          id?: never;
          note?: string;
          order_id: string;
          restaurant_id: string;
          to_status: Database["public"]["Enums"]["order_status"];
        };
        Update: {
          actor?: string | null;
          at?: string;
          from_status?: Database["public"]["Enums"]["order_status"] | null;
          id?: never;
          note?: string;
          order_id?: string;
          restaurant_id?: string;
          to_status?: Database["public"]["Enums"]["order_status"];
        };
        Relationships: [
          {
            foreignKeyName: "order_events_restaurant_id_fkey";
            columns: ["restaurant_id"];
            isOneToOne: false;
            referencedRelation: "restaurants";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "order_events_restaurant_id_order_id_fkey";
            columns: ["restaurant_id", "order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["restaurant_id", "id"];
          },
        ];
      };
      order_intents: {
        Row: {
          agent_id: string;
          cart: NonNullable<Json>;
          confirmed_order_id: string | null;
          created_at: string;
          customer_email: string | null;
          customer_name: string;
          customer_phone: string | null;
          expires_at: string;
          id: string;
          restaurant_id: string;
          token_hash: string;
          verification_method: Database["public"]["Enums"]["verification_method"];
        };
        ComputedFields: never;
        Insert: {
          agent_id: string;
          cart: NonNullable<Json>;
          confirmed_order_id?: string | null;
          created_at?: string;
          customer_email?: string | null;
          customer_name: string;
          customer_phone?: string | null;
          expires_at: string;
          id?: string;
          restaurant_id: string;
          token_hash: string;
          verification_method?: Database["public"]["Enums"]["verification_method"];
        };
        Update: {
          agent_id?: string;
          cart?: NonNullable<Json>;
          confirmed_order_id?: string | null;
          created_at?: string;
          customer_email?: string | null;
          customer_name?: string;
          customer_phone?: string | null;
          expires_at?: string;
          id?: string;
          restaurant_id?: string;
          token_hash?: string;
          verification_method?: Database["public"]["Enums"]["verification_method"];
        };
        Relationships: [
          {
            foreignKeyName: "order_intents_restaurant_id_confirmed_order_id_fkey";
            columns: ["restaurant_id", "confirmed_order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["restaurant_id", "id"];
          },
          {
            foreignKeyName: "order_intents_restaurant_id_fkey";
            columns: ["restaurant_id"];
            isOneToOne: false;
            referencedRelation: "restaurants";
            referencedColumns: ["id"];
          },
        ];
      };
      order_items: {
        Row: {
          counted: boolean;
          id: string;
          line_total_cents: number | null;
          menu_item_id: string;
          modifiers_snapshot: NonNullable<Json>;
          name_snapshot: string;
          notes: string;
          order_id: string;
          position: number;
          qty: number;
          restaurant_id: string;
          unit_price_cents: number;
        };
        ComputedFields: never;
        Insert: {
          counted?: boolean;
          id?: string;
          line_total_cents?: never;
          menu_item_id: string;
          modifiers_snapshot?: NonNullable<Json>;
          name_snapshot: string;
          notes?: string;
          order_id: string;
          position?: number;
          qty: number;
          restaurant_id: string;
          unit_price_cents: number;
        };
        Update: {
          counted?: boolean;
          id?: string;
          line_total_cents?: never;
          menu_item_id?: string;
          modifiers_snapshot?: NonNullable<Json>;
          name_snapshot?: string;
          notes?: string;
          order_id?: string;
          position?: number;
          qty?: number;
          restaurant_id?: string;
          unit_price_cents?: number;
        };
        Relationships: [
          {
            foreignKeyName: "order_items_restaurant_id_fkey";
            columns: ["restaurant_id"];
            isOneToOne: false;
            referencedRelation: "restaurants";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "order_items_restaurant_id_order_id_fkey";
            columns: ["restaurant_id", "order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["restaurant_id", "id"];
          },
        ];
      };
      orders: {
        Row: {
          created_at: string;
          currency: string;
          customer_id: string;
          id: string;
          idempotency_key: string;
          menu_version: number;
          notes: string;
          number: number;
          payment_status: Database["public"]["Enums"]["payment_status"];
          pickup_time: string | null;
          ready_estimate: string | null;
          reason: string | null;
          request_hash: string;
          restaurant_id: string;
          source: Database["public"]["Enums"]["order_source"];
          status: Database["public"]["Enums"]["order_status"];
          status_at: string;
          status_token: string;
          subtotal_cents: number;
          tax_cents: number;
          total_cents: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          currency?: string;
          customer_id: string;
          id?: string;
          idempotency_key: string;
          menu_version: number;
          notes?: string;
          number: number;
          payment_status?: Database["public"]["Enums"]["payment_status"];
          pickup_time?: string | null;
          ready_estimate?: string | null;
          reason?: string | null;
          request_hash?: string;
          restaurant_id: string;
          source?: Database["public"]["Enums"]["order_source"];
          status?: Database["public"]["Enums"]["order_status"];
          status_at?: string;
          status_token?: string;
          subtotal_cents: number;
          tax_cents?: number;
          total_cents: number;
        };
        Update: {
          created_at?: string;
          currency?: string;
          customer_id?: string;
          id?: string;
          idempotency_key?: string;
          menu_version?: number;
          notes?: string;
          number?: number;
          payment_status?: Database["public"]["Enums"]["payment_status"];
          pickup_time?: string | null;
          ready_estimate?: string | null;
          reason?: string | null;
          request_hash?: string;
          restaurant_id?: string;
          source?: Database["public"]["Enums"]["order_source"];
          status?: Database["public"]["Enums"]["order_status"];
          status_at?: string;
          status_token?: string;
          subtotal_cents?: number;
          tax_cents?: number;
          total_cents?: number;
        };
        Relationships: [
          {
            foreignKeyName: "orders_restaurant_id_customer_id_fkey";
            columns: ["restaurant_id", "customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["restaurant_id", "id"];
          },
          {
            foreignKeyName: "orders_restaurant_id_fkey";
            columns: ["restaurant_id"];
            isOneToOne: false;
            referencedRelation: "restaurants";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "orders_restaurant_id_menu_version_fkey";
            columns: ["restaurant_id", "menu_version"];
            isOneToOne: false;
            referencedRelation: "menu_snapshots";
            referencedColumns: ["restaurant_id", "version"];
          },
        ];
      };
      restaurant_members: {
        Row: {
          created_at: string;
          restaurant_id: string;
          role: Database["public"]["Enums"]["member_role"];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          restaurant_id: string;
          role: Database["public"]["Enums"]["member_role"];
          user_id: string;
        };
        Update: {
          created_at?: string;
          restaurant_id?: string;
          role?: Database["public"]["Enums"]["member_role"];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "restaurant_members_restaurant_id_fkey";
            columns: ["restaurant_id"];
            isOneToOne: false;
            referencedRelation: "restaurants";
            referencedColumns: ["id"];
          },
        ];
      };
      restaurants: {
        Row: {
          address: string | null;
          agent_ordering_enabled: boolean;
          created_at: string;
          cuisine: string;
          description: string;
          id: string;
          lat: number | null;
          lng: number | null;
          menu_version: number | null;
          name: string;
          ordering_paused: boolean;
          paused_until: string | null;
          phone: string | null;
          pickup_minutes: number;
          slug: string;
          status: Database["public"]["Enums"]["restaurant_status"];
          tax_percent: number;
          timezone: string;
        };
        ComputedFields: never;
        Insert: {
          address?: string | null;
          agent_ordering_enabled?: boolean;
          created_at?: string;
          cuisine?: string;
          description?: string;
          id?: string;
          lat?: number | null;
          lng?: number | null;
          menu_version?: number | null;
          name: string;
          ordering_paused?: boolean;
          paused_until?: string | null;
          phone?: string | null;
          pickup_minutes?: number;
          slug: string;
          status?: Database["public"]["Enums"]["restaurant_status"];
          tax_percent?: number;
          timezone?: string;
        };
        Update: {
          address?: string | null;
          agent_ordering_enabled?: boolean;
          created_at?: string;
          cuisine?: string;
          description?: string;
          id?: string;
          lat?: number | null;
          lng?: number | null;
          menu_version?: number | null;
          name?: string;
          ordering_paused?: boolean;
          paused_until?: string | null;
          phone?: string | null;
          pickup_minutes?: number;
          slug?: string;
          status?: Database["public"]["Enums"]["restaurant_status"];
          tax_percent?: number;
          timezone?: string;
        };
        Relationships: [];
      };
      special_hours: {
        Row: {
          closes_at: string | null;
          date: string;
          id: string;
          note: string | null;
          opens_at: string | null;
          restaurant_id: string;
        };
        ComputedFields: never;
        Insert: {
          closes_at?: string | null;
          date: string;
          id?: string;
          note?: string | null;
          opens_at?: string | null;
          restaurant_id: string;
        };
        Update: {
          closes_at?: string | null;
          date?: string;
          id?: string;
          note?: string | null;
          opens_at?: string | null;
          restaurant_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "special_hours_restaurant_id_fkey";
            columns: ["restaurant_id"];
            isOneToOne: false;
            referencedRelation: "restaurants";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      board_feed: { Args: { live: boolean; session: string; target: string }; Returns: Json };
      cancel_order_by_token: { Args: { token: string }; Returns: boolean };
      create_restaurant: {
        Args: { name: string; slug: string; timezone: string };
        Returns: string;
      };
      draft_menu: { Args: { target: string }; Returns: Json };
      find_order: { Args: { key: string; slug: string }; Returns: Json };
      get_order_by_token: { Args: { token: string }; Returns: Json };
      move_order: {
        Args: {
          from_status: Database["public"]["Enums"]["order_status"];
          minutes?: number;
          target_order: string;
          to_status: Database["public"]["Enums"]["order_status"];
          why?: string;
        };
        Returns: Json;
      };
      order_history: { Args: { day?: string; target: string }; Returns: Json };
      ordering_status: { Args: { target: string }; Returns: Json };
      pause_ordering: {
        Args: { minutes?: number; paused: boolean; target: string };
        Returns: undefined;
      };
      place_order: { Args: { request: Json; slug: string }; Returns: Json };
      publish_menu: { Args: { target: string }; Returns: number };
      reorder_menu: { Args: { ids: string[]; target: string }; Returns: undefined };
      replace_opening_hours: { Args: { hours: Json; target: string }; Returns: undefined };
      save_menu_item: { Args: { dish: Json; item?: string; target: string }; Returns: string };
      save_modifier_group: {
        Args: { choice: Json; grp?: string; target: string };
        Returns: string;
      };
      set_item_available: { Args: { available: boolean; target_item: string }; Returns: undefined };
      set_item_portions: { Args: { portions: number; target_item: string }; Returns: undefined };
      set_modifier_available: {
        Args: { available: boolean; target_modifier: string };
        Returns: undefined;
      };
      set_ready_time: { Args: { ready_at: string; target_order: string }; Returns: boolean };
      slug_taken: { Args: { candidate: string }; Returns: boolean };
      sold_out_ids: { Args: { target: string }; Returns: string[] };
    };
    Enums: {
      contact_channel: "email" | "sms";
      member_role: "owner" | "manager" | "staff";
      order_source: "web" | "chat" | "agent";
      order_status:
        "pending" | "accepted" | "preparing" | "ready" | "completed" | "rejected" | "cancelled";
      payment_status: "unpaid" | "paid" | "refunded";
      restaurant_status: "draft" | "published" | "suspended";
      verification_method: "email_link" | "sms_code";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      contact_channel: ["email", "sms"],
      member_role: ["owner", "manager", "staff"],
      order_source: ["web", "chat", "agent"],
      order_status: [
        "pending",
        "accepted",
        "preparing",
        "ready",
        "completed",
        "rejected",
        "cancelled",
      ],
      payment_status: ["unpaid", "paid", "refunded"],
      restaurant_status: ["draft", "published", "suspended"],
      verification_method: ["email_link", "sms_code"],
    },
  },
} as const;
