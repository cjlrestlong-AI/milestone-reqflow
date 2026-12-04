import { useMemo, useState } from 'react';
import type { AppData } from '../types';
import { getCompletedCount } from '../utils/achievements';
import { buildActivityHeatmap, type HeatmapCell } from '../utils/momentum';

interface AnalyticsViewProps {
  data: AppData;
}

export function AnalyticsView({ data }: AnalyticsViewProps) {
  const rs = useMemo(() => data.requirements.filter((r) => !r.deletedAt), [data.requirements]);
  const total = rs.length;
  const heatmap = useMemo(() => buildActivityHeatmap(rs, 52), [rs]);
  const [hoverCell, setHoverCell] = useState<HeatmapCell | null>(null);

  const stats = useMemo(() => {
    if (total === 0) return null;
    const prodReqs = rs.filter((r) => !!r.milestones.PROD.completedAt);
    const prodCount = prodReqs.length;
    const prodRate = Math.round((prodCount / total) * 100);
    const completedNodes = rs.reduce((s, r) => s + getCompletedCount(r), 0);
    const totalNodes = total * 4;
    const nodeRate = Math.round((completedNodes / totalNodes) * 100);

    let onTime = 0;
    let ahead = 0;
    let delayed = 0;
    let evalCount = 0;
    const cycleDays: number[] = [];

    prodReqs.forEach((r) => {
      const p = r.milestones.PROD;
      if (p.completedAt && p.plannedDate) {
        evalCount++;
        if (p.completedAt < p.plannedDate) {
          onTime++;
          ahead++;
        } else if (p.completedAt === p.plannedDate) {
          onTime++;
        } else {
          delayed++;
        }
      }
      if (r.milestones.PROPOSED.completedAt && p.completedAt) {
        const d1 = new Date(r.milestones.PROPOSED.completedAt).getTime();
        const d2 = new Date(p.completedAt).getTime();
        if (!Number.isNaN(d1) && !Number.isNaN(d2) && d2 >= d1) {
          cycleDays.push(Math.round((d2 - d1) / 86400000));
        }
      }
    });

    const onTimeRate = evalCount > 0 ? Math.round((onTime / evalCount) * 100) : null;
    const avgCycle =
      cycleDays.length > 0 ? Math.round(cycleDays.reduce((a, b) => a + b, 0) / cycleDays.length) : null;

    const prioData = (['HIGH', 'MEDIUM', 'LOW'] as const).map((k) => {
      const items = rs.filter((r) => r.priority === k);
      const done = items.filter((r) => !!r.milestones.PROD.completedAt).length;
      return {
        key: k,
        label: k === 'HIGH' ? '高優先' : k === 'MEDIUM' ? '中優先' : '低優先',
        count: items.length,
        done,
        pct: Math.round((items.length / total) * 100),
        color: k === 'HIGH' ? '#d49617' : k === 'MEDIUM' ? '#64748b' : '#a8a29e',
      };
    });

    const luMap = new Map(data.leadUnits.map((u) => [u.id, u.name]));
    const unitMap = new Map<string, { name: string; total: number; done: number }>();
    rs.forEach((r) => {
      const key = r.leadUnitId || '__none__';
      const name = luMap.get(key) || '未指派主辦';
      const cur = unitMap.get(key) || { name, total: 0, done: 0 };
      cur.total++;
      if (r.milestones.PROD.completedAt) cur.done++;
      unitMap.set(key, cur);
    });
    const unitList = [...unitMap.values()].sort((a, b) => b.total - a.total || b.done - a.done);

    const sMap = new Map(data.systems.map((s) => [s.id, s]));
    const sysMap = new Map<string, { name: string; color: string; total: number; done: number }>();
    let totalSysMentions = 0;
    rs.forEach((r) => {
      (r.systemIds.length ? r.systemIds : ['__none__']).forEach((sid) => {
        totalSysMentions++;
        const s = sMap.get(sid);
        const cur = sysMap.get(sid) || {
          name: s ? `${s.code} · ${s.name}` : '未指定系統',
          color: s?.color || '#8a877e',
          total: 0,
          done: 0,
        };
        cur.total++;
        if (r.milestones.PROD.completedAt) cur.done++;
        sysMap.set(sid, cur);
      });
    });
    const sysList = [...sysMap.values()].sort((a, b) => b.total - a.total);

    const monthMap = new Map<string, { ym: string; done: number; planned: number }>();
    rs.forEach((r) => {
      const p = r.milestones.PROD;
      const ym = (p.completedAt || p.plannedDate || '').slice(0, 7);
      if (!ym) return;
      const cur = monthMap.get(ym) || { ym, done: 0, planned: 0 };
      if (p.completedAt) cur.done++;
      else cur.planned++;
      monthMap.set(ym, cur);
    });
    const months = [...monthMap.values()].sort((a, b) => a.ym.localeCompare(b.ym));
    const maxMonthTotal = Math.max(1, ...months.map((m) => m.done + m.planned));
    const peakMonth =
      months.length > 0 ? [...months].sort((a, b) => b.done + b.planned - (a.done + a.planned))[0] : null;

    const headline =
      prodRate >= 60
        ? '交付節奏穩健領先，多數需求已順利落地投產'
        : prodCount > 0 && (onTimeRate === null || onTimeRate >= 80)
          ? '穩步推進中，已投產項目展現優異的準時交付紀律'
          : nodeRate >= 45
            ? '多線里程碑推進順暢，即將迎來集中投產收穫期'
            : '需求版圖已就緒，正處於前期規劃與測試推進階段';

    return {
      prodCount,
      prodRate,
      completedNodes,
      totalNodes,
      nodeRate,
      onTime,
      ahead,
      delayed,
      evalCount,
      onTimeRate,
      avgCycle,
      prioData,
      unitList,
      sysList,
      totalSysMentions,
      months,
      maxMonthTotal,
      peakMonth,
      headline,
    };
  }, [rs, total, data.leadUnits, data.systems]);

  if (!stats) {
    return (
      <div className="empty-state">
        <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: 6 }}>尚無可分析的需求資料</div>
        <div style={{ fontSize: '0.82rem' }}>新增需求並推進里程碑後，系統將自動為您生成多維度交付分析</div>
      </div>
    );
  }

  const r = 42;
  const circ = 2 * Math.PI * r;
  let acc = 0;
  const highDone = stats.prioData[0].done;
  const highTotal = stats.prioData[0].count;
  const topUnit = stats.unitList[0];
  const topSys = stats.sysList[0];

  return (
    <div>
      <section className="analytics-banner">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
          <span className="prio-pill-inline pill-HIGH">階段交付洞察</span>
          <span className="mono" style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
            即時依據 {total} 筆活躍需求計算
          </span>
        </div>
        <h2 style={{ margin: '0 0 8px', fontSize: '1.12rem', fontWeight: 700, letterSpacing: '-0.01em' }}>
          {stats.headline}
        </h2>
        <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-secondary)', lineHeight: 1.65 }}>
          目前共管理 <strong>{total}</strong> 項活躍需求，累計完成{' '}
          <strong>
            {stats.completedNodes}/{stats.totalNodes}
          </strong>{' '}
          個里程碑節點（整體推進度 <strong>{stats.nodeRate}%</strong>），已有{' '}
          <strong>{stats.prodCount}</strong> 項正式投產（投產率 <strong>{stats.prodRate}%</strong>）。
          {highTotal > 0 &&
            (highDone > 0 ? (
              <>
                其中「高優先」黃金需求共 {highTotal} 項，已成功投產 <strong>{highDone}</strong> 項，核心目標掌握紮實。
              </>
            ) : (
              <>
                其中「高優先」需求佔 <strong>{stats.prioData[0].pct}%</strong>（{highTotal} 項），目前正集中資源推進中。
              </>
            ))}
          {stats.onTimeRate !== null && (
            <>
              在已排定目標日的投產項目中，準時達成率為 <strong>{stats.onTimeRate}%</strong>
              {stats.ahead > 0 ? `（含 ${stats.ahead} 項提前達標）` : ''}
              {stats.avgCycle !== null ? (
                <>
                  ，平均自提出至投產耗時 <strong>{stats.avgCycle} 天</strong>
                </>
              ) : null}
              。
            </>
          )}
          {topUnit && topSys && (
            <>
              主責量能以「{topUnit.name}」占比最高（{Math.round((topUnit.total / total) * 100)}%），系統層面則聚焦於「
              {topSys.name}」。
            </>
          )}
        </p>
      </section>

      <div className="analytics-kpis">
        <div className="kpi-card">
          <div className="kpi-label">正式投產率</div>
          <div className="kpi-val" style={{ color: 'var(--stage-prod)' }}>
            {stats.prodRate}%
          </div>
          <div className="kpi-sub">
            {stats.prodCount} / {total} 項已投產
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">準時投產率</div>
          <div className="kpi-val" style={{ color: 'var(--gold)' }}>
            {stats.onTimeRate !== null ? `${stats.onTimeRate}%` : '—'}
          </div>
          <div className="kpi-sub">
            {stats.evalCount > 0
              ? `準時 ${stats.onTime} · 提前 ${stats.ahead} · 延遲 ${stats.delayed}`
              : '尚無投產比對資料'}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">平均交付週期</div>
          <div className="kpi-val">{stats.avgCycle !== null ? `${stats.avgCycle} 天` : '—'}</div>
          <div className="kpi-sub">需求提出 → 正式投產</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">里程碑完成度</div>
          <div className="kpi-val" style={{ color: 'var(--accent)' }}>
            {stats.nodeRate}%
          </div>
          <div className="kpi-sub">累計達成 {stats.completedNodes} 個節點</div>
        </div>
      </div>

      {/* 365-Day Momentum Heatmap */}
      <section className="chart-card heatmap-card">
        <div className="heatmap-head">
          <div>
            <div className="chart-title" style={{ marginBottom: 4 }}>365 天每日推進熱力圖</div>
            <div className="chart-sub">
              過去一年共活躍 <strong>{heatmap.totalActiveDays}</strong> 天、累計{' '}
              <strong>{heatmap.totalEvents}</strong> 次推進紀錄，最長連續工作日推進{' '}
              <strong>{heatmap.longestWorkdayStreak}</strong> 天
              {heatmap.totalProdDays > 0 && (
                <>
                  ，其中 <strong style={{ color: 'var(--gold)' }}>{heatmap.totalProdDays}</strong> 天閃耀黃金投產！
                </>
              )}
            </div>
          </div>
          <div className="heatmap-legend">
            <span>少</span>
            <span className="hm-cell lv-0" />
            <span className="hm-cell lv-1" />
            <span className="hm-cell lv-2" />
            <span className="hm-cell lv-3" />
            <span className="hm-cell lv-4" />
            <span>多</span>
            <span className="hm-legend-sep" />
            <span className="hm-cell is-prod" />
            <span style={{ color: 'var(--gold)', fontWeight: 600 }}>投產日</span>
          </div>
        </div>

        <div className="heatmap-scroll">
          <div className="heatmap-months">
            {heatmap.monthLabels.map((m) => (
              <span
                key={`${m.weekIdx}-${m.label}`}
                className="heatmap-month-lbl mono"
                style={{ gridColumnStart: m.weekIdx + 1 }}
              >
                {m.label}
              </span>
            ))}
          </div>
          <div className="heatmap-grid">
            {heatmap.weeks.map((week, wi) => (
              <div key={wi} className="heatmap-col">
                {week.map((cell) => (
                  <div
                    key={cell.date}
                    className={`hm-cell lv-${cell.level} ${cell.prodCount > 0 ? 'is-prod' : ''}`}
                    onMouseEnter={() => setHoverCell(cell)}
                    onMouseLeave={() => setHoverCell((prev) => (prev?.date === cell.date ? null : prev))}
                    title={`${cell.date}：${cell.count} 次推進${cell.prodCount > 0 ? `（含 ${cell.prodCount} 筆正式投產！）` : ''}`}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>

        <div className="heatmap-foot mono">
          {hoverCell ? (
            <span>
              <strong>{hoverCell.date}</strong> —{' '}
              {hoverCell.count === 0
                ? '無推進紀錄'
                : `${hoverCell.count} 次推進${hoverCell.prodCount > 0 ? `（🏆 投產 ${hoverCell.prodCount} 筆）` : ''}：${hoverCell.details.join(' · ')}`}
            </span>
          ) : (
            <span>將滑鼠移至任一日期格，即可檢視當日推進與投產明細</span>
          )}
        </div>
      </section>

      <div className="analytics-grid">
        <div className="chart-card">
          <div className="chart-title">
            <span>優先級佔比與黃金投產</span>
            <span className="mono" style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
              {total} 筆
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 22, flexWrap: 'wrap' }}>
            <div style={{ position: 'relative', width: 112, height: 112, flexShrink: 0 }}>
              <svg viewBox="0 0 112 112" style={{ width: 112, height: 112, transform: 'rotate(-90deg)' }}>
                <circle cx="56" cy="56" r={r} fill="none" stroke="var(--bg-subtle)" strokeWidth="14" />
                {stats.prioData.map((p) => {
                  const len = (p.count / total) * circ;
                  const offset = -acc;
                  acc += len;
                  return (
                    <circle
                      key={p.key}
                      cx="56"
                      cy="56"
                      r={r}
                      fill="none"
                      stroke={p.color}
                      strokeWidth="14"
                      strokeDasharray={`${len} ${circ - len}`}
                      strokeDashoffset={offset}
                    />
                  );
                })}
              </svg>
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <span className="mono" style={{ fontSize: '1.15rem', fontWeight: 700 }}>
                  {stats.prioData[0].pct}%
                </span>
                <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>高優先</span>
              </div>
            </div>
            <div style={{ flex: 1, minWidth: 160, display: 'flex', flexDirection: 'column', gap: 10 }}>
              {stats.prioData.map((p) => (
                <div
                  key={p.key}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.82rem' }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                    <span style={{ width: 9, height: 9, borderRadius: '50%', background: p.color }} />
                    <strong>{p.label}</strong>
                  </span>
                  <span className="mono" style={{ color: 'var(--text-secondary)' }}>
                    {p.count} 筆 ({p.pct}%) · 已投產 {p.done}
                  </span>
                </div>
              ))}
            </div>
          </div>
          <div className="chart-insight">
            {highDone > 0
              ? `高優先黃金需求已順利投產 ${highDone}/${highTotal} 項，關鍵價值項目持續兌現。`
              : highTotal > 0
                ? `目前有 ${highTotal} 項高優先需求（佔 ${stats.prioData[0].pct}%）待推進至投產，完成後四節點將轉為全金勳章。`
                : '目前需求皆為中低優先級，整體排程節奏平穩可控。'}
          </div>
        </div>

        <div className="chart-card">
          <div className="chart-title">
            <span>主辦單位承擔佔比</span>
            <span className="mono" style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
              {stats.unitList.length} 個單位
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {stats.unitList.map((u) => {
              const share = Math.round((u.total / total) * 100);
              const doneW = Math.round((u.done / total) * 100);
              const progW = Math.max(0, share - doneW);
              return (
                <div key={u.name} className="bar-row">
                  <div className="bar-row-head">
                    <span style={{ fontWeight: 600 }}>{u.name}</span>
                    <span className="mono" style={{ color: 'var(--text-muted)' }}>
                      {u.total} 筆 ({share}%) · 投產 {u.done}
                    </span>
                  </div>
                  <div className="bar-track">
                    <div
                      className="bar-fill"
                      style={{
                        width: `${doneW}%`,
                        background: 'var(--stage-prod)',
                        borderRadius: progW > 0 ? '99px 0 0 99px' : '99px',
                      }}
                    />
                    <div
                      className="bar-fill"
                      style={{
                        width: `${progW}%`,
                        background: 'var(--accent)',
                        opacity: 0.55,
                        borderRadius: doneW > 0 ? '0 99px 99px 0' : '99px',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          {topUnit && (
            <div className="chart-insight">
              「{topUnit.name}」承擔最多主責需求（{topUnit.total} 項，佔 {Math.round((topUnit.total / total) * 100)}
              %），深綠色段代表已正式投產成果。
            </div>
          )}
        </div>

        <div className="chart-card">
          <div className="chart-title">
            <span>開發系統覆蓋分佈</span>
            <span className="mono" style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
              共 {stats.totalSysMentions} 次關聯
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {stats.sysList.map((s) => {
              const share = Math.round((s.total / stats.totalSysMentions) * 100);
              return (
                <div key={s.name} className="bar-row">
                  <div className="bar-row-head">
                    <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                      <span className="tag-dot" style={{ background: s.color }} />
                      {s.name}
                    </span>
                    <span className="mono" style={{ color: 'var(--text-muted)' }}>
                      {s.total} 項 ({share}%) · 已投產 {s.done}
                    </span>
                  </div>
                  <div className="bar-track">
                    <div className="bar-fill" style={{ width: `${share}%`, background: s.color }} />
                  </div>
                </div>
              );
            })}
          </div>
          {topSys && (
            <div className="chart-insight">
              「{topSys.name}」為本階段最密集演進的系統（涵蓋 {topSys.total} 項需求），跨系統整合動能清晰可見。
            </div>
          )}
        </div>

        <div className="chart-card">
          <div className="chart-title">
            <span>投產時間軸分佈（按月）</span>
            <span className="mono" style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
              已投產 / 預計投產
            </span>
          </div>
          {stats.months.length === 0 ? (
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', padding: '20px 0', textAlign: 'center' }}>
              尚未設定預計投產日
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 14, height: 132, padding: '10px 6px 4px' }}>
              {stats.months.map((m) => {
                const doneH = Math.round((m.done / stats.maxMonthTotal) * 92);
                const planH = Math.round((m.planned / stats.maxMonthTotal) * 92);
                return (
                  <div
                    key={m.ym}
                    style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5, minWidth: 44 }}
                  >
                    <span className="mono" style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                      {m.done + m.planned}
                    </span>
                    <div
                      style={{
                        width: '100%',
                        maxWidth: 42,
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'flex-end',
                        height: 94,
                        gap: 2,
                      }}
                    >
                      {planH > 0 && (
                        <div
                          style={{
                            height: Math.max(8, planH),
                            background: 'var(--accent-soft)',
                            border: '1px dashed var(--accent)',
                            borderRadius: '5px 5px 2px 2px',
                          }}
                          title={`預計投產 ${m.planned} 項`}
                        />
                      )}
                      {doneH > 0 && (
                        <div
                          style={{
                            height: Math.max(8, doneH),
                            background: 'var(--stage-prod)',
                            borderRadius: planH > 0 ? '2px 2px 5px 5px' : '5px',
                          }}
                          title={`已投產 ${m.done} 項`}
                        />
                      )}
                    </div>
                    <span className="mono" style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                      {m.ym.slice(2)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
          <div className="chart-insight">
            {stats.peakMonth
              ? `${stats.peakMonth.ym} 為投產高峰月（共 ${stats.peakMonth.done + stats.peakMonth.planned} 項：實績 ${stats.peakMonth.done}、預計 ${stats.peakMonth.planned}），實心綠柱代表已落地成果，虛線框代表即將到來的投產排程。`
              : '為需求補上預計投產日後，此處將自動繪製每月投產波峰。'}
          </div>
        </div>
      </div>
    </div>
  );
}
