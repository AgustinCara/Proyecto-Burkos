/** Sin claves de Supabase el sistema arranca en modo demo (datos guardados en el navegador). */
export const DEMO = !process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
