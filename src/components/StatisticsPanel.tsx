import React, { useState } from 'react';
import {
  Clock,
  ShieldCheck,
  Calendar,
  TrendingUp,
} from 'lucide-react';
import {
  formatDurationMinutes,
  formatTotalHours,
  getDaySummaryStats,
  getIstDateKey,
  getIstMonthKey,
  getRecentDaysStats,
  type ActivitySession,
  type CategoryDefinition,
  type CoinTransaction,
  type Quest,
} from '../lib/levelingEngine';

interface StatisticsPanelProps {
  categories: CategoryDefinition[];
  sessions: ActivitySession[];
  quests: Quest[];
  transactions: CoinTransaction[];
  lifetimeXp: number;
  lifetimeCoins: number;
  dailyTargetMinutes: number;
}

export const StatisticsPanel: React.FC<StatisticsPanelProps> = ({
  categories,
  sessions,
  quests,
  transactions,
  lifetimeXp,
  lifetimeCoins,
  dailyTargetMinutes,
}) => {
  const [timeScope, setTimeScope] = useState<'daily' | 'weekly' | 'monthly' | 'lifetime'>('weekly');

  const todayIst = getIstDateKey();
  const currentMonthKey = getIstMonthKey();

  const todayStats = getDaySummaryStats(
    todayIst,
    sessions,
    quests,
    transactions,
    dailyTargetMinutes,
    'Today'
  );
  const weeklyDays = getRecentDaysStats(
    7,
    sessions,
    quests,
    transactions,
    dailyTargetMinutes
  );

  // Total Lifetime Productive Minutes (Strictly excludes anime, Instagram, YouTube)
  const lifetimeProductiveMinutes = sessions.reduce(
    (sum, s) => sum + s.durationMinutes,
    0
  );

  // Monthly sessions (matching current IST YYYY-MM)
  const monthlySessions = sessions.filter((s) =>
    s.istDateKey.startsWith(currentMonthKey)
  );
  const monthlyMinutes = monthlySessions.reduce((sum, s) => sum + s.durationMinutes, 0);
  const monthlyXp = monthlySessions.reduce(
    (sum, s) => sum + s.xpEarned + (s.bonusXpEarned || 0),
    0
  );
  const monthlyCoins = monthlySessions.reduce(
    (sum, s) => sum + s.coinsEarned + (s.bonusCoinsEarned || 0),
    0
  );
  const monthlyDailyPoints = monthlySessions.reduce(
    (sum, s) => sum + s.dailyPointsEarned,
    0
  );

  // Weekly totals
  const weeklyMinutes = weeklyDays.reduce((sum, d) => sum + d.totalMinutes, 0);
  const weeklyXp = weeklyDays.reduce((sum, d) => sum + d.xpEarned, 0);
  const weeklyCoins = weeklyDays.reduce((sum, d) => sum + d.coinsEarned, 0);
  const weeklyDailyPoints = weeklyDays.reduce((sum, d) => sum + d.dailyPoints, 0);

  // Category-wise totals depending on selected scope
  const getScopedSessions = (): ActivitySession[] => {
    if (timeScope === 'daily') {
      return sessions.filter((s) => s.istDateKey === todayIst);
    }
    if (timeScope === 'weekly') {
      const validKeys = new Set(weeklyDays.map((d) => d.istDateKey));
      return sessions.filter((s) => validKeys.has(s.istDateKey));
    }
    if (timeScope === 'monthly') {
      return monthlySessions;
    }
    return sessions;
  };

  const scopedSessions = getScopedSessions();
  const scopedTotalMinutes = scopedSessions.reduce((sum, s) => sum + s.durationMinutes, 0);

  // Distinct historical dates from sessions
  const distinctDates = Array.from(
    new Set([todayIst, ...sessions.map((s) => s.istDateKey)])
  ).sort((a, b) => (a > b ? -1 : 1));

  const historicalRecords = distinctDates.slice(0, 14).map((dateKey) =>
    getDaySummaryStats(
      dateKey,
      sessions,
      quests,
      transactions,
      dailyTargetMinutes,
      dateKey === todayIst ? `${dateKey} (Today IST)` : dateKey
    )
  );

  const maxWeeklyMinutes = Math.max(dailyTargetMinutes, ...weeklyDays.map((d) => d.totalMinutes));
  const maxWeeklyPoints = Math.max(100, ...weeklyDays.map((d) => d.dailyPoints));

  return (
    <div className="space-y-6">
      {/* Prominent TOTAL TIME INVESTED Hero Banner */}
      <div className="system-panel-active rounded-2xl p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 text-xs text-sky-300 font-medium">
              <span>Permanent Hunter Ledger</span>
              <span aria-hidden="true">·</span>
              <span>Spendable XP Resets Every 48 Hours (04:00 AM IST) · Daily Points Reset Daily</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-white mt-1 tracking-tight">
              TOTAL TIME INVESTED:{' '}
              <span
                className="text-emerald-300 font-mono-tabular"
                data-testid="stats-total-time-invested"
              >
                {formatTotalHours(lifetimeProductiveMinutes, true)}
              </span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mt-1.5">
              Includes Study, Business &amp; E-Commerce, CapCut Editing, Language Learning, Father&apos;s Business, Workout, and custom productive work. Entertainment time is never counted.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-4 bg-slate-950/85 p-4 rounded-xl border border-sky-500/30 shrink-0 font-mono-tabular">
            <div>
              <div className="text-xs text-slate-400">Today (IST)</div>
              <div className="text-lg font-bold text-emerald-300 mt-0.5">
                {formatDurationMinutes(todayStats.totalMinutes)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-400">7-Day Total</div>
              <div className="text-lg font-bold text-sky-300 mt-0.5">
                {formatDurationMinutes(weeklyMinutes)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-400">This Month</div>
              <div className="text-lg font-bold text-white mt-0.5">
                {formatDurationMinutes(monthlyMinutes)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Scope Switcher: Daily / Weekly / Monthly / Lifetime */}
      <div className="system-panel rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-800/80">
          <div>
            <div className="text-xs text-sky-400 font-medium">Multi-Horizon Analytics</div>
            <h3 className="text-xl font-bold text-white mt-0.5">
              Daily, Weekly, Monthly &amp; Lifetime Breakdown
            </h3>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800">
            {(
              [
                { id: 'daily', label: 'Daily (Today)' },
                { id: 'weekly', label: 'Weekly (7d)' },
                { id: 'monthly', label: 'Monthly' },
                { id: 'lifetime', label: 'Lifetime' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTimeScope(tab.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  timeScope === tab.id
                    ? 'bg-sky-500 text-slate-950 font-semibold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Scoped KPI Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-5">
          <div className="p-4 rounded-xl bg-slate-900/75 border border-slate-800">
            <div className="text-xs text-slate-400">Productive Time ({timeScope.toUpperCase()})</div>
            <div className="text-2xl font-bold font-mono-tabular text-emerald-300 mt-1">
              {formatDurationMinutes(scopedTotalMinutes)}
            </div>
            <div className="text-xs text-slate-400 font-mono-tabular mt-0.5">
              {formatTotalHours(scopedTotalMinutes)}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-900/75 border border-slate-800">
            <div className="text-xs text-slate-400">Daily Points ({timeScope.toUpperCase()})</div>
            <div className="text-2xl font-bold font-mono-tabular text-white mt-1">
              {timeScope === 'daily'
                ? todayStats.dailyPoints
                : timeScope === 'weekly'
                  ? weeklyDailyPoints
                  : timeScope === 'monthly'
                    ? monthlyDailyPoints
                    : sessions.reduce((sum, s) => sum + s.dailyPointsEarned, 0)}{' '}
              DP
            </div>
            <div className="text-xs text-slate-400 mt-0.5">Resets daily at 4:00 AM IST</div>
          </div>

          <div className="p-4 rounded-xl bg-slate-900/75 border border-slate-800">
            <div className="text-xs text-slate-400">XP Earned ({timeScope.toUpperCase()})</div>
            <div className="text-2xl font-bold font-mono-tabular text-sky-300 mt-1">
              +
              {timeScope === 'daily'
                ? todayStats.xpEarned
                : timeScope === 'weekly'
                  ? weeklyXp
                  : timeScope === 'monthly'
                    ? monthlyXp
                    : lifetimeXp}{' '}
              XP
            </div>
            <div className="text-xs text-slate-400 mt-0.5">Permanent progression</div>
          </div>

          <div className="p-4 rounded-xl bg-slate-900/75 border border-slate-800">
            <div className="text-xs text-slate-400">Coins Earned ({timeScope.toUpperCase()})</div>
            <div className="text-2xl font-bold font-mono-tabular text-amber-300 mt-1">
              +
              {timeScope === 'daily'
                ? todayStats.coinsEarned
                : timeScope === 'weekly'
                  ? weeklyCoins
                  : timeScope === 'monthly'
                    ? monthlyCoins
                    : sessions.reduce((sum, s) => sum + s.coinsEarned + (s.bonusCoinsEarned || 0), 0)}{' '}
              Coins
            </div>
            <div className="text-xs text-slate-400 mt-0.5">Current Balance: {lifetimeCoins} Coins</div>
          </div>
        </div>

        {/* Category-Wise Breakdown for the Selected Horizon */}
        <div className="mt-6 pt-5 border-t border-slate-800/80">
          <h4 className="text-sm font-bold text-white mb-3">
            Category-Wise Time Invested ({timeScope.toUpperCase()})
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {categories.map((cat) => {
              const catMins = scopedSessions
                .filter((s) => s.category === cat.id)
                .reduce((sum, s) => sum + s.durationMinutes, 0);
              const lifetimeCatMins = sessions
                .filter((s) => s.category === cat.id)
                .reduce((sum, s) => sum + s.durationMinutes, 0);
              const pct =
                scopedTotalMinutes > 0
                  ? Math.round((catMins / scopedTotalMinutes) * 100)
                  : 0;

              return (
                <div
                  key={cat.id}
                  className="p-4 rounded-xl bg-slate-900/85 border border-slate-800 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-white">{cat.name}</span>
                    <span className="text-sm font-bold font-mono-tabular text-sky-300">
                      {formatDurationMinutes(catMins)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-400 font-mono-tabular">
                    <span>Lifetime: {formatTotalHours(lifetimeCatMins)}</span>
                    <span>{pct}% of period</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-950 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.max(catMins > 0 ? 6 : 0, pct)}%`,
                        backgroundColor: cat.colorHex,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 7-Day Visual Charts (Hours & Daily Points) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="system-panel rounded-2xl p-6">
          <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-800/80">
            <div>
              <div className="text-xs text-sky-400 font-medium">7-Day Focus Trend (IST)</div>
              <h3 className="text-lg font-bold text-white mt-0.5">
                Daily Productive Time vs 5-Hour Target
              </h3>
            </div>
            <span className="text-xs font-mono-tabular text-emerald-300">
              Target: {formatDurationMinutes(dailyTargetMinutes)} / day
            </span>
          </div>

          <div className="mt-6 h-52 flex items-end justify-between gap-3 pt-6 px-2">
            {weeklyDays.map((day) => {
              const heightPct = Math.max(
                6,
                Math.round((day.totalMinutes / maxWeeklyMinutes) * 100)
              );
              return (
                <div
                  key={day.istDateKey}
                  className="flex-1 flex flex-col items-center gap-2 h-full justify-end"
                >
                  <span className="text-xs font-mono-tabular text-slate-300">
                    {formatDurationMinutes(day.totalMinutes)}
                  </span>
                  <div className="w-full max-w-[40px] bg-slate-900 rounded-t-lg h-36 flex items-end overflow-hidden border border-slate-800/80">
                    <div
                      className={`w-full rounded-t-md transition-all duration-300 ${
                        day.targetCompleted
                          ? 'bg-gradient-to-t from-emerald-600 to-emerald-300'
                          : day.label === 'Today'
                            ? 'bg-gradient-to-t from-sky-600 to-cyan-300'
                            : 'bg-sky-500/60'
                      }`}
                      style={{ height: `${day.totalMinutes > 0 ? heightPct : 4}%` }}
                    />
                  </div>
                  <span
                    className={`text-xs font-medium ${
                      day.label === 'Today' ? 'text-sky-300 font-semibold' : 'text-slate-400'
                    }`}
                  >
                    {day.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="system-panel rounded-2xl p-6">
          <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-800/80">
            <div>
              <div className="text-xs text-sky-400 font-medium">Daily Points Ledger</div>
              <h3 className="text-lg font-bold text-white mt-0.5">
                7-Day Daily Points &amp; XP Output
              </h3>
            </div>
            <span className="text-xs font-mono-tabular text-sky-300">
              7-Day XP: +{weeklyXp} XP
            </span>
          </div>

          <div className="mt-6 h-52 flex items-end justify-between gap-3 pt-6 px-2">
            {weeklyDays.map((day) => {
              const heightPct = Math.max(
                6,
                Math.round((day.dailyPoints / maxWeeklyPoints) * 100)
              );
              return (
                <div
                  key={day.istDateKey}
                  className="flex-1 flex flex-col items-center gap-2 h-full justify-end"
                >
                  <span className="text-xs font-mono-tabular text-sky-300">
                    {day.dailyPoints} DP
                  </span>
                  <div className="w-full max-w-[40px] bg-slate-900 rounded-t-lg h-36 flex items-end overflow-hidden border border-slate-800/80">
                    <div
                      className={`w-full rounded-t-md transition-all duration-300 ${
                        day.label === 'Today'
                          ? 'bg-gradient-to-t from-sky-500 to-cyan-300'
                          : 'bg-indigo-500/70'
                      }`}
                      style={{ height: `${day.dailyPoints > 0 ? heightPct : 4}%` }}
                    />
                  </div>
                  <span
                    className={`text-xs font-medium ${
                      day.label === 'Today' ? 'text-sky-300 font-semibold' : 'text-slate-400'
                    }`}
                  >
                    {day.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Historical Daily Records Archive */}
      <div className="system-panel rounded-2xl p-6">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800/80">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-sky-400" />
            <h3 className="text-base font-bold text-white">
              Previous Days&apos; Daily Points &amp; Productivity History (IST)
            </h3>
          </div>
          <span className="text-xs text-slate-400">
            Permanent Daily Archive
          </span>
        </div>

        <div className="overflow-x-auto mt-3">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-xs text-slate-400">
                <th className="py-2.5 px-3 font-medium">IST Date</th>
                <th className="py-2.5 px-3 font-medium text-right">Productive Time</th>
                <th className="py-2.5 px-3 font-medium text-right">Daily Points</th>
                <th className="py-2.5 px-3 font-medium text-right">XP Earned</th>
                <th className="py-2.5 px-3 font-medium text-right">Coins Earned</th>
                <th className="py-2.5 px-3 font-medium text-right">5h Target</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-xs sm:text-sm font-mono-tabular">
              {historicalRecords.map((rec) => (
                <tr key={rec.istDateKey} className="hover:bg-slate-900/50">
                  <td className="py-3 px-3 font-semibold text-white">{rec.label}</td>
                  <td className="py-3 px-3 text-right text-emerald-300">
                    {formatDurationMinutes(rec.totalMinutes)}
                  </td>
                  <td className="py-3 px-3 text-right text-white font-bold">
                    {rec.dailyPoints} DP
                  </td>
                  <td className="py-3 px-3 text-right text-sky-300">+{rec.xpEarned} XP</td>
                  <td className="py-3 px-3 text-right text-amber-300">
                    +{rec.coinsEarned} Coins
                  </td>
                  <td className="py-3 px-3 text-right">
                    {rec.targetCompleted ? (
                      <span className="text-emerald-400 font-sans font-semibold">
                        Completed ({rec.targetProgressPercent}%)
                      </span>
                    ) : (
                      <span className="text-slate-400">
                        {rec.targetProgressPercent}%
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
