// ---------- helpers ----------
const $ = id => document.getElementById(id);
const dayKey = (offset = 0) => { const d = new Date(); d.setDate(d.getDate() + offset); return d.toDateString(); };
function load(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
}
function shuffle(list) { // Fisher-Yates
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---------- vocabulary: german|english|example ----------
const topics = {
  "personal info": ["der Name|name|Mein Name ist Lena.", "das Alter|age|Mein Alter ist 25.", "die Adresse|address|Wie ist Ihre Adresse?", "wohnen|to live|Ich wohne in Bonn."],
  "family": ["die Mutter|mother|Meine Mutter kocht gern.", "der Vater|father|Mein Vater arbeitet.", "die Schwester|sister|Ich habe eine Schwester.", "der Bruder|brother|Mein Bruder ist zehn."],
  "daily routine": ["aufstehen|to get up|Ich stehe früh auf.", "frühstücken|to have breakfast|Wir frühstücken um acht.", "duschen|to shower|Er duscht morgens.", "schlafen|to sleep|Das Kind schläft."],
  "food & drink": ["das Brot|bread|Das Brot ist frisch.", "das Wasser|water|Ich trinke Wasser.", "der Apfel|apple|Der Apfel ist süß.", "die Milch|milk|Die Milch ist kalt."],
  "shopping": ["kaufen|to buy|Ich kaufe Obst.", "der Preis|price|Der Preis ist gut.", "teuer|expensive|Das ist zu teuer.", "die Kasse|checkout|Die Kasse ist dort."],
  "housing": ["die Wohnung|flat|Die Wohnung ist klein.", "das Zimmer|room|Mein Zimmer ist hell.", "die Küche|kitchen|Er ist in der Küche.", "die Miete|rent|Die Miete ist hoch."],
  "transport": ["der Zug|train|Der Zug kommt.", "der Bus|bus|Ich nehme den Bus.", "der Bahnhof|station|Wo ist der Bahnhof?", "die Fahrkarte|ticket|Ich brauche eine Fahrkarte."],
  "health": ["der Arzt|doctor|Ich gehe zum Arzt.", "krank|ill|Ich bin krank.", "der Kopf|head|Mein Kopf tut weh.", "die Apotheke|pharmacy|Die Apotheke ist offen."],
  "work/study": ["die Arbeit|work|Die Arbeit macht Spaß.", "lernen|to learn|Ich lerne Deutsch.", "der Kurs|course|Der Kurs beginnt heute.", "das Büro|office|Sie ist im Büro."],
  "hobbies": ["lesen|to read|Ich lese gern.", "schwimmen|to swim|Er kann gut schwimmen.", "die Musik|music|Ich höre Musik.", "reisen|to travel|Wir reisen gern."],
  "weather": ["die Sonne|sun|Die Sonne scheint.", "der Regen|rain|Der Regen ist stark.", "kalt|cold|Heute ist es kalt.", "warm|warm|Im Juni ist es warm."],
  "social etiquette": ["bitte|please|Ein Wasser, bitte.", "danke|thank you|Danke für die Hilfe!", "Entschuldigung|excuse me|Entschuldigung, wo ist das WC?", "Auf Wiedersehen|goodbye|Auf Wiedersehen, Frau Klein!"]
};
const words = Object.entries(topics).flatMap(([topic, list]) =>
  list.map(s => { const [german, english, example] = s.split("|"); return { german, english, example, topic }; }));

let deck = [...words], pos = 0, flipped = false;
function vocabData() {
  const v = load("a1_vocab_seen", { date: dayKey(), today: [], mastered: [] });
  if (v.date !== dayKey()) { v.date = dayKey(); v.today = []; }
  return v;
}
function showCard() {
  const w = deck[pos], v = vocabData();
  $("card").innerHTML = flipped
    ? `<span class="big">${w.english}</span><span lang="de">${w.example}</span>`
    : `<span class="big" lang="de">${w.german}</span><span class="muted">${w.topic}</span>`;
  $("card").classList.remove("fade-in");
  void $("card").offsetWidth; // restart the fade
  $("card").classList.add("fade-in");
  $("cardCount").textContent = `${pos + 1} of ${deck.length}. Seen today: ${v.today.length}`;
  $("master").textContent = v.mastered.includes(w.german) ? "Mastered (undo)" : "I know this";
}
function move(step) { pos = (pos + step + deck.length) % deck.length; flipped = false; showCard(); }
$("card").onclick = () => {
  flipped = !flipped;
  const v = vocabData();
  if (!v.today.includes(deck[pos].german)) v.today.push(deck[pos].german);
  save("a1_vocab_seen", v);
  showCard(); showStats();
};
$("prev").onclick = () => move(-1);
$("next").onclick = () => move(1);
$("shuffle").onclick = () => { deck = shuffle(deck); pos = 0; flipped = false; showCard(); };
$("master").onclick = () => {
  const v = vocabData(), g = deck[pos].german;
  v.mastered = v.mastered.includes(g) ? v.mastered.filter(x => x !== g) : [...v.mastered, g];
  save("a1_vocab_seen", v);
  showCard(); showStats();
};

// ---------- streak ----------
function markStudied() {
  const s = load("a1_streak", { last: "", count: 0 });
  if (s.last === dayKey()) return;
  s.count = s.last === dayKey(-1) ? s.count + 1 : 1;
  s.last = dayKey();
  save("a1_streak", s);
}

// ---------- timers ----------
const blocks = [...document.querySelectorAll(".block")].map((el, i) => ({
  el, i, title: el.dataset.title, total: el.dataset.min * 60, left: el.dataset.min * 60
}));
const stored = load("a1_progress", null);
if (stored && stored.date === dayKey()) blocks.forEach(b => b.left = b.total - (stored.used[b.i] || 0));
let running = null, tick = null, endTime = 0, audio = null;
const clock = s => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

blocks.forEach(b => {
  const n = b.i + 1, content = b.el.innerHTML;
  b.el.className = "accordion-item";
  b.el.innerHTML = `
    <h3 class="m-0"><button class="accordion-button collapsed" data-bs-toggle="collapse" data-bs-target="#c${n}" aria-controls="c${n}">${b.title}<span>${b.total / 60} min</span></button></h3>
    <div id="c${n}" class="accordion-collapse collapse" data-bs-parent="#blocks"><div class="accordion-body">
      <div class="timer" role="timer" aria-label="${b.title} time remaining"></div>
      <div class="row-btns">
        <button class="btn-main" data-act="start" aria-label="Start ${b.title}">Start</button>
        <button class="btn-line" data-act="pause" aria-label="Pause ${b.title}">Pause</button>
        <button class="btn-line" data-act="reset" aria-label="Reset ${b.title}">Reset</button>
      </div>${content}</div></div>`;
  b.el.querySelector('[data-act="start"]').onclick = () => start(b);
  b.el.querySelector('[data-act="pause"]').onclick = () => { if (running === b) pause(); };
  b.el.querySelector('[data-act="reset"]').onclick = () => { if (running === b) pause(); b.left = b.total; update(); };
  $("plan").insertAdjacentHTML("beforeend", `<li>${b.title}, ${b.total / 60} min</li>`);
});

function update() {
  blocks.forEach(b => b.el.querySelector(".timer").textContent = clock(b.left));
  const used = blocks.map(b => b.total - b.left);
  const sum = used.reduce((a, c) => a + c, 0);
  $("sessionBar").style.width = `${sum / 18}%`;
  $("sessionBar").parentElement.setAttribute("aria-valuenow", Math.round(sum / 18));
  $("sessionText").textContent = `${Math.floor(sum / 60)} of 30 minutes`;
  save("a1_progress", { date: dayKey(), used });
  showStats();
}
function pause() { clearInterval(tick); running = null; }
function start(b) {
  if (running === b) return;
  pause();
  try { audio = audio || new AudioContext(); audio.resume(); } catch {}
  if (b.left <= 0) b.left = b.total;
  running = b;
  endTime = Date.now() + b.left * 1000;
  tick = setInterval(() => {
    const left = Math.max(0, Math.ceil((endTime - Date.now()) / 1000));
    if (left === b.left) return;
    b.left = left;
    update();
    if (left === 0) finish(b);
  }, 200);
}
function openBlock(b) {
  bootstrap.Collapse.getOrCreateInstance($(`c${b.i + 1}`), { toggle: false }).show();
}
function finish(b) {
  pause(); beep(); markStudied(); showStats();
  const next = blocks[b.i + 1];
  if (!next) return toast("Session complete. Gut gemacht!");
  toast(`${b.title} done. Next: ${next.title}`);
  openBlock(next);
  start(next);
}
function beep() {
  if (!audio) return;
  const osc = audio.createOscillator(), gain = audio.createGain();
  osc.frequency.value = 660;
  gain.gain.value = 0.15;
  osc.connect(gain).connect(audio.destination);
  osc.start();
  osc.stop(audio.currentTime + 0.4);
}
let toastTimer;
function toast(message) {
  $("toast").textContent = message;
  $("toast").classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("toast").classList.remove("show"), 4000);
}
$("startSession").onclick = () => {
  const b = blocks.find(x => x.left > 0) || blocks[0];
  if (blocks.every(x => x.left === 0)) blocks.forEach(x => x.left = x.total);
  openBlock(b); start(b);
  $("lesson").scrollIntoView();
};
$("speak").onclick = () => {
  if (!("speechSynthesis" in window)) return toast("Audio is not supported in this browser.");
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance($("story").textContent);
  u.lang = "de-DE";
  u.rate = 0.8;
  speechSynthesis.speak(u);
};

// ---------- quiz: question|correct|wrong|wrong|wrong|explanation ----------
const pool = `___ Tisch|der|die|das|den|Tisch is masculine.
___ Lampe|die|der|das|dem|Lampe is feminine.
___ Buch|das|der|die|den|Buch is neuter.
Ich ___ aus Indien.|komme|kommst|kommt|kommen|ich takes -e.
Du ___ Deutsch.|lernst|lerne|lernt|lernen|du takes -st.
Er ___ in Köln.|wohnt|wohne|wohnst|wohnen|er takes -t.
Wir ___ müde.|sind|seid|ist|bin|wir sind.
Ihr ___ Hunger.|habt|haben|hast|hat|ihr habt.
Ich ___ gut schwimmen.|kann|kannst|können|könnt|ich kann.
Du ___ jetzt gehen.|musst|muss|müssen|müsst|du musst.
Er ___ Arzt werden.|will|willst|wollen|wollt|er will.
I would like a coffee: Ich ___ einen Kaffee.|möchte|muss|kann|will nicht|möchte is a polite wish.
Ich stehe um sieben ___.|auf|an|ein|aus|aufstehen is separable.
Er ruft seine Mutter ___.|an|auf|ab|zu|anrufen means to phone.
Ich habe Brot ___.|gekauft|kaufen|kaufte|kauft|Perfekt ends with the participle.
Sie ___ nach Bonn gefahren.|ist|hat|habt|bin|Movement takes sein.
Wir haben Pizza ___.|gegessen|essen|geesst|aß|essen → gegessen.
Plural of das Kind|die Kinder|die Kinds|die Kinden|der Kinder|Kind adds -er.
Plural of der Apfel|die Äpfel|die Apfels|die Apfeln|die Apfele|Only the vowel changes.
Ich sehe ___ Mann.|den|der|dem|das|Masculine accusative: den.
Er hat ___ Hund.|einen|ein|eine|einem|Masculine accusative: einen.
___ Frau ist nett.|Die|Den|Das|Dem|The subject is nominative.
Anna ist hier. ___ liest.|Sie|Er|Es|Ihr|A woman is sie.
Das ist ___ Schwester. (my)|meine|mein|meinen|meinem|Feminine adds -e.
Peter und ___ Vater (his)|sein|ihr|dein|seine|his = sein before masculine.
Ich liebe ___. (you)|dich|du|dir|dein|Accusative of du.
Correct word order|Heute lerne ich Deutsch.|Heute ich lerne Deutsch.|Heute Deutsch ich lerne.|Ich heute lerne Deutsch.|The verb is second.
Yes/no question|Kommst du heute?|Du kommst heute.|Heute du kommst?|Wo kommst du?|It starts with the verb.
___ wohnst du? — In Ulm.|Wo|Wer|Wann|Was|wo = where.
___ heißt du?|Wie|Wo|Wer|Wann|Wie heißt du?
___ beginnt der Kurs? — Um neun.|Wann|Wo|Wer|Woher|wann = when.
Ich habe ___ Auto.|kein|nicht|keine|nein|Negate the neuter noun with kein.
Ich komme ___.|nicht|kein|keine|nein|nicht negates the verb.
Ich bin arm, ___ glücklich.|aber|oder|denn nicht|kein|aber = but.
Tee ___ Kaffee?|oder|aber|und nicht|denn|oder = or.
___ Montag arbeite ich.|Am|Im|Um|In|am for days.
Der Film beginnt ___ 20 Uhr.|um|am|im|an|um for clock time.
___ Winter ist es kalt.|Im|Am|Um|Bei|im for seasons.
Ich fahre ___ Berlin.|nach|zu|in die|bei|nach for cities.
Ich bin in ___ Küche.|der|die|den|das|Location takes the dative.`
  .split("\n").map(line => {
    const [question, answer, b, c, d, explanation] = line.split("|");
    const options = shuffle([answer, b, c, d]);
    return { question, options, correctIndex: options.indexOf(answer), explanation };
  });

let questions = [], qi = 0, score = 0;
function newQuiz() { questions = shuffle(pool).slice(0, 10); qi = 0; score = 0; showQuestion(); }
function showQuestion() {
  const q = questions[qi];
  $("quizBox").innerHTML = `<p class="muted">Question ${qi + 1} of 10</p><p lang="de">${q.question}</p>` +
    q.options.map(o => `<button class="option">${o}</button>`).join("") + `<div id="feedback"></div>`;
  const buttons = [...$("quizBox").querySelectorAll(".option")];
  buttons.forEach((btn, i) => btn.onclick = () => {
    const ok = i === q.correctIndex;
    if (ok) score++; else { btn.classList.add("wrong"); btn.textContent += " (your answer)"; }
    buttons.forEach(x => x.disabled = true);
    buttons[q.correctIndex].classList.add("right");
    $("feedback").innerHTML = `<p>${ok ? "Correct." : "Not quite."} ${q.explanation}</p><button class="btn-main" id="nextQ">${qi < 9 ? "Next question" : "See score"}</button>`;
    $("nextQ").onclick = () => { qi++; qi < 10 ? showQuestion() : showScore(); };
  });
}
function showScore() {
  const history = load("a1_quiz_scores", []);
  history.push({ date: dayKey(), score });
  save("a1_quiz_scores", history.slice(-10));
  markStudied(); showStats();
  $("quizBox").innerHTML = `<p>You scored ${score} out of 10.</p><div class="bar"><span style="width:${score * 10}%"></span></div><br><button class="btn-line" id="retry">Retry</button>`;
  $("retry").onclick = newQuiz;
}

// ---------- progress ----------
function showStats() {
  const s = load("a1_streak", { last: "", count: 0 });
  const streak = [dayKey(), dayKey(-1)].includes(s.last) ? s.count : 0;
  const minutes = Math.floor(blocks.reduce((a, b) => a + b.total - b.left, 0) / 60);
  const scores = load("a1_quiz_scores", []).map(x => `${x.score}/10`).join(", ") || "take your first quiz";
  $("stats").innerHTML = `<p>Day streak: ${streak}</p><p>Minutes studied today: ${minutes}</p><p>Quiz scores: ${scores}</p><p>Words mastered: ${vocabData().mastered.length} of ${words.length}</p>`;
}
$("resetAll").onclick = () => {
  if (!confirm("Delete all saved progress?")) return;
  ["a1_progress", "a1_vocab_seen", "a1_quiz_scores", "a1_streak"].forEach(k => { try { localStorage.removeItem(k); } catch {} });
  pause();
  blocks.forEach(b => b.left = b.total);
  update(); showCard(); newQuiz();
};

// ---------- highlight the current section ----------
function highlight() {
  let current = "home";
  document.querySelectorAll("section").forEach(s => { if (s.getBoundingClientRect().top < 160) current = s.id; });
  if (innerHeight + scrollY >= document.body.scrollHeight - 4) current = "progress";
  document.querySelectorAll(".links a").forEach(a => a.classList.toggle("active", a.hash === "#" + current));
}
addEventListener("scroll", highlight);

update(); showCard(); newQuiz(); highlight();
