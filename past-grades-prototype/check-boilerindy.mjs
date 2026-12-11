// Self-check for the BoilerIndy hand-off's link check in background.js. Run: node check-boilerindy.mjs
import assert from 'node:assert';
import { isScheduleLink } from './extension/background.js';

assert(isScheduleLink('https://timetable.mypurdue.purdue.edu/Timetabling/export?x=abc'));
assert(!isScheduleLink('https://timetable.mypurdue.purdue.edu/Timetabling/personal')); // the page, not its export
assert(!isScheduleLink('https://timetable.mypurdue.purdue.edu/Timetabling/export')); // no token
assert(!isScheduleLink('https://evil.example/Timetabling/export?x=abc'));
assert(!isScheduleLink('http://timetable.mypurdue.purdue.edu/Timetabling/export?x=abc'));
assert(!isScheduleLink('not a link'));
console.log('boilerindy link check ok');
