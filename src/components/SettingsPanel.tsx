import React, { useState } from 'react';
import {
  Save,
  Download,
  Upload,
  RotateCcw,
  Sliders,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react';
import type {
  CategoryDefinition,
  RewardShopItem,
  SystemState,
} from '../lib/levelingEngine';

interface SettingsPanelProps {
  systemState: SystemState;
  onUpdateProfileAndTargets: (
    hunterName: string,
    hunterTitle: string,
    dailyTargetMinutes: number,
    dailyPointsPer30Min: number
  ) => void;
  onUpdateCategoryRates: (
    updatedCategories: CategoryDefinition[]
  ) => void;
  onUpdateRewardsCatalog: (
    updatedRewards: RewardShopItem[]
  ) => void;
  onImportState: (imported: unknown) => boolean;
  onResetXpOnly: () => void;
}

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  systemState,
  onUpdateProfileAndTargets,
  onUpdateCategoryRates,
  onUpdateRewardsCatalog,
  onImportState,
  onResetXpOnly,
}) => {
  const [hunterName, setHunterName] = useState<string>(systemState.hunterName);
  const [hunterTitle, setHunterTitle] = useState<string>(systemState.hunterTitle);
  const [dailyTargetHours, setDailyTargetHours] = useState<string>(
    String(systemState.dailyTargetMinutes / 60)
  );
  const [dailyPointsRate, setDailyPointsRate] = useState<string>(
    String(systemState.dailyPointsPer30Min)
  );

  // Category rates local state
  const [catEdits, setCatEdits] = useState<CategoryDefinition[]>(() =>
    systemState.categories.map((c) => ({ ...c }))
  );

  // Reward shop catalog local state
  const [rewardEdits, setRewardEdits] = useState<RewardShopItem[]>(() =>
    systemState.rewardsCatalog.map((r) => ({ ...r }))
  );

  // Backup import/export state
  const [importJsonText, setImportJsonText] = useState<string>('');
  const [backupMessage, setBackupMessage] = useState<string>('');
  const [confirmReset, setConfirmReset] = useState<boolean>(false);

  const handleSaveGeneral = (e: React.FormEvent) => {
    e.preventDefault();
    const targetHrs = Math.max(0.5, parseFloat(dailyTargetHours) || 7);
    const dpRate = Math.max(1, parseInt(dailyPointsRate, 10) || 10);
    onUpdateProfileAndTargets(
      hunterName.trim() || 'Akshat',
      hunterTitle.trim() || 'Shadow Monarch',
      Math.round(targetHrs * 60),
      dpRate
    );
  };

  const handleCategoryRateChange = (
    catId: string,
    field: 'xpPer30Min' | 'coinsPer30Min',
    value: string
  ) => {
    const num = Math.max(1, parseInt(value, 10) || 1);
    setCatEdits((prev) =>
      prev.map((c) => (c.id === catId ? { ...c, [field]: num } : c))
    );
  };

  const handleRewardEditChange = (
    rewardId: string,
    field: 'costXp' | 'costCoins' | 'dailyLimit',
    value: string
  ) => {
    const num = Math.max(1, parseInt(value, 10) || 1);
    setRewardEdits((prev) =>
      prev.map((r) => (r.id === rewardId ? { ...r, [field]: num } : r))
    );
  };

  const handleDownloadBackup = () => {
    const jsonString = JSON.stringify(systemState, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `solo-leveling-backup-${systemState.hunterName.toLowerCase()}-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setBackupMessage('Backup JSON downloaded successfully.');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(String(event.target?.result || ''));
        const ok = onImportState(parsed);
        setBackupMessage(
          ok
            ? 'Backup file imported and restored successfully!'
            : 'Invalid backup file structure.'
        );
      } catch {
        setBackupMessage('Failed to parse JSON backup file.');
      }
    };
    reader.readAsText(file);
  };

  const handlePasteImport = (e: React.FormEvent) => {
    e.preventDefault();
    if (!importJsonText.trim()) return;
    try {
      const parsed = JSON.parse(importJsonText);
      const ok = onImportState(parsed);
      if (ok) {
        setImportJsonText('');
        setBackupMessage('Backup JSON restored successfully!');
      } else {
        setBackupMessage('Invalid JSON backup structure.');
      }
    } catch {
      setBackupMessage('Invalid JSON syntax. Please check your backup text.');
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Profile & Daily Target Settings */}
      <form onSubmit={handleSaveGeneral} className="system-panel rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
          <div>
            <div className="text-xs text-sky-400 font-medium">Hunter Configuration</div>
            <h2 className="text-xl font-bold text-white mt-0.5">
              Character Profile &amp; Daily 5-Hour Target Settings
            </h2>
          </div>

          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save Profile &amp; Target</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-5">
          <div>
            <label htmlFor="cfg-hunter-name" className="block text-xs font-medium text-slate-300 mb-1.5">
              Character Name
            </label>
            <input
              id="cfg-hunter-name"
              type="text"
              value={hunterName}
              onChange={(e) => setHunterName(e.target.value)}
              className="w-full rounded-xl bg-slate-900 border border-slate-800 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-sky-400"
            />
          </div>

          <div>
            <label htmlFor="cfg-hunter-title" className="block text-xs font-medium text-slate-300 mb-1.5">
              Hunter Title / Class
            </label>
            <input
              id="cfg-hunter-title"
              type="text"
              value={hunterTitle}
              onChange={(e) => setHunterTitle(e.target.value)}
              className="w-full rounded-xl bg-slate-900 border border-slate-800 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-sky-400"
            />
          </div>

          <div>
            <label htmlFor="cfg-target-hours" className="block text-xs font-medium text-slate-300 mb-1.5">
              Daily Productivity Target (Hours)
            </label>
            <input
              id="cfg-target-hours"
              type="number"
              step="0.5"
              min="0.5"
              max="16"
              value={dailyTargetHours}
              onChange={(e) => setDailyTargetHours(e.target.value)}
              className="w-full rounded-xl bg-slate-900 border border-slate-800 px-3.5 py-2.5 text-sm font-mono-tabular text-white focus:outline-none focus:border-sky-400"
            />
          </div>

          <div>
            <label htmlFor="cfg-daily-points-rate" className="block text-xs font-medium text-slate-300 mb-1.5">
              Daily Points per 30 Minutes
            </label>
            <input
              id="cfg-daily-points-rate"
              type="number"
              min="1"
              max="500"
              value={dailyPointsRate}
              onChange={(e) => setDailyPointsRate(e.target.value)}
              className="w-full rounded-xl bg-slate-900 border border-slate-800 px-3.5 py-2.5 text-sm font-mono-tabular text-white focus:outline-none focus:border-sky-400"
            />
          </div>
        </div>
      </form>

      {/* 2. Configurable Category Reward Formula (XP & Coins per 30 minutes) */}
      <div className="system-panel rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
          <div>
            <div className="text-xs text-sky-400 font-medium">Reward Calculation Formula</div>
            <h3 className="text-lg font-bold text-white mt-0.5">
              Category XP &amp; Coin Rates (per 30 Minutes)
            </h3>
          </div>
          <button
            type="button"
            onClick={() => onUpdateCategoryRates(catEdits)}
            className="px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save Reward Formula</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-5">
          {catEdits.map((cat) => (
            <div
              key={cat.id}
              className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-3"
            >
              <div className="text-sm font-bold text-white">{cat.name}</div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor={`rate-xp-${cat.id}`}
                    className="block text-xs text-slate-400 mb-1"
                  >
                    XP / 30 min
                  </label>
                  <input
                    id={`rate-xp-${cat.id}`}
                    type="number"
                    min={1}
                    value={cat.xpPer30Min}
                    onChange={(e) =>
                      handleCategoryRateChange(cat.id, 'xpPer30Min', e.target.value)
                    }
                    className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-1.5 text-sm font-mono-tabular text-sky-300"
                  />
                </div>
                <div>
                  <label
                    htmlFor={`rate-coins-${cat.id}`}
                    className="block text-xs text-slate-400 mb-1"
                  >
                    Coins / 30 min
                  </label>
                  <input
                    id={`rate-coins-${cat.id}`}
                    type="number"
                    min={1}
                    value={cat.coinsPer30Min}
                    onChange={(e) =>
                      handleCategoryRateChange(cat.id, 'coinsPer30Min', e.target.value)
                    }
                    className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-1.5 text-sm font-mono-tabular text-amber-300"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 3. Coin Reward Shop Prices & Daily Limits */}
      <div className="system-panel rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
          <div>
            <div className="text-xs text-sky-400 font-medium">Entertainment Controls</div>
            <h3 className="text-lg font-bold text-white mt-0.5">
              Reward Shop Coin Prices &amp; Daily Limits
            </h3>
          </div>
          <button
            type="button"
            onClick={() => onUpdateRewardsCatalog(rewardEdits)}
            className="px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save Shop Limits</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-5">
          {rewardEdits.map((rew) => (
            <div
              key={rew.id}
              className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-3"
            >
              <div className="text-sm font-bold text-white">{rew.title}</div>
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label
                    htmlFor={`rew-xp-${rew.id}`}
                    className="block text-xs text-slate-400 mb-1"
                  >
                    Price (XP)
                  </label>
                  <input
                    id={`rew-xp-${rew.id}`}
                    type="number"
                    min={1}
                    value={rew.costXp || rew.costCoins * 2}
                    onChange={(e) =>
                      handleRewardEditChange(rew.id, 'costXp', e.target.value)
                    }
                    className="w-full rounded-lg bg-slate-950 border border-slate-800 px-2.5 py-1.5 text-sm font-mono-tabular text-sky-300"
                  />
                </div>
                <div>
                  <label
                    htmlFor={`rew-cost-${rew.id}`}
                    className="block text-xs text-slate-400 mb-1"
                  >
                    Coins
                  </label>
                  <input
                    id={`rew-cost-${rew.id}`}
                    type="number"
                    min={1}
                    value={rew.costCoins}
                    onChange={(e) =>
                      handleRewardEditChange(rew.id, 'costCoins', e.target.value)
                    }
                    className="w-full rounded-lg bg-slate-950 border border-slate-800 px-2.5 py-1.5 text-sm font-mono-tabular text-amber-300"
                  />
                </div>
                <div>
                  <label
                    htmlFor={`rew-limit-${rew.id}`}
                    className="block text-xs text-slate-400 mb-1"
                  >
                    Max/Day
                  </label>
                  <input
                    id={`rew-limit-${rew.id}`}
                    type="number"
                    min={1}
                    value={rew.dailyLimit}
                    onChange={(e) =>
                      handleRewardEditChange(rew.id, 'dailyLimit', e.target.value)
                    }
                    className="w-full rounded-lg bg-slate-950 border border-slate-800 px-2.5 py-1.5 text-sm font-mono-tabular text-emerald-300"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 4. Data Safety, Backup Export & Import */}
      <div className="system-panel rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
          <div>
            <div className="text-xs text-emerald-400 font-medium">
              Data Safety &amp; Persistent Storage
            </div>
            <h3 className="text-lg font-bold text-white mt-0.5">
              Backup Export &amp; Restore Import
            </h3>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-300">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Auto-saved to browser storage</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-5">
          <div className="p-5 rounded-xl bg-slate-900/75 border border-slate-800 space-y-4">
            <h4 className="text-sm font-bold text-white">Export or Upload Backup File</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              Download a full JSON snapshot of your Lifetime XP, Lifetime Coins, Total Time Invested, Quests, and Transaction History, or upload a previously saved `.json` file.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleDownloadBackup}
                className="px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Export Backup JSON</span>
              </button>

              <label className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold text-xs flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-4 h-4 text-sky-400" />
                <span>Import Backup File</span>
                <input
                  type="file"
                  accept="application/json,.json"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <form
            onSubmit={handlePasteImport}
            className="p-5 rounded-xl bg-slate-900/75 border border-slate-800 space-y-3"
          >
            <label htmlFor="paste-backup-json" className="block text-sm font-bold text-white">
              Or Paste Backup JSON Text
            </label>
            <textarea
              id="paste-backup-json"
              rows={3}
              value={importJsonText}
              onChange={(e) => setImportJsonText(e.target.value)}
              placeholder='Paste exported JSON backup here...'
              className="w-full rounded-xl bg-slate-950 border border-slate-800 p-3 text-xs font-mono-tabular text-slate-200 focus:outline-none focus:border-sky-400"
            />
            <div className="flex items-center justify-between">
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs cursor-pointer"
              >
                Restore from Pasted JSON
              </button>

              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="text-xs text-sky-400 hover:text-sky-300 flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset XP Only (Keep Coins)</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onResetXpOnly();
                      setConfirmReset(false);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-sky-500 text-slate-950 text-xs font-semibold cursor-pointer"
                  >
                    Confirm Reset XP (Keep Coins)
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-xs cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </form>
        </div>

        {backupMessage && (
          <div className="mt-4 p-3 rounded-xl bg-sky-500/15 border border-sky-400/30 text-xs text-sky-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-sky-400 shrink-0" />
            <span>{backupMessage}</span>
          </div>
        )}
      </div>
    </div>
  );
};
