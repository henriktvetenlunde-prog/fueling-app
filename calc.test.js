// calc.test.js
import { calcCarbs, calcFluids, calcSodium, calcKcal, calcTimeline, calcRecipe, calcServings, calcCaffeine, calcSchedule, FLUID_TARGET_ML } from './calc.js';

let pass = 0; let fail = 0;
function assert(label, actual, expected) {
  if (actual === expected) { console.log(`✅ ${label}`); pass++; }
  else { console.error(`❌ ${label}: expected ${expected}, got ${actual}`); fail++; }
}
function approx(label, actual, expected, tolerance = 1) {
  if (Math.abs(actual - expected) <= tolerance) { console.log(`✅ ${label}`); pass++; }
  else { console.error(`❌ ${label}: expected ~${expected}, got ${actual}`); fail++; }
}

// calcCarbs
approx('carbs: 90min moderate zone3', calcCarbs(1.5, 'moderate', 3), 45);
approx('carbs: 90min elite zone3',    calcCarbs(1.5, 'elite', 3),    60);
approx('carbs: 2.5h well zone4',      calcCarbs(2.5, 'well', 4),     90);  // 85+5
approx('carbs: 45min minimal zone1',  calcCarbs(0.75, 'minimal', 1), 0);
approx('carbs: 3.5h elite zone5',     calcCarbs(3.5, 'elite', 5),    120); // 110+10

// calcFluids — sweat loss estimate (weight × 9ml/kg × profile modifier × heat)
assert('fluid target constant',        FLUID_TARGET_ML, 350);
approx('sweat loss: 80kg medium 15C',  calcFluids(80, 'medium', 15),   720, 1);   // 80×9×1.0
approx('sweat loss: 80kg mod-high 15C',calcFluids(80, 'mod-high', 15), 846, 1);   // 80×9×1.175
approx('sweat loss: 80kg high 30C',    calcFluids(80, 'high', 30),    1166, 1);   // 80×9×1.35×1.2 — uncapped
approx('sweat loss: 60kg low 10C',     calcFluids(60, 'low', 10),      378, 1);   // 60×9×0.70

// calcSodium
approx('sodium: medium 720ml',        calcSodium('medium', 720),     648, 5);
approx('sodium: high 1000ml',         calcSodium('high', 1000),      1200, 5);

// calcKcal
assert('kcal: 75g/hr * 1.5h',        calcKcal(75, 1.5),             450);

// calcTimeline: first event at 20min, every 20min
const tl = calcTimeline(90);
assert('timeline: first event at 20min',  tl[0], 20);
assert('timeline: events for 90min',      tl.join(','), '20,40,60,80');
assert('timeline: 60min has 3 events',    calcTimeline(60).join(','), '20,40,60');
assert('timeline: <20min has none',       calcTimeline(19).length, 0);

// calcRecipe — sugar only (ratio ignored, sucrose fixed 1:1)
const rSugar = calcRecipe(45, 350, 630, 500, { carbSource: 'sugar', gfRatio: 2, sodiumSource: 'table-salt' });
approx('recipe water = flask',            rSugar.waterMl, 500, 0);
assert('recipe sugar-only: 1 carb entry', rSugar.carbs.length, 1);
assert('recipe sugar-only: name',         rSugar.carbs[0].name, 'Table Sugar');
approx('recipe sugar-only: grams',        rSugar.carbs[0].grams, 64.3, 0.2);
assert('recipe salt name table',          rSugar.saltName, 'Table Salt');
approx('recipe salt grams 388mg/g',       rSugar.saltG, 2.3, 0.1);  // 900/388

// calcRecipe — sugar + malto at 2:1 (sugar = 2C/3, malto = C/3)
const rSM2 = calcRecipe(45, 350, 630, 500, { carbSource: 'sugar-malto', gfRatio: 2, sodiumSource: 'table-salt' });
approx('sugar-malto 2:1 sugar',  rSM2.carbs[0].grams, 42.9, 0.2);
approx('sugar-malto 2:1 malto',  rSM2.carbs[1].grams, 21.4, 0.2);
assert('sugar-malto names',      rSM2.carbs[0].name + '+' + rSM2.carbs[1].name, 'Table Sugar+Maltodextrin');

// calcRecipe — sugar + malto at 1:0.8 (r=1.25: sugar = 2C/2.25, malto = rest)
const rSM08 = calcRecipe(45, 350, 630, 500, { carbSource: 'sugar-malto', gfRatio: 1.25, sodiumSource: 'table-salt' });
approx('sugar-malto 1:0.8 sugar', rSM08.carbs[0].grams, 57.1, 0.2);
approx('sugar-malto 1:0.8 malto', rSM08.carbs[1].grams, 7.1, 0.2);

// calcRecipe — malto + fructose at 1:0.8 (must match previous implementation: /1.8 and ×0.8)
const rMF08 = calcRecipe(45, 350, 630, 500, { carbSource: 'malto-fructose', gfRatio: 1.25, sodiumSource: 'table-salt' });
approx('malto-fructose 1:0.8 malto',    rMF08.carbs[0].grams, 35.7, 0.2);
approx('malto-fructose 1:0.8 fructose', rMF08.carbs[1].grams, 28.6, 0.2);
assert('malto-fructose names', rMF08.carbs[0].name + '+' + rMF08.carbs[1].name, 'Maltodextrin+Fructose');

// calcRecipe — malto + fructose at 2:1
const rMF2 = calcRecipe(45, 350, 630, 500, { carbSource: 'malto-fructose', gfRatio: 2, sodiumSource: 'table-salt' });
approx('malto-fructose 2:1 malto',    rMF2.carbs[0].grams, 42.9, 0.2);
approx('malto-fructose 2:1 fructose', rMF2.carbs[1].grams, 21.4, 0.2);

// calcRecipe — sodium sources change grams (900mg sodium per flask)
const rSea = calcRecipe(45, 350, 630, 500, { carbSource: 'sugar', gfRatio: 1.25, sodiumSource: 'sea-salt' });
assert('sea salt name',     rSea.saltName, 'Sea Salt');
approx('sea salt 380mg/g',  rSea.saltG, 2.4, 0.1);   // 900/380
const rCit = calcRecipe(45, 350, 630, 500, { carbSource: 'sugar', gfRatio: 1.25, sodiumSource: 'sodium-citrate' });
assert('citrate name',      rCit.saltName, 'Sodium Citrate');
approx('citrate 234mg/g',   rCit.saltG, 3.8, 0.1);   // 900/234

// calcServings
const sv1 = calcServings(90, 2, 40);
approx('servings: 90g/hr gel160 per hour', sv1.perHour, 2.3, 0.05);
assert('servings: 90g/hr 2h gel160 total', sv1.total, 5);   // 180/40 = 4.5 → ceil 5
const sv2 = calcServings(80, 1, 80);
approx('servings: 80g/hr mix320 per hour', sv2.perHour, 1, 0.05);
assert('servings: 80g/hr 1h mix320 total', sv2.total, 1);
const sv3 = calcServings(45, 1.5, 25);
approx('servings: 45g/hr gel100 per hour', sv3.perHour, 1.8, 0.05);
assert('servings: 45g/hr 1.5h gel100 total', sv3.total, 3); // 67.5/25 = 2.7 → ceil 3

// calcCaffeine — 4.5mg/kg rounded to nearest 25mg
assert('caffeine: 80kg', calcCaffeine(80), 350);  // 360 → 14.4 → 14 → 350
assert('caffeine: 70kg', calcCaffeine(70), 325);  // 315 → 12.6 → 13 → 325

// calcSchedule — DIY + caffeine, 90min, 45g/hr, 350ml/hr, 80kg
// bolus = 15% of session total (350×1.5 = 525 → 79ml); 4 events share the
// remaining 85% (446.25/4 → 112ml each)
const schDiy = calcSchedule({
  totalMinutes: 90, carbsPerHr: 45, fluidsPerHr: 350, weightKg: 80,
  caffeineOn: true, diyDrinkOn: true, commercialOn: false, product: null,
});
assert('schedule diy: row count', schDiy.length, 6);            // caffeine + prestart + 4 events
assert('schedule diy: caffeine first', schDiy[0].timeLabel, '-1 h');
assert('schedule diy: caffeine text', schDiy[0].text.includes('350mg'), true);
assert('schedule diy: caffeine carbs', schDiy[0].carbs, 0);
assert('schedule diy: prestart label', schDiy[1].timeLabel, '-5 min');
assert('schedule diy: prestart 15% bolus', schDiy[1].text.includes('79ml'), true);
assert('schedule diy: prestart carbs', schDiy[1].carbs, 15);
assert('schedule diy: event ml 85% split', schDiy[2].text.includes('112ml'), true);
assert('schedule diy: first event', schDiy[2].timeLabel, '00:20');
assert('schedule diy: last event', schDiy[5].timeLabel, '01:20');

// calcSchedule — commercial only (gel160 40g), 60min, 90g/hr → 2.25/hr → spacing 25min
const schCom = calcSchedule({
  totalMinutes: 60, carbsPerHr: 90, fluidsPerHr: 720, weightKg: 80,
  caffeineOn: false, diyDrinkOn: false, commercialOn: true,
  product: { name: 'Maurten Gel 160', carbs: 40 },
});
assert('schedule commercial: row count', schCom.length, 2);     // 00:25, 00:50
assert('schedule commercial: first', schCom[0].timeLabel, '00:25');
assert('schedule commercial: second', schCom[1].timeLabel, '00:50');
assert('schedule commercial: text', schCom[0].text, 'Take 1 × Maurten Gel 160');
assert('schedule commercial: carbs', schCom[0].carbs, 40);

// calcSchedule — neither strategy: generic carb rows at timeline events
const schGen = calcSchedule({
  totalMinutes: 60, carbsPerHr: 60, fluidsPerHr: 720, weightKg: 80,
  caffeineOn: false, diyDrinkOn: false, commercialOn: false, product: null,
});
assert('schedule generic: row count', schGen.length, 3);        // 15, 35, 55
assert('schedule generic: text', schGen[0].text.includes('20g carbs'), true);

console.log(`\n${pass} passed, ${fail} failed`);
