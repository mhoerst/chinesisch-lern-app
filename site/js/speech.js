// Web Speech API (zh-CN) with graceful fallback.
let voices = [];
const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
function refresh() { if (synth) voices = synth.getVoices(); }
if (synth) { refresh(); synth.onvoiceschanged = refresh; }
export function supported() { return !!synth && typeof SpeechSynthesisUtterance !== 'undefined'; }
export function zhVoice() {
  return voices.find(v => /^zh[-_]CN/i.test(v.lang)) || voices.find(v => /^zh/i.test(v.lang)) || null;
}
export function status() {
  if (!supported()) return { ok: false, msg: 'Dein Browser unterstützt keine Sprachausgabe. Du siehst weiterhin Pinyin und Zeichen; für Audio nutze Safari auf iPhone/Mac.' };
  if (!zhVoice()) return { ok: false, msg: 'Keine chinesische Stimme gefunden. iPhone: Einstellungen › Bedienungshilfen › Gesprochene Inhalte › Stimmen › Chinesisch › „Ting-Ting“ laden. Mac: Systemeinstellungen › Bedienungshilfen › Gesprochene Inhalte › Systemstimme › Verwalten.' };
  return { ok: true, msg: '' };
}
export function speak(text, rate = 0.8) {
  if (!supported()) return false;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'zh-CN'; u.rate = rate;
  const v = zhVoice(); if (v) u.voice = v;
  synth.speak(u); return true;
}
/** Spricht mehrere Texte nacheinander (mit Pause in ms). Ohne Sprachausgabe: false. */
export function speakSeq(texts, rate = 0.8, gap = 450) {
  if (!supported()) return false;
  synth.cancel(); let i = 0;
  const next = () => {
    if (i >= texts.length) return;
    const u = new SpeechSynthesisUtterance(texts[i++]); u.lang = 'zh-CN'; u.rate = rate;
    const v = zhVoice(); if (v) u.voice = v;
    u.onend = () => setTimeout(next, gap); u.onerror = () => setTimeout(next, gap);
    synth.speak(u);
  };
  next(); return true;
}
/** true, wenn Audio wirklich abspielbar ist (API und chinesische Stimme). */
export function audioReady() { return supported() && !!zhVoice(); }
