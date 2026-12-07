import Link from "next/link";
import { createClient } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { getCurrentContext } from "@/lib/auth";
import AppShell from "@/app/components/AppShell";
import DailyMessage from "./DailyMessage";

type MissionRow = { id:string; title:string; unit:string; quota:number; actual:number; percent:number; areas:number };
type AreaRow = { id:string; name:string; percent:number; missionCount:number };

export default async function Dashboard() {
  const ctx = await getCurrentContext();
  if (!ctx) redirect("/login");
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const role = ctx.profile.role;
  const senior = ["main_admin","deputy","battalion_commander"].includes(role);
  const sectionScoped = (ctx.responsibleGroupIds ?? []).length > 0 && !senior;
  let areaIds: string[] | null = null;
  let categoryIds: string[] = [];
  if (role === "area_manager" || role === "area_force") areaIds = ctx.areaIds ?? [];
  if (role === "battalion_commander") {
    const { data: assignment } = await db.from("battalion_commander_assignments").select("battalion_id").eq("user_id", ctx.user.id).maybeSingle();
    if (assignment?.battalion_id) {
      const { data: mappedAreas } = await db.from("battalion_areas").select("area_id").eq("battalion_id", assignment.battalion_id);
      areaIds = (mappedAreas ?? []).map((item: any) => item.area_id);
    } else {
      areaIds = [];
    }
  }
  if (sectionScoped) {
    const { data } = await db.from("categories").select("id").in("group_id",ctx.responsibleGroupIds).eq("is_active",true);
    categoryIds = (data ?? []).map((x:any)=>x.id);
  }
  const [{data:missions,error:missionError},{data:areas,error:areaError}] = await Promise.all([
    db.from("missions").select("id,title,unit,group_id,is_active,category_groups(name)").order("created_at",{ascending:false}),
    db.from("areas").select("id,name").eq("is_active",true).order("name")
  ]);
  if (missionError || areaError) throw new Error("دریافت اطلاعات مأموریت‌ها ناموفق بود.");
  const visibleAreas = (areas ?? []).filter((a:any)=>!areaIds || areaIds.includes(a.id));
  const visibleMissions = (missions ?? []).filter((m:any)=>!sectionScoped || categoryIds.includes(m.group_id));
  const activeMissionCount = visibleMissions.filter((m:any)=>m.is_active).length;
  const missionIds = visibleMissions.map((m:any)=>m.id);
  const visibleAreaIds = visibleAreas.map((a:any)=>a.id);
  const [quotaRes,scoreRes] = await Promise.all([
    missionIds.length && visibleAreaIds.length ? db.from("mission_area_quotas").select("mission_id,area_id,quota_value").in("mission_id",missionIds).in("area_id",visibleAreaIds) : Promise.resolve({data:[],error:null} as any),
    missionIds.length && visibleAreaIds.length ? db.from("mission_scores").select("mission_id,area_id,actual_value,updated_at").in("mission_id",missionIds).in("area_id",visibleAreaIds) : Promise.resolve({data:[],error:null} as any)
  ]);
  if (quotaRes.error || scoreRes.error) throw new Error("دریافت عملکرد مأموریت‌ها ناموفق بود.");
  const quotas=quotaRes.data??[],scores=scoreRes.data??[];
  const missionRows:MissionRow[]=visibleMissions.map((m:any)=>{
    const qs=quotas.filter((q:any)=>q.mission_id===m.id), ss=scores.filter((s:any)=>s.mission_id===m.id);
    const quota=qs.reduce((n:number,q:any)=>n+Math.max(0,Number(q.quota_value)||0),0);
    const actual=ss.reduce((n:number,s:any)=>n+Math.max(0,Number(s.actual_value)||0),0);
    return {id:m.id,title:m.title,unit:m.unit||"عدد",quota,actual,percent:quota>0?Math.min(100,actual/quota*100):0,areas:qs.filter((q:any)=>Number(q.quota_value)>0).length};
  });
  const allAreaRows:AreaRow[]=visibleAreas.map((a:any)=>{
    const rows=visibleMissions.map((m:any)=>{
      const q=quotas.find((x:any)=>x.mission_id===m.id&&x.area_id===a.id);
      const s=scores.find((x:any)=>x.mission_id===m.id&&x.area_id===a.id);
      const quota=Number(q?.quota_value)||0;
      return quota>0?Math.min(100,Math.max(0,(Number(s?.actual_value)||0)/quota*100)):null;
    }).filter((v:number|null):v is number=>v!==null);
    return {id:a.id,name:a.name,percent:rows.length?rows.reduce((n,v)=>n+v,0)/rows.length:0,missionCount:rows.length};
  }).sort((a,b)=>b.percent-a.percent);
  const areaRows=allAreaRows.filter(a=>a.missionCount>0);
  const allocated=missionRows.filter(m=>m.quota>0);
  // Average only the areas visible to this role: 10 for senior admins, 8 or 2 for battalion commanders.
  const average=allAreaRows.length?allAreaRows.reduce((n,a)=>n+a.percent,0)/allAreaRows.length:0;
  const recentScores=[...scores].sort((a:any,b:any)=>String(b.updated_at).localeCompare(String(a.updated_at))).slice(0,6);
  const scoreMissionMap=new Map(visibleMissions.map((m:any)=>[m.id,m.title]));
  const now=new Date();
  const isSenior=["main_admin","deputy","battalion_commander"].includes(role);
  const canManageAreas=["main_admin","deputy","battalion_commander","area_manager"].includes(role);
  const shortcuts=[
    {href:"/session",icon:"◎",title:"مأموریت‌ها",detail:"ثبت و پیگیری عملکرد مأموریت‌ها"},
    {href:"/reports/new",icon:"＋",title:"ثبت گزارش جدید",detail:"ارسال گزارش متنی و مستندات"},
    {href:"/reports/mine",icon:"▤",title:"گزارش‌های من",detail:"پیگیری گزارش‌های ثبت‌شده"},
    {href:"/messages",icon:"✉",title:"صندوق نامه‌ها",detail:"مشاهده و ارسال نامه"},
    ...(isSenior?[{href:"/users",icon:"♟",title:"مدیریت کاربران",detail:"افزودن و مدیریت کاربران"}]:[]),
    ...(canManageAreas?[{href:"/areas",icon:"⌖",title:"مدیریت حوزه‌ها",detail:"تعریف و ویرایش حوزه‌ها"}]:[]),
    ...(isSenior?[{href:"/categories",icon:"▦",title:"دسته‌بندی‌ها",detail:"مدیریت گروه‌ها و دسته‌بندی‌ها"},{href:"/settings",icon:"⚙",title:"تنظیمات سیستم",detail:"پیکربندی سامانه"}]:[])
  ];
  return <AppShell><main className="content">
    <section className="welcome welcome-pro"><div>
      <div className="welcome-kicker"><span className="online-dot"/>سامانه عملیاتی فعال</div>
      <h1>سامانه راهبرد شوشتر</h1><p>مرکز یکپارچه مدیریت، فرماندهی و پایش عملکرد مأموریت‌ها</p>
      <div className="welcome-motto"><span>✦</span> هم‌افزایی، مسئولیت‌پذیری و خدمت هوشمندانه <span>✦</span></div>
      <div className="welcome-meta"><span>امروز {now.toLocaleDateString("fa-IR",{weekday:"long",day:"numeric",month:"long"})}</span><span>آخرین به‌روزرسانی: اکنون</span></div>
    </div><div className="welcome-orbit"><div><strong>{activeMissionCount.toLocaleString("fa-IR")}</strong><small>مأموریت فعال</small></div></div></section>
    <DailyMessage canEdit={["main_admin","deputy","battalion_commander"].includes(role)}/>
    {["main_admin","deputy","battalion_commander","area_manager","area_force"].includes(role)&&<section className="panel command-entry-panel"><div className="panel-title"><div><span className="panel-eyebrow">COMMAND CENTER</span><h2>داشبورد فرماندهی</h2><small>مشاهده امتیاز و میزان تحقق مأموریت‌های حوزه‌ها</small></div><Link className="button neon-button" href="/dashboard/command">ورود به داشبورد ←</Link></div></section>}
    <section className="stats">
      <Stat label="مأموریت‌های فعال" value={activeMissionCount} tone="blue" note="مأموریت‌های فعال؛ سوابق مأموریت‌های پایان‌یافته در تحلیل باقی می‌ماند"/>
      <Stat label="مأموریت‌های دارای سهمیه" value={allocated.length} tone="cyan" note="دارای سهمیه تخصیص‌یافته"/>
      <Stat label="میانگین تحقق مأموریت‌ها" value={Math.round(average)} suffix="٪" tone="green" note="بر اساس مأموریت‌های دارای سهمیه"/>
      <Stat label="حوزه‌های دارای عملکرد" value={areaRows.length} tone="violet" note="دارای سهمیه و امتیاز مأموریت"/>
    </section>
    <section className="dashboard-grid dashboard-grid-pro">
      <section className="panel wide"><div className="panel-title"><div><span className="panel-eyebrow">MISSION PROGRESS</span><h2>میزان تحقق مأموریت‌ها</h2><small>درصد تحقق هر مأموریت بر اساس مجموع سهمیه حوزه‌های قابل مشاهده</small></div><Link href="/analytics">تحلیل کامل ←</Link></div>
        <div className="area-ranking">{missionRows.filter(m=>m.quota>0).slice(0,8).map((m,i)=><div className="area-rank" key={m.id}><b className="rank-number">{String(i+1).padStart(2,"0")}</b><div className="area-rank-main"><div><strong>{m.title}</strong><small>{m.actual.toLocaleString("fa-IR")} از {m.quota.toLocaleString("fa-IR")} {m.unit}</small></div><b>{Math.round(m.percent).toLocaleString("fa-IR")}٪</b></div><div className="area-bar"><i style={{width:m.percent+"%"}}/></div></div>)}{allocated.length===0&&<div className="empty-state">هنوز برای مأموریت‌ها سهمیه‌ای تخصیص داده نشده است.</div>}</div>
      </section>
      <section className="panel"><div className="panel-title"><div><span className="panel-eyebrow">AREA PERFORMANCE</span><h2>عملکرد حوزه‌ها</h2></div></div>
        <div className="area-ranking">{areaRows.slice(0,6).map((a,i)=><div className="area-rank" key={a.id}><b className="rank-number">{String(i+1).padStart(2,"0")}</b><div className="area-rank-main"><div><strong>{a.name}</strong><small>{a.missionCount.toLocaleString("fa-IR")} مأموریت دارای سهمیه</small></div><b>{Math.round(a.percent).toLocaleString("fa-IR")}٪</b></div><div className="area-bar"><i style={{width:a.percent+"%"}}/></div></div>)}{areaRows.length===0&&<div className="empty-state">داده‌ای برای عملکرد حوزه‌ها وجود ندارد.</div>}</div>
      </section>
      <section className="panel wide"><div className="panel-title"><div><span className="panel-eyebrow">RECENT MISSION UPDATES</span><h2>آخرین ثبت عملکرد مأموریت‌ها</h2></div><Link href="/session">مشاهده مأموریت‌ها ←</Link></div>
        <div className="recent-table">{recentScores.map((s:any)=><div className="recent-row" key={s.mission_id+":"+s.area_id}><span className="status approved">ثبت‌شده</span><div><b>{scoreMissionMap.get(s.mission_id)??"مأموریت"}</b><small>{visibleAreas.find((a:any)=>a.id===s.area_id)?.name??"—"} · مقدار تحقق: {Number(s.actual_value||0).toLocaleString("fa-IR")}</small></div><time>{new Date(s.updated_at).toLocaleDateString("fa-IR",{day:"numeric",month:"short"})}</time></div>)}{recentScores.length===0&&<div className="empty-state">هنوز عملکردی برای مأموریت‌ها ثبت نشده است.</div>}</div>
      </section>
    </section>
    <section className="quick-actions dashboard-shortcuts" aria-label="دسترسی‌های سریع">{shortcuts.map(item=><Link href={item.href} key={item.href}><span>{item.icon}</span><div><b>{item.title}</b><small>{item.detail}</small></div><i>←</i></Link>)}</section>
  </main></AppShell>;
}
function Stat({label,value,tone,note,suffix=""}:{label:string;value:number;tone:string;note:string;suffix?:string}){return <article className={"stat-card "+tone}><span>{label}</span><strong>{value.toLocaleString("fa-IR")}{suffix}</strong><small>{note}</small></article>}
