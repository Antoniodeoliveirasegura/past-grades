// Self-check for make-grades.py's output, against rows readable in BoilerGrades' own fall2025.csv.
// Run: node check-grades.mjs
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const window = {};
vm.runInNewContext(readFileSync('extension/past-grades.js', 'utf8'), { window });
const { keys, terms, instructors, courses } = window.PAST_GRADES;
const row = (code, period, name) => {
  const r = courses[code].find(([t, who]) => t === period && instructors[who] === name);
  return r && Object.fromEntries(r.slice(2).map((v, i) => [keys[i], v]));
};

// fall2025.csv: AAE;;20300;Aeromechanics I;202610;Fall 2025;002;67031;Agyei, Ronald F.;7.9%;14.3%;3.2%;;15.9%;...;3.2%
const agyei = row('AAE 20300', 202610, 'Agyei, Ronald F.');
assert.deepEqual([agyei.a, agyei.a_minus, agyei.a_plus, agyei.b, agyei.w], [7.9, 14.3, 3.2, 15.9, 3.2]);
assert.equal(terms[202610], 'Fall 2025');
for (const t of [202020, 202030, 202110, 202120]) assert(!(t in terms), `pandemic term ${t} left in`);
for (const [code, rows] of Object.entries(courses)) {
  assert.match(code, /^[A-Z]{2,5} \d{5}$/);
  for (const r of rows) assert(r.slice(2).reduce((s, v) => s + v, 0) <= 100.5, `${code}: over 100%`);
}
console.log('grade data ok');
