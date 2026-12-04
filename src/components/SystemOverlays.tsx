import React from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Flame,
  Shield,
  Sparkles,
  X,
} from 'lucide-react';
import type { HunterRank, PenaltyRecord } from '../lib/levelingEngine';

export interface SystemNotification {
  id: string;
  title: string;
  message: string;
  xpDelta?: number;
  coinsDelta?: number;
  dailyPointsDelta?: number;
  type: 'quest' | 'session' | 'reward' | 'system' | 'bonus' | 'penalty';
}

export interface LevelUpEvent {
  previousLevel: number;
  newLevel: number;
  xpGained: number;
  newRank: HunterRank;
  totalLifetimeXp: number;
}

export interface DailyTargetCompletedEvent {
  todayTotalMinutes: number;
  bonusXp: number;
  bonusCoins: number;
}

interface SystemOverlaysProps {
  notifications: SystemNotification[];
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
  onDismissNotification,
  levelUpEvent,
  onDismissLevelUp,
  dailyTargetEvent,
  onDismissDailyTarget,
  penaltyEvent,
  onDismissPenalty,
}) => {
  return (
    <>
      {/* Floating System Notifications (top-right) */}
      <div
        className="fixed top-20 right-6 z-40 flex flex-col gap-3 max-w-sm w-full pointer-events-none"
        aria-live="polite"
      >
        {notifications.map((notif) => (
          <div
            key={notif.id}
            className={`pointer-events-auto system-panel-active rounded-xl p-4 text-slate-100 shadow-2xl transition-all duration-200 ${
              notif.type === 'penalty' ? 'border-rose-500/60' : ''
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div
                  className={`mt-0.5 p-1.5 rounded-lg shrink-0 ${
                    notif.type === 'penalty'
                      ? 'bg-rose-500/20 border border-rose-400/40 text-rose-300'
                      : 'bg-sky-500/15 border border-sky-400/30 text-sky-300'
                  }`}
                >
                  {notif.type === 'penalty' ? (
                    <AlertTriangle className="w-4 h-4" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-sky-300 font-medium">
                    <span>
                      {notif.type === 'penalty' ? 'PENALTY ALERT' : 'System Notice'}
                    </span>
                    {notif.xpDelta !== undefined && notif.xpDelta !== 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`font-mono-tabular font-semibold ${
                            notif.xpDelta > 0 ? 'text-sky-200' : 'text-rose-300'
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
                        <span aria-hidden="true">·</span>
                        <span
                          className={`font-mono-tabular font-semibold ${
                            notif.coinsDelta > 0 ? 'text-amber-300' : 'text-rose-300'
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
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular font-semibold text-emerald-300">
                            +{notif.dailyPointsDelta} DP
                          </span>
                        </>
                      )}
                  </div>
                  <p className="text-sm font-semibold text-white mt-0.5">
                    {notif.title}
                  </p>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                    {notif.message}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onDismissNotification(notif.id)}
                aria-label={`Dismiss ${notif.title} notification`}
                className="text-slate-400 hover:text-white p-1 rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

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

      {/* 5-Hour Daily Target Completed Modal */}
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
              You have completed your 5-hour daily productivity target today. Every additional 30 minutes of focus today grants +20 Bonus XP and +10 Bonus Coins!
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

      {/* Level Up Modal */}
      {levelUpEvent && !penaltyEvent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="level-up-modal-title"
        >
          <div className="system-panel-active max-w-md w-full rounded-2xl p-8 text-center relative overflow-hidden">
            <div className="mx-auto w-16 h-16 rounded-2xl bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-sky-300 mb-5 shadow-lg shadow-sky-500/20">
              <Award className="w-8 h-8" />
            </div>

            <div className="text-xs font-medium text-sky-300 tracking-wide">
              System Awakening Notification
            </div>

            <h2
              id="level-up-modal-title"
              className="text-3xl font-bold text-white mt-2 tracking-tight"
            >
              LEVEL UP ACHIEVED
            </h2>

            <p className="text-sm text-slate-300 mt-2 leading-relaxed">
              Your permanent Lifetime XP has elevated your Hunter status.
            </p>

            <div className="my-6 py-5 px-6 rounded-xl bg-slate-900/80 border border-sky-500/30 flex items-center justify-around">
              <div>
                <div className="text-xs text-slate-400">Previous Level</div>
                <div className="text-2xl font-bold font-mono-tabular text-slate-300 mt-1">
                  Lv. {levelUpEvent.previousLevel}
                </div>
              </div>
              <div className="text-sky-400 font-mono-tabular text-lg">→</div>
              <div>
                <div className="text-xs text-sky-300 font-medium">New Level</div>
                <div className="text-3xl font-bold font-mono-tabular text-sky-300 mt-1">
                  Lv. {levelUpEvent.newLevel}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 text-xs sm:text-sm text-slate-200 mb-6">
              <Shield className="w-4 h-4 text-sky-400" />
              <span>Current Rank:</span>
              <span className="font-semibold text-sky-300">{levelUpEvent.newRank}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular text-emerald-300 font-semibold">
                +{levelUpEvent.xpGained} XP Gained
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular text-slate-300">
                {levelUpEvent.totalLifetimeXp.toLocaleString()} Total XP
              </span>
            </div>

            <button
              type="button"
              onClick={onDismissLevelUp}
              className="w-full py-3 px-5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>Continue Progression</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
};

