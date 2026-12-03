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
  createInitialSystemState,
  resetXpOnlyKeepCoins,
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

test('Daily Penalty Survival requires both Workout AND 2 Hours (120m) of Study/Business, otherwise deducts 50% XP and 50% Coins', () => {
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

  // Only 60m study and 0 workout -> penalty is NOT avoided
  const statusIncomplete = getDailyPenaltyStatus(todayIst, baseState.sessions, []);
  assert.equal(statusIncomplete.workoutCompleted, false);
  assert.equal(statusIncomplete.studyOrBusinessMinutes, 60);
  assert.equal(statusIncomplete.studyOrBusinessCompleted, false);
  assert.equal(statusIncomplete.isPenaltyAvoided, false);

  // Applying 50% penalty deducts 50% of XP (200 -> 100, Today's 40 -> 20) and 50% of Coins (100 -> 50)
  const { nextState, penaltyRecord } = applyFiftyPercentPenalty(baseState, todayIst);
  assert.equal(penaltyRecord.xpDeducted, 100);
  assert.equal(penaltyRecord.todayXpDeducted, 20);
  assert.equal(penaltyRecord.coinsDeducted, 50);
  assert.equal(nextState.lifetimeXp, 100);
  assert.equal(nextState.lifetimeCoins, 50);

  const walletAfterPenalty = getDailyXpWallet(
    nextState.sessions,
    nextState.quests,
    nextState.transactions,
    nextState.dailyBonusTracker,
    todayIst
  );
  assert.equal(walletAfterPenalty.availableTodayXp, 20);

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

test('Spendable XP carries over for 48 hours (Day 1 -> Day 2) and resets to 0 after 48 hours (Day 3 at 04:00 AM IST)', () => {
  const day1 = '2026-12-02'; // Day 1 of 48h cycle
  const day2 = '2026-12-03'; // Day 2 of same 48h cycle (24 hours later -> XP MUST persist!)
  const day3 = '2026-12-04'; // 48 hours later at 04:00 AM IST -> unused XP MUST reset to 0!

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
  assert.equal(walletDay1.cycleWindow.dayNumberInCycle, 1);

  // Day 2 (24 hours later): still inside the 48-hour window! Unused 60 XP is STILL available!
  const walletDay2 = getDailyXpWallet(sessions, [], txDay1, {}, day2);
  assert.equal(walletDay2.availableTodayXp, 60);
  assert.equal(walletDay2.cycleWindow.dayNumberInCycle, 2);

  // Day 3 (48 hours passed at 04:00 AM IST): unused 60 XP expires and available XP resets to 0!
  const walletDay3 = getDailyXpWallet(sessions, [], txDay1, {}, day3);
  assert.equal(walletDay3.earnedTodayXp, 0);
  assert.equal(walletDay3.availableTodayXp, 0);
  assert.equal(walletDay3.expiredPreviousDaysXp, 60);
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
  // 60 XP from laptop + 25 XP from phone - 40 XP already bought & used on Instagram = 45 net XP!
  assert.equal(merged.lifetimeXp, 45);
  assert.equal(merged.lifetimeCoins, 40); // 30 Coins from laptop + 10 Coins from phone
});



