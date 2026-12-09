import { WHATSAPP_GROUP_URL } from './config.js';

const clock = document.getElementById('bc-clock');
const dateLabel = document.getElementById('bc-date');
const updateTime = () => {
  const now = new Date();
  if (clock) clock.textContent = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' }).format(now);
  if (dateLabel) dateLabel.textContent = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' }).format(now).toLocaleUpperCase('pt-BR');
};
updateTime();
setInterval(updateTime, 30_000);

const weather = document.getElementById('bc-weather');
if (weather) {
  const weatherLabels = { 0: 'céu limpo', 1: 'poucas nuvens', 2: 'parcialmente nublado', 3: 'nublado', 45: 'neblina', 48: 'neblina', 51: 'garoa leve', 53: 'garoa', 55: 'garoa forte', 61: 'chuva leve', 63: 'chuva', 65: 'chuva forte', 71: 'neve', 80: 'pancadas de chuva', 81: 'pancadas de chuva', 82: 'chuva intensa', 95: 'trovoadas', 96: 'trovoadas', 99: 'trovoadas' };
  fetch('https://api.open-meteo.com/v1/forecast?latitude=-26.9906&longitude=-48.6356&current=temperature_2m,weather_code&timezone=America%2FSao_Paulo')
    .then(response => { if (!response.ok) throw new Error('weather unavailable'); return response.json(); })
    .then(data => { weather.textContent = `${Math.round(data.current.temperature_2m)}°C · ${weatherLabels[data.current.weather_code] || 'condição atual'}`; })
    .catch(() => { weather.textContent = 'Clima indisponível'; });
}

const consent = document.getElementById('group-consent');
const access = document.getElementById('group-access');
const feedback = document.getElementById('group-feedback');
if (consent && access && feedback) {
  const sync = () => {
    access.disabled = !consent.checked || !WHATSAPP_GROUP_URL;
    feedback.textContent = !consent.checked
      ? 'Marque a caixa acima para concordar com as regras.'
      : WHATSAPP_GROUP_URL ? 'Obrigado por concordar com as regras.' : 'As regras foram aceitas. O link do grupo ainda precisa ser configurado.';
  };
  consent.addEventListener('change', sync);
  access.addEventListener('click', () => { if (consent.checked && WHATSAPP_GROUP_URL) window.open(WHATSAPP_GROUP_URL, '_blank', 'noopener,noreferrer'); });
  sync();
}

