// 캐릭터 AI 합성 음성 (Supertonic 2 기본 음색 조합, 선생님 제작)
// 1) 대사마다 녹음 파일이 있으면 그 파일을 그대로 들려줘요 (assets/voice/lines.json 목록)
// 2) 아직 파일이 없는 대사는, 그 캐릭터 목소리 조각을 짧게 이어 '웅얼웅얼' 말소리로 들려줘요
const BASE = 'assets/voice/';
export const VOICES = { magnifier: 'magnifier', notebook: 'notebook', hiro: 'hiro' };
let ctx = null, gain = null, lines = {}, bufs = {}, voiced = {}, cur = null;
const muted = () => { try { return localStorage.getItem('detective-muted') === '1'; } catch (e) { return false; } };

fetch(BASE + 'lines.json?v=12').then(r => r.json()).then(j => { lines = j || {}; }).catch(() => {});

function ac() {
  if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ctx = new A(); gain = ctx.createGain(); gain.gain.value = 0.9; gain.connect(ctx.destination); }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
// 목소리 샘플을 미리 받아 두고, 소리가 나는 구간(음절)을 찾아 둬요
export function preload() {
  if (!ac()) return;
  for (const v of Object.keys(VOICES)) {
    if (bufs[v]) continue;
    bufs[v] = 'loading';
    fetch(`${BASE}${v}-sample.mp3`).then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b)).then(buf => {
      bufs[v] = buf; const d = buf.getChannelData(0), sr = buf.sampleRate, win = Math.floor(sr * 0.02), env = [];
      for (let i = 0; i + win < d.length; i += win) { let s = 0; for (let k = i; k < i + win; k += 4) s += d[k] * d[k]; env.push(Math.sqrt(s / (win / 4))); }
      const thr = Math.max(...env) * 0.25, starts = [];
      for (let i = 1; i < env.length - 6; i++) if (env[i] > thr && env[i - 1] <= thr) starts.push(i * win / sr);
      voiced[v] = starts.length ? starts : [0.2];
    }).catch(() => { bufs[v] = null; });
  }
}
const key = t => String(t).replace(/\s+/g, ' ').trim();
// 이 대사의 녹음 파일 주소 (없으면 null)
export function lineFile(v, text) { const f = lines[`${v}|${key(text)}`]; return f ? BASE + 'lines/' + f : null; }

// 녹음 파일 재생: 끝나면 resolve. 반환값 { dur, stop }
export function playLine(url) {
  stop();
  if (muted()) return null;
  const a = new Audio(url); a.volume = 1;
  const h = { a, stop: () => { a.pause(); } };
  cur = h; a.play().catch(() => {});
  return h;
}
export function stop() { if (cur) { cur.stop(); cur = null; } }

// 웅얼웅얼: 글자가 나올 때 그 캐릭터 목소리에서 한 음절만큼 잘라 들려줘요
export function babble(v) {
  if (muted() || !ac()) return false;
  const buf = bufs[v]; if (!buf || buf === 'loading') return false;
  const st = voiced[v], at = st[Math.floor(Math.random() * st.length)] + Math.random() * 0.03;
  const dur = 0.1 + Math.random() * 0.05, t = ctx.currentTime;
  const s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = buf; s.playbackRate.value = 0.96 + Math.random() * 0.1;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.55, t + 0.012); g.gain.setValueAtTime(0.55, t + dur - 0.035); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(g).connect(gain); s.start(t, at, dur + 0.02);
  return true;
}
