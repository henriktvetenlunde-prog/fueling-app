// calc.js

const CARB_TABLE = {
  //            minimal  moderate  well  elite
  short:      [  0,      15,       20,   30  ],  // <60min
  medium:     [ 30,      45,       55,   60  ],  // 60-120min
  long:       [ 60,      75,       85,   90  ],  // 2-3h
  verylong:   [ 75,      90,      100,  110  ],  // 3h+
};
const GI_INDEX = { minimal: 0, moderate: 1, well: 2, elite: 3 };
const ZONE_BONUS = { 1: 0, 2: 0, 3: 0, 4: 5, 5: 10 };

const SWEAT_ML_PER_KG = { low: 5, 'mod-low': 7, medium: 9, 'mod-high': 11, high: 14 };
const HEAT_MODIFIER = (temp) => {
  if (temp <= 15) return 1.0;
  if (temp < 20) return 1.05;
  if (temp < 28) return 1.10;
  return 1.20;
};

const SODIUM_MG_PER_L = { low: 600, 'mod-low': 750, medium: 900, 'mod-high': 1050, high: 1200 };

export function calcCarbs(durationHours, giLevel, hrZone) {
  let bucket;
  if (durationHours < 1)        bucket = 'short';
  else if (durationHours <= 2)  bucket = 'medium';
  else if (durationHours <= 3)  bucket = 'long';
  else                          bucket = 'verylong';

  const base = CARB_TABLE[bucket][GI_INDEX[giLevel]];
  const bonus = ZONE_BONUS[hrZone] ?? 0;
  return base + bonus;
}

export function calcFluids(weightKg, sweatProfile, tempC) {
  const base = (SWEAT_ML_PER_KG[sweatProfile] ?? 9) * weightKg;
  const adjusted = base * HEAT_MODIFIER(tempC);
  return Math.round(Math.min(adjusted, 1000));
}

export function calcSodium(sweatProfile, fluidsPerHr) {
  const mgPerL = SODIUM_MG_PER_L[sweatProfile] ?? 900;
  return Math.round((fluidsPerHr / 1000) * mgPerL);
}

export function calcKcal(carbsPerHr, durationHours) {
  return Math.round(carbsPerHr * durationHours * 4);
}

export function calcTimeline(totalMinutes) {
  const events = [];
  let t = 15;
  while (t <= totalMinutes) {
    events.push(t);
    t += 20;
  }
  return events;
}

// Sodium content per gram of each sodium ingredient (mg Na / g)
const SODIUM_MG_PER_G = { 'table-salt': 388, 'sea-salt': 380, 'sodium-citrate': 234 };
const SODIUM_NAMES = { 'table-salt': 'Table Salt', 'sea-salt': 'Sea Salt', 'sodium-citrate': 'Sodium Citrate' };

// Returns ingredient amounts for a given flaskMl.
// diyConfig: { carbSource: 'sugar'|'sugar-malto'|'malto-fructose',
//              gfRatio: 1.25 (=1:0.8) | 2 (=2:1),
//              sodiumSource: 'table-salt'|'sea-salt'|'sodium-citrate' }
export function calcRecipe(carbsPerHr, fluidsPerHr, sodiumPerHr, flaskMl, diyConfig) {
  const { carbSource = 'sugar', gfRatio = 1.25, sodiumSource = 'table-salt' } = diyConfig ?? {};
  const flasksPerHr = fluidsPerHr / flaskMl;
  const carbsPerFlask = carbsPerHr / flasksPerHr;
  const sodiumPerFlask = sodiumPerHr / flasksPerHr;
  const round1 = (n) => +n.toFixed(1);

  let carbs;
  if (carbSource === 'sugar') {
    // Sucrose is inherently 1:1 G:F — ratio is ignored.
    carbs = [{ name: 'Table Sugar', grams: round1(carbsPerFlask) }];
  } else if (carbSource === 'sugar-malto') {
    // Sugar supplies all fructose (half its mass); malto tops up glucose to hit gfRatio.
    const sugar = (2 * carbsPerFlask) / (gfRatio + 1);
    carbs = [
      { name: 'Table Sugar',  grams: round1(sugar) },
      { name: 'Maltodextrin', grams: round1(carbsPerFlask - sugar) },
    ];
  } else {
    // malto-fructose: direct split at gfRatio.
    const malto = (carbsPerFlask * gfRatio) / (gfRatio + 1);
    carbs = [
      { name: 'Maltodextrin', grams: round1(malto) },
      { name: 'Fructose',     grams: round1(carbsPerFlask - malto) },
    ];
  }

  return {
    waterMl: flaskMl,
    carbs,
    saltName: SODIUM_NAMES[sodiumSource],
    saltG: round1(sodiumPerFlask / SODIUM_MG_PER_G[sodiumSource]),
  };
}
