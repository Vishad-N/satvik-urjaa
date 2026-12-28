// Pandit Ji's voice: an older Indian man, slow and deep.
// The browser can only use the voices of the visitor's own device, so this picks the best one there:
// a Hindi man, else an Indian man reading the same words in English letters, else a Hindi voice made deeper.

const PANDIT_VOICES = [
  { lang: /^hi/i, name: /madhur|hemant|\bmale\b/i, pitch: 0.78, rate: 0.84 },
  { lang: /^en.IN/i, name: /prabhat|ravi|rishi|\bmale\b/i, pitch: 0.7, rate: 0.8, roman: true },
  { lang: /^hi/i, name: /./, pitch: 0.5, rate: 0.84 },
];

function choosePanditVoice(voices) {
  for (const want of PANDIT_VOICES) {
    const fits = voices.filter((v) => want.lang.test(v.lang) && want.name.test(v.name) && !/female/i.test(v.name));
    const voice = fits.find((v) => /natural|online|neural/i.test(v.name)) || fits[0];
    if (voice) return { ...want, voice };
  }
  return null;
}

// some browsers fill the list a moment after the page asks for it
function deviceVoices() {
  const now = speechSynthesis.getVoices();
  if (now.length) return Promise.resolve(now);
  return new Promise((done) => {
    const finish = () => done(speechSynthesis.getVoices());
    speechSynthesis.addEventListener('voiceschanged', finish, { once: true });
    setTimeout(finish, 1500);
  });
}
if ('speechSynthesis' in window) deviceVoices();

let panditTurn = 0;

// advice: { hindi: [sentences], roman: [the same sentences in English letters] }
// Resolves to false when this device has no voice that can read it.
async function speakAsPandit(advice) {
  if (!('speechSynthesis' in window)) return false;
  const turn = ++panditTurn;
  speechSynthesis.cancel();
  const pick = choosePanditVoice(await deviceVoices());
  if (turn !== panditTurn) return true; // asked again meanwhile
  if (!pick) return false;
  const lines = pick.roman ? advice.roman : advice.hindi;
  const say = (i) => {
    if (i === lines.length || turn !== panditTurn) return;
    const u = new SpeechSynthesisUtterance(lines[i]);
    u.voice = pick.voice;
    u.lang = pick.voice.lang;
    u.pitch = pick.pitch;
    u.rate = pick.rate;
    u.onend = () => setTimeout(say, 450, i + 1); // he takes his time between sentences
    speechSynthesis.speak(u);
  };
  say(0);
  return true;
}
