// Data layer. With Supabase keys in config.js and a signed-in user, everything is saved to the database.
// Without them (or in "try it first" mode) it is saved on this device only.
const TZ = () => (Store.profileCache && Store.profileCache.timezone) || Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Lagos';
const todayISO = () => new Intl.DateTimeFormat('en-CA', { timeZone: TZ(), year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

const Local = {
  k: k => 'da:' + k,
  get(k, d) { try { const v = JSON.parse(localStorage.getItem(this.k(k))); return v ?? d } catch { return d } },
  set(k, v) { try { localStorage.setItem(this.k(k), JSON.stringify(v)) } catch {} }
};

const sb = (window.DA_CONFIG && DA_CONFIG.SUPABASE_URL && !DA_CONFIG.SUPABASE_URL.includes('YOUR-') && window.supabase)
  ? window.supabase.createClient(DA_CONFIG.SUPABASE_URL, DA_CONFIG.SUPABASE_ANON_KEY) : null;

const Store = {
  online: !!sb, user: null, guest: false, profileCache: null,
  get remote() { return !!(sb && this.user && !this.guest) },

  // ---------- auth ----------
  async init() { if (!sb) return null; const { data } = await sb.auth.getSession(); this.user = data.session ? data.session.user : null; return this.user },
  onAuth(cb) { if (sb) sb.auth.onAuthStateChange((ev, s) => { this.user = s ? s.user : null; cb(ev, this.user) }) },
  async signUp(email, password, full_name) { const r = await sb.auth.signUp({ email, password, options: { data: { full_name }, emailRedirectTo: location.origin + location.pathname } }); if (r.error) throw r.error; return r.data },
  async signIn(email, password) { const r = await sb.auth.signInWithPassword({ email, password }); if (r.error) throw r.error; return r.data },
  async google() { const r = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } }); if (r.error) throw r.error },
  async resetPassword(email) { const r = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname + '#new-password' }); if (r.error) throw r.error },
  async newPassword(password) { const r = await sb.auth.updateUser({ password }); if (r.error) throw r.error },
  async signOut() { if (sb) await sb.auth.signOut(); this.user = null; this.guest = false; this.profileCache = null },
  startGuest() { this.guest = true },

  // ---------- helpers ----------
  async q(p) { const r = await p; if (r.error) throw r.error; return r.data },
  uid() { return this.user.id },

  // ---------- profile ----------
  async profile() {
    if (!this.remote) return (this.profileCache = Local.get('profile', { full_name: '', level: null, objectives: [], accent: 'British', daily_minutes: 15, onboarded: false, kids_stars: 0, timezone: TZ() }));
    const d = await this.q(sb.from('profiles').select('*').eq('id', this.uid()).maybeSingle());
    return (this.profileCache = d || { id: this.uid(), full_name: '', objectives: [], accent: 'British', daily_minutes: 15, onboarded: false, kids_stars: 0 });
  },
  async saveProfile(p) {
    const row = { full_name: p.full_name, country: p.country, level: p.level, objectives: p.objectives, accent: p.accent, daily_minutes: p.daily_minutes, timezone: p.timezone, onboarded: true };
    if (!this.remote) { this.profileCache = { ...Local.get('profile', {}), ...row }; Local.set('profile', this.profileCache); return }
    await this.q(sb.from('profiles').upsert({ id: this.uid(), ...row }));
    this.profileCache = { ...this.profileCache, ...row };
  },
  async setKidsStars(n) {
    this.profileCache.kids_stars = n;
    if (!this.remote) { Local.set('profile', this.profileCache); return }
    await this.q(sb.from('profiles').update({ kids_stars: n }).eq('id', this.uid()));
  },

  // ---------- words ----------
  async saved() { if (!this.remote) return Local.get('saved', []); return this.q(sb.from('saved_words').select('word,kind,saved_at').order('saved_at', { ascending: false })) },
  async saveWord(word, kind = 'word') {
    if (!this.remote) { const s = Local.get('saved', []).filter(x => x.word !== word); s.unshift({ word, kind, saved_at: new Date().toISOString() }); Local.set('saved', s); return }
    await this.q(sb.from('saved_words').upsert({ user_id: this.uid(), word, kind }));
  },
  async removeWord(word) { if (!this.remote) { Local.set('saved', Local.get('saved', []).filter(x => x.word !== word)); return } await this.q(sb.from('saved_words').delete().eq('word', word)) },
  async seen(word) {
    if (!this.remote) { const s = Local.get('seen', {}); if (!s[word]) { s[word] = todayISO(); Local.set('seen', s) } return }
    await this.q(sb.from('words_seen').upsert({ user_id: this.uid(), word, seen_on: todayISO() }, { onConflict: 'user_id,word', ignoreDuplicates: true }));
  },
  async seenList() { if (!this.remote) return Object.entries(Local.get('seen', {})).map(([word, seen_on]) => ({ word, seen_on })); return this.q(sb.from('words_seen').select('word,seen_on').order('seen_on', { ascending: false }).limit(1000)) },

  // ---------- attempts ----------
  async addQuiz(score, total) { if (!this.remote) { const a = Local.get('quiz', []); a.unshift({ score, total, created_at: new Date().toISOString() }); Local.set('quiz', a.slice(0, 200)); return } await this.q(sb.from('quiz_attempts').insert({ user_id: this.uid(), score, total })) },
  async quizzes() { if (!this.remote) return Local.get('quiz', []); return this.q(sb.from('quiz_attempts').select('score,total,created_at').order('created_at', { ascending: false }).limit(200)) },
  async addPron(target, transcript, matched) { if (!this.remote) { const a = Local.get('pron', []); a.unshift({ target, transcript, matched, created_at: new Date().toISOString() }); Local.set('pron', a.slice(0, 300)); return } await this.q(sb.from('pronunciation_attempts').insert({ user_id: this.uid(), target, transcript, matched })) },
  async prons() { if (!this.remote) return Local.get('pron', []); return this.q(sb.from('pronunciation_attempts').select('target,transcript,matched,created_at').order('created_at', { ascending: false }).limit(300)) },
  async addSpeak(rec, blob) {
    let audio_path = null;
    if (this.remote && blob) {
      const ext = (blob.type.split('/')[1] || 'webm').split(';')[0];
      audio_path = `${this.uid()}/${Date.now()}.${ext}`;
      const up = await sb.storage.from('recordings').upload(audio_path, blob, { contentType: blob.type.split(';')[0] });
      if (up.error) audio_path = null;
    }
    const row = { topic: rec.topic, duration_s: rec.duration_s, transcript: rec.transcript, words: rec.words, fillers: rec.fillers, wpm: rec.wpm, feedback: rec.feedback, audio_path };
    if (!this.remote) { const a = Local.get('speak', []); a.unshift({ ...row, created_at: new Date().toISOString() }); Local.set('speak', a.slice(0, 100)); return }
    await this.q(sb.from('speaking_attempts').insert({ user_id: this.uid(), ...row }));
  },
  async speaks() { if (!this.remote) return Local.get('speak', []); return this.q(sb.from('speaking_attempts').select('id,topic,duration_s,transcript,words,fillers,wpm,feedback,audio_path,created_at').order('created_at', { ascending: false }).limit(100)) },
  async audioUrl(path) { if (!this.remote || !path) return null; const r = await sb.storage.from('recordings').createSignedUrl(path, 3600); return r.error ? null : r.data.signedUrl },

  // ---------- course ----------
  async course() {
    if (!this.remote) return Local.get('course', {});
    const rows = await this.q(sb.from('course_progress').select('day,done,reflection'));
    return Object.fromEntries(rows.map(r => [r.day, { done: r.done, reflection: r.reflection || '' }]));
  },
  async setCourse(day, v) {
    if (!this.remote) { const c = Local.get('course', {}); c[day] = { ...(c[day] || {}), ...v }; Local.set('course', c); return }
    await this.q(sb.from('course_progress').upsert({ user_id: this.uid(), day, done: !!v.done, reflection: v.reflection || '', updated_at: new Date().toISOString() }));
  },

  // ---------- points, streaks, badges ----------
  async addXP(points) {
    const day = todayISO();
    if (!this.remote) { const a = Local.get('activity', {}); a[day] = (a[day] || 0) + points; Local.set('activity', a); return }
    await this.q(sb.rpc('add_xp', { points, on_day: day }));
  },
  async activity() {
    if (!this.remote) return Object.entries(Local.get('activity', {})).map(([day, xp]) => ({ day, xp }));
    return this.q(sb.from('activity').select('day,xp').order('day', { ascending: false }).limit(400));
  },
  async badges() { if (!this.remote) return Local.get('badges', []); return this.q(sb.from('user_achievements').select('code,earned_at')) },
  async grant(code) {
    if (!this.remote) { const b = Local.get('badges', []); if (!b.some(x => x.code === code)) { b.push({ code, earned_at: new Date().toISOString() }); Local.set('badges', b) } return }
    await this.q(sb.from('user_achievements').upsert({ user_id: this.uid(), code }, { onConflict: 'user_id,code', ignoreDuplicates: true }));
  }
};
