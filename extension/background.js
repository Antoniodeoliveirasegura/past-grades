// Background worker: looks up RateMyProfessors when a hover card asks (README, "RateMyProfessors scores").
// A content script can't make this cross-site request; this worker can, with the host permission in manifest.json.

// The endpoint RMP's own site calls, with the token from @mtucourses/rate-my-professors, as BoilerClasses does.
const ENDPOINT = 'https://www.ratemyprofessors.com/graphql';
const TOKEN = 'dGVzdDp0ZXN0';
const QUERY = `query ($text: String!, $schoolID: ID!) { newSearch { teachers(query: {text: $text, schoolID: $schoolID}, first: 50) {
  edges { node { legacyId firstName lastName department avgRating avgDifficulty numRatings } } } } }`;
// West Lafayette: the two IDs BoilerClasses searches, 783 (Purdue West Lafayette) and 17599 (Purdue Global).
// RMP has no Purdue Indianapolis school, and its instructors are scattered: J M Gerber (PHYS, PIN) is under
// West Lafayette, others may be under 446, the old IUPUI page. So an Indianapolis card searches all three.
const SCHOOLS = { PWL: ['U2Nob29sLTc4Mw==', 'U2Nob29sLTE3NTk5'], PIN: ['U2Nob29sLTc4Mw==', 'U2Nob29sLTE3NTk5', 'U2Nob29sLTQ0Ng=='] };
const DAY = 24 * 60 * 60 * 1000;

// RMP departments that fit a course subject. RMP's are loose ("Engineering"), so this only rules out the clearly wrong.
// shortcut: only subjects seen so far; an unlisted subject can't use the initial-only rule. Add subjects as they come up.
const ENGINEERING = /engineering/i;
const FITS = {
  AAE: ENGINEERING, ABE: ENGINEERING, BME: ENGINEERING, CE: ENGINEERING, CHE: ENGINEERING, ENGR: ENGINEERING,
  IE: ENGINEERING, ME: ENGINEERING, MSE: ENGINEERING, NUCL: ENGINEERING, ECE: /engineering|electrical|computer/i,
  CS: /computer/i, MA: /math/i, STAT: /statistic|math/i, PHYS: /physics/i, CHM: /chemistry/i, BIOL: /biolog/i,
  ENGL: /english|writing|literature/i, COM: /communication/i, PSY: /psychology/i, ECON: /economics/i,
};

// Pairs a shared beginning doesn't catch ("Matt" and "Matthew" need no entry).
const NICKNAMES = {
  james: ['jim', 'jimmy', 'jamie'], william: ['bill', 'billy'], robert: ['bob', 'bobby'], richard: ['rick', 'dick'],
  michael: ['mike'], edward: ['ted', 'ed'], anthony: ['tony'], andrew: ['andy', 'drew'], john: ['jack'],
  henry: ['hank', 'harry'], charles: ['chuck'], lawrence: ['larry'], gerald: ['jerry'], susan: ['sue'],
  elizabeth: ['liz', 'beth', 'betsy'], katherine: ['kate', 'kathy', 'katie'], catherine: ['cathy', 'kate', 'katie'],
  margaret: ['maggie', 'meg', 'peggy'],
};

const distance = (a, b) => {
  let row = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
};

// Same first name: Levenshtein similarity of 0.8 or more, one starting the other, or a nickname pair.
export const sameFirst = (a, b) => {
  [a, b] = [a.trim().toLowerCase(), b.trim().toLowerCase()];
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  return 1 - distance(a, b) / long.length >= 0.8 || (short.length >= 3 && long.startsWith(short))
    || !!NICKNAMES[a]?.includes(b) || !!NICKNAMES[b]?.includes(a);
};

// The README's rules: exact last name, then a close first name, or with only initials the same initial and a
// department that fits the course. One candidate left, or none: a blank beats the wrong person's ratings.
export const pick = (teachers, { last, first, initial, middle, subject }) => {
  const same = teachers.filter((t) => t.lastName.trim().toLowerCase() === last);
  const fits = (t, letter) => t.firstName.trim()[0]?.toUpperCase() === letter && !!FITS[subject]?.test(t.department);
  let hits = same.filter((t) => (first ? sameFirst(t.firstName, first) : fits(t, initial)));
  // Some go by their middle name: "Rebello, Nobel S." is Sanjay on RMP. Tried only when the first name finds nobody.
  if (!hits.length && middle) hits = same.filter((t) => fits(t, middle));
  return hits.length === 1 ? hits[0] : null;
};

async function search(text, schoolID) {
  const response = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Basic ${TOKEN}` },
    body: JSON.stringify({ query: QUERY, variables: { text, schoolID } }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`RMP returned HTTP ${response.status}`);
  const { data, errors } = await response.json();
  if (errors?.length || !data) throw new Error('RMP returned an invalid GraphQL response');
  return data.newSearch.teachers.edges.map((e) => e.node);
}

// Cached in chrome.storage.local: 7 days for a match, 1 day for none. Errors (a 429) aren't cached, so the next
// hover asks again. An expired entry is overwritten by its next lookup, never swept.
async function lookup(ask) {
  const schools = SCHOOLS[ask.campus];
  if (!schools) return { status: 'unsupported' };
  const key = `rmp:${JSON.stringify(ask)}`;
  const { [key]: saved } = await chrome.storage.local.get(key);
  if (saved?.expires > Date.now()) return saved.answer;
  const found = (await Promise.all(schools.map((id) => search(ask.last, id)))).flat();
  const teacher = pick([...new Map(found.map((t) => [t.legacyId, t])).values()], ask);
  const answer = teacher ? { status: 'match', teacher } : { status: 'none' };
  await chrome.storage.local.set({ [key]: { expires: Date.now() + (teacher ? 7 : 1) * DAY, answer } });
  return answer;
}

// BoilerIndy hand-off (boilerindy.js): only a Personal Schedule export link, from UniTime, to BoilerIndy's own page.
const UNITIME = 'https://timetable.mypurdue.purdue.edu';
const BOILERINDY = 'https://www.boilerindy.app';
export const isScheduleLink = (text) => {
  try {
    const url = new URL(text);
    return url.origin === UNITIME && url.pathname === '/Timetabling/export' && url.searchParams.has('x');
  } catch {
    return false;
  }
};
// The link waits in session storage (memory only, gone when the browser closes) until /setup takes it, once.
globalThis.chrome?.runtime?.onMessage.addListener((ask, sender, reply) => {
  if (ask?.type === 'boilerindy-link' && sender.origin === UNITIME && isScheduleLink(ask.url)) {
    chrome.storage.session.set({ boilerindyLink: ask.url })
      .then(() => chrome.tabs.create({ url: `${BOILERINDY}/setup`, index: sender.tab.index + 1 }));
  } else if (ask?.type === 'boilerindy-want' && sender.origin === BOILERINDY) {
    chrome.storage.session.get('boilerindyLink').then(({ boilerindyLink }) =>
      chrome.storage.session.remove('boilerindyLink').then(() => reply(boilerindyLink ?? null)));
    return true;
  }
  return false;
});

// Cards for the same name opened together share one lookup.
const inFlight = new Map();
globalThis.chrome?.runtime?.onMessage.addListener((ask, sender, reply) => {
  if (ask?.type !== 'rmp') return false;
  const key = JSON.stringify(ask);
  if (!inFlight.has(key)) inFlight.set(key, lookup(ask).catch(() => ({ status: 'error' })).finally(() => inFlight.delete(key)));
  inFlight.get(key).then(reply);
  return true; // the reply comes later
});
