// Visitor-controlled snapshots. The first one also works without JavaScript.
const controls = document.querySelector('.snapshots');
const board = document.querySelector('#example tbody');
const teams = new Map(Array.from(board.rows, row => [row.dataset.team, row]));
const clock = document.getElementById('clock');
const explanation = document.getElementById('explain');
const announcement = document.getElementById('announcement');
const london = document.getElementById('london-scoring');
function openScoringExample(){
  if (location.hash !== '#london-scoring') return;
  london.closest('details').open = true;
  london.focus({preventScroll:true});
  london.scrollIntoView({block:'start'});
}
openScoringExample();
window.addEventListener('hashchange', openScoringExample);
// Keep each team's name, category and project together when their rank changes.
const phases = {
  run: {
    time: clock.textContent,
    text: explanation.textContent,
    results: Array.from(teams, ([team, row]) => ({
      team,
      km: parseFloat(row.querySelector('.distance-run').textContent),
      tokens: row.querySelector('.tokens').textContent,
      status: row.querySelector('.state').textContent,
    })),
  },
  swap: {
    time: '2 hr 45 min in',
    text: 'False Start climbs from fourth to first. Their build pauses while they change runners.',
    results: [
      { team: 'last-lap', km: 26.0, tokens: '318,600', status: 'Running' },
      { team: 'outpost', km: 25.6, tokens: '272,400', status: 'Running' },
      { team: 'switchyard', km: 24.4, tokens: '391,800', status: 'Running' },
      { team: 'false-start', km: 26.4, tokens: '237,200', status: 'Handover' },
    ],
  },
  finish: {
    time: '5½ hours',
    text: 'Outpost finishes one lap ahead of False Start. All four builds are frozen and ready for judging.',
    results: [
      { team: 'last-lap', km: 47.6, tokens: '678,300', status: 'Finished' },
      { team: 'outpost', km: 49.6, tokens: '539,700', status: 'Finished' },
      { team: 'switchyard', km: 46.4, tokens: '784,200', status: 'Finished' },
      { team: 'false-start', km: 49.2, tokens: '468,500', status: 'Finished' },
    ],
  },
};
controls.hidden = false;
for (const button of controls.querySelectorAll('button')) {
  button.addEventListener('click', () => {
    if (button.getAttribute('aria-pressed') === 'true') return;
    const phase = phases[button.dataset.phase];
    for (const option of controls.querySelectorAll('button')) {
      option.setAttribute('aria-pressed',String(button === option));
    }
    clock.textContent = phase.time;
    const standings = [...phase.results].sort((a, b) => b.km - a.km);
    standings.forEach(({ team, km, tokens, status }, index) => {
      const row = teams.get(team);
      row.cells[0].textContent = index + 1;
      row.querySelector('.distance-run').textContent = km.toFixed(1) + ' km';
      row.querySelector('.tokens').textContent = tokens;
      row.querySelector('.state').textContent = status;
      board.append(row);
    });
    explanation.textContent = phase.text;
    announcement.textContent = `${button.textContent}, ${phase.time}. `;
  });
}
