import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BarChart3,
  CalendarDays,
  Download,
  FileSpreadsheet,
  FileText,
  ListChecks,
  Moon,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import type { AppData, Priority, Requirement, ViewTab } from '../types';
import { getCurrentStageLabel } from '../utils/achievements';

interface CommandPaletteProps {
  data: AppData;
  theme: 'light' | 'dark';
  onClose: () => void;
  onSelectTab: (tab: ViewTab) => void;
  onSelectReq: (req: Requirement) => void;
  onQuickCreate: (title: string, priority: Priority) => void;
  onOpenReport: () => void;
  onExportJson: () => void;
  onExportCsv: () => void;
  onToggleTheme: () => void;
}

interface PaletteItem {
  id: string;
  group: string;
  label: string;
  sub?: string;
  icon: React.ReactNode;
  run: () => void;
}

export function CommandPalette({
  data,
  theme,
  onClose,
  onSelectTab,
  onSelectReq,
  onQuickCreate,
  onOpenReport,
  onExportJson,
  onExportCsv,
  onToggleTheme,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const quickCreateParsed = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed.startsWith('+') && !trimmed.startsWith('＋')) return null;
    let body = trimmed.slice(1).trim();
    if (!body) return null;
    let priority: Priority = 'MEDIUM';
    if (/(高優|高優先|high|p0|p1)/i.test(body)) {
      priority = 'HIGH';
      body = body.replace(/(高優|高優先|high|p0|p1)/gi, '').trim();
    } else if (/(低優|低優先|low|p3)/i.test(body)) {
      priority = 'LOW';
      body = body.replace(/(低優|低優先|low|p3)/gi, '').trim();
    } else if (/(中優|中優先|medium|p2)/i.test(body)) {
      priority = 'MEDIUM';
      body = body.replace(/(中優|中優先|medium|p2)/gi, '').trim();
    }
    if (!body) return null;
    return { title: body, priority };
  }, [query]);

  const items = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();
    const list: PaletteItem[] = [];

    if (quickCreateParsed) {
      const prioLabel =
        quickCreateParsed.priority === 'HIGH'
          ? '高優先'
          : quickCreateParsed.priority === 'LOW'
            ? '低優先'
            : '中優先';
      list.push({
        id: 'quick-create',
        group: '極速登記',
        label: `立即建立「${quickCreateParsed.title}」`,
        sub: `優先級：${prioLabel} · 按 Enter 立即新增`,
        icon: <Plus size={15} />,
        run: () => {
          onQuickCreate(quickCreateParsed.title, quickCreateParsed.priority);
          onClose();
        },
      });
    }

    const actions: PaletteItem[] = [
      {
        id: 'act-report',
        group: '快捷動作',
        label: '生成週報 / 榮譽戰績卡 PNG',
        sub: '一鍵複製 Markdown 週報或下載卡片',
        icon: <FileText size={15} />,
        run: () => {
          onClose();
          onOpenReport();
        },
      },
      {
        id: 'act-csv',
        group: '快捷動作',
        label: '匯出 Excel / CSV 報表',
        sub: 'UTF-8 BOM 格式，Excel 開啟不亂碼',
        icon: <FileSpreadsheet size={15} />,
        run: () => {
          onExportCsv();
          onClose();
        },
      },
      {
        id: 'act-json',
        group: '快捷動作',
        label: '匯出 JSON 完整備份',
        sub: '含需求、參數、範本與成就資料',
        icon: <Download size={15} />,
        run: () => {
          onExportJson();
          onClose();
        },
      },
      {
        id: 'act-theme',
        group: '快捷動作',
        label: theme === 'light' ? '切換為深色模式' : '切換為淺色模式',
        sub: '立即切換工作台色彩主題',
        icon: theme === 'light' ? <Moon size={15} /> : <Sun size={15} />,
        run: () => {
          onToggleTheme();
          onClose();
        },
      },
    ];

    const navs: PaletteItem[] = [
      { id: 'nav-req', group: '前往頁面', label: '需求清單', icon: <ListChecks size={15} />, run: () => { onSelectTab('requirements'); onClose(); } },
      { id: 'nav-cal', group: '前往頁面', label: '月曆排程', icon: <CalendarDays size={15} />, run: () => { onSelectTab('calendar'); onClose(); } },
      { id: 'nav-ana', group: '前往頁面', label: '數據分析 & 365天熱力圖', icon: <BarChart3 size={15} />, run: () => { onSelectTab('analytics'); onClose(); } },
      { id: 'nav-show', group: '前往頁面', label: '3D 榮譽展示櫃 (Hall of Fame)', icon: <Trophy size={15} />, run: () => { onSelectTab('showcase'); onClose(); } },
      { id: 'nav-param', group: '前往頁面', label: '參數與範本管理', icon: <SlidersHorizontal size={15} />, run: () => { onSelectTab('parameters'); onClose(); } },
      { id: 'nav-ach', group: '前往頁面', label: '成就殿堂', icon: <Award size={15} />, run: () => { onSelectTab('achievements'); onClose(); } },
      { id: 'nav-trash', group: '前往頁面', label: '回收箱', icon: <Trash2 size={15} />, run: () => { onSelectTab('trash'); onClose(); } },
    ];

    const reqItems: PaletteItem[] = data.requirements
      .filter((r) => !r.deletedAt)
      .filter((r) => {
        if (!q || quickCreateParsed) return !quickCreateParsed;
        return (
          r.title.toLowerCase().includes(q) ||
          r.code.toLowerCase().includes(q) ||
          r.notes.some((n) => n.content.toLowerCase().includes(q))
        );
      })
      .slice(0, 8)
      .map((r) => ({
        id: `req-${r.id}`,
        group: '需求項目',
        label: r.title,
        sub: `${r.code ? `${r.code} · ` : ''}${getCurrentStageLabel(r).label}${r.archivedAt ? ' · 已入展示櫃' : ''}`,
        icon: <Sparkles size={14} />,
        run: () => {
          onSelectReq(r);
          onClose();
        },
      }));

    if (!quickCreateParsed) {
      for (const a of actions) {
        if (!q || a.label.toLowerCase().includes(q) || (a.sub || '').toLowerCase().includes(q)) {
          list.push(a);
        }
      }
      for (const r of reqItems) list.push(r);
      for (const n of navs) {
        if (!q || n.label.toLowerCase().includes(q)) list.push(n);
      }
    }

    return list;
  }, [
    query,
    quickCreateParsed,
    data.requirements,
    theme,
    onQuickCreate,
    onClose,
    onOpenReport,
    onExportCsv,
    onExportJson,
    onToggleTheme,
    onSelectTab,
    onSelectReq,
  ]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => (items.length ? (i + 1) % items.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => (items.length ? (i - 1 + items.length) % items.length : 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      items[activeIdx]?.run();
    }
  };

  return (
    <div className="overlay-backdrop cmdk-backdrop" onClick={onClose}>
      <div
        className="cmdk-box"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
        role="dialog"
        aria-modal="true"
        aria-label="命令面板"
      >
        <div className="cmdk-input-row">
          <Search size={17} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
          <input
            ref={inputRef}
            className="cmdk-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜尋需求、跳轉頁面，或輸入「+ 需求名稱 高優」一秒極速登記..."
          />
          <button type="button" className="icon-btn" onClick={onClose} aria-label="關閉">
            <X size={16} />
          </button>
        </div>

        <div className="cmdk-hint-bar">
          <span>💡 極速新增語法：<code>+ 帳務對帳優化 高優</code></span>
          <span className="mono">↑↓ 選擇 · Enter 執行 · Esc 關閉</span>
        </div>

        <div className="cmdk-list">
          {items.length === 0 ? (
            <div className="cmdk-empty">找不到符合的指令或需求，試試加上「+ 」直接建立新需求！</div>
          ) : (
            items.map((item, idx) => {
              const showGroup = idx === 0 || items[idx - 1].group !== item.group;
              return (
                <div key={item.id}>
                  {showGroup && <div className="cmdk-group">{item.group}</div>}
                  <button
                    type="button"
                    className={`cmdk-item ${idx === activeIdx ? 'active' : ''}`}
                    onMouseEnter={() => setActiveIdx(idx)}
                    onClick={item.run}
                  >
                    <span className="cmdk-item-ico">{item.icon}</span>
                    <div className="cmdk-item-text">
                      <div className="cmdk-item-label">{item.label}</div>
                      {item.sub && <div className="cmdk-item-sub">{item.sub}</div>}
                    </div>
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
