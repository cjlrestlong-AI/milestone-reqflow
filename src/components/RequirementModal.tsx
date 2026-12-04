import { useState } from 'react';
import { BookmarkPlus, Sparkles, X } from 'lucide-react';
import {
  MILESTONE_META,
  MILESTONE_ORDER,
  type AppData,
  type MilestoneStage,
  type Priority,
  type Requirement,
  type RequirementTemplate,
} from '../types';
import { DEFAULT_TEMPLATES } from '../data/seed';
import { todayYMD } from '../utils/achievements';
import { addDaysYMD, daysBetweenYMD } from '../utils/momentum';

interface RequirementModalProps {
  data: AppData;
  editing: Requirement | null;
  defaultDate?: string;
  onClose: () => void;
  onSave: (payload: {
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
  }) => void;
  onSaveTemplate?: (tpl: Omit<RequirementTemplate, 'id'>) => void;
}

export function RequirementModal({
  data,
  editing,
  defaultDate,
  onClose,
  onSave,
  onSaveTemplate,
}: RequirementModalProps) {
  const [code, setCode] = useState(editing?.code ?? '');
  const [title, setTitle] = useState(editing?.title ?? '');
  const [priority, setPriority] = useState<Priority>(editing?.priority ?? 'MEDIUM');
  const [requestingUnitId, setRequestingUnitId] = useState(
    editing?.requestingUnitId ?? data.requestingUnits[0]?.id ?? ''
  );
  const [leadUnitId, setLeadUnitId] = useState(editing?.leadUnitId ?? data.leadUnits[0]?.id ?? '');
  const [coUnitIds, setCoUnitIds] = useState<string[]>(editing?.coUnitIds ?? []);
  const [systemIds, setSystemIds] = useState<string[]>(
    editing?.systemIds ?? (data.systems[0] ? [data.systems[0].id] : [])
  );
  const [tagIds, setTagIds] = useState<string[]>(editing?.tagIds ?? []);
  const [plannedDates, setPlannedDates] = useState<Record<MilestoneStage, string>>({
    PROPOSED: editing?.milestones.PROPOSED.plannedDate ?? defaultDate ?? '',
    SIT: editing?.milestones.SIT.plannedDate ?? '',
    UAT: editing?.milestones.UAT.plannedDate ?? '',
    PROD: editing?.milestones.PROD.plannedDate ?? '',
  });
  const [initialNote, setInitialNote] = useState('');
  const [error, setError] = useState('');
  const [tplSavedMsg, setTplSavedMsg] = useState(false);

  const templates = data.templates ?? DEFAULT_TEMPLATES;

  const applyTemplate = (tpl: RequirementTemplate) => {
    const base = defaultDate || todayYMD();
    setPriority(tpl.priority);
    if (tpl.requestingUnitId) setRequestingUnitId(tpl.requestingUnitId);
    if (tpl.leadUnitId) setLeadUnitId(tpl.leadUnitId);
    setCoUnitIds([...tpl.coUnitIds]);
    setSystemIds([...tpl.systemIds]);
    setTagIds([...tpl.tagIds]);
    setPlannedDates({
      PROPOSED: base,
      SIT: addDaysYMD(base, tpl.offsetDays.SIT),
      UAT: addDaysYMD(base, tpl.offsetDays.UAT),
      PROD: addDaysYMD(base, tpl.offsetDays.PROD),
    });
  };

  const handleSaveAsTemplate = () => {
    if (!onSaveTemplate) return;
    const tplName = title.trim() || `自訂範本 ${templates.length + 1}`;
    const base = plannedDates.PROPOSED || todayYMD();
    const sitOff = plannedDates.SIT ? Math.max(1, daysBetweenYMD(base, plannedDates.SIT)) : 7;
    const uatOff = plannedDates.UAT ? Math.max(sitOff + 1, daysBetweenYMD(base, plannedDates.UAT)) : 14;
    const prodOff = plannedDates.PROD ? Math.max(uatOff + 1, daysBetweenYMD(base, plannedDates.PROD)) : 21;
    onSaveTemplate({
      name: tplName.slice(0, 18),
      description: `${priority === 'HIGH' ? '高優' : priority === 'LOW' ? '低優' : '中優'} · 預設 ${prodOff} 天投產週期`,
      priority,
      requestingUnitId,
      leadUnitId,
      coUnitIds,
      systemIds,
      tagIds,
      offsetDays: { SIT: sitOff, UAT: uatOff, PROD: prodOff },
    });
    setTplSavedMsg(true);
    window.setTimeout(() => setTplSavedMsg(false), 2200);
  };

  const toggleItem = (list: string[], id: string, setter: (next: string[]) => void) => {
    setter(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = code.trim();
    const cleanTitle = title.trim();
    if (cleanCode) {
      const isDuplicate = data.requirements.some(
        (r) => r.code && r.code.toLowerCase() === cleanCode.toLowerCase() && r.id !== editing?.id
      );
      if (isDuplicate) {
        setError('此需求編號已存在，請使用不同編號');
        return;
      }
    }
    if (!cleanTitle) {
      setError('請輸入需求名稱');
      return;
    }
    onSave({
      id: editing?.id,
      code: cleanCode,
      title: cleanTitle,
      priority,
      requestingUnitId,
      leadUnitId,
      coUnitIds,
      systemIds,
      tagIds,
      plannedDates,
      initialNote: initialNote.trim() || undefined,
    });
  };

  return (
    <div className="overlay-backdrop" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="modal-header">
          <h2 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 700 }}>
            {editing ? '編輯需求' : '新增需求'}
          </h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="關閉">
            <X size={17} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden', flex: 1 }}>
          <div className="modal-body">
            {!editing && templates.length > 0 && (
              <div className="tpl-strip">
                <div className="tpl-strip-title">
                  <Sparkles size={13} />
                  <span>一鍵套用常用範本（自動帶入單位、系統、標籤與預設工期）</span>
                </div>
                <div className="tpl-strip-pills">
                  {templates.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      className="tpl-pill-btn"
                      onClick={() => applyTemplate(tpl)}
                      title={tpl.description}
                    >
                      <strong>{tpl.name}</strong>
                      <span>+{tpl.offsetDays.PROD}天</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="form-grid">
              <div className="form-field">
                <label className="form-label" htmlFor="req-code-input">
                  需求編號（選填）
                </label>
                <input
                  id="req-code-input"
                  className="input mono"
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value);
                    setError('');
                  }}
                  placeholder="選填，例：REQ-2026-108"
                  autoFocus
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="req-prio-select">
                  優先級
                </label>
                <select
                  id="req-prio-select"
                  className="select"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as Priority)}
                >
                  <option value="HIGH">▲ 高優先</option>
                  <option value="MEDIUM">● 中優先</option>
                  <option value="LOW">▽ 低優先</option>
                </select>
              </div>

              <div className="form-field full">
                <label className="form-label" htmlFor="req-title-input">
                  需求名稱 *
                </label>
                <input
                  id="req-title-input"
                  className="input"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    setError('');
                  }}
                  placeholder="簡潔描述需求目標..."
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="req-ru-select">
                  需求單位
                </label>
                <select
                  id="req-ru-select"
                  className="select"
                  value={requestingUnitId}
                  onChange={(e) => setRequestingUnitId(e.target.value)}
                >
                  <option value="">未指定</option>
                  {data.requestingUnits.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.code ? `[${u.code}] ` : ''}
                      {u.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="req-lu-select">
                  主辦單位
                </label>
                <select
                  id="req-lu-select"
                  className="select"
                  value={leadUnitId}
                  onChange={(e) => setLeadUnitId(e.target.value)}
                >
                  <option value="">未指定</option>
                  {data.leadUnits.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.code ? `[${u.code}] ` : ''}
                      {u.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field full">
                <span className="form-label">協辦單位（可多選）</span>
                <div className="chip-select-wrap">
                  {data.coUnits.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      className={`chip-toggle ${coUnitIds.includes(u.id) ? 'selected' : ''}`}
                      onClick={() => toggleItem(coUnitIds, u.id, setCoUnitIds)}
                    >
                      {u.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-field full">
                <span className="form-label">開發系統（可多選）</span>
                <div className="chip-select-wrap">
                  {data.systems.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      className={`chip-toggle ${systemIds.includes(s.id) ? 'selected' : ''}`}
                      onClick={() => toggleItem(systemIds, s.id, setSystemIds)}
                    >
                      <span className="tag-dot" style={{ background: s.color }} />
                      <span className="mono" style={{ fontSize: '0.73rem' }}>
                        {s.code}
                      </span>
                      <span>{s.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-field full">
                <span className="form-label">標籤（可多選）</span>
                <div className="chip-select-wrap">
                  {data.tags.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className={`chip-toggle ${tagIds.includes(t.id) ? 'selected' : ''}`}
                      onClick={() => toggleItem(tagIds, t.id, setTagIds)}
                    >
                      <span className="tag-dot" style={{ background: t.color }} />
                      {t.name}
                    </button>
                  ))}
                </div>
              </div>

              {MILESTONE_ORDER.map((stage) => (
                <div key={stage} className="form-field">
                  <label className="form-label" htmlFor={`planned-${stage}`}>
                    預計「{MILESTONE_META[stage].label}」日期
                  </label>
                  <input
                    id={`planned-${stage}`}
                    type="date"
                    className="input mono"
                    value={plannedDates[stage]}
                    onChange={(e) =>
                      setPlannedDates((prev) => ({
                        ...prev,
                        [stage]: e.target.value,
                      }))
                    }
                  />
                </div>
              ))}

              {!editing && (
                <div className="form-field full">
                  <label className="form-label" htmlFor="req-init-note">
                    初始備註（選填）
                  </label>
                  <textarea
                    id="req-init-note"
                    className="textarea"
                    value={initialNote}
                    onChange={(e) => setInitialNote(e.target.value)}
                    placeholder="記錄背景、規格重點或注意事項..."
                  />
                </div>
              )}

              {error && (
                <div className="form-field full">
                  <span className="form-error">{error}</span>
                </div>
              )}
            </div>
          </div>

          <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
            <div>
              {onSaveTemplate && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={handleSaveAsTemplate}
                  title="將目前的優先級、單位、系統、標籤與工期存為常用範本"
                >
                  <BookmarkPlus size={14} />
                  <span>{tplSavedMsg ? '已存為範本 ✓' : '存為範本'}</span>
                </button>
              )}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn btn-secondary" onClick={onClose}>
                取消
              </button>
              <button id="save-req-btn" type="submit" className="btn btn-primary">
                {editing ? '儲存變更' : '建立需求'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
