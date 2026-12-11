// Hands the student's UniTime iCalendar link to BoilerIndy's schedule setup (BoilerIndy issue #120, option B).
// Only on the student's click: the link opens their whole schedule, so it is never read unasked or put in a URL.
if (location.host === 'timetable.mypurdue.purdue.edu') {
  // Personal Schedule only: Export iCalendar elsewhere (Events, Rooms) gives a feed that isn't the student's classes.
  if (new URLSearchParams(location.search).get('page') === 'personal' || /\/personal\/?$/.test(location.pathname)) {
    new MutationObserver(() => {
      for (const buttons of document.querySelectorAll('.gwt-DialogBox[role=dialog] span.buttons')) {
        const box = buttons.closest('[role=dialog]').querySelector('textarea');
        if (!box || buttons.querySelector('.pg-boilerindy')) continue;
        const add = Object.assign(document.createElement('button'), { type: 'button', className: 'gwt-Button pg-boilerindy', textContent: 'Add to BoilerIndy' });
        add.addEventListener('click', () => chrome.runtime.sendMessage({ type: 'boilerindy-link', url: box.value.trim() }));
        buttons.prepend(add);
      }
    }).observe(document.documentElement, { childList: true, subtree: true });
  }
} else {
  // BoilerIndy's /setup asks once its paste box shows; a waiting link is handed over once.
  addEventListener('message', async (e) => {
    if (e.source !== window || e.data?.type !== 'boilerindy:want-schedule-link') return;
    const url = await chrome.runtime.sendMessage({ type: 'boilerindy-want' });
    if (url) postMessage({ type: 'boilerindy:schedule-link', url }, location.origin);
  });
}
