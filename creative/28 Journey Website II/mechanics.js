// Visitor-controlled snapshots. The first one also works without JavaScript.
const controls = document.querySelector('.snapshots');
const rows = Array.from(document.querySelectorAll('#example tbody tr'));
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
const phases = {
  run: {
    time: clock.textContent,
    text: explanation.textContent,
    distances: rows.map(row => row.cells[3].textContent),
    statuses: rows.map(row => row.cells[4].textContent),
  },
  swap: {
    time: '1 hr 3 min in',
    text: 'Last Lap pauses their build to change runners. Outpost closes the gap to one lap.',
    distances: ['10.4 km', '10.0 km', '9.2 km', '8.8 km'],
    statuses: ['Handover', 'Running', 'Running', 'Running'],
  },
  finish: {
    time: '5½ hours',
    text: 'Time’s up. Last Lap ran furthest. All four projects are frozen and ready for judging.',
    distances: ['52.8 km', '49.6 km', '46.4 km', '43.2 km'],
    statuses: rows.map(() => 'Finished'),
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
    rows.forEach((row, index) => {
      row.cells[3].textContent = phase.distances[index];
      row.cells[4].textContent = phase.statuses[index];
      row.cells[4].classList.toggle('running', phase.statuses[index] === 'Running');
    });
    explanation.textContent = phase.text;
    announcement.textContent = `${button.textContent}, ${phase.time}. Last Lap leads with ${phase.distances[0]}. `;
  });
}
