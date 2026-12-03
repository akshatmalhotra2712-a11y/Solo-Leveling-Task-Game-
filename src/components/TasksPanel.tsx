import React, { useState, useEffect, useRef } from 'react';
import {
  BookOpen,
  Briefcase,
  Film,
  Languages,
  Building2,
  Dumbbell,
  Layers,
  Play,
  Pause,
  CheckCircle,
  RotateCcw,
  Plus,
  Clock,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react';
import {
  DURATION_OPTIONS,
  calculateTaskRewards,
  formatDurationMinutes,
  type CategoryDefinition,
  type DailyBonusRecord,
} from '../lib/levelingEngine';

interface TasksPanelProps {
  categories: CategoryDefinition[];
  dailyPointsPer30Min: number;
  dailyTargetMinutes: number;
  todayCompletedMinutes: number;
  todayBonusRecord?: DailyBonusRecord;
  onCompleteTask: (
    categoryId: string,
    taskName: string,
    durationMinutes: number,
    method: 'manual' | 'timer'
  ) => void;
  onAddCustomTask: (categoryId: string, newTaskName: string) => void;
  onAddCustomCategory: (
    name: string,
    xpPer30Min: number,
    coinsPer30Min: number,
    initialTask: string
  ) => void;
}

export const TasksPanel: React.FC<TasksPanelProps> = ({
  categories,
  dailyPointsPer30Min,
  dailyTargetMinutes,
  todayCompletedMinutes,
  todayBonusRecord,
  onCompleteTask,
  onAddCustomTask,
  onAddCustomCategory,
}) => {
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(
    categories[0]?.id || 'study'
  );
  const selectedCategory =
    categories.find((c) => c.id === selectedCategoryId) || categories[0];

  const [selectedTask, setSelectedTask] = useState<string>(
    selectedCategory?.tasks[0] || 'Exam preparation'
  );

  // Duration Selection (presets + custom option)
  const [selectedDurationMinutes, setSelectedDurationMinutes] = useState<number>(60);
  const [isCustomDuration, setIsCustomDuration] = useState<boolean>(false);
  const [customDurationInput, setCustomDurationInput] = useState<string>('45');

  // Add custom task state
  const [showAddTask, setShowAddTask] = useState<boolean>(false);
  const [newTaskInput, setNewTaskInput] = useState<string>('');

  // Add custom category state
  const [showAddCategory, setShowAddCategory] = useState<boolean>(false);
  const [newCatName, setNewCatName] = useState<string>('');
  const [newCatXp, setNewCatXp] = useState<string>('20');
  const [newCatCoins, setNewCatCoins] = useState<string>('10');
  const [newCatFirstTask, setNewCatFirstTask] = useState<string>('');

  // Manual Completion Confirmation Modal (prevents accidental double rewards)
  const [confirmModalOpen, setConfirmModalOpen] = useState<boolean>(false);
  const [isSubmittingLock, setIsSubmittingLock] = useState<boolean>(false);

  // Live Timer state
  const [isTimerMode, setIsTimerMode] = useState<boolean>(false);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [hasStarted, setHasStarted] = useState<boolean>(false);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);

  const intervalRef = useRef<number | null>(null);

  useEffect(() => {
    if (isRunning) {
      intervalRef.current = window.setInterval(() => {
        setElapsedSeconds((prev) => prev + 1);
      }, 1000);
    } else if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    return () => {
      if (intervalRef.current !== null) {
        window.clearInterval(intervalRef.current);
      }
    };
  }, [isRunning]);

  const handleSelectCategory = (catId: string) => {
    if (isRunning) return;
    setSelectedCategoryId(catId);
    const cat = categories.find((c) => c.id === catId);
    if (cat && cat.tasks.length > 0) {
      setSelectedTask(cat.tasks[0]);
    } else {
      setSelectedTask('Focused Task');
    }
  };

  const handleSelectPresetDuration = (mins: number) => {
    setIsCustomDuration(false);
    setSelectedDurationMinutes(mins);
  };

  const handleCustomDurationChange = (val: string) => {
    setCustomDurationInput(val);
    const parsed = parseInt(val, 10);
    if (!Number.isNaN(parsed) && parsed > 0 && parsed <= 720) {
      setSelectedDurationMinutes(parsed);
    }
  };

  const handleCreateCustomTask = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTaskInput.trim();
    if (!trimmed || !selectedCategory) return;
    onAddCustomTask(selectedCategory.id, trimmed);
    setSelectedTask(trimmed);
    setNewTaskInput('');
    setShowAddTask(false);
  };

  const handleCreateCustomCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const nameTrim = newCatName.trim();
    const taskTrim = newCatFirstTask.trim() || `${nameTrim} Session`;
    if (!nameTrim) return;
    const xpRate = Math.max(1, parseInt(newCatXp, 10) || 20);
    const coinRate = Math.max(1, parseInt(newCatCoins, 10) || 10);
    onAddCustomCategory(nameTrim, xpRate, coinRate, taskTrim);
    setNewCatName('');
    setNewCatFirstTask('');
    setShowAddCategory(false);
  };

  const handleConfirmManualCompletion = () => {
    if (isSubmittingLock || !selectedCategory) return;
    setIsSubmittingLock(true);
    onCompleteTask(
      selectedCategory.id,
      selectedTask,
      selectedDurationMinutes,
      'manual'
    );
    setConfirmModalOpen(false);
    window.setTimeout(() => {
      setIsSubmittingLock(false);
    }, 600);
  };

  const handleFinishLiveTimer = () => {
    if (!selectedCategory) return;
    setIsRunning(false);
    // Calculate minutes from elapsedSeconds (minimum 1 minute when started)
    const elapsedMins = Math.max(1, Math.round(elapsedSeconds / 60));
    onCompleteTask(selectedCategory.id, selectedTask, elapsedMins, 'timer');
    setHasStarted(false);
    setElapsedSeconds(0);
  };

  const renderCategoryIcon = (catId: string) => {
    switch (catId) {
      case 'study':
        return <BookOpen className="w-4 h-4" />;
      case 'business':
        return <Briefcase className="w-4 h-4" />;
      case 'capcut':
        return <Film className="w-4 h-4" />;
      case 'language':
        return <Languages className="w-4 h-4" />;
      case 'fathers_business':
        return <Building2 className="w-4 h-4" />;
      case 'workout':
        return <Dumbbell className="w-4 h-4" />;
      default:
        return <Layers className="w-4 h-4" />;
    }
  };

  const previewRewards = selectedCategory
    ? calculateTaskRewards(
        selectedCategory,
        selectedDurationMinutes,
        dailyPointsPer30Min,
        todayCompletedMinutes,
        todayBonusRecord,
        dailyTargetMinutes
      )
    : null;

  const timerElapsedMinutes = Math.max(1, Math.round(elapsedSeconds / 60));
  const timerRewards = selectedCategory
    ? calculateTaskRewards(
        selectedCategory,
        timerElapsedMinutes,
        dailyPointsPer30Min,
        todayCompletedMinutes,
        todayBonusRecord,
        dailyTargetMinutes
      )
    : null;

  const formatClock = (totalSec: number) => {
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    if (hrs > 0) {
      return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const durationTextLabel =
    DURATION_OPTIONS.find((d) => d.minutes === selectedDurationMinutes && !isCustomDuration)
      ?.label.toUpperCase() || `${formatDurationMinutes(selectedDurationMinutes).toUpperCase()}`;

  return (
    <div className="space-y-6">
      <div className="system-panel rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-800/80">
          <div>
            <div className="flex items-center gap-2 text-xs text-sky-400 font-medium">
              <span>Task Execution &amp; Live Timer</span>
              <span aria-hidden="true">·</span>
              <span>Manual Duration or Real-Time Focus</span>
            </div>
            <h2 className="text-xl font-bold text-white mt-1">
              Complete Productive Tasks &amp; Earn XP, Coins &amp; Daily Points
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setShowAddCategory((prev) => !prev)}
            className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-sky-500/30 text-xs font-medium text-sky-300 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{showAddCategory ? 'Cancel New Category' : 'Add Custom Category'}</span>
          </button>
        </div>

        {/* Optional Custom Category Form */}
        {showAddCategory && (
          <form
            onSubmit={handleCreateCustomCategory}
            className="mt-5 p-4 rounded-xl bg-slate-900/95 border border-sky-500/40 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
          >
            <div className="sm:col-span-4">
              <label htmlFor="custom-cat-name" className="block text-xs text-slate-300 mb-1">
                Category Name
              </label>
              <input
                id="custom-cat-name"
                type="text"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="e.g., Coding & AI Projects"
                className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm text-white"
              />
            </div>
            <div className="sm:col-span-3">
              <label htmlFor="custom-cat-task" className="block text-xs text-slate-300 mb-1">
                Initial Task Name
              </label>
              <input
                id="custom-cat-task"
                type="text"
                value={newCatFirstTask}
                onChange={(e) => setNewCatFirstTask(e.target.value)}
                placeholder="e.g., Full-Stack Build"
                className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm text-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="custom-cat-xp" className="block text-xs text-slate-300 mb-1">
                XP / 30m
              </label>
              <input
                id="custom-cat-xp"
                type="number"
                min={1}
                value={newCatXp}
                onChange={(e) => setNewCatXp(e.target.value)}
                className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm font-mono-tabular text-white"
              />
            </div>
            <div className="sm:col-span-1">
              <label htmlFor="custom-cat-coins" className="block text-xs text-slate-300 mb-1">
                Coins/30m
              </label>
              <input
                id="custom-cat-coins"
                type="number"
                min={1}
                value={newCatCoins}
                onChange={(e) => setNewCatCoins(e.target.value)}
                className="w-full rounded-xl bg-slate-950 border border-slate-800 px-2.5 py-2 text-sm font-mono-tabular text-white"
              />
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                className="w-full py-2 px-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs cursor-pointer"
              >
                Create Category
              </button>
            </div>
          </form>
        )}

        {/* Step 1: Select Task Category */}
        <div className="mt-6">
          <div className="text-xs font-semibold text-slate-300 mb-2.5">
            1. SELECT ACTIVITY CATEGORY
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {categories.map((cat) => {
              const isSelected = cat.id === selectedCategory?.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  disabled={isRunning}
                  onClick={() => handleSelectCategory(cat.id)}
                  className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-sky-500/15 border-sky-400 text-white shadow-md shadow-sky-500/10'
                      : 'bg-slate-900/75 border-slate-800 text-slate-300 hover:border-slate-700'
                  } ${isRunning ? 'opacity-60 cursor-not-allowed' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="p-2 rounded-lg bg-slate-950 border border-slate-800"
                        style={{ color: cat.colorHex }}
                      >
                        {renderCategoryIcon(cat.id)}
                      </span>
                      <div>
                        <div className="text-sm font-bold text-white">{cat.name}</div>
                        <div className="text-xs text-slate-400 font-mono-tabular mt-0.5">
                          +{cat.xpPer30Min} XP · +{cat.coinsPer30Min} Coins / 30m
                        </div>
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 2: Select Specific Task inside Category */}
        {selectedCategory && (
          <div className="mt-6 pt-5 border-t border-slate-800/80">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="text-xs font-semibold text-slate-300">
                2. SELECT TASK IN {selectedCategory.name.toUpperCase()}
              </div>
              <button
                type="button"
                onClick={() => setShowAddTask((prev) => !prev)}
                className="text-xs text-sky-400 hover:text-sky-300 flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{showAddTask ? 'Hide Custom Task Form' : 'Add Custom Task'}</span>
              </button>
            </div>

            {showAddTask && (
              <form onSubmit={handleCreateCustomTask} className="mb-4 flex items-center gap-2">
                <input
                  type="text"
                  value={newTaskInput}
                  onChange={(e) => setNewTaskInput(e.target.value)}
                  placeholder={`New task for ${selectedCategory.name}...`}
                  className="flex-1 rounded-xl bg-slate-900 border border-slate-700 px-3.5 py-2 text-sm text-white focus:outline-none focus:border-sky-400"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Save Task
                </button>
              </form>
            )}

            <div className="flex flex-wrap gap-2.5">
              {selectedCategory.tasks.map((task) => {
                const active = selectedTask === task;
                return (
                  <button
                    key={task}
                    type="button"
                    disabled={isRunning}
                    onClick={() => setSelectedTask(task)}
                    className={`px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                      active
                        ? 'bg-sky-500 text-slate-950 border-sky-400 font-semibold shadow-sm'
                        : 'bg-slate-900/80 border-slate-800 text-slate-200 hover:border-sky-500/40'
                    }`}
                  >
                    {task}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Step 3: Select Duration Manually */}
        <div className="mt-6 pt-5 border-t border-slate-800/80">
          <div className="text-xs font-semibold text-slate-300 mb-3">
            3. SELECT TASK DURATION
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {DURATION_OPTIONS.map((opt) => {
              const active = !isCustomDuration && selectedDurationMinutes === opt.minutes;
              return (
                <button
                  key={opt.minutes}
                  type="button"
                  onClick={() => handleSelectPresetDuration(opt.minutes)}
                  className={`px-3.5 py-2 rounded-xl border text-xs font-mono-tabular font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-sky-500/20 border-sky-400 text-sky-200 font-semibold'
                      : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => {
                setIsCustomDuration(true);
                const parsed = parseInt(customDurationInput, 10);
                if (!Number.isNaN(parsed) && parsed > 0) {
                  setSelectedDurationMinutes(parsed);
                }
              }}
              className={`px-3.5 py-2 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isCustomDuration
                  ? 'bg-sky-500/20 border-sky-400 text-sky-200 font-semibold'
                  : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:border-slate-700'
              }`}
            >
              Custom duration
            </button>

            {isCustomDuration && (
              <div className="flex items-center gap-2 ml-2">
                <input
                  type="number"
                  aria-label="Custom duration in minutes"
                  min={1}
                  max={720}
                  value={customDurationInput}
                  onChange={(e) => handleCustomDurationChange(e.target.value)}
                  className="w-24 rounded-xl bg-slate-950 border border-sky-400 px-3 py-1.5 text-sm font-mono-tabular text-white"
                />
                <span className="text-xs text-slate-400">minutes</span>
              </div>
            )}
          </div>
        </div>

        {/* Step 4: Solo Leveling Execution Summary & Two Completion Methods */}
        {selectedCategory && previewRewards && (
          <div className="mt-6 p-6 rounded-2xl bg-slate-950/95 border border-sky-500/35 space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-1.5 font-mono-tabular">
                <div className="text-xs text-sky-400 font-sans font-semibold">
                  SYSTEM DIRECTIVE PREVIEW
                </div>
                <div className="text-sm text-slate-300">
                  CATEGORY:{' '}
                  <span className="text-white font-bold">
                    {selectedCategory.name.toUpperCase()}
                  </span>
                </div>
                <div className="text-sm text-slate-300">
                  TASK:{' '}
                  <span className="text-sky-300 font-bold">{selectedTask}</span>
                </div>
                <div className="text-sm text-slate-300">
                  DURATION:{' '}
                  <span className="text-emerald-300 font-bold">{durationTextLabel}</span>
                </div>
              </div>

              {/* Automatic Reward Calculation Readout */}
              <div className="grid grid-cols-3 gap-3 sm:gap-4 bg-slate-900/90 p-4 rounded-xl border border-slate-800">
                <div>
                  <div className="text-xs text-slate-400">Permanent XP</div>
                  <div className="text-lg sm:text-xl font-bold font-mono-tabular text-sky-300 mt-0.5">
                    +{previewRewards.totalXp} XP
                  </div>
                  {previewRewards.bonusXp > 0 && (
                    <div className="text-[11px] text-emerald-300 font-mono-tabular">
                      (incl. +{previewRewards.bonusXp} bonus)
                    </div>
                  )}
                </div>

                <div>
                  <div className="text-xs text-slate-400">Lifetime Coins</div>
                  <div className="text-lg sm:text-xl font-bold font-mono-tabular text-amber-300 mt-0.5">
                    +{previewRewards.totalCoins} Coins
                  </div>
                  {previewRewards.bonusCoins > 0 && (
                    <div className="text-[11px] text-emerald-300 font-mono-tabular">
                      (incl. +{previewRewards.bonusCoins} bonus)
                    </div>
                  )}
                </div>

                <div>
                  <div className="text-xs text-slate-400">Daily Points</div>
                  <div className="text-lg sm:text-xl font-bold font-mono-tabular text-emerald-300 mt-0.5">
                    +{previewRewards.dailyPoints} DP
                  </div>
                  <div className="text-[11px] text-slate-400">Today&apos;s Score</div>
                </div>
              </div>
            </div>

            {/* Two Completion Methods */}
            <div className="pt-4 border-t border-slate-800/90 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setConfirmModalOpen(true)}
                  className="px-5 py-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Complete with Selected Duration ({formatDurationMinutes(selectedDurationMinutes)})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsTimerMode((prev) => !prev)}
                  className="px-4 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-sky-500/40 text-sky-300 font-semibold text-sm transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Clock className="w-4 h-4" />
                  <span>
                    {isTimerMode ? 'Hide Live Focus Timer' : 'Start Live Timer & Finish When Done'}
                  </span>
                </button>
              </div>

              <div className="text-xs text-slate-400 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-sky-400" />
                <span>Duplicate-reward protection active</span>
              </div>
            </div>

            {/* Method 2: Live Focus Timer Drawer */}
            {isTimerMode && (
              <div className="mt-4 p-5 rounded-xl bg-slate-900/90 border border-sky-500/30 flex flex-col md:flex-row items-center justify-between gap-6">
                <div>
                  <div className="text-xs text-sky-300 font-medium">
                    Live Timer · {selectedCategory.name} — {selectedTask}
                  </div>
                  <div
                    className="text-4xl font-bold font-mono-tabular text-white mt-1.5"
                    data-testid="live-task-timer-display"
                  >
                    {formatClock(elapsedSeconds)}
                  </div>
                  {timerRewards && (
                    <div className="text-xs text-slate-400 mt-1 font-mono-tabular">
                      Target: {formatDurationMinutes(selectedDurationMinutes)} · Current Credit:{' '}
                      <span className="text-sky-300">+{timerRewards.totalXp} XP</span> ·{' '}
                      <span className="text-amber-300">+{timerRewards.totalCoins} Coins</span> ·{' '}
                      <span className="text-emerald-300">+{timerRewards.dailyPoints} DP</span>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {!hasStarted && (
                    <button
                      type="button"
                      onClick={() => {
                        setHasStarted(true);
                        setIsRunning(true);
                      }}
                      className="px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>Start Live Timer</span>
                    </button>
                  )}

                  {hasStarted && isRunning && (
                    <button
                      type="button"
                      onClick={() => setIsRunning(false)}
                      className="px-4 py-2.5 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-200 font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Pause className="w-4 h-4" />
                      <span>Pause</span>
                    </button>
                  )}

                  {hasStarted && !isRunning && (
                    <button
                      type="button"
                      onClick={() => setIsRunning(true)}
                      className="px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>Resume</span>
                    </button>
                  )}

                  {hasStarted && (
                    <>
                      <button
                        type="button"
                        onClick={handleFinishLiveTimer}
                        className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
                      >
                        <CheckCircle className="w-4 h-4" />
                        <span>Finish When Done &amp; Claim</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsRunning(false);
                          setHasStarted(false);
                          setElapsedSeconds(0);
                        }}
                        aria-label="Reset live timer"
                        className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Confirmation Dialog for Manually Selected Duration */}
      {confirmModalOpen && selectedCategory && previewRewards && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-task-completion-title"
        >
          <div className="system-panel-active max-w-md w-full rounded-2xl p-6">
            <div className="text-xs text-sky-400 font-medium">
              System Verification Protocol
            </div>
            <h3
              id="confirm-task-completion-title"
              className="text-xl font-bold text-white mt-1"
            >
              Confirm Task Completion
            </h3>
            <p className="text-sm text-slate-300 mt-2 leading-relaxed">
              Please confirm that you have genuinely completed this productive session:
            </p>

            <div className="my-4 p-4 rounded-xl bg-slate-900/95 border border-slate-800 space-y-1.5 font-mono-tabular text-xs">
              <div className="text-slate-300">
                CATEGORY: <strong className="text-white">{selectedCategory.name.toUpperCase()}</strong>
              </div>
              <div className="text-slate-300">
                TASK: <strong className="text-sky-300">{selectedTask}</strong>
              </div>
              <div className="text-slate-300">
                DURATION: <strong className="text-emerald-300">{durationTextLabel}</strong>
              </div>
              <div className="pt-2 mt-2 border-t border-slate-800 flex items-center justify-between text-xs">
                <span className="text-sky-300 font-bold">+{previewRewards.totalXp} XP</span>
                <span className="text-amber-300 font-bold">+{previewRewards.totalCoins} Coins</span>
                <span className="text-emerald-300 font-bold">+{previewRewards.dailyPoints} Daily Pts</span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 mt-6">
              <button
                type="button"
                onClick={() => setConfirmModalOpen(false)}
                className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSubmittingLock}
                onClick={handleConfirmManualCompletion}
                className="px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-semibold cursor-pointer"
              >
                Yes, I Completed This Task
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
