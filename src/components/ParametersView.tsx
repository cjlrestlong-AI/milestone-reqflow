import { useState } from 'react';
import { Check, Pencil, Plus, Sparkles, Trash2, X } from 'lucide-react';
import { COLOR_SWATCHES, DEFAULT_TEMPLATES } from '../data/seed';
import type { AppData, ParameterCategory } from '../types';

interface ParametersViewProps {
  data: AppData;
  onAddParam: (category: ParameterCategory, payload: { name: string; code?: string; color?: string }) => void;
  onUpdateParam: (
    category: ParameterCategory,
    id: string,
    payload: { name: string; code?: string; color?: string }
  ) => void;
  onDeleteParam: (category: ParameterCategory, id: string) => void;
  onDeleteTemplate?: (tplId: string) => void;
}

type ParamTabKey = ParameterCategory | 'templates';

const TABS: { key: ParameterCategory; label: string; hasCode: boolean; hasColor: boolean }[] = [
  { key: 'requestingUnits', label: '需求單位', hasCode: true, hasColor: false },
  { key: 'leadUnits', label: '主辦單位', hasCode: true, hasColor: false },
  { key: 'coUnits', label: '協辦單位', hasCode: true, hasColor: false },
  { key: 'systems', label: '開發系統', hasCode: true, hasColor: true },
  { key: 'tags', label: '標籤', hasCode: false, hasColor: true },
];

export function ParametersView({
  data,
  onAddParam,
  onUpdateParam,
  onDeleteParam,
  onDeleteTemplate,
}: ParametersViewProps) {
  const [activeCat, setActiveCat] = useState<ParamTabKey>('requestingUnits');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [color, setColor] = useState(COLOR_SWATCHES[0]);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editCode, setEditCode] = useState('');
  const [editColor, setEditColor] = useState(COLOR_SWATCHES[0]);

  const templates = data.templates ?? DEFAULT_TEMPLATES;
  const isTplTab = activeCat === 'templates';
  const currentTab = TABS.find((t) => t.key === activeCat) ?? TABS[0];
  const items = isTplTab
    ? []
    : (data[activeCat] as { id: string; name: string; code?: string; color?: string }[]);

  const getUsageCount = (id: string): number => {
    switch (activeCat) {
      case 'requestingUnits':
        return data.requirements.filter((r) => r.requestingUnitId === id).length;
      case 'leadUnits':
        return data.requirements.filter((r) => r.leadUnitId === id).length;
      case 'coUnits':
        return data.requirements.filter((r) => r.coUnitIds.includes(id)).length;
      case 'systems':
        return data.requirements.filter((r) => r.systemIds.includes(id)).length;
      case 'tags':
        return data.requirements.filter((r) => r.tagIds.includes(id)).length;
      default:
        return 0;
    }
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (isTplTab || !name.trim()) return;
    onAddParam(activeCat, {
      name: name.trim(),
      code: currentTab.hasCode ? code.trim().toUpperCase() : undefined,
      color: currentTab.hasColor ? color : undefined,
    });
    setName('');
    setCode('');
  };

  const startEdit = (item: { id: string; name: string; code?: string; color?: string }) => {
    setEditingId(item.id);
    setEditName(item.name);
    setEditCode(item.code ?? '');
    setEditColor(item.color ?? COLOR_SWATCHES[0]);
  };

  const saveEdit = () => {
    if (isTplTab || !editingId || !editName.trim()) return;
    onUpdateParam(activeCat, editingId, {
      name: editName.trim(),
      code: currentTab.hasCode ? editCode.trim().toUpperCase() : undefined,
      color: currentTab.hasColor ? editColor : undefined,
    });
    setEditingId(null);
  };

  return (
    <div>
      <div className="param-tabs" role="tablist">
        {TABS.map((t) => {
          const count = data[t.key].length;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={activeCat === t.key}
              className={`btn btn-sm ${activeCat === t.key ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => {
                setActiveCat(t.key);
                setEditingId(null);
              }}
            >
              <span>{t.label}</span>
              <span className="mono" style={{ opacity: 0.78, fontSize: '0.74rem' }}>
                {count}
              </span>
            </button>
          );
        })}
        <button
          type="button"
          role="tab"
          aria-selected={isTplTab}
          className={`btn btn-sm ${isTplTab ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => {
            setActiveCat('templates');
            setEditingId(null);
          }}
        >
          <Sparkles size={13} />
          <span>常用範本</span>
          <span className="mono" style={{ opacity: 0.78, fontSize: '0.74rem' }}>
            {templates.length}
          </span>
        </button>
      </div>

      {isTplTab ? (
        <div className="param-panel">
          <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: 14 }}>
            在「新增需求」視窗中可一鍵套用範本，或在填完表單後點擊「存為範本」建立新的常用範本。
          </div>
          {templates.length === 0 ? (
            <div className="empty-state" style={{ padding: '28px 16px' }}>
              尚無儲存的範本
            </div>
          ) : (
            <div className="param-list">
              {templates.map((tpl) => (
                <div key={tpl.id} className="param-row">
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span className={`prio-pill-inline pill-${tpl.priority}`}>
                        {tpl.priority === 'HIGH' ? '高優先' : tpl.priority === 'MEDIUM' ? '中優先' : '低優先'}
                      </span>
                      <strong style={{ fontSize: '0.9rem' }}>{tpl.name}</strong>
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {tpl.description} · SIT +{tpl.offsetDays.SIT}天 / UAT +{tpl.offsetDays.UAT}天 / 投產 +{tpl.offsetDays.PROD}天
                    </div>
                  </div>
                  {onDeleteTemplate && (
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => onDeleteTemplate(tpl.id)}
                      title="刪除此範本"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
      <div className="param-panel">
        <form className="param-add-row" onSubmit={handleAdd}>
          {currentTab.hasCode && (
            <input
              className="input mono"
              style={{ width: 130 }}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="代碼 (選填)"
            />
          )}
          <input
            className="input"
            style={{ flex: '1 1 200px', maxWidth: 280 }}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={`新增${currentTab.label}名稱...`}
          />
          {currentTab.hasColor && (
            <div className="swatch-row">
              {COLOR_SWATCHES.map((sw) => (
                <button
                  key={sw}
                  type="button"
                  className={`swatch-btn ${color === sw ? 'active' : ''}`}
                  style={{ background: sw }}
                  onClick={() => setColor(sw)}
                  aria-label={`選擇顏色 ${sw}`}
                />
              ))}
            </div>
          )}
          <button type="submit" className="btn btn-primary">
            <Plus size={15} />
            <span>新增</span>
          </button>
        </form>

        <div className="param-grid">
          {items.map((item) => {
            const usage = getUsageCount(item.id);
            const isEditing = editingId === item.id;

            if (isEditing) {
              return (
                <div key={item.id} className="param-item" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {currentTab.hasCode && (
                      <input
                        className="input mono"
                        style={{ width: 92, height: 30, fontSize: '0.8rem' }}
                        value={editCode}
                        onChange={(e) => setEditCode(e.target.value)}
                        placeholder="代碼"
                      />
                    )}
                    <input
                      className="input"
                      style={{ height: 30, fontSize: '0.82rem' }}
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      autoFocus
                    />
                  </div>
                  {currentTab.hasColor && (
                    <div className="swatch-row">
                      {COLOR_SWATCHES.map((sw) => (
                        <button
                          key={sw}
                          type="button"
                          className={`swatch-btn ${editColor === sw ? 'active' : ''}`}
                          style={{ background: sw, width: 18, height: 18 }}
                          onClick={() => setEditColor(sw)}
                        />
                      ))}
                    </div>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditingId(null)}>
                      <X size={13} />
                    </button>
                    <button type="button" className="btn btn-primary btn-sm" onClick={saveEdit}>
                      <Check size={13} />
                      <span>儲存</span>
                    </button>
                  </div>
                </div>
              );
            }

            return (
              <div key={item.id} className="param-item">
                <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
                  {item.color && (
                    <span
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: '50%',
                        background: item.color,
                        flexShrink: 0,
                      }}
                    />
                  )}
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      {item.code && (
                        <span className="req-code" style={{ fontSize: '0.72rem' }}>
                          {item.code}
                        </span>
                      )}
                      <span
                        style={{
                          fontWeight: 600,
                          fontSize: '0.88rem',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {item.name}
                      </span>
                    </div>
                    <div className="mono" style={{ fontSize: '0.71rem', color: 'var(--text-muted)', marginTop: 2 }}>
                      {usage} 筆需求使用中
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 2, flexShrink: 0 }}>
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ width: 28, height: 28 }}
                    onClick={() => startEdit(item)}
                    aria-label="編輯參數"
                  >
                    <Pencil size={13} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ width: 28, height: 28 }}
                    onClick={() => onDeleteParam(activeCat, item.id)}
                    aria-label="刪除參數"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      )}
    </div>
  );
}
