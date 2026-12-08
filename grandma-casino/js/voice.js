// Voice messages: play a family member's recorded voice inside a letter, and record new ones
// right on her phone (in the Family Corner) or download them to add to family.json.
import { state, save, today } from './state.js';
import { h, toast } from './ui.js';
import { play } from './audio.js';
import { hush } from './music.js';

// ---------- storage for recordings made on this phone ----------
const DB = 'luckyPalace-voice';
function db() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('clips');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function putClip(id, blob) {
  const d = await db();
  return new Promise((res, rej) => {
    const tx = d.transaction('clips', 'readwrite');
    tx.objectStore('clips').put(blob, id);
    tx.oncomplete = res;
    tx.onerror = () => rej(tx.error);
  });
}
async function getClip(id) {
  const d = await db();
  return new Promise((res, rej) => {
    const q = d.transaction('clips').objectStore('clips').get(id);
    q.onsuccess = () => res(q.result || null);
    q.onerror = () => rej(q.error);
  });
}
async function delClip(id) {
  const d = await db();
  d.transaction('clips', 'readwrite').objectStore('clips').delete(id);
}

async function srcFor(audio) {
  if (audio.startsWith('idb:')) {
    const blob = await getClip(audio.slice(4));
    return blob ? URL.createObjectURL(blob) : null;
  }
  return audio;
}

// ---------- playing ----------
let current = null;
export function stopVoice() {
  if (current) {
    current.audio.pause();
    current.done();
  }
}

/** A big friendly play button for a voice message. autoplay starts it right away (must follow a tap). */
export function voiceButton(m, { autoplay = false } = {}) {
  const bars = h('span', { class: 'vm-bars' }, ...[0, 1, 2, 3, 4].map(() => h('i')));
  const label = h('span', { class: 'vm-label' }, `Play ${m.from}'s voice message`);
  const btn = h('button', { class: 'vm-btn', onclick: () => toggle() }, h('span', { class: 'vm-ico' }, '▶️'), label, bars);
  let audio = null;
  async function toggle() {
    if (current && current.btn === btn) return stopVoice();
    stopVoice();
    const src = await srcFor(m.audio);
    if (!src) {
      label.textContent = 'This recording isn\'t on this phone';
      return;
    }
    audio = new Audio(src);
    audio.setAttribute('playsinline', '');
    const done = () => {
      btn.classList.remove('playing');
      btn.querySelector('.vm-ico').textContent = '▶️';
      label.textContent = `Play ${m.from}'s voice message again`;
      hush(false);
      if (current && current.btn === btn) current = null;
    };
    current = { btn, audio, done };
    audio.onended = done;
    audio.onerror = () => {
      done();
      label.textContent = 'Sorry, this recording won\'t play';
    };
    btn.classList.add('playing');
    btn.querySelector('.vm-ico').textContent = '⏸️';
    label.textContent = `${m.from} is talking…`;
    hush(true);
    audio.play().catch(() => done());
  }
  if (autoplay) toggle();
  return btn;
}

// ---------- recording (Family Corner) ----------
export function recorderCard(senders, onDelivered) {
  const from = h('select', { class: 'fam-input' }, senders.map((s) => h('option', { value: s.name }, s.name)));
  const note = h('input', { class: 'fam-input', placeholder: 'A short note to go with it (optional)' });
  const status = h('div', { class: 'rec-status' }, 'Ready to record.');
  const timer = h('span', { class: 'rec-time' }, '0:00');
  const recBtn = h('button', { class: 'btn btn-gold rec-btn' }, '🎙️ Start recording');
  const preview = h('div', { class: 'rec-preview' });
  const fileIn = h('input', { type: 'file', accept: 'audio/*', class: 'rec-file' });
  let recorder = null;
  let chunks = [];
  let blob = null;
  let tick = null;
  let started = 0;

  async function start() {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      status.textContent = 'This browser can\'t record. Record in the iPhone Voice Memos app and choose the file below instead.';
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      chunks = [];
      recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        setClip(new Blob(chunks, { type: recorder.mimeType || 'audio/mp4' }));
      };
      recorder.start();
      started = Date.now();
      recBtn.textContent = '⏹️ Stop';
      recBtn.classList.add('recording');
      status.textContent = 'Recording… say something sweet! (up to 2 minutes)';
      tick = setInterval(() => {
        const s = Math.floor((Date.now() - started) / 1000);
        timer.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
        if (s >= 120) stop();
      }, 250);
    } catch (e) {
      status.textContent = 'The microphone isn\'t available. Allow it for this site in Settings, or choose a recording file below.';
    }
  }
  function stop() {
    clearInterval(tick);
    recBtn.textContent = '🎙️ Record again';
    recBtn.classList.remove('recording');
    if (recorder && recorder.state !== 'inactive') recorder.stop();
  }
  function setClip(b) {
    blob = b;
    preview.innerHTML = '';
    const url = URL.createObjectURL(b);
    const ext = /mp4|m4a|aac/.test(b.type) ? 'm4a' : /mpeg|mp3/.test(b.type) ? 'mp3' : /wav/.test(b.type) ? 'wav' : 'webm';
    const fname = `voice-${(from.value || 'family').toLowerCase()}-${today()}.${ext}`;
    preview.append(
      h('audio', { controls: true, src: url, class: 'rec-audio' }),
      h('button', { class: 'btn btn-gold', onclick: () => deliver() }, '💌 Put it in her mailbox now'),
      h('a', { class: 'btn btn-plain rec-dl', href: url, download: fname }, '⬇️ Download the recording'),
      h('p', { class: 'fam-small' }, `To send it from anywhere instead: put the downloaded file in the app's "voice" folder and add "audio": "voice/${fname}" to a message in family.json.`));
    status.textContent = 'Listen back, then deliver it!';
  }
  async function deliver() {
    if (!blob) return;
    const id = 'voice-' + Date.now().toString(36);
    try {
      await putClip(id, blob);
    } catch (e) {
      status.textContent = 'Couldn\'t save the recording on this phone.';
      return;
    }
    state.localMail.push({ id, from: from.value, date: today(), text: note.value.trim() || `${from.value} left you a voice message! 💛`, audio: 'idb:' + id });
    save();
    play('mail');
    toast(`💌 ${from.value}'s voice message is in her mailbox!`);
    blob = null;
    preview.innerHTML = '';
    note.value = '';
    status.textContent = 'Delivered! Record another any time.';
    onDelivered?.();
  }
  recBtn.addEventListener('click', () => (recorder && recorder.state === 'recording' ? stop() : start()));
  fileIn.addEventListener('change', () => fileIn.files[0] && setClip(fileIn.files[0]));

  return h('div', { class: 'fam-card rec-card' },
    h('h3', {}, '🎙️ Record a voice message'),
    h('p', { class: 'fam-small' }, 'Visiting her? Record a message on her phone and it arrives in her mailbox with an envelope, ready to play any time.'),
    h('label', { class: 'fam-set' }, h('span', {}, 'From'), from),
    note,
    h('div', { class: 'rec-row' }, recBtn, timer),
    status,
    h('label', { class: 'fam-set' }, h('span', {}, 'Or choose a recording (like a Voice Memo)'), fileIn),
    preview,
    state.localMail.length ? h('div', { class: 'rec-list' },
      h('div', { class: 'fam-small' }, 'Voice messages saved on this phone:'),
      state.localMail.map((m) => h('div', { class: 'rec-item' }, `${m.from} · ${m.date}`, h('button', { class: 'btn btn-plain', onclick: async (e) => {
        state.localMail = state.localMail.filter((x) => x.id !== m.id);
        save();
        delClip(m.id).catch(() => {});
        e.currentTarget.parentElement.remove();
        onDelivered?.();
      } }, 'Delete')))) : null);
}
