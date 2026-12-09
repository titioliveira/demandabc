const stories = [
  { tag: 'CIDADE', title: 'Uma cidade que se move começa com uma rua melhor', excerpt: 'Uma boa conversa sobre mobilidade começa ouvindo quem percorre o caminho todos os dias.', time: 'Há 12 min' },
  { tag: 'COMUNIDADE', title: 'O que faz um bairro parecer ainda mais com casa?', excerpt: 'Ideias locais, histórias compartilhadas e pequenas mudanças que fazem diferença.', time: 'Há 38 min' },
  { tag: 'AGENDA', title: 'A cidade também acontece quando a gente se encontra', excerpt: 'Descubra encontros e programas que aproximam moradores e visitantes.', time: 'Hoje' },
];

const demands = [
  { category: 'ESPAÇO PÚBLICO', title: 'Iluminação na praça da Barra', neighborhood: 'Barra · Rua José Francisco Vitor', support: 48, status: 'Encaminhada', icon: '✳' },
  { category: 'MOBILIDADE', title: 'Travessia segura perto da escola', neighborhood: 'Nações · Av. do Estado', support: 32, status: 'Em análise', icon: '↗' },
  { category: 'ZELADORIA', title: 'Lixeira e coleta na orla', neighborhood: 'Centro · Calçadão', support: 21, status: 'Aberta', icon: '⌁' },
];

const arrow = '<span aria-hidden="true">↗</span>';
const storyCards = stories.map((story, i) => `
  <article class="story ${i === 0 ? 'featured' : ''}">
    <a class="story-image news-image-${['a', 'b', 'c'][i]}" href="#comunidade" aria-label="${story.title}"><span class="image-open">${arrow}</span></a>
    <div class="story-meta"><span>${story.tag}</span><span>${story.time}</span></div>
    <h3><a href="#comunidade">${story.title}</a></h3><p>${story.excerpt}</p>
  </article>`).join('');

const demandCards = demands.map(d => `
  <article class="demand-card"><div class="demand-icon">${d.icon}</div><div class="demand-details">
    <div class="demand-category">${d.category} <span>·</span> ${d.status}</div><h3>${d.title}</h3><p>${d.neighborhood}</p>
    <div class="demand-progress"><span style="width:${Math.min(d.support * 1.55, 90)}%"></span></div>
    <div class="demand-foot"><span>${d.support} pessoas apoiam</span><button aria-label="Apoiar: ${d.title}">♡ Apoiar</button></div>
  </div></article>`).join('');

document.querySelector('.news-grid').innerHTML = storyCards;
document.querySelector('.demand-list').insertAdjacentHTML('beforeend', demandCards);

document.querySelectorAll('.demand-foot button').forEach(button => button.addEventListener('click', () => {
  button.classList.toggle('is-supported');
  button.textContent = button.classList.contains('is-supported') ? '♥ Apoiando' : '♡ Apoiar';
}));

const clock = document.getElementById('bc-clock');
const updateClock = () => {
  clock.textContent = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' }).format(new Date());
};
updateClock();
setInterval(updateClock, 30_000);

const weather = document.getElementById('bc-weather');
const weatherLabels = { 0: 'céu limpo', 1: 'poucas nuvens', 2: 'parcialmente nublado', 3: 'nublado', 45: 'neblina', 48: 'neblina', 51: 'garoa leve', 53: 'garoa', 55: 'garoa forte', 61: 'chuva leve', 63: 'chuva', 65: 'chuva forte', 71: 'neve', 80: 'pancadas de chuva', 81: 'pancadas de chuva', 82: 'chuva intensa', 95: 'trovoadas', 96: 'trovoadas', 99: 'trovoadas' };
fetch('https://api.open-meteo.com/v1/forecast?latitude=-26.9906&longitude=-48.6356&current=temperature_2m,weather_code&timezone=America%2FSao_Paulo')
  .then(response => { if (!response.ok) throw new Error('weather unavailable'); return response.json(); })
  .then(data => {
    const current = data.current;
    weather.textContent = `${Math.round(current.temperature_2m)}°C · ${weatherLabels[current.weather_code] || 'condição atual'}`;
  })
  .catch(() => { weather.textContent = 'Clima indisponível'; });

const pollFeedback = document.querySelector('.poll-feedback');
const pollStorageKey = 'bc-em-pauta-poll-results-v1';
const readPollVotes = () => {
  try {
    const stored = JSON.parse(localStorage.getItem(pollStorageKey) || '{}');
    return Object.fromEntries(['Prefeitura', 'Câmara de Vereadores', 'A própria população', 'Todos juntos'].map(option => [option, Number.isFinite(stored[option]) ? Math.max(0, stored[option]) : 0]));
  } catch { return { 'Prefeitura': 0, 'Câmara de Vereadores': 0, 'A própria população': 0, 'Todos juntos': 0 }; }
};
const renderPollResults = votes => {
  const total = Object.values(votes).reduce((sum, count) => sum + count, 0);
  document.querySelectorAll('.poll-result-row').forEach(row => {
    const count = votes[row.dataset.result] || 0;
    const percent = total ? Math.round(count * 100 / total) : 0;
    row.querySelector('.result-bar').style.width = `${percent}%`;
    row.querySelector('.result-percent').textContent = `${percent}%`;
    row.setAttribute('aria-label', `${row.dataset.result}: ${percent}% (${count} votos)`);
  });
  document.getElementById('poll-results').hidden = false;
};
let hasVoted = false;
try { hasVoted = Boolean(localStorage.getItem(`${pollStorageKey}-voted`)); } catch { /* Voting still works for this page view. */ }
if (hasVoted) {
  renderPollResults(readPollVotes());
  document.getElementById('poll-form').hidden = true;
  pollFeedback.textContent = 'Você já respondeu. O resultado mostra somente votos registrados neste navegador.';
}
document.getElementById('poll-form').addEventListener('submit', event => {
  event.preventDefault();
  if (hasVoted) {
    pollFeedback.textContent = 'Você já respondeu a esta enquete neste navegador.';
    return;
  }
  const selected = new FormData(event.currentTarget).get('poll-answer');
  if (!selected) return;
  const votes = readPollVotes();
  votes[selected] += 1;
  hasVoted = true;
  try {
    localStorage.setItem(pollStorageKey, JSON.stringify(votes));
    localStorage.setItem(`${pollStorageKey}-voted`, selected);
  } catch { /* Keep this vote visible for the current page view. */ }
  renderPollResults(votes);
  event.currentTarget.hidden = true;
  pollFeedback.textContent = 'Resposta registrada. O resultado considera apenas votos salvos neste navegador.';
});

const groupConsent = document.getElementById('group-consent');
const groupAccess = document.getElementById('group-access');
const groupFeedback = document.getElementById('group-feedback');
groupConsent.addEventListener('change', () => {
  groupAccess.disabled = !groupConsent.checked;
  groupFeedback.textContent = groupConsent.checked
    ? 'Obrigado por concordar. O acesso ficará disponível quando o link do grupo for configurado.'
    : 'Marque a caixa acima para habilitar o botão.';
});
groupAccess.addEventListener('click', () => {
  groupFeedback.textContent = 'A concordância foi registrada nesta página. O link de convite ainda precisa ser configurado.';
});

