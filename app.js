// app.js
import { calcCarbs, calcFluids, calcSodium, calcKcal, calcTimeline, calcRecipe, calcServings, calcSchedule, FLUID_TARGET_ML } from './calc.js';

// ── STATE ──────────────────────────────────────────────────────────────
const state = {
  weightKg: 80,
  weightUnit: 'kg',
  giLevel: 'moderate',
  sweatRate: 'medium',
  hours: 1,
  minutes: 0,
  hrZone: 3,
  weather: null,       // { tempC, symbol, city, condition }
  strategies: {
    caffeine: true,
    diyDrink: true,
    commercial: false,
  },
  diy: {
    carbSource: 'sugar',        // 'sugar' | 'sugar-malto' | 'malto-fructose'
    gfRatio: 1.25,              // 1.25 (= 1:0.8) | 2 (= 2:1)
    sodiumSource: 'table-salt', // 'table-salt' | 'sea-salt' | 'sodium-citrate'
  },
  flaskSize: 500,
  customCarbs: { enabled: false, value: 90 },  // 20-150 g/hr override
  commercialProduct: 'gel160',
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

  const tabInputs = document.getElementById('tab-inputs');
  const tabPlan = document.getElementById('tab-plan');
  tabInputs.classList.toggle('active', isInputs);
  tabPlan.classList.toggle('active', !isInputs);
  tabInputs.setAttribute('aria-selected', String(isInputs));
  tabPlan.setAttribute('aria-selected', String(!isInputs));
  // Roving tabindex: only the active tab is a tab stop.
  tabInputs.tabIndex = isInputs ? 0 : -1;
  tabPlan.tabIndex = isInputs ? -1 : 0;

  if (!isInputs) renderPlan();
}

document.getElementById('btn-to-inputs').addEventListener('click', () => showScreen('screen-main'));
document.getElementById('btn-to-plan').addEventListener('click', () => { showScreen('screen-main'); showTab('plan'); });
document.getElementById('tab-inputs').addEventListener('click', () => showTab('inputs'));
document.getElementById('tab-plan').addEventListener('click', () => showTab('plan'));

// Arrow-key navigation for the tablist (WAI-ARIA tabs pattern).
document.querySelector('.tabs').addEventListener('keydown', e => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'Home' && e.key !== 'End') return;
  e.preventDefault();
  const onInputs = document.getElementById('tab-inputs').classList.contains('active');
  let next;
  if (e.key === 'Home') next = 'inputs';
  else if (e.key === 'End') next = 'plan';
  else next = onInputs ? 'plan' : 'inputs'; // only two tabs, so either arrow toggles
  showTab(next);
  document.getElementById(`tab-${next}`).focus();
});

// ── PROFILE SCREEN ─────────────────────────────────────────────────────
const weightInput = document.getElementById('weight-input');
weightInput.addEventListener('input', () => {
  const raw = parseFloat(weightInput.value) || 80;
  state.weightKg = state.weightUnit === 'kg' ? raw : raw / 2.205;
});

document.querySelectorAll('.unit-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    if (btn.dataset.unit === state.weightUnit) return;
    document.querySelectorAll('.unit-btn').forEach(b => {
      b.classList.remove('active');
      b.setAttribute('aria-pressed', 'false');
    });
    btn.classList.add('active');
    btn.setAttribute('aria-pressed', 'true');
    state.weightUnit = btn.dataset.unit;
    // weightKg stays canonical; re-render the display in the new unit.
    weightInput.value = state.weightUnit === 'lbs'
      ? Math.round(state.weightKg * 2.205)
      : Math.round(state.weightKg);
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
    document.querySelectorAll('.zone-btn').forEach(b => {
      b.classList.remove('active');
      b.setAttribute('aria-pressed', 'false');
    });
    btn.classList.add('active');
    btn.setAttribute('aria-pressed', 'true');
    state.hrZone = parseInt(btn.dataset.zone);
  });
});

// Strategy toggles
const stratMap = {
  'strat-caffeine':   'caffeine',
  'strat-diy-drink':  'diyDrink',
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
    document.querySelectorAll('.flask-tab').forEach(b => {
      b.classList.remove('active');
      b.setAttribute('aria-pressed', 'false');
    });
    btn.classList.add('active');
    btn.setAttribute('aria-pressed', 'true');
    state.flaskSize = btn.dataset.flask === 'full' ? 'full' : parseInt(btn.dataset.flask);
    renderRecipe();
  });
});

// ── DIY DRINK CONFIG ───────────────────────────────────────────────────
const CARB_HINTS = {
  'sugar':          'Athletes looking for the cheapest, most convenient way to fuel standard rides/runs',
  'sugar-malto':    'Athletes wanting ratio control without buying fructose powder',
  'malto-fructose': "Athletes aiming for premium-level precision and optimal osmolality who don't mind weighing powders",
};
const SODIUM_HINTS = {
  'table-salt':     'Table salt has ~388mg sodium per gram. Cheap, easy to dissolve, classic option.',
  'sea-salt':       'Sea salt has ~380mg sodium per gram. Mineral rich, otherwise similar to table salt.',
  'sodium-citrate': 'Sodium citrate has ~234mg sodium per gram. Gentler on the gut.',
};

document.getElementById('carb-source').addEventListener('change', e => {
  state.diy.carbSource = e.target.value;
  document.getElementById('carb-hint').innerHTML =
    `<strong>Best for:</strong> ${CARB_HINTS[e.target.value]}`;
  // Sucrose is fixed 1:1, so the ratio toggle only applies to blends.
  document.getElementById('gf-ratio-group').classList.toggle('hidden', e.target.value === 'sugar');
});

document.querySelectorAll('#gf-ratio .seg-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#gf-ratio .seg-btn').forEach(b => {
      b.classList.remove('active');
      b.setAttribute('aria-pressed', 'false');
    });
    btn.classList.add('active');
    btn.setAttribute('aria-pressed', 'true');
    state.diy.gfRatio = parseFloat(btn.dataset.ratio);
  });
});

document.getElementById('sodium-source').addEventListener('change', e => {
  state.diy.sodiumSource = e.target.value;
  document.getElementById('sodium-hint').textContent = SODIUM_HINTS[e.target.value];
});

// The config card only applies while the DIY drink strategy is on.
function syncDiyConfigVisibility() {
  document.getElementById('diy-config').classList.toggle('hidden', !state.strategies.diyDrink);
}
document.getElementById('strat-diy-drink').addEventListener('change', syncDiyConfigVisibility);
syncDiyConfigVisibility();

// ── CARB TARGET OVERRIDE ───────────────────────────────────────────────
const customToggle = document.getElementById('custom-carbs-toggle');
const customSlider = document.getElementById('custom-carbs-slider');

function setCustomCarbLabel() {
  document.getElementById('custom-carbs-label').textContent = `${state.customCarbs.value} g/hr`;
}

customToggle.addEventListener('change', () => {
  state.customCarbs.enabled = customToggle.checked;
  if (customToggle.checked) {
    // Start from the currently calculated target, clamped to the slider range.
    const durationHours = (state.hours * 60 + state.minutes) / 60;
    const calculated = calcCarbs(durationHours, state.giLevel, state.hrZone);
    const v = Math.min(150, Math.max(20, Math.round(calculated / 5) * 5));
    state.customCarbs.value = v;
    customSlider.value = v;
    setCustomCarbLabel();
  }
  document.getElementById('custom-carbs-group').classList.toggle('hidden', !customToggle.checked);
});

customSlider.addEventListener('input', () => {
  state.customCarbs.value = parseInt(customSlider.value);
  setCustomCarbLabel();
});

// ── COMMERCIAL PRODUCT ─────────────────────────────────────────────────
const COMMERCIAL_PRODUCTS = {
  gel100: { name: 'Maurten Gel 100',       carbs: 25, note: 'per gel' },
  gel160: { name: 'Maurten Gel 160',       carbs: 40, note: 'per gel' },
  mix320: { name: 'Maurten Drink Mix 320', carbs: 80, note: 'per 500ml serving' },
};

document.getElementById('commercial-product').addEventListener('change', e => {
  state.commercialProduct = e.target.value;
});

function syncCommercialVisibility() {
  document.getElementById('commercial-group').classList.toggle('hidden', !state.strategies.commercial);
}
document.getElementById('strat-commercial').addEventListener('change', syncCommercialVisibility);
syncCommercialVisibility();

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

// Thresholds mirror HEAT_MODIFIER in calc.js so the note matches the fluid calc.
function sweatNote(tempC) {
  if (tempC <= 15) return 'Cool conditions — standard fluid targets.';
  if (tempC < 20) return 'Mild conditions — slightly increased fluid needs.';
  if (tempC < 28) return 'Warm conditions — increased fluid needs.';
  return 'Hot conditions — significantly increased fluid needs.';
}

// Escape external (Nominatim / met.no) strings before they reach innerHTML.
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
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
        <div class="weather-city">${escapeHtml(shortName)}</div>
        <div class="weather-detail">${escapeHtml(symbol.replace(/_/g, ' '))} · ${tempC}°C</div>
        <div class="weather-note">${sweatNote(tempC)}</div>
      </div>`;
  } catch (err) {
    const el = document.getElementById('weather-result');
    el.classList.remove('hidden');
    el.innerHTML =
      `<span class="weather-emoji">⚠️</span><div class="weather-detail">${escapeHtml(err.message || 'Could not fetch weather. Check city name.')}</div>`;
  } finally {
    btn.textContent = 'Get Weather';
    btn.disabled = false;
  }
});

// ── RENDER PLAN ────────────────────────────────────────────────────────
function getPlanValues() {
  const totalMinutes = state.hours * 60 + state.minutes;
  const durationHours = totalMinutes / 60;
  const tempC = state.weather?.tempC ?? 15;

  const carbsPerHr = state.customCarbs.enabled
    ? state.customCarbs.value
    : calcCarbs(durationHours, state.giLevel, state.hrZone);
  const fluidsPerHr = FLUID_TARGET_ML;
  const sweatLossPerHr = calcFluids(state.weightKg, state.sweatRate, tempC);
  // Sodium replaces sweat losses, so it scales with the loss estimate —
  // not with the (deliberately lower) 350ml/hr intake target.
  const sodiumPerHr = calcSodium(state.sweatRate, sweatLossPerHr);
  const totalKcal = calcKcal(carbsPerHr, durationHours);
  const timeline = calcTimeline(totalMinutes);

  return { totalMinutes, durationHours, carbsPerHr, fluidsPerHr, sweatLossPerHr, sodiumPerHr, totalKcal, timeline };
}

function renderGauges(carbsPerHr, fluidsPerHr, sodiumPerHr, sweatLossPerHr) {
  const replacePct = Math.round((fluidsPerHr / sweatLossPerHr) * 100);
  const fluidTooltip = `
    <span class="tooltip-wrap">
      <button class="info-btn" aria-label="Fluid and sweat balance">ⓘ</button>
      <span class="tooltip" role="tooltip">
        <strong>Fluid &amp; sweat balance</strong><br>
        Est. sweat loss: ~${sweatLossPerHr} ml/hr<br>
        Planned intake: ${fluidsPerHr} ml/hr (~${replacePct}%)<br>
        Replacing 100% of sweat loss during a workout isn't ideal.
      </span>
    </span>`;

  const gauges = [
    { label: 'Carbs /hr', value: carbsPerHr, unit: 'g',  max: 120,  extra: '' },
    { label: 'Fluids /hr', value: fluidsPerHr, unit: 'ml', max: 1000, extra: fluidTooltip },
    { label: 'Sodium /hr', value: sodiumPerHr, unit: 'mg', max: 1500, extra: '' },
  ];

  document.getElementById('plan-gauges').innerHTML = gauges.map(g => {
    const pct = Math.min(g.value / g.max, 1);
    const r = 36; const cx = 45; const cy = 50;
    const startAngle = Math.PI;
    const endAngle = startAngle + pct * Math.PI;
    const x1 = cx + r * Math.cos(startAngle);
    const y1 = cy + r * Math.sin(startAngle);
    const x2 = cx + r * Math.cos(endAngle);
    const y2 = cy + r * Math.sin(endAngle);
    // Fill arc spans at most π (180°), so the SVG large-arc-flag is always 0.
    const largeArc = 0;

    return `<div class="gauge-wrap">
      <div class="gauge-label">${g.label}</div>
      <svg class="gauge-svg" viewBox="0 0 90 56" width="90" height="56">
        <path d="M${cx - r},${cy} A${r},${r} 0 0,1 ${cx + r},${cy}"
          fill="none" stroke="#1a2d42" stroke-width="8" stroke-linecap="round"/>
        <path d="M${x1},${y1} A${r},${r} 0 ${largeArc},1 ${x2},${y2}"
          fill="none" stroke="#2ecc71" stroke-width="8" stroke-linecap="round"/>
        <text x="${cx}" y="44" text-anchor="middle" fill="#fff"
          font-family="Lato,sans-serif" font-size="17" font-weight="700">${g.value}</text>
        <text x="${cx}" y="55" text-anchor="middle" fill="#6b7280"
          font-family="Lato,sans-serif" font-size="9">${g.unit}</text>
      </svg>
      <div class="gauge-target">Target: ${g.value}${g.unit}${g.extra}</div>
    </div>`;
  }).join('');
}

function renderPlan() {
  const { totalMinutes, carbsPerHr, fluidsPerHr, sweatLossPerHr, sodiumPerHr, totalKcal, timeline } = getPlanValues();

  const h = Math.floor(totalMinutes / 60).toString().padStart(2, '0');
  const m = (totalMinutes % 60).toString().padStart(2, '0');
  document.getElementById('plan-duration').textContent = `${h}:${m}`;
  document.getElementById('plan-kcal').textContent = `${totalKcal} kcal`;

  renderGauges(carbsPerHr, fluidsPerHr, sodiumPerHr, sweatLossPerHr);
  renderTimeline(timeline, totalMinutes, state.strategies.caffeine);
  renderSchedule();
  renderRecipe();
  renderCommercial();
}

// ── RENDER TIMELINE ────────────────────────────────────────────────────
const SVG_PLAY = '<svg width="10" height="10" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z" fill="#fff"/></svg>';
const SVG_COFFEE = '<svg width="11" height="11" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9h10v4a5 5 0 0 1-10 0V9z" fill="#fff"/><path d="M15 10h1.5a2 2 0 0 1 0 4H15" stroke="#fff" fill="none" stroke-width="1.6"/><path d="M8 3.5v2.5M12 3.5v2.5" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/></svg>';

function renderTimeline(eventMinutes, totalMinutes, caffeineOn) {
  const dots = [];
  if (caffeineOn) dots.push(`<div class="tdot tdot-caffeine" title="Caffeine pre-load (-1 h)">${SVG_COFFEE}</div>`);
  dots.push(`<div class="tdot tdot-start" title="Start">${SVG_PLAY}</div>`);
  for (const t of eventMinutes) {
    dots.push(`<div class="tdot tdot-water" title="${t} min">💧</div>`);
  }
  dots.push(`<div class="tdot tdot-stop" title="Finish">■</div>`);

  const endLabel = totalMinutes >= 60
    ? `${(totalMinutes / 60).toFixed(1).replace('.0', '')}h`
    : `${totalMinutes}m`;
  const midMin = Math.round(totalMinutes / 2);
  const midLabel = midMin >= 60
    ? `${(midMin / 60).toFixed(1).replace('.0', '')}h`
    : `${midMin}m`;
  const startLabel = caffeineOn ? '-1 h' : '0h';

  document.getElementById('plan-timeline').innerHTML = `
    <div class="timeline-track">
      <div class="timeline-dots">${dots.join('')}</div>
    </div>
    <div class="timeline-markers">
      <span>${startLabel}</span><span>${midLabel}</span><span>${endLabel}</span>
    </div>`;
}

// ── RENDER RECIPE ──────────────────────────────────────────────────────
function renderRecipe() {
  const recipeCard = document.getElementById('recipe-card');
  const showDiy = state.strategies.diyDrink;
  recipeCard.classList.toggle('hidden', !showDiy);
  if (!showDiy) return;

  const { carbsPerHr, fluidsPerHr, sodiumPerHr, durationHours } = getPlanValues();

  let flaskMl;
  if (state.flaskSize === 'full') {
    flaskMl = Math.round(fluidsPerHr * durationHours);
  } else {
    flaskMl = state.flaskSize;
  }

  const recipe = calcRecipe(carbsPerHr, fluidsPerHr, sodiumPerHr, flaskMl, state.diy);

  const ratioLabel = state.diy.carbSource === 'sugar'
    ? '1:1'
    : (state.diy.gfRatio === 2 ? '2:1' : '1:0.8');
  const label = state.flaskSize === 'full'
    ? `Entire prep (${Math.round(durationHours * 10) / 10}h)`
    : `Per ${flaskMl}ml Flask`;

  document.getElementById('recipe-sub').textContent = `${label} · G:F ${ratioLabel}`;

  const ingr = [
    { amount: `${recipe.waterMl}ml`, name: 'Plain Water', isWater: true },
    ...recipe.carbs.map(c => ({ amount: `${c.grams}g`, name: c.name, isWater: false })),
    { amount: `${recipe.saltG}g`, name: recipe.saltName, isWater: false },
  ];

  document.getElementById('recipe-ingredients').innerHTML = ingr.map(i =>
    `<div class="ingredient">
      <div class="ingredient-amount${i.isWater ? ' water' : ''}">${i.amount}</div>
      <div class="ingredient-name">${i.name}</div>
    </div>`
  ).join('');
}

// ── RENDER SCHEDULE ────────────────────────────────────────────────────
function renderSchedule() {
  const { totalMinutes, carbsPerHr, fluidsPerHr } = getPlanValues();
  const product = COMMERCIAL_PRODUCTS[state.commercialProduct];
  const rows = calcSchedule({
    totalMinutes, carbsPerHr, fluidsPerHr,
    weightKg: state.weightKg,
    caffeineOn: state.strategies.caffeine,
    diyDrinkOn: state.strategies.diyDrink,
    commercialOn: state.strategies.commercial,
    product: { name: product.name, carbs: product.carbs },
  });
  document.getElementById('schedule-body').innerHTML = rows.map(r =>
    `<tr><td class="sched-time">${r.timeLabel}</td><td>${r.text}</td><td class="sched-carbs">${r.carbs}</td></tr>`
  ).join('');
}

// ── RENDER COMMERCIAL ──────────────────────────────────────────────────
function renderCommercial() {
  const card = document.getElementById('commercial-card');
  card.classList.toggle('hidden', !state.strategies.commercial);
  if (!state.strategies.commercial) return;

  const { carbsPerHr, durationHours } = getPlanValues();
  const product = COMMERCIAL_PRODUCTS[state.commercialProduct];
  const { perHour, total } = calcServings(carbsPerHr, durationHours, product.carbs);
  const base = state.commercialProduct === 'mix320' ? 'serving' : 'gel';
  const unit = total === 1 ? base : `${base}s`;

  document.getElementById('commercial-sub').textContent =
    `${product.name} · ${product.carbs}g carbs ${product.note}`;
  document.getElementById('commercial-info').innerHTML = `
    <div class="ingredient"><div class="ingredient-amount">${perHour} ×</div><div class="ingredient-name">per hour</div></div>
    <div class="ingredient"><div class="ingredient-amount">${total}</div><div class="ingredient-name">${unit} total</div></div>`;
}
