import {
  MILESTONE_META,
  MILESTONE_ORDER,
  type AppData,
  type MilestoneStage,
  type Priority,
  type Requirement,
} from '../types';
import { getCompletedCount, getNextStage, todayYMD } from './achievements';
import { getLevelInfo } from '../data/seed';

export function dateToYMD(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function isoToLocalYMD(iso: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return dateToYMD(d);
}

export function addDaysYMD(ymd: string, delta: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(y, m - 1, d + delta);
  return dateToYMD(dt);
}

export function daysBetweenYMD(a: string, b: string): number {
  const [ay, am, ad] = a.split('-').map(Number);
  const [by, bm, bd] = b.split('-').map(Number);
  const da = new Date(ay, am - 1, ad).getTime();
  const db = new Date(by, bm - 1, bd).getTime();
  return Math.round((db - da) / 86400000);
}

function isWeekend(d: Date): boolean {
  const dow = d.getDay();
  return dow === 0 || dow === 6;
}

function prevWorkdayDate(d: Date): Date {
  const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1);
  while (isWeekend(next)) {
    next.setDate(next.getDate() - 1);
  }
  return next;
}

function latestWorkdayOnOrBefore(d: Date): Date {
  const cur = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  while (isWeekend(cur)) {
    cur.setDate(cur.getDate() - 1);
  }
  return cur;
}

/**
 * Computes consecutive workdays (Mon-Fri) with at least one remark on a requirement.
 * If >= 3 consecutive workdays, the requirement enters "on fire" burning mode.
 */
export function getWorkdayRemarkStreak(
  req: Requirement,
  refDate: Date = new Date()
): { streak: number; isOnFire: boolean; latestDate: string | null } {
  if (!req.notes || req.notes.length === 0) {
    return { streak: 0, isOnFire: false, latestDate: null };
  }

  const remarkDays = new Set<string>();
  let latestDate: string | null = null;
  for (const n of req.notes) {
    const ymd = isoToLocalYMD(n.createdAt);
    if (!ymd) continue;
    remarkDays.add(ymd);
    if (!latestDate || ymd > latestDate) latestDate = ymd;
  }

  if (remarkDays.size === 0) {
    return { streak: 0, isOnFire: false, latestDate: null };
  }

  let cursor = latestWorkdayOnOrBefore(refDate);
  const cursorYmd = dateToYMD(cursor);

  // If no remark yet on the current workday, allow the streak to remain active from the previous workday
  if (!remarkDays.has(cursorYmd)) {
    const prev = prevWorkdayDate(cursor);
    if (remarkDays.has(dateToYMD(prev))) {
      cursor = prev;
    } else {
      return { streak: 0, isOnFire: false, latestDate };
    }
  }

  let streak = 0;
  while (remarkDays.has(dateToYMD(cursor))) {
    streak += 1;
    cursor = prevWorkdayDate(cursor);
  }

  return {
    streak,
    isOnFire: streak >= 3,
    latestDate,
  };
}

export interface FocusRadarSummary {
  prodThisWeek: Requirement[];
  upcomingStages: { req: Requirement; stage: MilestoneStage; daysLeft: number }[];
  stalledHigh: { req: Requirement; idleDays: number }[];
  onFireReqs: { req: Requirement; streak: number }[];
}

export function computeFocusRadar(activeReqs: Requirement[]): FocusRadarSummary {
  const today = todayYMD();
  const prodThisWeek: Requirement[] = [];
  const upcomingStages: { req: Requirement; stage: MilestoneStage; daysLeft: number }[] = [];
  const stalledHigh: { req: Requirement; idleDays: number }[] = [];
  const onFireReqs: { req: Requirement; streak: number }[] = [];

  for (const req of activeReqs) {
    const isProd = !!req.milestones.PROD.completedAt;
    const streakInfo = getWorkdayRemarkStreak(req);
    if (streakInfo.isOnFire) {
      onFireReqs.push({ req, streak: streakInfo.streak });
    }

    if (isProd) continue;

    // 1. PROD planned within 7 days (or overdue)
    const prodPlan = req.milestones.PROD.plannedDate;
    if (prodPlan) {
      const diff = daysBetweenYMD(today, prodPlan);
      if (diff <= 7) {
        prodThisWeek.push(req);
      }
    }

    // 2. Next stage (SIT / UAT) planned within 3 days
    const next = getNextStage(req);
    if (next && (next === 'SIT' || next === 'UAT')) {
      const plan = req.milestones[next].plannedDate;
      if (plan) {
        const diff = daysBetweenYMD(today, plan);
        if (diff <= 3) {
          upcomingStages.push({ req, stage: next, daysLeft: diff });
        }
      }
    }

    // 3. HIGH priority stalled >= 5 days
    if (req.priority === 'HIGH') {
      const activityDates: string[] = [isoToLocalYMD(req.createdAt)].filter(Boolean);
      for (const st of MILESTONE_ORDER) {
        if (req.milestones[st].completedAt) activityDates.push(req.milestones[st].completedAt!);
      }
      for (const n of req.notes) {
        const d = isoToLocalYMD(n.createdAt);
        if (d) activityDates.push(d);
      }
      activityDates.sort();
      const lastAct = activityDates[activityDates.length - 1];
      if (lastAct) {
        const idleDays = daysBetweenYMD(lastAct, today);
        if (idleDays >= 5) {
          stalledHigh.push({ req, idleDays });
        }
      }
    }
  }

  return { prodThisWeek, upcomingStages, stalledHigh, onFireReqs };
}

export interface HeatmapCell {
  date: string;
  count: number;
  prodCount: number;
  level: 0 | 1 | 2 | 3 | 4;
  details: string[];
}

export interface HeatmapData {
  weeks: HeatmapCell[][];
  monthLabels: { weekIdx: number; label: string }[];
  totalActiveDays: number;
  totalEvents: number;
  totalProdDays: number;
  longestWorkdayStreak: number;
}

export function buildActivityHeatmap(reqs: Requirement[], numWeeks = 52): HeatmapData {
  const map = new Map<string, { count: number; prodCount: number; details: string[] }>();
  const touch = (ymd: string, label: string, isProd = false) => {
    if (!ymd) return;
    const cur = map.get(ymd) ?? { count: 0, prodCount: 0, details: [] };
    cur.count += 1;
    if (isProd) cur.prodCount += 1;
    if (cur.details.length < 4) cur.details.push(label);
    map.set(ymd, cur);
  };

  for (const r of reqs) {
    if (r.deletedAt) continue;
    for (const st of MILESTONE_ORDER) {
      const dt = r.milestones[st].completedAt;
      if (dt) {
        touch(dt, `${MILESTONE_META[st].short}：${r.title.slice(0, 14)}`, st === 'PROD');
      }
    }
    for (const n of r.notes) {
      const dt = isoToLocalYMD(n.createdAt);
      if (dt) touch(dt, `備註：${r.title.slice(0, 14)}`, false);
    }
  }

  const today = new Date();
  // End on Saturday of the current week so columns align Sun..Sat cleanly
  const end = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const endDow = end.getDay();
  end.setDate(end.getDate() + (6 - endDow));

  const totalDays = numWeeks * 7;
  const start = new Date(end.getFullYear(), end.getMonth(), end.getDate() - (totalDays - 1));

  const weeks: HeatmapCell[][] = [];
  const monthLabels: { weekIdx: number; label: string }[] = [];
  let lastMonth = -1;
  let totalActiveDays = 0;
  let totalEvents = 0;
  let totalProdDays = 0;

  let curStreak = 0;
  let longestWorkdayStreak = 0;
  const todayStr = dateToYMD(today);

  for (let w = 0; w < numWeeks; w++) {
    const col: HeatmapCell[] = [];
    for (let d = 0; d < 7; d++) {
      const cellDate = new Date(start.getFullYear(), start.getMonth(), start.getDate() + w * 7 + d);
      const ymd = dateToYMD(cellDate);
      if (d === 0 && cellDate.getMonth() !== lastMonth) {
        lastMonth = cellDate.getMonth();
        monthLabels.push({ weekIdx: w, label: `${lastMonth + 1}月` });
      }
      const rec = map.get(ymd);
      const count = rec?.count ?? 0;
      const prodCount = rec?.prodCount ?? 0;
      const level: 0 | 1 | 2 | 3 | 4 =
        count === 0 ? 0 : count === 1 ? 1 : count === 2 ? 2 : count <= 4 ? 3 : 4;

      if (count > 0 && ymd <= todayStr) {
        totalActiveDays += 1;
        totalEvents += count;
        if (prodCount > 0) totalProdDays += 1;
      }

      if (!isWeekend(cellDate) && ymd <= todayStr) {
        if (count > 0) {
          curStreak += 1;
          if (curStreak > longestWorkdayStreak) longestWorkdayStreak = curStreak;
        } else {
          curStreak = 0;
        }
      }

      col.push({
        date: ymd,
        count,
        prodCount,
        level,
        details: rec?.details ?? [],
      });
    }
    weeks.push(col);
  }

  return {
    weeks,
    monthLabels,
    totalActiveDays,
    totalEvents,
    totalProdDays,
    longestWorkdayStreak,
  };
}

export interface TimelineEvent {
  id: string;
  date: string;
  kind: 'milestone' | 'note';
  stage?: MilestoneStage;
  title: string;
  subtitle?: string;
  variance?: { text: string; tone: 'early' | 'ontime' | 'late' } | null;
  durationDays?: number | null;
}

export function buildTimelineStory(req: Requirement): {
  events: TimelineEvent[];
  totalCycleDays: number | null;
  overallVariance: { text: string; tone: 'early' | 'ontime' | 'late' } | null;
} {
  const events: TimelineEvent[] = [];
  let prevCompletedDate: string | null = null;

  for (const st of MILESTONE_ORDER) {
    const rec = req.milestones[st];
    const meta = MILESTONE_META[st];
    if (rec.completedAt) {
      let variance: TimelineEvent['variance'] = null;
      if (rec.plannedDate) {
        const diff = daysBetweenYMD(rec.completedAt, rec.plannedDate); // positive = early
        if (diff > 0) variance = { text: `提前 ${diff} 天`, tone: 'early' };
        else if (diff === 0) variance = { text: '準時達標', tone: 'ontime' };
        else variance = { text: `延後 ${Math.abs(diff)} 天`, tone: 'late' };
      }
      const durationDays = prevCompletedDate ? Math.max(0, daysBetweenYMD(prevCompletedDate, rec.completedAt)) : null;
      prevCompletedDate = rec.completedAt;
      events.push({
        id: `ms-${st}`,
        date: rec.completedAt,
        kind: 'milestone',
        stage: st,
        title: `完成「${meta.label}」`,
        subtitle: rec.plannedDate ? `預計 ${rec.plannedDate}` : undefined,
        variance,
        durationDays,
      });
    }
  }

  for (const n of req.notes) {
    const ymd = isoToLocalYMD(n.createdAt);
    if (!ymd) continue;
    events.push({
      id: `note-${n.id}`,
      date: ymd,
      kind: 'note',
      title: n.content,
      subtitle: new Date(n.createdAt).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' }),
    });
  }

  events.sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    if (a.kind !== b.kind) return a.kind === 'milestone' ? -1 : 1;
    return 0;
  });

  const proposedDone = req.milestones.PROPOSED.completedAt;
  const prodDone = req.milestones.PROD.completedAt;
  const totalCycleDays = proposedDone && prodDone ? Math.max(0, daysBetweenYMD(proposedDone, prodDone)) : null;

  let overallVariance: { text: string; tone: 'early' | 'ontime' | 'late' } | null = null;
  if (prodDone && req.milestones.PROD.plannedDate) {
    const diff = daysBetweenYMD(prodDone, req.milestones.PROD.plannedDate);
    if (diff > 0) overallVariance = { text: `比預計提前 ${diff} 天投產`, tone: 'early' };
    else if (diff === 0) overallVariance = { text: '完全準時投產', tone: 'ontime' };
    else overallVariance = { text: `較預計延後 ${Math.abs(diff)} 天`, tone: 'late' };
  }

  return { events, totalCycleDays, overallVariance };
}

/**
 * Generates crisp Traditional Chinese Weekly Report Markdown ready for Teams / Line / Email.
 */
export function generateWeeklyReportMarkdown(data: AppData): string {
  const today = todayYMD();
  const weekAgo = addDaysYMD(today, -7);
  const nextWeek = addDaysYMD(today, 7);
  const allReqs = data.requirements.filter((r) => !r.deletedAt);
  const leadMap = new Map(data.leadUnits.map((u) => [u.id, u.name]));
  const sysMap = new Map(data.systems.map((s) => [s.id, s.code]));

  const launchedAll = allReqs.filter((r) => !!r.milestones.PROD.completedAt);
  const launchedThisWeek = launchedAll.filter((r) => (r.milestones.PROD.completedAt ?? '') >= weekAgo);
  const stageProgressed: { req: Requirement; stage: MilestoneStage; date: string }[] = [];
  for (const r of allReqs) {
    for (const st of MILESTONE_ORDER) {
      const dt = r.milestones[st].completedAt;
      if (dt && dt >= weekAgo && st !== 'PROD') {
        stageProgressed.push({ req: r, stage: st, date: dt });
      }
    }
  }
  const upcomingNextWeek = allReqs.filter((r) => {
    if (r.milestones.PROD.completedAt) return false;
    const p = r.milestones.PROD.plannedDate;
    return !!p && p >= today && p <= nextWeek;
  });

  const onFire = allReqs
    .map((r) => ({ r, s: getWorkdayRemarkStreak(r) }))
    .filter((x) => x.s.isOnFire);

  const prodRate = allReqs.length ? Math.round((launchedAll.length / allReqs.length) * 100) : 0;
  const lv = getLevelInfo(data.stats.xp);

  const lines: string[] = [
    `# Milestone 需求推進週報（${weekAgo} ~ ${today}）`,
    ``,
    `> 整體進度：累計管理 **${allReqs.length}** 項需求，已正式投產 **${launchedAll.length}** 項（投產率 **${prodRate}%**）｜工作台等級 Lv.${lv.level} ${lv.title}`,
    ``,
    `## 🚀 正式投產亮點`,
  ];

  if (launchedThisWeek.length > 0) {
    for (const r of launchedThisWeek) {
      const sys = r.systemIds.map((id) => sysMap.get(id)).filter(Boolean).join('/');
      lines.push(
        `- **[${r.code || '無編號'}] ${r.title}**（${r.milestones.PROD.completedAt} 投產｜主辦：${leadMap.get(r.leadUnitId) || '未指定'}${sys ? `｜系統：${sys}` : ''}）`
      );
    }
  } else if (launchedAll.length > 0) {
    lines.push(`- 本週無新增投產（累計已完成 ${launchedAll.length} 筆投產，持續推進中）。`);
  } else {
    lines.push(`- 尚無已投產項目。`);
  }

  lines.push(``, `## ⚡ 本週階段推進`);
  if (stageProgressed.length > 0) {
    for (const item of stageProgressed) {
      lines.push(`- [${item.req.code || '無編號'}] ${item.req.title} — 完成 **${MILESTONE_META[item.stage].label}**（${item.date}）`);
    }
  } else {
    lines.push(`- 本週持續進行開發與驗證作業。`);
  }

  if (onFire.length > 0) {
    lines.push(``, `## 🔥 連續工作日高強度推進`);
    for (const { r, s } of onFire) {
      lines.push(`- [${r.code || '無編號'}] ${r.title}（已連續推進 **${s.streak}** 個工作日）`);
    }
  }

  lines.push(``, `## 📅 下週預計投產排程`);
  if (upcomingNextWeek.length > 0) {
    for (const r of upcomingNextWeek) {
      const done = getCompletedCount(r);
      lines.push(`- [${r.code || '無編號'}] ${r.title} — 預計投產 **${r.milestones.PROD.plannedDate}**（目前完成 ${done}/4 階段）`);
    }
  } else {
    lines.push(`- 下週暫無排定投產項目。`);
  }

  return lines.join('\n');
}

/**
 * Renders a crisp collector-grade Honor / Weekly Trophy Card onto an HTML5 Canvas (zero external CDN).
 */
export function renderHonorCardCanvas(
  canvas: HTMLCanvasElement,
  data: AppData,
  featuredReq?: Requirement | null
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const W = 960;
  const H = 560;
  canvas.width = W;
  canvas.height = H;

  // Deep obsidian museum background
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#141311');
  bg.addColorStop(0.55, '#1D1B17');
  bg.addColorStop(1, '#11100E');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Overhead warm spotlight cone
  const spot = ctx.createRadialGradient(W * 0.5, -40, 20, W * 0.5, 160, 520);
  spot.addColorStop(0, 'rgba(245, 201, 88, 0.26)');
  spot.addColorStop(0.45, 'rgba(214, 158, 22, 0.09)');
  spot.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = spot;
  ctx.fillRect(0, 0, W, H);

  // Subtle gold foil border frame
  const borderGrad = ctx.createLinearGradient(28, 28, W - 28, H - 28);
  borderGrad.addColorStop(0, '#F8DC76');
  borderGrad.addColorStop(0.35, '#B88412');
  borderGrad.addColorStop(0.7, '#F5C958');
  borderGrad.addColorStop(1, '#8A5E08');
  ctx.strokeStyle = borderGrad;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(24, 24, W - 48, H - 48, 20);
  ctx.stroke();

  // Inner hairline
  ctx.strokeStyle = 'rgba(248, 220, 118, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(36, 36, W - 72, H - 72, 14);
  ctx.stroke();

  const allReqs = data.requirements.filter((r) => !r.deletedAt);
  const launched = allReqs.filter((r) => !!r.milestones.PROD.completedAt);
  const highLaunched = launched.filter((r) => r.priority === 'HIGH').length;
  const prodRate = allReqs.length ? Math.round((launched.length / allReqs.length) * 100) : 0;
  const lv = getLevelInfo(data.stats.xp);
  const today = todayYMD();

  // Header badge
  ctx.fillStyle = '#EAB936';
  ctx.font = '700 13px "JetBrains Mono", monospace';
  ctx.fillText('MILESTONE · HONOR ACHIEVEMENT CARD', 64, 82);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.font = '500 13px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`ISSUED ${today}`, W - 64, 82);
  ctx.textAlign = 'left';

  if (featuredReq) {
    // Featured Requirement Trophy Card
    const isHigh = featuredReq.priority === 'HIGH';
    ctx.fillStyle = isHigh ? '#F8DC76' : '#CBD5E1';
    ctx.font = '700 16px "Noto Sans TC", sans-serif';
    ctx.fillText(
      `${isHigh ? '★ 高優先黃金投產典藏' : '◆ 正式投產榮譽憑證'}  ${featuredReq.code ? `·  ${featuredReq.code}` : ''}`,
      64,
      138
    );

    // Title with wrap
    ctx.fillStyle = '#FAF8F3';
    ctx.font = '700 32px "Noto Sans TC", sans-serif';
    const title = featuredReq.title;
    const line1 = title.slice(0, 22);
    const line2 = title.slice(22, 44);
    ctx.fillText(line1, 64, 194);
    if (line2) ctx.fillText(line2 + (title.length > 44 ? '…' : ''), 64, 238);

    // 4-stage milestone bar
    const stagesY = 305;
    MILESTONE_ORDER.forEach((st, idx) => {
      const sx = 64 + idx * 212;
      const done = !!featuredReq.milestones[st].completedAt;
      ctx.fillStyle = done ? 'rgba(234, 185, 54, 0.16)' : 'rgba(255, 255, 255, 0.04)';
      ctx.strokeStyle = done ? '#EAB936' : 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(sx, stagesY, 194, 76, 12);
      ctx.stroke();
      ctx.fill();

      ctx.fillStyle = done ? '#F8DC76' : 'rgba(255, 255, 255, 0.5)';
      ctx.font = '700 14px "Noto Sans TC", sans-serif';
      ctx.fillText(`✓ ${MILESTONE_META[st].label}`, sx + 16, stagesY + 30);

      ctx.fillStyle = '#FAF8F3';
      ctx.font = '600 16px "JetBrains Mono", monospace';
      ctx.fillText(featuredReq.milestones[st].completedAt || featuredReq.milestones[st].plannedDate || '—', sx + 16, stagesY + 56);
    });

    const lead = data.leadUnits.find((u) => u.id === featuredReq.leadUnitId)?.name || '未指定';
    const reqU = data.requestingUnits.find((u) => u.id === featuredReq.requestingUnitId)?.name || '未指定';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.font = '500 15px "Noto Sans TC", sans-serif';
    ctx.fillText(`需求單位：${reqU}    ｜    主辦單位：${lead}`, 64, 434);
  } else {
    // Overall Weekly Summary Card
    ctx.fillStyle = '#FAF8F3';
    ctx.font = '700 34px "Noto Sans TC", sans-serif';
    ctx.fillText('需求推進戰績總覽', 64, 146);

    ctx.fillStyle = 'rgba(250, 248, 243, 0.68)';
    ctx.font = '400 16px "Noto Sans TC", sans-serif';
    ctx.fillText(`Lv.${lv.level} ${lv.title} · 累計經驗值 ${data.stats.xp} XP · 已解鎖 ${Object.keys(data.stats.unlockedAchievements).length} 枚殿堂徽章`, 64, 182);

    const kpis = [
      { label: '管理需求總數', val: `${allReqs.length}`, sub: 'ACTIVE PORTFOLIO' },
      { label: '正式投產項目', val: `${launched.length}`, sub: `高優投產 ${highLaunched} 筆` },
      { label: '整體投產率', val: `${prodRate}%`, sub: 'DELIVERY RATE' },
      { label: '累計節點推進', val: `${data.stats.totalMilestonesCompleted}`, sub: 'MILESTONES DONE' },
    ];
    kpis.forEach((k, idx) => {
      const kx = 64 + idx * 212;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
      ctx.strokeStyle = idx === 1 ? 'rgba(234, 185, 54, 0.55)' : 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(kx, 224, 194, 134, 14);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
      ctx.font = '600 13px "Noto Sans TC", sans-serif';
      ctx.fillText(k.label, kx + 18, 256);

      ctx.fillStyle = idx === 1 ? '#F8DC76' : '#FAF8F3';
      ctx.font = '700 40px "JetBrains Mono", monospace';
      ctx.fillText(k.val, kx + 18, 308);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
      ctx.font = '500 11px "JetBrains Mono", monospace';
      ctx.fillText(k.sub, kx + 18, 338);
    });

    const latestProd = launched[0];
    if (latestProd) {
      ctx.fillStyle = 'rgba(248, 220, 118, 0.9)';
      ctx.font = '600 15px "Noto Sans TC", sans-serif';
      ctx.fillText(`最新投產亮點：${latestProd.title.slice(0, 34)} (${latestProd.milestones.PROD.completedAt})`, 64, 418);
    }
  }

  // Footer signature
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.font = '500 12px "JetBrains Mono", monospace';
  ctx.fillText('GENERATED BY MILESTONE WORKBENCH', 64, H - 56);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#EAB936';
  ctx.fillText(`LV.${lv.level} · ${data.stats.xp} XP`, W - 64, H - 56);
  ctx.textAlign = 'left';
}

/**
 * Exports all active requirements as UTF-8 BOM CSV (Excel Traditional Chinese friendly).
 */
export function exportRequirementsCsv(data: AppData) {
  const reqUnitMap = new Map(data.requestingUnits.map((u) => [u.id, u.name]));
  const leadUnitMap = new Map(data.leadUnits.map((u) => [u.id, u.name]));
  const coUnitMap = new Map(data.coUnits.map((u) => [u.id, u.name]));
  const sysMap = new Map(data.systems.map((s) => [s.id, s.code]));
  const tagMap = new Map(data.tags.map((t) => [t.id, t.name]));

  const esc = (v: string) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const prioTxt: Record<Priority, string> = { HIGH: '高', MEDIUM: '中', LOW: '低' };

  const headers = [
    '需求編號',
    '需求名稱',
    '優先級',
    '需求單位',
    '主辦單位',
    '協辦單位',
    '開發系統',
    '標籤',
    '預計提出',
    '實際提出',
    '預計SIT',
    '實際SIT',
    '預計UAT',
    '實際UAT',
    '預計投產',
    '實際投產',
    '備註數',
  ];

  const rows = data.requirements
    .filter((r) => !r.deletedAt)
    .map((r) =>
      [
        r.code,
        r.title,
        prioTxt[r.priority],
        reqUnitMap.get(r.requestingUnitId) || '',
        leadUnitMap.get(r.leadUnitId) || '',
        r.coUnitIds.map((id) => coUnitMap.get(id)).filter(Boolean).join(';'),
        r.systemIds.map((id) => sysMap.get(id)).filter(Boolean).join(';'),
        r.tagIds.map((id) => tagMap.get(id)).filter(Boolean).join(';'),
        r.milestones.PROPOSED.plannedDate,
        r.milestones.PROPOSED.completedAt || '',
        r.milestones.SIT.plannedDate,
        r.milestones.SIT.completedAt || '',
        r.milestones.UAT.plannedDate,
        r.milestones.UAT.completedAt || '',
        r.milestones.PROD.plannedDate,
        r.milestones.PROD.completedAt || '',
        String(r.notes.length),
      ]
        .map(esc)
        .join(',')
    );

  const csv = '\uFEFF' + [headers.map(esc).join(','), ...rows].join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `milestone-requirements-${todayYMD()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

export function parseRequirementsCsv(csvText: string, data: AppData): Requirement[] {
  const clean = csvText.replace(/^\uFEFF/, '');
  const lines = clean.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];

  const header = parseCsvLine(lines[0]);
  const col = (name: string) => header.findIndex((h) => h.includes(name));

  const iCode = col('編號');
  const iTitle = col('名稱');
  const iPrio = col('優先');
  const iReqU = col('需求單位');
  const iLeadU = col('主辦單位');
  const iCoU = col('協辦');
  const iSys = col('系統');
  const iTag = col('標籤');
  const iPropP = col('預計提出');
  const iPropC = col('實際提出');
  const iSitP = col('預計SIT');
  const iSitC = col('實際SIT');
  const iUatP = col('預計UAT');
  const iUatC = col('實際UAT');
  const iProdP = col('預計投產');
  const iProdC = col('實際投產');

  const nowIso = new Date().toISOString();
  const baseOrder = data.requirements.length;
  const imported: Requirement[] = [];

  for (let idx = 1; idx < lines.length; idx++) {
    const cells = parseCsvLine(lines[idx]);
    const title = (iTitle >= 0 ? cells[iTitle] : cells[1])?.trim();
    if (!title) continue;
    const code = (iCode >= 0 ? cells[iCode] : cells[0])?.trim() || '';
    const prioRaw = (iPrio >= 0 ? cells[iPrio] : 'MEDIUM') || 'MEDIUM';
    const priority: Priority =
      prioRaw.includes('高') || prioRaw.toUpperCase() === 'HIGH'
        ? 'HIGH'
        : prioRaw.includes('低') || prioRaw.toUpperCase() === 'LOW'
          ? 'LOW'
          : 'MEDIUM';

    const findUnit = (list: { id: string; name: string; code: string }[], v?: string) => {
      if (!v) return '';
      return list.find((u) => u.name === v || u.code === v)?.id || '';
    };
    const splitMulti = (v?: string) =>
      (v || '')
        .split(/[;、,]/)
        .map((s) => s.trim())
        .filter(Boolean);

    const reqUnitId = findUnit(data.requestingUnits, iReqU >= 0 ? cells[iReqU] : '');
    const leadUnitId = findUnit(data.leadUnits, iLeadU >= 0 ? cells[iLeadU] : '');
    const coUnitIds = splitMulti(iCoU >= 0 ? cells[iCoU] : '')
      .map((name) => findUnit(data.coUnits, name))
      .filter(Boolean);
    const systemIds = splitMulti(iSys >= 0 ? cells[iSys] : '')
      .map((name) => data.systems.find((s) => s.code === name || s.name === name)?.id || '')
      .filter(Boolean);
    const tagIds = splitMulti(iTag >= 0 ? cells[iTag] : '')
      .map((name) => data.tags.find((t) => t.name === name)?.id || '')
      .filter(Boolean);

    const safeYmd = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');
    const safeDone = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);

    imported.push({
      id: `req-csv-${Date.now()}-${idx}`,
      code,
      title,
      priority,
      requestingUnitId: reqUnitId,
      leadUnitId,
      coUnitIds,
      systemIds,
      tagIds,
      milestones: {
        PROPOSED: { plannedDate: safeYmd(iPropP >= 0 ? cells[iPropP] : ''), completedAt: safeDone(iPropC >= 0 ? cells[iPropC] : '') },
        SIT: { plannedDate: safeYmd(iSitP >= 0 ? cells[iSitP] : ''), completedAt: safeDone(iSitC >= 0 ? cells[iSitC] : '') },
        UAT: { plannedDate: safeYmd(iUatP >= 0 ? cells[iUatP] : ''), completedAt: safeDone(iUatC >= 0 ? cells[iUatC] : '') },
        PROD: { plannedDate: safeYmd(iProdP >= 0 ? cells[iProdP] : ''), completedAt: safeDone(iProdC >= 0 ? cells[iProdC] : '') },
      },
      notes: [],
      order: baseOrder + imported.length,
      createdAt: nowIso,
    });
  }

  return imported;
}
