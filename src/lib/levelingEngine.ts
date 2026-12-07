export type CoreCategoryId =
  | 'study'
  | 'business'
  | 'capcut'
  | 'language'
  | 'fathers_business'
  | 'workout';

export type CategoryId = CoreCategoryId | string;

export type HunterRank =
  | 'E Rank'
  | 'D Rank'
  | 'C Rank'
  | 'B Rank'
  | 'A Rank'
  | 'S Rank'
  | 'National Level Hunter';

export type QuestDifficulty = 'Easy' | 'Medium' | 'Hard' | 'Extreme';
export type QuestStatus = 'available' | 'active' | 'completed';

export interface CategoryDefinition {
  id: CategoryId;
  name: string;
  shortName: string;
  colorHex: string;
  badgeClass: string;
  tasks: string[];
  xpPer30Min: number;
  coinsPer30Min: number;
  isCustom?: boolean;
}

export interface ActivitySession {
  id: string;
  category: CategoryId;
  categoryName: string;
  taskName: string;
  durationMinutes: number;
  durationSeconds: number;
  xpEarned: number;
  coinsEarned: number;
  dailyPointsEarned: number;
  bonusXpEarned: number;
  bonusCoinsEarned: number;
  method: 'manual' | 'timer';
  completedAt: string; // ISO string
  istDateKey: string; // YYYY-MM-DD in Asia/Kolkata (IST)
}

export interface Quest {
  id: string;
  title: string;
  category: CategoryId;
  targetMinutes: number;
  difficulty: QuestDifficulty;
  status: QuestStatus;
  xpReward: number;
  coinReward: number;
  isCustom: boolean;
  createdAt: string;
  completedAt?: string;
  completedIstDateKey?: string;
}

export type RewardCategoryType =
  | 'anime_1'
  | 'anime_2'
  | 'instagram'
  | 'youtube'
  | 'manga'
  | 'extra_entertainment'
  | 'custom';

export interface RewardShopItem {
  id: string;
  type: RewardCategoryType;
  title: string;
  subtitle: string;
  costXp: number; // Spendable Daily XP cost in Entertainment Portal
  costCoins: number; // Spendable Coin cost
  dailyLimit: number;
  unitAmount: number;
  unitLabel: string;
  durationMinutes: number; // Portal timer duration in minutes
  isCustom?: boolean;
}

export type PaymentCurrency = 'xp' | 'coins';

export interface CoinTransaction {
  id: string;
  rewardId: string;
  rewardType: RewardCategoryType;
  title: string;
  currency: PaymentCurrency;
  costXp: number;
  costCoins: number;
  unitAmount: number;
  unitLabel: string;
  durationMinutes: number;
  purchasedAt: string; // ISO string
  istDateKey: string; // YYYY-MM-DD in IST
}

export interface DailyBonusRecord {
  fiveHourMilestoneClaimed: boolean;
  overtimeBlocksClaimed: number; // number of 30-min blocks above 300 mins already rewarded
  manualXpForfeited?: number; // if user manually resets unused daily XP mid-day or incurs 50% penalty
  penaltyApplied?: boolean; // true if 50% penalty has already been applied for this IST date
}

export interface PenaltyRecord {
  id: string;
  istDateKey: string;
  reason: string;
  xpDeducted: number;
  todayXpDeducted: number;
  coinsDeducted: number;
  remainingXp: number;
  remainingCoins: number;
  appliedAt: string;
}

export interface SystemState {
  version: number;
  hunterName: string;
  hunterTitle: string;
  lifetimeXp: number;
  lifetimeCoins: number;
  dailyPointsPer30Min: number;
  dailyTargetMinutes: number; // default 300 (5 hours)
  categories: CategoryDefinition[];
  sessions: ActivitySession[];
  quests: Quest[];
  rewardsCatalog: RewardShopItem[];
  transactions: CoinTransaction[];
  dailyBonusTracker: Record<string, DailyBonusRecord>;
  penaltyHistory: PenaltyRecord[];
  lastActiveIstDate: string;
}

export const DAILY_RESET_HOUR_IST = 4; // 4:00 AM India Standard Time (Asia/Kolkata)

/**
 * Returns the YYYY-MM-DD logical date key in India Standard Time (Asia/Kolkata, UTC+05:30)
 * using a 4:00 AM IST daily reset boundary (04:00 AM IST to 03:59:59 AM IST next day).
 * Ensures Daily Spendable XP and Daily Points reset accurately at 4:00 AM IST every day.
 */
export function getIstDateKey(
  date: Date = new Date(),
  resetHourIst: number = DAILY_RESET_HOUR_IST
): string {
  const shiftedDate = new Date(date.getTime() - resetHourIst * 3600000);
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const parts = formatter.formatToParts(shiftedDate);
    const year = parts.find((p) => p.type === 'year')?.value;
    const month = parts.find((p) => p.type === 'month')?.value;
    const day = parts.find((p) => p.type === 'day')?.value;
    if (year && month && day) {
      return `${year}-${month}-${day}`;
    }
  } catch {
    // Fallback manual UTC+05:30 offset calculation
  }
  const utcMs = shiftedDate.getTime() + shiftedDate.getTimezoneOffset() * 60000;
  const istDate = new Date(utcMs + 5.5 * 3600000);
  const y = istDate.getFullYear();
  const m = String(istDate.getMonth() + 1).padStart(2, '0');
  const d = String(istDate.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Returns YYYY-MM month key in IST for monthly statistics.
 */
export function getIstMonthKey(date: Date = new Date()): string {
  return getIstDateKey(date).slice(0, 7);
}

export const DEFAULT_CATEGORIES: CategoryDefinition[] = [
  {
    id: 'study',
    name: 'Study',
    shortName: 'Study',
    colorHex: '#38BDF8',
    badgeClass: 'text-sky-300 border-sky-500/40 bg-sky-500/10',
    xpPer30Min: 20,
    coinsPer30Min: 10,
    tasks: [
      'Exam preparation',
      'Reading',
      'Revision',
      'Practice questions',
    ],
  },
  {
    id: 'business',
    name: 'Business & E-Commerce',
    shortName: 'Business',
    colorHex: '#818CF8',
    badgeClass: 'text-indigo-300 border-indigo-500/40 bg-indigo-500/10',
    xpPer30Min: 20,
    coinsPer30Min: 10,
    tasks: [
      'Product research',
      'Competitor research',
      'E-commerce store work',
      'Dropshipping',
      'Business planning',
    ],
  },
  {
    id: 'capcut',
    name: 'CapCut Editing',
    shortName: 'CapCut',
    colorHex: '#22D3EE',
    badgeClass: 'text-cyan-300 border-cyan-500/40 bg-cyan-500/10',
    xpPer30Min: 20,
    coinsPer30Min: 10,
    tasks: [
      'Video editing',
      'Reels editing',
      'Short-form content',
      'Learning editing techniques',
    ],
  },
  {
    id: 'language',
    name: 'Language Learning',
    shortName: 'Languages',
    colorHex: '#A78BFA',
    badgeClass: 'text-violet-300 border-violet-500/40 bg-violet-500/10',
    xpPer30Min: 15,
    coinsPer30Min: 8,
    tasks: [
      'English speaking',
      'Japanese speaking',
      'Punjabi speaking',
      'Vocabulary practice',
      'Listening practice',
    ],
  },
  {
    id: 'fathers_business',
    name: "Father's Business",
    shortName: "Father's Biz",
    colorHex: '#F59E0B',
    badgeClass: 'text-amber-300 border-amber-500/40 bg-amber-500/10',
    xpPer30Min: 20,
    coinsPer30Min: 10,
    tasks: [
      'Finding printing clients',
      'Lead generation',
      'Marketing research',
      'Customer follow-ups',
      'Business development',
      'Helping with daily business operations',
    ],
  },
  {
    id: 'workout',
    name: 'Workout',
    shortName: 'Workout',
    colorHex: '#34D399',
    badgeClass: 'text-emerald-300 border-emerald-500/40 bg-emerald-500/10',
    xpPer30Min: 25,
    coinsPer30Min: 10,
    tasks: [
      'Home workout',
      'Strength training',
      'Cardio',
      'Walking',
    ],
  },
];

export const DEFAULT_REWARDS_CATALOG: RewardShopItem[] = [
  {
    id: 'reward-instagram-10m',
    type: 'instagram',
    title: 'Instagram for 10 Minutes',
    subtitle: 'Controlled 10-minute social scroll portal',
    costXp: 20,
    costCoins: 10,
    dailyLimit: 3,
    unitAmount: 10,
    unitLabel: 'minutes',
    durationMinutes: 10,
  },
  {
    id: 'reward-youtube-30m',
    type: 'youtube',
    title: 'One YouTube Video (up to 30 min)',
    subtitle: 'Single high-quality YouTube video unlock',
    costXp: 40,
    costCoins: 20,
    dailyLimit: 2,
    unitAmount: 1,
    unitLabel: 'video',
    durationMinutes: 30,
  },
  {
    id: 'reward-manga-2c',
    type: 'manga',
    title: 'Two Manga Chapters',
    subtitle: 'Read 2 chapters of your current series',
    costXp: 40,
    costCoins: 20,
    dailyLimit: 3,
    unitAmount: 2,
    unitLabel: 'chapters',
    durationMinutes: 20,
  },
  {
    id: 'reward-anime-1',
    type: 'anime_1',
    title: 'One Anime Episode',
    subtitle: 'Unlock 1 standard ~24 min anime episode',
    costXp: 50,
    costCoins: 25,
    dailyLimit: 2,
    unitAmount: 1,
    unitLabel: 'episode',
    durationMinutes: 24,
  },
  {
    id: 'reward-anime-2',
    type: 'anime_2',
    title: 'Two Anime Episodes',
    subtitle: 'Double-episode anime marathon session (~48 min)',
    costXp: 90,
    costCoins: 45,
    dailyLimit: 1,
    unitAmount: 2,
    unitLabel: 'episodes',
    durationMinutes: 48,
  },
  {
    id: 'reward-extra-entertainment',
    type: 'extra_entertainment',
    title: 'Additional Entertainment Time (30 min)',
    subtitle: 'Flexible 30-minute gaming, movie, or leisure portal',
    costXp: 60,
    costCoins: 30,
    dailyLimit: 2,
    unitAmount: 30,
    unitLabel: 'minutes',
    durationMinutes: 30,
  },
];

export const DURATION_OPTIONS: { label: string; minutes: number }[] = [
  { label: '15 minutes', minutes: 15 },
  { label: '30 minutes', minutes: 30 },
  { label: '45 minutes', minutes: 45 },
  { label: '1 hour', minutes: 60 },
  { label: '1 hour 30 minutes', minutes: 90 },
  { label: '2 hours', minutes: 120 },
  { label: '2 hours 30 minutes', minutes: 150 },
  { label: '3 hours', minutes: 180 },
];

export interface TaskRewardCalculation {
  baseXp: number;
  baseCoins: number;
  dailyPoints: number;
  fiveHourBonusTriggered: boolean;
  newOvertimeBlocksCount: number;
  bonusXp: number;
  bonusCoins: number;
  totalXp: number;
  totalCoins: number;
}

/**
 * Calculates base XP, base Coins, Daily Points, AND any 5-hour daily target bonus
 * (+100 XP, +50 Coins at 300 mins) plus overtime bonus (+20 XP, +10 Coins for every 30 mins after 5 hours).
 */
export function calculateTaskRewards(
  categoryDef: Pick<CategoryDefinition, 'xpPer30Min' | 'coinsPer30Min'>,
  durationMinutes: number,
  dailyPointsPer30Min: number,
  previousTodayMinutes: number,
  previousBonusRecord: DailyBonusRecord = {
    fiveHourMilestoneClaimed: false,
    overtimeBlocksClaimed: 0,
  },
  dailyTargetMinutes: number = 300
): TaskRewardCalculation {
  const safeMinutes = Math.max(0, durationMinutes);
  if (safeMinutes === 0) {
    return {
      baseXp: 0,
      baseCoins: 0,
      dailyPoints: 0,
      fiveHourBonusTriggered: false,
      newOvertimeBlocksCount: 0,
      bonusXp: 0,
      bonusCoins: 0,
      totalXp: 0,
      totalCoins: 0,
    };
  }

  const blocksOf30 = safeMinutes / 30;
  const baseXp = Math.max(1, Math.round(blocksOf30 * categoryDef.xpPer30Min));
  const baseCoins = Math.max(1, Math.round(blocksOf30 * categoryDef.coinsPer30Min));
  const dailyPoints = Math.max(1, Math.round(blocksOf30 * dailyPointsPer30Min));

  const newTodayMinutes = previousTodayMinutes + safeMinutes;

  let fiveHourBonusTriggered = false;
  let bonusXp = 0;
  let bonusCoins = 0;

  if (
    !previousBonusRecord.fiveHourMilestoneClaimed &&
    newTodayMinutes >= dailyTargetMinutes
  ) {
    fiveHourBonusTriggered = true;
    bonusXp += 100;
    bonusCoins += 50;
  }

  // Overtime blocks: every completed 30-minute block beyond dailyTargetMinutes (300m)
  const totalOvertimeMinutes = Math.max(0, newTodayMinutes - dailyTargetMinutes);
  const totalEligibleOvertimeBlocks = Math.floor(totalOvertimeMinutes / 30);
  const newOvertimeBlocksCount = Math.max(
    0,
    totalEligibleOvertimeBlocks - previousBonusRecord.overtimeBlocksClaimed
  );

  if (newOvertimeBlocksCount > 0) {
    bonusXp += newOvertimeBlocksCount * 20;
    bonusCoins += newOvertimeBlocksCount * 10;
  }

  return {
    baseXp,
    baseCoins,
    dailyPoints,
    fiveHourBonusTriggered,
    newOvertimeBlocksCount,
    bonusXp,
    bonusCoins,
    totalXp: baseXp + bonusXp,
    totalCoins: baseCoins + bonusCoins,
  };
}

/**
 * XP required to advance from `level` to `level + 1`.
 */
export function getXpRequiredForNextLevel(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  return 100 + (safeLevel - 1) * 40 + Math.floor(Math.pow(safeLevel - 1, 1.35) * 5);
}

/**
 * Maps Hunter Level to Solo Leveling RPG Rank:
 * - E Rank: Level 1–5
 * - D Rank: Level 6–10
 * - C Rank: Level 11–20
 * - B Rank: Level 21–30
 * - A Rank: Level 31–40
 * - S Rank: Level 41–55
 * - National Level Hunter: Level 56+
 */
export function getRankForLevel(level: number): HunterRank {
  if (level <= 5) return 'E Rank';
  if (level <= 10) return 'D Rank';
  if (level <= 20) return 'C Rank';
  if (level <= 30) return 'B Rank';
  if (level <= 40) return 'A Rank';
  if (level <= 55) return 'S Rank';
  return 'National Level Hunter';
}

export interface LevelProgressInfo {
  level: number;
  rank: HunterRank;
  currentLevelXp: number;
  xpForNextLevel: number;
  progressPercent: number;
  totalLifetimeXp: number;
}

export function calculateLevelFromXp(lifetimeXp: number): LevelProgressInfo {
  const safeXp = Math.max(0, Math.floor(lifetimeXp));
  let level = 1;
  let remainingXp = safeXp;
  let needed = getXpRequiredForNextLevel(level);

  while (remainingXp >= needed) {
    remainingXp -= needed;
    level += 1;
    needed = getXpRequiredForNextLevel(level);
  }

  const progressPercent =
    needed > 0 ? Math.min(100, Math.round((remainingXp / needed) * 100)) : 0;

  return {
    level,
    rank: getRankForLevel(level),
    currentLevelXp: remainingXp,
    xpForNextLevel: needed,
    progressPercent,
    totalLifetimeXp: safeXp,
  };
}

/**
 * Total cumulative Lifetime XP required to reach `targetLevel` from Level 1.
 */
export function getCumulativeXpForLevel(targetLevel: number): number {
  const safeTarget = Math.max(1, Math.floor(targetLevel));
  let total = 0;
  for (let lvl = 1; lvl < safeTarget; lvl += 1) {
    total += getXpRequiredForNextLevel(lvl);
  }
  return total;
}

export interface RankUpMilestone {
  id: string;
  fromRank: HunterRank;
  toRank: HunterRank;
  minLevel: number;
  minCumulativeXp: number;
  bonusXp: number;
  bonusCoins: number;
  titleUnlocked: string;
  perkDescription: string;
  badgeTheme: string;
}

export const RANK_UP_MILESTONES: RankUpMilestone[] = [
  {
    id: 'rank-reward-d',
    fromRank: 'E Rank',
    toRank: 'D Rank',
    minLevel: 6,
    minCumulativeXp: getCumulativeXpForLevel(6),
    bonusXp: 150,
    bonusCoins: 100,
    titleUnlocked: 'D-Rank Dungeon Striker',
    perkDescription: 'Awakened D-Rank Cache · +150 XP & +100 Coins',
    badgeTheme: 'from-sky-500/25 to-cyan-500/15 border-sky-400/50 text-sky-300',
  },
  {
    id: 'rank-reward-c',
    fromRank: 'D Rank',
    toRank: 'C Rank',
    minLevel: 11,
    minCumulativeXp: getCumulativeXpForLevel(11),
    bonusXp: 300,
    bonusCoins: 200,
    titleUnlocked: 'C-Rank Strike Captain',
    perkDescription: 'Strike Squad Treasury · +300 XP & +200 Coins',
    badgeTheme: 'from-emerald-500/25 to-teal-500/15 border-emerald-400/50 text-emerald-300',
  },
  {
    id: 'rank-reward-b',
    fromRank: 'C Rank',
    toRank: 'B Rank',
    minLevel: 21,
    minCumulativeXp: getCumulativeXpForLevel(21),
    bonusXp: 500,
    bonusCoins: 350,
    titleUnlocked: 'B-Rank Gate Commander',
    perkDescription: 'Red Gate Vanguard Cache · +500 XP & +350 Coins',
    badgeTheme: 'from-indigo-500/25 to-blue-500/15 border-indigo-400/50 text-indigo-300',
  },
  {
    id: 'rank-reward-a',
    fromRank: 'B Rank',
    toRank: 'A Rank',
    minLevel: 31,
    minCumulativeXp: getCumulativeXpForLevel(31),
    bonusXp: 800,
    bonusCoins: 550,
    titleUnlocked: 'A-Rank Guild Master',
    perkDescription: 'Guild Master Vault · +800 XP & +550 Coins',
    badgeTheme: 'from-violet-500/25 to-purple-500/15 border-violet-400/50 text-violet-300',
  },
  {
    id: 'rank-reward-s',
    fromRank: 'A Rank',
    toRank: 'S Rank',
    minLevel: 41,
    minCumulativeXp: getCumulativeXpForLevel(41),
    bonusXp: 1200,
    bonusCoins: 850,
    titleUnlocked: 'S-Rank Shadow Monarch',
    perkDescription: 'Shadow Monarch Treasury · +1,200 XP & +850 Coins',
    badgeTheme: 'from-amber-500/25 to-orange-500/15 border-amber-400/50 text-amber-300',
  },
  {
    id: 'rank-reward-national',
    fromRank: 'S Rank',
    toRank: 'National Level Hunter',
    minLevel: 56,
    minCumulativeXp: getCumulativeXpForLevel(56),
    bonusXp: 2000,
    bonusCoins: 1500,
    titleUnlocked: 'National Level Sovereign',
    perkDescription: 'Supreme Authority Cache · +2,000 XP & +1,500 Coins',
    badgeTheme: 'from-rose-500/25 to-amber-500/15 border-rose-400/50 text-rose-300',
  },
];

export interface RankUpMilestoneStatus extends RankUpMilestone {
  isUnlocked: boolean;
  isClaimed: boolean;
  canClaim: boolean;
  progressPercent: number;
  xpRemaining: number;
  levelsRemaining: number;
}

export function getRankUpMilestonesStatus(
  lifetimeXp: number,
  quests: Quest[] = []
): RankUpMilestoneStatus[] {
  const levelInfo = calculateLevelFromXp(lifetimeXp);
  const claimedIds = new Set(
    quests
      .filter((q) => q.status === 'completed' && q.id.startsWith('rank-reward-'))
      .map((q) => q.id)
  );

  return RANK_UP_MILESTONES.map((m) => {
    const isUnlocked = levelInfo.level >= m.minLevel;
    const isClaimed = claimedIds.has(m.id);
    const progressPercent =
      m.minCumulativeXp > 0
        ? Math.min(100, Math.round((lifetimeXp / m.minCumulativeXp) * 100))
        : 100;
    const xpRemaining = Math.max(0, m.minCumulativeXp - lifetimeXp);
    const levelsRemaining = Math.max(0, m.minLevel - levelInfo.level);

    return {
      ...m,
      isUnlocked,
      isClaimed,
      canClaim: isUnlocked && !isClaimed,
      progressPercent,
      xpRemaining,
      levelsRemaining,
    };
  });
}

/**
 * Automatically checks if crossing from `previousXp` to `newBaseXp` unlocks any new Rank-Up Milestones
 * (e.g. E Rank -> D Rank at Level 6) and returns the granted Rank-Up Rewards + completed Quest records.
 */
export function evaluateRankUpRewardsOnXpGain(
  previousXp: number,
  newBaseXp: number,
  existingQuests: Quest[],
  istDateKey: string = getIstDateKey()
): {
  unlockedMilestones: RankUpMilestone[];
  totalRankBonusXp: number;
  totalRankBonusCoins: number;
  newRankRewardQuests: Quest[];
} {
  const claimedIds = new Set(
    existingQuests
      .filter((q) => q.status === 'completed' && q.id.startsWith('rank-reward-'))
      .map((q) => q.id)
  );

  const afterLevel = calculateLevelFromXp(newBaseXp).level;
  const beforeLevel = calculateLevelFromXp(previousXp).level;

  const unlockedMilestones: RankUpMilestone[] = [];
  for (const milestone of RANK_UP_MILESTONES) {
    if (
      afterLevel >= milestone.minLevel &&
      (beforeLevel < milestone.minLevel || !claimedIds.has(milestone.id)) &&
      !claimedIds.has(milestone.id)
    ) {
      unlockedMilestones.push(milestone);
      claimedIds.add(milestone.id);
    }
  }

  const nowIso = new Date().toISOString();
  const newRankRewardQuests: Quest[] = unlockedMilestones.map((m) => ({
    id: m.id,
    title: `Rank-Up Reward: ${m.fromRank} → ${m.toRank}`,
    category: 'study',
    targetMinutes: 0,
    difficulty: 'Extreme',
    status: 'completed',
    xpReward: m.bonusXp,
    coinReward: m.bonusCoins,
    isCustom: false,
    createdAt: nowIso,
    completedAt: nowIso,
    completedIstDateKey: istDateKey,
  }));

  const totalRankBonusXp = unlockedMilestones.reduce(
    (sum, m) => sum + m.bonusXp,
    0
  );
  const totalRankBonusCoins = unlockedMilestones.reduce(
    (sum, m) => sum + m.bonusCoins,
    0
  );

  return {
    unlockedMilestones,
    totalRankBonusXp,
    totalRankBonusCoins,
    newRankRewardQuests,
  };
}

/**
 * Manually claims an unlocked Rank-Up Milestone reward if the Hunter has reached `minLevel`.
 */
export function claimRankUpReward(
  currentState: SystemState,
  milestoneId: string,
  istDateKey: string = getIstDateKey()
): {
  nextState: SystemState;
  claimedMilestone: RankUpMilestone | null;
} {
  const milestone = RANK_UP_MILESTONES.find((m) => m.id === milestoneId);
  if (!milestone) {
    return { nextState: currentState, claimedMilestone: null };
  }

  const currentLevel = calculateLevelFromXp(currentState.lifetimeXp).level;
  const alreadyClaimed = currentState.quests.some(
    (q) => q.id === milestone.id && q.status === 'completed'
  );
  if (currentLevel < milestone.minLevel || alreadyClaimed) {
    return { nextState: currentState, claimedMilestone: null };
  }

  const nowIso = new Date().toISOString();
  const rewardQuest: Quest = {
    id: milestone.id,
    title: `Rank-Up Reward: ${milestone.fromRank} → ${milestone.toRank}`,
    category: 'study',
    targetMinutes: 0,
    difficulty: 'Extreme',
    status: 'completed',
    xpReward: milestone.bonusXp,
    coinReward: milestone.bonusCoins,
    isCustom: false,
    createdAt: nowIso,
    completedAt: nowIso,
    completedIstDateKey: istDateKey,
  };

  const nextState: SystemState = {
    ...currentState,
    hunterTitle: milestone.titleUnlocked,
    lifetimeXp: currentState.lifetimeXp + milestone.bonusXp,
    lifetimeCoins: currentState.lifetimeCoins + milestone.bonusCoins,
    quests: [
      rewardQuest,
      ...currentState.quests.filter((q) => q.id !== milestone.id),
    ],
  };

  return {
    nextState,
    claimedMilestone: milestone,
  };
}

export interface RewardAllowanceStatus {
  rewardId: string;
  usedToday: number;
  dailyLimit: number;
  remainingToday: number;
  unitLabel: string;
}

export function getRewardAllowanceStatus(
  reward: RewardShopItem,
  transactions: CoinTransaction[],
  istDateKey: string = getIstDateKey()
): RewardAllowanceStatus {
  const todaysPurchases = transactions.filter(
    (t) => t.rewardId === reward.id && t.istDateKey === istDateKey
  );
  const usedToday = todaysPurchases.length;
  const remainingToday = Math.max(0, reward.dailyLimit - usedToday);

  return {
    rewardId: reward.id,
    usedToday,
    dailyLimit: reward.dailyLimit,
    remainingToday,
    unitLabel: reward.unitLabel,
  };
}

export const XP_RESET_INTERVAL_HOURS = 48; // Spendable XP resets every 48 hours (2 IST days at 04:00 AM IST)
const XP_48H_ANCHOR_UTC_DAY = Math.floor(Date.UTC(2026, 11, 2) / 86400000); // 2026-12-02

function parseIstDateKeyToUtcDay(istDateKey: string): number {
  const [y, m, d] = istDateKey.split('-').map((n) => parseInt(n, 10));
  if (!y || !m || !d) return XP_48H_ANCHOR_UTC_DAY;
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}

function formatUtcDayToIstDateKey(utcDay: number): string {
  const dt = new Date(utcDay * 86400000);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export interface Xp48HourCycleWindow {
  cycleKey: string;
  dayKeys: [string, string]; // 2 consecutive IST days = 48 hours
  startIstDateKey: string;
  endIstDateKey: string;
  nextResetIstDateKey: string; // Resets at 04:00 AM IST on this date
  dayNumberInCycle: 1 | 2;
}

/**
 * Computes the active 48-hour XP reset window (anchored to 04:00 AM IST) containing `istDateKey`.
 * Spendable XP carries over across Day 1 and Day 2 (48 hours total) and resets to 0 at 04:00 AM IST on `nextResetIstDateKey`.
 */
export function getXpCycleWindowForIstDate(
  istDateKey: string = getIstDateKey()
): Xp48HourCycleWindow {
  const dayNum = parseIstDateKeyToUtcDay(istDateKey);
  const cycleIndex = Math.floor((dayNum - XP_48H_ANCHOR_UTC_DAY) / 2);
  const startDayNum = XP_48H_ANCHOR_UTC_DAY + cycleIndex * 2;
  const startIstDateKey = formatUtcDayToIstDateKey(startDayNum);
  const endIstDateKey = formatUtcDayToIstDateKey(startDayNum + 1);
  const nextResetIstDateKey = formatUtcDayToIstDateKey(startDayNum + 2);
  const dayNumberInCycle: 1 | 2 = dayNum === startDayNum ? 1 : 2;

  return {
    cycleKey: `${startIstDateKey}..${endIstDateKey}`,
    dayKeys: [startIstDateKey, endIstDateKey],
    startIstDateKey,
    endIstDateKey,
    nextResetIstDateKey,
    dayNumberInCycle,
  };
}

/**
 * Computes exact hours and minutes remaining until the next 48-hour XP reset at 04:00 AM IST.
 */
export function getXp48HourCountdown(now: Date = new Date()): {
  hoursRemaining: number;
  minutesRemaining: number;
  nextResetIstDateKey: string;
  formatted: string;
} {
  const currentIst = getIstDateKey(now);
  const windowInfo = getXpCycleWindowForIstDate(currentIst);
  const [ry, rm, rd] = windowInfo.nextResetIstDateKey
    .split('-')
    .map((n) => parseInt(n, 10));
  // 04:00 AM IST = 00:00 UTC + (4 - 5.5) hours = 00:00 UTC - 1.5 hours
  const nextResetUtcMs =
    Date.UTC(ry, rm - 1, rd, 0, 0, 0) + (DAILY_RESET_HOUR_IST - 5.5) * 3600000;
  const msRemaining = Math.max(0, nextResetUtcMs - now.getTime());
  const totalMinutes = Math.floor(msRemaining / 60000);
  const hoursRemaining = Math.floor(totalMinutes / 60);
  const minutesRemaining = totalMinutes % 60;

  return {
    hoursRemaining,
    minutesRemaining,
    nextResetIstDateKey: windowInfo.nextResetIstDateKey,
    formatted: `${hoursRemaining}h ${minutesRemaining}m`,
  };
}

/**
 * Computes Spendable XP Wallet (never auto-refreshes or expires after 48 hours).
 * - Earned XP: sum of all XP from tasks & quests completed across all days.
 * - Spent XP: sum of all XP spent in the Entertainment Portal + any explicit manual/penalty forfeit.
 * - Available Spendable XP: Math.max(0, earnedAllTimeXp - (txXpSpentAllTime + manualForfeitAllTime)).
 */
export interface DailyXpWalletInfo {
  istDateKey: string;
  cycleWindow: Xp48HourCycleWindow;
  earnedTodayXp: number; // Total earned Spendable XP
  spentTodayXp: number; // Total Spendable XP spent on portal
  availableTodayXp: number; // Currently available Spendable XP (never auto-resets)
  expiredPreviousDaysXp: number; // Always 0 since 48-hour XP auto-refresh is removed
}

export function getDailyXpWallet(
  sessions: ActivitySession[],
  quests: Quest[],
  transactions: CoinTransaction[],
  dailyBonusTracker: Record<string, DailyBonusRecord> = {},
  istDateKey: string = getIstDateKey()
): DailyXpWalletInfo {
  const cycleWindow = getXpCycleWindowForIstDate(istDateKey);

  const earnedAllTimeXp =
    sessions.reduce((sum, s) => sum + s.xpEarned + (s.bonusXpEarned || 0), 0) +
    quests
      .filter((q) => q.status === 'completed')
      .reduce((sum, q) => sum + q.xpReward, 0);

  const txXpSpentAllTime = transactions
    .filter((t) => t.currency === 'xp' || t.costXp > 0)
    .reduce((sum, t) => sum + (t.costXp || 0), 0);

  const manualForfeitAllTime = Object.values(dailyBonusTracker).reduce(
    (sum, rec) => sum + (rec?.manualXpForfeited || 0),
    0
  );

  const availableSpendableXp = Math.max(
    0,
    earnedAllTimeXp - (txXpSpentAllTime + manualForfeitAllTime)
  );

  return {
    istDateKey,
    cycleWindow,
    earnedTodayXp: earnedAllTimeXp,
    spentTodayXp: txXpSpentAllTime,
    availableTodayXp: availableSpendableXp,
    expiredPreviousDaysXp: 0,
  };
}

/**
 * Validates purchasing an entertainment reward using either Spendable XP ('xp') or Lifetime Coins ('coins').
 */
export function validatePortalPurchase(
  reward: RewardShopItem,
  currency: PaymentCurrency,
  availableTodayXp: number,
  lifetimeCoins: number,
  transactions: CoinTransaction[],
  istDateKey: string = getIstDateKey()
): { canPurchase: boolean; reason?: string } {
  const allowance = getRewardAllowanceStatus(reward, transactions, istDateKey);
  if (allowance.remainingToday <= 0) {
    return {
      canPurchase: false,
      reason: `Daily limit reached (${allowance.usedToday}/${allowance.dailyLimit} used today)`,
    };
  }

  if (currency === 'xp') {
    const xpCost = reward.costXp || reward.costCoins * 2;
    if (availableTodayXp < xpCost) {
      return {
        canPurchase: false,
        reason: `Need ${xpCost} Spendable XP (You have ${availableTodayXp} XP)`,
      };
    }
    return { canPurchase: true };
  }

  if (lifetimeCoins < reward.costCoins) {
    return {
      canPurchase: false,
      reason: `Need ${reward.costCoins} Coins (You have ${lifetimeCoins} Coins)`,
    };
  }
  return { canPurchase: true };
}

/**
 * Legacy helper alias for coin purchase validation
 */
export function validateCoinPurchase(
  reward: RewardShopItem,
  lifetimeCoins: number,
  transactions: CoinTransaction[],
  istDateKey: string = getIstDateKey()
): { canPurchase: boolean; reason?: string } {
  return validatePortalPurchase(
    reward,
    'coins',
    0,
    lifetimeCoins,
    transactions,
    istDateKey
  );
}

export interface DaySummaryStats {
  istDateKey: string;
  label: string;
  totalMinutes: number;
  dailyPoints: number;
  xpEarned: number;
  xpSpent: number;
  unusedXp: number;
  coinsEarned: number;
  coinsSpent: number;
  questsCompleted: number;
  targetCompleted: boolean;
  targetProgressPercent: number;
  categoryMinutes: Record<string, number>;
}

export function getDaySummaryStats(
  istDateKey: string,
  sessions: ActivitySession[],
  quests: Quest[],
  transactions: CoinTransaction[],
  dailyTargetMinutes: number = 300,
  label: string = istDateKey
): DaySummaryStats {
  const daySessions = sessions.filter((s) => s.istDateKey === istDateKey);
  const dayQuests = quests.filter(
    (q) => q.status === 'completed' && q.completedIstDateKey === istDateKey
  );
  const dayTx = transactions.filter((t) => t.istDateKey === istDateKey);

  const categoryMinutes: Record<string, number> = {};
  let totalMinutes = 0;
  let dailyPoints = 0;
  let sessionXp = 0;
  let sessionCoins = 0;

  for (const s of daySessions) {
    totalMinutes += s.durationMinutes;
    dailyPoints += s.dailyPointsEarned;
    sessionXp += s.xpEarned + (s.bonusXpEarned || 0);
    sessionCoins += s.coinsEarned + (s.bonusCoinsEarned || 0);
    categoryMinutes[s.category] = (categoryMinutes[s.category] || 0) + s.durationMinutes;
  }

  const questXp = dayQuests.reduce((sum, q) => sum + q.xpReward, 0);
  const questCoins = dayQuests.reduce((sum, q) => sum + q.coinReward, 0);
  const coinsSpent = dayTx
    .filter((t) => t.currency === 'coins' || (!t.currency && t.costCoins > 0))
    .reduce((sum, t) => sum + t.costCoins, 0);
  const xpSpent = dayTx
    .filter((t) => t.currency === 'xp')
    .reduce((sum, t) => sum + (t.costXp || 0), 0);

  const xpEarned = sessionXp + questXp;
  const unusedXp = Math.max(0, xpEarned - xpSpent);

  const targetProgressPercent =
    dailyTargetMinutes > 0
      ? Math.min(100, Math.round((totalMinutes / dailyTargetMinutes) * 100))
      : 100;

  return {
    istDateKey,
    label,
    totalMinutes: Math.round(totalMinutes),
    dailyPoints: Math.round(dailyPoints),
    xpEarned,
    xpSpent,
    unusedXp,
    coinsEarned: sessionCoins + questCoins,
    coinsSpent,
    questsCompleted: dayQuests.length,
    targetCompleted: totalMinutes >= dailyTargetMinutes,
    targetProgressPercent,
    categoryMinutes,
  };
}

/**
 * Generates last N days summary in IST ending today.
 */
export function getRecentDaysStats(
  daysCount: number,
  sessions: ActivitySession[],
  quests: Quest[],
  transactions: CoinTransaction[],
  dailyTargetMinutes: number = 300,
  referenceDate: Date = new Date()
): DaySummaryStats[] {
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const results: DaySummaryStats[] = [];

  for (let i = daysCount - 1; i >= 0; i--) {
    const d = new Date(referenceDate.getTime() - i * 86400000);
    const key = getIstDateKey(d);
    const label = i === 0 ? 'Today' : dayNames[d.getDay()];
    results.push(
      getDaySummaryStats(key, sessions, quests, transactions, dailyTargetMinutes, label)
    );
  }
  return results;
}

/**
 * Formats total minutes into readable hours and minutes, e.g. "4h 30m" or "45m"
 */
export function formatDurationMinutes(totalMinutes: number): string {
  const rounded = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(rounded / 60);
  const mins = rounded % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

/**
 * Formats total minutes into clean hours display, e.g., "12.5 HOURS" or "3.0 hrs"
 */
export function formatTotalHours(totalMinutes: number, uppercase = false): string {
  const safe = Math.max(0, totalMinutes);
  const hours = safe / 60;
  const formatted = hours % 1 === 0 ? String(hours) : hours.toFixed(1);
  return uppercase ? `${formatted} HOURS` : `${formatted} hrs`;
}

export const DEFAULT_QUESTS: Quest[] = [
  {
    id: 'quest-1',
    title: 'Complete 2 hours of exam preparation',
    category: 'study',
    targetMinutes: 120,
    difficulty: 'Hard',
    status: 'active',
    xpReward: 90,
    coinReward: 45,
    isCustom: false,
    createdAt: '2026-12-02T00:00:00.000Z',
  },
  {
    id: 'quest-2',
    title: 'Research 5 e-commerce products',
    category: 'business',
    targetMinutes: 60,
    difficulty: 'Medium',
    status: 'active',
    xpReward: 50,
    coinReward: 25,
    isCustom: false,
    createdAt: '2026-12-02T00:00:00.000Z',
  },
  {
    id: 'quest-3',
    title: 'Edit one complete video in CapCut',
    category: 'capcut',
    targetMinutes: 90,
    difficulty: 'Medium',
    status: 'active',
    xpReward: 65,
    coinReward: 30,
    isCustom: false,
    createdAt: '2026-12-02T00:00:00.000Z',
  },
  {
    id: 'quest-4',
    title: 'Practise Japanese speaking for 30 minutes',
    category: 'language',
    targetMinutes: 30,
    difficulty: 'Easy',
    status: 'available',
    xpReward: 30,
    coinReward: 15,
    isCustom: false,
    createdAt: '2026-12-02T00:00:00.000Z',
  },
  {
    id: 'quest-5',
    title: 'Generate 20 potential printing business leads',
    category: 'fathers_business',
    targetMinutes: 90,
    difficulty: 'Hard',
    status: 'active',
    xpReward: 85,
    coinReward: 40,
    isCustom: false,
    createdAt: '2026-12-02T00:00:00.000Z',
  },
  {
    id: 'quest-6',
    title: 'Complete a workout',
    category: 'workout',
    targetMinutes: 45,
    difficulty: 'Medium',
    status: 'available',
    xpReward: 50,
    coinReward: 25,
    isCustom: false,
    createdAt: '2026-12-02T00:00:00.000Z',
  },
  {
    id: 'quest-7',
    title: 'Complete a 5-hour full productivity day',
    category: 'study',
    targetMinutes: 300,
    difficulty: 'Extreme',
    status: 'available',
    xpReward: 200,
    coinReward: 100,
    isCustom: false,
    createdAt: '2026-12-02T00:00:00.000Z',
  },
];

export const MIN_STUDY_OR_BUSINESS_MINUTES = 120; // 2 hours minimum study or business goal

export interface DailyPenaltySurvivalStatus {
  istDateKey: string;
  workoutMinutes: number;
  workoutCompleted: boolean;
  studyMinutes: number;
  businessMinutes: number;
  studyOrBusinessMinutes: number;
  requiredStudyOrBusinessMinutes: number;
  studyOrBusinessCompleted: boolean;
  studyOrBusinessProgressPercent: number;
  remainingStudyOrBusinessMinutes: number;
  isPenaltyAvoided: boolean;
  missingRequirements: string[];
  todayEarnedXp: number;
  todayEarnedCoins: number;
  penaltyXpAtRisk: number;
  penaltyCoinsAtRisk: number;
  netTodayXpAfterPenalty: number;
  netTodayCoinsAfterPenalty: number;
}

/**
 * Evaluates whether the Hunter has met the two mandatory Daily Penalty Survival requirements for `istDateKey`:
 * 1. Completed a Workout today (workout session or workout quest).
 * 2. Completed at least 2 hours (120 minutes) combined of Study or Business (Study, Business & E-Commerce, or Father's Business).
 * Failure to complete BOTH results in a 50% deduction of BOTH the XP and Coins received that day.
 */
export function getDailyPenaltyStatus(
  istDateKey: string,
  sessions: ActivitySession[],
  quests: Quest[] = [],
  requiredStudyOrBusinessMinutes: number = MIN_STUDY_OR_BUSINESS_MINUTES
): DailyPenaltySurvivalStatus {
  const daySessions = sessions.filter((s) => s.istDateKey === istDateKey);
  const dayQuests = quests.filter(
    (q) => q.status === 'completed' && q.completedIstDateKey === istDateKey
  );

  const workoutMinutes = daySessions
    .filter((s) => s.category === 'workout')
    .reduce((sum, s) => sum + s.durationMinutes, 0);
  const workoutQuestDone = dayQuests.some((q) => q.category === 'workout');
  const workoutCompleted = workoutMinutes > 0 || workoutQuestDone;

  const studyMinutes = daySessions
    .filter((s) => s.category === 'study')
    .reduce((sum, s) => sum + s.durationMinutes, 0);

  const businessMinutes = daySessions
    .filter(
      (s) => s.category === 'business' || s.category === 'fathers_business'
    )
    .reduce((sum, s) => sum + s.durationMinutes, 0);

  const studyOrBusinessMinutes = studyMinutes + businessMinutes;
  const studyOrBusinessCompleted =
    studyOrBusinessMinutes >= requiredStudyOrBusinessMinutes;

  const studyOrBusinessProgressPercent =
    requiredStudyOrBusinessMinutes > 0
      ? Math.min(
          100,
          Math.round(
            (studyOrBusinessMinutes / requiredStudyOrBusinessMinutes) * 100
          )
        )
      : 100;

  const remainingStudyOrBusinessMinutes = Math.max(
    0,
    requiredStudyOrBusinessMinutes - studyOrBusinessMinutes
  );

  const missingRequirements: string[] = [];
  if (!workoutCompleted) {
    missingRequirements.push('Missing Daily Workout');
  }
  if (!studyOrBusinessCompleted) {
    missingRequirements.push(
      `Missing ${formatDurationMinutes(remainingStudyOrBusinessMinutes)} of 2-Hour Study/Business Goal`
    );
  }

  const todayEarnedXp =
    daySessions.reduce(
      (sum, s) => sum + (s.xpEarned || 0) + (s.bonusXpEarned || 0),
      0
    ) + dayQuests.reduce((sum, q) => sum + (q.xpReward || 0), 0);

  const todayEarnedCoins =
    daySessions.reduce(
      (sum, s) => sum + (s.coinsEarned || 0) + (s.bonusCoinsEarned || 0),
      0
    ) + dayQuests.reduce((sum, q) => sum + (q.coinReward || 0), 0);

  const isPenaltyAvoided = workoutCompleted && studyOrBusinessCompleted;
  const penaltyXpAtRisk = isPenaltyAvoided ? 0 : Math.floor(todayEarnedXp * 0.5);
  const penaltyCoinsAtRisk = isPenaltyAvoided
    ? 0
    : Math.floor(todayEarnedCoins * 0.5);

  return {
    istDateKey,
    workoutMinutes,
    workoutCompleted,
    studyMinutes,
    businessMinutes,
    studyOrBusinessMinutes,
    requiredStudyOrBusinessMinutes,
    studyOrBusinessCompleted,
    studyOrBusinessProgressPercent,
    remainingStudyOrBusinessMinutes,
    isPenaltyAvoided,
    missingRequirements,
    todayEarnedXp,
    todayEarnedCoins,
    penaltyXpAtRisk,
    penaltyCoinsAtRisk,
    netTodayXpAfterPenalty: Math.max(0, todayEarnedXp - penaltyXpAtRisk),
    netTodayCoinsAfterPenalty: Math.max(
      0,
      todayEarnedCoins - penaltyCoinsAtRisk
    ),
  };
}

/**
 * Deducts 50% of BOTH the XP and Coins received on `targetIstDateKey`
 * for failing the mandatory Daily Workout + 2-Hour Study/Business directive.
 * Previous days' earned XP and Coins are protected, and unlocked Character Levels are never demoted.
 */
export function applyFiftyPercentPenalty(
  currentState: SystemState,
  targetIstDateKey: string = getIstDateKey(),
  customReason?: string
): {
  nextState: SystemState;
  penaltyRecord: PenaltyRecord;
} {
  const survival = getDailyPenaltyStatus(
    targetIstDateKey,
    currentState.sessions,
    currentState.quests
  );

  // Calculate 50% of BOTH XP and Coins received on that specific day
  const targetDayXpPenalty = Math.floor(survival.todayEarnedXp * 0.5);
  const targetDayCoinsPenalty = Math.floor(survival.todayEarnedCoins * 0.5);

  // Cap at the remaining un-penalized portion for this day so repeated clicks never deduct more than 50% of that day's rewards
  const existingDayPenalties = (currentState.penaltyHistory || []).filter(
    (p) => p.istDateKey === targetIstDateKey
  );
  const alreadyDeductedTodayXp = existingDayPenalties.reduce(
    (sum, p) => sum + (p.todayXpDeducted || 0),
    0
  );
  const alreadyDeductedTodayCoins = existingDayPenalties.reduce(
    (sum, p) => sum + (p.coinsDeducted || 0),
    0
  );

  const todayXpDeducted = Math.max(
    0,
    targetDayXpPenalty - alreadyDeductedTodayXp
  );
  const coinsDeducted = Math.max(
    0,
    targetDayCoinsPenalty - alreadyDeductedTodayCoins
  );

  // Calculate current Character Level floor so a penalty never demotes an unlocked Hunter Level (e.g. Level 2 never drops to Level 1)
  const currentLevelInfo = calculateLevelFromXp(currentState.lifetimeXp);
  const currentLevelFloorXp = Math.max(
    0,
    currentState.lifetimeXp - currentLevelInfo.currentLevelXp
  );

  const remainingXp = Math.max(
    currentLevelFloorXp,
    currentState.lifetimeXp - todayXpDeducted
  );
  const xpDeducted = todayXpDeducted;
  const remainingCoins = Math.max(0, currentState.lifetimeCoins - coinsDeducted);

  const reason =
    customReason ||
    (survival.missingRequirements.length > 0
      ? `Penalty Zone: ${survival.missingRequirements.join(' & ')}`
      : 'Penalty Zone: Incomplete Workout & 2-Hour Study/Business Goal');

  const record: PenaltyRecord = {
    id: `penalty-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    istDateKey: targetIstDateKey,
    reason,
    xpDeducted,
    todayXpDeducted,
    coinsDeducted,
    remainingXp,
    remainingCoins,
    appliedAt: new Date().toISOString(),
  };

  const existingDayBonus = currentState.dailyBonusTracker[targetIstDateKey] || {
    fiveHourMilestoneClaimed: false,
    overtimeBlocksClaimed: 0,
    manualXpForfeited: 0,
    penaltyApplied: false,
  };

  const nextState: SystemState = {
    ...currentState,
    lifetimeXp: remainingXp,
    lifetimeCoins: remainingCoins,
    dailyBonusTracker: {
      ...currentState.dailyBonusTracker,
      [targetIstDateKey]: {
        ...existingDayBonus,
        manualXpForfeited:
          (existingDayBonus.manualXpForfeited || 0) + todayXpDeducted,
        penaltyApplied: true,
      },
    },
    penaltyHistory: [record, ...(currentState.penaltyHistory || [])],
  };

  return {
    nextState,
    penaltyRecord: record,
  };
}

/**
 * Refunds any 50% penalty applied on `targetIstDateKey` (for example, when the Hunter finishes
 * their Workout + 2-Hour Study/Business later that day or clicks Refund Today's Penalty).
 */
export function refundDailyPenalty(
  currentState: SystemState,
  targetIstDateKey: string = getIstDateKey()
): {
  nextState: SystemState;
  refundedXp: number;
  refundedCoins: number;
} {
  const dayPenalties = (currentState.penaltyHistory || []).filter(
    (p) => p.istDateKey === targetIstDateKey
  );
  const refundedXp = dayPenalties.reduce(
    (sum, p) => sum + (p.todayXpDeducted || p.xpDeducted || 0),
    0
  );
  const refundedCoins = dayPenalties.reduce(
    (sum, p) => sum + (p.coinsDeducted || 0),
    0
  );

  const existingDayBonus = currentState.dailyBonusTracker[targetIstDateKey] || {
    fiveHourMilestoneClaimed: false,
    overtimeBlocksClaimed: 0,
    manualXpForfeited: 0,
    penaltyApplied: false,
  };

  const nextState: SystemState = {
    ...currentState,
    lifetimeXp: currentState.lifetimeXp + refundedXp,
    lifetimeCoins: currentState.lifetimeCoins + refundedCoins,
    dailyBonusTracker: {
      ...currentState.dailyBonusTracker,
      [targetIstDateKey]: {
        ...existingDayBonus,
        manualXpForfeited: Math.max(
          0,
          (existingDayBonus.manualXpForfeited || 0) - refundedXp
        ),
        penaltyApplied: false,
      },
    },
    penaltyHistory: (currentState.penaltyHistory || []).filter(
      (p) => p.istDateKey !== targetIstDateKey
    ),
  };

  return {
    nextState,
    refundedXp,
    refundedCoins,
  };
}

/**
 * Initializes Akshat at Level 1 (E Rank), 0 XP, while preserving any existing Coins (default 0 if brand new).
 * Coins are NEVER reset when resetting XP.
 */
export function createInitialSystemState(preservedCoins: number = 0): SystemState {
  return {
    version: 3,
    hunterName: 'Akshat',
    hunterTitle: 'Shadow Monarch',
    lifetimeXp: 0,
    lifetimeCoins: Math.max(0, preservedCoins),
    dailyPointsPer30Min: 10,
    dailyTargetMinutes: 420, // 7 hours per day default (customizable to 5h, 7h, 8h, etc.)
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c, tasks: [...c.tasks] })),
    sessions: [],
    quests: DEFAULT_QUESTS.map((q) => ({ ...q, status: q.status === 'completed' ? 'active' : q.status })),
    rewardsCatalog: DEFAULT_REWARDS_CATALOG.map((r) => ({ ...r })),
    transactions: [],
    dailyBonusTracker: {},
    penaltyHistory: [],
    lastActiveIstDate: getIstDateKey(),
  };
}

/**
 * Resets ONLY XP (Today's Spendable XP and Character Level XP to 0) while strictly preserving
 * 100% of the player's Coins (`lifetimeCoins`), custom categories, custom rewards, and productive hours.
 * Coins are NEVER reset.
 */
export function resetXpOnlyKeepCoins(currentState: SystemState): SystemState {
  return {
    ...currentState,
    lifetimeXp: 0,
    lifetimeCoins: Math.max(0, currentState.lifetimeCoins),
    sessions: currentState.sessions.map((s) => ({
      ...s,
      xpEarned: 0,
      bonusXpEarned: 0,
    })),
    quests: currentState.quests.map((q) =>
      q.status === 'completed'
        ? {
            ...q,
            status: 'active',
            completedAt: undefined,
            completedIstDateKey: undefined,
          }
        : q
    ),
    transactions: currentState.transactions.filter((t) => t.currency === 'coins'),
    dailyBonusTracker: {},
  };
}

/**
 * Loads saved state (version 3) or normalizes imported backup JSON.
 */
export function migrateOrLoadState(raw: unknown): SystemState {
  const defaultState = createInitialSystemState();
  if (!raw || typeof raw !== 'object') {
    return defaultState;
  }

  const obj = raw as Record<string, unknown>;
  const rawRewards = Array.isArray(obj.rewardsCatalog)
    ? (obj.rewardsCatalog as RewardShopItem[])
    : defaultState.rewardsCatalog;

  const normalizedRewards: RewardShopItem[] = rawRewards.map((r) => ({
    ...r,
    costXp: typeof r.costXp === 'number' ? r.costXp : (r.costCoins || 20) * 2,
    durationMinutes: typeof r.durationMinutes === 'number' ? r.durationMinutes : 20,
  }));

  const rawSessions = Array.isArray(obj.sessions)
    ? (obj.sessions as ActivitySession[])
    : [];
  const rawQuests = Array.isArray(obj.quests)
    ? (obj.quests as Quest[])
    : defaultState.quests;
  const rawTransactions = Array.isArray(obj.transactions)
    ? (obj.transactions as CoinTransaction[])
    : [];

  // Permanent Lifetime Level XP is derived strictly from actual logged sessions & completed quests.
  const totalEarnedXp =
    rawSessions.reduce(
      (sum, s) => sum + (s.xpEarned || 0) + (s.bonusXpEarned || 0),
      0
    ) +
    rawQuests
      .filter((q) => q.status === 'completed')
      .reduce((sum, q) => sum + (q.xpReward || 0), 0);

  const hasLoggedWork =
    rawSessions.length > 0 ||
    rawQuests.some((q) => q.status === 'completed');

  // If the Hunter has logged work (Akshat's active account), compute Lifetime Level XP strictly from totalEarnedXp
  // (with a 100 XP Level 2 floor when totalEarnedXp >= 60), discarding any inflated Level 7-8 XP from the previous sync loop.
  const restoredLifetimeXp = hasLoggedWork
    ? totalEarnedXp >= 60 && totalEarnedXp < 100
      ? 100
      : totalEarnedXp
    : 0;

  // Restore full unspent Coins from sessions & quests minus actual Coin portal purchases
  // (reversing any automatic 50% penalty Coin deductions)
  const totalEarnedCoins =
    rawSessions.reduce(
      (sum, s) => sum + (s.coinsEarned || 0) + (s.bonusCoinsEarned || 0),
      0
    ) +
    rawQuests
      .filter((q) => q.status === 'completed')
      .reduce((sum, q) => sum + (q.coinReward || 0), 0);
  const totalSpentCoins = rawTransactions
    .filter((t) => t.currency === 'coins')
    .reduce((sum, t) => sum + (t.costCoins || 0), 0);
  const rawLifetimeCoins =
    typeof obj.lifetimeCoins === 'number' ? obj.lifetimeCoins : 0;
  const restoredLifetimeCoins = Math.max(
    rawLifetimeCoins,
    Math.max(0, totalEarnedCoins - totalSpentCoins)
  );

  // Clean dailyBonusTracker to remove any 50% penalty forfeit that reduced Entertainment Portal Spendable XP
  const cleanedBonusTracker: Record<string, DailyBonusRecord> = {};
  if (obj.dailyBonusTracker && typeof obj.dailyBonusTracker === 'object') {
    for (const [dayKey, rec] of Object.entries(
      obj.dailyBonusTracker as Record<string, DailyBonusRecord>
    )) {
      if (rec && typeof rec === 'object') {
        cleanedBonusTracker[dayKey] = {
          fiveHourMilestoneClaimed: Boolean(rec.fiveHourMilestoneClaimed),
          overtimeBlocksClaimed: rec.overtimeBlocksClaimed || 0,
          manualXpForfeited: 0,
          penaltyApplied: false,
        };
      }
    }
  }

  // Upgrade old 300-minute (5-hour) default to 420 minutes (7 hours per day), while preserving any custom target hours
  const rawTargetMins =
    typeof obj.dailyTargetMinutes === 'number' ? obj.dailyTargetMinutes : 420;
  const effectiveDailyTargetMinutes =
    rawTargetMins === 300 || rawTargetMins < 30 ? 420 : rawTargetMins;

  return {
    ...defaultState,
    ...obj,
    version: 3,
    hunterName:
      typeof obj.hunterName === 'string' && obj.hunterName.trim()
        ? obj.hunterName
        : 'Akshat',
    lifetimeXp: Math.max(0, restoredLifetimeXp),
    lifetimeCoins: Math.max(0, restoredLifetimeCoins),
    dailyTargetMinutes: effectiveDailyTargetMinutes,
    categories:
      Array.isArray(obj.categories) && obj.categories.length >= 6
        ? (obj.categories as CategoryDefinition[])
        : defaultState.categories,
    sessions: rawSessions,
    quests: rawQuests,
    rewardsCatalog: normalizedRewards,
    transactions: rawTransactions,
    dailyBonusTracker: cleanedBonusTracker,
    penaltyHistory: [],
    lastActiveIstDate: getIstDateKey(),
  };
}


