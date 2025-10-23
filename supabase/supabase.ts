import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.PROJECT_URL;
const supabaseAnonKey = process.env.ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error("Supabase environment variables are not set.");
}

const supabase = createClient(supabaseUrl || "", supabaseAnonKey || "");

export default supabase;
