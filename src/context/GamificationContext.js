import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const TIERS = [
  { level: 1, title: 'Rookie Courier',    minXp: 0,    maxXp: 200,  badgeIcon: 'bicycle',       color: '#a1a1aa' },
  { level: 2, title: 'Speedy Dispatcher', minXp: 200,  maxXp: 500,  badgeIcon: 'flash',         color: '#38bdf8' },
  { level: 3, title: 'Road Warrior',      minXp: 500,  maxXp: 1000, badgeIcon: 'car-sport',     color: '#34d399' },
  { level: 4, title: 'Priority Ace',      minXp: 1000, maxXp: 1800, badgeIcon: 'shield-star',   color: '#fbbf24' },
  { level: 5, title: 'Master Driver',     minXp: 1800, maxXp: 3000, badgeIcon: 'ribbon',        color: '#a855f7' },
  { level: 6, title: 'Elite Legend',      minXp: 3000, maxXp: 5000, badgeIcon: 'trophy',        color: '#f43f5e' },
];

export const ALL_BADGES = [
  {
    id: 'first_drop',
    title: 'First Drop',
    desc: 'Completed your very first delivery stop',
    icon: 'cube',
    iconOutline: 'cube-outline',
    color: '#38bdf8',
  },
  {
    id: 'speed_demon',
    title: 'Route Runner',
    desc: 'Delivered 3 or more stops today',
    icon: 'flash',
    iconOutline: 'flash-outline',
    color: '#f59e0b',
  },
  {
    id: 'signature_ace',
    title: 'Proof Verified',
    desc: 'Secured customer signature on delivery',
    icon: 'pencil',
    iconOutline: 'pencil-outline',
    color: '#10b981',
  },
  {
    id: 'photo_guard',
    title: 'Visual Proof',
    desc: 'Captured photographic proof of drop-off',
    icon: 'camera',
    iconOutline: 'camera-outline',
    color: '#8b5cf6',
  },
  {
    id: 'streak_3',
    title: 'Streak Master',
    desc: 'Maintained a 3+ day consecutive delivery streak',
    icon: 'flame',
    iconOutline: 'flame-outline',
    color: '#ef4444',
  },
  {
    id: 'priority_hero',
    title: 'Priority Ace',
    desc: 'Completed a designated Priority route stop',
    icon: 'star',
    iconOutline: 'star-outline',
    color: '#ec4899',
  },
];

const STORAGE_KEY = '@drv_gamification_v1';

const GamificationContext = createContext(null);

export function GamificationProvider({ children }) {
  const [xp, setXp] = useState(380); // default starting XP with friendly level 2
  const [streak, setStreak] = useState(4); // 4 days streak default
  const [completedStopsToday, setCompletedStopsToday] = useState(2);
  const [unlockedBadges, setUnlockedBadges] = useState(['first_drop', 'speed_demon']);
  const [celebration, setCelebration] = useState(null); // { xpGained, leveledUp, newLevel, newBadges, stopId }

  // Load saved state
  useEffect(() => {
    async function loadData() {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed.xp !== undefined) setXp(parsed.xp);
          if (parsed.streak !== undefined) setStreak(parsed.streak);
          if (parsed.completedStopsToday !== undefined) setCompletedStopsToday(parsed.completedStopsToday);
          if (parsed.unlockedBadges) setUnlockedBadges(parsed.unlockedBadges);
        }
      } catch (err) {
        console.warn('Failed to load gamification data:', err);
      }
    }
    loadData();
  }, []);

  // Save on state change
  const persistState = useCallback(async (newXp, newStreak, newStopsToday, newBadges) => {
    try {
      await AsyncStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          xp: newXp,
          streak: newStreak,
          completedStopsToday: newStopsToday,
          unlockedBadges: newBadges,
        })
      );
    } catch (e) {
      console.warn('Failed to persist gamification state:', e);
    }
  }, []);

  // Calculate tier & level
  const currentTier = TIERS.slice().reverse().find(t => xp >= t.minXp) || TIERS[0];
  const nextTier = TIERS.find(t => t.level === currentTier.level + 1);
  const xpInLevel = xp - currentTier.minXp;
  const xpNeeded = nextTier ? nextTier.minXp - currentTier.minXp : 1000;
  const progressRatio = nextTier ? Math.min(1, Math.max(0, xpInLevel / xpNeeded)) : 1;

  // Daily Quests definition based on current progress
  const dailyQuests = [
    {
      id: 'quest_first',
      title: 'First Stop of the Day',
      desc: 'Complete at least 1 delivery stop',
      xpReward: 50,
      progress: Math.min(1, completedStopsToday),
      target: 1,
      completed: completedStopsToday >= 1,
      icon: 'cube-outline',
    },
    {
      id: 'quest_trio',
      title: 'Triple Dispatch',
      desc: 'Deliver 3 packages today',
      xpReward: 100,
      progress: Math.min(3, completedStopsToday),
      target: 3,
      completed: completedStopsToday >= 3,
      icon: 'navigate-outline',
    },
    {
      id: 'quest_streak',
      title: 'Keep the Fire Lit',
      desc: 'Maintain daily dispatch streak',
      xpReward: 75,
      progress: Math.min(3, streak),
      target: 3,
      completed: streak >= 3,
      icon: 'flame-outline',
    },
  ];

  // Record a completed delivery
  const recordDelivery = useCallback(
    ({ barcode, isPriority = false, hasSignature = false, hasPhoto = false }) => {
      let earnedXp = 100; // Base delivery XP
      if (isPriority) earnedXp += 50;
      if (hasSignature) earnedXp += 25;
      if (hasPhoto) earnedXp += 25;

      const prevLevel = currentTier.level;
      const nextXp = xp + earnedXp;
      const nextStopsToday = completedStopsToday + 1;
      const nextStreak = streak > 0 ? streak : 1;

      // Check badges
      const newBadges = [];
      const updatedBadges = [...unlockedBadges];

      function grantBadge(bId) {
        if (!updatedBadges.includes(bId)) {
          updatedBadges.push(bId);
          newBadges.push(ALL_BADGES.find(b => b.id === bId));
        }
      }

      grantBadge('first_drop');
      if (nextStopsToday >= 3) grantBadge('speed_demon');
      if (hasSignature) grantBadge('signature_ace');
      if (hasPhoto) grantBadge('photo_guard');
      if (nextStreak >= 3) grantBadge('streak_3');
      if (isPriority) grantBadge('priority_hero');

      // Check tier / level up
      const newlyCalculatedTier = TIERS.slice().reverse().find(t => nextXp >= t.minXp) || TIERS[0];
      const leveledUp = newlyCalculatedTier.level > prevLevel;

      setXp(nextXp);
      setStreak(nextStreak);
      setCompletedStopsToday(nextStopsToday);
      setUnlockedBadges(updatedBadges);
      persistState(nextXp, nextStreak, nextStopsToday, updatedBadges);

      const celebData = {
        stopBarcode: barcode,
        xpGained: earnedXp,
        leveledUp,
        newLevel: newlyCalculatedTier,
        newBadges,
      };

      setCelebration(celebData);
      return celebData;
    },
    [xp, completedStopsToday, streak, unlockedBadges, currentTier.level, persistState]
  );

  const clearCelebration = useCallback(() => {
    setCelebration(null);
  }, []);

  return (
    <GamificationContext.Provider
      value={{
        xp,
        currentTier,
        nextTier,
        xpInLevel,
        xpNeeded,
        progressRatio,
        streak,
        completedStopsToday,
        dailyQuests,
        allBadges: ALL_BADGES,
        unlockedBadges,
        celebration,
        recordDelivery,
        clearCelebration,
      }}
    >
      {children}
    </GamificationContext.Provider>
  );
}

export function useGamification() {
  const ctx = useContext(GamificationContext);
  if (!ctx) {
    throw new Error('useGamification must be used within GamificationProvider');
  }
  return ctx;
}
