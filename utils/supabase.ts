import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY

if (!supabaseUrl) {
  throw new Error(
    'Missing VITE_SUPABASE_URL. Add it to your .env (project root) and restart `npm run dev`.'
  )
}

if (!supabaseKey) {
  throw new Error(
    'Missing VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY. Add it to your .env (project root) and restart `npm run dev`.'
  )
}

export const supabase = createClient(supabaseUrl, supabaseKey)