import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const supabase: SupabaseClient | null =
  url && key ? createClient(url, key) : null;

export const PHOTO_BUCKET = "wall-photos";
export const MAX_LENGTH = 280;

export type Post = {
  id: string;
  author: string;
  message: string;
  image_url: string | null;
  created_at: string;
};
