import React, { useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Plus,
  Trash2,
  X,
  Check,
  Swords,
  Play,
} from 'lucide-react';
import type {
  CategoryDefinition,
  Quest,
  QuestDifficulty,
  QuestStatus,
} from '../lib/levelingEngine';

interface QuestBoardPanelProps {
  quests: Quest[];
  categories: CategoryDefinition[];
  onAddQuest: (
    title: string,
    category: string,
    targetMinutes: number,
    difficulty: QuestDifficulty,
    xpReward: number,
    coinReward: number
  ) => void;
  onAcceptQuest: (questId: string) => void;
  onCompleteQuest: (questId: string) => void;
  onUpdateQuest: (
    questId: string,
    updates: {
      title: string;
      category: string;
      targetMinutes: number;
      difficulty: QuestDifficulty;
      xpReward: number;
      coinReward: number;
    }
  ) => void;
  onDeleteQuest: (questId: string) => void;
}

const DIFFICULTY_DEFAULTS: Record<
  QuestDifficulty,
  { xp: number; coins: number; colorClass: string }
> = {
  Easy: { xp: 30, coins: 15, colorClass: 'text-emerald-300' },
  Medium: { xp: 55, coins: 25, colorClass: 'text-sky-300' },
  Hard: { xp: 90, coins: 45, colorClass: 'text-amber-300' },
  Extreme: { xp: 180, coins: 90, colorClass: 'text-rose-300' },
};

export const QuestBoardPanel: React.FC<QuestBoardPanelProps> = ({
  quests,
  categories,
  onAddQuest,
  onAcceptQuest,
  onCompleteQuest,
  onUpdateQuest,
  onDeleteQuest,
}) => {
  const [filterTab, setFilterTab] = useState<
    'active' | 'available' | 'completed' | 'custom' | 'all'
  >('active');

  // Create Quest Form state
  const [newTitle, setNewTitle] = useState<string>('');
  const [newCategory, setNewCategory] = useState<string>(categories[0]?.id || 'study');
  const [newDifficulty, setNewDifficulty] = useState<QuestDifficulty>('Medium');
  const [newTargetMinutes, setNewTargetMinutes] = useState<string>('60');
  const [newXpReward, setNewXpReward] = useState<string>('55');
  const [newCoinReward, setNewCoinReward] = useState<string>('25');
  const [formError, setFormError] = useState<string>('');

  // Edit Quest state
  const [editingQuestId, setEditingQuestId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState<string>('');
  const [editCategory, setEditCategory] = useState<string>('study');
  const [editDifficulty, setEditDifficulty] = useState<QuestDifficulty>('Medium');
  const [editTargetMinutes, setEditTargetMinutes] = useState<string>('60');
  const [editXpReward, setEditXpReward] = useState<string>('50');
  const [editCoinReward, setEditCoinReward] = useState<string>('25');

  const handleDifficultyChange = (diff: QuestDifficulty) => {
    setNewDifficulty(diff);
    setNewXpReward(String(DIFFICULTY_DEFAULTS[diff].xp));
    setNewCoinReward(String(DIFFICULTY_DEFAULTS[diff].coins));
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTitle.trim();
    if (!trimmed) {
      setFormError('Please enter a quest title before creating.');
      return;
    }
    const mins = parseInt(newTargetMinutes, 10);
    const xp = parseInt(newXpReward, 10);
    const coins = parseInt(newCoinReward, 10);
    if (Number.isNaN(mins) || mins <= 0) {
      setFormError('Target duration must be at least 1 minute.');
      return;
    }
    if (Number.isNaN(xp) || xp <= 0 || Number.isNaN(coins) || coins < 0) {
      setFormError('Please enter valid XP and Coin rewards.');
      return;
    }
    setFormError('');
    onAddQuest(trimmed, newCategory, mins, newDifficulty, xp, coins);
    setNewTitle('');
  };

  const startEdit = (q: Quest) => {
    setEditingQuestId(q.id);
    setEditTitle(q.title);
    setEditCategory(q.category);
    setEditDifficulty(q.difficulty);
    setEditTargetMinutes(String(q.targetMinutes));
    setEditXpReward(String(q.xpReward));
    setEditCoinReward(String(q.coinReward));
  };

  const saveEdit = (questId: string) => {
    const trimmed = editTitle.trim();
    const mins = parseInt(editTargetMinutes, 10);
    const xp = parseInt(editXpReward, 10);
    const coins = parseInt(editCoinReward, 10);
    if (!trimmed || Number.isNaN(mins) || mins <= 0 || Number.isNaN(xp) || xp <= 0) {
      return;
    }
    onUpdateQuest(questId, {
      title: trimmed,
      category: editCategory,
      targetMinutes: mins,
      difficulty: editDifficulty,
      xpReward: xp,
      coinReward: Math.max(0, coins || 0),
    });
    setEditingQuestId(null);
  };

  const availableCount = quests.filter((q) => q.status === 'available').length;
  const activeCount = quests.filter((q) => q.status === 'active').length;
  const completedCount = quests.filter((q) => q.status === 'completed').length;
  const customCount = quests.filter((q) => q.isCustom).length;

  const filteredQuests = quests.filter((q) => {
    if (filterTab === 'active') return q.status === 'active';
    if (filterTab === 'available') return q.status === 'available';
    if (filterTab === 'completed') return q.status === 'completed';
    if (filterTab === 'custom') return q.isCustom;
    return true;
  });

  const getCategoryName = (catId: string) => {
    return categories.find((c) => c.id === catId)?.name || catId;
  };

  return (
    <div className="space-y-6">
      {/* Create Custom Quest Form */}
      <div className="system-panel rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
          <div>
            <div className="flex items-center gap-2 text-xs text-sky-400 font-medium">
              <span>Hunter Quest Forge</span>
              <span aria-hidden="true">·</span>
              <span>Easy, Medium, Hard &amp; Extreme Directives</span>
            </div>
            <h2 className="text-xl font-bold text-white mt-1">Create Custom Quest</h2>
          </div>

          <div className="text-xs text-slate-400 font-mono-tabular">
            {activeCount} Active · {availableCount} Available · {completedCount} Completed
          </div>
        </div>

        <form onSubmit={handleCreateSubmit} className="mt-5 grid grid-cols-1 md:grid-cols-12 gap-3.5">
          <div className="md:col-span-4">
            <label htmlFor="new-quest-title" className="block text-xs font-medium text-slate-400 mb-1">
              Quest Title
            </label>
            <input
              id="new-quest-title"
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g., Complete 2 hours of exam preparation..."
              className="w-full rounded-xl bg-slate-900 border border-slate-800 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
            />
          </div>

          <div className="md:col-span-2">
            <label htmlFor="new-quest-category" className="block text-xs font-medium text-slate-400 mb-1">
              Category
            </label>
            <select
              id="new-quest-category"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              className="w-full rounded-xl bg-slate-900 border border-slate-800 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-sky-400"
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="new-quest-difficulty" className="block text-xs font-medium text-slate-400 mb-1">
              Difficulty
            </label>
            <select
              id="new-quest-difficulty"
              value={newDifficulty}
              onChange={(e) => handleDifficultyChange(e.target.value as QuestDifficulty)}
              className="w-full rounded-xl bg-slate-900 border border-slate-800 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-sky-400"
            >
              <option value="Easy">Easy</option>
              <option value="Medium">Medium</option>
              <option value="Hard">Hard</option>
              <option value="Extreme">Extreme</option>
            </select>
          </div>

          <div className="md:col-span-1">
            <label htmlFor="new-quest-duration" className="block text-xs font-medium text-slate-400 mb-1">
              Min
            </label>
            <input
              id="new-quest-duration"
              type="number"
              min={1}
              max={1440}
              value={newTargetMinutes}
              onChange={(e) => setNewTargetMinutes(e.target.value)}
              className="w-full rounded-xl bg-slate-900 border border-slate-800 px-2.5 py-2.5 text-sm font-mono-tabular text-white focus:outline-none focus:border-sky-400"
            />
          </div>

          <div className="md:col-span-1">
            <label htmlFor="new-quest-xp" className="block text-xs font-medium text-slate-400 mb-1">
              XP
            </label>
            <input
              id="new-quest-xp"
              type="number"
              min={1}
              max={5000}
              value={newXpReward}
              onChange={(e) => setNewXpReward(e.target.value)}
              className="w-full rounded-xl bg-slate-900 border border-slate-800 px-2.5 py-2.5 text-sm font-mono-tabular text-white focus:outline-none focus:border-sky-400"
            />
          </div>

          <div className="md:col-span-1">
            <label htmlFor="new-quest-coins" className="block text-xs font-medium text-slate-400 mb-1">
              Coins
            </label>
            <input
              id="new-quest-coins"
              type="number"
              min={0}
              max={5000}
              value={newCoinReward}
              onChange={(e) => setNewCoinReward(e.target.value)}
              className="w-full rounded-xl bg-slate-900 border border-slate-800 px-2.5 py-2.5 text-sm font-mono-tabular text-white focus:outline-none focus:border-sky-400"
            />
          </div>

          <div className="md:col-span-1 flex items-end">
            <button
              type="submit"
              className="w-full py-2.5 px-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs transition-colors flex items-center justify-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add</span>
            </button>
          </div>
        </form>

        {formError && (
          <p className="text-xs text-rose-400 mt-3" role="alert">
            {formError}
          </p>
        )}
      </div>

      {/* Quest Board List & Status Tabs */}
      <div className="system-panel rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-800/80">
          <div className="flex items-center gap-2.5">
            <Swords className="w-5 h-5 text-sky-400" />
            <h3 className="text-lg font-bold text-white">Solo Leveling Quest Board</h3>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800">
            {(
              [
                { id: 'active', label: `Active (${activeCount})` },
                { id: 'available', label: `Available (${availableCount})` },
                { id: 'completed', label: `Completed (${completedCount})` },
                { id: 'custom', label: `Custom (${customCount})` },
                { id: 'all', label: `All (${quests.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterTab(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filterTab === tab.id
                    ? 'bg-sky-500 text-slate-950 font-semibold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredQuests.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-sm text-slate-300 font-medium">
              No quests found in this tab.
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Create a custom quest above or switch tabs to accept available quests.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-800/80 mt-2">
            {filteredQuests.map((quest) => {
              const isEditing = editingQuestId === quest.id;
              const diffStyle =
                DIFFICULTY_DEFAULTS[quest.difficulty]?.colorClass || 'text-sky-300';

              return (
                <div
                  key={quest.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  {isEditing ? (
                    <div className="flex-1 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                      <input
                        type="text"
                        aria-label="Edit quest title"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="sm:col-span-4 rounded-lg bg-slate-900 border border-sky-400/60 px-3 py-2 text-sm text-white"
                      />
                      <select
                        aria-label="Edit quest category"
                        value={editCategory}
                        onChange={(e) => setEditCategory(e.target.value)}
                        className="sm:col-span-2 rounded-lg bg-slate-900 border border-slate-700 px-2 py-2 text-xs text-white"
                      >
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                      <select
                        aria-label="Edit quest difficulty"
                        value={editDifficulty}
                        onChange={(e) => setEditDifficulty(e.target.value as QuestDifficulty)}
                        className="sm:col-span-2 rounded-lg bg-slate-900 border border-slate-700 px-2 py-2 text-xs text-white"
                      >
                        <option value="Easy">Easy</option>
                        <option value="Medium">Medium</option>
                        <option value="Hard">Hard</option>
                        <option value="Extreme">Extreme</option>
                      </select>
                      <input
                        type="number"
                        aria-label="Edit target minutes"
                        min={1}
                        value={editTargetMinutes}
                        onChange={(e) => setEditTargetMinutes(e.target.value)}
                        className="sm:col-span-2 rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-2 text-xs font-mono-tabular text-white"
                      />
                      <input
                        type="number"
                        aria-label="Edit XP reward"
                        min={1}
                        value={editXpReward}
                        onChange={(e) => setEditXpReward(e.target.value)}
                        className="sm:col-span-1 rounded-lg bg-slate-900 border border-slate-700 px-2 py-2 text-xs font-mono-tabular text-white"
                      />
                      <input
                        type="number"
                        aria-label="Edit Coin reward"
                        min={0}
                        value={editCoinReward}
                        onChange={(e) => setEditCoinReward(e.target.value)}
                        className="sm:col-span-1 rounded-lg bg-slate-900 border border-slate-700 px-2 py-2 text-xs font-mono-tabular text-white"
                      />
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                        <span className="text-sky-400 font-medium">
                          {getCategoryName(quest.category)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className={`font-semibold ${diffStyle}`}>
                          {quest.difficulty} Difficulty
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular">
                          Target: {quest.targetMinutes}m
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular text-sky-300 font-semibold">
                          +{quest.xpReward} XP
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular text-amber-300 font-semibold">
                          +{quest.coinReward} Coins
                        </span>
                        {quest.isCustom && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-violet-300">Custom</span>
                          </>
                        )}
                      </div>
                      <h4
                        className={`text-base font-semibold ${
                          quest.status === 'completed'
                            ? 'line-through text-slate-400'
                            : 'text-white'
                        }`}
                      >
                        {quest.title}
                      </h4>
                    </div>
                  )}

                  {/* Quest Actions */}
                  <div className="flex items-center gap-2 shrink-0">
                    {isEditing ? (
                      <>
                        <button
                          type="button"
                          onClick={() => saveEdit(quest.id)}
                          aria-label={`Save changes to ${quest.title}`}
                          className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Save</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingQuestId(null)}
                          aria-label="Cancel editing quest"
                          className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs flex items-center gap-1 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Cancel</span>
                        </button>
                      </>
                    ) : (
                      <>
                        {quest.status === 'available' && (
                          <button
                            type="button"
                            onClick={() => onAcceptQuest(quest.id)}
                            className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-sky-500 hover:text-slate-950 border border-sky-400/40 text-sky-300 font-semibold text-xs transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5" />
                            <span>Accept Quest</span>
                          </button>
                        )}

                        {(quest.status === 'active' || quest.status === 'available') && (
                          <button
                            type="button"
                            onClick={() => onCompleteQuest(quest.id)}
                            className="px-3.5 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>
                              Complete (+{quest.xpReward} XP / +{quest.coinReward} Coins)
                            </span>
                          </button>
                        )}

                        {quest.status === 'completed' && (
                          <span className="text-xs font-medium text-emerald-400 px-2.5 py-1">
                            Cleared
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() => startEdit(quest)}
                          aria-label={`Edit quest '${quest.title}'`}
                          className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => onDeleteQuest(quest.id)}
                          aria-label={`Delete quest '${quest.title}'`}
                          className="p-2 rounded-lg bg-slate-900 hover:bg-rose-950/60 border border-slate-800 hover:border-rose-500/40 text-slate-400 hover:text-rose-300 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
