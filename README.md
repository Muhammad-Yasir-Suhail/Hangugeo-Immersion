# Hangugeo Immersion

A self-contained Korean learning system that takes you from your first Hangul letter to TOPIK 6. It combines an Anki-style spaced-repetition engine, premade decks, a drama/YouTube immersion player, a learner's dictionary that understands conjugated forms, a pronunciation coach, and practice for reading, listening, speaking and writing. Romanization (as pronounced) can appear over every word while you need it.

<!-- top -->
<p align="center"><img src="docs/screenshots/01-welcome.jpg" alt="Hangugeo Immersion home page" width="860"></p>

<p align="center"><b><a href="https://hangugeo-immersion.vercel.app">🌐 Open the website</a></b> &nbsp;·&nbsp; <b><a href="dist/HangugeoImmersion.apk">⬇ Download the Android app (APK)</a></b> &nbsp;·&nbsp; <a href="#running-it">Run the website</a> &nbsp;·&nbsp; <a href="#whats-inside">All features</a></p>

## Highlights

- **From your first letter to TOPIK 6:** about 36,000 premade flashcards (Hangul, 9,900 TOPIK words, 1,221 Hanja, 155 grammar points, listening and shadowing) on an FSRS spaced-repetition engine that replaces Anki.
- **K-dramas, variety shows and all of YouTube** with tappable subtitles: romanization over every word, an English line under it, and a dictionary that understands conjugated forms.
- **14 real-life situations** (café, market, KTX, doctor…) with phrases, a model conversation, a speaking step and a roleplay.
- **Speaking:** shadowing with a score and a Pronunciation Coach that shows the sound changes (한국어 → [한구거]) and checks your recording.
- **Type Korean without a Korean keyboard**, games, streaks, XP and a weekly league, with Yeowu the fox as your guide.
- **A word widget for Android** that shows a new Korean word every time you unlock your phone.
- **Every video has subtitles.** The app uses the channel's Korean subtitles, YouTube's automatic ones, or YouTube's auto-translation into Korean, and hides videos that have no subtitles at all.
- **No account and no sign-in.** YouTube plays through youtube-nocookie.com and the app sends no cookies. Your progress stays on your own device.
- **Free, and works offline** (except YouTube and the optional AI features).

## Screenshots

| | |
|---|---|
| <img src="docs/screenshots/02-home.jpg" alt="Home: your daily goal, quests and league"><br>**Home: your daily goal, quests and league** | <img src="docs/screenshots/04-course.jpg" alt="The course: short lessons in order"><br>**The course: short lessons in order** |
| <img src="docs/screenshots/06-situation.jpg" alt="Real-life situations with audio"><br>**Real-life situations with audio** | <img src="docs/screenshots/14-video-subtitles.jpg" alt="Korean YouTube with tappable subtitles (romanization as it is pronounced)"><br>**Korean YouTube with tappable subtitles (romanization as it is pronounced)** |
| <img src="docs/screenshots/07-script.jpg" alt="Hangul"><br>**Hangul** | <img src="docs/screenshots/08-characters.jpg" alt="Hanja by level"><br>**Hanja by level** |
| <img src="docs/screenshots/09-grammar.jpg" alt="Grammar with examples"><br>**Grammar with examples** | <img src="docs/screenshots/10-flashcards.jpg" alt="Flashcard decks (FSRS spaced repetition)"><br>**Flashcard decks (FSRS spaced repetition)** |
| <img src="docs/screenshots/11-games.jpg" alt="Games"><br>**Games** | <img src="docs/screenshots/12-speaking.jpg" alt="Speaking and shadowing"><br>**Speaking and shadowing** |

**On a phone** (the same app, also as the Android APK):

<p align="center"><img src="docs/screenshots/20-phone-home.jpg" alt="Home on a phone" width="200"> <img src="docs/screenshots/21-phone-situation.jpg" alt="A situation on a phone" width="200"> <img src="docs/screenshots/22-phone-video.jpg" alt="A video with subtitles on a phone" width="200"> <img src="docs/screenshots/23-phone-flashcards.jpg" alt="Flashcards on a phone" width="200"></p>

<sub>Video thumbnails and frames are blurred in these screenshots; they belong to their channels.</sub>
<!-- /top -->

## Running it

**Hosted version:** https://hangugeo-immersion.vercel.app works in any browser with nothing to install. On the hosted site YouTube doesn't let the app read subtitles, so videos show YouTube's own captions in the player; tappable subtitles need the Android app or the version below that runs on your computer.

Requires [Node.js](https://nodejs.org) (any recent version). No install step and no internet needed after setup (except for YouTube and AI).

- **Windows:** double-click `start.bat`
- **Any OS:** `node tools/serve.mjs 8654` then open http://localhost:8654

The first visit shows a short introduction and a two-minute setup (your goal, level and daily goal). After that the app builds your decks (about 36,000 cards), which takes 10–30 seconds.

Use **Chrome or Edge**. They give the best Korean text-to-speech, and their speech recognition (ko-KR) is used for the speaking exercises and the Pronunciation Coach.

**Typing Korean:** no Korean keyboard needed. Answer boxes turn English keys into Hangul on the standard 2-set (두벌식) layout: `dkssudgktpdy` → 안녕하세요, Shift for ㄲ ㄸ ㅃ ㅆ ㅉ ㅒ ㅖ. Turn it off in Settings if you use a Korean keyboard.

## Android app

`dist/HangugeoImmersion.apk` is the whole app for Android 8 or newer, working offline. It installs next to the Japanese and Chinese apps (its own package, `com.hangugeo.immersion`) and adds a **Korean word widget**.

**Installing:** copy the APK to your phone and open it. Android will ask you to allow installing apps from that source (for example from Files or Chrome). The first launch builds the decks, which takes about a minute.

**If the phone blocks the APK** (Samsung *Auto Blocker*, or Google Play Protect saying it is from an unknown developer): those protections only allow apps from Google Play or the Galaxy Store, so a downloaded APK can't get past them. Install the website as an app instead. Open https://hangugeo-immersion.vercel.app in Chrome on the phone and tap **📲 Install app** (or Chrome menu ⋮ → *Add to Home screen* → *Install*). It gets its own icon, opens full-screen and works offline. On iPhone, use Safari: Share → *Add to Home Screen*. If you still want the APK, the phone's owner can turn Auto Blocker off for a moment in *Settings → Security and privacy → Auto Blocker*, install it, then turn it back on.

**Word widget:** long-press the home screen → Widgets → Hangugeo Immersion → **Korean word card**. You can also open the app's Settings → *Word widget & lock screen*.

- Choose the level: TOPIK 1–6. Words come in order of frequency, and the widget remembers where you are.
- It shows the word, its romanization, the Hanja it comes from (when there is one), its meaning and a short example sentence with its translation.
- 🔊 speaks the word and the sentence. ▶| moves to the next one. Tapping the word opens it in the app's dictionary.
- **Next word every time you unlock** (on by default), a lock-screen card with 🔊 Listen and Next, and optionally the word drawn as your lock-screen wallpaper.
- For the voice, the phone needs a Korean text-to-speech voice: Settings → System → Languages → Text-to-speech → Speech Services by Google → install Korean.

**Differences from the desktop version:** voice uses Android's text-to-speech; speech recognition uses the phone's recogniser; backups are saved through Android's "Save as" screen; YouTube's own Korean captions are read when the video plays and turned into tappable subtitles; AI requests go straight from the phone (a model on your PC works through its network address, e.g. `http://192.168.1.20:11434/v1`).

**Building the APK** (Windows):

```
powershell -ExecutionPolicy Bypass -File android\build-apk.ps1
```

- **Requirements:** JDK 17 (in `%USERPROFILE%\.jdks`), the Android SDK (platform 34 and build-tools 34) and Gradle 8.7 (in `%USERPROFILE%\.gradle-dist`).
- **What the script does:** it regenerates the widget data (`tools/build-widget-data.mjs`), copies the web app into the APK, and signs it with the key in `android/keystore/`.
- **The signing key:** created the first time the script runs. Back it up and keep it private: updates installed over the app must be signed with the same key.

## What's inside

| Area | Features |
|---|---|
| **SRS (Anki replacement)** | FSRS-5 scheduler, decks and subdecks, deck option presets, custom study, filtered decks, card browser with Anki search syntax, editable note types (cloze, type-in, romanization and TTS filters), images, flags, suspend, bury, undo, CSV import/export, backup/restore, statistics |
| **Premade decks** | Hangul (letters, 168 basic syllables, tense and batchim syllables: reading + listen-and-type); 9,900 TOPIK-graded words (recognition, listening, production); 1,221 Hanja from TOPIK 3 (meaning/sound + handwriting); 155 grammar points; listening and shadowing sentences. New cards arrive in curriculum order. |
| **Hangul** | Syllable chart (19 consonants × 12 vowels) with sound, letter guide, block builder, final consonants (batchim), sound-change rules with a "try any word" box, letter quiz, ㄱ/ㄲ/ㅋ drill, listen-and-type, keyboard guide |
| **Hanja** | Explorer by TOPIK level (3–6), stroke animation, components and origin, Korean sound, words that use it, example sentences, handwriting practice |
| **Vocabulary / Grammar** | TOPIK lists with status, Hanja, spoken form and quizzes; grammar reference TOPIK 1–6 with explanations and audio examples |
| **Reading** | Graded passages TOPIK 1–6 with questions, a reader for any pasted text or .txt/.srt file, read-aloud, unknown-word highlighting |
| **Listening** | Dictation in Hangul, comprehension, minimal pairs (plain/tense/aspirated, ㅓ/ㅗ, ㅡ/ㅜ, final consonants), speed control |
| **Speaking** | Shadowing with recording and a score, conversation prompts with model answers, Korean pronunciation guide |
| **Pronunciation Coach** | Shows how every word is really said with the sound-change rules (한국어 → [한구거]), checks your recording letter by letter with mouth-placement tips, measures the starting pitch of plain vs tense vs aspirated words (불 · 뿔 · 풀), checks the rising or falling end of statements and questions, and compares your melody with native clips you mined. |
| **Writing** | Spelling (listen → write the word, with the words whose spelling differs from their sound coming up more), translation drills, journal with romanization preview, Hanja handwriting |
| **Dramas & Video** | Live feeds of Korean dramas, cartoons, variety shows (예능), travel, K-pop and learner videos (easy / medium / hard), Shorts, and a full **Korean YouTube** section. YouTube's Korean captions become lyric-style subtitles: romanization above each word, the word with its particles, a short meaning below, and the English line. Click any word to look it up. |
| **Subtitle player** | Local video/audio or YouTube with your own Korean subtitles (.srt/.ass/.vtt), blur/hide modes, auto-pause, line loop, sentence mining with screenshot and audio |
| **Dictionary** | 한국어기초사전 / KRDict (50,023 entries) with English translations and the Korean definition: search in Hangul (any conjugated form: 갔어요 finds 가다), English, romanization or Hanja, sentence breakdown, Hanja panel, example sentences |
| **TOPIK tests** | Mock tests in the TOPIK I (levels 1–2: listening, reading) and TOPIK II (levels 3–6: listening, writing, reading) format, scored out of 200 / 300 with the real level cut-offs, and practice per section (word meaning, blanks, particles, grammar, reading, listening) |
| **Real-life situations** | 14 everyday scenes (greetings, introductions, café, restaurant, market, shopping, directions, KTX, hotel, doctor, plans, work, phone, small talk) with key phrases, a model conversation, a quiz, a speaking step and a roleplay |
| **Games** | Match pairs, Ear training, Particle pop (real sentences with a missing 은/는, 이/가, 을/를, 에/에서…) and Word rush (meanings, or Hanja sounds from TOPIK 3), for every TOPIK level. Mistakes feed Weak Spots. |
| **Streaks, XP & league** | XP, levels, daily goal ring, streak with freezes, daily quests, badges and a weekly league against your own past weeks |
| **Progress & Weak Spots** | Every missed word, grammar point and Hanja is tracked, pulled back into reviews and collected in the `⚠ Weak Spots` deck. Readiness score per TOPIK level. |
| **My Material** | Paste text or upload .txt, .pdf, .eml, .srt, .vtt, .html or .md. Extracts TOPIK vocabulary and grammar, breaks down sentences and builds drills; with AI also summaries, translations and a roleplay. |
| **Simulators** | Voice roleplays in Korean: job interview, visa interview, university admission interview, clinic visit, business pitch, TOPIK-speaking/OPI-style test, or one built from your own material. The examiner interrupts, reacts to silence, and grades fillers and pace (syllables per minute). |
| **Look & feel** | Card-based design with Yeowu the fox as a guide, light and dark mode, a bottom tab bar on phones. Settings for romanization (always, hide over known words, on hover, never) and for the English-keys-to-Hangul typing. |

**AI features (optional):** choose any AI under **Settings → AI**: Anthropic (Claude), OpenAI, Google Gemini, OpenRouter, Groq, DeepSeek, Mistral, or a local model (Ollama, LM Studio, any OpenAI-compatible server). Everything else works without it. Keys are stored only in your browser and sent only to the provider you choose.

## Your data

Everything is stored in your browser (IndexedDB) on this computer. Use **Settings → Export backup** regularly, since clearing browser data erases your progress.

## Rebuilding the data (optional)

The `data/` folder is already built. To refresh it from the upstream sources:

```
node tools/fetch-data.mjs
python tools/fetch-tatoeba.py
node tools/parse-krdict.mjs
node --max-old-space-size=6000 tools/build-data.mjs
```

`tools/test-tok.mjs` prints how the tokenizer splits a set of sample sentences (stem + particles and endings, dictionary form, meaning).

## Limitations

- **Levels:** KRDict grades words as 초급 / 중급 / 고급 (beginner / intermediate / advanced). This app splits each grade into two TOPIK levels by how often the word appears in example sentences, so TOPIK 1–6 here are estimates, not an official list. Mock tests are a practice approximation, not official papers.
- **Tokenizer:** splits Korean words into stem + particles and endings with rules and the dictionary. It handles common irregular verbs (듣다 → 들어요, 모르다 → 몰라요, 살다 → 사세요) but can mis-split rare forms, names and slang.
- **Romanization and sound changes:** follow the Revised Romanization of the pronounced form; a few words with irregular pronunciation (some tensed compounds, ㄴ-insertion) may be shown slightly off.
- **Hanja meanings:** come from Chinese character data, so a few meanings follow Chinese rather than Korean usage.
- **Speech recognition:** uses the browser's online service (Chrome/Edge only). The Pronunciation Coach measures pitch from your recording; it cannot see your mouth, so mouth placement is given as tips.
- **YouTube:** live feeds need the local server (`start.bat`) or the Android app. When a video has no Korean subtitles, YouTube's auto-translation is used; videos with no subtitles in any language are hidden. Auto-translation can be refused for a while when YouTube or Google are busy, and the app then tries again by itself.
- **Text-to-speech:** quality depends on the Korean voices installed in your system or browser.

## Licences of bundled data

- Dictionary, word list and many example sentences: 한국어기초사전 (Korean Basic Dictionary, KRDict) and its English translations, National Institute of Korean Language, CC BY-SA 2.0 KR. KRDict pictures and audio are not included.
- Example sentences: Tatoeba, CC BY 2.0 FR
- Hanja data and stroke order: Make Me a Hanzi and Hanzi Writer data, Arphic Public License
- pdf.js: Apache 2.0
- Anthropic TypeScript SDK: MIT

The Hangul lessons, romanization and sound-change rules, tokenizer, grammar explanations, reading passages, scenes and prompts are original to this project.
