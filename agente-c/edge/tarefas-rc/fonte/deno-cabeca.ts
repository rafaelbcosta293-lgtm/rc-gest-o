// Cabeça do ficheiro gerado: no Supabase Edge Runtime as variáveis vêm de
// Deno.env. O código da app lê process.env — mapeia-se aqui, uma vez.
// SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY já existem em todas as Edge
// Functions do projeto (são injetadas pelo Supabase); os nomes da app
// (NEXT_PUBLIC_SUPABASE_URL) apontam para elas.
import process from 'node:process'
const env = process.env as Record<string, string | undefined>
env.NEXT_PUBLIC_SUPABASE_URL ??= Deno.env.get('SUPABASE_URL')
env.SUPABASE_SERVICE_ROLE_KEY ??= Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
