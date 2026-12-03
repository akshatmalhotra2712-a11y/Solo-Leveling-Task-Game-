import {
  DEFAULT_CATEGORIES,
  getIstDateKey,
  type ActivitySession,
  type CategoryDefinition,
  type CoinTransaction,
  type DailyBonusRecord,
  type PenaltyRecord,
  type Quest,
  type RewardShopItem,
  type SystemState,
} from './levelingEngine';

// Blueprint-synchronized volumetric limits (must match firebase-blueprint.json & firestore.rules verbatim)
export const CLOUD_LIMITS = {
  HUNTER_NAME_MAX: 60,
  HUNTER_TITLE_MAX: 60,
  MAX_XP: 100000000,
  MAX_COINS: 100000000,
  MIN_DAILY_POINTS: 1,
  MAX_DAILY_POINTS: 1000,
  MIN_DAILY_TARGET_MINUTES: 30,
  MAX_DAILY_TARGET_MINUTES: 1440,
  MAX_CATEGORIES: 30,
  MAX_SESSIONS: 400,
  MAX_QUESTS: 100,
  MAX_REWARDS: 40,
  MAX_TRANSACTIONS: 400,
  MAX_BONUS_DAYS: 365,
  MAX_PENALTY_HISTORY: 100,
} as const;

const IST_DATE_REGEX = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;

/**
 * Recursively strips undefined fields so Firestore writes never fail on undefined properties.
 */
function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

function clampNumber(
  val: number,
  min: number,
  max: number,
  fallback: number
): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, Math.round(val)));
}

function clampString(val: string, maxLen: number, fallback: string): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim().slice(0, maxLen);
  return trimmed.length > 0 ? trimmed : fallback;
}

export interface SanitizedCloudPayload {
  ownerId: string;
  version: number;
  hunterName: string;
  hunterTitle: string;
  lifetimeXp: number;
  lifetimeCoins: number;
  dailyPointsPer30Min: number;
  dailyTargetMinutes: number;
  lastActiveIstDate: string;
  categories: SystemState['categories'];
  sessions: SystemState['sessions'];
  quests: SystemState['quests'];
  rewardsCatalog: SystemState['rewardsCatalog'];
  transactions: SystemState['transactions'];
  dailyBonusTracker: Record<string, DailyBonusRecord>;
  penaltyHistory: SystemState['penaltyHistory'];
}

/**
 * Sanitizes and truncates outgoing SystemState so every write is programmatically guaranteed
 * to satisfy the volumetric boundaries and schema constraints in firebase-blueprint.json & firestore.rules.
 */
export function sanitizeHunterStateForCloud(
  state: SystemState,
  ownerId: string
): SanitizedCloudPayload {
  const safeOwnerId =
    VALID_ID_REGEX.test(ownerId) && ownerId.length <= 128
      ? ownerId
      : ownerId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);

  const safeCategories =
    Array.isArray(state.categories) && state.categories.length > 0
      ? state.categories.slice(0, CLOUD_LIMITS.MAX_CATEGORIES)
      : DEFAULT_CATEGORIES.map((c) => ({ ...c, tasks: [...c.tasks] }));

  const safeSessions = Array.isArray(state.sessions)
    ? state.sessions.slice(0, CLOUD_LIMITS.MAX_SESSIONS)
    : [];

  const safeQuests = Array.isArray(state.quests)
    ? state.quests.slice(0, CLOUD_LIMITS.MAX_QUESTS)
    : [];

  const safeRewards = Array.isArray(state.rewardsCatalog)
    ? state.rewardsCatalog.slice(0, CLOUD_LIMITS.MAX_REWARDS)
    : [];

  const safeTransactions = Array.isArray(state.transactions)
    ? state.transactions.slice(0, CLOUD_LIMITS.MAX_TRANSACTIONS)
    : [];

  const safePenalties = Array.isArray(state.penaltyHistory)
    ? state.penaltyHistory.slice(0, CLOUD_LIMITS.MAX_PENALTY_HISTORY)
    : [];

  // Keep only the most recent 365 IST date keys in dailyBonusTracker
  const safeTracker: Record<string, DailyBonusRecord> = {};
  if (state.dailyBonusTracker && typeof state.dailyBonusTracker === 'object') {
    const sortedKeys = Object.keys(state.dailyBonusTracker)
      .filter((k) => IST_DATE_REGEX.test(k))
      .sort()
      .slice(-CLOUD_LIMITS.MAX_BONUS_DAYS);
    for (const k of sortedKeys) {
      const rec = state.dailyBonusTracker[k];
      if (rec && typeof rec === 'object') {
        safeTracker[k] = {
          fiveHourMilestoneClaimed: Boolean(rec.fiveHourMilestoneClaimed),
          overtimeBlocksClaimed: clampNumber(
            rec.overtimeBlocksClaimed,
            0,
            100,
            0
          ),
          manualXpForfeited: clampNumber(
            rec.manualXpForfeited || 0,
            0,
            CLOUD_LIMITS.MAX_XP,
            0
          ),
          penaltyApplied: Boolean(rec.penaltyApplied),
        };
      }
    }
  }

  const safeDateKey =
    typeof state.lastActiveIstDate === 'string' &&
    IST_DATE_REGEX.test(state.lastActiveIstDate)
      ? state.lastActiveIstDate
      : getIstDateKey();

  return stripUndefined({
    ownerId: safeOwnerId,
    version: 3,
    hunterName: clampString(
      state.hunterName,
      CLOUD_LIMITS.HUNTER_NAME_MAX,
      'Akshat'
    ),
    hunterTitle: clampString(
      state.hunterTitle,
      CLOUD_LIMITS.HUNTER_TITLE_MAX,
      'Shadow Monarch'
    ),
    lifetimeXp: clampNumber(state.lifetimeXp, 0, CLOUD_LIMITS.MAX_XP, 0),
    lifetimeCoins: clampNumber(
      state.lifetimeCoins,
      0,
      CLOUD_LIMITS.MAX_COINS,
      0
    ),
    dailyPointsPer30Min: clampNumber(
      state.dailyPointsPer30Min,
      CLOUD_LIMITS.MIN_DAILY_POINTS,
      CLOUD_LIMITS.MAX_DAILY_POINTS,
      10
    ),
    dailyTargetMinutes: clampNumber(
      state.dailyTargetMinutes,
      CLOUD_LIMITS.MIN_DAILY_TARGET_MINUTES,
      CLOUD_LIMITS.MAX_DAILY_TARGET_MINUTES,
      300
    ),
    lastActiveIstDate: safeDateKey,
    categories: safeCategories,
    sessions: safeSessions,
    quests: safeQuests,
    rewardsCatalog: safeRewards,
    transactions: safeTransactions,
    dailyBonusTracker: safeTracker,
    penaltyHistory: safePenalties,
  });
}

/**
 * Deterministic fingerprint of SystemState used to prevent redundant cloud writes
 * when onSnapshot applies updates synced from another device.
 */
export function getStateSyncSignature(state: SystemState): string {
  const normalized = sanitizeHunterStateForCloud(state, 'sig');
  return JSON.stringify(normalized);
}

/**
 * Checks whether a SystemState contains real user activity/progress vs. a blank default state.
 */
export function hasMeaningfulProgress(state: SystemState): boolean {
  return (
    state.lifetimeXp > 0 ||
    state.lifetimeCoins > 0 ||
    state.sessions.length > 0 ||
    state.transactions.length > 0 ||
    state.penaltyHistory.length > 0 ||
    state.quests.some((q) => q.status === 'completed' || q.isCustom) ||
    state.categories.some((c) => c.isCustom)
  );
}

/**
 * Intelligently merges local device state and cloud state on initial sign-in so that
 * signing in on a laptop (which already has local progress like 1.5h Study, 60 XP, 30 Coins)
 * AFTER signing in on a phone (which may have initialized a 0 XP cloud doc or logged other tasks)
 * NEVER overwrites or loses progress from either device.
 */
export function mergeHunterStatesOnSignIn(
  local: SystemState,
  remote: SystemState
): SystemState {
  // 1. Merge sessions by unique session ID, sorted newest first
  const sessionMap = new Map<string, ActivitySession>();
  for (const s of remote.sessions || []) {
    if (s && s.id) sessionMap.set(s.id, s);
  }
  for (const s of local.sessions || []) {
    if (s && s.id && !sessionMap.has(s.id)) {
      sessionMap.set(s.id, s);
    }
  }
  const mergedSessions = Array.from(sessionMap.values())
    .sort((a, b) => (b.completedAt || '').localeCompare(a.completedAt || ''))
    .slice(0, CLOUD_LIMITS.MAX_SESSIONS);

  // 2. Merge transactions by unique transaction ID, sorted newest first
  const txMap = new Map<string, CoinTransaction>();
  for (const t of remote.transactions || []) {
    if (t && t.id) txMap.set(t.id, t);
  }
  for (const t of local.transactions || []) {
    if (t && t.id && !txMap.has(t.id)) {
      txMap.set(t.id, t);
    }
  }
  const mergedTransactions = Array.from(txMap.values())
    .sort((a, b) => (b.purchasedAt || '').localeCompare(a.purchasedAt || ''))
    .slice(0, CLOUD_LIMITS.MAX_TRANSACTIONS);

  // 3. Merge penaltyHistory by unique ID
  const penaltyMap = new Map<string, PenaltyRecord>();
  for (const p of remote.penaltyHistory || []) {
    if (p && p.id) penaltyMap.set(p.id, p);
  }
  for (const p of local.penaltyHistory || []) {
    if (p && p.id && !penaltyMap.has(p.id)) {
      penaltyMap.set(p.id, p);
    }
  }
  const mergedPenalties = Array.from(penaltyMap.values())
    .sort((a, b) => (b.appliedAt || '').localeCompare(a.appliedAt || ''))
    .slice(0, CLOUD_LIMITS.MAX_PENALTY_HISTORY);

  // 4. Merge quests by ID (completed beats active; active beats available)
  const statusRank: Record<Quest['status'], number> = {
    available: 0,
    active: 1,
    completed: 2,
  };
  const questMap = new Map<string, Quest>();
  for (const q of remote.quests || []) {
    if (q && q.id) questMap.set(q.id, q);
  }
  for (const q of local.quests || []) {
    if (!q || !q.id) continue;
    const existing = questMap.get(q.id);
    if (
      !existing ||
      statusRank[q.status] > statusRank[existing.status]
    ) {
      questMap.set(q.id, q);
    }
  }
  const mergedQuests = Array.from(questMap.values()).slice(
    0,
    CLOUD_LIMITS.MAX_QUESTS
  );

  // 5. Merge categories and their task lists
  const catMap = new Map<string, CategoryDefinition>();
  for (const c of remote.categories || []) {
    if (c && c.id) catMap.set(c.id, { ...c, tasks: [...(c.tasks || [])] });
  }
  for (const c of local.categories || []) {
    if (!c || !c.id) continue;
    const existing = catMap.get(c.id);
    if (!existing) {
      catMap.set(c.id, { ...c, tasks: [...(c.tasks || [])] });
    } else {
      const taskSet = new Set<string>([
        ...(existing.tasks || []),
        ...(c.tasks || []),
      ]);
      catMap.set(c.id, { ...existing, tasks: Array.from(taskSet) });
    }
  }
  const mergedCategories = Array.from(catMap.values()).slice(
    0,
    CLOUD_LIMITS.MAX_CATEGORIES
  );

  // 6. Merge rewards catalog
  const rewardMap = new Map<string, RewardShopItem>();
  for (const r of remote.rewardsCatalog || []) {
    if (r && r.id) rewardMap.set(r.id, r);
  }
  for (const r of local.rewardsCatalog || []) {
    if (r && r.id && !rewardMap.has(r.id)) {
      rewardMap.set(r.id, r);
    }
  }
  const mergedRewards = Array.from(rewardMap.values()).slice(
    0,
    CLOUD_LIMITS.MAX_REWARDS
  );

  // 7. Merge dailyBonusTracker
  const mergedBonusTracker: Record<string, DailyBonusRecord> = {};
  const allBonusDays = new Set<string>([
    ...Object.keys(remote.dailyBonusTracker || {}),
    ...Object.keys(local.dailyBonusTracker || {}),
  ]);
  for (const dayKey of allBonusDays) {
    const rRec = remote.dailyBonusTracker?.[dayKey];
    const lRec = local.dailyBonusTracker?.[dayKey];
    if (rRec && lRec) {
      mergedBonusTracker[dayKey] = {
        fiveHourMilestoneClaimed:
          Boolean(rRec.fiveHourMilestoneClaimed) ||
          Boolean(lRec.fiveHourMilestoneClaimed),
        overtimeBlocksClaimed: Math.max(
          rRec.overtimeBlocksClaimed || 0,
          lRec.overtimeBlocksClaimed || 0
        ),
        manualXpForfeited: Math.max(
          rRec.manualXpForfeited || 0,
          lRec.manualXpForfeited || 0
        ),
        penaltyApplied:
          Boolean(rRec.penaltyApplied) || Boolean(lRec.penaltyApplied),
      };
    } else if (rRec || lRec) {
      mergedBonusTracker[dayKey] = (rRec || lRec)!;
    }
  }

  // 8. Recompute accurate XP & Coin totals from merged sessions, quests, transactions, and penalties.
  //    Buying an item in the Entertainment Portal with XP immediately consumes that XP!
  const earnedXpFromMerged =
    mergedSessions.reduce(
      (sum, s) => sum + (s.xpEarned || 0) + (s.bonusXpEarned || 0),
      0
    ) +
    mergedQuests
      .filter((q) => q.status === 'completed')
      .reduce((sum, q) => sum + (q.xpReward || 0), 0);
  const spentXpFromMerged = mergedTransactions
    .filter((t) => t.currency === 'xp' || (t.costXp || 0) > 0)
    .reduce((sum, t) => sum + (t.costXp || 0), 0);
  const penaltyXpDeducted = mergedPenalties.reduce(
    (sum, p) => sum + (p.xpDeducted || 0),
    0
  );
  const computedXp = Math.max(
    0,
    earnedXpFromMerged - spentXpFromMerged - penaltyXpDeducted
  );
  const mergedLifetimeXp = Math.max(
    computedXp,
    Math.min(local.lifetimeXp || 0, remote.lifetimeXp || 0)
  );

  const earnedCoinsFromMerged =
    mergedSessions.reduce(
      (sum, s) => sum + (s.coinsEarned || 0) + (s.bonusCoinsEarned || 0),
      0
    ) +
    mergedQuests
      .filter((q) => q.status === 'completed')
      .reduce((sum, q) => sum + (q.coinReward || 0), 0);
  const spentCoinsFromMerged = mergedTransactions
    .filter((t) => t.currency === 'coins')
    .reduce((sum, t) => sum + (t.costCoins || 0), 0);
  const penaltyCoinsDeducted = mergedPenalties.reduce(
    (sum, p) => sum + (p.coinsDeducted || 0),
    0
  );
  const computedCoins = Math.max(
    0,
    earnedCoinsFromMerged - spentCoinsFromMerged - penaltyCoinsDeducted
  );
  const mergedLifetimeCoins = Math.max(
    local.lifetimeCoins || 0,
    remote.lifetimeCoins || 0,
    computedCoins
  );

  const latestIstDate =
    (local.lastActiveIstDate || '') > (remote.lastActiveIstDate || '')
      ? local.lastActiveIstDate
      : remote.lastActiveIstDate || getIstDateKey();

  return {
    version: 3,
    hunterName:
      remote.hunterName && remote.hunterName !== 'Akshat'
        ? remote.hunterName
        : local.hunterName || 'Akshat',
    hunterTitle:
      remote.hunterTitle && remote.hunterTitle !== 'Shadow Monarch'
        ? remote.hunterTitle
        : local.hunterTitle || 'Shadow Monarch',
    lifetimeXp: mergedLifetimeXp,
    lifetimeCoins: mergedLifetimeCoins,
    dailyPointsPer30Min:
      remote.dailyPointsPer30Min || local.dailyPointsPer30Min || 10,
    dailyTargetMinutes:
      remote.dailyTargetMinutes || local.dailyTargetMinutes || 300,
    categories: mergedCategories,
    sessions: mergedSessions,
    quests: mergedQuests,
    rewardsCatalog: mergedRewards,
    transactions: mergedTransactions,
    dailyBonusTracker: mergedBonusTracker,
    penaltyHistory: mergedPenalties,
    lastActiveIstDate: latestIstDate,
  };
}
