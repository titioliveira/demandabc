import { backendReady, db, setupRequired, messageFor } from './backend.js';

const status = document.getElementById('backend-status');
const signup = document.getElementById('signup-form');
const login = document.getElementById('login-form');
const signupFeedback = document.getElementById('signup-feedback');
const loginFeedback = document.getElementById('login-feedback');
const resident = document.getElementById('resident-select');
const yearsField = document.getElementById('years-field');
const yearsInput = signup.elements.years_in_city;
const birthYear = signup.elements.birth_year;
birthYear.max = new Date().getFullYear();
const returnPage = new URLSearchParams(location.search).get('redirect');
const continueAfterAuth = () => {
  if (['publicar-demanda', 'publicar-classificado', 'sugerir-evento', 'demandas', 'classificados', 'eventos'].includes(returnPage)) location.href = `${returnPage}.html`;
};

const setForms = disabled => document.querySelectorAll('#signup-form input, #signup-form select, #signup-form button, #login-form input, #login-form button').forEach(el => { el.disabled = disabled; });
const showSignedIn = user => {
  if (!user) return;
  loginFeedback.textContent = `Conectado como ${user.email}.`;
  document.getElementById('logout-button').hidden = false;
  document.getElementById('delete-account').hidden = false;
};

resident.addEventListener('change', () => {
  const isResident = resident.value === 'true';
  yearsField.hidden = !isResident;
  yearsInput.required = isResident;
  yearsInput.disabled = !isResident;
  if (!isResident) yearsInput.value = '';
  document.getElementById('neighborhood-label').firstChild.textContent = isResident ? 'Bairro onde mora' : 'Bairro ou cidade onde mora';
});
yearsField.hidden = true;
yearsInput.disabled = true;

if (!backendReady) {
  status.textContent = `${setupRequired} O modo de publicação está desativado até a configuração.`;
  status.classList.add('is-unconfigured');
  setForms(true);
} else {
  if (new URLSearchParams(location.search).has('reset')) document.getElementById('recovery-form').hidden = false;
  db.auth.getSession().then(({ data }) => showSignedIn(data.session?.user));
  db.auth.onAuthStateChange((event, session) => {
    showSignedIn(session?.user);
    if (event === 'PASSWORD_RECOVERY') document.getElementById('recovery-form').hidden = false;
  });

  signup.addEventListener('submit', async event => {
    event.preventDefault();
    signupFeedback.textContent = 'Criando sua conta…';
    const values = new FormData(signup);
    const password = String(values.get('password'));
    if (password.length < 10) { signupFeedback.textContent = 'Escolha uma senha com pelo menos 10 caracteres.'; return; }
    try {
      const { data, error } = await db.auth.signUp({
        email: String(values.get('email')).trim(), password,
        options: { data: {
          full_name: String(values.get('full_name')).trim(),
          is_resident: values.get('is_resident') === 'true',
          years_in_city: values.get('is_resident') === 'true' ? Number(values.get('years_in_city')) : null,
          neighborhood: String(values.get('neighborhood')),
          birth_year: Number(values.get('birth_year')),
          biological_sex: String(values.get('biological_sex') || ''),
          privacy_notice_version: '2026-12-v1',
        } },
      });
      if (error) throw error;
      signup.reset(); yearsField.hidden = true; yearsInput.disabled = true; yearsInput.required = false;
      signupFeedback.textContent = data.session ? 'Conta criada e conectada. Você já pode participar.' : 'Cadastro iniciado. Confira seu e-mail e confirme a conta antes de entrar.';
      if (data.session) continueAfterAuth();
    } catch (error) { signupFeedback.textContent = messageFor(error); }
  });

  login.addEventListener('submit', async event => {
    event.preventDefault(); loginFeedback.textContent = 'Entrando…';
    const values = new FormData(login);
    const { error } = await db.auth.signInWithPassword({ email: String(values.get('email')).trim(), password: String(values.get('password')) });
    loginFeedback.textContent = error ? messageFor(error) : 'Acesso confirmado. Você já pode participar.';
    if (!error) continueAfterAuth();
  });

  document.getElementById('reset-password').addEventListener('click', async () => {
    const email = String(login.elements.email.value).trim();
    if (!email) { loginFeedback.textContent = 'Informe seu e-mail para receber o link de recuperação.'; return; }
    const { error } = await db.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}${location.pathname}?reset=1` });
    loginFeedback.textContent = error ? messageFor(error) : 'Se o e-mail estiver cadastrado, enviaremos um link para redefinir a senha.';
  });
  document.getElementById('logout-button').addEventListener('click', async () => {
    const { error } = await db.auth.signOut();
    loginFeedback.textContent = error ? messageFor(error) : 'Você saiu da conta.';
    document.getElementById('logout-button').hidden = true;
    document.getElementById('delete-account').hidden = true;
  });
  document.getElementById('delete-account').addEventListener('click', async () => {
    if (!confirm('Excluir sua conta e todas as publicações associadas? Esta ação não pode ser desfeita.')) return;
    const { data, error } = await db.rpc('delete_my_account');
    if (error || !data) { loginFeedback.textContent = error ? messageFor(error) : 'Não foi possível excluir a conta.'; return; }
    await db.auth.signOut();
    loginFeedback.textContent = 'Conta e publicações excluídas.';
    document.getElementById('logout-button').hidden = true;
    document.getElementById('delete-account').hidden = true;
  });
  document.getElementById('recovery-form').addEventListener('submit', async event => {
    event.preventDefault();
    const newPassword = String(new FormData(event.currentTarget).get('new_password'));
    if (newPassword.length < 10) return;
    const { error } = await db.auth.updateUser({ password: newPassword });
    document.getElementById('recovery-feedback').textContent = error ? messageFor(error) : 'Senha atualizada. Você já pode usar sua conta.';
    if (!error) event.currentTarget.reset();
  });
}

