# Daily Articulation

**Speak Clearly. Confidently. Every Day!**

A friendly English speaking-improvement app with Artie, the purple car mascot.

## What's in it

- **Accounts:** sign up with email and password or Google, email confirmation, password reset, a profile you can edit, and an "Try it first" mode that saves on the device only.
- **Home:** greeting, today's plan, word, expression, pronunciation challenge, grammar tip, speaking topic and a weekly points chart.
- **Learn:** Word of the Day (60+ words, same word for everyone each day) with IPA, meaning, examples, synonyms, antonyms, a common mistake, listen and listen-slowly, a say-it check, favourites and a quick quiz. Also the Expression of the Day, a grammar tip and a searchable vocabulary library.
- **Speak:** a Pronunciation Studio (today's word, minimal pairs, word stress, sentences or your own text, with British or American voice, record and replay, and highlighted words that weren't picked up) and a Daily Speaking Challenge (60 topics; 30 seconds to 5 minutes; recording; transcript; filler, repeat, pace, vocabulary and structure checks; history with replay).
- **Practice:** 10-question quizzes (meaning, fill the gap, synonyms, opposites, spelling) with explanations and history.
- **Course:** the 21-day articulation course, with reflections saved. It repeats at an advanced level after day 21.
- **Kids mode:** big pictures, tap to hear, say it back, find-the-picture game and stars.
- **Progress:** streak, points, 7-day and 4-week charts, badges, and what needs attention.

The pronunciation feedback checks which words the browser's speech recognition picked up. It does **not** score accent or exact sounds. Speech recognition works best in Chrome (Android, Windows, Mac).

## Setting it up (no coding needed)

### 1. Supabase (logins and data), free
1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor**, choose **New query**, paste everything in `supabase/schema.sql`, and press **Run**.
3. Open **Project Settings → API**. Copy the **Project URL** and the **anon public** key into `js/config.js`. Never use the `service_role` key here.
4. Open **Authentication → URL Configuration**. Set **Site URL** to your live address, for example `https://daily-articulation.pages.dev`, and add the same address under **Redirect URLs**.
5. (Optional) For Google login: in **Authentication → Providers → Google**, switch it on and follow Supabase's guide to paste a Google Client ID and secret.

### 2. Cloudflare Pages (the website), free
1. Sign up at [dash.cloudflare.com](https://dash.cloudflare.com).
2. Go to **Workers & Pages → Create → Pages → Connect to Git** and pick this GitHub repository.
3. Framework preset: **None**. Build command: leave empty. Build output directory: `/`.
4. Press **Save and Deploy**. Every change pushed to GitHub publishes automatically.

## Files

- `index.html`, `css/style.css`: the app's pages and look
- `js/app.js`: everything the app does
- `js/store.js`: saving to Supabase, or to the device in "try it first" mode
- `js/words.js`, `js/course.js`: words, expressions, topics, grammar tips and the 21-day course
- `supabase/schema.sql`: database tables and privacy rules (each person can only see their own data)

## Next phases
AI speaking coach, grammar correction tool, listening centre, public speaking academy, debate corner, interview simulator, subscriptions (Paystack), schools and an admin dashboard.
