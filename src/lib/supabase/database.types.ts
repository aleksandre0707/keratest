
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "admin_settings": {
                  Row: {
                    "id": number,"telegram_chat_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: number,"telegram_chat_id"?: string,"updated_at"?: string
                  }
                  Update: {
                    "id"?: number,"telegram_chat_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"app_secrets": {
                  Row: {
                    "key": string,"value": string
                  }
                  ComputedFields: never
                  Insert: {
                    "key": string,"value": string
                  }
                  Update: {
                    "key"?: string,"value"?: string
                  }
                  Relationships: [
                    
                  ]
                },"assistant_usage": {
                  Row: {
                    "day": string,"messages": number
                  }
                  ComputedFields: never
                  Insert: {
                    "day": string,"messages"?: number
                  }
                  Update: {
                    "day"?: string,"messages"?: number
                  }
                  Relationships: [
                    
                  ]
                },"offers": {
                  Row: {
                    "cost": number | null,"created_at": string,"customer_name": string,"expires_at": string,"icon": string,"id": string,"name": string,"note": string,"old_price": number | null,"order_id": number | null,"phone": string,"price": number,"qty": number,"status": string,"token": string,"type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cost"?: number | null,"created_at"?: string,"customer_name"?: string,"expires_at": string,"icon"?: string,"id": string,"name": string,"note"?: string,"old_price"?: number | null,"order_id"?: number | null,"phone"?: string,"price": number,"qty"?: number,"status"?: string,"token"?: string,"type"?: string
                  }
                  Update: {
                    "cost"?: number | null,"created_at"?: string,"customer_name"?: string,"expires_at"?: string,"icon"?: string,"id"?: string,"name"?: string,"note"?: string,"old_price"?: number | null,"order_id"?: number | null,"phone"?: string,"price"?: number,"qty"?: number,"status"?: string,"token"?: string,"type"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "offers_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"order_item_costs": {
                  Row: {
                    "cost": number,"order_item_id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "cost": number,"order_item_id": number
                  }
                  Update: {
                    "cost"?: number,"order_item_id"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_item_costs_order_item_id_fkey"
      columns: ["order_item_id"]
isOneToOne: true
      referencedRelation: "order_items"
      referencedColumns: ["id"]
    }
                  ]
                },"order_items": {
                  Row: {
                    "id": number,"name": string,"order_id": number,"price": number,"product_id": number | null,"qty": number
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: number,"name": string,"order_id": number,"price": number,"product_id"?: number | null,"qty": number
                  }
                  Update: {
                    "id"?: number,"name"?: string,"order_id"?: number,"price"?: number,"product_id"?: number | null,"qty"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_items_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "order_items_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"orders": {
                  Row: {
                    "address": string,"city": string,"company": string,"created_at": string,"customer_name": string,"delivery_fee": number,"discount": number,"email": string,"id": number,"invoice_no": string | null,"kind": string,"lang": string,"note": string,"number": string,"offer_id": string | null,"payment": string,"phone": string,"promo_code": string | null,"seen": boolean,"status": string,"subtotal": number | null,"tax_id": string,"total": number,"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string,"city"?: string,"company"?: string,"created_at"?: string,"customer_name": string,"delivery_fee"?: number,"discount"?: number,"email"?: string,"id"?: number,"invoice_no"?: string | null,"kind"?: string,"lang"?: string,"note"?: string,"number": string,"offer_id"?: string | null,"payment": string,"phone": string,"promo_code"?: string | null,"seen"?: boolean,"status"?: string,"subtotal"?: number | null,"tax_id"?: string,"total": number,"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "address"?: string,"city"?: string,"company"?: string,"created_at"?: string,"customer_name"?: string,"delivery_fee"?: number,"discount"?: number,"email"?: string,"id"?: number,"invoice_no"?: string | null,"kind"?: string,"lang"?: string,"note"?: string,"number"?: string,"offer_id"?: string | null,"payment"?: string,"phone"?: string,"promo_code"?: string | null,"seen"?: boolean,"status"?: string,"subtotal"?: number | null,"tax_id"?: string,"total"?: number,"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"price_sync_log": {
                  Row: {
                    "id": number,"kind": string,"new_price": number | null,"note": string,"old_price": number | null,"product_id": number,"run_id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: never,"kind": string,"new_price"?: number | null,"note"?: string,"old_price"?: number | null,"product_id": number,"run_id": number
                  }
                  Update: {
                    "id"?: never,"kind"?: string,"new_price"?: number | null,"note"?: string,"old_price"?: number | null,"product_id"?: number,"run_id"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "price_sync_log_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "price_sync_log_run_id_fkey"
      columns: ["run_id"]
isOneToOne: false
      referencedRelation: "price_sync_runs"
      referencedColumns: ["id"]
    }
                  ]
                },"price_sync_runs": {
                  Row: {
                    "changed": number,"checked": number,"failed": number,"held": number,"id": number,"ran_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "changed": number,"checked": number,"failed": number,"held": number,"id"?: never,"ran_at"?: string
                  }
                  Update: {
                    "changed"?: number,"checked"?: number,"failed"?: number,"held"?: number,"id"?: never,"ran_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"product_costs": {
                  Row: {
                    "cost": number,"product_id": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cost": number,"product_id": number,"updated_at"?: string
                  }
                  Update: {
                    "cost"?: number,"product_id"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_costs_product_id_fkey"
      columns: ["product_id"]
isOneToOne: true
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"product_sources": {
                  Row: {
                    "checked_at": string | null,"created_at": string,"fails": number,"last_error": string,"pending_price": number | null,"product_id": number,"url": string
                  }
                  ComputedFields: never
                  Insert: {
                    "checked_at"?: string | null,"created_at"?: string,"fails"?: number,"last_error"?: string,"pending_price"?: number | null,"product_id": number,"url": string
                  }
                  Update: {
                    "checked_at"?: string | null,"created_at"?: string,"fails"?: number,"last_error"?: string,"pending_price"?: number | null,"product_id"?: number,"url"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_sources_product_id_fkey"
      columns: ["product_id"]
isOneToOne: true
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"product_supplier_prices": {
                  Row: {
                    "product_id": number,"supplier_price": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "product_id": number,"supplier_price": number,"updated_at"?: string
                  }
                  Update: {
                    "product_id"?: number,"supplier_price"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_supplier_prices_product_id_fkey"
      columns: ["product_id"]
isOneToOne: true
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"products": {
                  Row: {
                    "active": boolean,"brand": string,"category": string,"created_at": string,"description": string,"icon": string,"id": number,"image_url": string,"images": NonNullable<Json>,"lead_days": number | null,"model": string,"note": string,"old_price": number | null,"price": number,"slug": string,"sort": number,"specs": NonNullable<Json>,"stock_status": string,"sub": string,"warranty": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"brand": string,"category": string,"created_at"?: string,"description"?: string,"icon"?: string,"id"?: number,"image_url"?: string,"images"?: NonNullable<Json>,"lead_days"?: number | null,"model": string,"note"?: string,"old_price"?: number | null,"price": number,"slug"?: string,"sort"?: number,"specs"?: NonNullable<Json>,"stock_status"?: string,"sub": string,"warranty"?: string
                  }
                  Update: {
                    "active"?: boolean,"brand"?: string,"category"?: string,"created_at"?: string,"description"?: string,"icon"?: string,"id"?: number,"image_url"?: string,"images"?: NonNullable<Json>,"lead_days"?: number | null,"model"?: string,"note"?: string,"old_price"?: number | null,"price"?: number,"slug"?: string,"sort"?: number,"specs"?: NonNullable<Json>,"stock_status"?: string,"sub"?: string,"warranty"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "address": string,"city": string,"company": string,"created_at": string,"full_name": string,"id": string,"is_admin": boolean,"phone": string,"tax_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string,"city"?: string,"company"?: string,"created_at"?: string,"full_name"?: string,"id": string,"is_admin"?: boolean,"phone"?: string,"tax_id"?: string
                  }
                  Update: {
                    "address"?: string,"city"?: string,"company"?: string,"created_at"?: string,"full_name"?: string,"id"?: string,"is_admin"?: boolean,"phone"?: string,"tax_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"promo_codes": {
                  Row: {
                    "active": boolean,"amount": number | null,"code": string,"created_at": string,"expires_at": string | null,"max_uses": number | null,"min_total": number,"percent": number | null,"used": number
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"amount"?: number | null,"code": string,"created_at"?: string,"expires_at"?: string | null,"max_uses"?: number | null,"min_total"?: number,"percent"?: number | null,"used"?: number
                  }
                  Update: {
                    "active"?: boolean,"amount"?: number | null,"code"?: string,"created_at"?: string,"expires_at"?: string | null,"max_uses"?: number | null,"min_total"?: number,"percent"?: number | null,"used"?: number
                  }
                  Relationships: [
                    
                  ]
                },"requests": {
                  Row: {
                    "admin_note": string,"city": string,"company": string,"created_at": string,"customer_name": string,"id": number,"items": NonNullable<Json>,"kind": string,"note": string,"phone": string,"seen": boolean,"status": string,"tax_id": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "admin_note"?: string,"city"?: string,"company"?: string,"created_at"?: string,"customer_name": string,"id"?: number,"items"?: NonNullable<Json>,"kind": string,"note"?: string,"phone": string,"seen"?: boolean,"status"?: string,"tax_id"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "admin_note"?: string,"city"?: string,"company"?: string,"created_at"?: string,"customer_name"?: string,"id"?: number,"items"?: NonNullable<Json>,"kind"?: string,"note"?: string,"phone"?: string,"seen"?: boolean,"status"?: string,"tax_id"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"reviews": {
                  Row: {
                    "approved": boolean,"author": string,"body": string,"created_at": string,"id": number,"product_id": number,"rating": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "approved"?: boolean,"author": string,"body"?: string,"created_at"?: string,"id"?: number,"product_id": number,"rating": number,"user_id": string
                  }
                  Update: {
                    "approved"?: boolean,"author"?: string,"body"?: string,"created_at"?: string,"id"?: number,"product_id"?: number,"rating"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reviews_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"settings": {
                  Row: {
                    "fee_regions": number,"fee_tbilisi": number,"free_delivery_from": number,"id": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "fee_regions"?: number,"fee_tbilisi"?: number,"free_delivery_from"?: number,"id"?: number,"updated_at"?: string
                  }
                  Update: {
                    "fee_regions"?: number,"fee_tbilisi"?: number,"free_delivery_from"?: number,"id"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"slides": {
                  Row: {
                    "active": boolean,"created_at": string,"href": string,"id": number,"image_url": string,"label": string,"note": string,"sort": number,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"href": string,"id"?: never,"image_url"?: string,"label"?: string,"note"?: string,"sort"?: number,"title": string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"href"?: string,"id"?: never,"image_url"?: string,"label"?: string,"note"?: string,"sort"?: number,"title"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "admin_import_products":
{ Args: { "p_rows": Json }; Returns: Json
                           },
"admin_price_sync_status":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_site_gate_status":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"admin_telegram_status":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_test_telegram":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"apply_markup":
{ Args: { "p_category": string,"p_fixed": number,"p_percent": number,"p_round9": boolean }; Returns: number
                           },
"assistant_take":
{ Args: { "p_limit": number }; Returns: boolean
                           },
"check_promo":
{ Args: { "p_code": string,"p_subtotal": number }; Returns: Json
                           },
"delivery_fee":
{ Args: { "p_city": string,"p_subtotal": number }; Returns: number
                           },
"from_site":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"get_offer":
{ Args: { "p_token": string }; Returns: Json
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"next_numbers":
{ Args: { "p_transfer": boolean }; Returns: Record<string, unknown>
                           },
"notify_telegram":
{ Args: { "p_text": string }; Returns: undefined
                           },
"place_order":
{ Args: { "p_customer": Json,"p_items": Json,"p_payment": string,"p_promo"?: string }; Returns: Json
                           },
"price_sync_apply":
{ Args: { "p_key": string,"p_rows": Json }; Returns: Json
                           },
"price_sync_key_ok":
{ Args: { "p_key": string }; Returns: boolean
                           },
"price_sync_sources":
{ Args: { "p_key": string }; Returns: {
              "product_id": number,"url": string
            }[]
                           },
"promo_discount":
{ Args: { "p_code": string,"p_lock"?: boolean,"p_subtotal": number }; Returns: number
                           },
"redeem_offer":
{ Args: { "p_customer": Json,"p_payment": string,"p_token": string }; Returns: Json
                           },
"request_lang":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"track_order":
{ Args: { "p_number": string,"p_phone": string }; Returns: Json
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

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            
          }
        }
} as const
