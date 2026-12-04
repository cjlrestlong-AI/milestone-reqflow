import type { AchievementDef, AppData, RequirementTemplate } from '../types';

export const ACHIEVEMENT_DEFS: AchievementDef[] = [
  {
    id: 'first_proposed',
    title: '啟程之星',
    subtitle: '完成首筆「需求提出」節點',
    tier: 'bronze',
    xp: 50,
    icon: 'flag',
    target: 1,
  },
  {
    id: 'first_prod',
    title: '首戰告捷',
    subtitle: '完成首筆需求正式投產',
    tier: 'bronze',
    xp: 100,
    icon: 'rocket',
    target: 1,
  },
  {
    id: 'sit_pioneer',
    title: '整合先鋒',
    subtitle: '累計通過 3 次 SIT 節點',
    tier: 'bronze',
    xp: 80,
    icon: 'layers',
    target: 3,
  },
  {
    id: 'uat_master',
    title: '驗收達人',
    subtitle: '累計通過 3 次 UAT 節點',
    tier: 'silver',
    xp: 120,
    icon: 'checkShield',
    target: 3,
  },
  {
    id: 'prod_veteran',
    title: '投產專家',
    subtitle: '累計完成 3 筆需求投產',
    tier: 'gold',
    xp: 220,
    icon: 'crown',
    target: 3,
  },
  {
    id: 'on_time_delivery',
    title: '準時交付',
    subtitle: '於預計投產日前（含當日）投產',
    tier: 'silver',
    xp: 140,
    icon: 'clock',
    target: 1,
  },
  {
    id: 'cross_team',
    title: '跨部協作',
    subtitle: '建立包含協辦單位的需求',
    tier: 'bronze',
    xp: 60,
    icon: 'users',
    target: 1,
  },
  {
    id: 'tag_architect',
    title: '標籤策展',
    subtitle: '需求中使用 4 種以上不同標籤',
    tier: 'bronze',
    xp: 70,
    icon: 'tags',
    target: 4,
  },
  {
    id: 'meticulous_notes',
    title: '詳實紀錄',
    subtitle: '累計撰寫 5 則需求備註',
    tier: 'bronze',
    xp: 75,
    icon: 'scroll',
    target: 5,
  },
  {
    id: 'combo_master',
    title: '勢如破竹',
    subtitle: '達成 3 連擊推進里程碑',
    tier: 'gold',
    xp: 180,
    icon: 'zap',
    target: 3,
  },
  {
    id: 'multi_system',
    title: '多線並進',
    subtitle: '同時涵蓋 3 個以上開發系統',
    tier: 'silver',
    xp: 110,
    icon: 'cpu',
    target: 3,
  },
  {
    id: 'grand_collector',
    title: '殿堂徽章',
    subtitle: '解鎖 8 枚以上其他成就',
    tier: 'platinum',
    xp: 350,
    icon: 'gem',
    target: 8,
  },
];

export const LEVEL_TITLES = [
  '見習協調員',
  '需求整理師',
  '進度推動者',
  '里程碑專家',
  '交付領航員',
  '系統架構推手',
  '投產指揮官',
  '傳奇交付大師',
];

export function getLevelInfo(xp: number) {
  let level = 1;
  let threshold = 180;
  let remaining = xp;
  while (remaining >= threshold) {
    remaining -= threshold;
    level += 1;
    threshold = Math.round(180 * Math.pow(1.28, level - 1));
  }
  const title = LEVEL_TITLES[Math.min(level - 1, LEVEL_TITLES.length - 1)];
  const progress = Math.min(1, remaining / threshold);
  return {
    level,
    title,
    currentXp: remaining,
    nextLevelXp: threshold,
    progress,
    totalXp: xp,
  };
}

export const COLOR_SWATCHES = [
  '#C85A17',
  '#3B6EA5',
  '#1F8A70',
  '#B8860B',
  '#B43C4A',
  '#5A6B7C',
  '#7C5A3C',
  '#2E7D32',
];

export const DEFAULT_TEMPLATES: RequirementTemplate[] = [
  {
    id: 'tpl-1',
    name: '年度重點專案',
    description: '高優先級 · 數金/核心跨系統 · 預設 21 天投產節奏',
    priority: 'HIGH',
    requestingUnitId: 'ru-1',
    leadUnitId: 'lu-2',
    coUnitIds: ['cu-1', 'cu-3'],
    systemIds: ['sys-1', 'sys-2'],
    tagIds: ['tag-5', 'tag-4'],
    offsetDays: { SIT: 7, UAT: 14, PROD: 21 },
  },
  {
    id: 'tpl-2',
    name: '法遵合規例行調整',
    description: '高優先級 · 風險/法遵協作 · 預設 14 天快速上線',
    priority: 'HIGH',
    requestingUnitId: 'ru-3',
    leadUnitId: 'lu-3',
    coUnitIds: ['cu-4', 'cu-1'],
    systemIds: ['sys-3'],
    tagIds: ['tag-1'],
    offsetDays: { SIT: 5, UAT: 10, PROD: 14 },
  },
  {
    id: 'tpl-3',
    name: '系統體驗與效能優化',
    description: '中優先級 · 單系統迭代 · 預設 18 天週期',
    priority: 'MEDIUM',
    requestingUnitId: 'ru-1',
    leadUnitId: 'lu-2',
    coUnitIds: ['cu-3'],
    systemIds: ['sys-4'],
    tagIds: ['tag-2', 'tag-3'],
    offsetDays: { SIT: 6, UAT: 12, PROD: 18 },
  },
];

function recentWorkdayIso(workdaysBack: number): string {
  const d = new Date();
  while (d.getDay() === 0 || d.getDay() === 6) {
    d.setDate(d.getDate() - 1);
  }
  let left = workdaysBack;
  while (left > 0) {
    d.setDate(d.getDate() - 1);
    if (d.getDay() !== 0 && d.getDay() !== 6) left -= 1;
  }
  d.setHours(10, 30, 0, 0);
  return d.toISOString();
}

export const INITIAL_DATA: AppData = {
  requestingUnits: [
    { id: 'ru-1', code: 'DIG', name: '數位金融部' },
    { id: 'ru-2', code: 'CORP', name: '企業金融部' },
    { id: 'ru-3', code: 'RISK', name: '風險管理部' },
    { id: 'ru-4', code: 'OPS', name: '營運作業部' },
  ],
  leadUnits: [
    { id: 'lu-1', code: 'IT-CORE', name: '核心應用科' },
    { id: 'lu-2', code: 'IT-DIG', name: '數位通路科' },
    { id: 'lu-3', code: 'IT-DATA', name: '數據平台科' },
  ],
  coUnits: [
    { id: 'cu-1', code: 'SEC', name: '資訊安全部' },
    { id: 'cu-2', code: 'INFRA', name: '基礎架構科' },
    { id: 'cu-3', code: 'QA', name: '品質保證科' },
    { id: 'cu-4', code: 'COMP', name: '法令遵循部' },
  ],
  systems: [
    { id: 'sys-1', code: 'MBANK', name: '行動網銀 App', color: '#3B6EA5' },
    { id: 'sys-2', code: 'CORE', name: '核心帳務系統', color: '#C85A17' },
    { id: 'sys-3', code: 'AML', name: '反洗錢監控平台', color: '#1F8A70' },
    { id: 'sys-4', code: 'CRM', name: '客戶關係管理', color: '#B8860B' },
  ],
  tags: [
    { id: 'tag-1', name: '法遵必辦', color: '#B43C4A' },
    { id: 'tag-2', name: '體驗優化', color: '#3B6EA5' },
    { id: 'tag-3', name: '效能調校', color: '#1F8A70' },
    { id: 'tag-4', name: '跨系統整合', color: '#C85A17' },
    { id: 'tag-5', name: '年度重點', color: '#B8860B' },
  ],
  templates: DEFAULT_TEMPLATES,
  requirements: [
    {
      id: 'req-1',
      code: 'REQ-2026-104',
      title: '行動網銀生物辨識快速轉帳限額調整',
      priority: 'HIGH',
      requestingUnitId: 'ru-1',
      leadUnitId: 'lu-2',
      coUnitIds: ['cu-1', 'cu-3'],
      systemIds: ['sys-1', 'sys-2'],
      tagIds: ['tag-2', 'tag-5'],
      milestones: {
        PROPOSED: { plannedDate: '2026-11-18', completedAt: '2026-11-18' },
        SIT: { plannedDate: '2026-11-28', completedAt: '2026-11-27' },
        UAT: { plannedDate: '2026-12-06', completedAt: null },
        PROD: { plannedDate: '2026-12-12', completedAt: null },
      },
      notes: [
        {
          id: 'n-1',
          content: 'SIT 已全數通過，資安弱掃報告無高風險項目。',
          createdAt: recentWorkdayIso(2),
        },
        {
          id: 'n-2',
          content: '與數金部完成 iOS 實機臉部辨識限額情境覆核。',
          createdAt: recentWorkdayIso(1),
        },
        {
          id: 'n-2b',
          content: 'UAT 簽核文件已送出，準備排入下週變更窗口。',
          createdAt: recentWorkdayIso(0),
        },
      ],
      order: 0,
      createdAt: '2026-11-18T02:00:00.000Z',
    },
    {
      id: 'req-2',
      code: 'FIN-2026-089',
      title: '企業戶跨行批量匯款即時回執報表',
      priority: 'HIGH',
      requestingUnitId: 'ru-2',
      leadUnitId: 'lu-1',
      coUnitIds: ['cu-2'],
      systemIds: ['sys-2'],
      tagIds: ['tag-4', 'tag-5'],
      milestones: {
        PROPOSED: { plannedDate: '2026-11-20', completedAt: '2026-11-20' },
        SIT: { plannedDate: '2026-12-05', completedAt: null },
        UAT: { plannedDate: '2026-12-14', completedAt: null },
        PROD: { plannedDate: '2026-12-20', completedAt: null },
      },
      notes: [
        {
          id: 'n-3',
          content: '財金規格欄位已對齊，預計 12/05 完成 SIT 壓測。',
          createdAt: '2026-12-02T09:00:00.000Z',
        },
      ],
      order: 1,
      createdAt: '2026-11-20T03:00:00.000Z',
    },
    {
      id: 'req-3',
      code: 'AML-2026-031',
      title: '可疑交易偵測規則引擎 v2.4 參數擴充',
      priority: 'HIGH',
      requestingUnitId: 'ru-3',
      leadUnitId: 'lu-3',
      coUnitIds: ['cu-1', 'cu-4'],
      systemIds: ['sys-3', 'sys-2'],
      tagIds: ['tag-1', 'tag-3'],
      milestones: {
        PROPOSED: { plannedDate: '2026-11-05', completedAt: '2026-11-05' },
        SIT: { plannedDate: '2026-11-15', completedAt: '2026-11-14' },
        UAT: { plannedDate: '2026-11-24', completedAt: '2026-11-24' },
        PROD: { plannedDate: '2026-12-02', completedAt: '2026-12-01' },
      },
      notes: [
        {
          id: 'n-4',
          content: '提前一日順利投產，批次運算耗時縮短 38%。',
          createdAt: '2026-12-01T14:20:00.000Z',
        },
      ],
      order: 2,
      createdAt: '2026-11-05T02:00:00.000Z',
    },
    {
      id: 'req-4',
      code: 'CRM-2026-215',
      title: '理財專員客戶標籤分群匯出精靈',
      priority: 'MEDIUM',
      requestingUnitId: 'ru-1',
      leadUnitId: 'lu-2',
      coUnitIds: ['cu-3'],
      systemIds: ['sys-4'],
      tagIds: ['tag-2'],
      milestones: {
        PROPOSED: { plannedDate: '2026-12-04', completedAt: null },
        SIT: { plannedDate: '2026-12-11', completedAt: null },
        UAT: { plannedDate: '2026-12-18', completedAt: null },
        PROD: { plannedDate: '2026-12-26', completedAt: null },
      },
      notes: [],
      order: 3,
      createdAt: '2026-12-01T05:00:00.000Z',
    },
    {
      id: 'req-5',
      code: 'OPS-2026-077',
      title: '日終對帳異常自動告警推播機制',
      priority: 'LOW',
      requestingUnitId: 'ru-4',
      leadUnitId: 'lu-1',
      coUnitIds: ['cu-2'],
      systemIds: ['sys-2', 'sys-1'],
      tagIds: ['tag-3', 'tag-4'],
      milestones: {
        PROPOSED: { plannedDate: '2026-11-12', completedAt: '2026-11-12' },
        SIT: { plannedDate: '2026-11-22', completedAt: '2026-11-22' },
        UAT: { plannedDate: '2026-12-01', completedAt: '2026-12-02' },
        PROD: { plannedDate: '2026-12-08', completedAt: null },
      },
      notes: [
        {
          id: 'n-5',
          content: 'UAT 簽核完成，已排入 12/08 變更窗口。',
          createdAt: '2026-12-02T11:30:00.000Z',
        },
      ],
      order: 4,
      createdAt: '2026-11-12T04:00:00.000Z',
    },
  ],
  stats: {
    xp: 480,
    totalMilestonesCompleted: 9,
    maxCombo: 1,
    unlockedAchievements: {
      first_proposed: '2026-11-05T02:00:00.000Z',
      first_prod: '2026-12-01T14:20:00.000Z',
      sit_pioneer: '2026-11-27T10:15:00.000Z',
      on_time_delivery: '2026-12-01T14:20:00.000Z',
      cross_team: '2026-11-05T02:00:00.000Z',
      meticulous_notes: '2026-12-03T06:40:00.000Z',
      multi_system: '2026-11-20T03:00:00.000Z',
    },
  },
};
