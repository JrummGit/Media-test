// Voice Messages: every voice message the family has ever sent her, kept so she can listen again any time.
import { state } from './state.js';
import { h, go } from './ui.js';
import { play } from './audio.js';
import { voiceButton, stopVoice } from './voice.js';
import { refreshMessages } from './family.js';

const niceDate = (d) => {
  const dt = new Date(d + 'T12:00:00');
  return isNaN(dt) ? d : dt.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
};

export function renderVoiceLibrary(main) {
  refreshMessages();
  const all = [...(state.voiceBox || [])].sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const people = [...new Set(all.map((v) => v.from))].sort();
  let who = null;

  const list = h('div', { class: 'vl-list' });
  const chips = h('div', { class: 'vl-chips' });
  const wrap = h('div', { class: 'mail-list vl' },
    h('div', { class: 'back-bar' },
      h('button', { class: 'btn-back', onclick: () => { play('tap'); go('#/mail'); } }, '◀ Mailbox')),
    h('h1', { class: 'greet' }, '🎙️ Voice Messages'),
    h('p', { class: 'vl-intro' }, 'Every voice message your family has sent you is saved right here. Tap ▶️ to listen again any time. 💛'),
    people.length > 1 ? chips : null,
    list);
  main.append(wrap);

  function draw() {
    stopVoice();
    chips.innerHTML = '';
    for (const p of [null, ...people]) {
      chips.append(h('button', { class: 'vl-chip' + (who === p ? ' on' : ''), onclick: () => { play('tap'); who = p; draw(); } }, p || 'Everyone'));
    }
    list.innerHTML = '';
    const shown = all.filter((v) => !who || v.from === who);
    if (!shown.length) list.append(h('p', { class: 'empty' }, 'No voice messages yet. They\'ll show up here when your family sends one!'));
    for (const v of shown) {
      list.append(h('div', { class: 'letter-card vl-card' },
        h('div', { class: 'letter-from' }, `From ${v.from}`, h('small', {}, ' · ' + niceDate(v.date))),
        voiceButton({ from: v.from, audio: v.audio })));
    }
  }
  draw();
  return () => stopVoice();
}
