"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

type Mission = { mission_id: string; title: string; quota: number; actual: number };
type Area = {
  id: string; name: string; quota: number; actual: number; remaining: number; surplus?: number; percent: number; missionCount?: number;
  missions: Mission[];
};

const fa = (n: number) => Number(n || 0).toLocaleString("fa-IR", { maximumFractionDigits: 2 });
const quotaFa = (n: number) => Math.ceil(Number(n || 0)).toLocaleString("fa-IR");
const clamp = (n: number) => Math.max(0, Math.min(100, n));


function AreaComparisonChart({ areas }: { areas: Area[] }) {
  const rows = [...areas].sort((a,b) => clamp(b.percent) - clamp(a.percent));
  if (!rows.length) return <div className="command-empty-chart">هنوز داده‌ای برای مقایسه حوزه‌ها ثبت نشده است.</div>;
  return <div className="command-area-chart-list">
    {rows.map((area,index) => {
      const percent=clamp(area.percent);
      return <div className="command-area-chart-row" key={area.id}>
        <div className="command-area-chart-label"><span>{String(index+1).padStart(2,"0")}</span><b>{area.name}</b><strong>{fa(percent)}٪</strong></div>
        <div className="command-area-chart-track"><i style={{width:percent+"%"}}/></div>
        <small>{fa(area.missionCount ?? area.missions.filter(m => m.quota > 0).length)} مأموریت دارای سهمیه</small>
      </div>;
    })}
  </div>;
}

type ChartPoint = { label: string; value: number; quota: number; actual: number; href?: string };

function LineChart({ points, label }: { points: ChartPoint[]; label: string }) {
  const [selected, setSelected] = useState(0);
  if (!points.length) return <div className="command-empty-chart">هنوز داده‌ای برای رسم نمودار وجود ندارد.</div>;
  const width = 620, left = 42, right = 586, top = 24, bottom = 160;
  const max = 100;
  const coords = points.map((p, i) => ({
    x: points.length === 1 ? (left + right) / 2 : left + i * ((right - left) / (points.length - 1)),
    y: bottom - (clamp(p.value) / max) * (bottom - top)
  }));
  const polyline = coords.map(p => p.x + "," + p.y).join(" ");
  const activeIndex = Math.min(selected, points.length - 1);
  const active = points[activeIndex];
  return <div className="command-line-wrap">
    <svg viewBox={`0 0 ${width} 194`} role="group" aria-label={label}>
      {[0, 50, 100].map((v, i) => { const y = bottom - (v / max) * (bottom - top); return <g key={v}><line x1={left} x2={right} y1={y} y2={y} stroke="currentColor" opacity=".13" strokeDasharray="4 5"/><text x="30" y={y + 4} textAnchor="end" fill="currentColor" opacity=".65" fontSize="10">{fa(v)}٪</text></g>; })}
      <polyline points={polyline} fill="none" stroke="#35baff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
      {coords.map((p,i)=><g key={i} onClick={()=>setSelected(i)} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();setSelected(i);}}} role="button" tabIndex={0} aria-label={`${points[i].label}: سهمیه ${fa(points[i].quota)}، محقق‌شده ${fa(points[i].actual)}`} style={{cursor:"pointer"}}>
        <circle cx={p.x} cy={p.y} r="12" fill="transparent"/>
        <circle cx={p.x} cy={p.y} r={i===activeIndex?7:5} fill={i===activeIndex?"#20c997":"#35baff"} stroke="var(--panel,#101827)" strokeWidth="2"/>
        <text x={p.x} y="183" textAnchor="middle" fill="currentColor" fontSize="9">{points[i].label.length > 12 ? points[i].label.slice(0,12)+"…" : points[i].label}</text>
      </g>)}
    </svg>
    <div className="command-chart-selection">
      <b>{active.label}</b>
      <span>سهمیه: {quotaFa(active.quota)}</span>
      <span>محقق‌شده: {fa(active.actual)}</span>
      <strong>{fa(clamp(active.value))}٪ تحقق</strong>
      {active.href ? <Link href={active.href}>ورود به جزئیات حوزه ←</Link> : null}
    </div>
    <small>{label} · برای دیدن سهمیه و مقدار تحقق، روی نقطه نمودار بزنید.</small>
  </div>;
}

function DonutChart({ percent }: { percent: number }) {
  const radius = 48, circumference = 2 * Math.PI * radius;
  const achieved = clamp(percent);
  const achievedLength = circumference * achieved / 100;
  return <div className="command-donut-interactive">
    <svg viewBox="0 0 140 140" role="img" aria-label={`میانگین تحقق مأموریت‌های حوزه ${fa(achieved)} درصد`}>
      <circle cx="70" cy="70" r={radius} fill="none" stroke="rgba(148,163,184,.2)" strokeWidth="18"/>
      <circle cx="70" cy="70" r={radius} fill="none" stroke="#20c997" strokeWidth="18" strokeDasharray={`${achievedLength} ${circumference-achievedLength}`} transform="rotate(-90 70 70)" strokeLinecap="butt"/>
      <text x="70" y="67" textAnchor="middle" fill="currentColor" fontSize="22" fontWeight="700">{fa(achieved)}٪</text>
      <text x="70" y="84" textAnchor="middle" fill="currentColor" opacity=".7" fontSize="10">میانگین تحقق</text>
    </svg>
    <div className="command-chart-selection"><strong>امتیاز بر اساس میانگین درصد مأموریت‌های دارای سهمیه</strong></div>
    <small>هر مأموریت جداگانه نسبت به سهمیه همان حوزه سنجیده می‌شود؛ جمع واحدهای متفاوت انجام نمی‌شود.</small>
  </div>;
}

export default function CommandDashboard({ initialAreaId, detailOnly = false }: { initialAreaId?: string; detailOnly?: boolean }) {
  const [areas, setAreas] = useState<Area[]>([]);
  const [selectedArea, setSelectedArea] = useState<string | null>(initialAreaId ?? null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/command-dashboard/battalions", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "دریافت داشبورد فرماندهی ناموفق بود.");
      setAreas(data.areas || []);
    } catch (e: any) {
      setError(e.message || "خطا در دریافت اطلاعات فرماندهی.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const chosen = areas.find(area => area.id === selectedArea) || null;
  // The API returns all 10 areas for senior admins or only the assigned battalion's areas.
  // Areas without allocated missions contribute 0 to the visible-area average.
  const overallPercent = areas.length ? areas.reduce((sum, area) => sum + clamp(area.percent), 0) / areas.length : 0;
  const donutPercent = chosen ? clamp(chosen.percent) : clamp(overallPercent);

  return (
    <section className="panel command-dashboard command-pro-panel">
      <div className="command-dashboard-head">
        <div>
          <span className="panel-eyebrow">مرکز کنترل و پایش هوشمند</span>
          <h2>داشبورد فرماندهی</h2>
          <p>{chosen ? "نمای جزئیات و عملکرد حوزه انتخاب‌شده" : "ابتدا حوزه را انتخاب کنید تا مأموریت‌ها و امتیاز عملکرد آن را ببینید."}</p>
        </div>
        <div className="command-live"><i/> داده‌های سامانه</div>
      </div>

      {loading ? <div className="empty-state">در حال دریافت اطلاعات حوزه‌ها و مأموریت‌ها…</div> :
       error ? <div className="error">{error}</div> :
       areas.length === 0 ? <div className="empty-state">برای این حساب حوزه‌ای جهت نمایش تعریف نشده است.</div> :
       <>
        {!chosen && !detailOnly && (
          <>
            <div className="command-top-kpis">
              <div><small>میانگین تحقق حوزه‌ها</small><b className={overallPercent>=70?"good":overallPercent>0?"warn":""}>{fa(clamp(overallPercent))}٪</b></div>
            </div>
          </>
        )}
        {chosen ? (
          <div className="command-selected-area">
            <div className="command-detail-toolbar">
              <Link href="/dashboard">→ بازگشت به فهرست حوزه‌ها</Link>
              <span>نمایش جزئیات حوزه</span>
            </div>
            <div className="command-selected-heading">
              <div><span>حوزه انتخاب‌شده</span><h3>{chosen.name}</h3><small>مأموریت‌ها، درصد تحقق و امتیاز عملکرد حوزه</small></div>
              <div className="command-area-badge">حوزه عملیاتی</div>
            </div>
            <div className="command-detail-kpis">
              <div><small>امتیاز کلی حوزه از ۱۰۰</small><b className="good">{fa(clamp(chosen.percent))} / ۱۰۰</b></div>
              <div><small>مأموریت‌های دارای سهمیه</small><b>{fa(chosen.missionCount ?? chosen.missions.filter(m => m.quota > 0).length)}</b></div>
            </div>

            <div className="command-detail-analytics">
              <article className="command-chart-card command-donut-card">
                <h4>امتیاز و تحقق کلی حوزه</h4>
                <DonutChart percent={donutPercent}/>

              </article>
              <article className="command-chart-card command-line-card">
                <h4>نمودار خطی تحقق مأموریت‌های حوزه</h4>
                <LineChart points={chosen.missions.filter(m => m.quota > 0).map(m => ({label:m.title,value:clamp(m.actual/m.quota*100),quota:m.quota,actual:m.actual}))} label="درصد تحقق مأموریت‌های حوزه"/>
              </article>
            </div>

            <section className="command-detail-section">
              <div className="command-section-heading">
                <div><span>پایش اجرایی</span><h4>مأموریت‌های حوزه</h4></div>
                <b>{fa(chosen.missions.length)} مأموریت</b>
              </div>
              {chosen.missions.length ? <div className="command-mission-grid">{chosen.missions.map(m => {
                const percent = m.quota > 0 ? clamp(m.actual / m.quota * 100) : null;
                return <article className="command-mission-item" key={m.mission_id}>
                  <div className="command-mission-item-head"><b>{m.title}</b><strong>{percent===null?"بدون سهمیه":fa(percent)+"٪ تحقق"}</strong></div>
                  {percent!==null ? <><div className="command-progress"><i style={{width: clamp(percent)+"%"}}/></div><div className="command-mission-item-stats"><span>سهمیه حوزه: {quotaFa(m.quota)}</span><span>تحقق حوزه: {fa(m.actual)}</span></div></> : <div className="command-mission-item-stats"><span>برای این مأموریت سهمیه‌ای به حوزه تخصیص نیافته است.</span></div>}
                </article>;
              })}</div> : <div className="command-empty-chart">برای این حوزه مأموریت فعالی ثبت نشده است.</div>}
            </section>

          </div>
        ) : detailOnly ? (
          <div className="empty-state">حوزه موردنظر پیدا نشد یا دسترسی مشاهده آن را ندارید. <Link href="/dashboard">بازگشت به داشبورد</Link></div>
        ) : (
          <div className="command-area-overview">
            <div className="command-overview-heading"><div><span>انتخاب حوزه</span><h3>فهرست حوزه‌ها</h3><small>برای مشاهده امتیاز و جزئیات تحقق مأموریت‌ها، حوزه را انتخاب کنید.</small></div><span>{fa(areas.length)} حوزه</span></div>
            <div className="command-area-grid">{areas.map((area,index)=><Link href={"/dashboard/command/"+area.id} className="command-area-card" key={area.id}>
              <span className="command-area-index">{String(index+1).padStart(2,"0")}</span>
              <span className="command-area-card-main"><b>{area.name}</b><small>{fa(area.missions.length)} مأموریت</small></span>
              <span className="command-area-card-progress"><b>{fa(clamp(area.percent))}٪</b><i><em style={{width:clamp(area.percent)+"%"}}/></i><small>{fa(area.missionCount ?? area.missions.filter(m => m.quota > 0).length)} مأموریت دارای سهمیه</small></span>
              <span className="command-area-open">جزئیات ←</span>
            </Link>)}</div>
            <div className="command-overview-chart">
              <div><span>تحلیل عملکرد</span><h4>رتبه‌بندی حوزه‌ها بر اساس درصد تحقق مأموریت‌ها</h4><small>از بیشترین درصد تحقق تا کمترین؛ مقادیر سهمیه و عملکرد هر حوزه زیر نمودار آمده است.</small></div>
              <AreaComparisonChart areas={areas}/>
            </div>
          </div>
        )}
       </>}
    </section>
  );
}
