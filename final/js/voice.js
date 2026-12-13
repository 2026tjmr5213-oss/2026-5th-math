// 캐릭터 AI 합성 음성 (Supertonic 2로 만든 가상 캐릭터 목소리 · 실제 학생 녹음 아님)
// assets/voice/manifest.json : 대사 ID → { role, text(자막), spoken(발음 참고), src(manifest 폴더 기준), durationMs }
// assets/voice/lipsync.json  : 대사 ID → 입 모양 프레임 [Close, A, E, I, O, U] (0~255)
// 히로는 hiro-NNN 하나, 견습 탐정은 고른 탐정에 따라 magnifier-NNN 또는 notebook-NNN (같은 번호)
const MANIFEST = new URL('../assets/voice/manifest.json?v=14', import.meta.url);
const LIPSYNC = new URL('../assets/voice/lipsync.json?v=14', import.meta.url);
const SAMPLE = v => new URL(`../assets/voice/${v}-sample.mp3`, import.meta.url).href;
export const LABEL = 'AI 합성 음성';
export const VOICES = { magnifier: 'magnifier', notebook: 'notebook', hiro: 'hiro' };

let man = {}, lips = { shapes: [], tracks: {} };
const byText = { hiro: {}, player: {} };    // 자막 → 번호 (번호만 찾고, 목소리는 고른 탐정으로 정해요)
const key = t => String(t).replace(/\s+/g, ' ').trim();
export const ready = Promise.all([
  fetch(MANIFEST).then(r => r.json()).then(j => {
    man = j || {};
    for (const [id, e] of Object.entries(man)) {
      const m = /^(hiro|magnifier)-(\d{3})$/.exec(id); if (!m) continue;
      const g = m[1] === 'hiro' ? 'hiro' : 'player', k = key(e.text);
      if (!(k in byText[g])) byText[g][k] = m[2];
    }
  }).catch(() => {}),
  fetch(LIPSYNC).then(r => r.json()).then(j => { lips = j || lips; }).catch(() => {}),
]);

// 음성 켜기/끄기 (대화창의 버튼으로 켜고 꺼요)
const VKEY = 'final-voice-off';
const get = k => { try { return localStorage.getItem(k) === '1'; } catch (e) { return false; } };
export const voiceOff = () => get(VKEY);
export function setVoiceOff(off) {
  try { localStorage.setItem(VKEY, off ? '1' : '0'); } catch (e) {}
  if (off) stop();
}

// 대사 → 음성 ID. who: 'hiro' | 'player', avatar: 'girl'(돋보기) | 'boy'(수첩)
export function lineId(who, text, avatar) {
  if (who === 'hiro') { const n = byText.hiro[key(text)]; return n ? `hiro-${n}` : null; }
  if (who === 'player') { const n = byText.player[key(text)]; return n ? `${avatar === 'boy' ? 'notebook' : 'magnifier'}-${n}` : null; }
  return null;
}
export const srcOf = id => (man[id] ? new URL(man[id].src, MANIFEST).href : null);
export const ids = () => Object.keys(man);

// ── 재생: 한 번에 한 대사만. 다음 대사·창 닫기·음소거 때 멈춰요
let cur = null;   // { id, role, audio }
export function play(id) {
  stop();
  if (!id || !man[id] || voiceOff()) return null;
  try { window.speechSynthesis?.cancel(); } catch (e) {}   // 브라우저 기본 음성 합성과 겹치지 않게
  const audio = new Audio(srcOf(id));
  const h = { id, role: man[id].role, audio, durationMs: man[id].durationMs };
  const end = () => { if (cur === h) cur = null; };
  audio.addEventListener('ended', end);
  audio.addEventListener('error', end);
  cur = h;
  audio.play().catch(end);   // 못 불러와도 자막과 게임은 그대로
  return h;
}
export function stop() {
  const h = cur; cur = null;
  if (h) { try { h.audio.pause(); h.audio.removeAttribute('src'); h.audio.load(); } catch (e) {} }
}
export const playing = () => cur;

// ── 입 모양: 지금 말하는 역할과 여섯 가중치(0~1). 말하지 않으면 null
const zero = [0, 0, 0, 0, 0, 0];
export function mouth() {
  const h = cur; if (!h || h.audio.paused) return null;
  const tr = lips.tracks?.[h.id]; if (!tr || !tr.frames?.length) return null;
  const F = tr.frames, dur = tr.durationMs || h.durationMs || 1, sc = lips.scale || 255;
  const p = Math.min(1, Math.max(0, h.audio.currentTime * 1000 / dur)) * (F.length - 1);
  const i = Math.floor(p), f = p - i, a = F[i], b = F[Math.min(F.length - 1, i + 1)];
  return { role: h.role, shapes: lips.shapes, w: a.map((v, k) => (v + (b[k] - v) * f) / sc) };
}
export const SHAPES = () => lips.shapes?.length ? lips.shapes : ['Close', 'A', 'E', 'I', 'O', 'U'];
export { zero };

// ── 음성 파일이 없는 대사용 '웅얼웅얼' (그 캐릭터 목소리 조각)
let ctx = null, gain = null, bufs = {}, voiced = {};
function ac() {
  if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ctx = new A(); gain = ctx.createGain(); gain.gain.value = 0.9; gain.connect(ctx.destination); }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
export function preload() {
  if (!ac()) return;
  for (const v of Object.keys(VOICES)) {
    if (bufs[v]) continue;
    bufs[v] = 'loading';
    fetch(SAMPLE(v)).then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b)).then(buf => {
      bufs[v] = buf; const d = buf.getChannelData(0), sr = buf.sampleRate, win = Math.floor(sr * 0.02), env = [];
      for (let i = 0; i + win < d.length; i += win) { let s = 0; for (let k = i; k < i + win; k += 4) s += d[k] * d[k]; env.push(Math.sqrt(s / (win / 4))); }
      const thr = Math.max(...env) * 0.25, starts = [];
      for (let i = 1; i < env.length - 6; i++) if (env[i] > thr && env[i - 1] <= thr) starts.push(i * win / sr);
      voiced[v] = starts.length ? starts : [0.2];
    }).catch(() => { bufs[v] = null; });
  }
}
export function babble(v) {
  if (voiceOff() || !ac()) return false;
  const buf = bufs[v]; if (!buf || buf === 'loading') return false;
  const st = voiced[v], at = st[Math.floor(Math.random() * st.length)] + Math.random() * 0.03;
  const dur = 0.1 + Math.random() * 0.05, t = ctx.currentTime;
  const s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = buf; s.playbackRate.value = 0.96 + Math.random() * 0.1;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.55, t + 0.012); g.gain.setValueAtTime(0.55, t + dur - 0.035); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(g).connect(gain); s.start(t, at, dur + 0.02);
  return true;
}
