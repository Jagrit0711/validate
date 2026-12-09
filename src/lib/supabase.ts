import { createClient } from "@supabase/supabase-js";

export const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL ?? "https://auth.zuup.dev";
export const SUPABASE_ANON_KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY ??
  "Q7mX2aLp9VzRw4HkNc8TyB6eJd3Fs5Gu0Wq1ZvM8xP2rK7nJ4cV9bT6yL3hD8fS5gA1wZ4qE9rT2yU6iO3pL8kM5nJ2bV7cX0zA9sD4fG6hJ8kL1qW3eR5tY7uI9oP2mN4bV6cX8z";

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: typeof window !== "undefined",
    autoRefreshToken: true,
    detectSessionInUrl: false,
    storage: typeof window !== "undefined" ? window.localStorage : undefined,
  },
});

export const ADMIN_EMAIL = import.meta.env.VITE_ADMIN_EMAIL ?? "jagrit@zuup.dev";

export type ValidateRow = {
  id: string;
  code: string;
  name: string;
  email: string;
  issued_for: string;
  issued_date: string;
  created_at: string;
};
