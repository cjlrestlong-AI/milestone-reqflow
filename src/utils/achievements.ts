import { ACHIEVEMENT_DEFS } from '../data/seed';
import { MILESTONE_ORDER, type AchievementDef, type AppData, type MilestoneStage, type Requirement } from '../types';

export function getCompletedCount(req: Requirement): number {
  let count = 0;
  for (const stage of MILESTONE_ORDER) {
    if (req.milestones[stage].completedAt) count++;
    else break;
  }
  return count;
}

export function getNextStage(req: Requirement): MilestoneStage | null {
  for (const stage of MILESTONE_ORDER) {
    if (!req.milestones[stage].completedAt) return stage;
  }
  return null;
}

export function getLastCompletedStage(req: Requirement): MilestoneStage | null {
  let last: MilestoneStage | null = null;
  for (const stage of MILESTONE_ORDER) {
    if (req.milestones[stage].completedAt) last = stage;
    else break;
  }
  return last;
}

export function getCurrentStageLabel(req: Requirement): { label: string; stage: MilestoneStage | 'PENDING' } {
  const last = getLastCompletedStage(req);
  if (!last) return { label: '待提出', stage: 'PENDING' };
  const map: Record<MilestoneStage, string> = {
    PROPOSED: '已提出',
    SIT: 'SIT 完成',
    UAT: 'UAT 完成',
    PROD: '已投產',
  };
  return { label: map[last], stage: last };
}

export function getAchievementProgress(data: AppData, id: string): number {
  const reqs = data.requirements.filter((r) => !r.deletedAt);
  switch (id) {
    case 'first_proposed':
      return reqs.filter((r) => !!r.milestones.PROPOSED.completedAt).length;
    case 'first_prod':
    case 'prod_veteran':
      return reqs.filter((r) => !!r.milestones.PROD.completedAt).length;
    case 'sit_pioneer':
      return reqs.filter((r) => !!r.milestones.SIT.completedAt).length;
    case 'uat_master':
      return reqs.filter((r) => !!r.milestones.UAT.completedAt).length;
    case 'on_time_delivery':
      return reqs.filter((r) => {
        const prod = r.milestones.PROD;
        return !!prod.completedAt && !!prod.plannedDate && prod.completedAt <= prod.plannedDate;
      }).length;
    case 'cross_team':
      return reqs.filter((r) => r.coUnitIds.length > 0).length;
    case 'tag_architect': {
      const used = new Set<string>();
      reqs.forEach((r) => r.tagIds.forEach((t) => used.add(t)));
      return used.size;
    }
    case 'meticulous_notes':
      return reqs.reduce((sum, r) => sum + r.notes.length, 0);
    case 'combo_master':
      return data.stats.maxCombo;
    case 'multi_system': {
      const systems = new Set<string>();
      reqs.forEach((r) => r.systemIds.forEach((s) => systems.add(s)));
      return systems.size;
    }
    case 'grand_collector': {
      const unlockedOthers = Object.keys(data.stats.unlockedAchievements).filter((k) => k !== 'grand_collector');
      return unlockedOthers.length;
    }
    default:
      return 0;
  }
}

export function evaluateAchievements(data: AppData): {
  newlyUnlocked: AchievementDef[];
  updatedUnlockedMap: Record<string, string>;
  bonusXp: number;
} {
  const updatedUnlockedMap = { ...data.stats.unlockedAchievements };
  const newlyUnlocked: AchievementDef[] = [];
  let bonusXp = 0;
  const nowIso = new Date().toISOString();

  // First pass: all non-meta achievements
  for (const def of ACHIEVEMENT_DEFS) {
    if (def.id === 'grand_collector') continue;
    if (updatedUnlockedMap[def.id]) continue;
    const val = getAchievementProgress(data, def.id);
    if (val >= def.target) {
      updatedUnlockedMap[def.id] = nowIso;
      newlyUnlocked.push(def);
      bonusXp += def.xp;
    }
  }

  // Second pass: meta achievement
  const grandDef = ACHIEVEMENT_DEFS.find((d) => d.id === 'grand_collector');
  if (grandDef && !updatedUnlockedMap[grandDef.id]) {
    const othersCount = Object.keys(updatedUnlockedMap).filter((k) => k !== 'grand_collector').length;
    if (othersCount >= grandDef.target) {
      updatedUnlockedMap[grandDef.id] = nowIso;
      newlyUnlocked.push(grandDef);
      bonusXp += grandDef.xp;
    }
  }

  return { newlyUnlocked, updatedUnlockedMap, bonusXp };
}

export function todayYMD(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
