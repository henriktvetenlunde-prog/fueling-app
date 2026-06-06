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

// calcRecipe per 500ml
const r = calcRecipe(45, 350, 630, 500, false);
approx('recipe water ~500ml',        r.waterMl, 500, 5);
approx('recipe sugar for table sugar', r.sugarG, 64, 3);

console.log(`\n${pass} passed, ${fail} failed`);
