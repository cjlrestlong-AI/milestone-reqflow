export type MilestoneStage = 'PROPOSED' | 'SIT' | 'UAT' | 'PROD';

export const MILESTONE_ORDER: MilestoneStage[] = ['PROPOSED', 'SIT', 'UAT', 'PROD'];

export const MILESTONE_META: Record<
  MilestoneStage,
  {
    label: string;
    short: string;
    xp: number;
    colorVar: string;
    bgVar: string;
  }
> = {
  PROPOSED: {
    label: '需求提出',
    short: '提出',
    xp: 25,
    colorVar: 'var(--stage-proposed)',
    bgVar: 'var(--stage-proposed-bg)',
  },
  SIT: {
    label: 'SIT',
    short: 'SIT',
    xp: 45,
    colorVar: 'var(--stage-sit)',
    bgVar: 'var(--stage-sit-bg)',
  },
  UAT: {
    label: 'UAT',
    short: 'UAT',
    xp: 60,
    colorVar: 'var(--stage-uat)',
    bgVar: 'var(--stage-uat-bg)',
  },
  PROD: {
    label: '投產',
    short: '投產',
    xp: 120,
    colorVar: 'var(--stage-prod)',
    bgVar: 'var(--stage-prod-bg)',
  },
};

export type Priority = 'HIGH' | 'MEDIUM' | 'LOW';

export interface MilestoneRecord {
  plannedDate: string; // YYYY-MM-DD or ''
  completedAt: string | null; // YYYY-MM-DD or null
}

export interface NoteItem {
  id: string;
  content: string;
  createdAt: string; // ISO string
}

export interface Requirement {
  id: string;
  code: string; // Manual requirement ID
  title: string;
  priority: Priority;
  requestingUnitId: string;
  leadUnitId: string;
  coUnitIds: string[];
  systemIds: string[];
  tagIds: string[];
  milestones: Record<MilestoneStage, MilestoneRecord>;
  notes: NoteItem[];
  deletedAt?: string | null;
  archivedAt?: string | null;
  order: number;
  createdAt: string;
}

export interface RequirementTemplate {
  id: string;
  name: string;
  description: string;
  priority: Priority;
  requestingUnitId: string;
  leadUnitId: string;
  coUnitIds: string[];
  systemIds: string[];
  tagIds: string[];
  offsetDays: {
    SIT: number;
    UAT: number;
    PROD: number;
  };
}

export interface UnitItem {
  id: string;
  name: string;
  code: string;
}

export interface SystemItem {
  id: string;
  name: string;
  code: string;
  color: string;
}

export interface TagItem {
  id: string;
  name: string;
  color: string;
}

export type ParameterCategory = 'requestingUnits' | 'leadUnits' | 'coUnits' | 'systems' | 'tags';

export type AchievementTier = 'bronze' | 'silver' | 'gold' | 'platinum';

export interface AchievementDef {
  id: string;
  title: string;
  subtitle: string;
  tier: AchievementTier;
  xp: number;
  icon: 'flag' | 'rocket' | 'layers' | 'checkShield' | 'crown' | 'clock' | 'users' | 'tags' | 'scroll' | 'zap' | 'cpu' | 'gem';
  target: number;
}

export interface UnlockedAchievement {
  id: string;
  unlockedAt: string;
}

export interface UserStats {
  xp: number;
  totalMilestonesCompleted: number;
  maxCombo: number;
  unlockedAchievements: Record<string, string>; // id -> ISO date
}

export interface AppData {
  requirements: Requirement[];
  requestingUnits: UnitItem[];
  leadUnits: UnitItem[];
  coUnits: UnitItem[];
  systems: SystemItem[];
  tags: TagItem[];
  templates?: RequirementTemplate[];
  stats: UserStats;
}

export type ViewTab = 'requirements' | 'calendar' | 'analytics' | 'showcase' | 'parameters' | 'achievements' | 'trash';

export type SortField = 'order' | 'code' | 'stage' | 'prodDate' | 'priority' | 'createdAt';
export type SortDir = 'asc' | 'desc';

export interface FloatingXp {
  id: string;
  x: number;
  y: number;
  amount: number;
  label?: string;
  isGrand?: boolean;
}

export interface AchievementToastItem {
  id: string;
  achievement: AchievementDef;
}
