import { backendReady, db, setupRequired, messageFor } from './backend.js';

const form = document.getElementById('poll-form');
if (form) {
  const feedback = document.querySelector('.poll-feedback');
  const results = document.getElementById('poll-results');
  const voteButton = form.querySelector('button[type="submit"]');
  const confirmation = document.createElement('label');
  confirmation.className = 'poll-confirmation';
  confirmation.hidden = true;
  confirmation.innerHTML = '<span>Confirme seu voto com a senha da conta</span><input type="password" name="confirm-password" autocomplete="current-password" minlength="10">';
  form.querySelector('fieldset').append(confirmation);
  const passwordInput = confirmation.querySelector('input');

  const showMessageLink = (message, href, label) => {
    feedback.replaceChildren(document.createTextNode(`${message} `));
    const link = document.createElement('a'); link.href = href; link.textContent = label; feedback.append(link);
  };
  const render = async (session) => {
    if (!backendReady) {
      showMessageLink(setupRequired, 'cadastro.html', 'Ver cadastro');
      voteButton.disabled = true;
      return;
    }
    const { data: rows, error } = await db.rpc('community_vote_results');
    if (error) { feedback.textContent = `Não foi possível carregar os votos. ${messageFor(error)}`; return; }
    const votes = Object.fromEntries(rows.map(row => [row.choice, Number(row.votes)]));
    const total = Object.values(votes).reduce((sum, value) => sum + value, 0);
    document.getElementById('poll-total').textContent = `${total} ${total === 1 ? 'voto registrado' : 'votos registrados'}`;
    document.querySelectorAll('.poll-result-row').forEach(row => {
      const count = votes[row.dataset.result] || 0;
      const percent = total ? Math.round(count * 100 / total) : 0;
      row.querySelector('.result-bar').style.height = `${percent}%`;
      row.querySelector('.result-percent').textContent = `${percent}%`;
      row.querySelector('.result-count').textContent = `${count} ${count === 1 ? 'voto' : 'votos'}`;
      row.querySelector('.result-track').setAttribute('aria-valuenow', String(percent));
      row.setAttribute('aria-label', `${row.dataset.result}: ${percent}% (${count} votos)`);
    });
    results.hidden = false;
    if (!session?.user) {
      showMessageLink('Entre ou crie uma conta para registrar seu voto.', 'cadastro.html', 'Entrar / cadastrar');
      voteButton.textContent = 'Entrar para votar ↗';
      voteButton.disabled = false;
      form.querySelectorAll('input[type="radio"]').forEach(input => { input.disabled = false; });
      return;
    }
    const { data: alreadyVoted, error: voteError } = await db.rpc('has_voted_community_poll');
    if (voteError) { feedback.textContent = messageFor(voteError); return; }
    if (alreadyVoted) {
      voteButton.disabled = true;
      form.querySelectorAll('input[type="radio"]').forEach(input => { input.disabled = true; });
      confirmation.hidden = true;
      feedback.textContent = 'Seu voto já foi registrado. Cada conta pode votar uma vez nesta enquete.';
    } else {
      voteButton.disabled = false;
      voteButton.textContent = 'Confirmar voto ↗';
      confirmation.hidden = false;
      passwordInput.required = true;
      feedback.textContent = 'A senha da conta confirma a identidade antes de registrar o voto.';
    }
  };

  if (backendReady) {
    db.auth.getSession().then(({ data }) => render(data.session));
    db.auth.onAuthStateChange((_event, session) => setTimeout(() => render(session), 0));
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const { data: sessionData } = await db.auth.getSession();
      const session = sessionData.session;
      if (!session?.user) { location.href = 'cadastro.html'; return; }
      const selected = new FormData(form).get('poll-answer');
      if (!selected || !passwordInput.value) return;
      voteButton.disabled = true;
      feedback.textContent = 'Confirmando sua conta e registrando o voto…';
      const { error: authError } = await db.auth.signInWithPassword({ email: session.user.email, password: passwordInput.value });
      passwordInput.value = '';
      if (authError) { feedback.textContent = messageFor(authError); voteButton.disabled = false; return; }
      const { data: accepted, error } = await db.rpc('cast_community_vote', { p_choice: selected });
      if (error) { feedback.textContent = messageFor(error); voteButton.disabled = false; return; }
      feedback.textContent = accepted ? 'Voto confirmado e registrado.' : 'Esta conta já tinha votado.';
      await render(session);
    });
  } else render(null);
}

const authLink = document.querySelector('.header-cta');
if (authLink && backendReady) {
  const syncAuth = session => {
    if (session?.user) { authLink.textContent = 'Minha conta ↗'; authLink.href = 'cadastro.html'; }
    else { authLink.textContent = 'Entrar / cadastrar ↗'; authLink.href = 'cadastro.html'; }
  };
  db.auth.getSession().then(({ data }) => syncAuth(data.session));
  db.auth.onAuthStateChange((_event, session) => syncAuth(session));
}

