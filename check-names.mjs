// Self-check for grades.js's name matching ("Sturm, Gregory D." in grade data vs "G D Sturm" on Purdue's page).
// Run: node check-names.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert';

const src = readFileSync(new URL('extension/grades.js', import.meta.url), 'utf8');
const grab = (name) => src.match(new RegExp(`const ${name} = [\\s\\S]*?\\n  };`))[0].replace('const ', '');
let parseName, sameName; // assigned by the eval below
eval(grab('parseName') + grab('sameName'));

assert(sameName('Sturm, Gregory D.', 'G D Sturm'));
assert(sameName('Sun, Yi', 'Y Sun'));
assert(sameName('Hack, Cordelia', 'C J Hack')); // one side has no middle initial
assert(!sameName('Hack, Cordelia M.', 'C J Hack')); // middle initials differ
assert(!sameName('Sturm, Gregory D.', 'D G Sturm'));
assert(!sameName('Sturmer, Gregory D.', 'G D Sturm'));
assert(sameName('Van Der Berg, Jan', 'J Van Der Berg'));
assert(sameName('Ashgrove, Linden N.', 'Ashgrove, Linden N.')); // demo.html uses the data's format
console.log('name matching ok');
