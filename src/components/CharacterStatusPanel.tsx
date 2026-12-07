import React from 'react';
import {
  Award,
  BookOpen,
  Briefcase,
  Building2,
  Coins,
  Dumbbell,
  Film,
  Languages,
  Layers,
  Shield,
  Sparkles,
  Clock,
  CheckCircle2,
  Crown,
  Gift,
  Lock,
} from 'lucide-react';
import {
  calculateLevelFromXp,
  formatDurationMinutes,
  formatTotalHours,
  getRankUpMilestonesStatus,
  type ActivitySession,
  type CategoryDefinition,
  type Quest,
} from '../lib/levelingEngine';

interface CharacterStatusPanelProps {
  hunterName: string;
  hunterTitle: string;
  lifetimeXp: number;
  lifetimeCoins: number;
  categories: CategoryDefinition[];
  sessions: ActivitySession[];
  quests: Quest[];
  onClaimRankUpReward?: (milestoneId: string) => void;
}

export const CharacterStatusPanel: React.FC<CharacterStatusPanelProps> = ({
  hunterName,
  hunterTitle,
  lifetimeXp,
  lifetimeCoins,
  categories,
  sessions,
  quests,
  onClaimRankUpReward,
}) => {
  const levelInfo = calculateLevelFromXp(lifetimeXp);
  const rankMilestones = getRankUpMilestonesStatus(lifetimeXp, quests);
  const totalProductiveMinutes = sessions.reduce((sum, s) => sum + s.durationMinutes, 0);
  const completedQuestsCount = quests.filter(
    (q) => q.status === 'completed' && !q.id.startsWith('rank-reward-')
  ).length;

  // Compute category-wise minutes
  const categoryMinutesMap: Record<string, number> = {};
  for (const c of categories) {
    categoryMinutesMap[c.id] = 0;
  }
  for (const s of sessions) {
    categoryMinutesMap[s.category] = (categoryMinutesMap[s.category] || 0) + s.durationMinutes;
  }

  const getCategoryIcon = (catId: string) => {
    switch (catId) {
      case 'study':
        return <BookOpen className="w-4 h-4 text-sky-400" />;
      case 'business':
        return <Briefcase className="w-4 h-4 text-indigo-400" />;
      case 'capcut':
        return <Film className="w-4 h-4 text-cyan-400" />;
      case 'language':
        return <Languages className="w-4 h-4 text-violet-400" />;
      case 'fathers_business':
        return <Building2 className="w-4 h-4 text-amber-400" />;
      case 'workout':
        return <Dumbbell className="w-4 h-4 text-emerald-400" />;
      default:
        return <Layers className="w-4 h-4 text-sky-400" />;
    }
  };

  // Dynamic Skills calculated from real hours in each category (1 Skill Level per 60 mins invested)
  const skills = [
    {
      name: 'Scholarly Intellect & Focus',
      domain: 'Study',
      minutes: categoryMinutesMap['study'] || 0,
    },
    {
      name: 'E-Commerce & Market Strategy',
      domain: 'Business & E-Commerce',
      minutes: categoryMinutesMap['business'] || 0,
    },
    {
      name: 'Visual Storytelling & CapCut Craft',
      domain: 'CapCut Editing',
      minutes: categoryMinutesMap['capcut'] || 0,
    },
    {
      name: 'Multilingual Communication',
      domain: 'Language Learning',
      minutes: categoryMinutesMap['language'] || 0,
    },
    {
      name: 'Printing Operations & Client Acquisition',
      domain: "Father's Business",
      minutes: categoryMinutesMap['fathers_business'] || 0,
    },
    {
      name: 'Physical Strength & Stamina',
      domain: 'Workout',
      minutes: categoryMinutesMap['workout'] || 0,
    },
  ].map((sk) => {
    const skillLevel = Math.max(1, Math.floor(sk.minutes / 60) + 1);
    const progressToNext = Math.min(100, Math.round(((sk.minutes % 60) / 60) * 100));
    return {
      ...sk,
      skillLevel,
      progressToNext,
    };
  });

  // Real calculated achievements
  const activeCategoriesCount = Object.values(categoryMinutesMap).filter((m) => m > 0).length;
  const achievements = [
    {
      id: 'ach-awakened',
      title: 'Awakened Player',
      description: 'Complete at least 1 productive task session in the System.',
      unlocked: sessions.length >= 1,
    },
    {
      id: 'ach-5hours-total',
      title: 'Dedicated Grinder (5+ Hours)',
      description: 'Accumulate at least 5 hours of Total Time Invested.',
      unlocked: totalProductiveMinutes >= 300,
    },
    {
      id: 'ach-multi-domain',
      title: 'All-Rounder Monarch',
      description: 'Log productive time across at least 4 distinct life categories.',
      unlocked: activeCategoriesCount >= 4,
    },
    {
      id: 'ach-quest-slayer',
      title: 'Quest Conqueror',
      description: 'Complete quests on the Quest Board to earn bonus rewards.',
      unlocked: completedQuestsCount >= 1,
    },
    {
      id: 'ach-coin-treasury',
      title: 'Shadow Treasury (100+ Coins)',
      description: 'Hold at least 100 Lifetime Coins in your balance.',
      unlocked: lifetimeCoins >= 100,
    },
    {
      id: 'ach-rank-up',
      title: 'Beyond E-Rank (Level 6+)',
      description: 'Advance to D Rank or higher through permanent Lifetime XP.',
      unlocked: levelInfo.level >= 6,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Main Solo Leveling PLAYER STATUS Window */}
      <div className="system-panel-active rounded-2xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-sky-500/30">
          <div>
            <div className="text-xs font-mono-tabular text-sky-400 tracking-widest uppercase">
              SYSTEM STATUS WINDOW
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight mt-1">
              PLAYER STATUS
            </h2>
          </div>

          <div className="flex items-center gap-2 text-xs font-mono-tabular text-sky-300 bg-slate-950/90 px-4 py-2 rounded-xl border border-sky-500/30">
            <Shield className="w-4 h-4 text-sky-400" />
            <span>CLASS: {hunterTitle.toUpperCase()}</span>
          </div>
        </div>

        {/* Core Status Grid (Authentic Solo Leveling Readout) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-6 items-stretch">
          {/* Left 5 Cols: Canonical Player Status Block */}
          <div className="lg:col-span-5 p-6 rounded-2xl bg-slate-950/90 border border-sky-500/35 flex flex-col justify-between space-y-4 font-mono-tabular">
            <div className="space-y-3">
              <div className="flex items-center justify-between py-2 border-b border-slate-800/90">
                <span className="text-xs text-slate-400">NAME:</span>
                <span
                  className="text-lg font-bold text-white tracking-wide"
                  data-testid="status-player-name"
                >
                  {hunterName.toUpperCase()}
                </span>
              </div>

              <div className="flex items-center justify-between py-2 border-b border-slate-800/90">
                <span className="text-xs text-slate-400">LEVEL:</span>
                <span
                  className="text-lg font-bold text-sky-300"
                  data-testid="status-player-level"
                >
                  {levelInfo.level}
                </span>
              </div>

              <div className="flex items-center justify-between py-2 border-b border-slate-800/90">
                <span className="text-xs text-slate-400">RANK:</span>
                <span
                  className="text-base font-bold text-sky-300"
                  data-testid="status-player-rank"
                >
                  {levelInfo.rank.toUpperCase()}
                </span>
              </div>

              <div className="flex items-center justify-between py-2 border-b border-slate-800/90">
                <span className="text-xs text-slate-400">TOTAL XP:</span>
                <span
                  className="text-base font-bold text-white"
                  data-testid="status-total-xp"
                >
                  {lifetimeXp.toLocaleString()} XP
                </span>
              </div>

              <div className="flex items-center justify-between py-2 border-b border-slate-800/90">
                <span className="text-xs text-slate-400">TOTAL COINS:</span>
                <span
                  className="text-base font-bold text-amber-300"
                  data-testid="status-total-coins"
                >
                  {lifetimeCoins.toLocaleString()} COINS
                </span>
              </div>

              <div className="flex items-center justify-between py-2 border-b border-slate-800/90">
                <span className="text-xs text-slate-400">TOTAL TIME INVESTED:</span>
                <span
                  className="text-base font-bold text-emerald-300"
                  data-testid="status-total-time"
                >
                  {formatTotalHours(totalProductiveMinutes, true)} ({formatDurationMinutes(totalProductiveMinutes)})
                </span>
              </div>

              <div className="flex items-center justify-between py-2">
                <span className="text-xs text-slate-400">COMPLETED QUESTS:</span>
                <span className="text-base font-bold text-white">
                  {completedQuestsCount}
                </span>
              </div>
            </div>

            {/* Level XP Bar inside Status Window */}
            <div className="pt-3 border-t border-slate-800">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
                <span>NEXT LEVEL PROGRESS</span>
                <span className="text-sky-300">
                  {levelInfo.currentLevelXp} / {levelInfo.xpForNextLevel} XP ({levelInfo.progressPercent}%)
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-slate-900 overflow-hidden border border-sky-500/30">
                <div
                  className="h-full bg-gradient-to-r from-sky-500 to-cyan-300 transition-all duration-300"
                  style={{ width: `${levelInfo.progressPercent}%` }}
                />
              </div>
            </div>
          </div>

          {/* Right 7 Cols: Category-Wise Lifetime Invested Hours */}
          <div className="lg:col-span-7 p-6 rounded-2xl bg-slate-950/75 border border-slate-800 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div>
                  <div className="text-xs text-sky-400 font-medium">
                    Domain Investment Breakdown
                  </div>
                  <h3 className="text-lg font-bold text-white mt-0.5">
                    Category-Wise Productive Hours
                  </h3>
                </div>
                <div className="flex items-center gap-1.5 text-xs font-mono-tabular text-emerald-300">
                  <Clock className="w-4 h-4" />
                  <span>{formatTotalHours(totalProductiveMinutes)} Lifetime</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mt-4">
                {categories.map((cat) => {
                  const mins = categoryMinutesMap[cat.id] || 0;
                  const sharePct =
                    totalProductiveMinutes > 0
                      ? Math.round((mins / totalProductiveMinutes) * 100)
                      : 0;
                  return (
                    <div
                      key={cat.id}
                      className="p-4 rounded-xl bg-slate-900/85 border border-slate-800/90 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          {getCategoryIcon(cat.id)}
                          <span className="text-sm font-bold text-white">{cat.name}</span>
                        </div>
                        <span className="text-sm font-bold font-mono-tabular text-sky-300">
                          {formatTotalHours(mins)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs text-slate-400 font-mono-tabular">
                        <span>{formatDurationMinutes(mins)} invested</span>
                        <span>{sharePct}% of total</span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-slate-950 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${Math.max(mins > 0 ? 6 : 0, sharePct)}%`,
                            backgroundColor: cat.colorHex,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-800/80 text-xs text-slate-400 flex items-center justify-between">
              <span>Entertainment rewards (Anime, Instagram, YouTube) are excluded from productive time.</span>
            </div>
          </div>
        </div>
      </div>

      {/* Rank-Up Rewards & Ascension Roadmap */}
      <div className="system-panel-active rounded-2xl p-6 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-sky-500/30">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-400/40 text-amber-300">
              <Crown className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
                HUNTER RANK ASCENSION REWARDS
              </div>
              <h3 className="text-xl font-bold text-white mt-0.5">
                Rank-Up Rewards (E Rank → National Level Hunter)
              </h3>
              <p className="text-xs text-slate-300 mt-0.5">
                Every time your Rank advances (e.g. E Rank to D Rank at Level 6), you automatically receive a Rank-Up Reward chest with Bonus XP, Bonus Coins, and a Sovereign Title.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-5">
          {rankMilestones.map((m) => (
            <div
              key={m.id}
              className={`p-5 rounded-2xl border flex flex-col justify-between gap-4 transition-all ${
                m.isClaimed
                  ? 'bg-emerald-500/10 border-emerald-400/45'
                  : m.canClaim
                    ? 'bg-amber-500/15 border-2 border-amber-400/75 shadow-lg shadow-amber-500/15'
                    : 'bg-slate-950/85 border-slate-800/90'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono-tabular font-bold text-sky-300">
                    UNLOCKS AT LEVEL {m.minLevel} ({m.minCumulativeXp.toLocaleString()} XP)
                  </span>
                  {m.isClaimed ? (
                    <span className="text-[11px] font-mono-tabular font-bold text-emerald-300 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>CLAIMED</span>
                    </span>
                  ) : m.canClaim ? (
                    <span className="text-[11px] font-mono-tabular font-bold text-amber-300">
                      READY TO CLAIM
                    </span>
                  ) : (
                    <span className="text-[11px] font-mono-tabular text-slate-500 flex items-center gap-1">
                      <Lock className="w-3 h-3" />
                      <span>{m.levelsRemaining} Lv. Left</span>
                    </span>
                  )}
                </div>

                <div className="text-base font-bold text-white mt-2">
                  {m.fromRank} → <span className="text-amber-300">{m.toRank}</span>
                </div>
                <div className="text-xs text-slate-300 mt-1">
                  Title: <strong className="text-sky-300">{m.titleUnlocked}</strong>
                </div>

                <div className="mt-3 p-3 rounded-xl bg-slate-900/90 border border-slate-800/90 flex items-center justify-between font-mono-tabular">
                  <div>
                    <div className="text-[10px] text-slate-400 uppercase">Rank Bonus XP</div>
                    <div className="text-sm font-bold text-sky-300">+{m.bonusXp} XP</div>
                  </div>
                  <div className="h-7 w-px bg-slate-800" />
                  <div className="text-right">
                    <div className="text-[10px] text-slate-400 uppercase">Rank Bonus Coins</div>
                    <div className="text-sm font-bold text-amber-300">+{m.bonusCoins} Coins</div>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="w-full h-1.5 rounded-full bg-slate-900 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      m.isClaimed || m.isUnlocked
                        ? 'bg-emerald-400'
                        : 'bg-gradient-to-r from-sky-500 to-amber-400'
                    }`}
                    style={{ width: `${m.progressPercent}%` }}
                  />
                </div>
                {m.canClaim && onClaimRankUpReward ? (
                  <button
                    type="button"
                    onClick={() => onClaimRankUpReward(m.id)}
                    className="w-full py-2 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Gift className="w-3.5 h-3.5" />
                    <span>Claim Rank-Up Reward (+{m.bonusXp} XP · +{m.bonusCoins} Coins)</span>
                  </button>
                ) : (
                  <div className="flex items-center justify-between text-[11px] font-mono-tabular text-slate-400">
                    <span>
                      {m.isClaimed
                        ? 'Rank-Up Reward added to your balance'
                        : `${m.xpRemaining.toLocaleString()} XP needed`}
                    </span>
                    <span className="text-sky-300 font-semibold">{m.progressPercent}%</span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Skills & Achievements Two-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Active Hunter Skills */}
        <div className="system-panel rounded-2xl p-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-800/80">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-sky-400" />
              <div>
                <h3 className="text-lg font-bold text-white">Hunter Skills &amp; Proficiencies</h3>
                <p className="text-xs text-slate-400">
                  Skills level up automatically for every hour invested in their category
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-4 mt-5">
            {skills.map((sk) => (
              <div
                key={sk.name}
                className="p-4 rounded-xl bg-slate-900/75 border border-slate-800 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-bold text-white">{sk.name}</div>
                    <div className="text-xs text-slate-400">
                      {sk.domain} · {formatDurationMinutes(sk.minutes)} total practice
                    </div>
                  </div>
                  <div className="text-sm font-bold font-mono-tabular text-sky-300">
                    Lv. {sk.skillLevel}
                  </div>
                </div>
                <div className="w-full h-1.5 rounded-full bg-slate-950 overflow-hidden">
                  <div
                    className="h-full bg-sky-400 transition-all duration-300"
                    style={{ width: `${sk.progressToNext}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Unlocked & In-Progress Achievements */}
        <div className="system-panel rounded-2xl p-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-800/80">
            <div className="flex items-center gap-2">
              <Award className="w-5 h-5 text-sky-400" />
              <div>
                <h3 className="text-lg font-bold text-white">System Achievements &amp; Titles</h3>
                <p className="text-xs text-slate-400">
                  {achievements.filter((a) => a.unlocked).length} of {achievements.length} milestones unlocked
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-3.5 mt-5">
            {achievements.map((ach) => (
              <div
                key={ach.id}
                className={`p-4 rounded-xl border flex items-start justify-between gap-3 ${
                  ach.unlocked
                    ? 'bg-sky-500/10 border-sky-500/35 text-white'
                    : 'bg-slate-900/50 border-slate-800/80 text-slate-400'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`mt-0.5 p-2 rounded-lg ${
                      ach.unlocked
                        ? 'bg-sky-500/20 text-sky-300'
                        : 'bg-slate-900 text-slate-600'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-sm font-bold">{ach.title}</div>
                    <div className="text-xs text-slate-400 mt-0.5">{ach.description}</div>
                  </div>
                </div>
                <span
                  className={`text-xs font-mono-tabular font-semibold shrink-0 ${
                    ach.unlocked ? 'text-emerald-300' : 'text-slate-500'
                  }`}
                >
                  {ach.unlocked ? 'UNLOCKED' : 'LOCKED'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
