"use client";
import AppShell from "@/app/components/AppShell";
import {useCallback,useEffect,useMemo,useState} from "react";

type Ranking={id:string;name:string;score:number;missionAverage:number;missionsCompleted:number;missionCount:number;unallocatedMissions:number;reportCount:number;approved:number;pending:number;rejected:number;missionResults:any[]};
const fa=(value:number)=>Number(value??0).toLocaleString("fa-IR",{maximumFractionDigits:1});
export default function PerformancePage(){
 const [rankings,setRankings]=useState<Ranking[]>([]),[summary,setSummary]=useState<any>({}),[scoring,setScoring]=useState(""),[loading,setLoading]=useState(true),[error,setError]=useState("");
 const [query,setQuery]=useState("");
 const load=useCallback(async(silent=false)=>{if(!silent)setLoading(true);setError("");try{const r=await fetch("/api/performance",{cache:"no-store"}),d=await r.json();if(!r.ok)throw new Error(d.message||"دریافت رتبه‌بندی ناموفق بود.");setRankings(d.rankings??[]);setSummary(d.summary??{});setScoring(d.scoring??"");}catch(e:any){setError(e.message||"خطا در دریافت اطلاعات.");}finally{if(!silent)setLoading(false);}},[]);
 useEffect(()=>{load();const timer=window.setInterval(()=>{if(document.visibilityState==="visible")load(true);},30000);const refreshOnVisible=()=>{if(document.visibilityState==="visible")load(true);};document.addEventListener("visibilitychange",refreshOnVisible);return()=>{window.clearInterval(timer);document.removeEventListener("visibilitychange",refreshOnVisible);};},[load]);
 const filtered=useMemo(()=>rankings.filter(x=>x.name.toLowerCase().includes(query.trim().toLowerCase())),[rankings,query]);
 const top=rankings[0];
 return <AppShell><main className="shell unified-page performance-page">
  <div className="topbar"><div><span className="eyebrow">PERFORMANCE INTELLIGENCE</span><h1>ارزیابی و رتبه‌بندی عملکرد</h1><p>رتبه‌بندی حوزه‌ها فقط بر اساس میزان تحقق مأموریت‌های دارای سهمیه</p></div><button className="button" onClick={()=>load()} disabled={loading}>{loading?"در حال بروزرسانی…":"بروزرسانی آمار"}</button></div>
  {error&&<div className="error" role="alert">{error}</div>}
  <div className="performance-kpis"><article><small>حوزه‌های ارزیابی‌شده</small><strong>{fa(summary.areas??0)}</strong></article><article><small>کل مأموریت‌ها (فعال و پایان‌یافته)</small><strong>{fa(summary.missions??0)}</strong></article><article><small>میانگین امتیاز حوزه‌ها</small><strong>{fa(summary.average??0)}٪</strong></article><article className="top-performer"><small>رتبه اول فعلی</small><strong>{top?.name??"—"}</strong><span>{top?fa(top.score)+"٪":"داده‌ای موجود نیست"}</span></article></div>
  <section className="panel performance-ranking"><div className="panel-title"><div><span className="panel-eyebrow">LIVE LEADERBOARD</span><h2>جدول رتبه‌بندی حوزه‌ها</h2></div><span className="kpi-inline">{fa(filtered.length)} حوزه</span></div>
   <div className="performance-toolbar"><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="جست‌وجوی نام حوزه…"/><span>امتیاز از ۱۰۰</span></div>
   {loading?<div className="empty-state">در حال محاسبه امتیازها…</div>:filtered.length===0?<div className="empty-state">حوزه‌ای برای نمایش پیدا نشد.</div>:<div className="performance-table-wrap"><table className="performance-table"><thead><tr><th>رتبه</th><th>حوزه</th><th>امتیاز حوزه</th><th>مأموریت‌های دارای سهمیه</th><th>گزارش‌ها (مستقل از امتیاز)</th></tr></thead><tbody>{filtered.map(a=><tr key={a.id}><td><span className={"performance-rank rank-"+(rankings.indexOf(a)+1)}>{fa(rankings.indexOf(a)+1)}</span></td><td><b>{a.name}</b></td><td><strong className="performance-score">{fa(a.score)}٪</strong><div className="performance-meter"><i style={{width:Math.min(100,a.score)+"%"}}/></div></td><td>{fa(a.missionsCompleted)} از {fa(a.missionCount)} <small>{a.unallocatedMissions? " · "+fa(a.unallocatedMissions)+" بدون سهمیه":""}</small></td><td>{fa(a.reportCount)} <small>· تأیید {fa(a.approved)} · در انتظار {fa(a.pending)}</small></td></tr>)}</tbody></table></div>}
  </section>
  <section className="panel performance-method"><h2>روش محاسبه امتیاز</h2><p>{scoring}</p><small>امتیاز نهایی هر حوزه از ۱۰۰ محاسبه می‌شود و تعداد یا وضعیت گزارش‌ها هیچ اثری بر رتبه آن ندارد.</small></section>
 </main></AppShell>;
}
