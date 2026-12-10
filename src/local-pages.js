import { backendReady, db, setupRequired, messageFor } from './backend.js';

const safeNode = (tag, className, text) => { const n = document.createElement(tag); if (className) n.className = className; if (text !== undefined) n.textContent = text; return n; };
const metaLine = (category, neighborhood) => {
  const line = safeNode('div', 'post-meta');
  line.append(safeNode('span', 'post-category', category), safeNode('span', 'post-neighborhood', neighborhood));
  return line;
};
const emptyFeed = (feed, title, message) => {
  const empty = safeNode('div', 'local-empty');
  empty.append(safeNode('span', '', '＋'), safeNode('h3', '', title), safeNode('p', '', message));
  feed.replaceChildren(empty);
};
const text = (form, name) => String(new FormData(form).get(name) || '').trim();
const money = value => value === null || value === undefined || value === '' ? '' : new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(Number(value));
const makeSignInLink = (feedback, message) => {
  feedback.replaceChildren(document.createTextNode(`${message} `));
  const a = safeNode('a', '', 'Entre ou cadastre-se'); a.href = 'cadastro.html'; feedback.append(a);
};

async function init() {
  const page = document.body.dataset.page;
  const tables = { demandas: ['public_demands', 'demands'], classificados: ['public_classifieds', 'classifieds'], eventos: ['public_events', 'events'] };
  const [view, table] = tables[page] || [];
  const form = document.querySelector(`#${page === 'demandas' ? 'demand' : page === 'classificados' ? 'listing' : 'event'}-form`);
  if (!form || !view) return;
  const feed = document.getElementById(page === 'demandas' ? 'demand-feed' : page === 'classificados' ? 'listing-feed' : 'event-feed');
  const filter = document.getElementById(page === 'demandas' ? 'demand-filter' : page === 'classificados' ? 'listing-filter' : 'event-filter');
  const feedback = document.getElementById(page === 'demandas' ? 'demand-feedback' : page === 'classificados' ? 'listing-feedback' : 'event-feedback');
  const submit = form.querySelector('[type="submit"]');
  const searchInput = document.getElementById('listing-search');
  const neighborhoodInput = document.getElementById('listing-neighborhood');
  const sortInput = document.getElementById('listing-sort');
  const categoryInput = document.getElementById('listing-category');
  const photoInput = document.getElementById('listing-photos');
  let selectedListingCategory = 'todos';
  let listingRows = [];
  const setFormEnabled = enabled => { form.querySelectorAll('input,select,textarea,button').forEach(el => { el.disabled = !enabled; }); };
  if (page === 'eventos') {
    const now = new Date(); now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    form.elements.date.min = now.toISOString().slice(0, 16);
  }

  if (!backendReady) {
    setFormEnabled(false);
    makeSignInLink(feedback, setupRequired);
    emptyFeed(feed, 'Integração ainda não configurada.', 'Crie o projeto Supabase e aplique o schema para carregar o mural compartilhado.');
    return;
  }

  async function load() {
    const selected = page === 'demandas' ? (filter.value.trim() || 'todos') : filter.value;
    let query = db.from(view).select('*').order(page === 'eventos' ? 'event_date' : 'created_at', { ascending: page === 'eventos' });
    if (selected !== 'todos') {
      if (page === 'demandas') query = query.ilike('neighborhood', `%${selected}%`);
      else query = query.eq('category', selected);
    }
    const { data: rows, error } = await query;
    if (error) { emptyFeed(feed, 'Não foi possível carregar o mural.', messageFor(error)); return; }
    if (!rows?.length && page === 'classificados') { listingRows = []; renderListings(); return; }
    if (!rows?.length) {
      emptyFeed(feed, page === 'demandas' ? 'O mural começa com a sua voz.' : page === 'classificados' ? 'Seja o primeiro a anunciar.' : 'A agenda está esperando os primeiros eventos.', 'Quando alguém publicar, o conteúdo ficará visível para todos os visitantes.');
      return;
    }
    if (page === 'classificados') { listingRows = rows; renderListings(); return; }
    feed.replaceChildren(...rows.map(row => page === 'demandas' ? demandCard(row) : eventCard(row)));
  }

  function ownDeleteButton(row, rpcName) {
    if (!row.is_mine) return null;
    const button = safeNode('button', 'own-delete', 'Excluir minha publicação');
    button.type = 'button';
    button.addEventListener('click', async () => {
      if (!confirm('Excluir esta publicação?')) return;
      button.disabled = true;
      const { data, error } = await db.rpc(rpcName, { p_id: row.id });
      if (error || !data) { feedback.textContent = error ? messageFor(error) : 'Não foi possível excluir esta publicação.'; button.disabled = false; return; }
      await load();
      feedback.textContent = 'Publicação excluída.';
    });
    return button;
  }
  function demandCard(row) {
    const card = safeNode('article', 'demand-post');
    const author = safeNode('div', 'post-author-line');
    author.append(safeNode('span', 'post-avatar', 'BC'));
    const byline = safeNode('div', 'post-byline');
    byline.append(safeNode('strong', '', 'Morador de Balneário Camboriú'), safeNode('small', '', `Publicado em ${new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium' }).format(new Date(row.created_at))}`));
    author.append(byline);
    card.append(author, metaLine(row.category, row.neighborhood), safeNode('p', 'demand-post-copy', row.description));
    const action = safeNode('button', `support-action${row.supported_by_me ? ' is-supported' : ''}`, `${row.supported_by_me ? '♥ Apoiando' : '♡ Apoiar'} ${Number(row.support_total) || 0}`);
    action.type = 'button';
    action.addEventListener('click', async () => {
      const { data: auth } = await db.auth.getSession();
      if (!auth.session) { makeSignInLink(feedback, 'Entre para apoiar uma demanda.'); return; }
      action.disabled = true;
      const { data, error } = await db.rpc('toggle_demand_support', { p_demand_id: row.id });
      if (error) { feedback.textContent = messageFor(error); action.disabled = false; return; }
      action.textContent = `${data[0].supported ? '♥ Apoiando' : '♡ Apoiar'} ${data[0].total}`;
      action.classList.toggle('is-supported', data[0].supported);
      action.disabled = false;
    });
    card.append(action);
    const del = ownDeleteButton(row, 'delete_own_demand'); if (del) card.append(del);
    return card;
  }
  function listingCard(row) {
    const card = safeNode('article', 'listing-card');
    const images = Array.isArray(row.photo_urls) ? row.photo_urls : [];
    if (images[0]) { const image = safeNode('img', 'listing-image'); image.src = images[0]; image.alt = row.title; image.loading = 'lazy'; card.append(image); }
    const header = metaLine(row.category, row.neighborhood);
    const details = row.details && typeof row.details === 'object' ? row.details : {};
    card.append(header);
    if (row.price_type === 'gratuito') card.append(safeNode('strong', 'listing-price', 'Gratuito'));
    else if (row.price !== null && row.price !== undefined) card.append(safeNode('strong', 'listing-price', `${money(row.price)}${row.category === 'Imóveis para alugar' ? ' / mês' : ''}`));
    if (row.category === 'Imóveis para alugar' && details.property_type) card.append(safeNode('p', 'listing-facts', `${details.property_type}${details.bedrooms ? ` · ${details.bedrooms} quartos` : ''}`));
    if (row.category === 'Empregos' && details.employment_type) card.append(safeNode('p', 'listing-facts', `${details.employment_type}${details.salary ? ` · ${details.salary}` : ''}`));
    if (details.condition) card.append(safeNode('p', 'listing-facts', details.condition));
    card.append(safeNode('h3', '', row.title), safeNode('p', 'listing-description', row.description), safeNode('p', 'listing-contact', `Contato público: ${row.contact}`), safeNode('small', 'listing-date', `Publicado em ${new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium' }).format(new Date(row.created_at))}`));
    const del = ownDeleteButton(row, 'delete_own_classified'); if (del) card.append(del);
    return card;
  }
  function eventCard(row) {
    const date = new Date(row.event_date);
    const card = safeNode('article', 'event-card');
    const dateCard = safeNode('div', 'event-date-card');
    dateCard.append(safeNode('strong', '', new Intl.DateTimeFormat('pt-BR', { day: '2-digit' }).format(date)), safeNode('span', '', new Intl.DateTimeFormat('pt-BR', { month: 'short' }).format(date).replace('.', '').toUpperCase()));
    const detail = safeNode('div', 'event-detail');
    detail.append(metaLine(row.category, row.venue), safeNode('h3', '', row.title), safeNode('p', '', row.description || 'Evento da comunidade.'));
    detail.append(safeNode('small', '', new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeStyle: 'short' }).format(date)));
    const del = ownDeleteButton(row, 'delete_own_event'); if (del) detail.append(del);
    card.append(dateCard, detail); return card;
  }

  const { data: auth } = await db.auth.getSession();
  if (!auth.session) makeSignInLink(feedback, 'Entre ou cadastre-se para publicar e apoiar.');
  setFormEnabled(Boolean(auth.session));
  if (auth.session) feedback.textContent = 'Seu conteúdo será publicado para todos. Você poderá excluir suas próprias publicações.';
  filter.addEventListener(page === 'demandas' ? 'input' : 'change', load);
  if (page === 'classificados') {
    const renderCategoryFields = () => {
      document.querySelectorAll('.listing-fields').forEach(group => { group.hidden = group.dataset.fields !== categoryInput.value; });
      const isJob = categoryInput.value === 'Empregos';
      const price = form.elements.price; const priceType = form.elements.price_type;
      price.required = categoryInput.value === 'Produtos' || categoryInput.value === 'Imóveis para alugar';
      priceType.disabled = isJob;
      if (isJob) { price.value = ''; price.required = false; priceType.value = 'negociavel'; }
      document.getElementById('price-label').firstChild.textContent = isJob ? 'Salário mensal (R$)' : 'Preço (R$)';
      document.getElementById('price-label').hidden = isJob;
      document.getElementById('price-type-label').hidden = isJob;
    };
    categoryInput.addEventListener('change', renderCategoryFields);
    document.querySelectorAll('[data-category-filter]').forEach(button => button.addEventListener('click', () => {
      selectedListingCategory = button.dataset.categoryFilter;
      document.querySelectorAll('[data-category-filter]').forEach(tile => tile.classList.toggle('is-active', tile === button));
      renderListings();
    }));
    [searchInput, neighborhoodInput].forEach(input => input?.addEventListener('input', renderListings));
    sortInput?.addEventListener('change', renderListings);
    photoInput?.addEventListener('change', () => {
      const preview = document.getElementById('listing-photo-preview');
      const files = [...photoInput.files];
      if (files.length > 6 || files.some(file => file.size > 5 * 1024 * 1024)) { photoInput.value = ''; preview.textContent = 'Escolha até 6 fotos de no máximo 5 MB cada.'; return; }
      preview.replaceChildren(...files.map(file => { const image = safeNode('img'); image.alt = `Prévia: ${file.name}`; image.src = URL.createObjectURL(file); return image; }));
    });
  }
  function renderListings() {
    if (page !== 'classificados') return;
    const query = (searchInput?.value || '').trim().toLocaleLowerCase('pt-BR');
    const neighborhood = (neighborhoodInput?.value || '').trim().toLocaleLowerCase('pt-BR');
    let rows = listingRows.filter(row => (selectedListingCategory === 'todos' || row.category === selectedListingCategory)
      && (!query || `${row.title} ${row.description} ${row.category} ${row.neighborhood}`.toLocaleLowerCase('pt-BR').includes(query))
      && (!neighborhood || row.neighborhood.toLocaleLowerCase('pt-BR').includes(neighborhood)));
    if (sortInput?.value === 'menor-preco') rows.sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity));
    else if (sortInput?.value === 'maior-preco') rows.sort((a, b) => (b.price ?? -Infinity) - (a.price ?? -Infinity));
    else rows.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    const count = document.getElementById('listing-count'); if (count) count.textContent = `${rows.length} ${rows.length === 1 ? 'anúncio' : 'anúncios'}`;
    if (!rows.length) { emptyFeed(feed, 'Nenhum anúncio encontrado.', 'Mude os filtros ou busque outro termo.'); return; }
    feed.replaceChildren(...rows.map(listingCard));
  }
  db.auth.onAuthStateChange((_event, session) => setTimeout(() => {
    setFormEnabled(Boolean(session));
    if (!session) makeSignInLink(feedback, 'Entre ou cadastre-se para publicar e apoiar.');
    else feedback.textContent = 'Seu conteúdo será publicado para todos. Você poderá excluir suas próprias publicações.';
  }, 0));
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const { data: current } = await db.auth.getSession();
    if (!current.session) { location.href = 'cadastro.html'; return; }
    submit.disabled = true; feedback.textContent = 'Publicando…';
    let payload;
    if (page === 'demandas') payload = { user_id: current.session.user.id, category: text(form, 'category'), neighborhood: text(form, 'neighborhood'), description: text(form, 'description') };
    if (page === 'classificados') {
      const category = text(form, 'category');
      const details = {};
      ['condition', 'property_type', 'bedrooms', 'condo_fee', 'company', 'employment_type', 'salary'].forEach(key => { const value = text(form, key); if (value) details[key] = value; });
      let photoUrls = [];
      const photos = [...(photoInput?.files || [])];
      if (photos.length) {
        for (const file of photos) {
          const safeName = file.name.normalize('NFKD').replace(/[^a-zA-Z0-9._-]/g, '-').slice(-90);
          const path = `${current.session.user.id}/${crypto.randomUUID()}-${safeName}`;
          const { error: uploadError } = await db.storage.from('listing-photos').upload(path, file, { contentType: file.type, upsert: false });
          if (uploadError) { submit.disabled = false; feedback.textContent = `Não foi possível enviar as fotos: ${messageFor(uploadError)}`; return; }
          photoUrls.push(db.storage.from('listing-photos').getPublicUrl(path).data.publicUrl);
        }
      }
      const rawPrice = text(form, 'price');
      payload = { user_id: current.session.user.id, title: text(form, 'title'), category, neighborhood: text(form, 'neighborhood'), description: text(form, 'description'), contact: text(form, 'contact'), price: rawPrice ? Number(rawPrice) : null, price_type: text(form, 'price_type') || 'negociavel', details, photo_urls: photoUrls };
    }
    if (page === 'eventos') payload = { user_id: current.session.user.id, title: text(form, 'title'), category: text(form, 'category'), event_date: new Date(text(form, 'date')).toISOString(), venue: text(form, 'venue'), description: text(form, 'description') };
    const { error } = await db.from(table).insert(payload);
    submit.disabled = false;
    if (error) { feedback.textContent = messageFor(error); return; }
    form.reset(); filter.value = page === 'demandas' ? '' : 'todos'; if (page === 'classificados') { renderListings(); document.querySelectorAll('.listing-fields').forEach(group => { group.hidden = true; }); } await load();
    feedback.textContent = 'Publicado para os visitantes do portal.';
  });
  await load();
}

init();

