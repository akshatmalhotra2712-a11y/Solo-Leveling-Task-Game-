import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_REWARDS_CATALOG,
  calculateTaskRewards,
  calculateLevelFromXp,
  getRankForLevel,
  getXpRequiredForNextLevel,
  validatePortalPurchase,
  getDailyXpWallet,
  getDaySummaryStats,
  getIstDateKey,
  getDailyPenaltyStatus,
  applyFiftyPercentPenalty,
  refundDailyPenalty,
  createInitialSystemState,
  migrateOrLoadState,
  resetXpOnlyKeepCoins,
  getCumulativeXpForLevel,
  getRankUpMilestonesStatus,
  evaluateRankUpRewardsOnXpGain,
  claimRankUpReward,
  type ActivitySession,
  type CoinTransaction,
} from './levelingEngine';
import {
  CLOUD_LIMITS,
  getStateSyncSignature,
  hasMeaningfulProgress,
  mergeHunterStatesOnSignIn,
  sanitizeHunterStateForCloud,
} from './cloudSanitizer';

test('Daily Penalty Survival requires both Workout AND 2 Hours (120m) of Study/Business, otherwise deducts 50% of BOTH XP and Coins received that day', () => {
  const todayIst = '2026-12-02';
  const baseState = {
    ...createInitialSystemState(),
    lifetimeXp: 200,
    lifetimeCoins: 100,
    sessions: [
      {
        id: 's-study-60',
        category: 'study',
        categoryName: 'Study',
        taskName: 'Exam preparation',
        durationMinutes: 60,
        durationSeconds: 3600,
        xpEarned: 40,
        coinsEarned: 20,
        dailyPointsEarned: 20,
        bonusXpEarned: 0,
        bonusCoinsEarned: 0,
        method: 'manual' as const,
        completedAt: '2026-12-02T10:00:00Z',
        istDateKey: todayIst,
      },
    ],
  };

  // Only 60m study and 0 workout -> penalty is NOT avoided; received today = +40 XP & +20 Coins -> 50% penalty = -20 XP & -10 Coins
  const statusIncomplete = getDailyPenaltyStatus(todayIst, baseState.sessions, []);
  assert.equal(statusIncomplete.workoutCompleted, false);
  assert.equal(statusIncomplete.studyOrBusinessMinutes, 60);
  assert.equal(statusIncomplete.studyOrBusinessCompleted, false);
  assert.equal(statusIncomplete.isPenaltyAvoided, false);
  assert.equal(statusIncomplete.todayEarnedXp, 40);
  assert.equal(statusIncomplete.todayEarnedCoins, 20);
  assert.equal(statusIncomplete.penaltyXpAtRisk, 20);
  assert.equal(statusIncomplete.penaltyCoinsAtRisk, 10);
  assert.equal(statusIncomplete.netTodayXpAfterPenalty, 20);
  assert.equal(statusIncomplete.netTodayCoinsAfterPenalty, 10);

  // Applying 50% penalty deducts 50% of TODAY's received XP (40 -> -20 XP) and 50% of TODAY's received Coins (20 -> -10 Coins)
  // while leaving previous days' XP & Coins untouched (200 -> 180 XP, 100 -> 90 Coins)
  const { nextState, penaltyRecord } = applyFiftyPercentPenalty(baseState, todayIst);
  assert.equal(penaltyRecord.xpDeducted, 20);
  assert.equal(penaltyRecord.todayXpDeducted, 20);
  assert.equal(penaltyRecord.coinsDeducted, 10);
  assert.equal(nextState.lifetimeXp, 180);
  assert.equal(nextState.lifetimeCoins, 90);

  const walletAfterPenalty = getDailyXpWallet(
    nextState.sessions,
    nextState.quests,
    nextState.transactions,
    nextState.dailyBonusTracker,
    todayIst
  );
  assert.equal(walletAfterPenalty.availableTodayXp, 20);

  // Refunding today's penalty restores +20 XP and +10 Coins cleanly
  const { nextState: refundedState, refundedXp, refundedCoins } = refundDailyPenalty(nextState, todayIst);
  assert.equal(refundedXp, 20);
  assert.equal(refundedCoins, 10);
  assert.equal(refundedState.lifetimeXp, 200);
  assert.equal(refundedState.lifetimeCoins, 100);

  // Now add 60m Business (total 120m Study+Business) and 30m Workout -> Penalty Avoided!
  const sessionsComplete: ActivitySession[] = [
    ...baseState.sessions,
    {
      id: 's-biz-60',
      category: 'business',
      categoryName: 'Business & E-Commerce',
      taskName: 'Product research',
      durationMinutes: 60,
      durationSeconds: 3600,
      xpEarned: 40,
      coinsEarned: 20,
      dailyPointsEarned: 20,
      bonusXpEarned: 0,
      bonusCoinsEarned: 0,
      method: 'manual',
      completedAt: '2026-12-02T12:00:00Z',
      istDateKey: todayIst,
    },
    {
      id: 's-workout-30',
      category: 'workout',
      categoryName: 'Workout',
      taskName: 'Home workout',
      durationMinutes: 30,
      durationSeconds: 1800,
      xpEarned: 25,
      coinsEarned: 10,
      dailyPointsEarned: 10,
      bonusXpEarned: 0,
      bonusCoinsEarned: 0,
      method: 'manual',
      completedAt: '2026-12-02T14:00:00Z',
      istDateKey: todayIst,
    },
  ];
  const statusCleared = getDailyPenaltyStatus(todayIst, sessionsComplete, []);
  assert.equal(statusCleared.workoutCompleted, true);
  assert.equal(statusCleared.studyOrBusinessMinutes, 120);
  assert.equal(statusCleared.studyOrBusinessCompleted, true);
  assert.equal(statusCleared.isPenaltyAvoided, true);
});

test('4:00 AM IST daily reset boundary keeps late-night (03:59 AM IST) on current day and resets at 04:00 AM IST', () => {
  // 2026-12-02 03:59:00 AM IST is 2026-12-01T22:29:00.000Z UTC
  const before4AmIst = new Date('2026-12-01T22:29:00.000Z');
  assert.equal(getIstDateKey(before4AmIst), '2026-12-01');

  // 2026-12-02 04:00:00 AM IST is 2026-12-01T22:30:00.000Z UTC
  const at4AmIst = new Date('2026-12-01T22:30:00.000Z');
  assert.equal(getIstDateKey(at4AmIst), '2026-12-02');
});

test('Fresh start state initializes at 0 XP, Level 1, E Rank, and preserves any passed Coins', () => {
  const fresh = createInitialSystemState(150);
  assert.equal(fresh.hunterName, 'Akshat');
  assert.equal(fresh.lifetimeXp, 0);
  assert.equal(fresh.lifetimeCoins, 150);
  assert.equal(fresh.sessions.length, 0);
  assert.equal(fresh.transactions.length, 0);

  const lvl = calculateLevelFromXp(fresh.lifetimeXp);
  assert.equal(lvl.level, 1);
  assert.equal(lvl.rank, 'E Rank');
});

test('resetXpOnlyKeepCoins resets both Today Spendable XP and Lifetime XP to 0 while NEVER resetting Coins', () => {
  const todayIst = '2026-12-02';
  const initial = createInitialSystemState();
  const stateWithProgress = {
    ...initial,
    lifetimeXp: 420,
    lifetimeCoins: 275,
    sessions: [
      {
        id: 's1',
        category: 'study',
        categoryName: 'Study',
        taskName: 'Exam preparation',
        durationMinutes: 120,
        durationSeconds: 7200,
        xpEarned: 80,
        coinsEarned: 40,
        dailyPointsEarned: 40,
        bonusXpEarned: 0,
        bonusCoinsEarned: 0,
        method: 'manual' as const,
        completedAt: '2026-12-02T10:00:00Z',
        istDateKey: todayIst,
      },
    ],
  };

  const afterReset = resetXpOnlyKeepCoins(stateWithProgress);

  // XP is reset to 0
  assert.equal(afterReset.lifetimeXp, 0);
  const walletAfter = getDailyXpWallet(
    afterReset.sessions,
    afterReset.quests,
    afterReset.transactions,
    afterReset.dailyBonusTracker,
    todayIst
  );
  assert.equal(walletAfter.availableTodayXp, 0);
  assert.equal(walletAfter.earnedTodayXp, 0);

  // Coins are 100% preserved and NEVER reset!
  assert.equal(afterReset.lifetimeCoins, 275);
});

test('Spendable XP never auto-refreshes or expires after 48 hours (persists indefinitely across Day 1, Day 2, Day 3, and beyond)', () => {
  const day1 = '2026-12-02';
  const day2 = '2026-12-03';
  const day3 = '2026-12-04'; // 48 hours later -> XP MUST STILL persist!
  const day10 = '2026-12-12'; // 10 days later -> XP MUST STILL persist!

  // On day1, user earns 80 XP from 2 hours of study
  const sessions: ActivitySession[] = [
    {
      id: 's1',
      category: 'study',
      categoryName: 'Study',
      taskName: 'Exam preparation',
      durationMinutes: 120,
      durationSeconds: 7200,
      xpEarned: 80,
      coinsEarned: 40,
      dailyPointsEarned: 40,
      bonusXpEarned: 0,
      bonusCoinsEarned: 0,
      method: 'manual',
      completedAt: '2026-12-02T10:00:00Z',
      istDateKey: day1,
    },
  ];

  // User spends 20 XP on Instagram 10m on day1
  const txDay1: CoinTransaction[] = [
    {
      id: 'tx-1',
      rewardId: 'reward-instagram-10m',
      rewardType: 'instagram',
      title: 'Instagram for 10 Minutes',
      currency: 'xp',
      costXp: 20,
      costCoins: 0,
      unitAmount: 10,
      unitLabel: 'minutes',
      durationMinutes: 10,
      purchasedAt: '2026-12-02T14:00:00Z',
      istDateKey: day1,
    },
  ];

  // Day 1: earned 80 XP, spent 20 XP -> 60 XP available
  const walletDay1 = getDailyXpWallet(sessions, [], txDay1, {}, day1);
  assert.equal(walletDay1.earnedTodayXp, 80);
  assert.equal(walletDay1.spentTodayXp, 20);
  assert.equal(walletDay1.availableTodayXp, 60);
  assert.equal(walletDay1.expiredPreviousDaysXp, 0);

  // Day 2 (24 hours later): unused 60 XP is STILL available
  const walletDay2 = getDailyXpWallet(sessions, [], txDay1, {}, day2);
  assert.equal(walletDay2.availableTodayXp, 60);
  assert.equal(walletDay2.expiredPreviousDaysXp, 0);

  // Day 3 (48 hours later): unused 60 XP STILL persists (no 48h refresh/expiration!)
  const walletDay3 = getDailyXpWallet(sessions, [], txDay1, {}, day3);
  assert.equal(walletDay3.earnedTodayXp, 80);
  assert.equal(walletDay3.availableTodayXp, 60);
  assert.equal(walletDay3.expiredPreviousDaysXp, 0);

  // Day 10 (10 days later): unused 60 XP STILL persists
  const walletDay10 = getDailyXpWallet(sessions, [], txDay1, {}, day10);
  assert.equal(walletDay10.availableTodayXp, 60);
  assert.equal(walletDay10.expiredPreviousDaysXp, 0);
});

test('Entertainment Portal allows redeeming rewards with Today XP or Coins and enforces daily limits', () => {
  const anime1 = DEFAULT_REWARDS_CATALOG.find((r) => r.type === 'anime_1')!;
  const todayIst = '2026-12-02';

  // Insufficient Today XP (needs 50 XP, has 30 XP)
  const failXp = validatePortalPurchase(anime1, 'xp', 30, 0, [], todayIst);
  assert.equal(failXp.canPurchase, false);

  // Sufficient Today XP (has 60 XP)
  const okXp = validatePortalPurchase(anime1, 'xp', 60, 0, [], todayIst);
  assert.equal(okXp.canPurchase, true);

  // Sufficient Coins (needs 25 Coins, has 30 Coins)
  const okCoins = validatePortalPurchase(anime1, 'coins', 0, 30, [], todayIst);
  assert.equal(okCoins.canPurchase, true);
});

test('Reward calculation and 5-Hour Daily Target bonus work accurately', () => {
  const studyCat = DEFAULT_CATEGORIES.find((c) => c.id === 'study')!;
  const r30 = calculateTaskRewards(studyCat, 30, 10, 0);
  assert.equal(r30.baseXp, 20);
  assert.equal(r30.baseCoins, 10);
  assert.equal(r30.dailyPoints, 10);

  const reach5Hr = calculateTaskRewards(
    studyCat,
    60,
    10,
    240,
    { fiveHourMilestoneClaimed: false, overtimeBlocksClaimed: 0 },
    300
  );
  assert.equal(reach5Hr.fiveHourBonusTriggered, true);
  assert.equal(reach5Hr.bonusXp, 100);
  assert.equal(reach5Hr.bonusCoins, 50);

  assert.equal(getRankForLevel(1), 'E Rank');
  assert.equal(getRankForLevel(56), 'National Level Hunter');
  assert.ok(getXpRequiredForNextLevel(10) > getXpRequiredForNextLevel(9));

  const dayStats = getDaySummaryStats('2026-12-02', [], [], [], 300);
  assert.equal(dayStats.dailyPoints, 0);
  assert.equal(dayStats.unusedXp, 0);
});

test('Cloud payload sanitizer enforces blueprint bounds, clamps strings/numbers, and strips undefined fields', () => {
  const fresh = createInitialSystemState(0);
  assert.equal(hasMeaningfulProgress(fresh), false);

  const oversizedSessions: ActivitySession[] = Array.from(
    { length: 450 },
    (_, i) => ({
      id: `s-${i}`,
      category: 'study',
      categoryName: 'Study',
      taskName: 'Revision',
      durationMinutes: 30,
      durationSeconds: 1800,
      xpEarned: 20,
      coinsEarned: 10,
      dailyPointsEarned: 10,
      bonusXpEarned: 0,
      bonusCoinsEarned: 0,
      method: 'manual',
      completedAt: '2026-12-02T10:00:00Z',
      istDateKey: '2026-12-02',
    })
  );

  const dirtyState = {
    ...fresh,
    hunterName: 'A'.repeat(120),
    hunterTitle: '   ',
    lifetimeXp: -50,
    lifetimeCoins: 500,
    dailyTargetMinutes: 5000,
    lastActiveIstDate: 'invalid-date',
    sessions: oversizedSessions,
    quests: [
      {
        ...fresh.quests[0],
        completedAt: undefined,
        completedIstDateKey: undefined,
      },
    ],
  };

  assert.equal(hasMeaningfulProgress(dirtyState), true);

  const sanitized = sanitizeHunterStateForCloud(dirtyState, 'user_uid_123');
  assert.equal(sanitized.ownerId, 'user_uid_123');
  assert.equal(sanitized.hunterName.length, CLOUD_LIMITS.HUNTER_NAME_MAX);
  assert.equal(sanitized.hunterTitle, 'Shadow Monarch');
  assert.equal(sanitized.lifetimeXp, 0);
  assert.equal(sanitized.lifetimeCoins, 500);
  assert.equal(
    sanitized.dailyTargetMinutes,
    CLOUD_LIMITS.MAX_DAILY_TARGET_MINUTES
  );
  assert.match(sanitized.lastActiveIstDate, /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/);
  assert.equal(sanitized.sessions.length, CLOUD_LIMITS.MAX_SESSIONS);
  assert.equal('completedAt' in sanitized.quests[0], false);

  // Signature is deterministic across identical states
  const sig1 = getStateSyncSignature(dirtyState);
  const sig2 = getStateSyncSignature({ ...dirtyState });
  assert.equal(sig1, sig2);
});

test('mergeHunterStatesOnSignIn combines sessions, XP, and Coins across phone and laptop without overwriting local progress', () => {
  const laptopState = {
    ...createInitialSystemState(0),
    lifetimeXp: 60,
    lifetimeCoins: 30,
    sessions: [
      {
        id: 'sess-laptop-study-90m',
        category: 'study',
        categoryName: 'Study',
        taskName: 'Exam preparation',
        durationMinutes: 90,
        durationSeconds: 5400,
        xpEarned: 60,
        coinsEarned: 30,
        dailyPointsEarned: 30,
        bonusXpEarned: 0,
        bonusCoinsEarned: 0,
        method: 'manual' as const,
        completedAt: '2026-12-02T10:00:00Z',
        istDateKey: '2026-12-02',
      },
    ],
    transactions: [
      {
        id: 'tx-laptop-insta',
        rewardId: 'reward-instagram-10m',
        rewardType: 'instagram' as const,
        title: 'Instagram for 10 Minutes',
        currency: 'xp' as const,
        costXp: 40,
        costCoins: 0,
        unitAmount: 20,
        unitLabel: 'minutes',
        durationMinutes: 20,
        purchasedAt: '2026-12-02T11:00:00Z',
        istDateKey: '2026-12-02',
      },
    ],
  };

  const phoneState = {
    ...createInitialSystemState(0),
    lifetimeXp: 25,
    lifetimeCoins: 10,
    sessions: [
      {
        id: 'sess-phone-workout-30m',
        category: 'workout',
        categoryName: 'Workout',
        taskName: 'Home workout',
        durationMinutes: 30,
        durationSeconds: 1800,
        xpEarned: 25,
        coinsEarned: 10,
        dailyPointsEarned: 10,
        bonusXpEarned: 0,
        bonusCoinsEarned: 0,
        method: 'manual' as const,
        completedAt: '2026-12-02T12:00:00Z',
        istDateKey: '2026-12-02',
      },
    ],
  };

  const merged = mergeHunterStatesOnSignIn(laptopState, phoneState);
  assert.equal(merged.sessions.length, 2);
  assert.equal(merged.transactions.length, 1);
  // 60 XP from laptop + 25 XP from phone = 85 Permanent Lifetime Level XP (portal purchases never reduce Character Level XP!)
  assert.equal(merged.lifetimeXp, 85);
  assert.equal(merged.lifetimeCoins, 40); // 30 Coins from laptop + 10 Coins from phone

  // Verify 48-hour Spendable XP wallet still deducts the 40 XP spent on Instagram (85 - 40 = 45 Spendable XP left)
  const mergedWallet = getDailyXpWallet(
    merged.sessions,
    merged.quests,
    merged.transactions,
    merged.dailyBonusTracker,
    '2026-12-02'
  );
  assert.equal(mergedWallet.availableTodayXp, 45);
});

test('migrateOrLoadState automatically restores degraded Level 2 Lifetime XP back to 120 XP (Level 2) even after Entertainment Portal XP spend', () => {
  const degradedLevelState = {
    ...createInitialSystemState(0),
    // Previously degraded to 60 XP (Level 1) after spending 60 XP in Entertainment Portal
    lifetimeXp: 60,
    lifetimeCoins: 60,
    sessions: [
      {
        id: 'sess-study-3h',
        category: 'study',
        categoryName: 'Study',
        taskName: 'Deep study block',
        durationMinutes: 180,
        durationSeconds: 10800,
        xpEarned: 120,
        coinsEarned: 60,
        dailyPointsEarned: 60,
        bonusXpEarned: 0,
        bonusCoinsEarned: 0,
        method: 'manual' as const,
        completedAt: '2026-12-03T08:00:00Z',
        istDateKey: '2026-12-03',
      },
    ],
    transactions: [
      {
        id: 'tx-portal-anime',
        rewardId: 'reward-anime-1ep',
        rewardType: 'anime' as const,
        title: 'Watch 1 Anime Episode',
        currency: 'xp' as const,
        costXp: 60,
        costCoins: 0,
        unitAmount: 1,
        unitLabel: 'episode',
        durationMinutes: 25,
        purchasedAt: '2026-12-03T09:00:00Z',
        istDateKey: '2026-12-03',
      },
    ],
  };

  const restored = migrateOrLoadState(degradedLevelState);
  assert.equal(restored.lifetimeXp, 120);
  const levelInfo = calculateLevelFromXp(restored.lifetimeXp);
  assert.equal(levelInfo.level, 2);

  // Spendable 48h XP wallet reflects 120 earned - 60 used in portal = 60 Spendable XP remaining
  const wallet = getDailyXpWallet(
    restored.sessions,
    restored.quests,
    restored.transactions,
    restored.dailyBonusTracker,
    '2026-12-03'
  );
  assert.equal(wallet.availableTodayXp, 60);
});

test('migrateOrLoadState and mergeHunterStatesOnSignIn repair inflated Level 7-8 XP back to Level 2 and are 100% idempotent across repeated cloud sync snapshots', () => {
  const inflatedLevel8State = {
    ...createInitialSystemState(0),
    // Inflated to Level 7-8 (1450 XP) by previous additive sync loop
    lifetimeXp: 1450,
    lifetimeCoins: 30,
    sessions: [
      {
        id: 'sess-study-1h30m',
        category: 'study',
        categoryName: 'Study',
        taskName: 'Exam preparation',
        durationMinutes: 90,
        durationSeconds: 5400,
        xpEarned: 60,
        coinsEarned: 30,
        dailyPointsEarned: 30,
        bonusXpEarned: 0,
        bonusCoinsEarned: 0,
        method: 'manual' as const,
        completedAt: '2026-12-02T10:00:00Z',
        istDateKey: '2026-12-02',
      },
    ],
    transactions: [
      {
        id: 'tx-insta-20m',
        rewardId: 'reward-instagram-10m',
        rewardType: 'instagram' as const,
        title: 'Instagram for 10 Minutes',
        currency: 'xp' as const,
        costXp: 40,
        costCoins: 0,
        unitAmount: 20,
        unitLabel: 'minutes',
        durationMinutes: 20,
        purchasedAt: '2026-12-02T11:00:00Z',
        istDateKey: '2026-12-02',
      },
    ],
  };

  let current = migrateOrLoadState(inflatedLevel8State);
  // Immediately repaired from 1450 XP (Level 7-8) back to 100 XP (Level 2)
  assert.equal(current.lifetimeXp, 100);
  assert.equal(calculateLevelFromXp(current.lifetimeXp).level, 2);

  // Simulate 15 repeated cloud sync onSnapshot round-trips: must remain strictly idempotent at 100 XP (Level 2)
  for (let i = 0; i < 15; i += 1) {
    current = migrateOrLoadState(current);
  }
  assert.equal(current.lifetimeXp, 100);
  assert.equal(calculateLevelFromXp(current.lifetimeXp).level, 2);

  // Also verify mergeHunterStatesOnSignIn discards inflated remote lifetimeXp (1450 XP)
  const merged = mergeHunterStatesOnSignIn(current, inflatedLevel8State);
  assert.equal(merged.lifetimeXp, 60);
});

test('Daily target defaults to 7 hours (420m), preserves custom goal hours (e.g. 8h = 480m), and refunds 50% penalty deductions in Entertainment Portal across 2026-12-03 to 2026-12-04', () => {
  const initial = createInitialSystemState();
  assert.equal(initial.dailyTargetMinutes, 420); // 7 hours default

  // Old 5h (300m) state upgrades to 7h (420m) and refunds any 50% penalty deduction on XP & Coins
  const penalizedState = {
    ...initial,
    dailyTargetMinutes: 300,
    lifetimeXp: 60,
    lifetimeCoins: 30, // was reduced by 50% from 60 Coins
    dailyBonusTracker: {
      '2026-12-03': {
        fiveHourMilestoneClaimed: false,
        overtimeBlocksClaimed: 0,
        manualXpForfeited: 60, // was 50% penalty deduction
      },
    },
    sessions: [
      {
        id: 'sess-2026-12-03',
        category: 'study',
        categoryName: 'Study',
        taskName: 'Study block',
        durationMinutes: 180,
        durationSeconds: 10800,
        xpEarned: 120,
        coinsEarned: 60,
        dailyPointsEarned: 60,
        bonusXpEarned: 0,
        bonusCoinsEarned: 0,
        method: 'manual' as const,
        completedAt: '2026-12-03T10:00:00Z',
        istDateKey: '2026-12-03',
      },
    ],
  };

  const migrated = migrateOrLoadState(penalizedState);
  assert.equal(migrated.dailyTargetMinutes, 420); // Upgraded to 7 hours
  assert.equal(migrated.lifetimeCoins, 60); // Full 60 Coins restored (no 50% deduction)
  assert.equal(migrated.dailyBonusTracker['2026-12-03'].manualXpForfeited, 0);

  // On 2026-12-04, yesterday's (2026-12-03) 120 XP is still 100% spendable in the Entertainment Portal!
  const portalWalletOnDec4 = getDailyXpWallet(
    migrated.sessions,
    migrated.quests,
    migrated.transactions,
    migrated.dailyBonusTracker,
    '2026-12-04'
  );
  assert.equal(portalWalletOnDec4.availableTodayXp, 120);

  // Custom goal hours (e.g. 8 hours = 480m) are preserved
  const custom8HourState = migrateOrLoadState({
    ...migrated,
    dailyTargetMinutes: 480,
  });
  assert.equal(custom8HourState.dailyTargetMinutes, 480);
});

test('Rank-Up Rewards unlock when Hunter Rank advances (E Rank -> D Rank at Level 6, D Rank -> C Rank at Level 11) and award bonus XP, Coins, and Rank Titles', () => {
  const istKey = '2026-12-07';
  const xpForLevel6 = getCumulativeXpForLevel(6); // 971 XP needed for Level 6 (D Rank)
  assert.equal(xpForLevel6, 971);
  assert.equal(calculateLevelFromXp(xpForLevel6 - 10).level, 5);
  assert.equal(calculateLevelFromXp(xpForLevel6 - 10).rank, 'E Rank');
  assert.equal(calculateLevelFromXp(xpForLevel6).level, 6);
  assert.equal(calculateLevelFromXp(xpForLevel6).rank, 'D Rank');

  // At 951 XP (Level 5, E Rank), E->D Rank reward is not yet unlocked
  const statusesAtLv5 = getRankUpMilestonesStatus(951, []);
  const eToDAtLv5 = statusesAtLv5.find((s) => s.id === 'rank-reward-d')!;
  assert.equal(eToDAtLv5.isUnlocked, false);
  assert.equal(eToDAtLv5.isClaimed, false);
  assert.equal(eToDAtLv5.xpRemaining, 20);

  // Crossing from 951 XP (Level 5, E Rank) to 980 XP (Level 6, D Rank) automatically triggers E Rank -> D Rank reward (+150 XP, +100 Coins)
  const evalResult = evaluateRankUpRewardsOnXpGain(951, 980, [], istKey);
  assert.equal(evalResult.unlockedMilestones.length, 1);
  assert.equal(evalResult.unlockedMilestones[0].fromRank, 'E Rank');
  assert.equal(evalResult.unlockedMilestones[0].toRank, 'D Rank');
  assert.equal(evalResult.totalRankBonusXp, 150);
  assert.equal(evalResult.totalRankBonusCoins, 100);
  assert.equal(evalResult.newRankRewardQuests.length, 1);
  assert.equal(evalResult.newRankRewardQuests[0].id, 'rank-reward-d');

  // Re-evaluating with the claimed quest does not double-claim E->D
  const repeatEval = evaluateRankUpRewardsOnXpGain(
    980,
    1100,
    evalResult.newRankRewardQuests,
    istKey
  );
  assert.equal(repeatEval.unlockedMilestones.length, 0);

  // Manual claim via claimRankUpReward also works cleanly if a Hunter reaches Level 6+ without having claimed yet
  const stateAtLevel6Unclaimed = {
    ...createInitialSystemState(50),
    lifetimeXp: 1000,
    quests: [],
  };
  const { nextState, claimedMilestone } = claimRankUpReward(
    stateAtLevel6Unclaimed,
    'rank-reward-d',
    istKey
  );
  assert.ok(claimedMilestone);
  assert.equal(claimedMilestone.toRank, 'D Rank');
  assert.equal(nextState.lifetimeXp, 1000 + 150);
  assert.equal(nextState.lifetimeCoins, 50 + 100);
  assert.equal(nextState.hunterTitle, 'D-Rank Dungeon Striker');
});


