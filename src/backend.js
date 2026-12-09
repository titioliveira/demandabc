import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from './config.js';

export const backendReady = Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);
export let db = null;
if (backendReady) {
  const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm');
  db = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
}

export const setupRequired = 'A integração está pronta, mas falta conectar o projeto Supabase. Veja o README.';
export const messageFor = error => {
  const message = String(error?.message || 'Não foi possível concluir a solicitação.');
  if (/invalid login credentials/i.test(message)) return 'E-mail ou senha incorretos.';
  if (/email not confirmed/i.test(message)) return 'Confirme seu e-mail pelo link enviado antes de entrar.';
  if (/already registered|user already registered/i.test(message)) return 'Este e-mail já tem cadastro. Entre com sua senha.';
  if (/duplicate key|unique constraint/i.test(message)) return 'Você já participou desta votação.';
  return message;
};


