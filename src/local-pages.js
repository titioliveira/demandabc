const KEYS = {
  classificados: 'bc-em-pauta-classificados-v1',
  demandas: 'bc-em-pauta-demandas-v1',
  eventos: 'bc-em-pauta-eventos-v1',
};

const escapeSafe = value => String(value ?? '').trim();
const readItems = key => {
  try {
    const value = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(value) ? value.filter(item => item && typeof item === 'object') : [];
  } catch { return []; }
};
const writeItems = (key, items) => {
  try { localStorage.setItem(key, JSON.stringify(items)); return true; }
  catch { return false; }
};
const createElement = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};
const setEmptyState = (feed, message, detail) => {
  feed.replaceChildren();
  const empty = createElement('div', 'local-empty');
  empty.append(createElement('span', '', '＋'), createElement('h3', '', message), createElement('p', '', detail));
  feed.append(empty);
};
const readForm = form => Object.fromEntries(new FormData(form).entries());
const makeMeta = (category, neighborhood, label) => {
  const line = createElement('div', 'post-meta');
  line.append(createElement('span', 'post-category', category));
  line.append(createElement('span', 'post-neighborhood', neighborhood));
  if (label) line.append(createElement('span', 'post-local-label', label));
  return line;
};

function setupListings() {
  const form = document.getElementById('listing-form');
  if (!form) return;
  const feed = document.getElementById('listing-feed');
  const filter = document.getElementById('listing-filter');
  const feedback = document.getElementById('listing-feedback');
  const key = KEYS.classificados;
  const render = () => {
    const selected = filter.value;
    const items = readItems(key).filter(item => selected === 'todos' || item.category === selected);
    if (!items.length) {
      setEmptyState(feed, selected === 'todos' ? 'Seja o primeiro a anunciar.' : 'Nenhum anúncio nesta categoria.', 'Anúncios adicionados aqui ficam guardados somente neste navegador.');
      return;
    }
    feed.replaceChildren(...items.map(item => {
      const card = createElement('article', 'listing-card');
      card.append(makeMeta(item.category, item.neighborhood, 'RASCUNHO LOCAL'));
      card.append(createElement('h3', '', item.title));
      card.append(createElement('p', 'listing-description', item.description));
      card.append(createElement('small', 'listing-date', 'Visível somente para quem usa este navegador'));
      return card;
    }));
  };
  filter.addEventListener('change', render);
  form.addEventListener('submit', event => {
    event.preventDefault();
    const input = readForm(form);
    const items = readItems(key);
    items.unshift({ id: crypto.randomUUID(), title: escapeSafe(input.title), category: input.category, neighborhood: escapeSafe(input.neighborhood), description: escapeSafe(input.description), createdAt: new Date().toISOString() });
    const saved = writeItems(key, items);
    filter.value = 'todos';
    render();
    form.reset();
    feedback.textContent = saved ? 'Anúncio pré-visualizado. Ele não foi publicado para outros moradores.' : 'Anúncio exibido nesta sessão. O navegador não permitiu salvá-lo.';
  });
  render();
}

function setupDemands() {
  const form = document.getElementById('demand-form');
  if (!form) return;
  const feed = document.getElementById('demand-feed');
  const filter = document.getElementById('demand-filter');
  const feedback = document.getElementById('demand-feedback');
  const key = KEYS.demandas;
  const render = () => {
    const selected = filter.value;
    const items = readItems(key).filter(item => selected === 'todos' || item.neighborhood.toLocaleLowerCase('pt-BR').includes(selected.toLocaleLowerCase('pt-BR')));
    if (!items.length) {
      setEmptyState(feed, selected === 'todos' ? 'O mural começa com a sua voz.' : 'Ainda não há publicações deste bairro.', 'Demandas adicionadas aqui ficam guardadas somente neste navegador.');
      return;
    }
    feed.replaceChildren(...items.map(item => {
      const card = createElement('article', 'demand-post');
      const header = createElement('div', 'post-author-line');
      header.append(createElement('span', 'post-avatar', 'BC'));
      const byline = createElement('div', 'post-byline');
      byline.append(createElement('strong', '', 'Morador de Balneário Camboriú'), createElement('small', '', 'Publicação local · não enviada à Prefeitura'));
      header.append(byline);
      card.append(header, makeMeta(item.category, item.neighborhood, 'ABERTA'), createElement('p', 'demand-post-copy', item.description));
      const action = createElement('button', 'support-action', `♡ Apoiar ${Number(item.supports) || 0}`);
      action.type = 'button';
      action.addEventListener('click', () => {
        const current = readItems(key);
        const match = current.find(row => row.id === item.id);
        if (match) { match.supports = (Number(match.supports) || 0) + 1; writeItems(key, current); render(); }
      });
      card.append(action);
      return card;
    }));
  };
  filter.addEventListener('change', render);
  form.addEventListener('submit', event => {
    event.preventDefault();
    const input = readForm(form);
    const items = readItems(key);
    items.unshift({ id: crypto.randomUUID(), category: input.category, neighborhood: escapeSafe(input.neighborhood), description: escapeSafe(input.description), supports: 0, createdAt: new Date().toISOString() });
    const saved = writeItems(key, items);
    filter.value = 'todos';
    render();
    form.reset();
    feedback.textContent = saved ? 'Publicação adicionada ao mural deste navegador. Ela não foi enviada a nenhum órgão público.' : 'Publicação visível nesta sessão; o navegador não permitiu salvá-la.';
  });
  render();
}

function setupEvents() {
  const form = document.getElementById('event-form');
  if (!form) return;
  const feed = document.getElementById('event-feed');
  const filter = document.getElementById('event-filter');
  const feedback = document.getElementById('event-feedback');
  const dateInput = form.elements.date;
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  dateInput.min = now.toISOString().slice(0, 16);
  const key = KEYS.eventos;
  const render = () => {
    const selected = filter.value;
    const items = readItems(key).filter(item => selected === 'todos' || item.category === selected).sort((a, b) => a.date.localeCompare(b.date));
    if (!items.length) {
      setEmptyState(feed, selected === 'todos' ? 'A agenda está esperando os primeiros eventos.' : 'Ainda não há eventos deste tipo.', 'Sugestões adicionadas aqui ficam guardadas somente neste navegador.');
      return;
    }
    feed.replaceChildren(...items.map(item => {
      const date = new Date(item.date);
      const card = createElement('article', 'event-card');
      const dateCard = createElement('div', 'event-date-card');
      dateCard.append(createElement('strong', '', new Intl.DateTimeFormat('pt-BR', { day: '2-digit' }).format(date)), createElement('span', '', new Intl.DateTimeFormat('pt-BR', { month: 'short' }).format(date).replace('.', '').toUpperCase()));
      const detail = createElement('div', 'event-detail');
      detail.append(makeMeta(item.category, item.venue, 'SUGESTÃO LOCAL'), createElement('h3', '', item.title));
      detail.append(createElement('p', '', item.description || 'Evento sugerido pela comunidade.'));
      detail.append(createElement('small', '', `Sugestão neste navegador · ${new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(date)}`));
      card.append(dateCard, detail);
      return card;
    }));
  };
  filter.addEventListener('change', render);
  form.addEventListener('submit', event => {
    event.preventDefault();
    const input = readForm(form);
    const items = readItems(key);
    items.push({ id: crypto.randomUUID(), title: escapeSafe(input.title), category: input.category, date: input.date, venue: escapeSafe(input.venue), description: escapeSafe(input.description), createdAt: new Date().toISOString() });
    const saved = writeItems(key, items);
    filter.value = 'todos';
    render();
    form.reset();
    feedback.textContent = saved ? 'Evento pré-visualizado. Ele não foi enviado para a agenda pública.' : 'Evento exibido nesta sessão. O navegador não permitiu salvá-lo.';
  });
  render();
}

setupListings();
setupDemands();
setupEvents();

