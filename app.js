// app.js
import { calcCarbs, calcFluids, calcSodium, calcKcal, calcTimeline, calcRecipe } from './calc.js';

// ── STATE ──────────────────────────────────────────────────────────────
const state = {
  weightKg: 80,
  weightUnit: 'kg',
  giLevel: 'moderate',
  sweatRate: 'medium',
  hours: 1,
  minutes: 30,
  hrZone: 3,
  weather: null,       // { tempC, symbol, city, condition }
  strategies: {
    caffeine: true,
    bicarb: false,
    diyDrink: true,
    diyGel: false,
    commercial: false,
  },
  flaskSize: 500,
};

const SWEAT_PROFILES = ['low', 'mod-low', 'medium', 'mod-high', 'high'];
const SWEAT_DESCS = [
  'Low Sweat Profile: minimal fluid loss. Suitable for cool, easy conditions.',
  'Mod-Low Sweat Profile: below average sweat rate. Light or cool sessions.',
  'Medium Sweat Profile: uses average science-based temperature baseline calculations.',
  'Mod-High Sweat Profile: above average sweat rate. Warm or intense sessions.',
  'High Sweat Profile: significant fluid loss. Hot weather or very high intensity.',
];

// ── SCREEN NAVIGATION ──────────────────────────────────────────────────
function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
}

function showTab(tabId) {
  const isInputs = tabId === 'inputs';
  document.getElementById('panel-inputs').classList.toggle('hidden', !isInputs);
  document.getElementById('panel-plan').classList.toggle('hidden', isInputs);
  document.getElementById('tab-inputs').classList.toggle('active', isInputs);
  document.getElementById('tab-plan').classList.toggle('active', !isInputs);
  if (!isInputs) renderPlan();
}

document.getElementById('btn-to-inputs').addEventListener('click', () => showScreen('screen-main'));
document.getElementById('btn-to-plan').addEventListener('click', () => { showScreen('screen-main'); showTab('plan'); });
document.getElementById('tab-inputs').addEventListener('click', () => showTab('inputs'));
document.getElementById('tab-plan').addEventListener('click', () => showTab('plan'));

// ── PROFILE SCREEN ─────────────────────────────────────────────────────
const weightInput = document.getElementById('weight-input');
weightInput.addEventListener('input', () => {
  const raw = parseFloat(weightInput.value) || 80;
  state.weightKg = state.weightUnit === 'kg' ? raw : raw / 2.205;
});

document.querySelectorAll('.unit-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.unit-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    state.weightUnit = btn.dataset.unit;
    // Convert displayed value
    const current = parseFloat(weightInput.value) || 80;
    if (state.weightUnit === 'lbs') {
      weightInput.value = Math.round(current * 2.205);
      state.weightKg = current;
    } else {
      weightInput.value = Math.round(current / 2.205);
      state.weightKg = parseFloat(weightInput.value);
    }
  });
});

document.getElementById('gi-level').addEventListener('change', e => {
  state.giLevel = e.target.value;
});

const sweatSlider = document.getElementById('sweat-rate');
sweatSlider.addEventListener('input', () => {
  const i = parseInt(sweatSlider.value);
  state.sweatRate = SWEAT_PROFILES[i];
  document.getElementById('sweat-label').textContent =
    SWEAT_PROFILES[i].split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join('-');
  document.getElementById('sweat-desc').textContent = SWEAT_DESCS[i];
});

// ── INPUTS TAB ─────────────────────────────────────────────────────────
document.getElementById('duration-hours').addEventListener('input', e => {
  state.hours = parseInt(e.target.value) || 0;
});
document.getElementById('duration-minutes').addEventListener('input', e => {
  state.minutes = Math.min(59, parseInt(e.target.value) || 0);
});

document.getElementById('zone-picker').querySelectorAll('.zone-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.zone-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    state.hrZone = parseInt(btn.dataset.zone);
  });
});

// Strategy toggles
const stratMap = {
  'strat-caffeine':   'caffeine',
  'strat-bicarb':     'bicarb',
  'strat-diy-drink':  'diyDrink',
  'strat-diy-gel':    'diyGel',
  'strat-commercial': 'commercial',
};
Object.entries(stratMap).forEach(([id, key]) => {
  document.getElementById(id).addEventListener('change', e => {
    state.strategies[key] = e.target.checked;
  });
});

// Flask tabs
document.getElementById('flask-tabs').querySelectorAll('.flask-tab').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.flask-tab').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    state.flaskSize = btn.dataset.flask === 'full' ? 'full' : parseInt(btn.dataset.flask);
    renderRecipe();
  });
});

// ── WEATHER ────────────────────────────────────────────────────────────
const YR_SYMBOLS = {
  clearsky:           '☀️', partlycloudy:        '⛅', cloudy:       '☁️',
  fair:               '🌤️', fog:                 '🌫️', heavyrain:   '🌧️',
  rain:               '🌦️', lightrain:           '🌦️', snow:        '❄️',
  sleet:              '🌨️', thunder:             '⛈️', default:     '🌡️',
};

function yrSymbolToEmoji(symbol) {
  const key = Object.keys(YR_SYMBOLS).find(k => symbol.includes(k));
  return YR_SYMBOLS[key] || YR_SYMBOLS.default;
}

function sweatNote(tempC) {
  if (tempC < 10) return 'Cool conditions — standard fluid targets.';
  if (tempC < 20) return 'Mild conditions — slightly increased fluid needs.';
  if (tempC < 28) return 'Warm conditions — increased fluid needs.';
  return 'Hot conditions — significantly increased fluid needs.';
}

document.getElementById('btn-fetch-weather').addEventListener('click', async () => {
  const city = document.getElementById('location-input').value.trim();
  if (!city) return;

  const btn = document.getElementById('btn-fetch-weather');
  btn.textContent = '…';
  btn.disabled = true;

  try {
    // 1. Geocode
    const geoRes = await fetch(
      `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(city)}&format=json&limit=1`,
      { headers: { 'Accept-Language': 'en' } }
    );
    const geoData = await geoRes.json();
    if (!geoData.length) throw new Error('Location not found');

    const { lat, lon, display_name } = geoData[0];
    const shortName = display_name.split(',').slice(0, 2).join(', ');

    // 2. Fetch weather
    const wxRes = await fetch(
      `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${parseFloat(lat).toFixed(4)}&lon=${parseFloat(lon).toFixed(4)}`,
      { headers: { 'User-Agent': 'FuelingApp/1.0 (contact@fuelplan.app)' } }
    );
    const wxData = await wxRes.json();
    const current = wxData.properties.timeseries[0].data;
    const tempC = current.instant.details.air_temperature;
    const symbol = current.next_1_hours?.summary?.symbol_code || 'default';

    state.weather = { tempC, symbol, city: shortName };

    // Render
    const el = document.getElementById('weather-result');
    el.classList.remove('hidden');
    el.innerHTML = `
      <span class="weather-emoji">${yrSymbolToEmoji(symbol)}</span>
      <div>
        <div class="weather-city">${shortName}</div>
        <div class="weather-detail">${symbol.replace(/_/g, ' ')} · ${tempC}°C</div>
        <div class="weather-note">${sweatNote(tempC)}</div>
      </div>`;
  } catch (err) {
    const el = document.getElementById('weather-result');
    el.classList.remove('hidden');
    el.innerHTML =
      `<span class="weather-emoji">⚠️</span><div class="weather-detail">${err.message || 'Could not fetch weather. Check city name.'}</div>`;
  } finally {
    btn.textContent = 'Get Weather';
    btn.disabled = false;
  }
});

// ── STUBS (implemented in Tasks 7–9) ───────────────────────────────────
function renderPlan() {}
function renderTimeline() {}
function renderRecipe() {}
