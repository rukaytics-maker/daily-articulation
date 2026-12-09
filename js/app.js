{
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const toast = m => { const t = $('toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('show'), 2600) };
const pick = (a, n) => [...a].sort(() => Math.random() - .5).slice(0, n);
const utc = iso => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d) };
const shift = (iso, k) => new Date(utc(iso) + k * 864e5).toISOString().slice(0, 10);
const dayIndex = () => Math.round((utc(todayISO()) - Date.UTC(2026, 0, 1)) / 864e5);
const OBJ = ['Improve pronunciation', 'Speak confidently', 'Expand vocabulary', 'Prepare for interviews', 'Professional communication', 'Academic English', 'Public speaking', 'Everyday conversation'];
const FILLERS = ['um', 'umm', 'uh', 'er', 'erm', 'like', 'you know', 'basically', 'actually', 'literally', 'i mean', 'sort of', 'kind of', 'ehn', 'abi'];
const STOP = new Set('the a an and or but to of in on at for with is are was were be been it this that i you we they he she my our your me so as if not do did have has had will can just very there their them then than from by about into what when how'.split(' '));
const MOTTOS = ['Small daily practice beats a long weekly cram.', 'A pause is not a weakness. It is a full stop people can hear.', 'Say less, mean more, land every word.', 'Your accent is part of you. Clarity is the goal.', 'Confidence is built one clear sentence at a time.', 'Speak to be understood, not to impress.', 'Every word you practise today is easier tomorrow.'];
const BADGES = [['first_word', 'First Word Learned'], ['first_challenge', 'First Speaking Challenge'], ['streak7', 'Seven-Day Streak'], ['vocab_master', 'Vocabulary Master (25 favourites)'], ['pron_explorer', 'Pronunciation Explorer (20 tries)'], ['confident_speaker', 'Confident Speaker (10 challenges)'], ['quiz_champ', 'Quiz Champion (10 of 10)'], ['course_grad', 'Course Graduate (21 lessons)']];
const BETTER = [[/\bvery good\b/g, 'excellent'], [/\bvery big\b/g, 'huge'], [/\bvery important\b/g, 'crucial'], [/\bvery bad\b/g, 'terrible'], [/\bvery happy\b/g, 'delighted'], [/\bvery tired\b/g, 'exhausted'], [/\ba lot of\b/g, 'many / plenty of'], [/\bthings?\b/g, 'a specific noun (the plan, the issue, the result)'], [/\bstuff\b/g, 'a specific noun'], [/\bnice\b/g, 'pleasant / helpful'], [/\bgood\b/g, 'effective / valuable'], [/\bbad\b/g, 'poor / harmful'], [/\bi think\b/g, 'I believe / In my view']];

const S = { profile: null, saved: [], seen: [], activity: [], badges: [], course: {}, view: 'home', courseDay: 1, cDay: 1 };
const word = () => WORDS[dayIndex() % WORDS.length], idiom = () => IDIOMS[dayIndex() % IDIOMS.length], gram = () => GRAMMAR[dayIndex() % GRAMMAR.length], topic = () => TOPICS[dayIndex() % TOPICS.length], pair = () => PAIRS[dayIndex() % PAIRS.length];
const wordByName = w => WORDS.find(x => x[0] === w);

// ---------- speech ----------
const SS = window.speechSynthesis;
function speak(text, opts = {}) {
  if (!SS) { toast('Read-aloud is not available in this browser'); return }
  SS.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = opts.lang || (S.profile && S.profile.accent === 'American' ? 'en-US' : 'en-GB');
  const v = SS.getVoices().find(v => v.lang === u.lang); if (v) u.voice = v; u.rate = opts.rate || .95; if (opts.pitch) u.pitch = opts.pitch; SS.speak(u);
}
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
function listen({ continuous = false, onText, onEnd }) {
  if (!SR) return null; const r = new SR(); r.lang = S.profile && S.profile.accent === 'American' ? 'en-US' : 'en-GB'; r.continuous = continuous; r.interimResults = true;
  let fin = ''; r.onresult = e => { let part = ''; for (let i = e.resultIndex; i < e.results.length; i++) { const x = e.results[i]; if (x.isFinal) fin += x[0].transcript + ' '; else part += x[0].transcript } onText && onText(fin + part) };
  r.onerror = e => { if (e.error === 'not-allowed') toast('Microphone is blocked. Allow it in your browser settings.') };
  r.onend = () => onEnd && onEnd(fin.trim()); try { r.start() } catch { return null } return r;
}
async function recorder() {
  if (!navigator.mediaDevices || !window.MediaRecorder) return null;
  try { const st = await navigator.mediaDevices.getUserMedia({ audio: true }); const mr = new MediaRecorder(st); const chunks = []; mr.ondataavailable = e => chunks.push(e.data);
    const done = new Promise(res => mr.onstop = () => { st.getTracks().forEach(t => t.stop()); res(new Blob(chunks, { type: mr.mimeType || 'audio/webm' })) }); mr.start(); return { stop: () => { if (mr.state !== 'inactive') mr.stop(); return done } } }
  catch { toast('Microphone is blocked. Allow it in your browser settings.'); return null }
}

// ---------- points, streak ----------
async function xp(n, why) { try { await Store.addXP(n); const t = todayISO(); const a = S.activity.find(x => x.day === t); if (a) a.xp += n; else S.activity.unshift({ day: t, xp: n }); renderTop(); if (why) toast(`+${n} points · ${why}`); checkBadges() } catch (e) { toast('Could not save points. Check your connection.') } }
function streak() { const s = new Set(S.activity.filter(a => a.xp > 0).map(a => a.day)); let d = s.has(todayISO()) ? todayISO() : shift(todayISO(), -1), c = 0; while (s.has(d)) { c++; d = shift(d, -1) } return c }
const totalXP = () => S.activity.reduce((t, a) => t + a.xp, 0);
const goalXP = () => (S.profile && S.profile.daily_minutes || 15) * 2;
async function checkBadges() {
  const have = new Set(S.badges.map(b => b.code)); const speaks = S.speakCount || 0, prons = S.pronCount || 0, quizBest = S.quizBest || 0, done = Object.values(S.course).filter(c => c.done).length;
  const want = { first_word: S.saved.length >= 1 || S.seen.length >= 1, first_challenge: speaks >= 1, streak7: streak() >= 7, vocab_master: S.saved.length >= 25, pron_explorer: prons >= 20, confident_speaker: speaks >= 10, quiz_champ: quizBest >= 10, course_grad: done >= 21 };
  for (const [code, name] of BADGES) if (want[code] && !have.has(code)) { try { await Store.grant(code); S.badges.push({ code }); toast('New badge: ' + name + '!') } catch {} }
}

// ---------- routing ----------
const PUBLIC = ['welcome', 'login', 'signup', 'reset', 'new-password'], APP = ['home', 'learn', 'speak', 'practice', 'course', 'progress', 'profile', 'kids'];
function show(id) { document.querySelectorAll('.view').forEach(v => v.hidden = v.id !== id) }
async function route() {
  const h = (location.hash.slice(1) || '').split('?')[0] || (Store.user || Store.guest ? 'home' : 'welcome');
  const inApp = !!(Store.user || Store.guest);
  $('guestBar').hidden = !Store.guest;
  if (h === 'new-password') { $('appShell').hidden = true; show('v-auth'); ['login', 'signup', 'reset', 'new-password'].forEach(x => $('a-' + x).hidden = x !== 'new-password'); return }
  if (PUBLIC.includes(h) || !inApp) {
    $('appShell').hidden = true; $('kids').hidden = true;
    if (['login', 'signup', 'reset'].includes(h)) { show('v-auth'); ['login', 'signup', 'reset', 'new-password'].forEach(x => $('a-' + x).hidden = x !== h); if (!Store.online) $(h[0] + 'Err').textContent = "Accounts aren't switched on yet. Press 'Try it first' on the welcome page."; }
    else show('v-welcome');
    if (inApp && PUBLIC.includes(h) && h !== 'signup' && h !== 'login') location.hash = '#home';
    return;
  }
  if (!S.profile) await load();
  if (!S.profile.onboarded) { $('appShell').hidden = true; show('v-onboard'); fillObj('oObj', S.profile.objectives || []); $('oName').value = S.profile.full_name || ''; return }
  $('appShell').hidden = false; renderTop(); document.querySelectorAll('#v-welcome,#v-auth,#v-onboard').forEach(v => v.hidden = true);
  const v = APP.includes(h) ? h : 'home';
  if (v === 'kids') { kOpen(); return } $('kids').hidden = true;
  S.view = v; document.querySelectorAll('#appShell main>section').forEach(s => s.hidden = s.id !== 'v-' + v);
  document.querySelectorAll('nav.tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.v === v));
  ({ home: renderHome, learn: renderLearn, speak: renderSpeak, practice: renderPractice, course: renderCourse, progress: renderProgress, profile: renderProfile })[v]();
}
addEventListener('hashchange', route);
document.querySelector('nav.tabs').onclick = e => { const b = e.target.closest('button'); if (b) location.hash = '#' + b.dataset.v };

async function load() {
  try {
    S.profile = await Store.profile();
    const [saved, seen, act, badges, course, quiz, speaks, prons] = await Promise.all([Store.saved(), Store.seenList(), Store.activity(), Store.badges(), Store.course(), Store.quizzes(), Store.speaks(), Store.prons()]);
    Object.assign(S, { saved, seen, activity: act, badges, course, quizzes: quiz, speaks, speakCount: speaks.length, pronCount: prons.length, quizBest: Math.max(0, ...quiz.filter(q => q.total >= 10).map(q => q.score)) });
    const start = S.profile.created_at ? new Date(S.profile.created_at).toISOString().slice(0, 10) : (Local.get('start', null) || (Local.set('start', todayISO()), todayISO()));
    S.cDay = Math.max(1, Math.round((utc(todayISO()) - utc(start)) / 864e5) + 1); S.courseDay = S.cDay;
  } catch (e) { toast('Could not load your data. Check your connection and refresh.'); S.profile = S.profile || { onboarded: true, objectives: [] } }
  renderTop();
}

// ---------- auth forms ----------
const busy = (form, on) => form.querySelectorAll('button').forEach(b => b.disabled = on);
$('fLogin').onsubmit = async e => { e.preventDefault(); $('lErr').textContent = ''; if (!Store.online) return; busy(e.target, true);
  try { await Store.signIn($('lEmail').value.trim(), $('lPass').value); S.profile = null; location.hash = '#home'; route() } catch (er) { $('lErr').textContent = /confirm/i.test(er.message) ? 'Please confirm your email first. Check your inbox for our link.' : 'That email and password do not match. Try again or reset your password.' } busy(e.target, false) };
$('fSign').onsubmit = async e => { e.preventDefault(); $('sErr').textContent = ''; $('sOk').textContent = ''; if (!Store.online) return; busy(e.target, true);
  try { const d = await Store.signUp($('sEmail').value.trim(), $('sPass').value, $('sName').value.trim()); if (d.session) { S.profile = null; location.hash = '#home'; route() } else $('sOk').textContent = 'Almost done! We sent you an email. Click the link in it to confirm your account, then log in.' }
  catch (er) { $('sErr').textContent = er.message || 'Could not create the account.' } busy(e.target, false) };
$('fReset').onsubmit = async e => { e.preventDefault(); $('rErr').textContent = ''; if (!Store.online) return; busy(e.target, true);
  try { await Store.resetPassword($('rEmail').value.trim()); $('rOk').textContent = 'If that email has an account, a reset link is on its way.' } catch (er) { $('rErr').textContent = er.message } busy(e.target, false) };
$('fNew').onsubmit = async e => { e.preventDefault(); $('nErr').textContent = ''; busy(e.target, true);
  try { await Store.newPassword($('nPass').value); toast('Password saved'); location.hash = '#home' } catch (er) { $('nErr').textContent = er.message } busy(e.target, false) };
document.querySelectorAll('.gBtn').forEach(b => b.onclick = async () => { if (!Store.online) return; try { await Store.google() } catch (er) { toast('Google login is not switched on yet.') } });
$('tryBtn').onclick = () => { Store.startGuest(); location.hash = '#home'; route() };
$('outBtn').onclick = async () => { await Store.signOut(); S.profile = null; location.hash = '#welcome'; route() };

// ---------- onboarding + profile ----------
function fillObj(id, sel) { $(id).innerHTML = OBJ.map(o => `<label><input type="checkbox" value="${esc(o)}" ${sel.includes(o) ? 'checked' : ''}>${esc(o)}</label>`).join('') }
const objOf = id => [...$(id).querySelectorAll('input:checked')].map(i => i.value);
$('fOnb').onsubmit = async e => { e.preventDefault(); busy(e.target, true);
  try { await Store.saveProfile({ full_name: $('oName').value.trim(), country: $('oCountry').value.trim(), level: $('oLevel').value, objectives: objOf('oObj'), accent: $('oAccent').value, daily_minutes: +$('oMin').value, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }); S.profile = Store.profileCache; location.hash = '#home'; route() }
  catch (er) { $('oErr').textContent = 'Could not save. Check your connection and try again.' } busy(e.target, false) };
function renderProfile() { const p = S.profile; $('profEmail').textContent = Store.remote ? 'Signed in as ' + Store.user.email : 'Trying it out on this device'; $('pwLink').hidden = !Store.remote;
  $('fName').value = p.full_name || ''; $('fCountry').value = p.country || ''; $('fLevel').value = p.level || 'Intermediate'; $('fAccent').value = p.accent || 'British'; $('fMin').value = String(p.daily_minutes || 15); fillObj('fObj', p.objectives || []) }
$('fProf').onsubmit = async e => { e.preventDefault(); $('fOk').textContent = ''; $('fErr').textContent = ''; busy(e.target, true);
  try { await Store.saveProfile({ full_name: $('fName').value.trim(), country: $('fCountry').value.trim(), level: $('fLevel').value, objectives: objOf('fObj'), accent: $('fAccent').value, daily_minutes: +$('fMin').value, timezone: S.profile.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone }); S.profile = Store.profileCache; renderTop(); $('fOk').textContent = 'Saved.' }
  catch { $('fErr').textContent = 'Could not save. Try again.' } busy(e.target, false) };

// ---------- header ----------
function renderTop() { if (!S.profile) return; const h = new Date().getHours(); const first = (S.profile.full_name || '').split(' ')[0];
  $('greet').textContent = `${h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'}${first ? ', ' + first : ''}!`; $('motto').textContent = MOTTOS[dayIndex() % MOTTOS.length];
  $('pLevel').textContent = S.profile.level || 'Learner'; $('pStreak').textContent = `${streak()}-day streak`; $('pXP').textContent = `${totalXP()} points`;
  $('who').textContent = Store.remote ? Store.user.email : 'Guest'; $('outBtn').textContent = Store.remote ? 'Log out' : 'Exit' }

// ---------- home ----------
function weekChart(el) { const goal = goalXP(); const days = [...Array(7)].map((_, i) => shift(todayISO(), i - 6)); const m = Object.fromEntries(S.activity.map(a => [a.day, a.xp])); const max = Math.max(goal, ...days.map(d => m[d] || 0));
  $(el).innerHTML = days.map(d => { const v = m[d] || 0; return `<div title="${v} points"><span>${v}</span><i class="${v >= goal ? 'goal' : ''}" style="height:${Math.round(v / max * 100)}%"></i>${new Date(utc(d)).toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' })}</div>` }).join('') }
function renderHome() { const w = word(), i = idiom(), g = gram(), p = pair(); const today = S.activity.find(a => a.day === todayISO()); const got = today ? today.xp : 0;
  $('hPlan').textContent = got >= goalXP() ? `Goal reached today: ${got} points. Brilliant!` : `Earn ${goalXP() - got} more points today to hit your ${S.profile.daily_minutes || 15}-minute goal.`;
  $('hWord').textContent = w[0]; $('hIpa').textContent = w[1]; $('hMean').textContent = w[3]; $('hIdiom').textContent = i[0]; $('hIdiomM').textContent = i[1];
  $('hPair').textContent = `${p[0]} or ${p[1]}?`; $('hGram').textContent = g[0]; $('hGramT').textContent = g[1]; $('hTopic').textContent = topic(); weekChart('hChart') }

// ---------- learn ----------
function renderLearn() { const w = word(), i = idiom(), g = gram(); Store.seen(w[0]).then(() => { if (!S.seen.some(s => s.word === w[0])) { S.seen.unshift({ word: w[0], seen_on: todayISO() }); xp(5, 'New word learned') } }).catch(() => {});
  $('wWord').textContent = w[0]; $('wIpa').textContent = w[1]; $('wPos').textContent = w[2]; const st = STRESS.find(s => s[0] === w[0]); $('wStress').textContent = st ? st[1] : ''; $('wMean').textContent = w[3];
  $('wEx').innerHTML = [w[6], w[7]].map(x => `<li>${esc(x)}</li>`).join(''); $('wMis').textContent = w[8]; $('wSyn').innerHTML = w[4].map(x => `<span class="chip">${esc(x)}</span>`).join(''); $('wAnt').innerHTML = w[5].map(x => `<span class="chip">${esc(x)}</span>`).join('');
  const fav = S.saved.some(s => s.word === w[0]); $('wSave').textContent = fav ? '★ In favourites' : 'Save to favourites';
  $('iExp').textContent = i[0]; $('iMean').textContent = i[1]; $('iEx').textContent = i[2]; $('iOrig').textContent = i[3] ? 'Background: ' + i[3] : ''; $('iSave').textContent = S.saved.some(s => s.word === i[0]) ? '★ Saved' : 'Save';
  $('gTitle').textContent = g[0]; $('gTip').textContent = g[1]; $('gWrong').textContent = g[2]; $('gRight').textContent = g[3]; renderLib() }
function renderLib() { const q = $('libQ').value.trim().toLowerCase(), favOnly = $('libF').value === 'fav'; const favs = new Set(S.saved.map(s => s.word));
  const all = [...new Set([...S.saved.map(s => s.word), ...S.seen.map(s => s.word)])].filter(x => (!favOnly || favs.has(x)) && (!q || x.toLowerCase().includes(q)));
  $('lib').innerHTML = all.length ? all.map(x => { const w = wordByName(x), id = IDIOMS.find(i => i[0] === x); return `<div><span><b>${favs.has(x) ? '★ ' : ''}${esc(x)}</b> ${esc(w ? w[1] : '')}<br><span class="note">${esc(w ? w[3] : id ? id[1] : '')}</span></span><button class="libDel" data-w="${esc(x)}" ${favs.has(x) ? '' : 'hidden'} style="min-height:36px;padding:2px 12px;font-size:14px">Remove ★</button></div>` }).join('') : `<div class="empty"><img src="assets/mascot.png" alt=""><p>${q || favOnly ? 'Nothing matches yet.' : 'Words you meet each day will collect here.'}</p></div>` }
$('libQ').oninput = renderLib; $('libF').onchange = renderLib;
$('lib').onclick = async e => { const b = e.target.closest('.libDel'); if (!b) return; try { await Store.removeWord(b.dataset.w); S.saved = S.saved.filter(s => s.word !== b.dataset.w); renderLib(); renderLearn() } catch { toast('Could not remove. Try again.') } };
async function fav(w, kind) { if (S.saved.some(s => s.word === w)) return; try { await Store.saveWord(w, kind); S.saved.unshift({ word: w, kind }); xp(5, 'Saved to favourites'); renderLearn() } catch { toast('Could not save. Try again.') } }
$('wSave').onclick = () => fav(word()[0], 'word'); $('iSave').onclick = () => fav(idiom()[0], 'idiom');
$('wListen').onclick = () => speak(`${word()[0]}. ${word()[6]}`); $('wSlow').onclick = () => speak(word()[0], { rate: .6 }); $('iListen').onclick = () => speak(`${idiom()[0]}. ${idiom()[2]}`);
$('wRepeat').onclick = () => { const w = word()[0]; if (!SR) { $('wRepeatOut').textContent = "Your browser can't listen. Try Chrome, or practise in the Pronunciation Studio."; return } $('wRepeatOut').textContent = 'Listening… say "' + w + '"';
  listen({ onText: t => $('wRepeatOut').textContent = 'I heard: ' + t, onEnd: t => { const ok = t.toLowerCase().includes(w.toLowerCase()); $('wRepeatOut').textContent = ok ? `I heard "${w}" clearly. Well done!` : `I heard "${t || 'nothing'}". Try again a little slower.`; Store.addPron(w, t, ok).catch(() => {}); S.pronCount++; xp(ok ? 5 : 2) } }) };
$('wQuiz').onclick = () => { const qs = makeQuiz([word()[0]], 3, true); renderQuiz('wQuizBox', qs, async s => { xp(s * 3 + 2, `Quiz: ${s} of 3`) }) };

// ---------- quizzes ----------
function misspell(w) { const out = new Set(); const v = 'aeiou'; for (let i = 0; i < 20 && out.size < 3; i++) { const a = w.split(''); const k = 1 + Math.floor(Math.random() * (a.length - 2)); const r = Math.random();
  if (r < .33) a.splice(k, 0, a[k]); else if (r < .66) { [a[k], a[k + 1]] = [a[k + 1], a[k]] } else a[k] = v.includes(a[k]) ? v[(v.indexOf(a[k]) + 1) % 5] : a[k]; const s = a.join(''); if (s !== w) out.add(s) } return [...out] }
function makeQuiz(pool, n, only) { const ws = (only ? pool : [...new Set([...pool, ...pick(WORDS.map(w => w[0]), 20)])]).map(wordByName).filter(Boolean); const qs = [];
  for (let i = 0; qs.length < n && i < n * 4; i++) { const w = ws[i % ws.length]; const others = pick(WORDS.filter(x => x[0] !== w[0]), 3); const t = only ? i % 3 : Math.floor(Math.random() * 5); let q;
    if (t === 0) q = { q: `What does "${w[0]}" mean?`, a: w[3], o: others.map(x => x[3]), x: w[6] };
    else if (t === 1) { const blank = w[6].replace(new RegExp(w[0], 'i'), '_____'); if (blank === w[6]) continue; q = { q: `Fill the gap: ${blank}`, a: w[0], o: others.map(x => x[0]), x: w[6] } }
    else if (t === 2) q = { q: `Which word means the same as "${w[0]}"?`, a: w[4][0], o: others.map(x => x[5][0] || x[0]).filter(x => !w[4].includes(x)), x: `${w[0]}: ${w[4].join(', ')}` };
    else if (t === 3) { if (!w[5].length) continue; q = { q: `Which word is the opposite of "${w[0]}"?`, a: w[5][0], o: others.map(x => x[4][0]).filter(x => !w[5].includes(x)), x: `${w[0]} ↔ ${w[5].join(', ')}` } }
    else { const m = misspell(w[0]); if (m.length < 2) continue; q = { q: `Which spelling is correct? (${w[3]})`, a: w[0], o: m, x: `It is spelled ${w[0]}.` } }
    q.opts = pick([q.a, ...q.o.slice(0, 3)], 4); qs.push(q) } return qs }
function renderQuiz(box, qs, onDone) { const id = box + 'q';
  $(box).innerHTML = qs.map((q, i) => `<div class="q"><b>${i + 1}. ${esc(q.q)}</b>${q.opts.map(o => `<label><input type="radio" name="${id}${i}" value="${esc(o)}"><span>${esc(o)}</span></label>`).join('')}<div class="r" id="${id}r${i}"></div></div>`).join('') + `<div class="btns"><button class="pri" id="${id}chk">Check answers</button></div><div class="fb" id="${id}res"></div>`;
  $(id + 'chk').onclick = () => { let s = 0; qs.forEach((q, i) => { const c = document.querySelector(`input[name="${id}${i}"]:checked`); const ok = c && c.value === q.a; if (ok) s++; const r = $(id + 'r' + i); r.className = 'r ' + (ok ? 'ok' : 'no'); r.textContent = (ok ? 'Correct. ' : `Answer: ${q.a}. `) + q.x });
    $(id + 'res').textContent = `You scored ${s} out of ${qs.length}.${s === qs.length ? ' Perfect!' : ''}`; $(id + 'chk').hidden = true; onDone(s, qs.length) } }
function renderPractice() { renderQHist() }
function renderQHist() { const q = S.quizzes || []; $('qHist').innerHTML = q.length ? q.slice(0, 10).map(x => `<div class="note">${new Date(x.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}: ${x.score} of ${x.total}</div>`).join('') : '<p class="note">No quizzes yet.</p>' }
$('qGo').onclick = () => { const pool = [...new Set([...S.saved.map(s => s.word), ...S.seen.map(s => s.word), word()[0]])].filter(wordByName); const qs = makeQuiz(pool, 10);
  renderQuiz('qBox', qs, async (s, t) => { try { await Store.addQuiz(s, t); S.quizzes = [{ score: s, total: t, created_at: new Date().toISOString() }, ...(S.quizzes || [])]; if (t >= 10) S.quizBest = Math.max(S.quizBest || 0, s); renderQHist(); xp(s * 2 + 5, `Quiz: ${s} of ${t}`) } catch { toast('Could not save your score.') } }) };

// ---------- pronunciation studio ----------
let pIdx = 0;
function pTarget() { const t = $('pType').value; $('pOwn').hidden = t !== 'own'; $('pTarget').hidden = t === 'own';
  if (t === 'word') return word()[0]; if (t === 'pairs') { const p = PAIRS[(dayIndex() + pIdx) % PAIRS.length]; return `${p[0]}, ${p[1]}` } if (t === 'stress') { const s = STRESS[pIdx % STRESS.length]; $('pHint').textContent = 'Stress the capital part: ' + s[1]; return s[0] } if (t === 'sent') return SENTENCES[pIdx % SENTENCES.length]; return $('pOwn').value.trim() }
function renderSpeak() { $('pHint').textContent = 'Say this'; $('pTarget').textContent = pTarget(); $('cTopic').textContent = topic(); renderCHist() }
$('pType').onchange = () => { pIdx = 0; $('pResult').innerHTML = ''; $('pMsg').textContent = ''; renderSpeak() };
$('pNext').onclick = () => { pIdx++; $('pResult').innerHTML = ''; $('pMsg').textContent = ''; renderSpeak() };
$('pPlay').onclick = () => { const t = pTarget(); if (t) speak(t, { lang: $('pVoice').value, rate: .85 }) };
const norm = s => s.toLowerCase().replace(/[^a-z' ]/g, ' ').split(/\s+/).filter(Boolean);
$('pRec').onclick = async () => { const t = pTarget(); if (!t) { toast('Type something to practise first'); return }
  if (!SR) { $('pMsg').textContent = "Your browser can't turn speech into words. Use Chrome on Android or a computer. You can still record and replay."; }
  const rec = await recorder(); $('pRec').disabled = true; $('pMsg').textContent = 'Listening… speak now.';
  const finish = async heard => { $('pRec').disabled = false; if (rec) { const b = await rec.stop(); const a = $('pAudio'); a.src = URL.createObjectURL(b); a.hidden = false }
    if (!SR) return; const want = norm(t), got = new Set(norm(heard)); const hits = want.filter(w => got.has(w)).length;
    $('pResult').innerHTML = want.map(w => `<span class="${got.has(w) ? 'hit' : 'miss'}">${esc(w)}</span>`).join('');
    const ok = hits === want.length; $('pMsg').textContent = ok ? 'Every word came through clearly. Well done!' : `I heard: "${heard || 'nothing'}". Red words weren't picked up. Listen again and repeat until they all turn green.`;
    try { await Store.addPron(t, heard, ok); S.pronCount = (S.pronCount || 0) + 1; xp(ok ? 5 : 2, ok ? 'Clear!' : 'Good try') } catch {} };
  if (SR) { const r = listen({ continuous: t.split(' ').length > 3, onText: x => $('pMsg').textContent = 'I hear: ' + x, onEnd: finish }); if (t.split(' ').length > 3) setTimeout(() => r && r.stop(), Math.min(15000, 2500 + t.length * 120)) }
  else setTimeout(() => finish(''), 5000) };

// ---------- speaking challenge ----------
let cRec = null, cSR = null, cLeft = 60, cTick = null, cStart = 0, cSecs = 0, cBlob = null;
const cShow = () => $('cClock').textContent = `${Math.floor(cLeft / 60)}:${String(cLeft % 60).padStart(2, '0')}`;
$('cDur').onchange = () => { if (!cTick) { cLeft = +$('cDur').value; cShow() } };
$('cGo').onclick = async () => { if (cTick) return; cLeft = +$('cDur').value; cShow(); cBlob = null; $('cFb').textContent = ''; const base = $('cTx').value ? $('cTx').value.trimEnd() + ' ' : '';
  cRec = await recorder(); if (SR) cSR = listen({ continuous: true, onText: t => { $('cTx').value = base + t; cStats() }, onEnd: () => { if (cTick && cSR) { try { cSR.start() } catch {} } } });
  cStart = Date.now(); $('cGo').textContent = 'Speaking…'; cTick = setInterval(() => { cLeft--; cShow(); if (cLeft <= 0) cEnd() }, 1000) };
async function cEnd() { if (!cTick) return; clearInterval(cTick); cTick = null; cSecs = Math.round((Date.now() - cStart) / 1000); $('cGo').textContent = 'Start'; const r = cSR; cSR = null; if (r) r.stop();
  if (cRec) { cBlob = await cRec.stop(); cRec = null; const a = $('cAudio'); a.src = URL.createObjectURL(cBlob); a.hidden = false } cStats(); toast('Time! Press "Check and save my attempt".') }
$('cStop').onclick = cEnd;
function cAnalyse() { const raw = $('cTx').value, t = raw.toLowerCase(), words = t.match(/[a-z']+/g) || []; const found = {}; let f = 0;
  for (const x of FILLERS) { const m = t.match(new RegExp(`\\b${x.replace(' ', '\\s+')}\\b`, 'g')); if (m) { found[x] = m.length; f += m.length } }
  const cnt = {}; for (const w of words) if (!STOP.has(w) && w.length > 3 && !FILLERS.includes(w)) cnt[w] = (cnt[w] || 0) + 1; const reps = Object.entries(cnt).filter(([, v]) => v >= 3).sort((a, b) => b[1] - a[1]);
  const wpm = cSecs > 10 && words.length ? Math.round(words.length / (cSecs / 60)) : null; return { raw, t, words, found, f, reps, wpm } }
function cStats() { const a = cAnalyse(); $('cWc').textContent = a.words.length; $('cFc').textContent = a.f; $('cRep').textContent = a.reps.length; $('cWpm').textContent = a.wpm || '–' }
$('cTx').oninput = cStats;
$('cCheck').onclick = async () => { const a = cAnalyse(); if (a.words.length < 8) { toast('Say or type a little more first'); return } const L = [];
  const uniq = new Set(a.words.filter(w => !STOP.has(w))).size / Math.max(1, a.words.filter(w => !STOP.has(w)).length);
  L.push(a.wpm ? (a.wpm > 160 ? `Pace: ${a.wpm} words a minute is fast. Aim for 130 to 150 and pause after key points.` : a.wpm < 100 ? `Pace: ${a.wpm} words a minute is slow. Try to keep going between pauses.` : `Pace: ${a.wpm} words a minute is a comfortable speed.`) : 'Pace: time your next attempt with the Start button to see your speed.');
  L.push(a.f ? `Filler words: ${Object.entries(a.found).map(([k, v]) => `"${k}" ×${v}`).join(', ')}. Replace each one with a short silent pause.` : 'Filler words: none found. Excellent control!');
  if (a.reps.length) L.push(`Repeated words: ${a.reps.slice(0, 4).map(([k, v]) => `"${k}" ×${v}`).join(', ')}. Try a synonym for variety.`);
  L.push(uniq > .7 ? 'Vocabulary: good variety of words.' : 'Vocabulary: you reused many words. Try adding one or two precise or vivid words.');
  const hasReason = /\bbecause\b|\bsince\b|\bthe reason\b/.test(a.t), hasEx = /\bfor example\b|\bfor instance\b|\bsuch as\b|\blike when\b/.test(a.t);
  L.push(`Structure: ${hasReason ? 'you gave a reason' : 'add a reason ("because...")'}${hasEx ? ' and an example' : ', and add an example ("for example...")'}. Finish by repeating your main point.`);
  const better = BETTER.filter(([r]) => r.test(a.t)).slice(0, 3).map(([r, s]) => { r.lastIndex = 0; const m = a.t.match(r); return `"${m[0]}" → ${s}` }); if (better.length) L.push('Try these stronger expressions: ' + better.join('; ') + '.');
  const sents = a.raw.split(/[.!?]+/).filter(s => s.trim()); const long = sents.filter(s => s.split(/\s+/).length > 30).length; if (long) L.push('Sentences: some sentences are very long. Break them into shorter ones.');
  L.push('Next step: ' + (a.f > 3 ? "re-do today's challenge aiming for zero fillers." : a.wpm && a.wpm > 160 ? 'record again, deliberately pausing after every sentence.' : 'try the 2-minute version of this topic.'));
  const fb = L.join('\n'); $('cFb').textContent = fb; $('cCheck').disabled = true;
  try { await Store.addSpeak({ topic: topic(), duration_s: cSecs || null, transcript: a.raw.slice(0, 12000), words: a.words.length, fillers: a.f, wpm: a.wpm, feedback: fb }, cBlob); S.speakCount = (S.speakCount || 0) + 1; S.speaks = await Store.speaks(); renderCHist(); xp(15, 'Challenge saved') } catch { toast('Could not save this attempt. Try again.') }
  $('cCheck').disabled = false };
async function renderCHist() { const s = S.speaks || []; if (!s.length) { $('cHist').innerHTML = '<p class="note">Your saved attempts will appear here so you can see your progress.</p>'; return }
  $('cHist').innerHTML = s.slice(0, 10).map((x, i) => `<details data-i="${i}"><summary>${new Date(x.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} · ${esc(x.topic)} · ${x.words || 0} words, ${x.fillers || 0} fillers${x.wpm ? ', ' + x.wpm + ' wpm' : ''}</summary><div class="fb">${esc(x.feedback || '')}</div><p class="note">${esc((x.transcript || '').slice(0, 400))}</p>${x.audio_path ? '<audio controls preload="none"></audio>' : ''}</details>`).join('');
  $('cHist').querySelectorAll('details').forEach(d => d.addEventListener('toggle', async () => { const x = s[+d.dataset.i], a = d.querySelector('audio'); if (d.open && a && !a.src) { const u = await Store.audioUrl(x.audio_path); if (u) a.src = u } })) }

// ---------- course ----------
const HEIGHTS = [38, 55, 72, 48, 86, 64, 92, 58, 78, 100, 70, 88, 52, 96, 66, 80, 60, 90, 74, 50, 84];
const idx = n => ((n - 1) % 21) + 1, cyc = n => Math.ceil(n / 21);
function renderCourse() { const n = S.courseDay, l = L[idx(n) - 1], c = S.course[n] || {}, start = (cyc(n) - 1) * 21;
  $('wave').innerHTML = HEIGHTS.map((h, i) => { const d = start + i + 1; return `<button class="bar ${S.course[d] && S.course[d].done ? 'done' : ''} ${d === S.cDay ? 'today' : ''} ${d === n ? 'sel' : ''}" role="listitem" data-n="${d}" aria-label="Day ${d}: ${esc(L[i].t)}"><i style="height:${h}%"></i><b>${i + 1}</b></button>` }).join('');
  $('ltag').textContent = (n === S.cDay ? `Today, day ${n}` : `Day ${n}`) + (cyc(n) > 1 ? ` · cycle ${cyc(n)}, advanced: go further than last time` : '');
  $('ltitle').textContent = l.t; $('idea').textContent = l.idea; $('tech').innerHTML = l.tech.map(x => `<li>${esc(x)}</li>`).join(''); $('weak').textContent = l.weak; $('strong').textContent = l.strong;
  $('drill').innerHTML = l.drill.map((x, i) => `<li><label><input type="checkbox"><span>${esc(x)}</span></label></li>`).join(''); $('chal').textContent = l.challenge; $('refl').textContent = l.reflect;
  $('rnote').value = c.reflection || ''; $('rsaved').textContent = ''; $('lDone').textContent = c.done ? 'Done. Undo?' : 'Mark done';
  $('wa').href = 'https://wa.me/?text=' + encodeURIComponent(`*Daily Articulation · Day ${n}: ${l.t}*\n\n${l.idea}\n\n*Technique*\n${l.tech.map(x => '• ' + x).join('\n')}\n\n*Weak:* ${l.weak}\n*Strong:* ${l.strong}\n\n*Challenge:* ${l.challenge}\n\n_Speak Clearly. Confidently. Every Day!_`) }
$('wave').onclick = e => { const b = e.target.closest('.bar'); if (b) { S.courseDay = +b.dataset.n; renderCourse() } };
$('lDone').onclick = async () => { const n = S.courseDay, c = S.course[n] || {}; const v = { done: !c.done, reflection: $('rnote').value };
  try { await Store.setCourse(n, v); S.course[n] = v; renderCourse(); if (v.done) xp(20, `Day ${n} finished`) } catch { toast('Could not save. Try again.') } };
let rt = null; $('rnote').oninput = () => { clearTimeout(rt); rt = setTimeout(async () => { const n = S.courseDay, v = { done: !!(S.course[n] && S.course[n].done), reflection: $('rnote').value }; try { await Store.setCourse(n, v); S.course[n] = v; $('rsaved').textContent = 'Saved' } catch { $('rsaved').textContent = 'Not saved. Check your connection.' } }, 900) };
document.querySelectorAll('.tts').forEach(b => b.onclick = () => speak(L[idx(S.courseDay) - 1][b.dataset.k].replace(/\(pause\)/g, '…')));
let dLeft = 600, dTick = null; const dShow = () => $('dClock').textContent = `${String(Math.floor(dLeft / 60)).padStart(2, '0')}:${String(dLeft % 60).padStart(2, '0')}`;
$('dGo').onclick = () => { if (dTick) { clearInterval(dTick); dTick = null; $('dGo').textContent = 'Resume'; return } $('dGo').textContent = 'Pause'; dTick = setInterval(() => { dLeft--; dShow(); if (dLeft <= 0) { clearInterval(dTick); dTick = null; dLeft = 0; $('dGo').textContent = 'Start timer'; toast('Drill done. Well done!') } }, 1000) };
$('dReset').onclick = () => { clearInterval(dTick); dTick = null; dLeft = 600; dShow(); $('dGo').textContent = 'Start timer' };

// ---------- progress ----------
function renderProgress() { const done = Object.values(S.course).filter(c => c.done).length; const wk = S.activity.filter(a => a.xp > 0 && utc(a.day) > utc(todayISO()) - 7 * 864e5).length;
  $('stats').innerHTML = [[streak(), 'day streak'], [totalXP(), 'points'], [new Set([...S.saved.map(s => s.word), ...S.seen.map(s => s.word)]).size, 'words learned'], [S.speakCount || 0, 'speaking challenges'], [S.pronCount || 0, 'pronunciation tries'], [(S.quizzes || []).length, 'quizzes'], [done, 'lessons finished'], [wk + ' of 7', 'active days this week']].map(([v, l]) => `<div class="stat"><b>${esc(v)}</b><span>${l}</span></div>`).join('');
  weekChart('pChart7'); const m = Object.fromEntries(S.activity.map(a => [a.day, a.xp])); const weeks = [3, 2, 1, 0].map(k => [...Array(7)].reduce((t, _, i) => t + (m[shift(todayISO(), -(k * 7 + i))] || 0), 0)); const mx = Math.max(1, ...weeks);
  $('pChart30').innerHTML = weeks.map((v, i) => `<div><span>${v}</span><i style="height:${Math.round(v / mx * 100)}%"></i>${i === 3 ? 'This week' : (3 - i) + 'w ago'}</div>`).join('');
  const have = new Set(S.badges.map(b => b.code)); $('badges').innerHTML = BADGES.map(([c, n]) => `<span class="badge ${have.has(c) ? 'got' : ''}"><i>${have.has(c) ? '★' : '·'}</i>${esc(n)}</span>`).join('');
  const tips = []; if (!(S.speakCount)) tips.push('Try your first speaking challenge in the Speak tab.'); if ((S.pronCount || 0) < 5) tips.push('Spend 5 minutes in the Pronunciation Studio.'); if (!(S.quizzes || []).length) tips.push('Take a quiz to lock in your words.'); if (done < Math.min(S.cDay, 21) - 1) tips.push(`You have ${Math.min(S.cDay, 21) - 1 - done} course lessons to catch up on.`);
  $('attention').textContent = tips.length ? tips.join(' ') : "You're on track across every area. Keep going!";
  $('pShare').href = 'https://wa.me/?text=' + encodeURIComponent(`I'm improving my English speaking with *Daily Articulation*!\n\n🔥 ${streak()}-day streak\n⭐ ${totalXP()} points\n📚 ${S.saved.length} favourite words\n🎓 ${done} lessons finished\n\n_Speak Clearly. Confidently. Every Day!_ ${location.origin}`) }

// ---------- kids mode ----------
const PRAISE = ['Well done!', 'Super!', 'Great job!', 'You did it!', 'Brilliant!', 'Yay! Good talking!'];
let kI = 0, kAns = 0, kSaid = false, kR = null;
const kSpeak = t => speak(t, { rate: .8, pitch: 1.15 });
const kShow = v => ['kHome', 'kSay', 'kFind'].forEach(id => $(id).hidden = id !== v);
function kStar() { const n = (S.profile.kids_stars || 0) + 1; S.profile.kids_stars = n; $('kStars').textContent = n; Store.setKidsStars(n).catch(() => {}); const p = $('kParty'); p.hidden = false; const s = p.firstElementChild; s.style.animation = 'none'; void s.offsetWidth; s.style.animation = '';
  kSpeak(PRAISE[Math.floor(Math.random() * PRAISE.length)]); clearTimeout(kStar.t); kStar.t = setTimeout(() => p.hidden = true, 1100) }
function kOpen() { $('kids').hidden = false; $('kStars').textContent = S.profile.kids_stars || 0; $('kMic').hidden = !SR; kShow('kHome'); kSpeak("Hi! I'm Artie. Let's talk! Tap Say it, or Find it.") }
function kClose() { $('kids').hidden = true; if (SS) SS.cancel(); location.hash = '#home' }
let kHold = null; $('kExit').addEventListener('pointerdown', e => { e.preventDefault(); $('kExit').textContent = 'Keep holding…'; kHold = setTimeout(kClose, 1500) });
['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => $('kExit').addEventListener(ev, () => { clearTimeout(kHold); $('kExit').textContent = 'Grown-ups: hold to exit' })); $('kExit').onkeydown = e => { if (e.key === 'Enter') kClose() };
function kSayShow() { const [e, w] = KIDS[kI % KIDS.length]; $('kPic').textContent = e; $('kWord').textContent = w; $('kHint').textContent = ''; kSaid = false; kSpeak(`${w}. Can you say ${w}?`) }
$('kSayGo').onclick = () => { kShow('kSay'); kI = Math.floor(Math.random() * KIDS.length); kSayShow() };
$('kPic').onclick = $('kHear').onclick = () => kSpeak(KIDS[kI % KIDS.length][1]); $('kNext').onclick = () => { kI++; kSayShow() }; $('kDid').onclick = () => { if (!kSaid) { kSaid = true; kStar() } };
$('kMic').onclick = () => { const w = KIDS[kI % KIDS.length][1]; $('kHint').textContent = 'Listening…'; $('kMic').classList.add('on');
  kR = listen({ onText: t => { if (!kSaid && t.toLowerCase().includes(w.slice(0, Math.max(3, w.length - 1)))) { kSaid = true; $('kHint').textContent = 'I heard you!'; kStar() } }, onEnd: () => { $('kMic').classList.remove('on'); if (!kSaid) $('kHint').textContent = 'Try again! Say: ' + w } }) };
function kFindShow() { const pool = pick(KIDS, 3); kAns = Math.floor(Math.random() * 3); const w = pool[kAns][1]; $('kQ').textContent = 'Find the ' + w + '!'; $('kChoices').innerHTML = pool.map(([e, n], i) => `<button class="kchoice" data-i="${i}" aria-label="${n}">${e}</button>`).join(''); kSpeak('Find the ' + w + '!') }
$('kFindGo').onclick = () => { kShow('kFind'); kFindShow() };
$('kChoices').onclick = e => { const c = e.target.closest('.kchoice'); if (!c) return; if (+c.dataset.i === kAns) { c.classList.add('yes'); kStar(); setTimeout(kFindShow, 1500) } else { c.classList.remove('no'); void c.offsetWidth; c.classList.add('no'); kSpeak('Oops! Try again.') } };
$('kAgain').onclick = () => kSpeak($('kQ').textContent); $('kNext2').onclick = kFindShow; $('kHome1').onclick = $('kHome2').onclick = () => { kShow('kHome'); kSpeak('What shall we play?') };

// ---------- start ----------
dShow(); cShow();
(async () => { if (SS) SS.getVoices(); await Store.init();
  Store.onAuth((ev, u) => { if (ev === 'PASSWORD_RECOVERY') { location.hash = '#new-password'; route(); return } if (ev === 'SIGNED_IN' || ev === 'SIGNED_OUT') { S.profile = null; route() } });
  route() })();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
