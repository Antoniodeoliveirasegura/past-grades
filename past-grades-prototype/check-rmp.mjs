// Self-check for background.js's RateMyProfessors matching, on the 12 Joneses RMP listed at Purdue West Lafayette
// (school 783) on 2026-12-11. Run: node check-rmp.mjs
import assert from 'node:assert';
import { pick, sameFirst } from './extension/background.js';

const t = (legacyId, firstName, department) => ({ legacyId, firstName, lastName: 'Jones', department });
const JONESES = [
  t(2356752, 'Trenton', 'History'), t(133444, 'James', 'Engineering'), t(3164418, 'Christi', 'Nursing'),
  t(3095311, 'Matt', 'Organization Management'), t(1778986, 'Timothy', 'Physics'), t(2437742, 'Irvin', 'Engineering'),
  t(2088375, 'Blake', 'Human Development  Family Studies'), t(1042683, 'Pat', 'Entomology'), t(1850192, 'Russ', 'Theater'),
  t(1446405, 'Christina', 'Communication'), t(1486571, 'Max', 'Music'), t(3094384, 'Emily', 'Communication'),
];
const id = (ask) => pick(JONESES, { last: 'jones', ...ask })?.legacyId ?? null;

// Initial only: the same initial and a department that fits the course.
assert.equal(id({ initial: 'J', subject: 'ME' }), 133444); // "J D Jones" in ME 27000 is James Jones
assert.equal(id({ initial: 'J', subject: 'HIST' }), null); // no department table for HIST yet: no guess
assert.equal(id({ initial: 'I', subject: 'PHYS' }), null); // Irvin is in Engineering, not Physics
assert.equal(id({ initial: 'C', subject: 'COM' }), 1446405); // Christi is in Nursing, so Christina
assert.equal(id({ initial: 'E', subject: 'ME' }), null);
// "J M Gerber" teaches PHYS at Indianapolis; RMP lists him under West Lafayette (checked by hand, 2026-12-11).
const GERBERS = [{ legacyId: 2867832, firstName: 'Jeffrey', lastName: 'Gerber', department: 'Physics' },
  { legacyId: 2523520, firstName: 'Corey', lastName: 'Gerber', department: 'Agronomy' }];
assert.equal(pick(GERBERS, { last: 'gerber', initial: 'J', subject: 'PHYS' })?.legacyId, 2867832);

// Middle initial: tried only when the first initial finds nobody. RMP's Purdue Rebellos, both in Physics.
const REBELLOS = [{ legacyId: 2076561, firstName: 'Sanjay', lastName: 'Rebello', department: 'Physics' },
  { legacyId: 2255354, firstName: 'Carina', lastName: 'Rebello', department: 'Physics' }];
const rebello = (initial, middle) => pick(REBELLOS, { last: 'rebello', initial, middle, subject: 'PHYS' })?.legacyId ?? null;
assert.equal(rebello('N', 'S'), 2076561); // "N S Rebello" goes by Sanjay
assert.equal(rebello('C'), 2255354);
assert.equal(rebello('C', 'S'), 2255354); // the first initial found Carina, so the middle one isn't tried
assert.equal(rebello('N'), null);
// The grade data's full name is "Rebello, Nobel S.": Nobel finds nobody, so the middle initial S finds Sanjay.
assert.equal(pick(REBELLOS, { last: 'rebello', first: 'Nobel', middle: 'S', subject: 'PHYS' })?.legacyId, 2076561);
assert.equal(id({ initial: 'J', middle: 'D', subject: 'ME' }), 133444); // J D Jones: James, not a middle-name guess

// Full first name: close spelling, a shared beginning, or a nickname.
assert.equal(id({ first: 'Jim', subject: 'ME' }), 133444);
assert.equal(id({ first: 'Matthew' }), 3095311);
assert.equal(id({ first: 'Timothy' }), 1778986);
assert.equal(id({ first: 'Christine' }), null); // close to Christi and Christina: two candidates, no match
assert.equal(pick(JONESES, { last: 'jone', first: 'James' }), null); // last name must match exactly

assert(sameFirst('Katherine', 'Catherine'));
assert(!sameFirst('Ian', 'Jan'));
assert(!sameFirst('Jo', 'Joseph')); // a shared beginning needs 3 letters
console.log('rmp matching ok');
