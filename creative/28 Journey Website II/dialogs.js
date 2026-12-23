'use strict';

// Keep the menu, waitlist, photographs and films on the same native dialog lifecycle.
const syncClip=()=>document.dispatchEvent(new Event("dialog-change"));
function closeDialogs(){
  document.querySelectorAll('dialog[open]').forEach(dialog=>dialog.close());
}
function openDialog(dialog){
  closeDialogs();
  dialog.showModal();
  syncClip();
}
for(const dialog of document.querySelectorAll('dialog')){
  dialog.addEventListener('close',()=>{
    syncClip();
  });
  dialog.querySelector('[data-close]').onclick=()=>dialog.close();
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return;
    const box=dialog.getBoundingClientRect();
    if(e.clientX<box.left || e.clientX>box.right || e.clientY<box.top || e.clientY>box.bottom) dialog.close();
  });
}
document.querySelectorAll('[data-open]:not([data-open=directory])').forEach(btn=>btn.onclick=e=>{
  if (btn.matches('a') && (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) return;
  e.preventDefault();
  const dialog=document.getElementById(btn.dataset.open);
  if (btn.dataset.entry==='independent') {
    dialog.dataset.entry=btn.dataset.entry;
    dialog.querySelector('.invite-summary').textContent='We’ll email you when independent entries open. Apply solo or with two teammates.';
  }
  openDialog(dialog);
});

(() => {
  const dialog = document.getElementById('waitlist');
  if (!dialog) return;
  const canRegister = ['https://www.runninghackathon.com', 'https://runninghackathon.com'].includes(location.origin);
  const form = dialog.querySelector('form');
  const { email, website } = form.elements;
  const submit = form.querySelector('button');
  const heading = dialog.querySelector('h2');
  const [first, second] = heading.querySelectorAll('span');
  const summary = dialog.querySelector('.invite-summary');
  const intro = [first.textContent, second.textContent, summary.textContent];
  const status = dialog.querySelector('#invite-status');
  const invite = dialog.querySelector('.team-invite');
  const fallback = invite.querySelector('textarea');
  const share = {
    title: 'Running Hackathon San Francisco',
    text: 'Want to race with me in San Francisco in April 2027? Three of us take turns running and building software by voice.',
    url: 'https://www.runninghackathon.com/#san-francisco'
  };
  let pending;

  // iOS can resize and pan the visible area independently of the page.
  const viewport = window.visualViewport;
  function fitKeyboard() {
    if (!dialog.open || viewport?.scale > 1) return;
    const typing = document.activeElement === email;
    const covered = typing && viewport && viewport.height < innerHeight - 100;
    dialog.toggleAttribute('data-keyboard', !!covered);
    if (covered) {
      dialog.style.setProperty('--visible-top', (viewport.offsetTop + 6) + 'px');
      dialog.style.setProperty('--visible-height', (viewport.height - 12) + 'px');
    }
    if (!typing) return;
    const box = dialog.getBoundingClientRect();
    const row = email.parentElement.getBoundingClientRect();
    if (row.bottom > box.bottom - 10) dialog.scrollTop += row.bottom - box.bottom + 10;
    else if (row.top < box.top + 10) dialog.scrollTop += row.top - box.top - 10;
  }
  email.addEventListener('focus', fitKeyboard);
  viewport?.addEventListener('resize', fitKeyboard);
  viewport?.addEventListener('scroll', () => {
    if (dialog.hasAttribute('data-keyboard')) fitKeyboard();
  });

  if (navigator.share) invite.querySelector('#invite-hint').textContent = 'Choose how to share the race link.';

  function busy(value) {
    submit.disabled = email.readOnly = value;
    status.textContent = value ? 'Joining the waitlist…' : '';
  }

  function confirmSignup(duplicate) {
    form.reset();
    form.hidden = true;
    invite.hidden = false;
    first.textContent = 'You’re on';
    second.textContent = 'the list';
    summary.textContent = duplicate
      ? 'You’re already signed up. We’ll email you when entries open.'
      : 'We’ll email you when entries open.';
    heading.focus();
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (pending || form.hidden) return;
    const address = email.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
      status.textContent = 'Please enter a valid email address.';
      email.focus();
      return;
    }
    if (!canRegister) {
      status.textContent = 'The waitlist is temporarily unavailable. Please try again later.';
      return;
    }
    busy(true);
    const request = pending = new AbortController();
    const timer = setTimeout(() => request.abort(), 15000);
    try {
      const response = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: address, website: website.value, source: location.hostname + location.pathname + (dialog.dataset.entry ? '#' + dialog.dataset.entry : '') }),
        signal: request.signal
      });
      const result = await response.json();
      if (pending !== request) return;
      busy(false);
      if (response.ok && result.ok === true) confirmSignup(result.alreadyRegistered);
      else status.textContent = result.error || 'We couldn’t add you. Please try again.';
    } catch {
      if (pending !== request) return;
      busy(false);
      status.textContent = 'We couldn’t confirm your signup. Please try again.';
    } finally {
      clearTimeout(timer);
      if (pending === request) pending = null;
    }
  });

  invite.querySelector('button').addEventListener('click', async () => {
    status.textContent = '';
    fallback.hidden = true;
    const message = share.text + '\n' + share.url;
    try {
      if (navigator.share) await navigator.share(share);
      else {
        await navigator.clipboard.writeText(message);
        if (dialog.open && !invite.hidden) status.textContent = 'Invitation copied. Paste it into your group chat.';
      }
    } catch (error) {
      if (error.name === 'AbortError' || !dialog.open || invite.hidden) return;
      status.textContent = 'Select and copy this invitation.';
      fallback.value = message;
      fallback.hidden = false;
      fallback.focus();
      fallback.select();
    }
  });

  dialog.addEventListener('close', () => {
    pending?.abort();
    pending = null;
    busy(false);
    form.reset();
    form.hidden = false;
    invite.hidden = fallback.hidden = true;
    dialog.removeAttribute('data-keyboard');
    delete dialog.dataset.entry;
    [first.textContent, second.textContent, summary.textContent] = intro;
    dialog.scrollTop = 0;
  });

  // A shared link can open the same dialog as the cover and footer.
  function checkInvite(){
    if(location.hash==='#waitlist' && !dialog.open)openDialog(dialog);
  }
  dialog.addEventListener('close',()=>{
    if(location.hash==='#waitlist') history.replaceState(null,'',location.pathname+location.search);
  });
  window.addEventListener('hashchange',checkInvite);
  checkInvite();
})();
