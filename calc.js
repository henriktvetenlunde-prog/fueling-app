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

// Hourly fluid intake target. Deliberately below sweat loss — science shows
// replacing 100% of sweat loss during a workout isn't ideal.
export const FLUID_TARGET_ML = 350;

// Sweat-loss modifiers relative to the Medium baseline of 9 ml/kg/hr.
const SWEAT_BASE_ML_PER_KG = 9;
const SWEAT_MODIFIER = { low: 0.70, 'mod-low': 0.85, medium: 1.0, 'mod-high': 1.175, high: 1.35 };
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

// Estimated sweat LOSS per hour (informational — intake target is FLUID_TARGET_ML).
export function calcFluids(weightKg, sweatProfile, tempC) {
  const base = SWEAT_BASE_ML_PER_KG * (SWEAT_MODIFIER[sweatProfile] ?? 1.0) * weightKg;
  return Math.round(base * HEAT_MODIFIER(tempC));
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
  let t = 20;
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

// Commercial product servings to hit the carb target.
export function calcServings(carbsPerHr, durationHours, carbsPerServing) {
  const perHour = +(carbsPerHr / carbsPerServing).toFixed(1);
  const total = Math.ceil((carbsPerHr * durationHours) / carbsPerServing);
  return { perHour, total };
}

// Caffeine pre-load: 4.5mg/kg (midpoint of 4-5mg/kg), nearest 25mg.
export function calcCaffeine(weightKg) {
  return Math.round((4.5 * weightKg) / 25) * 25;
}

// Ordered fueling-schedule rows: [{ timeLabel, text, carbs }].
// The 20-min event rhythm means 3 events/hour, so each event carries 1/3
// of the hourly carb and fluid targets.
export function calcSchedule({ totalMinutes, carbsPerHr, fluidsPerHr, weightKg,
                               caffeineOn, diyDrinkOn, commercialOn, product }) {
  const rows = [];
  const fmt = (m) =>
    `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

  if (caffeineOn) {
    rows.push({
      timeLabel: '-1 h',
      text: `Caffeine Pre-load: ~${calcCaffeine(weightKg)}mg (pill/coffee)`,
      carbs: 0,
    });
  }

  const eventCarbs = Math.round(carbsPerHr / 3);

  if (diyDrinkOn) {
    // 15% of the session's total fluid goes in a pre-start bolus; the
    // remaining 85% is split evenly across the timeline events.
    const sessionMl = fluidsPerHr * (totalMinutes / 60);
    const bolusMl = Math.round(0.15 * sessionMl);
    const events = calcTimeline(totalMinutes);
    const eventMl = events.length ? Math.round((0.85 * sessionMl) / events.length) : 0;
    rows.push({
      timeLabel: '-5 min',
      text: `Drink ~${bolusMl}ml of Homemade Sports Drink ~5 mins before start`,
      carbs: eventCarbs,
    });
    for (const t of events) {
      rows.push({ timeLabel: fmt(t), text: `Drink ~${eventMl}ml of Homemade Sports Drink`, carbs: eventCarbs });
    }
  } else if (commercialOn && product) {
    const perHour = carbsPerHr / product.carbs;
    const spacing = Math.max(5, Math.round((60 / perHour) / 5) * 5);
    for (let t = spacing; t <= totalMinutes; t += spacing) {
      rows.push({ timeLabel: fmt(t), text: `Take 1 × ${product.name}`, carbs: product.carbs });
    }
  } else {
    for (const t of calcTimeline(totalMinutes)) {
      rows.push({ timeLabel: fmt(t), text: `~${eventCarbs}g carbs (fuel of your choice)`, carbs: eventCarbs });
    }
  }

  return rows;
}
