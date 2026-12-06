import { getSetting } from '../db/schema.js';

export function calculateUserRank(user) {
  if (!user) {
    return {
      rankKey: 'bronze',
      rankName: 'Tân Thủ',
      rankBadge: '🥉',
      nextRankKey: 'silver',
      nextRankName: 'Cao Thủ',
      currentEarned: 0,
      nextRankEarned: 100000,
      amountNeeded: 100000,
      progressPct: 0,
      bonusCashbackPct: 0,
      daysAttached: 1,
    };
  }

  const dbEarned = Number(user.lifetime_earned ?? user.lifetimeEarned ?? 0);
  const walletSum = Number(user.balance || 0) + Number(user.held_balance || 0) + Number(user.pending_balance || 0);
  const lifetimeEarned = Math.max(dbEarned, walletSum);
  
  // Dynamic settings from DB or defaults
  const threshSilver = Number(getSetting('rank_threshold_silver', 100000)) || 100000;
  const threshGold = Number(getSetting('rank_threshold_gold', 500000)) || 500000;
  const threshDiamond = Number(getSetting('rank_threshold_diamond', 2000000)) || 2000000;
  const threshLegend = Number(getSetting('rank_threshold_legend', 5000000)) || 5000000;

  const bonusBronze = Number(getSetting('rank_bonus_bronze', 0)) || 0;
  const bonusSilver = Number(getSetting('rank_bonus_silver', 2)) || 2;
  const bonusGold = Number(getSetting('rank_bonus_gold', 5)) || 5;
  const bonusDiamond = Number(getSetting('rank_bonus_diamond', 8)) || 8;
  const bonusLegend = Number(getSetting('rank_bonus_legend', 10)) || 10;

  // Days attached calculating
  let days = 1;
  if (user.created_at || user.createdAt) {
    const createdTime = new Date(user.created_at || user.createdAt).getTime();
    if (!isNaN(createdTime)) {
      days = Math.max(1, Math.floor((Date.now() - createdTime) / (1000 * 60 * 60 * 24)));
    }
  }

  let rankKey = 'bronze';
  let rankName = 'Tân Thủ';
  let rankBadge = '🥉';
  let nextRankKey = 'silver';
  let nextRankName = 'Cao Thủ';
  let nextRankEarned = threshSilver;
  let bonusCashbackPct = bonusBronze;

  if (lifetimeEarned >= threshLegend) {
    rankKey = 'legend';
    rankName = 'Huyền Thoại';
    rankBadge = '👑';
    nextRankKey = null;
    nextRankName = null;
    nextRankEarned = threshLegend;
    bonusCashbackPct = bonusLegend;
  } else if (lifetimeEarned >= threshDiamond) {
    rankKey = 'diamond';
    rankName = 'Siêu Phẩm';
    rankBadge = '💎';
    nextRankKey = 'legend';
    nextRankName = 'Huyền Thoại';
    nextRankEarned = threshLegend;
    bonusCashbackPct = bonusDiamond;
  } else if (lifetimeEarned >= threshGold) {
    rankKey = 'gold';
    rankName = 'Chuyên Gia';
    rankBadge = '🥇';
    nextRankKey = 'diamond';
    nextRankName = 'Siêu Phẩm';
    nextRankEarned = threshDiamond;
    bonusCashbackPct = bonusGold;
  } else if (lifetimeEarned >= threshSilver) {
    rankKey = 'silver';
    rankName = 'Cao Thủ';
    rankBadge = '🥈';
    nextRankKey = 'gold';
    nextRankName = 'Chuyên Gia';
    nextRankEarned = threshGold;
    bonusCashbackPct = bonusSilver;
  }

  const amountNeeded = nextRankKey ? Math.max(0, nextRankEarned - lifetimeEarned) : 0;
  const prevRankEarned = rankKey === 'silver' ? threshSilver : rankKey === 'gold' ? threshGold : rankKey === 'diamond' ? threshDiamond : 0;
  const progressRange = nextRankEarned - prevRankEarned;
  const currentProgress = lifetimeEarned - prevRankEarned;
  const progressPct = nextRankKey ? Math.min(100, Math.max(0, Math.round((currentProgress / (progressRange || 1)) * 100))) : 100;

  return {
    rankKey,
    rankName,
    rankBadge,
    nextRankKey,
    nextRankName,
    currentEarned: lifetimeEarned,
    nextRankEarned,
    amountNeeded,
    progressPct,
    bonusCashbackPct,
    daysAttached: days,
  };
}
