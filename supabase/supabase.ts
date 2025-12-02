import { createClient } from "@supabase/supabase-js";

export const supabaseUrl = process.env.PROJECT_URL;
export const supabaseAnonKey = process.env.ANON_KEY;
export const serviceKey = process.env.SERVICE_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error("Supabase environment variables are not set.");
}

const supabase = createClient(supabaseUrl || "", supabaseAnonKey || "");

export const supabaseAdmin = createClient(supabaseUrl || "", serviceKey || "");

export default supabase;
