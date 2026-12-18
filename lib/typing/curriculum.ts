import type { LessonDef } from './types';

export const CURRICULUM_LESSONS: LessonDef[] = [
  // Phase 1: Home Row Foundations (TypingClub Typing Jungle progression)
  {
    id: 'p1-fj-anchors',
    phase: 1,
    phaseTitle: 'Phase 1 · Home Row Foundations',
    title: '01. F & J Index Anchors',
    subtitle: 'Rest your left index finger on F and right index finger on J using the tactile bumps. Never look down.',
    focusKeys: ['f', 'j', ' '],
    targetWpm: 20,
    targetAccuracy: 95,
    text: 'fff jjj fff jjj fjf jfj ff jj fj jf fff jjj fjfj jfjf ffjj jjff fjf jfj fff jjj fj jf ff jj fjfj',
  },
  {
    id: 'p1-dk-middle',
    phase: 1,
    phaseTitle: 'Phase 1 · Home Row Foundations',
    title: '02. D & K Middle Fingers',
    subtitle: 'Place left middle on D and right middle on K while keeping index fingers grounded on F and J.',
    focusKeys: ['d', 'k', 'f', 'j'],
    targetWpm: 22,
    targetAccuracy: 95,
    text: 'ddd kkk ddd kkk dfd kjk fdk jkd dfjk kjfd ddkk fjdk dkfj fdfd jkjk dkf jdf kfd djk fdk jdf',
  },
  {
    id: 'p1-sl-ring',
    phase: 1,
    phaseTitle: 'Phase 1 · Home Row Foundations',
    title: '03. S & L Ring Fingers',
    subtitle: 'Train independent ring finger strokes on S (left) and L (right) without lifting your other fingers.',
    focusKeys: ['s', 'l', 'd', 'k', 'f', 'j'],
    targetWpm: 24,
    targetAccuracy: 95,
    text: 'sss lll sss lll sds lkl sfj lkd sldk fjsl sled sold self silk skill slid sleds flasks falls dolls',
  },
  {
    id: 'p1-a-semi-pinky',
    phase: 1,
    phaseTitle: 'Phase 1 · Home Row Foundations',
    title: '04. A & ; Pinky Anchors',
    subtitle: 'Strengthen outer pinky control on A and semicolon (;) to complete your full 8-key home row base.',
    focusKeys: ['a', ';', 's', 'd', 'f', 'j', 'k', 'l'],
    targetWpm: 25,
    targetAccuracy: 95,
    text: 'aaa ;;; aaa ;;; asa ;l; asdf jkl; dad; sad; lad; ask; all; fall; flask; salad; asks dad; all falls;',
  },
  {
    id: 'p1-home-row',
    phase: 1,
    phaseTitle: 'Phase 1 · Home Row Foundations',
    title: '05. Full Home Row Words',
    subtitle: 'Flow smoothly across real English words using only your anchored ASDF JKL; fingers.',
    focusKeys: ['a', 's', 'd', 'f', 'j', 'k', 'l', ';'],
    targetWpm: 28,
    targetAccuracy: 95,
    text: 'sad lad fad ask flask fall hall salad asks dad; alas alfalfa lass lads falls asks a salad flask;',
  },
  {
    id: 'p1-index-reach',
    phase: 1,
    phaseTitle: 'Phase 1 · Home Row Foundations',
    title: '06. G & H Center Reach',
    subtitle: 'Extend your index fingers inward to G (left) and H (right), then snap cleanly back to F and J.',
    focusKeys: ['g', 'h', 'f', 'j'],
    targetWpm: 28,
    targetAccuracy: 95,
    text: 'fgf jhj fgf jhj gash hash dash flash glad half hall shall flag glass flags ash dash half glad shall',
  },

  // Phase 2: Top Row Progression
  {
    id: 'p2-ei-vowels',
    phase: 2,
    phaseTitle: 'Phase 2 · Top Row Progression',
    title: '07. E & I Middle Reach',
    subtitle: 'Reach straight up with your middle fingers from D to E and from K to I—two of English’s most common letters.',
    focusKeys: ['e', 'i', 'd', 'k'],
    targetWpm: 30,
    targetAccuracy: 95,
    text: 'ded kik ded kik feed seed side slide hide like life file desk ideal field shield deaf leaf deal sail',
  },
  {
    id: 'p2-ru-index',
    phase: 2,
    phaseTitle: 'Phase 2 · Top Row Progression',
    title: '08. R & U Index Reach',
    subtitle: 'Lift your index fingers smoothly from F to R and from J to U while keeping palms completely still.',
    focusKeys: ['r', 'u', 'f', 'j'],
    targetWpm: 32,
    targetAccuracy: 95,
    text: 'frf juj frf juj fur rule sure rush fire fair figure fresh rider surge guard fluid druid ruler surge',
  },
  {
    id: 'p2-ty-center',
    phase: 2,
    phaseTitle: 'Phase 2 · Top Row Progression',
    title: '09. T & Y Center Top Reach',
    subtitle: 'Diagonal index stretches from F to T and J to Y—return immediately to home row after every strike.',
    focusKeys: ['t', 'y', 'f', 'j'],
    targetWpm: 34,
    targetAccuracy: 95,
    text: 'ftf jyj ftf jyj try stay they that truth style daily story dusty study treaty thirty ready steady',
  },
  {
    id: 'p2-wo-ring',
    phase: 2,
    phaseTitle: 'Phase 2 · Top Row Progression',
    title: '10. W & O Ring Reach',
    subtitle: 'Guide your ring fingers cleanly upward from S to W and from L to O without twisting your wrists.',
    focusKeys: ['w', 'o', 's', 'l'],
    targetWpm: 35,
    targetAccuracy: 95,
    text: 'sws lol sws lol word work slow flow wood glow world tower sword shadow sorrow follow window yellow',
  },
  {
    id: 'p1-top-row',
    phase: 2,
    phaseTitle: 'Phase 2 · Top Row Progression',
    title: '11. Q & P Pinky + Full Top Row',
    subtitle: 'Add outer pinkies Q (from A) and P (from ;) to unlock the entire top and home rows together.',
    focusKeys: ['q', 'p', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o'],
    targetWpm: 36,
    targetAccuracy: 95,
    text: 'aqa ;p; quiet power write type tower route poetry worthy quote equip your upper typewriter wire pure',
  },

  // Phase 3: Bottom Row, Shift & Punctuation
  {
    id: 'p3-c-comma',
    phase: 3,
    phaseTitle: 'Phase 3 · Bottom Row & Capitals',
    title: '12. C & Comma Middle Curl',
    subtitle: 'Curl left middle down to C and right middle down to comma (,) while keeping index anchors steady.',
    focusKeys: ['c', ',', 'd', 'k'],
    targetWpm: 35,
    targetAccuracy: 95,
    text: 'dcd k,k dcd k,k craft, clear, clock, cycle, pace, grace, crisp, local, scale, circle, focus, classic,',
  },
  {
    id: 'p3-vmbn-index',
    phase: 3,
    phaseTitle: 'Phase 3 · Bottom Row & Capitals',
    title: '13. V, B, N & M Index Bottom',
    subtitle: 'Left index covers V and B; right index covers N and M. Keep wrists floating above the desk.',
    focusKeys: ['v', 'b', 'n', 'm', 'f', 'j'],
    targetWpm: 36,
    targetAccuracy: 95,
    text: 'fvf fbf jnj jmj vine beam mind move brave cabin river amber nimble anvil balance vibrant momentum',
  },
  {
    id: 'p1-bottom-row',
    phase: 3,
    phaseTitle: 'Phase 3 · Bottom Row & Capitals',
    title: '14. Z, X, Period & Slash Complete',
    subtitle: 'Finish the entire alphabet with Z (left pinky), X (left ring), period (right ring), and slash (right pinky).',
    focusKeys: ['z', 'x', '.', '/', 'c', 'v', 'b', 'n', 'm'],
    targetWpm: 38,
    targetAccuracy: 95,
    text: 'aza sxs l.l ;/; zinc cave vibe move name calm zone exam next box. climb back, mix exact bronze zen.',
  },
  {
    id: 'p3-left-caps',
    phase: 3,
    phaseTitle: 'Phase 3 · Bottom Row & Capitals',
    title: '15. Left-Hand Capitals (Hold R-Shift)',
    subtitle: 'Hold Right Shift (R-Pinky) while typing left-hand capitals A–G, Q–T, and Z–B.',
    focusKeys: ['Shift', 'A', 'S', 'D', 'F', 'G', 'Q', 'W', 'E', 'R', 'T', 'Z', 'X', 'C', 'V', 'B'],
    targetWpm: 34,
    targetAccuracy: 95,
    text: 'As At Be By Can Do End For Get Qtr Red Set Top Via Wax Zip Able Craft Brave Delta Fast Gear Quest',
  },
  {
    id: 'p3-right-caps',
    phase: 3,
    phaseTitle: 'Phase 3 · Bottom Row & Capitals',
    title: '16. Right-Hand Capitals (Hold L-Shift)',
    subtitle: 'Hold Left Shift (L-Pinky) while typing right-hand capitals H–L, Y–P, and N–M.',
    focusKeys: ['Shift', 'H', 'J', 'K', 'L', 'Y', 'U', 'I', 'O', 'P', 'N', 'M'],
    targetWpm: 34,
    targetAccuracy: 95,
    text: 'Hi In Joy Key Let Map New Out Pay Up Yes Home Jump King Lamp Moon Note Open Peak Unit Yard Mind',
  },
  {
    id: 'p1-capitals',
    phase: 3,
    phaseTitle: 'Phase 3 · Bottom Row & Capitals',
    title: '17. Mixed Capitals & Proper Nouns',
    subtitle: 'Switch seamlessly between Left Shift and Right Shift across sentences, names, and cities.',
    focusKeys: ['Shift', 'A', 'S', 'T', 'M', 'P', 'K', 'L', 'B', '.'],
    targetWpm: 40,
    targetAccuracy: 95,
    text: 'Keep Calm And Type Smoothly. Tokyo, London, Paris, Berlin, Cairo. Brass Keys Click With Precision.',
  },
  {
    id: 'p3-all-caps-case',
    phase: 3,
    phaseTitle: 'Phase 3 · Bottom Row & Capitals',
    title: '18. ALL-CAPS, Acronyms & CamelCase',
    subtitle: 'Alternate Shift hands rapidly for acronyms, technical terms, camelCase, PascalCase, and CONSTANT_CASE.',
    focusKeys: ['Shift', 'H', 'T', 'M', 'L', 'A', 'P', 'I', '_'],
    targetWpm: 38,
    targetAccuracy: 94,
    text: 'HTML CSS API JSON HTTP SQL NASA UNESCO KeyCraft TurboCircuit netWpm maxSpeed MAX_WPM USER_ID DONE',
  },
  {
    id: 'p3-punctuation',
    phase: 3,
    phaseTitle: 'Phase 3 · Bottom Row & Capitals',
    title: '19. Quotes, Colons & Questions',
    subtitle: 'Master dialogue marks, apostrophes, colons, hyphens, and question marks with your right pinky.',
    focusKeys: ["'", '"', '?', '!', ':', '-'],
    targetWpm: 40,
    targetAccuracy: 94,
    text: '"Ready to begin?" she asked. "Yes - it\'s smooth, crisp, and fast!" Note: steady pace beats haste.',
  },

  // Phase 4: Complete Numbers, Symbols & Special Keys (Every non-letter key on the keyboard)
  {
    id: 'p4-left-numbers',
    phase: 4,
    phaseTitle: 'Phase 4 · Numbers, Symbols & Special Keys',
    title: '20. Left-Hand Numbers (1–5)',
    subtitle: 'Anchor left fingers on A S D F and reach straight up: 1 (Pinky), 2 (Ring), 3 (Middle), 4 & 5 (Index).',
    focusKeys: ['1', '2', '3', '4', '5'],
    targetWpm: 30,
    targetAccuracy: 94,
    text: 'a1a s2s d3d f4f f5f 12345 54321 15 24 35 142 531 4215 3145 gate 14 row 25 seat 321 pass 4512',
  },
  {
    id: 'p4-right-numbers',
    phase: 4,
    phaseTitle: 'Phase 4 · Numbers, Symbols & Special Keys',
    title: '21. Right-Hand Numbers (6–0)',
    subtitle: 'Anchor right fingers on J K L ; and reach up: 6 & 7 (Index), 8 (Middle), 9 (Ring), 0 (Pinky).',
    focusKeys: ['6', '7', '8', '9', '0'],
    targetWpm: 30,
    targetAccuracy: 94,
    text: 'j6j j7j k8k l9l ;0; 67890 09876 60 79 86 708 967 8069 7980 room 608 dock 790 code 9860 pin 7069',
  },
  {
    id: 'p4-number-row',
    phase: 4,
    phaseTitle: 'Phase 4 · Numbers, Symbols & Special Keys',
    title: '22. Full Number Row, Dates & Times',
    subtitle: 'Combine all ten digits 0–9 with colons, slashes, hyphens, and decimals in realistic numeric data.',
    focusKeys: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', ':', '/'],
    targetWpm: 34,
    targetAccuracy: 94,
    text: '12345 67890 1928 3746 5012 date 12/16/2026 time 08:45 flight 408-B temp 72.5 score 9850 id 3461-09',
  },
  {
    id: 'p4-left-symbols',
    phase: 4,
    phaseTitle: 'Phase 4 · Numbers, Symbols & Special Keys',
    title: '23. Left Shifted Symbols (! @ # $ %)',
    subtitle: 'Hold Right Shift with your right pinky while left fingers strike ! (1), @ (2), # (3), $ (4), and % (5).',
    focusKeys: ['!', '@', '#', '$', '%'],
    targetWpm: 32,
    targetAccuracy: 94,
    text: '! @ # $ % !@# $% alert! tag #104 save 25% price $49.95 @team #2026 99% fast! $150 @dev #42 !done',
  },
  {
    id: 'p4-right-symbols',
    phase: 4,
    phaseTitle: 'Phase 4 · Numbers, Symbols & Special Keys',
    title: '24. Right Shifted Symbols (^ & * ( ))',
    subtitle: 'Hold Left Shift with your left pinky while right fingers strike ^ (6), & (7), * (8), ( (9), and ) (0).',
    focusKeys: ['^', '&', '*', '(', ')'],
    targetWpm: 32,
    targetAccuracy: 94,
    text: '^ & * ( ) 2^8 (a & b) (4 * 9) = 36 R&D (v2.0) *note* (x^2) & (y^2) (10 * 5) safe & sound (ok)',
  },
  {
    id: 'p4-math-operators',
    phase: 4,
    phaseTitle: 'Phase 4 · Numbers, Symbols & Special Keys',
    title: '25. Math, Hyphens & Underscores (- _ = +)',
    subtitle: 'Train crisp right-pinky reaches for -, _, =, and + across equations and snake_case identifiers.',
    focusKeys: ['-', '_', '=', '+', '*', '/'],
    targetWpm: 34,
    targetAccuracy: 94,
    text: 'a + b = c; x - y = 12; net_wpm = total_chars / 5; max_speed += 10; key_craft-v2 = 48 * 2 - 16;',
  },
  {
    id: 'p4-brackets-angles',
    phase: 4,
    phaseTitle: 'Phase 4 · Numbers, Symbols & Special Keys',
    title: '26. Brackets, Braces & Angles ([ ] { } < >)',
    subtitle: 'Master [ ] and { } with your right pinky plus < > with right middle & ring for code, tags, and arrays.',
    focusKeys: ['[', ']', '{', '}', '<', '>'],
    targetWpm: 34,
    targetAccuracy: 94,
    text: '[0, 1, 2] { id: 7 } <div class="box"> list[i] > 0 && arr[k] < 99 { ok: [true] } <tag>data</tag>',
  },
  {
    id: 'p4-terminal-keys',
    phase: 4,
    phaseTitle: 'Phase 4 · Numbers, Symbols & Special Keys',
    title: '27. Terminal & Shell Keys (` ~ \\ | /)',
    subtitle: 'Conquer outer corner reaches: backtick (`) & tilde (~) with left pinky, backslash (\\) & pipe (|) with right pinky.',
    focusKeys: ['`', '~', '\\', '|', '/'],
    targetWpm: 32,
    targetAccuracy: 93,
    text: 'cd ~/app | grep `key` C:\\docs\\notes.txt a || b ~/bin/run | sort `echo ~` path\\to\\file | wc -l',
  },
  {
    id: 'p4-enter-tab',
    phase: 4,
    phaseTitle: 'Phase 4 · Numbers, Symbols & Special Keys',
    title: '28. Enter & Tab Indentation Flow',
    subtitle: 'Press Tab (left pinky) to indent blocks and Enter (right pinky) for line breaks without shifting hands.',
    focusKeys: ['Tab', 'Enter', '{', '}', ';'],
    targetWpm: 34,
    targetAccuracy: 94,
    text: 'function run() {\n\tconst rate = 98;\n\treturn rate + 2;\n}\nrun();',
  },
  {
    id: 'p1-numbers-symbols',
    phase: 4,
    phaseTitle: 'Phase 4 · Numbers, Symbols & Special Keys',
    title: '29. Finance, Emails & Web URLs',
    subtitle: 'Combine digits and symbols across real URLs, query strings, emails, percentages, and invoices.',
    focusKeys: ['$', '%', '#', '@', '&', '?', '=', ':', '/'],
    targetWpm: 36,
    targetAccuracy: 94,
    text: 'Order #4829 ($42.50 + 8% tax) -> https://keycraft.io/track?id=4829&ok=1 | ops@keycraft.io (10:35)',
  },
  {
    id: 'p4-passwords-forms',
    phase: 4,
    phaseTitle: 'Phase 4 · Numbers, Symbols & Special Keys',
    title: '30. Addresses, Passwords & Forms',
    subtitle: 'Mix capitals, numbers, hyphens, and symbols like real-world sign-up forms, shipping labels, and passphrases.',
    focusKeys: ['Shift', '#', '!', '@', '$', '-'],
    targetWpm: 36,
    targetAccuracy: 94,
    text: '742 Oak Ave, Apt #4B, Austin TX 78701 | Ref: INV-2026-88 | Pass: Kx#9mP!2 | Tel: (512) 555-0194',
  },

  // Phase 5: Keybr Adaptive & N-Gram Speed Science
  {
    id: 'p2-adaptive-weak',
    phase: 5,
    phaseTitle: 'Phase 5 · Keybr Adaptive & N-Grams',
    title: '31. Keybr Adaptive Weak-Key Forge',
    subtitle: 'Dynamically generates pronounceable phonetic patterns densely packed with your slowest and most-missed keys.',
    focusKeys: ['e', 't', 'a', 'o', 'i', 'n', 's', 'r'],
    targetWpm: 44,
    targetAccuracy: 96,
    isAdaptive: true,
    text: 'Adaptive drill initializes from your live key telemetry.',
  },
  {
    id: 'p2-phonetic-flow',
    phase: 5,
    phaseTitle: 'Phase 5 · Keybr Adaptive & N-Grams',
    title: '32. Phonotactic Pseudo-Words',
    subtitle: 'Pronounceable non-dictionary clusters force pure subconscious muscle memory instead of visual guessing.',
    focusKeys: ['r', 'n', 'l', 'c', 'p', 'v', 'b', 'k'],
    targetWpm: 46,
    targetAccuracy: 96,
    text: 'toren calip vendar solin brakt pelor mavin krestle dornic talen provel sarnic bentor claven miral',
  },
  {
    id: 'p3-bigrams',
    phase: 5,
    phaseTitle: 'Phase 5 · Keybr Adaptive & N-Grams',
    title: '33. Top 20 English Bigrams',
    subtitle: 'Roll adjacent pairs like th, he, in, er, an, re, on, at as single fluid motions.',
    focusKeys: ['t', 'h', 'e', 'i', 'n', 'r', 'a', 'o'],
    targetWpm: 52,
    targetAccuracy: 96,
    text: 'the there then their they her here where in into inner ring er over under an and hand land re read on one at that',
  },
  {
    id: 'p3-trigrams',
    phase: 5,
    phaseTitle: 'Phase 5 · Keybr Adaptive & N-Grams',
    title: '34. High-Frequency Trigrams & 4-Grams',
    subtitle: 'Chunk multi-letter sequences (the, and, ing, tion, ment, with) to smash through the 60 WPM plateau.',
    focusKeys: ['i', 'n', 'g', 't', 'o', 'm', 'e', 'w'],
    targetWpm: 58,
    targetAccuracy: 96,
    text: 'thinking running crafting action motion station nation moment precision creation formation movement within together',
  },

  // Phase 6: Real-World Code & Literature Stamina
  {
    id: 'p6-mirror-keys',
    phase: 6,
    phaseTitle: 'Phase 6 · Code & Speed Mastery',
    title: '35. Mirror & Twin Keys (b/d, p/q, m/n)',
    subtitle: 'Eliminate common left/right finger reversals between b/d, p/q, m/n, i/e, and u/y at full rhythm.',
    focusKeys: ['b', 'd', 'p', 'q', 'm', 'n'],
    targetWpm: 46,
    targetAccuracy: 96,
    text: 'bad dad bed dub bid dim pod quad piqued mind mend main name been deem pump jump queen blend pond',
  },
  {
    id: 'p6-speed-bursts',
    phase: 6,
    phaseTitle: 'Phase 6 · Code & Speed Mastery',
    title: '36. Speed Bursts (Capitals + Numbers)',
    subtitle: 'Push rapid transitions between uppercase initials, lowercase words, dates, and symbols without pausing.',
    focusKeys: ['Shift', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
    targetWpm: 54,
    targetAccuracy: 95,
    text: 'Sprint #12 hit 78 WPM on Dec 18, 2026! Next Goal: 90 WPM with 97% Accuracy across Q1-Q4 Logs.',
  },
  {
    id: 'p4-code-ts',
    phase: 6,
    phaseTitle: 'Phase 6 · Code & Speed Mastery',
    title: '37. TypeScript, JSON & Multi-Line Code',
    subtitle: 'Flow through braces, arrows, Tab indentation, Enter line breaks, types, and math operators at dev speed.',
    focusKeys: ['{', '}', '(', ')', '=', '>', ';', ':', 'Tab', 'Enter'],
    targetWpm: 48,
    targetAccuracy: 95,
    text: 'const calcWpm = (chars: number, ms: number): number => {\n\treturn Math.round((chars / 5) / (ms / 60000));\n};',
  },
  {
    id: 'p4-prose-stamina',
    phase: 6,
    phaseTitle: 'Phase 6 · Code & Speed Mastery',
    title: '38. Editorial Stamina Passage',
    subtitle: 'Sustain smooth rhythm across rich punctuation, hyphens, capitalization, and natural prose.',
    focusKeys: ['.', ',', '"', "'", ';', '-'],
    targetWpm: 68,
    targetAccuracy: 97,
    text: 'Mastery is rarely loud. It arrives in quiet repetitions - each clean keystroke teaching your hands to trust rhythm over haste, until thought flows onto the screen without friction.',
  },
];

export const COMMON_200_WORDS: string[] = [
  'the', 'be', 'of', 'and', 'a', 'to', 'in', 'he', 'have', 'it', 'that', 'for', 'they', 'with',
  'as', 'not', 'on', 'she', 'at', 'by', 'this', 'we', 'you', 'do', 'but', 'from', 'or', 'which',
  'one', 'would', 'all', 'will', 'there', 'say', 'who', 'make', 'when', 'can', 'more', 'if', 'no',
  'man', 'out', 'other', 'so', 'what', 'time', 'up', 'go', 'about', 'than', 'into', 'could',
  'state', 'only', 'new', 'year', 'some', 'take', 'come', 'these', 'know', 'see', 'use', 'get',
  'like', 'then', 'first', 'any', 'work', 'now', 'may', 'such', 'give', 'over', 'think', 'most',
  'even', 'find', 'day', 'also', 'after', 'way', 'many', 'must', 'look', 'before', 'great', 'back',
  'through', 'long', 'where', 'much', 'should', 'well', 'people', 'down', 'own', 'just', 'because',
  'good', 'each', 'those', 'feel', 'seem', 'how', 'high', 'too', 'place', 'little', 'world', 'very',
  'still', 'nation', 'hand', 'old', 'life', 'tell', 'write', 'become', 'here', 'show', 'house',
  'both', 'between', 'need', 'mean', 'call', 'develop', 'under', 'last', 'right', 'move', 'thing',
  'general', 'school', 'never', 'same', 'another', 'begin', 'while', 'number', 'part', 'turn',
  'real', 'leave', 'might', 'want', 'point', 'form', 'off', 'child', 'few', 'small', 'since',
  'against', 'ask', 'late', 'home', 'interest', 'large', 'person', 'end', 'open', 'public',
  'follow', 'during', 'present', 'without', 'again', 'hold', 'govern', 'around', 'possible',
  'head', 'consider', 'word', 'program', 'problem', 'however', 'lead', 'system', 'set', 'order',
  'eye', 'plan', 'run', 'keep', 'face', 'fact', 'group', 'play', 'stand', 'increase', 'early',
  'course', 'change', 'help', 'line', 'craft', 'swift', 'focus', 'steady', 'light', 'spark',
];

export const ADVANCED_WORDS: string[] = [
  'precision', 'cadence', 'momentum', 'velocity', 'articulate', 'equinox', 'labyrinth', 'resonant',
  'kinetic', 'monolith', 'calibrate', 'foundry', 'horizon', 'pendulum', 'symmetry', 'aperture',
  'catalyst', 'meridian', 'synthesis', 'chronicle', 'blueprint', 'trajectory', 'frequency', 'algorithm',
  'ergonomic', 'tactile', 'orchestra', 'architecture', 'threshold', 'harmonic', 'vanguard', 'zenith',
  'telemetry', 'protocol', 'obsidian', 'alchemist', 'solstice', 'paradox', 'spectrum', 'vector',
  'mechanism', 'velocity', 'endurance', 'dexterity', 'cognitive', 'reflexive', 'calibrated', 'cascade',
  'dynamic', 'threshold', 'resonant', 'crystalline', 'manifold', 'velocity', 'sequence', 'momentum',
];

export const ARCADE_SHORT_WORDS: string[] = [
  'arc', 'ash', 'bolt', 'core', 'dart', 'edge', 'flux', 'glow', 'helm', 'iron', 'jade', 'keel',
  'lamp', 'mint', 'node', 'orb', 'peak', 'quip', 'rift', 'star', 'tide', 'unit', 'volt', 'warp',
  'zinc', 'beam', 'coil', 'disk', 'echo', 'fuse', 'grid', 'hull', 'icon', 'jolt', 'knot', 'lens',
  'mask', 'nova', 'onyx', 'puck', 'quad', 'rune', 'sync', 'gear', 'vent', 'wing', 'zero', 'ray',
];

export const ARCADE_MEDIUM_WORDS: string[] = [
  'beacon', 'cipher', 'dynamo', 'ember', 'falcon', 'glider', 'harbor', 'ignite', 'jigsaw', 'kernel',
  'lancer', 'magnet', 'nebula', 'oracle', 'piston', 'quartz', 'raptor', 'shield', 'throne', 'umbra',
  'vortex', 'warden', 'zephyr', 'anchor', 'bridge', 'comet', 'dagger', 'engine', 'forge', 'garnet',
  'hammer', 'impact', 'jacket', 'knight', 'lantern', 'matrix', 'needle', 'output', 'photon', 'quiver',
  'rocket', 'signal', 'turret', 'vector', 'wrench', 'cobalt', 'pulsar', 'striker', 'plasma', 'blazer',
];

export const ARCADE_HEAVY_WORDS: string[] = [
  'dreadnought', 'chronometer', 'constellation', 'equilibrium', 'hyperdrive', 'interstellar',
  'juggernaut', 'kineticism', 'labyrinthine', 'magnetosphere', 'nightwatch', 'observatory',
  'pathfinder', 'quartermaster', 'reconnaissance', 'singularity', 'thunderbolt', 'ultraviolet',
  'vanguardian', 'wavelength', 'accelerant', 'battleship', 'countermeasure', 'fortification',
];

export const DUNGEON_SPELL_WORDS: string[] = [
  'ignite', 'ember', 'tempest', 'aegis', 'radiance', 'shatter', 'vortex', 'eclipse', 'cinder',
  'bastion', 'thunder', 'solstice', 'cataclysm', 'obsidian', 'catalyst', 'kinetic', 'zephyr',
  'nova', 'prism', 'arcana', 'luminous', 'ironclad', 'valkyrie', 'starlight', 'resonant',
  'sunder', 'flare', 'cobalt', 'sanctum', 'phoenix', 'glacier', 'torrent', 'monolith', 'rune',
];

export const DUNGEON_COUNTER_WORDS: string[] = [
  'parry', 'deflect', 'ward', 'block', 'guard', 'evade', 'reflect', 'brace', 'shield', 'counter',
];

export const RACE_PASSAGES: Array<{ title: string; author: string; text: string }> = [
  {
    title: 'Craft of Rhythm',
    author: 'Keycraft Atelier',
    text: 'Speed is never born from frantic motion. When your fingers glide over home row anchors with relaxed shoulders, every word rolls into the next like clockwork gears turning in oil. Keep your eyes two words ahead and let accuracy pull your pace forward.',
  },
  {
    title: 'Night Express',
    author: 'Track Chronicle',
    text: 'Headlights cut through the rain as the brass tachometer climbs past redline. Every clean shift saves a tenth of a second through the hairpin turn, while a single hurried mistake costs momentum down the long straightaway toward the checkered flag.',
  },
  {
    title: 'Mechanical Precision',
    author: 'Workshop Notes',
    text: 'A finely tuned switch rewards deliberate pressure. Before chasing one hundred words per minute, eliminate hesitation on your weakest letters and trim the gap between raw speed and net accuracy. Smoothness today becomes effortless velocity tomorrow.',
  },
  {
    title: 'Voyage of Signals',
    author: 'Maritime Telemetry',
    text: 'Across dark oceans, telegraph operators once sent entire dispatches by ear and muscle memory alone. They discovered that steady cadence beats raw bursts every single time, because clarity under pressure is the truest measure of mastery.',
  },
  {
    title: 'Global Capitals & Code',
    author: 'Shift & Symbol Track',
    text: 'From Tokyo and Paris to New York City, APIs exchange JSON payloads like {"ok": 200, "rate": 98.5%}. Master Left Shift and Right Shift smoothly so capitals, acronyms (HTML, CSS, SQL), and prices ($49.95) never break your lap time!',
  },
];

export const CODE_SNIPPETS: string[] = [
  'const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));',
  'export function netWpm(chars: number, sec: number): number { return sec > 0 ? Math.round((chars / 5) / (sec / 60)) : 0; }',
  'const active = enemies.filter((e) => e.hp > 0).sort((a, b) => b.y - a.y);',
  'interface PlayerState { score: number; streak: number; shields: number; combo: number; }',
  'for (let i = 0; i < pool.length; i += 1) { if (pool[i].life > 0) updateParticle(pool[i], dt); }',
];

export const SYMBOL_DRILL_TOKENS: string[] = [
  '$42.95', '98.5%', 'ops@io', '#2026', '(x+y)', '[0..9]', '{ok:1}', 'a&&b', '~/app',
  'net_wpm', 'v2.4.1', '10:35', 'a!=b', '<div>', 'path/to', 'C:\\bin', '2^8=256',
  'fn(a,b)', 'arr[i]', 'id=482', '100-15', 'x*y/2', 'a||b', '`echo`', '"sync"',
  'user@dev', '$1,250', '45+55', 'k<=99', 'key:val', '3.1415', '!ready', 'a?.b',
];

export const ARCADE_CAPS_WORDS: string[] = [
  'Alpha', 'Beacon', 'Cipher', 'Delta', 'Eclipse', 'Falcon', 'Garnet', 'Harbor',
  'Ignite', 'Jigsaw', 'Kernel', 'London', 'Matrix', 'Nebula', 'Oracle', 'Paris',
  'Quartz', 'Raptor', 'Signal', 'Tokyo', 'Vortex', 'Warden', 'Zephyr', 'API',
  'HTML', 'JSON', 'NASA', 'SYNC', 'WPM', 'KeyCraft', 'StarFall', 'TurboGT',
];

export const ARCADE_CODE_TOKENS: string[] = [
  '#404', 'v2.4', 'a+b', 'fn()', 'id=7', '$49', '98%', 'ops@', 'x!=y', '[0]',
  '{ok}', '2^8', 'a&&b', '~/io', 'A-10', 'Q4!', '(x)', 'k:v', 'c:\\', 'ok?',
];

export function generateSprintText(options: {
  wordCount: number;
  lexicon: 'common' | 'advanced' | 'quotes' | 'code' | 'symbols';
  punctuation: boolean;
  numbers: boolean;
  caps?: boolean;
  seed?: number;
}): string {
  const { wordCount, lexicon, punctuation, numbers, caps = false } = options;
  if (lexicon === 'quotes') {
    const pick = RACE_PASSAGES[Math.floor((options.seed ?? Math.random()) * RACE_PASSAGES.length) % RACE_PASSAGES.length];
    return pick.text;
  }
  if (lexicon === 'code') {
    const out: string[] = [];
    for (let i = 0; i < Math.max(2, Math.ceil(wordCount / 14)); i += 1) {
      out.push(CODE_SNIPPETS[i % CODE_SNIPPETS.length]);
    }
    return out.join(' ');
  }

  let s = options.seed !== undefined ? Math.floor(options.seed * 100000) : Math.floor(Math.random() * 100000);
  const nextRand = () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };

  if (lexicon === 'symbols') {
    const symWords: string[] = [];
    for (let i = 0; i < wordCount; i += 1) {
      symWords.push(SYMBOL_DRILL_TOKENS[Math.floor(nextRand() * SYMBOL_DRILL_TOKENS.length)]);
    }
    return symWords.join(' ');
  }

  const bank = lexicon === 'advanced' ? [...ADVANCED_WORDS, ...COMMON_200_WORDS.slice(0, 60)] : COMMON_200_WORDS;
  const words: string[] = [];

  for (let i = 0; i < wordCount; i += 1) {
    if (numbers && i > 0 && i % 7 === 0) {
      words.push(String(Math.floor(10 + nextRand() * 980)));
      continue;
    }
    let w = bank[Math.floor(nextRand() * bank.length)];
    if (caps) {
      const cRoll = nextRand();
      if (cRoll < 0.22 && w.length <= 4) {
        w = w.toUpperCase();
      } else if (cRoll < 0.72) {
        w = w.charAt(0).toUpperCase() + w.slice(1);
      }
    }
    if (punctuation) {
      if (i === 0 || (words[i - 1] && /[.!?]$/.test(words[i - 1]))) {
        w = w.charAt(0).toUpperCase() + w.slice(1);
      }
      const pRoll = nextRand();
      if (i === wordCount - 1) {
        w = `${w}.`;
      } else if (pRoll < 0.1) {
        w = `${w},`;
      } else if (pRoll < 0.16) {
        w = `${w}.`;
      }
    }
    words.push(w);
  }
  return words.join(' ');
}
