import React, { useState, useEffect, useRef } from 'react';
import {
  Smartphone,
  Tv,
  BookMarked,
  Film,
  CheckCircle2,
  AlertCircle,
  Coins,
  Plus,
  History,
  Sparkles,
  Play,
  Pause,
  RotateCcw,
  Clock,
  Zap,
} from 'lucide-react';
import {
  getIstDateKey,
  getRewardAllowanceStatus,
  getXp48HourCountdown,
  validatePortalPurchase,
  type CoinTransaction,
  type DailyXpWalletInfo,
  type PaymentCurrency,
  type RewardShopItem,
  type RewardCategoryType,
} from '../lib/levelingEngine';

interface RewardShopPanelProps {
  dailyXpWallet: DailyXpWalletInfo;
  lifetimeXp: number;
  lifetimeCoins: number;
  rewardsCatalog: RewardShopItem[];
  transactions: CoinTransaction[];
  onPurchaseReward: (reward: RewardShopItem, currency: PaymentCurrency) => void;
  onResetUnusedDailyXp: () => void;
  onAddCustomReward: (
    title: string,
    subtitle: string,
    costXp: number,
    costCoins: number,
    dailyLimit: number,
    durationMinutes: number
  ) => void;
}

export const RewardShopPanel: React.FC<RewardShopPanelProps> = ({
  dailyXpWallet,
  lifetimeXp,
  lifetimeCoins,
  rewardsCatalog,
  transactions,
  onPurchaseReward,
  onResetUnusedDailyXp,
  onAddCustomReward,
}) => {
  const [confirmingPurchase, setConfirmingPurchase] = useState<{
    reward: RewardShopItem;
    currency: PaymentCurrency;
  } | null>(null);
  const [confirmResetDailyXp, setConfirmResetDailyXp] = useState<boolean>(false);

  // Add custom portal item state
  const [showAddCustom, setShowAddCustom] = useState<boolean>(false);
  const [newTitle, setNewTitle] = useState<string>('');
  const [newSubtitle, setNewSubtitle] = useState<string>('');
  const [newCostXp, setNewCostXp] = useState<string>('40');
  const [newCostCoins, setNewCostCoins] = useState<string>('20');
  const [newDurationMins, setNewDurationMins] = useState<string>('30');
  const [newLimit, setNewLimit] = useState<string>('2');

  // Active Portal Pass Countdown Timer state
  const [activePortalPass, setActivePortalPass] = useState<{
    txId: string;
    title: string;
    remainingSeconds: number;
    totalSeconds: number;
    isRunning: boolean;
  } | null>(null);

  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (activePortalPass && activePortalPass.isRunning) {
      timerRef.current = window.setInterval(() => {
        setActivePortalPass((prev) => {
          if (!prev) return null;
          if (prev.remainingSeconds <= 1) {
            return { ...prev, remainingSeconds: 0, isRunning: false };
          }
          return { ...prev, remainingSeconds: prev.remainingSeconds - 1 };
        });
      }, 1000);
    } else if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    return () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
      }
    };
  }, [activePortalPass?.isRunning]);

  const todayIst = getIstDateKey();
  const xp48hCountdown = getXp48HourCountdown();
  const todaysUnlocks = transactions.filter((t) => t.istDateKey === todayIst);

  const renderRewardIcon = (type: RewardCategoryType) => {
    switch (type) {
      case 'instagram':
        return <Smartphone className="w-5 h-5 text-sky-400" />;
      case 'youtube':
        return <Tv className="w-5 h-5 text-sky-400" />;
      case 'manga':
        return <BookMarked className="w-5 h-5 text-sky-400" />;
      case 'anime_1':
      case 'anime_2':
        return <Film className="w-5 h-5 text-sky-400" />;
      default:
        return <Sparkles className="w-5 h-5 text-sky-400" />;
    }
  };

  const handleConfirmPurchase = () => {
    if (!confirmingPurchase) return;
    onPurchaseReward(confirmingPurchase.reward, confirmingPurchase.currency);
    setConfirmingPurchase(null);
  };

  const handleCreateCustomReward = (e: React.FormEvent) => {
    e.preventDefault();
    const t = newTitle.trim();
    if (!t) return;
    const costXp = Math.max(1, parseInt(newCostXp, 10) || 40);
    const costCoins = Math.max(1, parseInt(newCostCoins, 10) || 20);
    const durMins = Math.max(5, parseInt(newDurationMins, 10) || 30);
    const limit = Math.max(1, parseInt(newLimit, 10) || 2);
    onAddCustomReward(
      t,
      newSubtitle.trim() || 'Custom entertainment portal pass',
      costXp,
      costCoins,
      limit,
      durMins
    );
    setNewTitle('');
    setNewSubtitle('');
    setShowAddCustom(false);
  };

  const launchPortalCountdown = (tx: CoinTransaction) => {
    const mins = tx.durationMinutes || 20;
    setActivePortalPass({
      txId: tx.id,
      title: tx.title,
      remainingSeconds: mins * 60,
      totalSeconds: mins * 60,
      isRunning: true,
    });
  };

  const formatCountdown = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const remSec = sec % 60;
    return `${String(mins).padStart(2, '0')}:${String(remSec).padStart(2, '0')}`;
  };

  return (
    <div className="space-y-6">
      {/* Top XP & Coins Wallet Status Banner inside Entertainment Portal */}
      <div className="system-panel-active rounded-2xl p-6 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-sky-500/30">
          <div>
            <div className="flex items-center gap-2 text-xs text-sky-300 font-medium">
              <span>SOLO LEVELING ENTERTAINMENT PORTAL</span>
              <span aria-hidden="true">·</span>
              <span>Unlock Entertainment with Today&apos;s XP or Coins</span>
            </div>
            <h2 className="text-2xl font-bold text-white mt-1">
              XP &amp; Coin Entertainment Portal
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mt-1">
              Spend your earned <strong className="text-sky-300">48-Hour Spendable XP</strong> or <strong className="text-amber-300">Coins</strong> to buy &amp; immediately use an entertainment reward. Once bought, it is <strong className="text-emerald-300">immediately counted as used</strong> and its XP or Coin cost is deducted. Unused Spendable XP resets to <strong className="text-white">0 XP</strong> every <strong className="text-amber-300">48 hours</strong> at 4:00 AM IST (<strong className="text-amber-300 font-mono-tabular">{xp48hCountdown.formatted}</strong> left).
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowAddCustom((prev) => !prev)}
            className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-sky-500/40 text-xs font-semibold text-sky-300 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{showAddCustom ? 'Close Custom Portal Form' : 'Add Custom Entertainment'}</span>
          </button>
        </div>

        {/* How Much XP & Coins I Have — 3-Card Wallet Readout */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-5">
          {/* Card 1: 48-Hour Spendable XP (Resets Every 48 Hours at 04:00 AM IST if Not Used) */}
          <div className="p-5 rounded-xl bg-slate-950/90 border border-sky-500/45 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-xs text-sky-300 font-medium">
                <span>SPENDABLE XP (48-HOUR CYCLE)</span>
                <Zap className="w-4 h-4 text-sky-400" />
              </div>
              <div
                className="text-3xl font-bold font-mono-tabular text-sky-300 mt-1.5"
                data-testid="portal-available-today-xp"
              >
                {dailyXpWallet.availableTodayXp} XP
              </div>
              <div className="text-xs text-slate-400 font-mono-tabular mt-1">
                48h Earned: +{dailyXpWallet.earnedTodayXp} XP · Used: -{dailyXpWallet.spentTodayXp} XP (Day {dailyXpWallet.cycleWindow.dayNumberInCycle}/2)
              </div>
            </div>

            <div className="mt-3 pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
              <span className="text-[11px] text-amber-300/90 font-mono-tabular">
                Resets every 48h · {xp48hCountdown.formatted} left
              </span>
              {dailyXpWallet.availableTodayXp > 0 && !confirmResetDailyXp && (
                <button
                  type="button"
                  onClick={() => setConfirmResetDailyXp(true)}
                  className="text-[11px] text-rose-300 hover:text-rose-200 underline cursor-pointer"
                >
                  Reset Unused XP Now
                </button>
              )}
              {confirmResetDailyXp && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onResetUnusedDailyXp();
                      setConfirmResetDailyXp(false);
                    }}
                    className="px-2 py-0.5 rounded bg-rose-600 text-white text-[11px] font-semibold cursor-pointer"
                  >
                    Confirm 0 XP
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmResetDailyXp(false)}
                    className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 text-[11px] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Card 2: Available Coins */}
          <div className="p-5 rounded-xl bg-slate-950/90 border border-amber-500/40 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-xs text-amber-300 font-medium">
                <span>AVAILABLE COINS (NEVER RESETS)</span>
                <Coins className="w-4 h-4 text-amber-400" />
              </div>
              <div
                className="text-3xl font-bold font-mono-tabular text-amber-300 mt-1.5"
                data-testid="portal-available-coins"
              >
                {lifetimeCoins.toLocaleString()} Coins
              </div>
              <div className="text-xs text-emerald-300 font-medium mt-1">
                Coins NEVER reset — neither daily nor on XP reset
              </div>
            </div>
            <div className="mt-3 pt-3 border-t border-slate-800/80 text-[11px] text-slate-400">
              Only decreases when you spend Coins on entertainment below
            </div>
          </div>

          {/* Card 3: Net Character Level XP */}
          <div className="p-5 rounded-xl bg-slate-950/90 border border-slate-800 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-xs text-slate-300 font-medium">
                <span>TOTAL CHARACTER LEVEL XP</span>
                <Sparkles className="w-4 h-4 text-sky-400" />
              </div>
              <div
                className="text-3xl font-bold font-mono-tabular text-white mt-1.5"
                data-testid="portal-lifetime-xp"
              >
                {lifetimeXp.toLocaleString()} XP
              </div>
              <div className="text-xs text-slate-400 mt-1">
                Net XP balance driving your Hunter Level &amp; Rank
              </div>
            </div>
            <div className="mt-3 pt-3 border-t border-slate-800/80 text-[11px] text-sky-300">
              Buying entertainment with XP deducts the XP cost immediately
            </div>
          </div>
        </div>

        {/* Add Custom Entertainment Portal Item Form */}
        {showAddCustom && (
          <form
            onSubmit={handleCreateCustomReward}
            className="mt-5 p-4 rounded-xl bg-slate-900/95 border border-sky-500/40 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
          >
            <div className="sm:col-span-3">
              <label htmlFor="custom-reward-title" className="block text-xs text-slate-300 mb-1">
                Entertainment Title
              </label>
              <input
                id="custom-reward-title"
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g., 45m Gaming Portal"
                className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm text-white"
              />
            </div>
            <div className="sm:col-span-3">
              <label htmlFor="custom-reward-sub" className="block text-xs text-slate-300 mb-1">
                Description
              </label>
              <input
                id="custom-reward-sub"
                type="text"
                value={newSubtitle}
                onChange={(e) => setNewSubtitle(e.target.value)}
                placeholder="Guilt-free leisure break"
                className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm text-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="custom-reward-xp" className="block text-xs text-slate-300 mb-1">
                XP Cost
              </label>
              <input
                id="custom-reward-xp"
                type="number"
                min={1}
                value={newCostXp}
                onChange={(e) => setNewCostXp(e.target.value)}
                className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm font-mono-tabular text-sky-300"
              />
            </div>
            <div className="sm:col-span-1">
              <label htmlFor="custom-reward-cost" className="block text-xs text-slate-300 mb-1">
                Coins
              </label>
              <input
                id="custom-reward-cost"
                type="number"
                min={1}
                value={newCostCoins}
                onChange={(e) => setNewCostCoins(e.target.value)}
                className="w-full rounded-xl bg-slate-950 border border-slate-800 px-2.5 py-2 text-sm font-mono-tabular text-amber-300"
              />
            </div>
            <div className="sm:col-span-1">
              <label htmlFor="custom-reward-dur" className="block text-xs text-slate-300 mb-1">
                Mins
              </label>
              <input
                id="custom-reward-dur"
                type="number"
                min={5}
                value={newDurationMins}
                onChange={(e) => setNewDurationMins(e.target.value)}
                className="w-full rounded-xl bg-slate-950 border border-slate-800 px-2.5 py-2 text-sm font-mono-tabular text-white"
              />
            </div>
            <div className="sm:col-span-1">
              <label htmlFor="custom-reward-limit" className="block text-xs text-slate-300 mb-1">
                Max/Day
              </label>
              <input
                id="custom-reward-limit"
                type="number"
                min={1}
                value={newLimit}
                onChange={(e) => setNewLimit(e.target.value)}
                className="w-full rounded-xl bg-slate-950 border border-slate-800 px-2.5 py-2 text-sm font-mono-tabular text-white"
              />
            </div>
            <div className="sm:col-span-1">
              <button
                type="submit"
                className="w-full py-2 px-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs cursor-pointer"
              >
                Add
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Active Portal Countdown Gate (When an Entertainment Pass is Running) */}
      {activePortalPass && (
        <div className="system-panel-active rounded-2xl p-6 border-2 border-sky-400">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs text-sky-300 font-semibold">
                <Clock className="w-4 h-4 text-sky-400" />
                <span>ACTIVE ENTERTAINMENT PORTAL SESSION</span>
              </div>
              <h3 className="text-xl font-bold text-white mt-1">
                {activePortalPass.title}
              </h3>
              <p className="text-xs text-slate-300 mt-0.5">
                {activePortalPass.remainingSeconds === 0
                  ? 'Portal time completed! Return to your Hunter quests whenever ready.'
                  : 'Enjoy your earned reward break guilt-free while the portal timer runs.'}
              </p>
            </div>

            <div className="flex items-center gap-4">
              <div
                className="text-4xl font-bold font-mono-tabular text-sky-300"
                data-testid="active-portal-countdown"
              >
                {formatCountdown(activePortalPass.remainingSeconds)}
              </div>

              <div className="flex items-center gap-2">
                {activePortalPass.remainingSeconds > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setActivePortalPass((prev) =>
                        prev ? { ...prev, isRunning: !prev.isRunning } : null
                      )
                    }
                    className="px-3.5 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    {activePortalPass.isRunning ? (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        <span>Pause</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>Resume</span>
                      </>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setActivePortalPass(null)}
                  className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs text-slate-300 cursor-pointer"
                >
                  Close Portal
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Entertainment Portal Gate Cards (Redeem with Today's XP OR Coins) */}
      <div className="system-panel rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
          <div>
            <div className="text-xs text-sky-400 font-medium">Select Entertainment Portal</div>
            <h3 className="text-lg font-bold text-white mt-0.5">
              Unlock with 48-Hour Spendable XP or Lifetime Coins
            </h3>
          </div>
          <div className="text-xs font-mono-tabular text-slate-300">
            48h Spendable XP: <strong className="text-sky-300">{dailyXpWallet.availableTodayXp} XP</strong> · Coins: <strong className="text-amber-300">{lifetimeCoins} Coins</strong>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-6">
          {rewardsCatalog.map((reward) => {
            const allowance = getRewardAllowanceStatus(reward, transactions, todayIst);
            const xpCost = reward.costXp || reward.costCoins * 2;

            const xpValidation = validatePortalPurchase(
              reward,
              'xp',
              dailyXpWallet.availableTodayXp,
              lifetimeCoins,
              transactions,
              todayIst
            );
            const coinValidation = validatePortalPurchase(
              reward,
              'coins',
              dailyXpWallet.availableTodayXp,
              lifetimeCoins,
              transactions,
              todayIst
            );

            const usedPct =
              allowance.dailyLimit > 0
                ? Math.min(100, Math.round((allowance.usedToday / allowance.dailyLimit) * 100))
                : 100;

            return (
              <div
                key={reward.id}
                className={`p-5 rounded-xl bg-slate-900/80 border flex flex-col justify-between gap-4 ${
                  allowance.usedToday > 0
                    ? 'border-emerald-500/45'
                    : 'border-slate-800'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="p-2.5 rounded-xl bg-sky-500/10 border border-sky-400/25">
                        {renderRewardIcon(reward.type)}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-bold text-white">{reward.title}</h3>
                          {allowance.usedToday > 0 && (
                            <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 text-[10px] font-bold font-mono-tabular">
                              USED {allowance.usedToday}/{allowance.dailyLimit} TODAY
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5">{reward.subtitle}</p>
                      </div>
                    </div>
                  </div>

                  {/* Cost & Daily Allowance */}
                  <div className="mt-4 pt-3 border-t border-slate-800/80">
                    <div className="flex items-center justify-between text-xs text-slate-300 mb-1.5">
                      <span className="font-mono-tabular">
                        <strong className="text-sky-300">{xpCost} XP</strong> or{' '}
                        <strong className="text-amber-300">{reward.costCoins} Coins</strong>
                      </span>
                      <span className="font-mono-tabular text-sky-300">
                        {allowance.usedToday} used · {allowance.remainingToday} / {allowance.dailyLimit} left
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-950 overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${
                          allowance.remainingToday === 0 ? 'bg-amber-500' : 'bg-emerald-400'
                        }`}
                        style={{ width: `${usedPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Two Redemption Buttons: Buy & Use XP or Buy & Use Coins */}
                <div className="space-y-2 pt-1">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={!xpValidation.canPurchase}
                      onClick={() =>
                        setConfirmingPurchase({ reward, currency: 'xp' })
                      }
                      className={`py-2.5 px-3 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        xpValidation.canPurchase
                          ? 'bg-sky-500 hover:bg-sky-400 text-slate-950 cursor-pointer'
                          : 'bg-slate-800/90 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      Buy &amp; Use ({xpCost} XP)
                    </button>

                    <button
                      type="button"
                      disabled={!coinValidation.canPurchase}
                      onClick={() =>
                        setConfirmingPurchase({ reward, currency: 'coins' })
                      }
                      className={`py-2.5 px-3 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        coinValidation.canPurchase
                          ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                          : 'bg-slate-800/90 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      Buy &amp; Use ({reward.costCoins} Coins)
                    </button>
                  </div>

                  {!xpValidation.canPurchase && !coinValidation.canPurchase ? (
                    <div className="text-[11px] text-amber-300/90 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {allowance.remainingToday <= 0
                          ? `All ${allowance.dailyLimit}/${allowance.dailyLimit} daily uses already bought & consumed today`
                          : `Complete a task to earn ${xpCost} XP or ${reward.costCoins} Coins`}
                      </span>
                    </div>
                  ) : (
                    <div className="text-[11px] text-emerald-400 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {allowance.usedToday > 0
                          ? `Already bought & used ${allowance.usedToday}× today (${allowance.remainingToday} remaining)`
                          : 'Buying immediately marks this entertainment reward as used'}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Today's Bought & Consumed Entertainment Sessions & Permanent History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Today's Used Entertainment Sessions */}
        <div className="system-panel rounded-2xl p-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-800/80">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <h3 className="text-base font-bold text-white">
                Bought &amp; Already Used Today ({todaysUnlocks.length})
              </h3>
            </div>
            <span className="text-xs text-slate-400 font-mono-tabular">
              Used in 48h Cycle: {dailyXpWallet.spentTodayXp} XP
            </span>
          </div>

          {todaysUnlocks.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">
              No entertainment rewards bought today yet. Once you buy an item above, it is immediately counted as used and deducted from your balance!
            </p>
          ) : (
            <div className="divide-y divide-slate-800/70 mt-2">
              {todaysUnlocks.map((tx) => (
                <div
                  key={tx.id}
                  className="py-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-white">{tx.title}</span>
                      <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 text-[10px] font-bold font-mono-tabular">
                        ALREADY USED
                      </span>
                    </div>
                    <div className="text-xs text-slate-400 font-mono-tabular mt-0.5">
                      Bought &amp; consumed with{' '}
                      {tx.currency === 'xp' ? (
                        <span className="text-sky-300 font-semibold">-{tx.costXp} XP</span>
                      ) : (
                        <span className="text-amber-300 font-semibold">
                          -{tx.costCoins} Coins
                        </span>
                      )}{' '}
                      at{' '}
                      {new Date(tx.purchasedAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => launchPortalCountdown(tx)}
                    className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-sky-300 font-medium text-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <Clock className="w-3.5 h-3.5" />
                    <span>Optional {tx.durationMinutes || 20}m Timer</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* All-Time Entertainment Transaction History */}
        <div className="system-panel rounded-2xl p-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-800/80">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-sky-400" />
              <h3 className="text-base font-bold text-white">
                Permanent Portal Transaction Log ({transactions.length})
              </h3>
            </div>
          </div>

          {transactions.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">
              All XP and Coin entertainment unlocks are permanently logged here.
            </p>
          ) : (
            <div className="divide-y divide-slate-800/70 mt-2">
              {transactions.slice(0, 15).map((tx) => (
                <div key={tx.id} className="py-3 flex items-center justify-between text-sm">
                  <div>
                    <span className="font-semibold text-white">{tx.title}</span>
                    <div className="text-xs text-slate-400 font-mono-tabular mt-0.5">
                      {tx.istDateKey} ·{' '}
                      {new Date(tx.purchasedAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                  </div>
                  <span
                    className={`font-mono-tabular text-xs font-bold ${
                      tx.currency === 'xp' ? 'text-sky-300' : 'text-amber-300'
                    }`}
                  >
                    {tx.currency === 'xp' ? `-${tx.costXp} XP` : `-${tx.costCoins} Coins`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Confirmation Dialog Before Unlocking Entertainment Portal */}
      {confirmingPurchase && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-portal-unlock-title"
        >
          <div className="system-panel-active max-w-md w-full rounded-2xl p-6">
            <div className="text-xs text-sky-300 font-medium">
              Entertainment Portal Confirmation
            </div>
            <h3
              id="confirm-portal-unlock-title"
              className="text-xl font-bold text-white mt-1"
            >
              Unlock {confirmingPurchase.reward.title}?
            </h3>

            {confirmingPurchase.currency === 'xp' ? (
              <>
                <p className="text-sm text-slate-300 mt-2 leading-relaxed">
                  Buying this reward immediately marks it as <strong className="text-emerald-300">already used</strong> and deducts{' '}
                  <strong className="text-sky-300 font-mono-tabular">
                    {confirmingPurchase.reward.costXp ||
                      confirmingPurchase.reward.costCoins * 2}{' '}
                    XP
                  </strong>{' '}
                  from your <strong className="text-white">Spendable XP &amp; Total XP</strong> balance.
                </p>
                <div className="my-4 p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">48h Spendable XP Remaining:</span>
                    <span className="font-mono-tabular font-bold text-sky-300">
                      {Math.max(
                        0,
                        dailyXpWallet.availableTodayXp -
                          (confirmingPurchase.reward.costXp ||
                            confirmingPurchase.reward.costCoins * 2)
                      )}{' '}
                      XP
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Total Level XP Remaining:</span>
                    <span className="font-mono-tabular font-bold text-white">
                      {Math.max(
                        0,
                        lifetimeXp -
                          (confirmingPurchase.reward.costXp ||
                            confirmingPurchase.reward.costCoins * 2)
                      )}{' '}
                      XP
                    </span>
                  </div>
                </div>
              </>
            ) : (
              <>
                <p className="text-sm text-slate-300 mt-2 leading-relaxed">
                  Buying this reward immediately marks it as <strong className="text-emerald-300">already used</strong> and deducts{' '}
                  <strong className="text-amber-300 font-mono-tabular">
                    {confirmingPurchase.reward.costCoins} Coins
                  </strong>{' '}
                  from your <strong className="text-white">Available Coins</strong> balance.
                </p>
                <div className="my-4 p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 flex items-center justify-between text-xs">
                  <span className="text-slate-400">Coins Remaining After Use:</span>
                  <span className="font-mono-tabular font-bold text-amber-300">
                    {lifetimeCoins - confirmingPurchase.reward.costCoins} Coins
                  </span>
                </div>
              </>
            )}

            <div className="flex items-center justify-end gap-3 mt-6">
              <button
                type="button"
                onClick={() => setConfirmingPurchase(null)}
                className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmPurchase}
                className={`px-5 py-2.5 rounded-xl text-slate-950 text-xs font-semibold cursor-pointer ${
                  confirmingPurchase.currency === 'xp'
                    ? 'bg-sky-500 hover:bg-sky-400'
                    : 'bg-amber-400 hover:bg-amber-300'
                }`}
              >
                Confirm Buy &amp; Use Now
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
