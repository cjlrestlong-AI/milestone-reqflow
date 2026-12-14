import { useCallback, useEffect, useRef, useState } from 'react';
import { Cloud, CloudOff, FileText, Plus, RefreshCw, RotateCcw, Search, Trash2, X } from 'lucide-react';
import { ACHIEVEMENT_DEFS, DEFAULT_TEMPLATES, INITIAL_DATA } from './data/seed';
import {
  MILESTONE_META,
  type AchievementToastItem,
  type AppData,
  type FloatingXp,
  type MilestoneStage,
  type ParameterCategory,
  type Priority,
  type Requirement,
  type RequirementTemplate,
  type ViewTab,
} from './types';
import { evaluateAchievements, todayYMD } from './utils/achievements';
import {
  playAchievementSound,
  playMilestoneSound,
  triggerAchievementConfetti,
  triggerMilestoneConfetti,
} from './utils/celebrate';
import { exportRequirementsCsv, parseRequirementsCsv } from './utils/momentum';
import {
  extractSyncFromWindowHash,
  getLocalUpdatedAt,
  loadSyncConfig,
  pullCloudGist,
  pushCloudGist,
  saveSyncConfig,
  setLocalUpdatedAt,
  type CloudSyncConfig,
} from './utils/cloudSync';
import { Sidebar } from './components/Sidebar';
import { RequirementsView } from './components/RequirementsView';
import { CalendarView } from './components/CalendarView';
import { ParametersView } from './components/ParametersView';
import { AchievementsView } from './components/AchievementsView';
import { AnalyticsView } from './components/AnalyticsView';
import { ShowcaseView } from './components/ShowcaseView';
import { TrashView } from './components/TrashView';
import { RequirementModal } from './components/RequirementModal';
import { DetailDrawer } from './components/DetailDrawer';
import { RewardOverlay } from './components/RewardOverlay';
import { CommandPalette } from './components/CommandPalette';
import { WeeklyReportModal } from './components/WeeklyReportModal';
import { CloudSyncModal } from './components/CloudSyncModal';

const STORAGE_KEY = 'milestone_app_data_v1';

function loadData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_DATA;
    const parsed = JSON.parse(raw) as AppData;
    if (!parsed || !Array.isArray(parsed.requirements)) return INITIAL_DATA;
    return parsed;
  } catch {
    return INITIAL_DATA;
  }
}

const VIEW_TITLES: Record<ViewTab, string> = {
  requirements: '需求清單',
  calendar: '月曆排程',
  analytics: '數據分析',
  showcase: '3D 榮譽展示櫃',
  parameters: '參數管理',
  achievements: '成就殿堂',
  trash: '回收箱',
};

export function App() {
  const [data, setData] = useState<AppData>(loadData);
  const [activeTab, setActiveTab] = useState<ViewTab>('requirements');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem('milestone_theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const [muted, setMuted] = useState<boolean>(() => {
    try {
      return localStorage.getItem('milestone_muted') === '1';
    } catch {
      return false;
    }
  });

  // Modals & Drawer
  const [modalOpen, setModalOpen] = useState(false);
  const [editingReq, setEditingReq] = useState<Requirement | null>(null);
  const [modalDefaultDate, setModalDefaultDate] = useState<string | undefined>(undefined);
  const [selectedReqId, setSelectedReqId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [cmdkOpen, setCmdkOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportTargetReq, setReportTargetReq] = useState<Requirement | null>(null);

  // Cross-device Cloud Sync (GitHub Private Gist)
  const [syncConfig, setSyncConfig] = useState<CloudSyncConfig | null>(() => loadSyncConfig());
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [syncState, setSyncState] = useState<'idle' | 'syncing' | 'synced' | 'error'>(() =>
    loadSyncConfig() ? 'synced' : 'idle'
  );
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(() => loadSyncConfig()?.lastSyncedAt ?? null);
  const [syncToast, setSyncToast] = useState<string | null>(null);

  const showSyncToast = useCallback((msg: string) => {
    setSyncToast(msg);
    window.setTimeout(() => setSyncToast((prev) => (prev === msg ? null : prev)), 4200);
  }, []);

  // Gamified reward ephemeral states
  const [recentlyUnlockedKey, setRecentlyUnlockedKey] = useState<string | null>(null);
  const [recentlyProdId, setRecentlyProdId] = useState<string | null>(null);
  const [floatingXps, setFloatingXps] = useState<FloatingXp[]>([]);
  const [combo, setCombo] = useState(0);
  const [toasts, setToasts] = useState<AchievementToastItem[]>([]);

  const comboTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const csvInputRef = useRef<HTMLInputElement | null>(null);
  const isFirstDataRenderRef = useRef(true);
  const skipNextPushRef = useRef(false);
  const pushTimerRef = useRef<number | null>(null);

  // Global Cmd/Ctrl + K Command Palette shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdkOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Pull latest cloud data if newer than local
  const pullLatestFromCloud = useCallback(
    async (cfg: CloudSyncConfig, force = false, silent = true) => {
      try {
        setSyncState('syncing');
        const remote = await pullCloudGist(cfg);
        const localTs = getLocalUpdatedAt();
        if (force || !localTs || remote.updatedAt > localTs) {
          skipNextPushRef.current = true;
          setLocalUpdatedAt(remote.updatedAt);
          setData(remote.data);
          if (!silent) {
            showSyncToast('已透過專屬連結完成配對，並自動同步最新資料！');
          }
        }
        setLastSyncedAt(remote.updatedAt);
        saveSyncConfig({ ...cfg, lastSyncedAt: remote.updatedAt });
        setSyncState('synced');
      } catch {
        setSyncState('error');
      }
    },
    [showSyncToast]
  );

  // Magic Sync Bookmark URL auto-pairing (#sync=MSYNC:...)
  useEffect(() => {
    const applyHashSync = () => {
      const decoded = extractSyncFromWindowHash();
      if (!decoded) return;
      const cfg: CloudSyncConfig = { token: decoded.token, gistId: decoded.gistId };
      saveSyncConfig(cfg);
      setSyncConfig(cfg);
      // Immediately scrub hash from address bar so token never lingers in history
      try {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      } catch {
        // ignore
      }
      void pullLatestFromCloud(cfg, true, false);
    };
    applyHashSync();
    window.addEventListener('hashchange', applyHashSync);
    return () => window.removeEventListener('hashchange', applyHashSync);
  }, [pullLatestFromCloud]);

  // Auto-pull on mount, tab focus, and every 60s when sync is enabled
  useEffect(() => {
    if (!syncConfig) return;
    void pullLatestFromCloud(syncConfig, false);

    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void pullLatestFromCloud(syncConfig, false);
      }
    };
    const onFocus = () => {
      void pullLatestFromCloud(syncConfig, false);
    };
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void pullLatestFromCloud(syncConfig, false);
      }
    }, 60000);

    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onFocus);
    };
  }, [syncConfig?.token, syncConfig?.gistId, pullLatestFromCloud]);

  // Persist to localStorage & debounced auto-push to cloud on local edits
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // ignore quota error
    }

    if (isFirstDataRenderRef.current) {
      isFirstDataRenderRef.current = false;
      return;
    }

    if (skipNextPushRef.current) {
      skipNextPushRef.current = false;
      return;
    }

    const editedAt = new Date().toISOString();
    setLocalUpdatedAt(editedAt);

    if (!syncConfig) return;
    if (pushTimerRef.current) window.clearTimeout(pushTimerRef.current);
    setSyncState('syncing');
    pushTimerRef.current = window.setTimeout(async () => {
      try {
        const { updatedAt } = await pushCloudGist(syncConfig, data, editedAt);
        setLastSyncedAt(updatedAt);
        saveSyncConfig({ ...syncConfig, lastSyncedAt: updatedAt });
        setSyncState('synced');
      } catch {
        setSyncState('error');
      }
    }, 1500);

    return () => {
      if (pushTimerRef.current) window.clearTimeout(pushTimerRef.current);
    };
  }, [data, syncConfig]);

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
    try {
      localStorage.setItem('milestone_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem('milestone_muted', muted ? '1' : '0');
    } catch {
      // ignore
    }
  }, [muted]);

  const spawnFloatingXp = useCallback((x: number, y: number, amount: number, label?: string, isGrand?: boolean) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setFloatingXps((prev) => [...prev, { id, x, y, amount, label, isGrand }]);
    window.setTimeout(() => {
      setFloatingXps((prev) => prev.filter((item) => item.id !== id));
    }, 1100);
  }, []);

  const pushAchievementToasts = useCallback(
    (defs: typeof ACHIEVEMENT_DEFS) => {
      if (defs.length === 0) return;
      playAchievementSound(muted);
      triggerAchievementConfetti();
      defs.forEach((achievement, idx) => {
        const id = `${achievement.id}-${Date.now()}-${idx}`;
        window.setTimeout(() => {
          setToasts((prev) => [...prev, { id, achievement }]);
          window.setTimeout(() => {
            setToasts((prev) => prev.filter((t) => t.id !== id));
          }, 4800);
        }, idx * 280);
      });
    },
    [muted]
  );

  const commitDataWithAchievements = useCallback(
    (updater: (prev: AppData) => AppData) => {
      let unlockedNow: typeof ACHIEVEMENT_DEFS = [];
      setData((prev) => {
        const draft = updater(prev);
        const evalRes = evaluateAchievements(draft);
        unlockedNow = evalRes.newlyUnlocked;
        if (evalRes.newlyUnlocked.length === 0) return draft;
        return {
          ...draft,
          stats: {
            ...draft.stats,
            xp: draft.stats.xp + evalRes.bonusXp,
            unlockedAchievements: evalRes.updatedUnlockedMap,
          },
        };
      });
      window.setTimeout(() => {
        if (unlockedNow.length > 0) {
          pushAchievementToasts(unlockedNow);
        }
      }, 60);
    },
    [pushAchievementToasts]
  );

  const handleAdvanceMilestone = useCallback(
    (reqId: string, stage: MilestoneStage, cx: number, cy: number) => {
      const meta = MILESTONE_META[stage];
      const today = todayYMD();

      const nextCombo = combo + 1;
      setCombo(nextCombo);
      if (comboTimerRef.current) window.clearTimeout(comboTimerRef.current);
      comboTimerRef.current = window.setTimeout(() => {
        setCombo(0);
      }, 6000);

      const comboBonus = nextCombo >= 2 ? (nextCombo - 1) * 10 : 0;
      const totalXp = meta.xp + comboBonus;

      playMilestoneSound(stage, muted);
      triggerMilestoneConfetti(stage, cx, cy);
      spawnFloatingXp(cx, cy - 12, totalXp, stage === 'PROD' ? '正式投產！' : meta.label, stage === 'PROD');

      setRecentlyUnlockedKey(`${reqId}:${stage}`);
      window.setTimeout(() => setRecentlyUnlockedKey(null), 650);

      if (stage === 'PROD') {
        setRecentlyProdId(reqId);
        window.setTimeout(() => setRecentlyProdId(null), 950);
      }

      commitDataWithAchievements((prev) => ({
        ...prev,
        requirements: prev.requirements.map((r) =>
          r.id !== reqId
            ? r
            : {
                ...r,
                milestones: {
                  ...r.milestones,
                  [stage]: {
                    ...r.milestones[stage],
                    completedAt: today,
                  },
                },
              }
        ),
        stats: {
          ...prev.stats,
          xp: prev.stats.xp + totalXp,
          totalMilestonesCompleted: prev.stats.totalMilestonesCompleted + 1,
          maxCombo: Math.max(prev.stats.maxCombo, nextCombo),
        },
      }));
    },
    [combo, muted, spawnFloatingXp, commitDataWithAchievements]
  );

  const handleUndoMilestone = useCallback((reqId: string, stage: MilestoneStage) => {
    setData((prev) => ({
      ...prev,
      requirements: prev.requirements.map((r) =>
        r.id !== reqId
          ? r
          : {
              ...r,
              milestones: {
                ...r.milestones,
                [stage]: {
                  ...r.milestones[stage],
                  completedAt: null,
                },
              },
            }
      ),
    }));
  }, []);

  const handleUpdateMilestoneDates = useCallback(
    (reqId: string, stage: MilestoneStage, patch: { plannedDate?: string; completedAt?: string | null }) => {
      commitDataWithAchievements((prev) => ({
        ...prev,
        requirements: prev.requirements.map((r) =>
          r.id !== reqId
            ? r
            : {
                ...r,
                milestones: {
                  ...r.milestones,
                  [stage]: {
                    ...r.milestones[stage],
                    ...patch,
                  },
                },
              }
        ),
      }));
    },
    [commitDataWithAchievements]
  );

  const handleRescheduleMilestone = useCallback(
    (reqId: string, stage: MilestoneStage, newYmd: string) => {
      handleUpdateMilestoneDates(reqId, stage, { plannedDate: newYmd });
    },
    [handleUpdateMilestoneDates]
  );

  const handleSaveRequirement = useCallback(
    (payload: {
      id?: string;
      code: string;
      title: string;
      priority: Priority;
      requestingUnitId: string;
      leadUnitId: string;
      coUnitIds: string[];
      systemIds: string[];
      tagIds: string[];
      plannedDates: Record<MilestoneStage, string>;
      initialNote?: string;
    }) => {
      commitDataWithAchievements((prev) => {
        if (payload.id) {
          return {
            ...prev,
            requirements: prev.requirements.map((r) =>
              r.id !== payload.id
                ? r
                : {
                    ...r,
                    code: payload.code,
                    title: payload.title,
                    priority: payload.priority,
                    requestingUnitId: payload.requestingUnitId,
                    leadUnitId: payload.leadUnitId,
                    coUnitIds: payload.coUnitIds,
                    systemIds: payload.systemIds,
                    tagIds: payload.tagIds,
                    milestones: {
                      PROPOSED: { ...r.milestones.PROPOSED, plannedDate: payload.plannedDates.PROPOSED },
                      SIT: { ...r.milestones.SIT, plannedDate: payload.plannedDates.SIT },
                      UAT: { ...r.milestones.UAT, plannedDate: payload.plannedDates.UAT },
                      PROD: { ...r.milestones.PROD, plannedDate: payload.plannedDates.PROD },
                    },
                  }
            ),
          };
        }

        const newReq: Requirement = {
          id: `req-${Date.now()}`,
          code: payload.code,
          title: payload.title,
          priority: payload.priority,
          requestingUnitId: payload.requestingUnitId,
          leadUnitId: payload.leadUnitId,
          coUnitIds: payload.coUnitIds,
          systemIds: payload.systemIds,
          tagIds: payload.tagIds,
          milestones: {
            PROPOSED: { plannedDate: payload.plannedDates.PROPOSED, completedAt: null },
            SIT: { plannedDate: payload.plannedDates.SIT, completedAt: null },
            UAT: { plannedDate: payload.plannedDates.UAT, completedAt: null },
            PROD: { plannedDate: payload.plannedDates.PROD, completedAt: null },
          },
          notes: payload.initialNote
            ? [
                {
                  id: `note-${Date.now()}`,
                  content: payload.initialNote,
                  createdAt: new Date().toISOString(),
                },
              ]
            : [],
          deletedAt: null,
          order: 0,
          createdAt: new Date().toISOString(),
        };

        return {
          ...prev,
          requirements: [newReq, ...prev.requirements.map((r, i) => ({ ...r, order: i + 1 }))],
        };
      });

      setModalOpen(false);
      setEditingReq(null);
      setModalDefaultDate(undefined);
    },
    [commitDataWithAchievements]
  );

  const handleDuplicateReq = useCallback(
    (reqId: string) => {
      const newId = `req-${Date.now()}`;
      commitDataWithAchievements((prev) => {
        const src = prev.requirements.find((r) => r.id === reqId);
        if (!src) return prev;
        const copy: Requirement = {
          ...src,
          id: newId,
          code: '',
          title: src.title.endsWith('（複製）') ? src.title : `${src.title}（複製）`,
          coUnitIds: [...src.coUnitIds],
          systemIds: [...src.systemIds],
          tagIds: [...src.tagIds],
          milestones: {
            PROPOSED: { plannedDate: src.milestones.PROPOSED.plannedDate, completedAt: null },
            SIT: { plannedDate: src.milestones.SIT.plannedDate, completedAt: null },
            UAT: { plannedDate: src.milestones.UAT.plannedDate, completedAt: null },
            PROD: { plannedDate: src.milestones.PROD.plannedDate, completedAt: null },
          },
          notes: [],
          deletedAt: null,
          order: 0,
          createdAt: new Date().toISOString(),
        };
        return {
          ...prev,
          requirements: [copy, ...prev.requirements.map((r) => (r.deletedAt ? r : { ...r, order: r.order + 1 }))],
        };
      });
      setRecentlyProdId(newId);
      window.setTimeout(() => setRecentlyProdId(null), 950);
    },
    [commitDataWithAchievements]
  );

  const handleRequestDeleteReq = useCallback((reqId: string) => {
    setConfirmDeleteId(reqId);
  }, []);

  const handleConfirmSoftDelete = useCallback((reqId: string) => {
    setData((prev) => ({
      ...prev,
      requirements: prev.requirements.map((r) =>
        r.id !== reqId ? r : { ...r, deletedAt: new Date().toISOString() }
      ),
    }));
    setSelectedReqId((prev) => (prev === reqId ? null : prev));
    setConfirmDeleteId(null);
  }, []);

  const handleRestoreReq = useCallback((reqId: string) => {
    setData((prev) => ({
      ...prev,
      requirements: prev.requirements.map((r) => {
        if (r.id === reqId) return { ...r, deletedAt: null, order: 0 };
        return r.deletedAt ? r : { ...r, order: r.order + 1 };
      }),
    }));
  }, []);

  const handlePatchReq = useCallback(
    (reqId: string, patch: Partial<Requirement>) => {
      commitDataWithAchievements((prev) => ({
        ...prev,
        requirements: prev.requirements.map((r) => (r.id !== reqId ? r : { ...r, ...patch })),
      }));
    },
    [commitDataWithAchievements]
  );

  const handleReorderReqs = useCallback((orderedIds: string[]) => {
    setData((prev) => {
      const map = new Map(prev.requirements.map((r) => [r.id, r]));
      const next = orderedIds
        .map((id, idx) => {
          const item = map.get(id);
          return item ? { ...item, order: idx } : null;
        })
        .filter((x): x is Requirement => x !== null);
      return { ...prev, requirements: next };
    });
  }, []);

  const handleAddNote = useCallback(
    (reqId: string, content: string) => {
      commitDataWithAchievements((prev) => ({
        ...prev,
        requirements: prev.requirements.map((r) =>
          r.id !== reqId
            ? r
            : {
                ...r,
                notes: [
                  ...r.notes,
                  {
                    id: `note-${Date.now()}`,
                    content,
                    createdAt: new Date().toISOString(),
                  },
                ],
              }
        ),
      }));
    },
    [commitDataWithAchievements]
  );

  const handleDeleteNote = useCallback((reqId: string, noteId: string) => {
    setData((prev) => ({
      ...prev,
      requirements: prev.requirements.map((r) =>
        r.id !== reqId ? r : { ...r, notes: r.notes.filter((n) => n.id !== noteId) }
      ),
    }));
  }, []);

  const handleAddParam = useCallback(
    (category: ParameterCategory, payload: { name: string; code?: string; color?: string }) => {
      const id = `${category.slice(0, 3)}-${Date.now()}`;
      setData((prev) => {
        if (category === 'systems') {
          return {
            ...prev,
            systems: [
              ...prev.systems,
              { id, name: payload.name, code: payload.code || payload.name.slice(0, 4), color: payload.color || '#3B6EA5' },
            ],
          };
        }
        if (category === 'tags') {
          return {
            ...prev,
            tags: [...prev.tags, { id, name: payload.name, color: payload.color || '#C85A17' }],
          };
        }
        return {
          ...prev,
          [category]: [...prev[category], { id, name: payload.name, code: payload.code || '' }],
        };
      });
    },
    []
  );

  const handleUpdateParam = useCallback(
    (category: ParameterCategory, id: string, payload: { name: string; code?: string; color?: string }) => {
      setData((prev) => ({
        ...prev,
        [category]: (prev[category] as { id: string }[]).map((item) =>
          item.id !== id ? item : { ...item, ...payload }
        ),
      }));
    },
    []
  );

  const handleDeleteParam = useCallback((category: ParameterCategory, id: string) => {
    setData((prev) => ({
      ...prev,
      [category]: (prev[category] as { id: string }[]).filter((item) => item.id !== id),
      requirements: prev.requirements.map((r) => ({
        ...r,
        requestingUnitId: category === 'requestingUnits' && r.requestingUnitId === id ? '' : r.requestingUnitId,
        leadUnitId: category === 'leadUnits' && r.leadUnitId === id ? '' : r.leadUnitId,
        coUnitIds: category === 'coUnits' ? r.coUnitIds.filter((x) => x !== id) : r.coUnitIds,
        systemIds: category === 'systems' ? r.systemIds.filter((x) => x !== id) : r.systemIds,
        tagIds: category === 'tags' ? r.tagIds.filter((x) => x !== id) : r.tagIds,
      })),
    }));
  }, []);

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `milestone-backup-${todayYMD()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AppData;
        if (parsed && Array.isArray(parsed.requirements)) {
          setData(parsed);
        }
      } catch {
        // ignore invalid json
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleImportCsvFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? '');
      const imported = parseRequirementsCsv(text, data);
      if (imported.length > 0) {
        commitDataWithAchievements((prev) => ({
          ...prev,
          requirements: [...imported, ...prev.requirements],
        }));
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleToggleArchive = useCallback((reqId: string) => {
    setData((prev) => ({
      ...prev,
      requirements: prev.requirements.map((r) =>
        r.id === reqId ? { ...r, archivedAt: r.archivedAt ? null : new Date().toISOString() } : r
      ),
    }));
  }, []);

  const handleQuickCreate = useCallback(
    (title: string, priority: Priority) => {
      const today = todayYMD();
      const newReq: Requirement = {
        id: `req-${Date.now()}`,
        code: '',
        title,
        priority,
        requestingUnitId: data.requestingUnits[0]?.id ?? '',
        leadUnitId: data.leadUnits[0]?.id ?? '',
        coUnitIds: [],
        systemIds: data.systems[0] ? [data.systems[0].id] : [],
        tagIds: [],
        milestones: {
          PROPOSED: { plannedDate: today, completedAt: null },
          SIT: { plannedDate: '', completedAt: null },
          UAT: { plannedDate: '', completedAt: null },
          PROD: { plannedDate: '', completedAt: null },
        },
        notes: [],
        order: 0,
        createdAt: new Date().toISOString(),
      };
      commitDataWithAchievements((prev) => ({
        ...prev,
        requirements: [
          newReq,
          ...prev.requirements.map((r, i) => ({ ...r, order: i + 1 })),
        ],
      }));
      setActiveTab('requirements');
    },
    [data.requestingUnits, data.leadUnits, data.systems, commitDataWithAchievements]
  );

  const handleSaveTemplate = useCallback((tpl: Omit<RequirementTemplate, 'id'>) => {
    const newTpl: RequirementTemplate = { ...tpl, id: `tpl-${Date.now()}` };
    setData((prev) => ({
      ...prev,
      templates: [...(prev.templates ?? DEFAULT_TEMPLATES), newTpl],
    }));
  }, []);

  const handleDeleteTemplate = useCallback((tplId: string) => {
    setData((prev) => ({
      ...prev,
      templates: (prev.templates ?? DEFAULT_TEMPLATES).filter((t) => t.id !== tplId),
    }));
  }, []);

  const handleOpenHonorCard = useCallback((req?: Requirement | null) => {
    setReportTargetReq(req ?? null);
    setReportModalOpen(true);
  }, []);

  const handleResetDemo = () => {
    setData(INITIAL_DATA);
    setSelectedReqId(null);
    setConfirmDeleteId(null);
  };

  const activeReqs = data.requirements.filter((r) => !r.deletedAt && !r.archivedAt);
  const allNonDeleted = data.requirements.filter((r) => !r.deletedAt);
  const showcaseCount = allNonDeleted.filter((r) => !!r.milestones.PROD.completedAt).length;
  const trashCount = data.requirements.filter((r) => !!r.deletedAt).length;
  const selectedReq = selectedReqId ? data.requirements.find((r) => r.id === selectedReqId && !r.deletedAt) ?? null : null;
  const confirmDeleteReq = confirmDeleteId ? data.requirements.find((r) => r.id === confirmDeleteId) ?? null : null;
  const unlockedCount = Object.keys(data.stats.unlockedAchievements).length;
  const prodDoneCount = allNonDeleted.filter((r) => !!r.milestones.PROD.completedAt).length;

  return (
    <div className="app-shell">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        reqCount={activeReqs.length}
        showcaseCount={showcaseCount}
        trashCount={trashCount}
        unlockedCount={unlockedCount}
        totalAchievements={ACHIEVEMENT_DEFS.length}
        xp={data.stats.xp}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
        muted={muted}
        onToggleMute={() => setMuted((m) => !m)}
        onExport={handleExport}
        onImport={() => fileInputRef.current?.click()}
        onExportCsv={() => exportRequirementsCsv(data)}
        onImportCsv={() => csvInputRef.current?.click()}
      />

      <input
        ref={fileInputRef}
        type="file"
        accept="application/json"
        style={{ display: 'none' }}
        onChange={handleImportFile}
      />
      <input
        ref={csvInputRef}
        type="file"
        accept=".csv,text/csv"
        style={{ display: 'none' }}
        onChange={handleImportCsvFile}
      />

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-title-group">
            <h1 className="page-title">{VIEW_TITLES[activeTab]}</h1>
            {activeTab === 'requirements' && (
              <span className="page-meta">
                {prodDoneCount}/{allNonDeleted.length} 已投產
              </span>
            )}
          </div>

          <div className="topbar-actions">
            <button
              type="button"
              className={`sync-pill-btn ${
                !syncConfig ? '' : syncState === 'error' ? 'is-error' : 'is-synced'
              }`}
              onClick={() => setSyncModalOpen(true)}
              title={
                syncConfig
                  ? `跨電腦雲端同步已開啟（上次同步：${lastSyncedAt ? new Date(lastSyncedAt).toLocaleTimeString('zh-TW') : '—'}）`
                  : '開啟跨電腦雲端自動同步（GitHub 私人 Gist）'
              }
            >
              {syncState === 'syncing' ? (
                <RefreshCw size={13} className="spin-icon" />
              ) : syncConfig ? (
                syncState === 'error' ? (
                  <CloudOff size={14} />
                ) : (
                  <Cloud size={14} />
                )
              ) : (
                <CloudOff size={14} />
              )}
              <span>
                {!syncConfig
                  ? '雲端同步'
                  : syncState === 'syncing'
                    ? '同步中…'
                    : syncState === 'error'
                      ? '同步異常'
                      : '已同步'}
              </span>
            </button>
            <button
              type="button"
              className="cmdk-trigger-btn"
              onClick={() => setCmdkOpen(true)}
              title="開啟命令面板極速搜尋或登記（Ctrl+K / ⌘K）"
            >
              <Search size={14} />
              <span>極速登記…</span>
              <kbd className="mono">⌘K</kbd>
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => handleOpenHonorCard(null)}
              title="一鍵生成週報文字與榮譽戰績卡 PNG"
            >
              <FileText size={14} />
              <span>週報 / 榮譽卡</span>
            </button>
            {activeTab === 'parameters' && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleResetDemo}
                title="重設為預設範例資料"
              >
                <RotateCcw size={14} />
                <span>重設範例</span>
              </button>
            )}
            <button
              id="new-req-btn"
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setEditingReq(null);
                setModalDefaultDate(undefined);
                setModalOpen(true);
              }}
            >
              <Plus size={16} strokeWidth={2.4} />
              <span>新增需求</span>
            </button>
          </div>
        </header>

        <main className="content-wrap">
          {activeTab === 'requirements' && (
            <RequirementsView
              data={data}
              recentlyUnlockedKey={recentlyUnlockedKey}
              recentlyProdId={recentlyProdId}
              onAdvanceMilestone={handleAdvanceMilestone}
              onUndoMilestone={handleUndoMilestone}
              onUpdateMilestoneDates={handleUpdateMilestoneDates}
              onSelectReq={(req) => setSelectedReqId(req.id)}
              onEditReq={(req) => {
                setEditingReq(req);
                setModalDefaultDate(undefined);
                setModalOpen(true);
              }}
              onPatchReq={handlePatchReq}
              onDuplicateReq={handleDuplicateReq}
              onDeleteReq={handleRequestDeleteReq}
              onToggleArchive={handleToggleArchive}
              onOpenHonorCard={(req) => handleOpenHonorCard(req)}
              onReorderReqs={handleReorderReqs}
              onOpenNew={() => {
                setEditingReq(null);
                setModalDefaultDate(undefined);
                setModalOpen(true);
              }}
            />
          )}

          {activeTab === 'calendar' && (
            <CalendarView
              data={data}
              onSelectReq={(req) => setSelectedReqId(req.id)}
              onQuickAddOnDate={(ymd) => {
                setEditingReq(null);
                setModalDefaultDate(ymd);
                setModalOpen(true);
              }}
              onRescheduleMilestone={handleRescheduleMilestone}
            />
          )}

          {activeTab === 'analytics' && <AnalyticsView data={data} />}

          {activeTab === 'showcase' && (
            <ShowcaseView
              data={data}
              onSelectReq={(req) => setSelectedReqId(req.id)}
              onToggleArchive={handleToggleArchive}
              onOpenHonorCard={(req) => handleOpenHonorCard(req)}
            />
          )}

          {activeTab === 'parameters' && (
            <ParametersView
              data={data}
              onAddParam={handleAddParam}
              onUpdateParam={handleUpdateParam}
              onDeleteParam={handleDeleteParam}
              onDeleteTemplate={handleDeleteTemplate}
            />
          )}

          {activeTab === 'achievements' && <AchievementsView data={data} />}

          {activeTab === 'trash' && <TrashView data={data} onRestoreReq={handleRestoreReq} />}
        </main>
      </div>

      {modalOpen && (
        <RequirementModal
          data={data}
          editing={editingReq}
          defaultDate={modalDefaultDate}
          onClose={() => {
            setModalOpen(false);
            setEditingReq(null);
            setModalDefaultDate(undefined);
          }}
          onSave={handleSaveRequirement}
          onSaveTemplate={handleSaveTemplate}
        />
      )}

      {selectedReq && (
        <DetailDrawer
          req={selectedReq}
          data={data}
          onClose={() => setSelectedReqId(null)}
          onEdit={(req) => {
            setEditingReq(req);
            setModalOpen(true);
          }}
          onDuplicate={handleDuplicateReq}
          onDelete={handleRequestDeleteReq}
          onToggleArchive={handleToggleArchive}
          onOpenHonorCard={(req) => handleOpenHonorCard(req)}
          onAdvanceMilestone={handleAdvanceMilestone}
          onUndoMilestone={handleUndoMilestone}
          onUpdateMilestoneDates={handleUpdateMilestoneDates}
          onAddNote={handleAddNote}
          onDeleteNote={handleDeleteNote}
        />
      )}

      {cmdkOpen && (
        <CommandPalette
          data={data}
          theme={theme}
          onClose={() => setCmdkOpen(false)}
          onSelectTab={setActiveTab}
          onSelectReq={(req) => setSelectedReqId(req.id)}
          onQuickCreate={handleQuickCreate}
          onOpenReport={() => handleOpenHonorCard(null)}
          onExportJson={handleExport}
          onExportCsv={() => exportRequirementsCsv(data)}
          onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
        />
      )}

      {reportModalOpen && (
        <WeeklyReportModal
          data={data}
          initialReq={reportTargetReq}
          onClose={() => {
            setReportModalOpen(false);
            setReportTargetReq(null);
          }}
        />
      )}

      {syncModalOpen && (
        <CloudSyncModal
          config={syncConfig}
          data={data}
          lastSyncedAt={lastSyncedAt}
          onClose={() => setSyncModalOpen(false)}
          onConfigSaved={(cfg) => {
            saveSyncConfig(cfg);
            setSyncConfig(cfg);
            setLastSyncedAt(cfg.lastSyncedAt ?? new Date().toISOString());
            setSyncState('synced');
          }}
          onDisconnect={() => {
            saveSyncConfig(null);
            setSyncConfig(null);
            setLastSyncedAt(null);
            setSyncState('idle');
          }}
          onApplyRemoteData={(remoteData, updatedAt) => {
            skipNextPushRef.current = true;
            setLocalUpdatedAt(updatedAt);
            setData(remoteData);
            setLastSyncedAt(updatedAt);
            setSyncState('synced');
          }}
          onManualSyncDone={(updatedAt) => {
            setLocalUpdatedAt(updatedAt);
            setLastSyncedAt(updatedAt);
            if (syncConfig) saveSyncConfig({ ...syncConfig, lastSyncedAt: updatedAt });
            setSyncState('synced');
          }}
        />
      )}

      {confirmDeleteReq && (
        <div className="overlay-backdrop" onClick={() => setConfirmDeleteId(null)}>
          <div className="modal-box" style={{ maxWidth: 410 }} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <div className="modal-header">
              <h2 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 700 }}>確認移入回收箱？</h2>
              <button type="button" className="icon-btn" onClick={() => setConfirmDeleteId(null)} aria-label="關閉">
                <X size={16} />
              </button>
            </div>
            <div className="modal-body">
              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--bg-subtle)',
                  border: '1px solid var(--border-hairline)',
                  marginBottom: 10,
                }}
              >
                {confirmDeleteReq.code && (
                  <div className="mono" style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginBottom: 2 }}>
                    {confirmDeleteReq.code}
                  </div>
                )}
                <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{confirmDeleteReq.title}</div>
              </div>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                移入回收箱後將暫時隱藏於需求清單與月曆，但不會徹底刪除，您隨時可在左側「回收箱」無限恢復。
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setConfirmDeleteId(null)}>
                取消
              </button>
              <button
                type="button"
                className="btn"
                style={{ background: 'var(--prio-high)', color: '#fff' }}
                onClick={() => handleConfirmSoftDelete(confirmDeleteReq.id)}
              >
                <Trash2 size={14} />
                <span>移入回收箱</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {syncToast && (
        <div className="sync-toast" role="status">
          <Cloud size={15} />
          <span>{syncToast}</span>
        </div>
      )}

      <RewardOverlay
        floatingXps={floatingXps}
        combo={combo}
        toasts={toasts}
        onDismissToast={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}

export default App;

