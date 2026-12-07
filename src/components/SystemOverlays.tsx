import React, { useState } from 'react';
import {
  AlertTriangle,
  Award,
  Bell,
  CheckCircle2,
  Coins,
  Crown,
  Flame,
  Gift,
  Shield,
  Sparkles,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import type {
  HunterRank,
  PenaltyRecord,
  RankUpMilestone,
} from '../lib/levelingEngine';

export interface SystemNotification {
  id: string;
  title: string;
  message: string;
  xpDelta?: number;
  coinsDelta?: number;
  dailyPointsDelta?: number;
  type: 'quest' | 'session' | 'reward' | 'system' | 'bonus' | 'penalty' | 'rank_up';
  createdAt?: string;
  isFadingOut?: boolean;
  read?: boolean;
}

export interface LevelUpEvent {
  previousLevel: number;
  newLevel: number;
  xpGained: number;
  previousRank?: HunterRank;
  newRank: HunterRank;
  totalLifetimeXp: number;
  rankUpMilestones?: RankUpMilestone[];
  rankUpBonusXp?: number;
  rankUpBonusCoins?: number;
}

export interface DailyTargetCompletedEvent {
  todayTotalMinutes: number;
  bonusXp: number;
  bonusCoins: number;
}

interface SystemOverlaysProps {
  notifications: SystemNotification[];
  notificationHistory?: SystemNotification[];
  isNotificationCenterOpen?: boolean;
  onCloseNotificationCenter?: () => void;
  onClearAllNotifications?: () => void;
  onDeleteHistoryNotification?: (id: string) => void;
  onDismissNotification: (id: string) => void;
  levelUpEvent: LevelUpEvent | null;
  onDismissLevelUp: () => void;
  dailyTargetEvent: DailyTargetCompletedEvent | null;
  onDismissDailyTarget: () => void;
  penaltyEvent?: PenaltyRecord | null;
  onDismissPenalty?: () => void;
}

export const SystemOverlays: React.FC<SystemOverlaysProps> = ({
  notifications,
  notificationHistory = [],
  isNotificationCenterOpen = false,
  onCloseNotificationCenter,
  onClearAllNotifications,
  onDeleteHistoryNotification,
  onDismissNotification,
  levelUpEvent,
  onDismissLevelUp,
  dailyTargetEvent,
  onDismissDailyTarget,
  penaltyEvent,
  onDismissPenalty,
}) => {
  const [historyFilter, setHistoryFilter] = useState<'all' | 'rewards' | 'system'>('all');

  const filteredHistory = notificationHistory.filter((item) => {
    if (historyFilter === 'rewards') {
      return (
        item.type === 'session' ||
        item.type === 'quest' ||
        item.type === 'bonus' ||
        item.type === 'rank_up' ||
        item.type === 'reward'
      );
    }
    if (historyFilter === 'system') {
      return item.type === 'system' || item.type === 'penalty';
    }
    return true;
  });

  const isRankAscension =
    Boolean(
      levelUpEvent &&
        ((levelUpEvent.previousRank &&
          levelUpEvent.previousRank !== levelUpEvent.newRank) ||
          (levelUpEvent.rankUpMilestones &&
            levelUpEvent.rankUpMilestones.length > 0))
    );

  return (
    <>
      {/* Auto-Fading Floating System Notifications (top-right) */}
      <div
        className="fixed top-16 right-4 sm:right-6 z-40 flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
        aria-live="polite"
      >
        {notifications.map((notif) => {
          const isPenalty = notif.type === 'penalty';
          const isRankUp = notif.type === 'rank_up';
          return (
            <div
              key={notif.id}
              data-testid="floating-toast-notification"
              className={`pointer-events-auto relative overflow-hidden rounded-2xl p-4 text-slate-100 shadow-2xl backdrop-blur-xl transition-all duration-500 ease-out ${
                notif.isFadingOut
                  ? 'opacity-0 -translate-y-2 scale-95'
                  : 'opacity-100 translate-y-0 scale-100'
              } ${
                isPenalty
                  ? 'bg-slate-950/95 border border-rose-500/65 shadow-rose-500/15'
                  : isRankUp
                    ? 'bg-slate-950/95 border-2 border-amber-400/75 shadow-amber-500/20'
                    : 'bg-slate-950/95 border border-sky-400/50 shadow-sky-500/15'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`mt-0.5 p-2 rounded-xl shrink-0 ${
                      isPenalty
                        ? 'bg-rose-500/20 border border-rose-400/40 text-rose-300'
                        : isRankUp
                          ? 'bg-amber-500/20 border border-amber-400/50 text-amber-300'
                          : 'bg-sky-500/15 border border-sky-400/35 text-sky-300'
                    }`}
                  >
                    {isPenalty ? (
                      <AlertTriangle className="w-4 h-4" />
                    ) : isRankUp ? (
                      <Crown className="w-4 h-4" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                      <span
                        className={
                          isPenalty
                            ? 'text-rose-300'
                            : isRankUp
                              ? 'text-amber-300'
                              : 'text-sky-300'
                        }
                      >
                        {isPenalty
                          ? 'PENALTY ALERT'
                          : isRankUp
                            ? 'RANK-UP REWARD'
                            : 'System Notice'}
                      </span>
                      {notif.xpDelta !== undefined && notif.xpDelta !== 0 && (
                        <>
                          <span aria-hidden="true" className="text-slate-600">
                            ·
                          </span>
                          <span
                            className={`font-mono-tabular font-bold ${
                              notif.xpDelta > 0 ? 'text-sky-300' : 'text-rose-300'
                            }`}
                          >
                            {notif.xpDelta > 0
                              ? `+${notif.xpDelta} XP`
                              : `${notif.xpDelta} XP`}
                          </span>
                        </>
                      )}
                      {notif.coinsDelta !== undefined && notif.coinsDelta !== 0 && (
                        <>
                          <span aria-hidden="true" className="text-slate-600">
                            ·
                          </span>
                          <span
                            className={`font-mono-tabular font-bold ${
                              notif.coinsDelta > 0
                                ? 'text-amber-300'
                                : 'text-rose-300'
                            }`}
                          >
                            {notif.coinsDelta > 0
                              ? `+${notif.coinsDelta} Coins`
                              : `${notif.coinsDelta} Coins`}
                          </span>
                        </>
                      )}
                      {notif.dailyPointsDelta !== undefined &&
                        notif.dailyPointsDelta > 0 && (
                          <>
                            <span aria-hidden="true" className="text-slate-600">
                              ·
                            </span>
                            <span className="font-mono-tabular font-bold text-emerald-300">
                              +{notif.dailyPointsDelta} DP
                            </span>
                          </>
                        )}
                    </div>
                    <p className="text-sm font-bold text-white mt-0.5 leading-snug">
                      {notif.title}
                    </p>
                    <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                      {notif.message}
                    </p>
                    <div className="text-[10px] text-slate-400 mt-1.5 font-mono-tabular">
                      Auto-fades in 4s · Saved to Notification Area
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onDismissNotification(notif.id)}
                  aria-label={`Dismiss ${notif.title} notification`}
                  className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800/80 transition-colors shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Animated Auto-Fade Progress Strip */}
              <div className="absolute bottom-0 left-0 right-0 h-1 bg-slate-900/90 overflow-hidden">
                <div
                  className={`h-full transition-all duration-[3800ms] ease-linear ${
                    notif.isFadingOut ? 'w-0' : 'w-full'
                  } ${
                    isPenalty
                      ? 'bg-rose-500'
                      : isRankUp
                        ? 'bg-gradient-to-r from-amber-400 to-yellow-300'
                        : 'bg-gradient-to-r from-sky-500 to-cyan-300'
                  }`}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Dedicated Notification Area (Slide-Over Notification Center Drawer) */}
      {isNotificationCenterOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="notification-area-drawer-title"
        >
          <div
            className="w-full max-w-md bg-[#070D1D] border-l border-sky-500/35 h-full flex flex-col justify-between shadow-2xl"
            data-testid="notification-center-drawer"
          >
            {/* Drawer Header */}
            <div className="p-5 border-b border-slate-800/90">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-sky-500/15 border border-sky-400/35 text-sky-300">
                    <Bell className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-300">
                      SYSTEM NOTIFICATION LOG
                    </div>
                    <h2
                      id="notification-area-drawer-title"
                      className="text-lg font-bold text-white"
                    >
                      Notification Area ({notificationHistory.length})
                    </h2>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {notificationHistory.length > 0 && onClearAllNotifications && (
                    <button
                      type="button"
                      onClick={onClearAllNotifications}
                      data-testid="clear-all-notifications-btn"
                      className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-rose-500/20 border border-slate-700 hover:border-rose-500/40 text-xs font-medium text-slate-300 hover:text-rose-200 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Clear All</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onCloseNotificationCenter}
                    data-testid="close-notification-center-btn"
                    aria-label="Close Notification Area"
                    className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Filter Tabs */}
              <div className="flex items-center gap-1.5 mt-4 p-1 rounded-xl bg-slate-950 border border-slate-800">
                {(
                  [
                    { id: 'all', label: `All (${notificationHistory.length})` },
                    { id: 'rewards', label: 'XP, Coins & Rank-Up' },
                    { id: 'system', label: 'System & Alerts' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setHistoryFilter(tab.id)}
                    className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      historyFilter === tab.id
                        ? 'bg-sky-500 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Notification Feed List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {filteredHistory.length === 0 ? (
                <div className="py-16 px-4 text-center space-y-2">
                  <div className="mx-auto w-12 h-12 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-400">
                    <Bell className="w-5 h-5" />
                  </div>
                  <div className="text-sm font-semibold text-white">
                    No Notifications in This View
                  </div>
                  <p className="text-xs text-slate-400 max-w-xs mx-auto">
                    Pop-up notifications automatically fade away after 4 seconds and are saved right here so you never miss an update.
                  </p>
                </div>
              ) : (
                filteredHistory.map((item) => {
                  const isRankUp = item.type === 'rank_up';
                  const isPenalty = item.type === 'penalty';
                  return (
                    <div
                      key={item.id}
                      className={`p-3.5 rounded-xl border transition-colors ${
                        isRankUp
                          ? 'bg-amber-500/10 border-amber-400/50'
                          : isPenalty
                            ? 'bg-rose-500/10 border-rose-500/45'
                            : 'bg-slate-900/90 border-slate-800'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                          <span
                            className={
                              isRankUp
                                ? 'text-amber-300'
                                : isPenalty
                                  ? 'text-rose-300'
                                  : 'text-sky-300'
                            }
                          >
                            {isRankUp
                              ? 'RANK-UP REWARD'
                              : isPenalty
                                ? 'PENALTY'
                                : item.type.toUpperCase()}
                          </span>
                          {item.createdAt && (
                            <>
                              <span aria-hidden="true" className="text-slate-600">
                                ·
                              </span>
                              <span className="font-mono-tabular text-slate-400">
                                {item.createdAt}
                              </span>
                            </>
                          )}
                          {item.xpDelta !== undefined && item.xpDelta !== 0 && (
                            <>
                              <span aria-hidden="true" className="text-slate-600">
                                ·
                              </span>
                              <span
                                className={`font-mono-tabular font-bold ${
                                  item.xpDelta > 0
                                    ? 'text-sky-300'
                                    : 'text-rose-300'
                                }`}
                              >
                                {item.xpDelta > 0
                                  ? `+${item.xpDelta} XP`
                                  : `${item.xpDelta} XP`}
                              </span>
                            </>
                          )}
                          {item.coinsDelta !== undefined && item.coinsDelta !== 0 && (
                            <>
                              <span aria-hidden="true" className="text-slate-600">
                                ·
                              </span>
                              <span
                                className={`font-mono-tabular font-bold ${
                                  item.coinsDelta > 0
                                    ? 'text-amber-300'
                                    : 'text-rose-300'
                                }`}
                              >
                                {item.coinsDelta > 0
                                  ? `+${item.coinsDelta} Coins`
                                  : `${item.coinsDelta} Coins`}
                              </span>
                            </>
                          )}
                        </div>

                        {onDeleteHistoryNotification && (
                          <button
                            type="button"
                            onClick={() => onDeleteHistoryNotification(item.id)}
                            aria-label={`Remove ${item.title} from history`}
                            className="text-slate-500 hover:text-slate-200 p-1 rounded cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <div className="text-sm font-bold text-white mt-1">
                        {item.title}
                      </div>
                      <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                        {item.message}
                      </p>
                    </div>
                  );
                })
              )}
            </div>

            {/* Drawer Footer */}
            <div className="p-4 border-t border-slate-800/90 bg-slate-950/90 flex items-center justify-between text-xs text-slate-400">
              <span>Toasts auto-fade after 4 seconds</span>
              <button
                type="button"
                onClick={onCloseNotificationCenter}
                className="px-3.5 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 50% Penalty Zone Activated Modal */}
      {penaltyEvent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 backdrop-blur-md p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="penalty-zone-modal-title"
        >
          <div className="system-panel-active max-w-md w-full rounded-2xl p-8 text-center relative overflow-hidden border-2 border-rose-500/70">
            <div className="mx-auto w-16 h-16 rounded-2xl bg-rose-500/20 border border-rose-400/50 flex items-center justify-center text-rose-300 mb-5 shadow-lg shadow-rose-500/20">
              <AlertTriangle className="w-8 h-8" />
            </div>

            <div className="text-xs font-bold text-rose-400 tracking-widest uppercase">
              SYSTEM PENALTY DIRECTIVE ENFORCED
            </div>

            <h2
              id="penalty-zone-modal-title"
              className="text-2xl sm:text-3xl font-bold text-white mt-2 tracking-tight"
            >
              TODAY&apos;S 50% PENALTY APPLIED
            </h2>

            <p className="text-sm text-slate-300 mt-2 leading-relaxed">
              {penaltyEvent.reason}. Because the mandatory Daily Workout and 2-Hour Study/Business goal were not completed, 50% of both the XP and Coins you received today have been deducted.
            </p>

            <div className="my-6 py-4 px-5 rounded-xl bg-slate-950/90 border border-rose-500/40 flex items-center justify-around">
              <div>
                <div className="text-xs text-slate-400">Today&apos;s XP Penalty (-50%)</div>
                <div
                  className="text-2xl font-bold font-mono-tabular text-rose-400 mt-1"
                  data-testid="penalty-modal-xp-deducted"
                >
                  -{penaltyEvent.xpDeducted} XP
                </div>
                <div className="text-[11px] text-slate-400 font-mono-tabular mt-0.5">
                  Balance: {penaltyEvent.remainingXp} XP
                </div>
              </div>
              <div className="h-12 w-px bg-slate-800" />
              <div>
                <div className="text-xs text-slate-400">Today&apos;s Coin Penalty (-50%)</div>
                <div
                  className="text-2xl font-bold font-mono-tabular text-rose-400 mt-1"
                  data-testid="penalty-modal-coins-deducted"
                >
                  -{penaltyEvent.coinsDeducted} Coins
                </div>
                <div className="text-[11px] text-slate-400 font-mono-tabular mt-0.5">
                  Balance: {penaltyEvent.remainingCoins} Coins
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onDismissPenalty}
              className="w-full py-3 px-5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>Acknowledge Penalty &amp; Resume Training</span>
            </button>
          </div>
        </div>
      )}

      {/* Daily Target Completed Modal */}
      {dailyTargetEvent && !levelUpEvent && !penaltyEvent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="daily-target-modal-title"
        >
          <div className="system-panel-active max-w-md w-full rounded-2xl p-8 text-center relative overflow-hidden">
            <div className="mx-auto w-16 h-16 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300 mb-5 shadow-lg shadow-emerald-500/20">
              <Flame className="w-8 h-8" />
            </div>

            <div className="text-xs font-medium text-emerald-300 tracking-wide">
              Daily Milestone Directive Cleared
            </div>

            <h2
              id="daily-target-modal-title"
              className="text-2xl sm:text-3xl font-bold text-white mt-2 tracking-tight"
            >
              DAILY TARGET COMPLETED
            </h2>

            <p className="text-sm text-slate-300 mt-2 leading-relaxed">
              You have completed your daily productivity target today. Every additional 30 minutes of focus today grants +20 Bonus XP and +10 Bonus Coins!
            </p>

            <div className="my-6 py-4 px-5 rounded-xl bg-slate-900/85 border border-emerald-500/30 flex items-center justify-around">
              <div>
                <div className="text-xs text-slate-400">Milestone Bonus XP</div>
                <div className="text-2xl font-bold font-mono-tabular text-sky-300 mt-1">
                  +{dailyTargetEvent.bonusXp} XP
                </div>
              </div>
              <div className="h-10 w-px bg-slate-800" />
              <div>
                <div className="text-xs text-slate-400">Milestone Bonus Coins</div>
                <div className="text-2xl font-bold font-mono-tabular text-amber-300 mt-1">
                  +{dailyTargetEvent.bonusCoins} Coins
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onDismissDailyTarget}
              className="w-full py-3 px-5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>Claim Daily Target Bonus</span>
            </button>
          </div>
        </div>
      )}

      {/* Level Up & Rank Ascension Reward Modal */}
      {levelUpEvent && !penaltyEvent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="level-up-modal-title"
        >
          <div
            className={`system-panel-active max-w-lg w-full rounded-2xl p-7 sm:p-8 text-center relative overflow-hidden ${
              isRankAscension ? 'border-2 border-amber-400/75' : ''
            }`}
          >
            <div
              className={`mx-auto w-16 h-16 rounded-2xl flex items-center justify-center mb-5 shadow-lg ${
                isRankAscension
                  ? 'bg-amber-500/20 border border-amber-400/50 text-amber-300 shadow-amber-500/20'
                  : 'bg-sky-500/20 border border-sky-400/40 text-sky-300 shadow-sky-500/20'
              }`}
            >
              {isRankAscension ? (
                <Crown className="w-8 h-8" />
              ) : (
                <Award className="w-8 h-8" />
              )}
            </div>

            <div
              className={`text-xs font-bold tracking-widest uppercase ${
                isRankAscension ? 'text-amber-300' : 'text-sky-300'
              }`}
            >
              {isRankAscension
                ? 'HUNTER RANK ASCENSION & REWARD UNLOCKED'
                : 'SYSTEM AWAKENING NOTIFICATION'}
            </div>

            <h2
              id="level-up-modal-title"
              className="text-2xl sm:text-3xl font-bold text-white mt-2 tracking-tight"
            >
              {isRankAscension ? 'RANK UP ACHIEVED!' : 'LEVEL UP ACHIEVED'}
            </h2>

            <p className="text-sm text-slate-300 mt-2 leading-relaxed">
              {isRankAscension
                ? `Your Hunter Rank has ascended from ${levelUpEvent.previousRank || 'E Rank'} to ${levelUpEvent.newRank}! Your Rank-Up Reward chest has been added to your balance.`
                : 'Your permanent Lifetime XP has elevated your Hunter status.'}
            </p>

            {/* Level Transition Box */}
            <div className="my-5 py-4 px-5 rounded-xl bg-slate-900/85 border border-sky-500/30 flex items-center justify-around">
              <div>
                <div className="text-xs text-slate-400">Previous Level</div>
                <div className="text-2xl font-bold font-mono-tabular text-slate-300 mt-1">
                  Lv. {levelUpEvent.previousLevel}
                </div>
                {levelUpEvent.previousRank && (
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {levelUpEvent.previousRank}
                  </div>
                )}
              </div>
              <div className="text-sky-400 font-mono-tabular text-xl">→</div>
              <div>
                <div className="text-xs text-sky-300 font-medium">New Level</div>
                <div className="text-3xl font-bold font-mono-tabular text-sky-300 mt-1">
                  Lv. {levelUpEvent.newLevel}
                </div>
                <div className="text-xs font-bold text-amber-300 mt-0.5">
                  {levelUpEvent.newRank}
                </div>
              </div>
            </div>

            {/* Rank-Up Reward Chest Breakdown (Shown whenever Rank changes, e.g. E Rank -> D Rank) */}
            {levelUpEvent.rankUpMilestones &&
              levelUpEvent.rankUpMilestones.length > 0 && (
                <div
                  className="mb-5 p-4 rounded-xl bg-gradient-to-br from-amber-500/15 via-slate-900/95 to-sky-500/15 border border-amber-400/55 text-left space-y-2.5"
                  data-testid="rank-up-reward-modal-box"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
                      <Gift className="w-4 h-4" />
                      <span>Rank-Up Rewards Granted</span>
                    </div>
                    <span className="text-xs font-mono-tabular font-bold text-emerald-300">
                      CLAIMED TO WALLET
                    </span>
                  </div>

                  {levelUpEvent.rankUpMilestones.map((m) => (
                    <div
                      key={m.id}
                      className="p-3 rounded-lg bg-slate-950/90 border border-slate-800 flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="text-xs font-bold text-white">
                          {m.fromRank} → {m.toRank}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          Title Unlocked: <strong className="text-sky-300">{m.titleUnlocked}</strong>
                        </div>
                      </div>
                      <div className="text-right font-mono-tabular">
                        <div className="text-xs font-bold text-sky-300">
                          +{m.bonusXp} Bonus XP
                        </div>
                        <div className="text-xs font-bold text-amber-300">
                          +{m.bonusCoins} Bonus Coins
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

            <div className="flex flex-wrap items-center justify-center gap-2 text-xs sm:text-sm text-slate-200 mb-6">
              <Shield className="w-4 h-4 text-sky-400" />
              <span>Current Rank:</span>
              <span className="font-semibold text-sky-300">{levelUpEvent.newRank}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular text-emerald-300 font-semibold">
                +{levelUpEvent.xpGained} Total XP Gained
              </span>
              {levelUpEvent.rankUpBonusCoins ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular text-amber-300 font-semibold">
                    +{levelUpEvent.rankUpBonusCoins} Rank Coins
                  </span>
                </>
              ) : null}
            </div>

            <button
              type="button"
              onClick={onDismissLevelUp}
              className={`w-full py-3 px-5 rounded-xl font-semibold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer ${
                isRankAscension
                  ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                  : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span>
                {isRankAscension
                  ? 'Claim Rank-Up Rewards & Continue'
                  : 'Continue Progression'}
              </span>
            </button>
          </div>
        </div>
      )}
    </>
  );
};
