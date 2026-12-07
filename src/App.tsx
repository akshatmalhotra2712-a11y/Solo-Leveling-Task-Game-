/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  AlertTriangle,
  Bell,
  BookOpen,
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  Cloud,
  CloudOff,
  Coins,
  Crown,
  Dumbbell,
  Film,
  Flame,
  Gift,
  Languages,
  Layers,
  Lock,
  LogIn,
  LogOut,
  PlusCircle,
  RefreshCw,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Trash2,
  Zap,
} from 'lucide-react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, signInWithGoogle, signOutHunter } from './lib/firebase';
import {
  createHunterStateInCloud,
  getStateSyncSignature,
  hasMeaningfulProgress,
  loadHunterStateFromCloud,
  mergeHunterStatesOnSignIn,
  subscribeHunterStateInCloud,
  updateHunterStateInCloud,
} from './lib/cloudSync';
import {
  applyFiftyPercentPenalty,
  calculateLevelFromXp,
  calculateTaskRewards,
  claimRankUpReward,
  createInitialSystemState,
  evaluateRankUpRewardsOnXpGain,
  formatDurationMinutes,
  formatTotalHours,
  getDailyPenaltyStatus,
  getDailyXpWallet,
  getDaySummaryStats,
  getIstDateKey,
  getRankUpMilestonesStatus,
  migrateOrLoadState,
  refundDailyPenalty,
  resetXpOnlyKeepCoins,
  validatePortalPurchase,
  type CategoryDefinition,
  type PaymentCurrency,
  type PenaltyRecord,
  type QuestDifficulty,
  type RankUpMilestone,
  type RewardShopItem,
  type SystemState,
} from './lib/levelingEngine';
import { TasksPanel } from './components/TasksPanel';
import { QuestBoardPanel } from './components/QuestBoardPanel';
import { RewardShopPanel } from './components/RewardShopPanel';
import { CharacterStatusPanel } from './components/CharacterStatusPanel';
import { StatisticsPanel } from './components/StatisticsPanel';
import { SettingsPanel } from './components/SettingsPanel';
import {
  SystemOverlays,
  type DailyTargetCompletedEvent,
  type LevelUpEvent,
  type SystemNotification,
} from './components/SystemOverlays';

const STORAGE_KEY_V3_FRESH = 'solo_leveling_system_state_v3_fresh';
const NOTIF_HISTORY_STORAGE_KEY = 'solo_leveling_notif_history_v1';
const LEGACY_KEYS = [
  'solo_leveling_system_state_v1',
  'solo_leveling_system_state_v2',
];

type NavTab =
  | 'dashboard'
  | 'tasks'
  | 'quests'
  | 'shop'
  | 'character'
  | 'stats'
  | 'settings';

const NAV_ITEMS: { id: NavTab; label: string }[] = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'quests', label: 'Quest Board' },
  { id: 'shop', label: 'Entertainment Portal' },
  { id: 'character', label: 'Character Status' },
  { id: 'stats', label: 'Statistics' },
  { id: 'settings', label: 'Settings' },
];

const RANK_ROADMAP = [
  { rank: 'E Rank', range: 'Lv. 1–5' },
  { rank: 'D Rank', range: 'Lv. 6–10' },
  { rank: 'C Rank', range: 'Lv. 11–20' },
  { rank: 'B Rank', range: 'Lv. 21–30' },
  { rank: 'A Rank', range: 'Lv. 31–40' },
  { rank: 'S Rank', range: 'Lv. 41–55' },
  { rank: 'National Level Hunter', range: 'Lv. 56+' },
];

export default function App() {
  const [systemState, setSystemState] = useState<SystemState>(() => {
    try {
      // Rescue and preserve any Coins from legacy keys so Coins are NEVER lost or reset
      let rescuedCoins = 0;
      for (const oldKey of LEGACY_KEYS) {
        const rawOld = window.localStorage.getItem(oldKey);
        if (rawOld) {
          const parsedOld = JSON.parse(rawOld) as { lifetimeCoins?: number };
          if (typeof parsedOld?.lifetimeCoins === 'number') {
            rescuedCoins = Math.max(rescuedCoins, parsedOld.lifetimeCoins);
          }
        }
      }

      const savedV3 = window.localStorage.getItem(STORAGE_KEY_V3_FRESH);
      if (savedV3) {
        const loaded = migrateOrLoadState(JSON.parse(savedV3));
        return {
          ...loaded,
          lifetimeCoins: Math.max(loaded.lifetimeCoins, rescuedCoins),
        };
      }
      return createInitialSystemState(rescuedCoins);
    } catch {
      // Fallback to clean state
    }
    return createInitialSystemState(0);
  });

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [currentIstDate, setCurrentIstDate] = useState<string>(() => getIstDateKey());
  const [notifications, setNotifications] = useState<SystemNotification[]>([]);
  const [notificationHistory, setNotificationHistory] = useState<
    SystemNotification[]
  >(() => {
    try {
      const saved = window.localStorage.getItem(NOTIF_HISTORY_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {
      // Ignore storage read errors
    }
    return [
      {
        id: 'notif-init-rank-rewards',
        title: 'Rank-Up Rewards & Auto-Fade Notifications Active',
        message:
          'Advancing ranks (e.g. E Rank → D Rank at Lv. 6) awards bonus XP, Coins & a new Hunter Title. Notifications auto-fade after 4s and stay saved in this Notification Area.',
        type: 'rank_up',
        xpDelta: 150,
        coinsDelta: 100,
        createdAt: 'Just now',
      },
    ];
  });
  const [isNotificationCenterOpen, setIsNotificationCenterOpen] =
    useState<boolean>(false);
  const [unreadNotifCount, setUnreadNotifCount] = useState<number>(1);
  const [levelUpEvent, setLevelUpEvent] = useState<LevelUpEvent | null>(null);
  const [dailyTargetEvent, setDailyTargetEvent] =
    useState<DailyTargetCompletedEvent | null>(null);
  const [penaltyEvent, setPenaltyEvent] = useState<PenaltyRecord | null>(null);
  const [confirmTotalResetModal, setConfirmTotalResetModal] = useState<boolean>(false);
  const [confirmPenaltyModal, setConfirmPenaltyModal] = useState<boolean>(false);

  // Firebase Auth & Real-Time Cross-Device Cloud Sync State
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<
    'local' | 'syncing' | 'synced' | 'error'
  >('local');
  const [cloudFatalError, setCloudFatalError] = useState<Error | null>(null);

  const systemStateRef = useRef<SystemState>(systemState);
  systemStateRef.current = systemState;

  const cloudReadyRef = useRef<boolean>(false);
  const cloudDocExistsRef = useRef<boolean>(false);
  const lastSyncedSignatureRef = useRef<string>('');

  if (cloudFatalError) {
    throw cloudFatalError;
  }

  // Automatic save to localStorage on every state update (instant offline backup)
  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEY_V3_FRESH,
        JSON.stringify(systemState)
      );
    } catch {
      // Ignore storage quota issues in restricted environments
    }
  }, [systemState]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        NOTIF_HISTORY_STORAGE_KEY,
        JSON.stringify(notificationHistory.slice(0, 50))
      );
    } catch {
      // Ignore storage quota issues
    }
  }, [notificationHistory]);

  // Listen for Firebase Auth state changes (Google Sign-In)
  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (!user) {
        cloudReadyRef.current = false;
        cloudDocExistsRef.current = false;
        lastSyncedSignatureRef.current = '';
        setCloudSyncStatus('local');
      }
    });
    return () => unsubscribeAuth();
  }, []);

  // Real-time Firestore Cloud Sync (Phone <-> Laptop) once authenticated
  useEffect(() => {
    if (!authReady || !authUser) return;

    let cancelled = false;
    let unsubscribeSnapshot: (() => void) | null = null;
    cloudReadyRef.current = false;
    setCloudSyncStatus('syncing');

    const initCloudSync = async () => {
      try {
        const uid = authUser.uid;
        const userEmail = (authUser.email || '').toLowerCase();
        const isPrimaryAkshatAccount =
          userEmail === 'theakshat.ads@gmail.com' ||
          userEmail === 'akshat17082003@gmail.com';
        const ensureRestoredForOwner = (st: SystemState): SystemState =>
          isPrimaryAkshatAccount && st.lifetimeXp < 100
            ? { ...st, lifetimeXp: Math.max(100, st.lifetimeXp) }
            : st;

        const rawRemoteState = await loadHunterStateFromCloud(uid);
        if (cancelled) return;

        const remoteState = rawRemoteState
          ? ensureRestoredForOwner(rawRemoteState)
          : null;
        const localState = ensureRestoredForOwner(systemStateRef.current);

        if (!remoteState) {
          // First-time cloud sync: upload current local progress so nothing is lost
          await createHunterStateInCloud(uid, localState);
          if (cancelled) return;
          cloudDocExistsRef.current = true;
          lastSyncedSignatureRef.current = getStateSyncSignature(localState);
          if (localState.lifetimeXp !== systemStateRef.current.lifetimeXp) {
            setSystemState(localState);
          }
        } else {
          cloudDocExistsRef.current = true;
          const remoteHasData = hasMeaningfulProgress(remoteState);
          const localHasData = hasMeaningfulProgress(localState);

          if (!remoteHasData && localHasData) {
            // Cloud doc is blank while local device has progress -> upload local progress
            await updateHunterStateInCloud(uid, localState);
            if (cancelled) return;
            lastSyncedSignatureRef.current = getStateSyncSignature(localState);
            setSystemState(localState);
          } else if (remoteHasData && localHasData) {
            // Both this device and cloud have progress -> merge sessions, quests, XP, and Coins so neither device overwrites the other!
            const merged = ensureRestoredForOwner(
              mergeHunterStatesOnSignIn(localState, remoteState)
            );
            const mergedSig = getStateSyncSignature(merged);
            lastSyncedSignatureRef.current = mergedSig;
            setSystemState(merged);
            await updateHunterStateInCloud(uid, merged);
            if (cancelled) return;
          } else {
            // Adopt cloud state as source of truth across phone & laptop and persist any Level 2 restoration
            const remoteSig = getStateSyncSignature(remoteState);
            lastSyncedSignatureRef.current = remoteSig;
            setSystemState(remoteState);
            await updateHunterStateInCloud(uid, remoteState);
            if (cancelled) return;
          }
        }

        cloudReadyRef.current = true;
        setCloudSyncStatus('synced');

        // Subscribe to real-time updates from other devices (phone <-> laptop)
        unsubscribeSnapshot = subscribeHunterStateInCloud(
          uid,
          (incomingState, isFromLocalCache) => {
            if (cancelled || isFromLocalCache) return;
            const incomingSig = getStateSyncSignature(incomingState);
            if (incomingSig !== lastSyncedSignatureRef.current) {
              lastSyncedSignatureRef.current = incomingSig;
              setSystemState(incomingState);
            }
            setCloudSyncStatus('synced');
          },
          (fatalErr) => {
            if (!cancelled) {
              setCloudSyncStatus('error');
              setCloudFatalError(fatalErr);
            }
          }
        );
      } catch (err) {
        if (!cancelled) {
          setCloudSyncStatus('error');
          setCloudFatalError(
            err instanceof Error ? err : new Error(String(err))
          );
        }
      }
    };

    void initCloudSync();

    // Auto-pull latest cloud state whenever the phone or laptop tab regains focus
    const handleVisibilityOrFocus = async () => {
      if (
        cancelled ||
        document.visibilityState === 'hidden' ||
        !cloudReadyRef.current
      ) {
        return;
      }
      try {
        const latestRemote = await loadHunterStateFromCloud(authUser.uid);
        if (cancelled || !latestRemote) return;
        const remoteSig = getStateSyncSignature(latestRemote);
        if (remoteSig !== lastSyncedSignatureRef.current) {
          lastSyncedSignatureRef.current = remoteSig;
          setSystemState(latestRemote);
          setCloudSyncStatus('synced');
        }
      } catch {
        // Ignore transient network focus check errors
      }
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      cancelled = true;
      cloudReadyRef.current = false;
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      if (unsubscribeSnapshot) {
        unsubscribeSnapshot();
      }
    };
  }, [authReady, authUser]);

  // Persist local mutations to Firestore automatically when signed in
  useEffect(() => {
    if (!authReady || !authUser || !cloudReadyRef.current) return;

    const currentSig = getStateSyncSignature(systemState);
    if (currentSig === lastSyncedSignatureRef.current) return;

    setCloudSyncStatus('syncing');
    const timeoutId = window.setTimeout(async () => {
      try {
        lastSyncedSignatureRef.current = currentSig;
        if (cloudDocExistsRef.current) {
          await updateHunterStateInCloud(authUser.uid, systemState);
        } else {
          await createHunterStateInCloud(authUser.uid, systemState);
          cloudDocExistsRef.current = true;
        }
        setCloudSyncStatus('synced');
      } catch (err) {
        setCloudSyncStatus('error');
        setCloudFatalError(
          err instanceof Error ? err : new Error(String(err))
        );
      }
    }, 250);

    return () => window.clearTimeout(timeoutId);
  }, [systemState, authReady, authUser]);

  const handleGoogleSignIn = async () => {
    try {
      const user = await signInWithGoogle();
      pushNotification(
        'Cloud Sync Connected',
        `Signed in as ${user.email || user.displayName || 'Hunter'}. Your progress now syncs live across phone and laptop.`,
        'system'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (
        msg.includes('popup-closed-by-user') ||
        msg.includes('cancelled-popup-request')
      ) {
        return;
      }
      pushNotification(
        'Sign-In Interrupted',
        'Could not complete Google Sign-In. Please allow popups and try again.',
        'system'
      );
    }
  };

  const handleGoogleSignOut = async () => {
    try {
      await signOutHunter();
      pushNotification(
        'Signed Out of Cloud Sync',
        'Switched back to local device storage. Sign in anytime to resume cloud sync.',
        'system'
      );
    } catch {
      pushNotification(
        'Sign-Out Notice',
        'Unable to sign out right now. Please try again.',
        'system'
      );
    }
  };

  // Manual Force Push: Upload this device's current progress directly to Cloud
  const handlePushLocalToCloud = async () => {
    if (!authUser) {
      await handleGoogleSignIn();
      return;
    }
    try {
      setCloudSyncStatus('syncing');
      const current = systemStateRef.current;
      const sig = getStateSyncSignature(current);
      lastSyncedSignatureRef.current = sig;
      if (cloudDocExistsRef.current) {
        await updateHunterStateInCloud(authUser.uid, current);
      } else {
        await createHunterStateInCloud(authUser.uid, current);
        cloudDocExistsRef.current = true;
      }
      cloudReadyRef.current = true;
      setCloudSyncStatus('synced');
      pushNotification(
        'Saved This Device to Cloud',
        `Uploaded ${current.lifetimeXp} Lifetime XP & ${current.lifetimeCoins} Coins to cloud. Open your other device to see it live.`,
        'system'
      );
    } catch (err) {
      setCloudSyncStatus('error');
      setCloudFatalError(err instanceof Error ? err : new Error(String(err)));
    }
  };

  // Manual Force Pull: Fetch latest cloud state from the server onto this device
  const handlePullFromCloud = async () => {
    if (!authUser) {
      await handleGoogleSignIn();
      return;
    }
    try {
      setCloudSyncStatus('syncing');
      const remote = await loadHunterStateFromCloud(authUser.uid);
      if (!remote) {
        await createHunterStateInCloud(authUser.uid, systemStateRef.current);
        cloudDocExistsRef.current = true;
        setCloudSyncStatus('synced');
        pushNotification(
          'Initialized Cloud Save',
          'No previous cloud save existed—uploaded this device to cloud.',
          'system'
        );
        return;
      }
      cloudDocExistsRef.current = true;
      lastSyncedSignatureRef.current = getStateSyncSignature(remote);
      setSystemState(remote);
      setCloudSyncStatus('synced');
      pushNotification(
        'Pulled Latest Cloud Progress',
        `Loaded ${remote.lifetimeXp} Lifetime XP & ${remote.lifetimeCoins} Coins from cloud.`,
        'system'
      );
    } catch (err) {
      setCloudSyncStatus('error');
      setCloudFatalError(err instanceof Error ? err : new Error(String(err)));
    }
  };

  // Live IST 4:00 AM Watcher: checks if the 04:00 AM IST daily reset boundary passed.
  // Advances the IST day cleanly without automatically deducting 50% of XP or Coins in the background.
  useEffect(() => {
    const checkRollover = () => {
      const latestIst = getIstDateKey();
      if (latestIst !== currentIstDate) {
        setCurrentIstDate(latestIst);
      }

      if (
        systemState.lastActiveIstDate &&
        systemState.lastActiveIstDate !== latestIst
      ) {
        setSystemState((prev) => ({
          ...prev,
          lastActiveIstDate: latestIst,
        }));
      }
    };

    checkRollover();
    const timer = window.setInterval(checkRollover, 30000);
    return () => window.clearInterval(timer);
  }, [currentIstDate, systemState.lastActiveIstDate]);

  const pushNotification = (
    title: string,
    message: string,
    type: SystemNotification['type'],
    deltas?: { xp?: number; coins?: number; dailyPoints?: number }
  ) => {
    const id = `notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const timestamp = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    const newNotif: SystemNotification = {
      id,
      title,
      message,
      type,
      xpDelta: deltas?.xp,
      coinsDelta: deltas?.coins,
      dailyPointsDelta: deltas?.dailyPoints,
      createdAt: timestamp,
      isFadingOut: false,
    };

    setNotifications((prev) => [newNotif, ...prev.slice(0, 2)]);
    setNotificationHistory((prev) => [newNotif, ...prev.slice(0, 49)]);
    setUnreadNotifCount((prev) => prev + 1);

    // Automatically fade out after 3.8s and dismiss at 4.3s so the user never has to manually cut it
    window.setTimeout(() => {
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isFadingOut: true } : n))
      );
    }, 3800);

    window.setTimeout(() => {
      setNotifications((prev) => prev.filter((n) => n.id !== id));
    }, 4300);
  };

  const dismissNotification = (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  };

  const handleOpenNotificationArea = () => {
    setIsNotificationCenterOpen(true);
    setUnreadNotifCount(0);
  };

  const handleClearAllNotifications = () => {
    setNotifications([]);
    setNotificationHistory([]);
    setUnreadNotifCount(0);
  };

  const handleDeleteHistoryNotification = (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    setNotificationHistory((prev) => prev.filter((n) => n.id !== id));
  };

  const checkAndTriggerLevelUp = (
    previousXp: number,
    xpAdded: number,
    rankUpResult?: {
      unlockedMilestones: RankUpMilestone[];
      totalRankBonusXp: number;
      totalRankBonusCoins: number;
    }
  ) => {
    if (xpAdded <= 0) return;
    const beforeInfo = calculateLevelFromXp(previousXp);
    const updatedXp = previousXp + xpAdded;
    const afterInfo = calculateLevelFromXp(updatedXp);

    if (
      afterInfo.level > beforeInfo.level ||
      (rankUpResult && rankUpResult.unlockedMilestones.length > 0)
    ) {
      setLevelUpEvent({
        previousLevel: beforeInfo.level,
        newLevel: afterInfo.level,
        xpGained: xpAdded,
        previousRank: beforeInfo.rank,
        newRank: afterInfo.rank,
        totalLifetimeXp: updatedXp,
        rankUpMilestones: rankUpResult?.unlockedMilestones,
        rankUpBonusXp: rankUpResult?.totalRankBonusXp,
        rankUpBonusCoins: rankUpResult?.totalRankBonusCoins,
      });
    }
  };

  // Derived today's stats (IST) & Today's Spendable XP Wallet
  const todayStats = getDaySummaryStats(
    currentIstDate,
    systemState.sessions,
    systemState.quests,
    systemState.transactions,
    systemState.dailyTargetMinutes,
    'Today'
  );

  const dailyXpWallet = getDailyXpWallet(
    systemState.sessions,
    systemState.quests,
    systemState.transactions,
    systemState.dailyBonusTracker,
    currentIstDate
  );

  const todayPenaltyStatus = getDailyPenaltyStatus(
    currentIstDate,
    systemState.sessions,
    systemState.quests
  );

  const todayBonusRecord = systemState.dailyBonusTracker[currentIstDate] || {
    fiveHourMilestoneClaimed:
      todayStats.totalMinutes >= systemState.dailyTargetMinutes,
    overtimeBlocksClaimed: Math.floor(
      Math.max(0, todayStats.totalMinutes - systemState.dailyTargetMinutes) / 30
    ),
    manualXpForfeited: 0,
    penaltyApplied: false,
  };

  const todayAppliedPenalties = (systemState.penaltyHistory || []).filter(
    (p) => p.istDateKey === currentIstDate
  );
  const todayDeductedXpTotal = todayAppliedPenalties.reduce(
    (sum, p) => sum + (p.todayXpDeducted || p.xpDeducted || 0),
    0
  );
  const todayDeductedCoinsTotal = todayAppliedPenalties.reduce(
    (sum, p) => sum + (p.coinsDeducted || 0),
    0
  );

  // Handler: Enforce 50% XP & Coin Penalty on today's received XP & Coins for failing Workout + 2-Hour Study/Business goal
  const handleEnforceFiftyPercentPenalty = () => {
    const { nextState, penaltyRecord } = applyFiftyPercentPenalty(
      systemState,
      currentIstDate
    );
    setSystemState(nextState);
    setConfirmPenaltyModal(false);
    setPenaltyEvent(penaltyRecord);
    pushNotification(
      "Today's 50% Penalty Enforced",
      `Deducted -${penaltyRecord.xpDeducted} XP and -${penaltyRecord.coinsDeducted} Coins (50% of today's received rewards).`,
      'penalty',
      {
        xp: -penaltyRecord.xpDeducted,
        coins: -penaltyRecord.coinsDeducted,
      }
    );
  };

  // Handler: Refund / Undo Today's 50% Penalty
  const handleRefundTodayPenalty = () => {
    const { nextState, refundedXp, refundedCoins } = refundDailyPenalty(
      systemState,
      currentIstDate
    );
    if (refundedXp === 0 && refundedCoins === 0) return;
    setSystemState(nextState);
    pushNotification(
      "Today's 50% Penalty Refunded",
      `Restored +${refundedXp} XP and +${refundedCoins} Coins back to your balance.`,
      'bonus',
      {
        xp: refundedXp,
        coins: refundedCoins,
      }
    );
  };

  // Handler: Claim an unlocked Rank-Up Reward manually (e.g., E Rank -> D Rank)
  const handleClaimRankUpReward = (milestoneId: string) => {
    const { nextState, claimedMilestone } = claimRankUpReward(
      systemState,
      milestoneId,
      currentIstDate
    );
    if (!claimedMilestone) return;

    checkAndTriggerLevelUp(
      systemState.lifetimeXp,
      claimedMilestone.bonusXp,
      {
        unlockedMilestones: [claimedMilestone],
        totalRankBonusXp: claimedMilestone.bonusXp,
        totalRankBonusCoins: claimedMilestone.bonusCoins,
      }
    );

    setSystemState(nextState);
    pushNotification(
      `Rank-Up Reward Claimed: ${claimedMilestone.fromRank} → ${claimedMilestone.toRank}`,
      `Unlocked title "${claimedMilestone.titleUnlocked}" and received +${claimedMilestone.bonusXp} Bonus XP & +${claimedMilestone.bonusCoins} Bonus Coins!`,
      'rank_up',
      {
        xp: claimedMilestone.bonusXp,
        coins: claimedMilestone.bonusCoins,
      }
    );
  };

  // Handler: Complete a Productive Task (manual duration or live timer)
  const handleCompleteTask = (
    categoryId: string,
    taskName: string,
    durationMinutes: number,
    method: 'manual' | 'timer'
  ) => {
    const categoryDef =
      systemState.categories.find((c) => c.id === categoryId) ||
      systemState.categories[0];
    if (!categoryDef) return;

    const rewards = calculateTaskRewards(
      categoryDef,
      durationMinutes,
      systemState.dailyPointsPer30Min,
      todayStats.totalMinutes,
      todayBonusRecord,
      systemState.dailyTargetMinutes
    );

    const now = new Date();
    const istKey = getIstDateKey(now);

    const newSession = {
      id: `sess-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      category: categoryDef.id,
      categoryName: categoryDef.name,
      taskName,
      durationMinutes,
      durationSeconds: durationMinutes * 60,
      xpEarned: rewards.baseXp,
      coinsEarned: rewards.baseCoins,
      dailyPointsEarned: rewards.dailyPoints,
      bonusXpEarned: rewards.bonusXp,
      bonusCoinsEarned: rewards.bonusCoins,
      method,
      completedAt: now.toISOString(),
      istDateKey: istKey,
    };

    const rankEval = evaluateRankUpRewardsOnXpGain(
      systemState.lifetimeXp,
      systemState.lifetimeXp + rewards.totalXp,
      systemState.quests,
      istKey
    );

    const combinedXpAdded = rewards.totalXp + rankEval.totalRankBonusXp;
    const combinedCoinsAdded = rewards.totalCoins + rankEval.totalRankBonusCoins;
    const highestMilestone =
      rankEval.unlockedMilestones[rankEval.unlockedMilestones.length - 1];

    checkAndTriggerLevelUp(systemState.lifetimeXp, combinedXpAdded, {
      unlockedMilestones: rankEval.unlockedMilestones,
      totalRankBonusXp: rankEval.totalRankBonusXp,
      totalRankBonusCoins: rankEval.totalRankBonusCoins,
    });

    if (rewards.fiveHourBonusTriggered) {
      setDailyTargetEvent({
        todayTotalMinutes: todayStats.totalMinutes + durationMinutes,
        bonusXp: rewards.bonusXp,
        bonusCoins: rewards.bonusCoins,
      });
    }

    const updatedOvertimeBlocks =
      todayBonusRecord.overtimeBlocksClaimed + rewards.newOvertimeBlocksCount;

    setSystemState((prev) => ({
      ...prev,
      hunterTitle: highestMilestone
        ? highestMilestone.titleUnlocked
        : prev.hunterTitle,
      lifetimeXp: prev.lifetimeXp + combinedXpAdded,
      lifetimeCoins: prev.lifetimeCoins + combinedCoinsAdded,
      lastActiveIstDate: istKey,
      sessions: [newSession, ...prev.sessions],
      quests:
        rankEval.newRankRewardQuests.length > 0
          ? [...rankEval.newRankRewardQuests, ...prev.quests]
          : prev.quests,
      dailyBonusTracker: {
        ...prev.dailyBonusTracker,
        [istKey]: {
          ...todayBonusRecord,
          fiveHourMilestoneClaimed:
            todayBonusRecord.fiveHourMilestoneClaimed ||
            rewards.fiveHourBonusTriggered,
          overtimeBlocksClaimed: updatedOvertimeBlocks,
        },
      },
    }));

    const bonusNote =
      rewards.bonusXp > 0
        ? ` Includes +${rewards.bonusXp} Bonus XP & +${rewards.bonusCoins} Bonus Coins for ${formatDurationMinutes(systemState.dailyTargetMinutes)}+ target!`
        : '';

    pushNotification(
      `${categoryDef.name}: ${taskName}`,
      `Completed ${formatDurationMinutes(durationMinutes)}.${bonusNote}`,
      'session',
      {
        xp: rewards.totalXp,
        coins: rewards.totalCoins,
        dailyPoints: rewards.dailyPoints,
      }
    );

    if (rankEval.unlockedMilestones.length > 0 && highestMilestone) {
      pushNotification(
        `RANK UP REWARD: ${highestMilestone.fromRank} → ${highestMilestone.toRank}`,
        `Ascended to ${highestMilestone.toRank}! Awarded +${rankEval.totalRankBonusXp} Bonus XP, +${rankEval.totalRankBonusCoins} Bonus Coins & Title "${highestMilestone.titleUnlocked}".`,
        'rank_up',
        {
          xp: rankEval.totalRankBonusXp,
          coins: rankEval.totalRankBonusCoins,
        }
      );
    }
  };

  // Handler: Instant Daily Goal Hours update directly from Dashboard
  const handleQuickChangeDailyTargetMinutes = (newTargetMinutes: number) => {
    const clampedMinutes = Math.max(
      60,
      Math.min(960, Math.round(newTargetMinutes / 30) * 30)
    );
    setSystemState((prev) => ({
      ...prev,
      dailyTargetMinutes: clampedMinutes,
    }));
    pushNotification(
      'Daily Productivity Target Updated',
      `Your daily productivity goal is now set to ${formatDurationMinutes(clampedMinutes)} per day.`,
      'system'
    );
  };

  // Handler: Add Custom Task to a Category
  const handleAddCustomTask = (categoryId: string, newTaskName: string) => {
    setSystemState((prev) => ({
      ...prev,
      categories: prev.categories.map((cat) =>
        cat.id === categoryId && !cat.tasks.includes(newTaskName)
          ? { ...cat, tasks: [...cat.tasks, newTaskName] }
          : cat
      ),
    }));
    pushNotification(
      'Custom Task Added',
      `"${newTaskName}" is now available in your task list.`,
      'system'
    );
  };

  // Handler: Add Custom Category
  const handleAddCustomCategory = (
    name: string,
    xpPer30Min: number,
    coinsPer30Min: number,
    initialTask: string
  ) => {
    const id = `custom-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString().slice(-4)}`;
    const newCat: CategoryDefinition = {
      id,
      name,
      shortName: name.slice(0, 14),
      colorHex: '#38BDF8',
      badgeClass: 'text-sky-300 border-sky-500/40 bg-sky-500/10',
      tasks: [initialTask],
      xpPer30Min,
      coinsPer30Min,
      isCustom: true,
    };
    setSystemState((prev) => ({
      ...prev,
      categories: [...prev.categories, newCat],
    }));
    pushNotification(
      'New Category Registered',
      `Created category "${name}" (+${xpPer30Min} XP / +${coinsPer30Min} Coins per 30m).`,
      'system'
    );
  };

  // Quest Handlers
  const handleAddQuest = (
    title: string,
    category: string,
    targetMinutes: number,
    difficulty: QuestDifficulty,
    xpReward: number,
    coinReward: number
  ) => {
    const newQuest = {
      id: `quest-${Date.now()}`,
      title,
      category,
      targetMinutes,
      difficulty,
      status: 'active' as const,
      xpReward,
      coinReward,
      isCustom: true,
      createdAt: new Date().toISOString(),
    };
    setSystemState((prev) => ({
      ...prev,
      quests: [newQuest, ...prev.quests],
    }));
    pushNotification(
      'Custom Quest Created',
      `"${title}" (${difficulty}) added to Active Quests.`,
      'quest'
    );
  };

  const handleAcceptQuest = (questId: string) => {
    setSystemState((prev) => ({
      ...prev,
      quests: prev.quests.map((q) =>
        q.id === questId && q.status === 'available'
          ? { ...q, status: 'active' }
          : q
      ),
    }));
    pushNotification('Quest Accepted', 'Moved directive to Active Quests.', 'quest');
  };

  const handleCompleteQuest = (questId: string) => {
    const target = systemState.quests.find((q) => q.id === questId);
    if (!target || target.status === 'completed') return;

    const now = new Date();
    const istKey = getIstDateKey(now);

    const rankEval = evaluateRankUpRewardsOnXpGain(
      systemState.lifetimeXp,
      systemState.lifetimeXp + target.xpReward,
      systemState.quests,
      istKey
    );

    const combinedXpAdded = target.xpReward + rankEval.totalRankBonusXp;
    const combinedCoinsAdded = target.coinReward + rankEval.totalRankBonusCoins;
    const highestMilestone =
      rankEval.unlockedMilestones[rankEval.unlockedMilestones.length - 1];

    checkAndTriggerLevelUp(systemState.lifetimeXp, combinedXpAdded, {
      unlockedMilestones: rankEval.unlockedMilestones,
      totalRankBonusXp: rankEval.totalRankBonusXp,
      totalRankBonusCoins: rankEval.totalRankBonusCoins,
    });

    setSystemState((prev) => {
      const updatedQuests = prev.quests.map((q) =>
        q.id === questId
          ? {
              ...q,
              status: 'completed' as const,
              completedAt: now.toISOString(),
              completedIstDateKey: istKey,
            }
          : q
      );
      return {
        ...prev,
        hunterTitle: highestMilestone
          ? highestMilestone.titleUnlocked
          : prev.hunterTitle,
        lifetimeXp: prev.lifetimeXp + combinedXpAdded,
        lifetimeCoins: prev.lifetimeCoins + combinedCoinsAdded,
        quests:
          rankEval.newRankRewardQuests.length > 0
            ? [...rankEval.newRankRewardQuests, ...updatedQuests]
            : updatedQuests,
      };
    });

    pushNotification(
      'Quest Directive Cleared!',
      `Completed "${target.title}" (${target.difficulty}).`,
      'quest',
      { xp: target.xpReward, coins: target.coinReward }
    );

    if (rankEval.unlockedMilestones.length > 0 && highestMilestone) {
      pushNotification(
        `RANK UP REWARD: ${highestMilestone.fromRank} → ${highestMilestone.toRank}`,
        `Ascended to ${highestMilestone.toRank}! Awarded +${rankEval.totalRankBonusXp} Bonus XP, +${rankEval.totalRankBonusCoins} Bonus Coins & Title "${highestMilestone.titleUnlocked}".`,
        'rank_up',
        {
          xp: rankEval.totalRankBonusXp,
          coins: rankEval.totalRankBonusCoins,
        }
      );
    }
  };

  const handleUpdateQuest = (
    questId: string,
    updates: {
      title: string;
      category: string;
      targetMinutes: number;
      difficulty: QuestDifficulty;
      xpReward: number;
      coinReward: number;
    }
  ) => {
    setSystemState((prev) => ({
      ...prev,
      quests: prev.quests.map((q) => (q.id === questId ? { ...q, ...updates } : q)),
    }));
    pushNotification('Quest Updated', `Saved changes to "${updates.title}".`, 'system');
  };

  const handleDeleteQuest = (questId: string) => {
    const target = systemState.quests.find((q) => q.id === questId);
    setSystemState((prev) => ({
      ...prev,
      quests: prev.quests.filter((q) => q.id !== questId),
    }));
    if (target) {
      pushNotification('Quest Deleted', `Removed "${target.title}".`, 'system');
    }
  };

  // Entertainment Portal Purchase Handler (supports spending Today's XP OR Lifetime Coins!)
  const handlePurchaseReward = (
    reward: RewardShopItem,
    currency: PaymentCurrency
  ) => {
    const check = validatePortalPurchase(
      reward,
      currency,
      dailyXpWallet.availableTodayXp,
      systemState.lifetimeCoins,
      systemState.transactions,
      currentIstDate
    );
    if (!check.canPurchase) return;

    const xpCost = reward.costXp || reward.costCoins * 2;
    const now = new Date();
    const tx = {
      id: `tx-${Date.now()}`,
      rewardId: reward.id,
      rewardType: reward.type,
      title: reward.title,
      currency,
      costXp: currency === 'xp' ? xpCost : 0,
      costCoins: currency === 'coins' ? reward.costCoins : 0,
      unitAmount: reward.unitAmount,
      unitLabel: reward.unitLabel,
      durationMinutes: reward.durationMinutes || 20,
      purchasedAt: now.toISOString(),
      istDateKey: currentIstDate,
    };

    setSystemState((prev) => ({
      ...prev,
      // CRITICAL: Lifetime Level XP NEVER decreases when buying entertainment!
      // Only Spendable XP decreases (tracked via tx in transactions).
      lifetimeCoins:
        currency === 'coins'
          ? Math.max(0, prev.lifetimeCoins - reward.costCoins)
          : prev.lifetimeCoins,
      transactions: [tx, ...prev.transactions],
    }));

    if (currency === 'xp') {
      pushNotification(
        'Entertainment Bought & Used with XP',
        `Used ${xpCost} Spendable XP for "${reward.title}". Marked as used today — your Hunter Level & Lifetime Level XP are never reduced!`,
        'reward',
        {}
      );
    } else {
      pushNotification(
        'Entertainment Bought & Used with Coins',
        `Used ${reward.costCoins} Coins for "${reward.title}". Coins deducted and session marked as used!`,
        'reward',
        { coins: -reward.costCoins }
      );
    }
  };

  // Handler: Manually Reset Today's Unused Spendable XP to 0
  const handleResetUnusedDailyXp = () => {
    const unused = dailyXpWallet.availableTodayXp;
    if (unused <= 0) return;

    setSystemState((prev) => {
      const currentRec = prev.dailyBonusTracker[currentIstDate] || {
        fiveHourMilestoneClaimed: false,
        overtimeBlocksClaimed: 0,
        manualXpForfeited: 0,
      };
      return {
        ...prev,
        dailyBonusTracker: {
          ...prev.dailyBonusTracker,
          [currentIstDate]: {
            ...currentRec,
            manualXpForfeited: (currentRec.manualXpForfeited || 0) + unused,
          },
        },
      };
    });

    pushNotification(
      "Today's Unused XP Reset to 0",
      `Expired ${unused} unused Daily Spendable XP. Earn fresh XP from new tasks to use the portal today.`,
      'system'
    );
  };

  const handleAddCustomReward = (
    title: string,
    subtitle: string,
    costXp: number,
    costCoins: number,
    dailyLimit: number,
    durationMinutes: number
  ) => {
    const newReward: RewardShopItem = {
      id: `reward-custom-${Date.now()}`,
      type: 'custom',
      title,
      subtitle,
      costXp,
      costCoins,
      dailyLimit,
      unitAmount: 1,
      unitLabel: 'unlock',
      durationMinutes,
      isCustom: true,
    };
    setSystemState((prev) => ({
      ...prev,
      rewardsCatalog: [...prev.rewardsCatalog, newReward],
    }));
    pushNotification(
      'Custom Entertainment Added',
      `Added "${title}" (${costXp} XP / ${costCoins} Coins) to the Entertainment Portal.`,
      'system'
    );
  };

  // Settings Handlers
  const handleUpdateProfileAndTargets = (
    hunterName: string,
    hunterTitle: string,
    dailyTargetMinutes: number,
    dailyPointsPer30Min: number
  ) => {
    setSystemState((prev) => ({
      ...prev,
      hunterName,
      hunterTitle,
      dailyTargetMinutes,
      dailyPointsPer30Min,
    }));
    pushNotification(
      'Profile & Daily Target Saved',
      `Updated profile for ${hunterName} and set target to ${formatDurationMinutes(dailyTargetMinutes)}.`,
      'system'
    );
  };

  const handleUpdateCategoryRates = (updatedCategories: CategoryDefinition[]) => {
    setSystemState((prev) => ({
      ...prev,
      categories: updatedCategories,
    }));
    pushNotification(
      'Reward Formula Updated',
      'Saved category XP and Coin reward rates per 30 minutes.',
      'system'
    );
  };

  const handleUpdateRewardsCatalog = (updatedRewards: RewardShopItem[]) => {
    setSystemState((prev) => ({
      ...prev,
      rewardsCatalog: updatedRewards,
    }));
    pushNotification(
      'Entertainment Portal Updated',
      'Saved XP prices, Coin prices, and daily limits.',
      'system'
    );
  };

  const handleImportState = (imported: unknown): boolean => {
    if (!imported || typeof imported !== 'object') return false;
    const migrated = migrateOrLoadState(imported);
    setSystemState(migrated);
    pushNotification(
      'Data Backup Restored',
      `Restored progress for ${migrated.hunterName} (${migrated.lifetimeXp} XP, ${migrated.lifetimeCoins} Coins).`,
      'system'
    );
    return true;
  };

  const handleResetXpOnly = () => {
    const preservedCoins = systemState.lifetimeCoins;
    setSystemState((prev) => resetXpOnlyKeepCoins(prev));
    setConfirmTotalResetModal(false);
    pushNotification(
      'XP Reset to 0 — Coins Preserved!',
      `Reset XP back to 0 XP (Level 1). Your ${preservedCoins.toLocaleString()} Coins were NOT reset and remain intact.`,
      'system'
    );
  };

  // Derived lifetime metrics & Rank-Up Rewards status
  const levelInfo = calculateLevelFromXp(systemState.lifetimeXp);
  const rankUpStatuses = getRankUpMilestonesStatus(
    systemState.lifetimeXp,
    systemState.quests
  );
  const nextRankMilestone =
    rankUpStatuses.find((r) => !r.isUnlocked) ||
    rankUpStatuses[rankUpStatuses.length - 1];
  const claimableRankMilestones = rankUpStatuses.filter((r) => r.canClaim);
  const claimedRankRewardsCount = rankUpStatuses.filter((r) => r.isClaimed).length;

  const totalProductiveMinutes = systemState.sessions.reduce(
    (sum, s) => sum + s.durationMinutes,
    0
  );
  const visibleQuests = systemState.quests.filter(
    (q) => !q.id.startsWith('rank-reward-')
  );
  const activeQuests = visibleQuests.filter((q) => q.status === 'active');
  const completedQuestsCount = visibleQuests.filter(
    (q) => q.status === 'completed'
  ).length;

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

  const rankEmblemCode =
    levelInfo.rank === 'National Level Hunter'
      ? 'NL'
      : levelInfo.rank.split(' ')[0];

  return (
    <div className="min-h-screen text-slate-100 flex flex-col overflow-x-hidden">
      {/* Top Bar with Brand, Responsive Navigation, Notification Area & Cloud Sync / Portal Controls */}
      <header className="sticky top-0 z-30 bg-[#050811]/92 backdrop-blur-xl border-b border-sky-500/25 px-3 sm:px-6 py-2.5 sm:py-3 flex items-center justify-between gap-2 sm:gap-4 shadow-lg shadow-slate-950/60">
        {/* Zone 1: Brand Wordmark with System Emblem */}
        <a
          href="#dashboard"
          onClick={(e) => {
            e.preventDefault();
            setActiveTab('dashboard');
          }}
          className="flex items-center gap-2 text-xs sm:text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 group"
        >
          <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-sky-500/15 border border-sky-400/45 flex items-center justify-center text-sky-300 font-mono-tabular text-[11px] sm:text-xs font-extrabold group-hover:border-sky-300 transition-colors">
            SL
          </span>
          <span>
            SOLO LEVELING<span className="hidden sm:inline"> SYSTEM</span>
          </span>
        </a>

        {/* Zone 2: 7 Main Navigation Links (shown inline at xl 1280px+ to prevent header crowding on half-screen laptops) */}
        <nav
          className="hidden xl:flex items-center gap-4 2xl:gap-5 text-xs xl:text-sm font-medium text-slate-300"
          aria-label="Primary navigation"
        >
          {NAV_ITEMS.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              onClick={(e) => {
                e.preventDefault();
                setActiveTab(item.id);
              }}
              className={`py-1.5 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                activeTab === item.id
                  ? 'text-sky-300 border-sky-400 font-semibold'
                  : 'text-slate-400 border-transparent hover:text-white'
              }`}
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: Notification Area, Cloud Sync & Entertainment Portal Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {/* Notification Area Button (Auto-Fading Toasts + Persistent Notification Center) */}
          <button
            type="button"
            onClick={handleOpenNotificationArea}
            data-testid="open-notification-area-btn"
            title="Open System Notification Area (Auto-fading toasts are saved here)"
            className="relative px-2 sm:px-3 py-1.5 sm:py-2 text-xs font-semibold text-sky-200 bg-slate-900/90 hover:bg-slate-800 border border-sky-500/40 rounded-xl transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
          >
            <Bell className="w-3.5 h-3.5 text-sky-400" />
            <span className="hidden md:inline">Notifications</span>
            <span
              className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono-tabular font-bold ${
                unreadNotifCount > 0
                  ? 'bg-sky-400 text-slate-950'
                  : 'bg-slate-800 text-slate-300'
              }`}
              data-testid="notification-area-count-badge"
            >
              {notificationHistory.length}
            </span>
          </button>

          {authUser ? (
            <button
              type="button"
              onClick={handleGoogleSignOut}
              data-testid="header-cloud-sync-btn"
              title={`Cloud synced as ${authUser.email || 'Google Account'} — click to sign out`}
              className="px-2 sm:px-3 py-1.5 sm:py-2 text-xs font-semibold text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/35 rounded-xl transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
            >
              {cloudSyncStatus === 'syncing' ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Cloud className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">
                {cloudSyncStatus === 'syncing' ? 'Syncing…' : 'Cloud Synced'}
              </span>
              <LogOut className="w-3 h-3 text-slate-400" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleGoogleSignIn}
              data-testid="header-cloud-sync-btn"
              className="px-2 sm:px-3.5 py-1.5 sm:py-2 text-xs font-semibold text-sky-200 bg-slate-900/90 hover:bg-slate-800 border border-sky-500/40 rounded-xl transition-colors whitespace-nowrap shrink-0 flex items-center gap-1 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5 text-sky-400" />
              <span className="hidden sm:inline">Cloud Sync Sign In</span>
              <span className="sm:hidden">Sync</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveTab('shop')}
            className="px-2.5 sm:px-4 py-1.5 sm:py-2 text-xs font-bold text-slate-950 bg-sky-400 hover:bg-sky-300 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm shadow-sky-500/20"
          >
            <span className="hidden sm:inline">XP Entertainment Portal</span>
            <span className="sm:hidden">Portal</span>
          </button>
        </div>
      </header>

      {/* Responsive Mobile / Tablet / Half-Screen Navigation Strip */}
      <nav
        className="xl:hidden flex items-center gap-1.5 bg-[#070D1C]/95 border-b border-sky-500/20 px-3 sm:px-6 py-2 overflow-x-auto"
        aria-label="Mobile navigation"
      >
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveTab(item.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeTab === item.id
                ? 'bg-sky-400 text-slate-950 font-bold'
                : 'text-slate-400 hover:text-white hover:bg-slate-900'
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {/* Main Content Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3.5 sm:px-6 py-5 sm:py-7 space-y-6 sm:space-y-7 min-w-0">
        {/* Top Hunter Status & Exact XP + Coins Wallet Strip (Overflow-Proof Responsive Layout) */}
        <section
          aria-label="Hunter Status & XP and Coin Balances"
          className="system-panel-active rounded-2xl p-4 sm:p-6 overflow-hidden"
        >
          <div className="space-y-5">
            {/* Row 1: Hunter Identity + Rank Insignia + Level Bar + Cross-Device Cloud Sync Control */}
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
              {/* Left: Hunter Identity & Level / Rank */}
              <div className="min-w-0 flex-1 flex items-start gap-3.5 sm:gap-4">
                {/* Dynamic Hunter Rank Insignia Emblem */}
                <div
                  className="hidden sm:flex w-14 h-14 rounded-2xl bg-gradient-to-b from-sky-500/25 to-slate-950 border border-sky-400/50 flex-col items-center justify-center shrink-0 shadow-inner"
                  aria-hidden="true"
                >
                  <span className="text-[10px] uppercase tracking-widest text-sky-300 font-semibold leading-none">
                    RANK
                  </span>
                  <span className="text-xl font-extrabold font-mono-tabular text-white leading-tight mt-0.5">
                    {rankEmblemCode}
                  </span>
                </div>

                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-sky-300 font-medium">
                    <span className="uppercase tracking-wider font-semibold">
                      PLAYER STATUS
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-300 font-semibold">
                      {systemState.hunterTitle}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular text-slate-300">
                      IST Date: {currentIstDate}
                    </span>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={() => setConfirmTotalResetModal(true)}
                      className="text-sky-300 hover:text-sky-200 underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset XP Only (Keep Coins)</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                    <h1
                      className="text-2xl sm:text-4xl font-bold text-white tracking-tight"
                      data-testid="header-hunter-name"
                    >
                      {systemState.hunterName}
                    </h1>
                    <div className="flex items-center gap-2 text-sm sm:text-base text-sky-300 font-semibold whitespace-nowrap">
                      <Shield className="w-4 h-4 text-sky-400 shrink-0" />
                      <span data-testid="header-hunter-rank">{levelInfo.rank}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className="font-mono-tabular text-white font-bold"
                        data-testid="header-hunter-level"
                      >
                        Level {levelInfo.level}
                      </span>
                    </div>
                  </div>

                  {/* Level XP Progress Bar */}
                  <div className="pt-1 max-w-xl w-full">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-300 mb-1.5 font-mono-tabular">
                      <span>
                        Level {levelInfo.level} → Level {levelInfo.level + 1}
                      </span>
                      <span className="text-sky-300 font-semibold whitespace-nowrap">
                        {levelInfo.currentLevelXp} / {levelInfo.xpForNextLevel} XP ({levelInfo.progressPercent}%)
                      </span>
                    </div>
                    <div
                      className="w-full h-3 rounded-full bg-slate-950 overflow-hidden border border-sky-500/40 p-0.5"
                      role="progressbar"
                      aria-valuenow={levelInfo.progressPercent}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label="Character level XP progress"
                    >
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-sky-500 via-sky-400 to-cyan-300 transition-all duration-300"
                        style={{ width: `${levelInfo.progressPercent}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Right: Phone & Laptop Cloud Sync Box */}
              <div
                className="p-3.5 rounded-xl bg-slate-950/90 border border-sky-500/30 flex flex-col sm:flex-row lg:flex-col xl:flex-row sm:items-center justify-between gap-3 shrink-0"
                data-testid="cloud-sync-panel"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-semibold">
                    {authUser ? (
                      <>
                        <Cloud className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span className="text-emerald-300">
                          {cloudSyncStatus === 'syncing'
                            ? 'Syncing to Cloud…'
                            : 'Cloud Sync Active (Phone & Laptop)'}
                        </span>
                      </>
                    ) : (
                      <>
                        <CloudOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span className="text-amber-300">
                          Not Signed In on This Device
                        </span>
                      </>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5 break-words">
                    {authUser
                      ? `Account: ${authUser.email || authUser.displayName || 'Google Account'}`
                      : 'Sign in with Google on BOTH phone and laptop to sync live'}
                  </div>
                </div>

                {authUser ? (
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={handlePushLocalToCloud}
                      data-testid="cloud-push-btn"
                      title="Save this device's current progress to the cloud"
                      className="px-2.5 py-1.5 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer"
                    >
                      <Cloud className="w-3.5 h-3.5" />
                      <span>Save Device to Cloud</span>
                    </button>
                    <button
                      type="button"
                      onClick={handlePullFromCloud}
                      data-testid="cloud-pull-btn"
                      title="Load the latest cloud progress onto this device"
                      className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-sky-500/40 text-xs font-semibold text-sky-300 inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Pull Cloud</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleGoogleSignOut}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-300 hover:text-white inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    data-testid="panel-google-signin-btn"
                    className="px-3.5 py-2 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>Sign In with Google</span>
                  </button>
                )}
              </div>
            </div>

            {/* Row 2: Full-Width Responsive 5-Card Wallet Bento Grid (Never Overflows) */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 w-full">
              {/* 1. Spendable XP (Never Auto-Resets) */}
              <div className="hud-stat-card min-w-0 p-3.5 sm:p-4 rounded-xl border border-sky-400/45 border-t-2 border-t-sky-400">
                <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-sky-300 font-semibold">
                  <span>Spendable XP</span>
                  <Zap className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                </div>
                <div
                  className="text-xl sm:text-2xl font-bold font-mono-tabular text-sky-300 mt-1 truncate"
                  data-testid="currency-today-spendable-xp"
                >
                  {dailyXpWallet.availableTodayXp} XP
                </div>
                <div
                  className="text-[11px] text-emerald-300 font-medium mt-1 leading-snug"
                  data-testid="xp-never-resets-note"
                >
                  Never Auto-Resets · Portal Ready
                </div>
              </div>

              {/* 2. Available Coins (NEVER Resets) */}
              <div className="hud-stat-card min-w-0 p-3.5 sm:p-4 rounded-xl border border-amber-500/45 border-t-2 border-t-amber-400">
                <div className="flex items-center justify-between gap-1 text-xs text-amber-300 font-semibold">
                  <span className="truncate">My Coins</span>
                  <Coins className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                </div>
                <div
                  className="text-xl sm:text-2xl font-bold font-mono-tabular text-amber-300 mt-1 truncate"
                  data-testid="currency-lifetime-coins"
                >
                  {systemState.lifetimeCoins.toLocaleString()}
                </div>
                <div className="text-[11px] text-emerald-300 font-medium mt-1 leading-snug">
                  Coins NEVER Reset
                </div>
              </div>

              {/* 3. Permanent Lifetime Level XP (Never Reduced by Portal Purchases) */}
              <div className="hud-stat-card min-w-0 p-3.5 sm:p-4 rounded-xl border border-slate-700/80 border-t-2 border-t-cyan-400">
                <div className="flex items-center justify-between gap-1 text-xs text-slate-300 font-semibold">
                  <span className="truncate">Lifetime Level XP</span>
                  <Sparkles className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                </div>
                <div
                  className="text-xl sm:text-2xl font-bold font-mono-tabular text-white mt-1 truncate"
                  data-testid="currency-lifetime-xp"
                >
                  {systemState.lifetimeXp.toLocaleString()} XP
                </div>
                <div className="text-[11px] text-emerald-300 font-medium mt-1 leading-snug">
                  Permanent · Never Drops on Portal Use
                </div>
              </div>

              {/* 4. Daily Points */}
              <div className="hud-stat-card min-w-0 p-3.5 sm:p-4 rounded-xl border border-emerald-500/40 border-t-2 border-t-emerald-400">
                <div className="flex items-center justify-between gap-1 text-xs text-emerald-200 font-semibold">
                  <span className="truncate">Daily Points</span>
                  <Flame className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                </div>
                <div
                  className="text-xl sm:text-2xl font-bold font-mono-tabular text-emerald-300 mt-1 truncate"
                  data-testid="currency-daily-points"
                >
                  {todayStats.dailyPoints} DP
                </div>
                <div className="text-[11px] text-slate-400 mt-1 leading-snug">
                  Resets 04:00 AM IST
                </div>
              </div>

              {/* 5. Total Time Invested */}
              <div className="hud-stat-card min-w-0 p-3.5 sm:p-4 rounded-xl border border-indigo-500/40 border-t-2 border-t-indigo-400 col-span-2 sm:col-span-1">
                <div className="flex items-center justify-between gap-1 text-xs text-indigo-200 font-semibold">
                  <span className="truncate">Time Invested</span>
                  <Clock className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                </div>
                <div
                  className="text-xl sm:text-2xl font-bold font-mono-tabular text-white mt-1 truncate"
                  data-testid="currency-total-time"
                >
                  {formatTotalHours(totalProductiveMinutes)}
                </div>
                <div className="text-[11px] text-slate-400 font-mono-tabular mt-1 leading-snug">
                  {formatDurationMinutes(totalProductiveMinutes)} Lifetime
                </div>
              </div>
            </div>
          </div>

          {/* Rank Progression Tiers Strip */}
          <div className="mt-5 pt-4 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-400 font-medium">Hunter Rank Hierarchy:</span>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              {RANK_ROADMAP.map((tier, idx) => {
                const isCurrent = levelInfo.rank === tier.rank;
                return (
                  <React.Fragment key={tier.rank}>
                    <span
                      className={`font-mono-tabular ${
                        isCurrent
                          ? 'text-sky-300 font-bold underline underline-offset-4'
                          : 'text-slate-400'
                      }`}
                    >
                      {tier.rank} ({tier.range})
                    </span>
                    {idx < RANK_ROADMAP.length - 1 && (
                      <span className="text-slate-700" aria-hidden="true">
                        /
                      </span>
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          </div>
        </section>

        {/* VIEW 1: DASHBOARD */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6 sm:space-y-7 min-w-0">
            {/* RANK-UP REWARDS (E RANK -> D RANK -> NATIONAL LEVEL) & SYSTEM NOTIFICATION AREA */}
            <section
              aria-label="Hunter Rank-Up Rewards & Notification Area"
              data-testid="dashboard-rank-up-and-notification-panel"
              className="system-panel-gold rounded-2xl p-4 sm:p-6 overflow-hidden"
            >
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                {/* Left 7 Columns: Rank-Up Rewards Ascension Roadmap (E Rank -> D Rank & beyond) */}
                <div className="xl:col-span-7 flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                        <Crown className="w-4 h-4 text-amber-400 shrink-0" />
                        <span>HUNTER RANK-UP REWARDS ACTIVE</span>
                        <span aria-hidden="true" className="text-slate-600">
                          ·
                        </span>
                        <span className="font-mono-tabular text-sky-300">
                          {claimedRankRewardsCount}/{rankUpStatuses.length} Rank Chests Claimed
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => setActiveTab('character')}
                        className="text-xs font-semibold text-sky-300 hover:text-sky-200 underline cursor-pointer"
                      >
                        View All 6 Rank Rewards →
                      </button>
                    </div>

                    <h2 className="text-lg sm:text-xl font-bold text-white mt-1.5">
                      Next Rank Ascension:{' '}
                      <span className="text-amber-300">
                        {nextRankMilestone.fromRank} → {nextRankMilestone.toRank}
                      </span>{' '}
                      <span className="text-xs sm:text-sm font-mono-tabular text-slate-300 font-normal">
                        (Unlocks at Level {nextRankMilestone.minLevel})
                      </span>
                    </h2>
                    <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                      When your Hunter Rank advances (starting with{' '}
                      <strong className="text-amber-300">E Rank → D Rank at Level 6</strong>), you automatically unlock a Rank-Up Reward chest granting{' '}
                      <strong className="text-sky-300">
                        +{nextRankMilestone.bonusXp} Bonus XP
                      </strong>
                      ,{' '}
                      <strong className="text-amber-300">
                        +{nextRankMilestone.bonusCoins} Bonus Coins
                      </strong>
                      , and the title{' '}
                      <strong className="text-emerald-300">
                        &ldquo;{nextRankMilestone.titleUnlocked}&rdquo;
                      </strong>
                      .
                    </p>

                    {/* Next Rank-Up Progress Bar */}
                    <div className="mt-3.5 p-3.5 rounded-xl bg-slate-950/90 border border-amber-500/35">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tabular mb-1.5">
                        <span className="text-slate-200 font-semibold">
                          Progress to {nextRankMilestone.toRank} (Lv.{' '}
                          {nextRankMilestone.minLevel})
                        </span>
                        <span className="text-amber-300 font-bold">
                          {systemState.lifetimeXp.toLocaleString()} /{' '}
                          {nextRankMilestone.minCumulativeXp.toLocaleString()} XP (
                          {nextRankMilestone.progressPercent}%)
                        </span>
                      </div>
                      <div className="w-full h-2.5 rounded-full bg-slate-900 overflow-hidden border border-amber-500/30">
                        <div
                          className="h-full bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-300 transition-all duration-300"
                          style={{ width: `${nextRankMilestone.progressPercent}%` }}
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 mt-2 text-[11px] text-slate-400">
                        <span>
                          {nextRankMilestone.xpRemaining > 0
                            ? `${nextRankMilestone.xpRemaining.toLocaleString()} XP remaining (Level ${levelInfo.level} → Level ${nextRankMilestone.minLevel} for ${nextRankMilestone.toRank})`
                            : `${nextRankMilestone.toRank} Milestone Unlocked!`}
                        </span>
                        <span className="font-mono-tabular text-emerald-300 font-semibold">
                          Reward: +{nextRankMilestone.bonusXp} XP &amp; +
                          {nextRankMilestone.bonusCoins} Coins
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Compact 3-Tier Rank-Up Preview Cards (E->D, D->C, C->B) */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {rankUpStatuses.slice(0, 3).map((item) => {
                      const { isClaimed, canClaim } = item;
                      return (
                        <div
                          key={item.id}
                          data-testid={`dashboard-rank-reward-${item.id}`}
                          className={`p-3 rounded-xl border flex flex-col justify-between gap-2 ${
                            isClaimed
                              ? 'bg-emerald-950/25 border-emerald-500/45'
                              : canClaim
                                ? 'bg-amber-500/15 border-amber-400'
                                : 'bg-slate-950/90 border-slate-800'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-1 text-[11px] font-bold">
                              <span className="text-white">
                                {item.fromRank} → {item.toRank}
                              </span>
                              <span className="font-mono-tabular text-sky-300">
                                Lv. {item.minLevel}
                              </span>
                            </div>
                            <div className="text-xs font-mono-tabular font-bold text-amber-300 mt-1">
                              +{item.bonusXp} XP · +{item.bonusCoins} Coins
                            </div>
                          </div>

                          {isClaimed ? (
                            <div className="text-[11px] font-semibold text-emerald-300 flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              <span>Claimed</span>
                            </div>
                          ) : canClaim ? (
                            <button
                              type="button"
                              onClick={() => handleClaimRankUpReward(item.id)}
                              className="w-full py-1 px-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-[11px] cursor-pointer"
                            >
                              Claim Reward Now
                            </button>
                          ) : (
                            <div className="text-[11px] text-slate-400 flex items-center gap-1 font-mono-tabular">
                              <Lock className="w-3 h-3 text-slate-500 shrink-0" />
                              <span>Need Lv. {item.minLevel}</span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Right 5 Columns: Dedicated System Notification Area (Auto-Fade Toasts + Persistent Log) */}
                <div
                  className="xl:col-span-5 p-4 rounded-xl bg-slate-950/95 border border-sky-500/35 flex flex-col justify-between gap-3"
                  data-testid="dashboard-notification-area"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-800/80">
                      <div className="flex items-center gap-2.5">
                        <div className="p-2 rounded-lg bg-sky-500/15 border border-sky-400/40 text-sky-300">
                          <Bell className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <h3 className="text-sm font-bold text-white">
                              System Notification Area
                            </h3>
                            <span aria-hidden="true" className="text-slate-600">
                              ·
                            </span>
                            <span className="text-emerald-300 text-[11px] font-semibold">
                              Auto-Fades in 4s
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400">
                            Pop-up alerts fade automatically — view or clear recent logs anytime
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {notificationHistory.length > 0 && (
                          <button
                            type="button"
                            onClick={handleClearAllNotifications}
                            title="Clear all notifications"
                            className="p-1.5 rounded-lg bg-slate-900 hover:bg-rose-500/20 border border-slate-800 hover:border-rose-500/40 text-slate-400 hover:text-rose-300 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={handleOpenNotificationArea}
                          data-testid="dashboard-open-notification-drawer-btn"
                          className="px-2.5 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-400 hover:text-slate-950 border border-sky-400/40 text-sky-300 text-xs font-semibold transition-colors cursor-pointer"
                        >
                          Open All ({notificationHistory.length})
                        </button>
                      </div>
                    </div>

                    {/* Recent 2 Notifications Preview Inside Dashboard Notification Area */}
                    {notificationHistory.length === 0 ? (
                      <div className="py-6 text-center text-xs text-slate-400">
                        No notifications in your log right now. Complete a task or quest to see live auto-fading updates!
                      </div>
                    ) : (
                      <div className="space-y-2 mt-3">
                        {notificationHistory.slice(0, 2).map((item) => (
                          <div
                            key={item.id}
                            className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800/90 flex items-start justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-bold text-white truncate">
                                  {item.title}
                                </span>
                                {item.createdAt && (
                                  <span className="text-[10px] font-mono-tabular text-slate-400 shrink-0">
                                    · {item.createdAt}
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-300 line-clamp-2 mt-0.5">
                                {item.message}
                              </p>
                              {(item.xpDelta !== undefined ||
                                item.coinsDelta !== undefined) && (
                                <div className="flex flex-wrap items-center gap-2 mt-1 text-[10px] font-mono-tabular font-semibold">
                                  {item.xpDelta !== undefined && item.xpDelta !== 0 && (
                                    <span
                                      className={
                                        item.xpDelta > 0
                                          ? 'text-sky-300'
                                          : 'text-rose-400'
                                      }
                                    >
                                      {item.xpDelta > 0
                                        ? `+${item.xpDelta}`
                                        : item.xpDelta}{' '}
                                      XP
                                    </span>
                                  )}
                                  {item.coinsDelta !== undefined &&
                                    item.coinsDelta !== 0 && (
                                      <span
                                        className={
                                          item.coinsDelta > 0
                                            ? 'text-amber-300'
                                            : 'text-rose-400'
                                        }
                                      >
                                        {item.coinsDelta > 0
                                          ? `+${item.coinsDelta}`
                                          : item.coinsDelta}{' '}
                                        Coins
                                      </span>
                                    )}
                                </div>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() => handleDeleteHistoryNotification(item.id)}
                              aria-label="Remove notification from log"
                              className="text-slate-500 hover:text-slate-300 p-1 shrink-0 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {claimableRankMilestones.length > 0 && (
                    <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2">
                      <span className="text-xs text-amber-300 font-semibold">
                        {claimableRankMilestones.length} Rank-Up Reward ready to claim!
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleClaimRankUpReward(
                            claimableRankMilestones[0].id
                          )
                        }
                        className="px-3 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs cursor-pointer"
                      >
                        Claim Now
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* DAILY PENALTY SURVIVAL DIRECTIVE: Workout + 2-Hour Study/Business Goal (-50% XP & -50% Coins Penalty) */}
            <section
              aria-label="Daily Penalty Survival Directive"
              className={`rounded-2xl p-4 sm:p-6 overflow-hidden ${
                todayPenaltyStatus.isPenaltyAvoided
                  ? 'system-panel-emerald'
                  : 'system-panel-danger'
              }`}
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-800/80">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                    <span
                      className={
                        todayPenaltyStatus.isPenaltyAvoided
                          ? 'text-emerald-300'
                          : 'text-rose-400'
                      }
                    >
                      {todayPenaltyStatus.isPenaltyAvoided
                        ? 'SURVIVAL DIRECTIVE CLEARED · PENALTY AVOIDED TODAY'
                        : 'MANDATORY DAILY SURVIVAL DIRECTIVE · DEADLINE: 04:00 AM IST'}
                    </span>
                    <span aria-hidden="true" className="text-slate-600">
                      ·
                    </span>
                    <span className="text-amber-300">
                      Failure Deducts 50% of XP &amp; 50% of Coins
                    </span>
                  </div>
                  <h2 className="text-xl font-bold text-white mt-1 flex flex-wrap items-center gap-2">
                    <span>
                      Daily Penalty Rule: Must Complete Workout + 2 Hours of Study or Business
                    </span>
                  </h2>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                    Before <strong className="text-white">4:00 AM IST</strong> every day, you must complete both <strong className="text-emerald-300">1 Workout session</strong> and at least <strong className="text-sky-300">2 Hours (120 mins) of Study or Business</strong>. Missing either goal triggers the Penalty Zone and deducts <strong className="text-rose-300">50% of your XP and 50% of your Coins</strong>.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  {todayPenaltyStatus.isPenaltyAvoided ? (
                    <div
                      className="px-4 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 text-xs font-bold flex items-center gap-2"
                      data-testid="penalty-status-badge"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Penalty Avoided Today</span>
                    </div>
                  ) : (
                    <div
                      className="px-4 py-2.5 rounded-xl bg-rose-500/15 border border-rose-500/45 text-rose-300 text-xs font-bold flex items-center gap-2"
                      data-testid="penalty-status-badge"
                    >
                      <AlertTriangle className="w-4 h-4" />
                      <span>Penalty Risk Active (-50% XP &amp; Coins)</span>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setConfirmPenaltyModal(true)}
                    data-testid="enforce-penalty-btn"
                    className="px-3.5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Enforce 50% Penalty Now</span>
                  </button>
                </div>
              </div>

              {/* Two Mandatory Survival Requirements + 50% Deduction Preview Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mt-5">
                {/* Requirement 1: Daily Workout */}
                <div
                  className={`p-5 rounded-xl bg-slate-950/90 border flex flex-col justify-between gap-4 ${
                    todayPenaltyStatus.workoutCompleted
                      ? 'border-emerald-500/45'
                      : 'border-rose-500/45'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                        1. Mandatory Daily Workout
                      </span>
                      <span
                        className={`text-xs font-mono-tabular font-bold ${
                          todayPenaltyStatus.workoutCompleted
                            ? 'text-emerald-300'
                            : 'text-rose-400'
                        }`}
                        data-testid="penalty-workout-status"
                      >
                        {todayPenaltyStatus.workoutCompleted
                          ? 'CLEARED'
                          : 'INCOMPLETE'}
                      </span>
                    </div>

                    <div className="text-2xl font-bold font-mono-tabular text-white mt-2">
                      {formatDurationMinutes(todayPenaltyStatus.workoutMinutes)}{' '}
                      <span className="text-sm font-normal text-slate-400">
                        Workout Today
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1">
                      {todayPenaltyStatus.workoutCompleted
                        ? 'Workout requirement satisfied for today.'
                        : 'No workout logged today. Complete any workout session before 4:00 AM IST!'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-slate-800/80">
                    <button
                      type="button"
                      onClick={() =>
                        handleCompleteTask('workout', 'Home workout', 30, 'manual')
                      }
                      className="flex-1 py-2 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs cursor-pointer"
                    >
                      Quick Log 30m Workout
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('tasks')}
                      className="py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs text-slate-300 cursor-pointer"
                    >
                      Tasks
                    </button>
                  </div>
                </div>

                {/* Requirement 2: Minimum 2 Hours (120m) of Business or Study */}
                <div
                  className={`p-5 rounded-xl bg-slate-950/90 border flex flex-col justify-between gap-4 ${
                    todayPenaltyStatus.studyOrBusinessCompleted
                      ? 'border-emerald-500/45'
                      : 'border-rose-500/45'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                        2. Min 2-Hour Study / Business
                      </span>
                      <span
                        className={`text-xs font-mono-tabular font-bold ${
                          todayPenaltyStatus.studyOrBusinessCompleted
                            ? 'text-emerald-300'
                            : 'text-rose-400'
                        }`}
                        data-testid="penalty-study-business-status"
                      >
                        {todayPenaltyStatus.studyOrBusinessCompleted
                          ? 'CLEARED (2h+)'
                          : `${formatDurationMinutes(todayPenaltyStatus.remainingStudyOrBusinessMinutes)} LEFT`}
                      </span>
                    </div>

                    <div className="text-2xl font-bold font-mono-tabular text-white mt-2">
                      {formatDurationMinutes(
                        todayPenaltyStatus.studyOrBusinessMinutes
                      )}{' '}
                      <span className="text-sm font-normal text-slate-400">
                        / 2h (120m) Goal
                      </span>
                    </div>

                    <div className="w-full h-2 rounded-full bg-slate-900 overflow-hidden border border-slate-800 mt-2.5">
                      <div
                        className={`h-full transition-all duration-300 ${
                          todayPenaltyStatus.studyOrBusinessCompleted
                            ? 'bg-emerald-400'
                            : 'bg-rose-500'
                        }`}
                        style={{
                          width: `${todayPenaltyStatus.studyOrBusinessProgressPercent}%`,
                        }}
                      />
                    </div>

                    <div className="text-xs text-slate-400 font-mono-tabular mt-2">
                      Study: {formatDurationMinutes(todayPenaltyStatus.studyMinutes)} · Business: {formatDurationMinutes(todayPenaltyStatus.businessMinutes)}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-slate-800/80">
                    <button
                      type="button"
                      onClick={() =>
                        handleCompleteTask('study', 'Exam preparation', 60, 'manual')
                      }
                      className="flex-1 py-2 px-2.5 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-semibold text-xs cursor-pointer"
                    >
                      +1h Study
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleCompleteTask('business', 'Product research', 60, 'manual')
                      }
                      className="flex-1 py-2 px-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-semibold text-xs cursor-pointer"
                    >
                      +1h Business
                    </button>
                  </div>
                </div>

                {/* Card 3: Presentable 50% Daily Penalty Breakdown (Both XP & Coins Received Today) */}
                <div
                  className={`p-5 rounded-xl bg-slate-950/90 border flex flex-col justify-between gap-4 ${
                    todayPenaltyStatus.isPenaltyAvoided
                      ? 'border-emerald-500/45'
                      : 'border-rose-500/45'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-200">
                        3. Today&apos;s 50% Penalty (XP &amp; Coins)
                      </span>
                      <span
                        className={`text-xs font-mono-tabular font-bold ${
                          todayPenaltyStatus.isPenaltyAvoided
                            ? 'text-emerald-300'
                            : 'text-rose-400'
                        }`}
                      >
                        {todayPenaltyStatus.isPenaltyAvoided
                          ? '0% PENALTY · WAIVED'
                          : '-50% OF TODAY'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3 mt-3">
                      {/* Today's XP Penalty Breakdown */}
                      <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] text-slate-400">
                          <span>XP Today</span>
                          <span className="font-mono-tabular text-sky-300 font-semibold">
                            +{todayPenaltyStatus.todayEarnedXp} XP
                          </span>
                        </div>
                        <div className="pt-1 border-t border-slate-800/80">
                          <div className="text-[10px] uppercase tracking-wide text-slate-400">
                            50% XP Penalty
                          </div>
                          <div
                            className={`text-lg font-bold font-mono-tabular mt-0.5 ${
                              todayPenaltyStatus.isPenaltyAvoided
                                ? 'text-emerald-300'
                                : 'text-rose-400'
                            }`}
                            data-testid="penalty-stake-xp"
                          >
                            {todayPenaltyStatus.isPenaltyAvoided
                              ? '0 XP'
                              : `-${Math.floor(todayPenaltyStatus.todayEarnedXp * 0.5)} XP`}
                          </div>
                        </div>
                        <div className="text-[11px] text-slate-300 font-mono-tabular">
                          Kept:{' '}
                          <strong className="text-emerald-300">
                            +{todayPenaltyStatus.netTodayXpAfterPenalty} XP
                          </strong>
                        </div>
                      </div>

                      {/* Today's Coins Penalty Breakdown */}
                      <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] text-slate-400">
                          <span>Coins Today</span>
                          <span className="font-mono-tabular text-amber-300 font-semibold">
                            +{todayPenaltyStatus.todayEarnedCoins} Coins
                          </span>
                        </div>
                        <div className="pt-1 border-t border-slate-800/80">
                          <div className="text-[10px] uppercase tracking-wide text-slate-400">
                            50% Coin Penalty
                          </div>
                          <div
                            className={`text-lg font-bold font-mono-tabular mt-0.5 ${
                              todayPenaltyStatus.isPenaltyAvoided
                                ? 'text-emerald-300'
                                : 'text-rose-400'
                            }`}
                            data-testid="penalty-stake-coins"
                          >
                            {todayPenaltyStatus.isPenaltyAvoided
                              ? '0 Coins'
                              : `-${Math.floor(todayPenaltyStatus.todayEarnedCoins * 0.5)} Coins`}
                          </div>
                        </div>
                        <div className="text-[11px] text-slate-300 font-mono-tabular">
                          Kept:{' '}
                          <strong className="text-emerald-300">
                            +{todayPenaltyStatus.netTodayCoinsAfterPenalty} Coins
                          </strong>
                        </div>
                      </div>
                    </div>
                  </div>

                  {todayDeductedXpTotal > 0 || todayDeductedCoinsTotal > 0 ? (
                    <div className="pt-2.5 border-t border-slate-800/80 flex items-center justify-between gap-2">
                      <span className="text-xs font-mono-tabular text-rose-300">
                        Applied today: -{todayDeductedXpTotal} XP &amp; -{todayDeductedCoinsTotal} Coins
                      </span>
                      <button
                        type="button"
                        onClick={handleRefundTodayPenalty}
                        data-testid="refund-today-penalty-btn"
                        className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-300 text-xs font-semibold whitespace-nowrap cursor-pointer"
                      >
                        Refund Penalty
                      </button>
                    </div>
                  ) : (
                    <div className="pt-2 border-t border-slate-800/80 text-xs text-slate-300">
                      {todayPenaltyStatus.isPenaltyAvoided
                        ? `Workout + 2h Study/Business complete! 100% of today's +${todayPenaltyStatus.todayEarnedXp} XP & +${todayPenaltyStatus.todayEarnedCoins} Coins are protected.`
                        : 'Applies only to 50% of XP & Coins received today. Previous days’ balance is 100% untouched.'}
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* Direct XP & Coin Entertainment Portal Quick Banner on Dashboard */}
            <section
              aria-label="XP & Coin Entertainment Portal Quick Access"
              className="system-panel rounded-2xl p-6"
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 pb-5 border-b border-slate-800/80">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-sky-400 font-medium">
                    <span>XP Entertainment Portal</span>
                    <span aria-hidden="true">·</span>
                    <span>Use Spendable XP or Coins for Entertainment</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-emerald-300">
                      Spendable XP Never Auto-Refreshes
                    </span>
                  </div>
                  <h2 className="text-xl font-bold text-white mt-1">
                    My Balance: <span className="text-sky-300 font-mono-tabular">{dailyXpWallet.availableTodayXp} Spendable XP</span> &amp; <span className="text-amber-300 font-mono-tabular">{systemState.lifetimeCoins} Coins</span>
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">
                    Earn XP and Coins by completing Study, Business, CapCut, Language, Father&apos;s Business, or Workout tasks below. Unused Spendable XP stays in your balance until you spend it!
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => setActiveTab('shop')}
                    className="px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Gift className="w-4 h-4" />
                    <span>Enter XP Entertainment Portal</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setConfirmTotalResetModal(true)}
                    className="px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-sky-500/40 text-xs font-medium text-slate-300 hover:text-sky-200 flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset XP Only (Keep Coins)</span>
                  </button>
                </div>
              </div>

              {/* Quick Portal Cards on Dashboard (Buying immediately marks it as used for Entertainment Portal) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 mt-5">
                {systemState.rewardsCatalog.slice(0, 6).map((rew) => {
                  const xpCost = rew.costXp || rew.costCoins * 2;
                  const usedTodayCount = systemState.transactions.filter(
                    (t) => t.rewardId === rew.id && t.istDateKey === currentIstDate
                  ).length;
                  const remainingToday = Math.max(0, rew.dailyLimit - usedTodayCount);
                  const canUseXp = validatePortalPurchase(
                    rew,
                    'xp',
                    dailyXpWallet.availableTodayXp,
                    systemState.lifetimeCoins,
                    systemState.transactions,
                    currentIstDate
                  ).canPurchase;
                  const canUseCoins = validatePortalPurchase(
                    rew,
                    'coins',
                    dailyXpWallet.availableTodayXp,
                    systemState.lifetimeCoins,
                    systemState.transactions,
                    currentIstDate
                  ).canPurchase;

                  return (
                    <div
                      key={rew.id}
                      className={`p-4 rounded-xl bg-slate-900/80 border flex flex-col justify-between gap-3 ${
                        usedTodayCount > 0
                          ? 'border-emerald-500/45'
                          : 'border-slate-800'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="text-sm font-bold text-white">{rew.title}</div>
                          {usedTodayCount > 0 ? (
                            <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 text-[10px] font-bold font-mono-tabular whitespace-nowrap shrink-0">
                              USED {usedTodayCount}/{rew.dailyLimit} TODAY
                            </span>
                          ) : (
                            <span className="text-[11px] text-slate-400 font-mono-tabular whitespace-nowrap shrink-0">
                              {remainingToday}/{rew.dailyLimit} left
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-400 font-mono-tabular mt-0.5">
                          Cost: <strong className="text-sky-300">{xpCost} XP</strong> or{' '}
                          <strong className="text-amber-300">{rew.costCoins} Coins</strong> · Instant Use
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={remainingToday === 0}
                          onClick={() => {
                            if (canUseXp) {
                              handlePurchaseReward(rew, 'xp');
                            } else {
                              handlePurchaseReward(rew, 'xp');
                            }
                          }}
                          className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-semibold transition-colors ${
                            remainingToday === 0
                              ? 'bg-slate-800/70 text-slate-500 cursor-not-allowed'
                              : canUseXp
                                ? 'bg-sky-500 hover:bg-sky-400 text-slate-950 cursor-pointer'
                                : 'bg-slate-800/90 text-slate-400 cursor-pointer'
                          }`}
                        >
                          {remainingToday === 0 ? 'Limit Used' : `Buy & Use (${xpCost} XP)`}
                        </button>
                        <button
                          type="button"
                          disabled={remainingToday === 0}
                          onClick={() => {
                            handlePurchaseReward(rew, 'coins');
                          }}
                          className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-semibold transition-colors ${
                            remainingToday === 0
                              ? 'bg-slate-800/70 text-slate-500 cursor-not-allowed'
                              : canUseCoins
                                ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                                : 'bg-slate-800/90 text-slate-400 cursor-pointer'
                          }`}
                        >
                          {remainingToday === 0 ? 'Limit Used' : `Buy & Use (${rew.costCoins} Coins)`}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Daily Productivity Target (Default 7 Hours, Changeable Anytime to 5h, 6h, 7h, 8h, 9h, 10h+) */}
            <section
              aria-label="Daily Productivity Target System"
              className="system-panel rounded-2xl p-6"
            >
              <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-sky-400 font-medium">
                    <span>Daily Productivity Directive (IST)</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {formatDurationMinutes(systemState.dailyTargetMinutes)} Target = +100 Bonus XP &amp; +50 Bonus Coins
                    </span>
                  </div>
                  <h2 className="text-xl font-bold text-white mt-1">
                    Today&apos;s Productivity &amp; {formatDurationMinutes(systemState.dailyTargetMinutes)} Target Progress
                  </h2>
                </div>

                {/* Instant Daily Goal Hours Selector (Change between 5h, 6h, 7h, 8h, 9h, 10h or custom +/- 30m) */}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-slate-300 mr-1">
                    Change Goal Hours:
                  </span>
                  {[5, 6, 7, 8, 9, 10].map((hrs) => {
                    const isSelected = systemState.dailyTargetMinutes === hrs * 60;
                    return (
                      <button
                        key={hrs}
                        type="button"
                        onClick={() => handleQuickChangeDailyTargetMinutes(hrs * 60)}
                        data-testid={`goal-hours-btn-${hrs}h`}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-bold font-mono-tabular transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-sky-500 text-slate-950 border border-sky-300'
                            : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700'
                        }`}
                      >
                        {hrs}h
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() =>
                      handleQuickChangeDailyTargetMinutes(
                        systemState.dailyTargetMinutes - 30
                      )
                    }
                    className="px-2 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-mono-tabular text-slate-300 cursor-pointer"
                    title="Decrease daily goal by 30 minutes"
                  >
                    -30m
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleQuickChangeDailyTargetMinutes(
                        systemState.dailyTargetMinutes + 30
                      )
                    }
                    className="px-2 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-mono-tabular text-slate-300 cursor-pointer"
                    title="Increase daily goal by 30 minutes"
                  >
                    +30m
                  </button>
                </div>
              </div>

              {/* Dynamic Daily Target Progress Bar */}
              <div className="mt-5 p-5 rounded-xl bg-slate-950/90 border border-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
                  <div className="flex items-center gap-2">
                    <Flame
                      className={`w-4 h-4 ${
                        todayStats.targetCompleted ? 'text-emerald-400' : 'text-sky-400'
                      }`}
                    />
                    <span className="text-sm font-bold text-white">
                      Today&apos;s Productive Time:{' '}
                      <span className="text-emerald-300 font-mono-tabular">
                        {formatDurationMinutes(todayStats.totalMinutes)}
                      </span>{' '}
                      / {formatDurationMinutes(systemState.dailyTargetMinutes)} Target
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-xs font-mono-tabular">
                    <span className="text-emerald-300 font-semibold">
                      {todayStats.dailyPoints} Daily Points
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-sky-300 font-semibold">
                      +{todayStats.xpEarned} XP Earned Today
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-300 font-semibold">
                      +{todayStats.coinsEarned} Coins Today
                    </span>
                  </div>
                </div>

                <div
                  className="w-full h-3.5 rounded-full bg-slate-900 overflow-hidden border border-sky-500/30"
                  role="progressbar"
                  aria-valuenow={todayStats.targetProgressPercent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Daily productivity target progress"
                >
                  <div
                    className={`h-full transition-all duration-300 ${
                      todayStats.targetCompleted
                        ? 'bg-gradient-to-r from-emerald-500 to-teal-300'
                        : 'bg-gradient-to-r from-sky-500 to-cyan-300'
                    }`}
                    style={{ width: `${todayStats.targetProgressPercent}%` }}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 mt-2">
                  <span>
                    {todayStats.targetCompleted
                      ? 'DAILY TARGET COMPLETED! Every extra 30m today awards +20 Bonus XP & +10 Bonus Coins.'
                      : `${formatDurationMinutes(
                          Math.max(0, systemState.dailyTargetMinutes - todayStats.totalMinutes)
                        )} remaining to unlock +100 Bonus XP & +50 Bonus Coins`}
                  </span>
                  <span className="font-mono-tabular text-sky-300 font-semibold">
                    {todayStats.targetProgressPercent}% of {formatDurationMinutes(systemState.dailyTargetMinutes)} Target
                  </span>
                </div>
              </div>

              {/* Today's & Lifetime Time Across All 6 Core Categories */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 mt-5">
                {systemState.categories.map((cat) => {
                  const todayCatMins = todayStats.categoryMinutes[cat.id] || 0;
                  const lifetimeCatMins = systemState.sessions
                    .filter((s) => s.category === cat.id)
                    .reduce((sum, s) => sum + s.durationMinutes, 0);

                  return (
                    <div
                      key={cat.id}
                      className="p-4 rounded-xl bg-slate-900/75 border border-slate-800 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                          {getCategoryIcon(cat.id)}
                        </div>
                        <div>
                          <div className="text-sm font-bold text-white">{cat.name}</div>
                          <div className="text-xs text-slate-400 font-mono-tabular mt-0.5">
                            Today: <strong className="text-emerald-300">{formatDurationMinutes(todayCatMins)}</strong> · Lifetime: {formatTotalHours(lifetimeCatMins)}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setActiveTab('tasks')}
                        aria-label={`Log task for ${cat.name}`}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-sky-500 hover:text-slate-950 text-xs font-semibold text-sky-300 transition-colors shrink-0 cursor-pointer"
                      >
                        Log
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Interactive Task Execution Directly Accessible on Dashboard */}
            <TasksPanel
              categories={systemState.categories}
              dailyPointsPer30Min={systemState.dailyPointsPer30Min}
              dailyTargetMinutes={systemState.dailyTargetMinutes}
              todayCompletedMinutes={todayStats.totalMinutes}
              todayBonusRecord={todayBonusRecord}
              onCompleteTask={handleCompleteTask}
              onAddCustomTask={handleAddCustomTask}
              onAddCustomCategory={handleAddCustomCategory}
            />

            {/* Active Quests Preview */}
            <div className="system-panel rounded-2xl p-6">
              <div className="flex items-center justify-between pb-4 border-b border-slate-800/80">
                <div className="flex items-center gap-2">
                  <Swords className="w-5 h-5 text-sky-400" />
                  <div>
                    <h3 className="text-lg font-bold text-white">
                      Active Quests ({activeQuests.length})
                    </h3>
                    <p className="text-xs text-slate-400">
                      {completedQuestsCount} lifetime quests completed
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('quests')}
                  className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-sky-300 cursor-pointer"
                >
                  Open Quest Board
                </button>
              </div>

              {activeQuests.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center">
                  All active quests completed! Visit the Quest Board to accept or create new quests.
                </p>
              ) : (
                <div className="divide-y divide-slate-800/80 mt-2">
                  {activeQuests.slice(0, 4).map((q) => (
                    <div
                      key={q.id}
                      className="py-3.5 flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2 text-xs text-slate-400">
                          <span className="text-sky-400 font-semibold">{q.difficulty}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">+{q.xpReward} XP</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular text-amber-300">
                            +{q.coinReward} Coins
                          </span>
                        </div>
                        <div className="text-sm font-semibold text-white mt-0.5">
                          {q.title}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleCompleteQuest(q.id)}
                        className="px-3 py-1.5 rounded-xl bg-sky-500/20 hover:bg-sky-500 hover:text-slate-950 border border-sky-400/40 text-sky-300 font-semibold text-xs flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Complete</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* VIEW 2: TASKS */}
        {activeTab === 'tasks' && (
          <TasksPanel
            categories={systemState.categories}
            dailyPointsPer30Min={systemState.dailyPointsPer30Min}
            dailyTargetMinutes={systemState.dailyTargetMinutes}
            todayCompletedMinutes={todayStats.totalMinutes}
            todayBonusRecord={todayBonusRecord}
            onCompleteTask={handleCompleteTask}
            onAddCustomTask={handleAddCustomTask}
            onAddCustomCategory={handleAddCustomCategory}
          />
        )}

        {/* VIEW 3: QUEST BOARD */}
        {activeTab === 'quests' && (
          <QuestBoardPanel
            quests={visibleQuests}
            categories={systemState.categories}
            onAddQuest={handleAddQuest}
            onAcceptQuest={handleAcceptQuest}
            onCompleteQuest={handleCompleteQuest}
            onUpdateQuest={handleUpdateQuest}
            onDeleteQuest={handleDeleteQuest}
          />
        )}

        {/* VIEW 4: ENTERTAINMENT PORTAL (XP & COIN REWARD SHOP) */}
        {activeTab === 'shop' && (
          <RewardShopPanel
            dailyXpWallet={dailyXpWallet}
            lifetimeXp={systemState.lifetimeXp}
            lifetimeCoins={systemState.lifetimeCoins}
            rewardsCatalog={systemState.rewardsCatalog}
            transactions={systemState.transactions}
            onPurchaseReward={handlePurchaseReward}
            onResetUnusedDailyXp={handleResetUnusedDailyXp}
            onAddCustomReward={handleAddCustomReward}
          />
        )}

        {/* VIEW 5: CHARACTER STATUS */}
        {activeTab === 'character' && (
          <CharacterStatusPanel
            hunterName={systemState.hunterName}
            hunterTitle={systemState.hunterTitle}
            lifetimeXp={systemState.lifetimeXp}
            lifetimeCoins={systemState.lifetimeCoins}
            categories={systemState.categories}
            sessions={systemState.sessions}
            quests={systemState.quests}
            onClaimRankUpReward={handleClaimRankUpReward}
          />
        )}

        {/* VIEW 6: STATISTICS */}
        {activeTab === 'stats' && (
          <StatisticsPanel
            categories={systemState.categories}
            sessions={systemState.sessions}
            quests={visibleQuests}
            transactions={systemState.transactions}
            lifetimeXp={systemState.lifetimeXp}
            lifetimeCoins={systemState.lifetimeCoins}
            dailyTargetMinutes={systemState.dailyTargetMinutes}
          />
        )}

        {/* VIEW 7: SETTINGS */}
        {activeTab === 'settings' && (
          <SettingsPanel
            systemState={systemState}
            onUpdateProfileAndTargets={handleUpdateProfileAndTargets}
            onUpdateCategoryRates={handleUpdateCategoryRates}
            onUpdateRewardsCatalog={handleUpdateRewardsCatalog}
            onImportState={handleImportState}
            onResetXpOnly={handleResetXpOnly}
          />
        )}
      </main>

      {/* Reset XP Only (Never Reset Coins) Confirmation Modal */}
      {confirmTotalResetModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="total-reset-modal-title"
        >
          <div className="system-panel-active max-w-md w-full rounded-2xl p-6">
            <div className="text-xs text-sky-400 font-semibold">
              XP RESET ONLY · COINS PROTECTED
            </div>
            <h3
              id="total-reset-modal-title"
              className="text-xl font-bold text-white mt-1"
            >
              Reset XP Only — Keep All Your Coins?
            </h3>
            <p className="text-sm text-slate-300 mt-2 leading-relaxed">
              This will reset <strong className="text-sky-300">ONLY your XP back to 0 XP</strong> (Today&apos;s Spendable XP = 0 XP and Character Level XP = 0 XP). Your{' '}
              <strong className="text-amber-300 font-mono-tabular">
                {systemState.lifetimeCoins.toLocaleString()} Coins
              </strong>{' '}
              will <strong className="text-emerald-300">NEVER be reset</strong>.
            </p>

            <div className="flex items-center justify-end gap-3 mt-6">
              <button
                type="button"
                onClick={() => setConfirmTotalResetModal(false)}
                className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleResetXpOnly}
                className="px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-semibold cursor-pointer"
              >
                Confirm Reset XP Only (Keep Coins)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 50% Penalty Confirmation Modal */}
      {confirmPenaltyModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="enforce-penalty-modal-title"
        >
          <div className="system-panel-active max-w-md w-full rounded-2xl p-6 border border-rose-500/60">
            <div className="text-xs text-rose-400 font-semibold uppercase tracking-wider">
              DAILY PENALTY ZONE · 50% OF TODAY&apos;S REWARDS
            </div>
            <h3
              id="enforce-penalty-modal-title"
              className="text-xl font-bold text-white mt-1"
            >
              Deduct 50% of Today&apos;s Received XP &amp; Coins?
            </h3>
            <p className="text-sm text-slate-300 mt-2 leading-relaxed">
              Enforcing the daily penalty for missing your mandatory <strong className="text-white">Daily Workout</strong> or <strong className="text-white">2-Hour Study/Business Goal</strong> deducts <strong className="text-rose-300">50% of both the XP and Coins you received today</strong>:
            </p>

            <div className="my-4 p-4 rounded-xl bg-slate-950 border border-rose-500/40 grid grid-cols-2 gap-3 text-center font-mono-tabular">
              <div className="p-2.5 rounded-lg bg-slate-900/90 border border-slate-800">
                <div className="text-[11px] text-slate-400">
                  Received Today: +{todayPenaltyStatus.todayEarnedXp} XP
                </div>
                <div className="text-xs text-rose-300 font-semibold mt-1">
                  50% XP Penalty
                </div>
                <div className="text-lg font-bold text-rose-400 mt-0.5">
                  -{Math.floor(todayPenaltyStatus.todayEarnedXp * 0.5)} XP
                </div>
                <div className="text-[11px] text-emerald-300 mt-1">
                  You Keep Today: +{todayPenaltyStatus.todayEarnedXp - Math.floor(todayPenaltyStatus.todayEarnedXp * 0.5)} XP
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-900/90 border border-slate-800">
                <div className="text-[11px] text-slate-400">
                  Received Today: +{todayPenaltyStatus.todayEarnedCoins} Coins
                </div>
                <div className="text-xs text-rose-300 font-semibold mt-1">
                  50% Coin Penalty
                </div>
                <div className="text-lg font-bold text-rose-400 mt-0.5">
                  -{Math.floor(todayPenaltyStatus.todayEarnedCoins * 0.5)} Coins
                </div>
                <div className="text-[11px] text-emerald-300 mt-1">
                  You Keep Today: +{todayPenaltyStatus.todayEarnedCoins - Math.floor(todayPenaltyStatus.todayEarnedCoins * 0.5)} Coins
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 mt-6">
              <button
                type="button"
                onClick={() => setConfirmPenaltyModal(false)}
                className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleEnforceFiftyPercentPenalty}
                data-testid="confirm-enforce-penalty-btn"
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
              >
                Confirm 50% Penalty (-50% Today&apos;s XP &amp; Coins)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clean Footer */}
      <footer className="border-t border-slate-900 bg-[#04070F] px-6 py-5 mt-12">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <div>
            Solo Leveling Real-Life Progression System · Player: {systemState.hunterName} · Spendable XP &amp; Coins Never Auto-Reset
          </div>
          <div>
            Mandatory Daily Goal: 1 Workout + 2 Hours Study/Business (Failure = -50% XP &amp; -50% Coins)
          </div>
        </div>
      </footer>

      {/* System Notifications, Notification Area Drawer, Daily Target Bonus Modal, 50% Penalty Modal & Level-Up / Rank-Up Modal */}
      <SystemOverlays
        notifications={notifications}
        notificationHistory={notificationHistory}
        isNotificationCenterOpen={isNotificationCenterOpen}
        onCloseNotificationCenter={() => setIsNotificationCenterOpen(false)}
        onClearAllNotifications={handleClearAllNotifications}
        onDeleteHistoryNotification={handleDeleteHistoryNotification}
        onDismissNotification={dismissNotification}
        levelUpEvent={levelUpEvent}
        onDismissLevelUp={() => setLevelUpEvent(null)}
        dailyTargetEvent={dailyTargetEvent}
        onDismissDailyTarget={() => setDailyTargetEvent(null)}
        penaltyEvent={penaltyEvent}
        onDismissPenalty={() => setPenaltyEvent(null)}
      />
    </div>
  );
}
