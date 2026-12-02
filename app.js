'use strict';

/* =========================================================
   DATOS — única fuente de verdad
   pcs: clases de altura (0=Do … 11=Si) para el audio (teoría, fiables)
   code: digitación cuerda-dedo de las hojas ('—' = por confirmar)
   ========================================================= */
const ARPEGIOS = {
  mayores: [
    { name: 'La mayor',  notes: 'La – Do♯ – Mi',        pcs: [9, 1, 4],  code: ['20', '22', '10'] },
    { name: 'Re mayor',  notes: 'Re – Fa♯ – La',        pcs: [2, 6, 9],  code: ['30', '32', '20'] },
    { name: 'Sol mayor', notes: 'Sol – Si – Re',        pcs: [7, 11, 2], code: ['40', '42', '30'] },
    { name: 'Do mayor',  notes: 'Do – Mi – Sol',        pcs: [0, 4, 7],  code: ['43', '31', '33'] },
    { name: 'Mi mayor',  notes: 'Mi – Sol♯ – Si',       pcs: [4, 8, 11], code: ['31', '−34', '21'] },
    { name: 'Si mayor',  notes: 'Si – Re♯ – Fa♯',       pcs: [11, 3, 6], code: ['42', '−31', '32'] },
    { name: 'Fa♯ mayor', notes: 'Fa♯ – La♯ – Do♯',      pcs: [6, 10, 1], code: ['32', '−21', '22'] },
    { name: 'Do♯ mayor', notes: 'Do♯ – Mi♯(Fa) – Sol♯', pcs: [1, 5, 8],  code: ['+43', '−32', '+43'] },
    { name: 'Sol♯ mayor',notes: 'Sol♯ – Si♯(Do) – Re♯', pcs: [8, 0, 3],  code: ['−41', '43', '−31'] },
    { name: 'Re♯ mayor', notes: 'Re♯ – Fa𝄪(Sol) – La♯', pcs: [3, 7, 10], code: ['31', '33', '21'] },
    { name: 'Fa mayor',  notes: 'Fa – La – Do',         pcs: [5, 9, 0],  code: ['−32', '20', '−22'] },
  ],
  menores: [
    { name: 'La menor',  notes: 'La – Do – Mi',     pcs: [9, 0, 4],  code: ['20', '−22', '10'] },
    { name: 'Re menor',  notes: 'Re – Fa – La',     pcs: [2, 5, 9],  code: ['30', '−32', '20'] },
    { name: 'Sol menor', notes: 'Sol – Si♭ – Re',   pcs: [7, 10, 2], code: ['40', '−42', '30'] },
    { name: 'Do menor',  notes: 'Do – Mi♭ – Sol',   pcs: [0, 3, 7],  code: ['43', '−31', '33'] },
    { name: 'Mi menor',  notes: 'Mi – Sol – Si',    pcs: [4, 7, 11], code: ['31', '33', '21'] },
    { name: 'Si menor',  notes: 'Si – Re – Fa♯',    pcs: [11, 2, 6], code: ['42', '30', '32'] },
    // Completadas para emparejar con las mayores (notas por teoría; digitación por confirmar)
    { name: 'Fa♯ menor', notes: 'Fa♯ – La – Do♯',   pcs: [6, 9, 1],  code: ['32', '20', '22'] },
    { name: 'Do♯ menor', notes: 'Do♯ – Mi – Sol♯',  pcs: [1, 4, 8],  code: ['22', '10', '—'] },
    { name: 'Sol♯ menor',notes: 'Sol♯ – Si – Re♯',  pcs: [8, 11, 3], code: ['—', '42', '—'] },
    { name: 'Re♯ menor', notes: 'Re♯ – Fa♯ – La♯',  pcs: [3, 6, 10], code: ['31', '32', '21'] },
    { name: 'Fa menor',  notes: 'Fa – La♭ – Do',    pcs: [5, 8, 0],  code: ['−32', '—', '−22'] },
  ],
};

/* =========================================================
   AUDIO — Web Audio API (sin librerías externas)
   ========================================================= */
let audioCtx = null;
const ac = () => (audioCtx ||= new (window.AudioContext || window.webkitAudioContext)());

function midiToFreq(m) { return 440 * Math.pow(2, (m - 69) / 12); }

function ascendingMidi(pcs, firstMidi = 60 + pcs[0]) {
  let prev = firstMidi - 1;
  return pcs.map(pc => {
    let midi = prev + 1;
    while (midi % 12 !== pc) midi++;
    prev = midi;
    return midi;
  });
}

// Una nota tipo "violín" suave (dos osciladores + envolvente)
function playNote(freq, start, dur = 0.55, gain = 0.22) {
  const ctx = ac();
  const g = ctx.createGain();
  g.connect(ctx.destination);
  g.gain.setValueAtTime(0, start);
  g.gain.linearRampToValueAtTime(gain, start + 0.04);
  g.gain.setValueAtTime(gain, start + dur - 0.12);
  g.gain.linearRampToValueAtTime(0, start + dur);

  [{ type: 'sawtooth', d: 0 }, { type: 'triangle', d: 0.6 }].forEach(o => {
    const osc = ctx.createOscillator();
    osc.type = o.type;
    osc.frequency.value = freq;
    const og = ctx.createGain();
    og.gain.value = o.d ? o.d : 1;
    osc.connect(og).connect(g);
    osc.start(start);
    osc.stop(start + dur);
  });
}

function playArpeggio(pcs, step = 0.42, firstMidi) {
  const ctx = ac();
  if (ctx.state === 'suspended') ctx.resume();
  const t0 = ctx.currentTime + 0.05;
  ascendingMidi(pcs, firstMidi).forEach((midi, i) => playNote(midiToFreq(midi), t0 + i * step));
}

function pcsForOctaves(pcs, octaves = 1) {
  return octaves === 2 ? [...pcs, pcs[0], pcs[1], pcs[2], pcs[0]] : pcs;
}

// Registro de partida de la digitación sugerida, indexado por clase de altura.
const violinTonicMidi = [60, 61, 62, 63, 64, 65, 66, 55, 56, 69, 58, 59];
const openStrings = [76, 69, 62, 55];
const firstPosition = ['0', '−1', '1', '−2', '2', '3', '+3'];
const highFingerings = {
  83: ['14', ''], 84: ['13', 'III'], 85: ['+13', 'III'],
  86: ['14', 'III'], 87: ['+14', 'III'], 88: ['13', 'V'],
  89: ['14', 'V'], 90: ['+14', 'V'], 91: ['13', 'VII'],
  92: ['+13', 'VII'], 93: ['14', 'VII'],
};

function violinFingering(midi) {
  if (midi >= 83) return highFingerings[midi];
  const stringIndex = openStrings.findIndex(open => open <= midi);
  const finger = firstPosition[midi - openStrings[stringIndex]];
  const number = `${stringIndex + 1}${finger.slice(-1)}`;
  return [finger.length === 2 ? finger[0] + number : number, ''];
}

/* =========================================================
   RENDER de tablas
   ========================================================= */
function renderTable(tipo) {
  const degrees = tipo === 'mayores' ? ['1', '3', '5'] : ['1', '♭3', '5'];
  let html = '';

  ARPEGIOS[tipo].forEach((a, idx) => {
    const notes = a.notes.split('–').map(n => n.trim());
    const chips = notes.map((n, i) =>
      `<span class="note-chip note-${i}"><b>${degrees[i] || ''}</b>${n}</span>`
    ).join('');
    const codes = a.code.map(c =>
      `<span class="code-badge${c === '—' ? ' is-empty' : ''}">${c}</span>`
    ).join('');

    html += `<article class="arp-card" data-name="${a.name.toLowerCase()}">
      <header class="arp-head">
        <h3 class="arp-name">${a.name}</h3>
        <div class="arp-actions">
          <button class="expand-btn" data-tipo="${tipo}" data-idx="${idx}" aria-label="Ver ${a.name} en grande" title="Ver en grande">⛶</button>
          <button class="play-btn" data-tipo="${tipo}" data-idx="${idx}" aria-label="Escuchar ${a.name}">
            <span class="play-ico">▶</span>
          </button>
        </div>
      </header>
      <div class="arp-notes">${chips}</div>
      <div class="arp-code"><span class="arp-code-label">cuerda-dedo</span>${codes}</div>
    </article>`;
  });

  document.getElementById('table-' + tipo).innerHTML = html;
}

['mayores', 'menores'].forEach(renderTable);

// Delegación de eventos para play
document.querySelectorAll('.arp-grid').forEach(grid => {
  grid.addEventListener('click', e => {
    const expandBtn = e.target.closest('.expand-btn');
    if (expandBtn) {
      openPresentation(expandBtn.dataset.tipo, Number(expandBtn.dataset.idx));
      return;
    }
    const btn = e.target.closest('.play-btn');
    if (!btn) return;
    const { tipo, idx } = btn.dataset;
    playArpeggio(ARPEGIOS[tipo][idx].pcs);
    btn.closest('.arp-card').classList.remove('pulse');
    void btn.offsetWidth;
    btn.closest('.arp-card').classList.add('pulse');
  });
});

/* VISTA GRANDE / MODO CLASE */
const presentation = document.getElementById('arp-presentation');
const presentationName = document.getElementById('presentation-name');
const presentationQuality = document.getElementById('presentation-quality');
const presentationNotes = document.getElementById('presentation-notes');
const presentationCode = document.getElementById('presentation-code');
const presentationPlay = document.getElementById('presentation-play');
const presentationClose = document.getElementById('presentation-close');
const octaveButtons = presentation.querySelectorAll('.octave-btn');
let presentedArpeggio = null, presentedType = null, presentedOctaves = 2;

function renderPresentation() {
  if (!presentedArpeggio) return;
  const notes = presentedArpeggio.notes.split('–').map(n => n.trim());
  const degrees = presentedType === 'mayores' ? ['1', '3', '5'] : ['1', '♭3', '5'];
  const sequence = presentedOctaves === 2 ? [...notes, ...notes, notes[0]] : notes;
  const sequenceDegrees = presentedOctaves === 2
    ? [...degrees, '8', presentedType === 'mayores' ? '10' : '♭10', '12', '15']
    : degrees;
  presentationName.textContent = presentedArpeggio.name;
  presentationQuality.textContent = presentedType === 'mayores' ? 'Arpegio mayor' : 'Arpegio menor';
  const twoOctaves = presentedOctaves === 2;
  const { pcs, code } = presentedArpeggio;
  const fingerings = twoOctaves
    ? ascendingMidi(pcsForOctaves(pcs, 2), violinTonicMidi[pcs[0]]).map(violinFingering)
    : code.map(number => [number, '']);
  presentationNotes.classList.toggle('is-two-octaves', twoOctaves);
  presentationNotes.innerHTML = sequence.map((note, i) => {
    const [number, position] = fingerings[i];
    const [name, alias] = note.split('(');
    return `<span class="presentation-note note-${i % 3}">
      <b>${sequenceDegrees[i]}</b>
      <span>${name}${alias ? `<small>(${alias}</small>` : ''}</span>
      <code>${number}${position ? `<small>Pos. ${position}</small>` : ''}</code>
    </span>`;
  }).join('');
  presentationCode.textContent = twoOctaves ? 'Cuerda–dedo · Digitación sugerida' : 'Cuerda–dedo';
  presentationPlay.textContent = `▶ Escuchar · ${presentedOctaves} ${presentedOctaves === 1 ? 'octava' : 'octavas'}`;
  octaveButtons.forEach(button => button.classList.toggle('is-active', Number(button.dataset.octaves) === presentedOctaves));
}

function openPresentation(tipo, idx) {
  presentedType = tipo;
  presentedArpeggio = ARPEGIOS[tipo][idx];
  presentedOctaves = 2;
  renderPresentation();
  presentation.classList.add('is-open');
  presentation.setAttribute('aria-hidden', 'false');
  document.body.classList.add('presentation-open');
  presentationClose.focus();
  if (presentation.requestFullscreen && !document.fullscreenElement) presentation.requestFullscreen().catch(() => {});
}

function closePresentation() {
  presentation.classList.remove('is-open');
  presentation.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('presentation-open');
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}

octaveButtons.forEach(button => button.addEventListener('click', () => {
  presentedOctaves = Number(button.dataset.octaves);
  renderPresentation();
}));
presentationPlay.addEventListener('click', () => {
  if (!presentedArpeggio) return;
  const { pcs } = presentedArpeggio;
  const firstMidi = presentedOctaves === 2 ? violinTonicMidi[pcs[0]] : undefined;
  playArpeggio(pcsForOctaves(pcs, presentedOctaves), 0.42, firstMidi);
});
presentationClose.addEventListener('click', closePresentation);
presentation.addEventListener('click', event => { if (event.target === presentation) closePresentation(); });
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && presentation.classList.contains('is-open')) closePresentation();
});
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement && presentation.classList.contains('is-open')) closePresentation();
});

/* =========================================================
   TABS
   ========================================================= */
const tabs = document.querySelectorAll('.tab');
const panels = {
  mayores: document.getElementById('panel-mayores'),
  menores: document.getElementById('panel-menores'),
};
tabs.forEach(btn => {
  btn.addEventListener('click', () => {
    tabs.forEach(b => { b.classList.remove('is-active'); b.setAttribute('aria-selected', 'false'); });
    btn.classList.add('is-active');
    btn.setAttribute('aria-selected', 'true');
    Object.values(panels).forEach(p => p.classList.remove('is-active'));
    panels[btn.dataset.tab]?.classList.add('is-active');
    applyFilter();
  });
});

/* =========================================================
   BUSCADOR / FILTRO
   ========================================================= */
const search = document.getElementById('search');
const searchCount = document.getElementById('search-count');
function applyFilter() {
  const q = search.value.trim().toLowerCase();
  const activePanel = document.querySelector('.panel.is-active');
  let visible = 0;
  activePanel.querySelectorAll('[data-name]').forEach(el => {
    const match = el.dataset.name.includes(q);
    el.hidden = !match;
    if (match) visible++;
  });
  searchCount.textContent = q ? `${visible} resultado(s)` : '';
}
search.addEventListener('input', applyFilter);

/* =========================================================
   QUIZ DE OÍDO
   ========================================================= */
const quizPlay = document.getElementById('quiz-play');
const quizReplay = document.getElementById('quiz-replay');
const quizAnswers = document.querySelectorAll('.quiz-ans[data-q]');
const quizFeedback = document.getElementById('quiz-feedback');
const quizHits = document.getElementById('quiz-hits');
const quizTotal = document.getElementById('quiz-total');
let quizCurrent = null, quizHitCount = 0, quizTotalCount = 0, quizAnswered = false;

function newQuiz() {
  const tipo = Math.random() < 0.5 ? 'mayores' : 'menores';
  const list = ARPEGIOS[tipo];
  quizCurrent = { tipo, arp: list[Math.floor(Math.random() * list.length)] };
  quizAnswered = false;
  quizFeedback.textContent = '';
  quizFeedback.className = 'quiz-feedback';
  quizAnswers.forEach(b => { b.disabled = false; b.classList.remove('right', 'wrong'); });
  quizReplay.disabled = false;
  playArpeggio(quizCurrent.arp.pcs);
}

quizPlay.addEventListener('click', newQuiz);
quizReplay.addEventListener('click', () => quizCurrent && playArpeggio(quizCurrent.arp.pcs));

quizAnswers.forEach(btn => {
  btn.addEventListener('click', () => {
    if (!quizCurrent || quizAnswered) return;
    quizAnswered = true;
    quizTotalCount++;
    const correct = quizCurrent.tipo === 'mayores' ? 'mayor' : 'menor';
    const ok = btn.dataset.q === correct;
    if (ok) { quizHitCount++; btn.classList.add('right'); }
    else { btn.classList.add('wrong'); }
    quizFeedback.textContent = ok
      ? `✅ ¡Correcto! Era ${quizCurrent.arp.name}.`
      : `❌ Era ${quizCurrent.arp.name} (${correct}).`;
    quizFeedback.classList.add(ok ? 'good' : 'bad');
    quizHits.textContent = quizHitCount;
    quizTotal.textContent = quizTotalCount;
    quizAnswers.forEach(b => b.disabled = true);
  });
});

/* =========================================================
   TEMA CLARO / OSCURO (persistente)
   ========================================================= */
const themeToggle = document.getElementById('theme-toggle');
const root = document.documentElement;
const savedTheme = localStorage.getItem('theme') || 'dark';
root.setAttribute('data-theme', savedTheme);
themeToggle.textContent = savedTheme === 'dark' ? '☀️' : '🌙';
themeToggle.addEventListener('click', () => {
  const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  root.setAttribute('data-theme', next);
  localStorage.setItem('theme', next);
  themeToggle.textContent = next === 'dark' ? '☀️' : '🌙';
});
