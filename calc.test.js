// calc.test.js
import { calcCarbs, calcFluids, calcSodium, calcKcal, calcTimeline, calcRecipe } from './calc.js';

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

// calcFluids
approx('fluids: 80kg medium 15C',     calcFluids(80, 'medium', 15),  720, 5);
approx('fluids: 80kg high 30C',       calcFluids(80, 'high', 30),    1000, 5); // capped
approx('fluids: 60kg low 10C',        calcFluids(60, 'low', 10),     300, 5);

// calcSodium
approx('sodium: medium 720ml',        calcSodium('medium', 720),     648, 5);
approx('sodium: high 1000ml',         calcSodium('high', 1000),      1200, 5);

// calcKcal
assert('kcal: 75g/hr * 1.5h',        calcKcal(75, 1.5),             450);

// calcTimeline: intervals of 20min, first at 15min
const tl = calcTimeline(90);
assert('timeline: first event at 15min',  tl[0], 15);
assert('timeline: last event <= 90min',   tl[tl.length - 1] <= 90, true);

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

console.log(`\n${pass} passed, ${fail} failed`);
