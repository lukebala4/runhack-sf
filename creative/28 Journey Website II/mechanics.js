// Visitor-controlled snapshots. The first one also works without JavaScript.
const controls = document.querySelector('.snapshots');
const rows = Array.from(document.querySelectorAll('#example tbody tr'));
const clock = document.getElementById('clock');
const explanation = document.getElementById('explain');
const phases = {
  run: {
    time: clock.textContent,
    text: explanation.textContent,
    distances: rows.map(row => row.cells[3].textContent),
    statuses: rows.map(row => row.cells[4].textContent),
  },
  swap: {
    time: '1 hour 2 minutes in',
    text: 'Last Lap is changing runners. Their build pauses until the next teammate is running. Outpost closes the gap to 700 metres.',
    distances: ['15.4 km', '14.7 km', '14.3 km', '12.9 km'],
    statuses: ['Handover', 'Running', 'Running', 'Running'],
  },
  finish: {
    time: '5½ hours',
    text: 'All four builds are frozen. Last Lap ran furthest. The judges still need to review the projects before awarding places.',
    distances: ['66.4 km', '64.8 km', '59.2 km', '57.6 km'],
    statuses: rows.map(() => 'Finished'),
  },
};
controls.hidden = false;
for (const button of controls.querySelectorAll('button')) {
  button.addEventListener('click', () => {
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
  });
}
