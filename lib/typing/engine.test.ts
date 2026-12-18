import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateNetWpm,
  calculateRawWpm,
  calculateAccuracy,
  calculateConsistency,
  identifyWeakKeys,
  generateAdaptiveDrill,
  calculateFingerBreakdown,
  computeComboMultiplier,
  scoreWordDestroy,
  getKeyMasteryProgress,
  calculateLessonStars,
  calculateXpGain,
  getLevelFromXp,
  getSpeedCertificateRank,
  generateTargetedDrillFromKeys,
  pickWeakBiasedWord,
  getDailyChallengeSeed,
} from './metrics';
import { generateSprintText, CURRICULUM_LESSONS } from './curriculum';
import { lookupCharKey, getFingerForKey, FINGER_META } from './keyboardData';
import type { KeyStat } from './types';

test('Net and Raw WPM compute standard 5-char words per minute accurately', () => {
  // 300 chars in 60s = 60 WPM
  assert.equal(calculateNetWpm(300, 60000), 60);
  // 150 chars in 30s = 60 WPM
  assert.equal(calculateNetWpm(150, 30000), 60);
  // Raw WPM includes errors
  assert.equal(calculateRawWpm(350, 60000), 70);
  // Sub-400ms elapsed returns 0 to prevent startup spikes
  assert.equal(calculateNetWpm(5, 100), 0);
});

test('Accuracy clamps safely between 0 and 100', () => {
  assert.equal(calculateAccuracy(0, 0), 100);
  assert.equal(calculateAccuracy(95, 100), 95);
  assert.equal(calculateAccuracy(120, 100), 100);
  assert.equal(calculateAccuracy(0, 20), 0);
});

test('Consistency rewards steady cadence and penalizes erratic WPM bursts', () => {
  assert.equal(calculateConsistency([60, 60, 60, 60]), 100);
  const steady = calculateConsistency([58, 61, 60, 59, 62]);
  const erratic = calculateConsistency([20, 110, 15, 95, 30]);
  assert.ok(steady > 90, `Expected steady > 90, got ${steady}`);
  assert.ok(erratic < 55, `Expected erratic < 55, got ${erratic}`);
});

test('identifyWeakKeys ranks highest error-rate and latency keys first', () => {
  const stats: Record<string, KeyStat> = {
    a: { key: 'a', hits: 40, misses: 0, totalLatencyMs: 5200, samples: 40 },
    p: { key: 'p', hits: 8, misses: 6, totalLatencyMs: 5600, samples: 14 },
    q: { key: 'q', hits: 10, misses: 2, totalLatencyMs: 3600, samples: 12 },
  };
  const weak = identifyWeakKeys(stats, 3);
  assert.equal(weak[0].key, 'p');
  assert.equal(weak[1].key, 'q');
  assert.equal(weak[2].key, 'a');
});

test('generateAdaptiveDrill packs generated phonetic words with weak keys', () => {
  const stats: Record<string, KeyStat> = {
    p: { key: 'p', hits: 5, misses: 5, totalLatencyMs: 4000, samples: 10 },
    b: { key: 'b', hits: 6, misses: 4, totalLatencyMs: 3800, samples: 10 },
    v: { key: 'v', hits: 7, misses: 3, totalLatencyMs: 3500, samples: 10 },
  };
  const drill = generateAdaptiveDrill(stats, 18, 99);
  const words = drill.text.split(' ');
  assert.equal(words.length, 18);
  assert.ok(drill.targetKeys.includes('p'));
  assert.ok(drill.targetKeys.includes('b'));
  // Every word should contain at least one target weak key
  for (const w of words) {
    assert.ok(
      drill.targetKeys.some((k) => w.includes(k)),
      `Word "${w}" did not contain any weak key from ${drill.targetKeys.join(',')}`
    );
  }
});

test('Finger mapping and opposite-hand shift recommendations are accurate', () => {
  const capA = lookupCharKey('A');
  assert.ok(capA);
  assert.equal(capA.needsShift, true);
  assert.equal(capA.shiftSide, 'ShiftRight'); // Left-hand A uses Right Shift

  const capP = lookupCharKey('P');
  assert.ok(capP);
  assert.equal(capP.needsShift, true);
  assert.equal(capP.shiftSide, 'ShiftLeft'); // Right-hand P uses Left Shift

  assert.equal(getFingerForKey('f'), 'left-index');
  assert.equal(getFingerForKey('j'), 'right-index');
  assert.equal(getFingerForKey(' '), 'thumb');

  // Special keys & shifted symbols
  const enterLookup = lookupCharKey('\n');
  assert.ok(enterLookup);
  assert.equal(enterLookup.def.code, 'Enter');
  assert.equal(enterLookup.def.finger, 'right-pinky');

  const tabLookup = lookupCharKey('\t');
  assert.ok(tabLookup);
  assert.equal(tabLookup.def.code, 'Tab');
  assert.equal(tabLookup.def.finger, 'left-pinky');

  const dollarLookup = lookupCharKey('$');
  assert.ok(dollarLookup);
  assert.equal(dollarLookup.needsShift, true);
  assert.equal(dollarLookup.shiftSide, 'ShiftRight');
  assert.equal(dollarLookup.def.finger, 'left-index');

  const braceLookup = lookupCharKey('{');
  assert.ok(braceLookup);
  assert.equal(braceLookup.needsShift, true);
  assert.equal(braceLookup.shiftSide, 'ShiftLeft');
  assert.equal(braceLookup.def.finger, 'right-pinky');
});

test('Finger breakdown aggregates per-finger stats properly', () => {
  const stats: Record<string, KeyStat> = {
    f: { key: 'f', hits: 10, misses: 0, totalLatencyMs: 1500, samples: 10 },
    r: { key: 'r', hits: 8, misses: 2, totalLatencyMs: 2000, samples: 10 },
  };
  const breakdown = calculateFingerBreakdown(stats);
  const leftIndex = breakdown.find((f) => f.finger === 'left-index');
  assert.ok(leftIndex);
  assert.equal(leftIndex.hits, 18);
  assert.equal(leftIndex.misses, 2);
  assert.equal(leftIndex.accuracy, 90);
});

test('Combo multiplier, arcade scoring, and key mastery progress scale monotonically', () => {
  assert.equal(computeComboMultiplier(0), 1);
  assert.equal(computeComboMultiplier(12), 2);
  assert.equal(computeComboMultiplier(26), 3);
  assert.equal(computeComboMultiplier(45), 4);
  assert.ok(scoreWordDestroy(8, 30, 3) > scoreWordDestroy(4, 2, 1));

  const mastery = getKeyMasteryProgress({
    key: 'e',
    hits: 20,
    misses: 0,
    totalLatencyMs: 3200,
    samples: 20,
  });
  assert.ok(mastery >= 90, `Expected mastery >= 90, got ${mastery}`);
});

test('Curriculum and sprint text generators produce valid non-empty prompts', () => {
  assert.equal(CURRICULUM_LESSONS.length, 38);
  // Every character in every non-adaptive lesson MUST be directly typeable and mapped on the keyboard
  for (const lesson of CURRICULUM_LESSONS) {
    if (lesson.isAdaptive) continue;
    for (const ch of lesson.text) {
      assert.ok(
        lookupCharKey(ch) !== null,
        `Lesson "${lesson.id}" contains unmapped character "${ch}" (code ${ch.charCodeAt(0)})`
      );
    }
  }
  const sprint = generateSprintText({
    wordCount: 20,
    lexicon: 'common',
    punctuation: true,
    numbers: true,
    seed: 0.42,
  });
  assert.equal(sprint.split(' ').length, 20);
  assert.ok(sprint.endsWith('.'));

  const capsSprint = generateSprintText({
    wordCount: 24,
    lexicon: 'common',
    punctuation: false,
    numbers: false,
    caps: true,
    seed: 0.31,
  });
  assert.ok(/[A-Z]/.test(capsSprint), 'Expected uppercase letters when caps mode is enabled');
});

test('TypingClub 5-star lesson rating, XP levels, and Ratatype speed certificates compute deterministically', () => {
  assert.equal(calculateLessonStars(40, 98, 30, 95), 5);
  assert.equal(calculateLessonStars(30, 95, 30, 95), 4);
  assert.equal(calculateLessonStars(24, 93, 30, 95), 3);
  assert.equal(calculateLessonStars(15, 86, 30, 95), 2);
  assert.equal(calculateLessonStars(10, 70, 30, 95), 1);

  const xp = calculateXpGain(200, 97, 5);
  assert.ok(xp > 150);
  const lvl = getLevelFromXp(950);
  assert.equal(lvl.level, 3);
  assert.equal(lvl.title, 'Keycap Craftsman');

  assert.equal(getSpeedCertificateRank(20, 90).tier, 'None');
  assert.equal(getSpeedCertificateRank(35, 94).tier, 'Bronze');
  assert.equal(getSpeedCertificateRank(58, 96).tier, 'Silver');
  assert.equal(getSpeedCertificateRank(76, 97).tier, 'Gold');
  assert.equal(getSpeedCertificateRank(102, 98).tier, 'Platinum');

  assert.equal(FINGER_META['left-index'].homeKey, 'F');
  assert.equal(FINGER_META['right-index'].homeKey, 'J');
  assert.ok(FINGER_META['left-index'].assignedKeys.includes('G'));
});

test('Mistake-replay drills, weak-key biasing, and daily challenge seeds work deterministically', () => {
  const targeted = generateTargetedDrillFromKeys(['z', 'x', 'q'], 12, 55);
  assert.equal(targeted.text.split(' ').length, 12);
  assert.ok(targeted.targetKeys.includes('z'));
  assert.ok(targeted.targetKeys.includes('x'));
  assert.ok(targeted.targetKeys.includes('q'));

  const pool = ['alpha', 'bravo', 'quartz', 'delta', 'zephyr'];
  // With rng returning 0.1 (< 0.72), weak key 'z' must pick from matching subset
  const picked = pickWeakBiasedWord(pool, ['z'], () => 0.1);
  assert.ok(picked.includes('z'), `Expected word containing z, got ${picked}`);

  const s1 = getDailyChallengeSeed('2026-12-16');
  const s2 = getDailyChallengeSeed('2026-12-16');
  const s3 = getDailyChallengeSeed('2026-12-17');
  assert.equal(s1, s2);
  assert.notEqual(s1, s3);
  assert.ok(s1 >= 0 && s1 < 1);
});

test('Weak-key ranking and targeted drills include numbers and symbols', () => {
  const stats: Record<string, KeyStat> = {
    a: { key: 'a', hits: 30, misses: 0, totalLatencyMs: 3900, samples: 30 },
    $: { key: '$', hits: 4, misses: 5, totalLatencyMs: 4200, samples: 9 },
    '7': { key: '7', hits: 6, misses: 3, totalLatencyMs: 3500, samples: 9 },
    ' ': { key: ' ', hits: 20, misses: 10, totalLatencyMs: 1000, samples: 30 },
  };
  const weak = identifyWeakKeys(stats, 3);
  assert.equal(weak[0].key, '$');
  assert.equal(weak[1].key, '7');
  assert.ok(!weak.some((w) => w.key === ' '), 'Space should be excluded from weak-key badges');

  const symDrill = generateTargetedDrillFromKeys(['$', '{', '7'], 12, 33);
  assert.equal(symDrill.text.split(' ').length, 12);
  assert.ok(symDrill.text.includes('$'), 'Expected $ in targeted symbol drill');
  assert.ok(symDrill.text.includes('{'), 'Expected { in targeted symbol drill');
  assert.ok(symDrill.text.includes('7'), 'Expected 7 in targeted symbol drill');
});


