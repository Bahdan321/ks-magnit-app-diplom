export type Database = {
  public: {
    Tables: {
      users: {
        Row: {
          id: string;
          name: string;
          last_name: string;
          login: string;
          email: string;
          avatar_url: string | null;
          created_at: string;
        };
        Insert: {
          id: string;
          name?: string;
          last_name?: string;
          login?: string;
          email?: string;
          avatar_url?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          last_name?: string;
          login?: string;
          email?: string;
          avatar_url?: string | null;
          created_at?: string;
        };
      };
      categories: {
        Row: {
          id: string;
          name: string;
          slug: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
        };
        Update: {
          id?: string;
          name?: string;
          slug?: string;
        };
      };
      products: {
        Row: {
          id: string;
          name: string;
          description: string;
          price: number;
          image_url: string;
          category_id: string | null;
          stock: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          description?: string;
          price?: number;
          image_url?: string;
          category_id?: string | null;
          stock?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          description?: string;
          price?: number;
          image_url?: string;
          category_id?: string | null;
          stock?: number;
          created_at?: string;
        };
      };
      cart_items: {
        Row: {
          id: string;
          user_id: string;
          product_id: string;
          quantity: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          product_id: string;
          quantity?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          product_id?: string;
          quantity?: number;
          created_at?: string;
        };
      };
      orders: {
        Row: {
          id: string;
          user_id: string;
          status: string;
          delivery_type: string;
          delivery_date: string;
          delivery_time: string;
          payment_method: string;
          total_price: number;
          points_earned: number;
          order_number: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          status?: string;
          delivery_type?: string;
          delivery_date?: string;
          delivery_time?: string;
          payment_method?: string;
          total_price?: number;
          points_earned?: number;
          order_number: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          status?: string;
          delivery_type?: string;
          delivery_date?: string;
          delivery_time?: string;
          payment_method?: string;
          total_price?: number;
          points_earned?: number;
          order_number?: string;
          created_at?: string;
        };
      };
      order_items: {
        Row: {
          id: string;
          order_id: string;
          product_id: string;
          quantity: number;
          price: number;
        };
        Insert: {
          id?: string;
          order_id: string;
          product_id: string;
          quantity: number;
          price: number;
        };
        Update: {
          id?: string;
          order_id?: string;
          product_id?: string;
          quantity?: number;
          price?: number;
        };
      };
      addresses: {
        Row: {
          id: string;
          user_id: string;
          address: string;
          city: string;
          is_default: boolean;
          created_at: string;
          latitude: number | null;
          longitude: number | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          address?: string;
          city?: string;
          is_default?: boolean;
          created_at?: string;
          latitude?: number | null;
          longitude?: number | null;
        };
        Update: {
          id?: string;
          user_id?: string;
          address?: string;
          city?: string;
          is_default?: boolean;
          created_at?: string;
          latitude?: number | null;
          longitude?: number | null;
        };
      };
    };
  };
};

export type UserProfile = Database['public']['Tables']['users']['Row'];
export type Category = Database['public']['Tables']['categories']['Row'];
export type Product = Database['public']['Tables']['products']['Row'];
export type CartItem = Database['public']['Tables']['cart_items']['Row'];
export type Order = Database['public']['Tables']['orders']['Row'];
export type OrderItem = Database['public']['Tables']['order_items']['Row'];
export type Address = Database['public']['Tables']['addresses']['Row'];

export type CartItemWithProduct = CartItem & { product: Product };
export type OrderWithItems = Order & { order_items: (OrderItem & { product: Product })[] };
