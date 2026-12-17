"use client";
import AppShell from "@/app/components/AppShell";
import {useCallback,useEffect,useMemo,useState} from "react";
import type {FormEvent} from "react";

type Area={id:string;name:string};
type Media={id:string;area_id:string;area_name:string;media_name:string;media_url:string;platform:string;platform_name:string;member_count:number;creator_name:string;created_at:string;updated_at:string};
const platforms=[["instagram","اینستاگرام"],["telegram","تلگرام"],["whatsapp","واتساپ"],["eitaa","ایتا"],["rubika","روبیکا"],["bale","بله"],["aparat","آپارات"],["website","وب‌سایت"],["other","سایر"]];
const blank={area_id:"",media_name:"",media_url:"",platform:"instagram",member_count:"0"};
const fa=(n:number)=>Number(n||0).toLocaleString("fa-IR");
export default function NeighborhoodMediaPage(){
 const [areas,setAreas]=useState<Area[]>([]);
 const [items,setItems]=useState<Media[]>([]);
 const [form,setForm]=useState(blank);
 const [editing,setEditing]=useState<string|null>(null);
 const [canCreate,setCanCreate]=useState(false);
 const [canManage,setCanManage]=useState(false);
 const [canUpdateMembers,setCanUpdateMembers]=useState(false);
 const [loading,setLoading]=useState(true);
 const [saving,setSaving]=useState(false);
 const [error,setError]=useState("");
 const [success,setSuccess]=useState("");
 const [search,setSearch]=useState("");
 const [filterArea,setFilterArea]=useState("all");
 const [filterPlatform,setFilterPlatform]=useState("all");

 const load=useCallback(async()=>{
  setLoading(true);setError("");
  try{
   const r=await fetch("/api/neighborhood-media",{cache:"no-store"});
   const d=await r.json();
   if(!r.ok)throw new Error(d.message||"دریافت اطلاعات انجام نشد.");
   setItems(d.items||[]);setAreas(d.areas||[]);setCanCreate(!!d.can_create);setCanManage(!!d.can_manage);setCanUpdateMembers(!!d.can_update_members);
   setForm(old=>({...old,area_id:old.area_id||(d.areas?.length===1?d.areas[0].id:"")}));
  }catch(e:any){setError(e.message||"خطا در دریافت اطلاعات");}
  finally{setLoading(false);}
 },[]);
 useEffect(()=>{load()},[load]);
 const filtered=useMemo(()=>items.filter(x=>(filterArea==="all"||x.area_id===filterArea)&&(filterPlatform==="all"||x.platform===filterPlatform)&&(!search||[x.media_name,x.area_name,x.platform_name,x.media_url].some(v=>String(v||"").toLocaleLowerCase().includes(search.toLocaleLowerCase())))),[items,filterArea,filterPlatform,search]);
 const totalMembers=filtered.reduce((n,x)=>n+Number(x.member_count||0),0);
 const reset=()=>{setEditing(null);setForm({...blank,area_id:areas.length===1?areas[0].id:""});};
 const save=async(e:FormEvent)=>{
  e.preventDefault();setSaving(true);setError("");setSuccess("");
  try{
   const payload={...form,member_count:Number(form.member_count)};
   const r=await fetch("/api/neighborhood-media",{method:editing?"PATCH":"POST",headers:{"content-type":"application/json"},body:JSON.stringify(editing?{...payload,id:editing}:payload)});
   const d=await r.json();if(!r.ok)throw new Error(d.message||"ذخیره اطلاعات انجام نشد.");
   setSuccess(editing?"اطلاعات رسانه با موفقیت ویرایش شد.":"رسانه محله با موفقیت ثبت شد.");
   reset();await load();
  }catch(e:any){setError(e.message||"خطا در ذخیره اطلاعات");}
  finally{setSaving(false);}
 };
 const edit=(item:Media)=>{setEditing(item.id);setForm({area_id:item.area_id,media_name:item.media_name,media_url:item.media_url,platform:item.platform,member_count:String(item.member_count)});setError("");setSuccess("");window.scrollTo({top:0,behavior:"smooth"});};
 const updateMemberCount=async(item:Media)=>{
  const raw=window.prompt("تعداد به‌روز اعضای رسانه «"+item.media_name+"» را وارد کنید:",String(item.member_count));
  if(raw===null)return;
  const value=Number(raw.trim());
  if(!Number.isSafeInteger(value)||value<0||value>100000000){setError("تعداد اعضا باید عدد صحیح و صفر یا بیشتر باشد.");return;}
  setError("");setSuccess("");
  try{
   const response=await fetch("/api/neighborhood-media",{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({id:item.id,member_count:value,member_count_only:true})});
   const data=await response.json();if(!response.ok)throw new Error(data.message||"به‌روزرسانی انجام نشد.");
   setSuccess("تعداد اعضای رسانه با موفقیت برای ماه جاری تأیید شد.");await load();
  }catch(e:any){setError(e.message||"خطا در به‌روزرسانی تعداد اعضا");}
 };
 const exportPdf=()=>{setPrintMode(true);window.setTimeout(()=>window.print(),120);};
 useEffect(()=>{const done=()=>setPrintMode(false);window.addEventListener("afterprint",done);return()=>window.removeEventListener("afterprint",done)},[]);
 return <AppShell><main className="shell unified-page media-page">
  <div className="topbar media-topbar"><div><span className="eyebrow">پایش و ساماندهی ظرفیت رسانه‌ای محله</span><h1>رسانه محله</h1><p>ثبت و مدیریت رسانه‌های محلی، پلتفرم و تعداد اعضا</p></div><div className="media-head-actions"><button className="button secondary" type="button" onClick={load} disabled={loading}>↻ بروزرسانی</button><button className="button" type="button" onClick={exportPdf} disabled={!filtered.length}>خروجی PDF</button></div></div>
  <div className="media-stats"><div><b>{fa(filtered.length)}</b><span>رسانه در فهرست</span></div><div><b>{fa(totalMembers)}</b><span>مجموع اعضا</span></div><div><b>{fa(new Set(filtered.map(x=>x.area_id)).size)}</b><span>حوزه دارای رسانه</span></div></div>
  {error&&<div className="error media-alert">{error}</div>}{success&&<div className="media-success">{success}</div>}
  {canCreate&&<section className="panel media-form-panel"><div className="media-section-title"><div><span className="eyebrow">{editing?"ویرایش اطلاعات":"فرم ثبت اطلاعات"}</span><h2>{editing?"ویرایش رسانه محله":"ثبت رسانه محله جدید"}</h2></div>{editing&&<button type="button" className="button secondary" onClick={reset}>انصراف از ویرایش</button>}</div>
   <form onSubmit={save} className="media-form">
    <label>حوزه<select required value={form.area_id} onChange={e=>setForm({...form,area_id:e.target.value})}><option value="">انتخاب حوزه</option>{areas.map(a=><option value={a.id} key={a.id}>{a.name}</option>)}</select></label>
    <label>نام رسانه<input required minLength={2} maxLength={160} value={form.media_name} onChange={e=>setForm({...form,media_name:e.target.value})} placeholder="مثلاً رسانه محله امام رضا"/></label>
    <label>پلتفرم<select required value={form.platform} onChange={e=>setForm({...form,platform:e.target.value})}>{platforms.map(([v,l])=><option value={v} key={v}>{l}</option>)}</select></label>
    <label className="media-url-field">لینک رسانه<input required type="url" dir="ltr" value={form.media_url} onChange={e=>setForm({...form,media_url:e.target.value})} placeholder="https://..."/></label>
    <label>تعداد اعضا<input required type="number" min="0" max="100000000" step="1" value={form.member_count} onChange={e=>setForm({...form,member_count:e.target.value})}/></label>
    <div className="media-submit"><button className="button" type="submit" disabled={saving||!form.area_id}>{saving?"در حال ذخیره…":editing?"ذخیره تغییرات":"ثبت رسانه"}</button></div>
   </form>
   {!canManage&&<p className="media-permission-note">دسترسی شما برای ثبت رسانه در حوزه‌های اختصاص‌یافته فعال است. ویرایش اطلاعات ثبت‌شده در اختیار فرمانده گردان، معاونت و مسئول شمسا قرار دارد.</p>}
  </section>}
  <section className="panel media-list-panel"><div className="media-section-title"><div><span className="eyebrow">فهرست ثبت‌شده</span><h2>رسانه‌های محله</h2></div><span className="media-count">{fa(filtered.length)} مورد</span></div>
   <div className="media-filters"><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="جست‌وجو در نام، لینک یا حوزه…"/><select value={filterArea} onChange={e=>setFilterArea(e.target.value)}><option value="all">همه حوزه‌ها</option>{areas.map(a=><option value={a.id} key={a.id}>{a.name}</option>)}</select><select value={filterPlatform} onChange={e=>setFilterPlatform(e.target.value)}><option value="all">همه پلتفرم‌ها</option>{platforms.map(([v,l])=><option value={v} key={v}>{l}</option>)}</select></div>
   {loading?<div className="media-empty">در حال دریافت فهرست رسانه‌ها…</div>:filtered.length===0?<div className="media-empty">رسانه‌ای با این مشخصات ثبت نشده است.</div>:<div className="media-table-wrap"><table className="media-table"><thead><tr><th>ردیف</th><th>نام رسانه</th><th>حوزه</th><th>پلتفرم</th><th>تعداد اعضا</th><th>ثبت‌کننده</th><th>تاریخ ثبت</th><th>لینک</th>{(canManage||canUpdateMembers)&&<th>عملیات</th>}</tr></thead><tbody>{filtered.map((x,i)=><tr key={x.id}><td>{fa(i+1)}</td><td><b>{x.media_name}</b></td><td>{x.area_name}</td><td><span className="media-platform">{x.platform_name}</span></td><td className="media-number">{fa(x.member_count)}</td><td>{x.creator_name||"نامشخص"}</td><td>{new Date(x.created_at).toLocaleDateString("fa-IR")}</td><td><a href={x.media_url} target="_blank" rel="noreferrer">مشاهده رسانه ↗</a></td>{(canManage||canUpdateMembers)&&<td>{canManage&&<button className="button tiny secondary" type="button" onClick={()=>edit(x)}>ویرایش</button>}{canUpdateMembers&&<button className="button tiny secondary" type="button" onClick={()=>updateMemberCount(x)}>بروزرسانی اعضا</button>}</td>}</tr>)}</tbody></table></div>}
  </section>
  <section className="media-print-document"><header><small>سامانه راهبرد شوشتر</small><h1>گزارش جامع رسانه‌های محله</h1><p>فهرست رسانه‌ها، پلتفرم‌ها و ظرفیت اعضا</p><p>تاریخ تهیه: {new Date().toLocaleDateString("fa-IR")}</p></header><div className="media-print-summary"><span>تعداد رسانه‌ها <b>{fa(filtered.length)}</b></span><span>مجموع اعضا <b>{fa(totalMembers)}</b></span><span>حوزه‌های دارای رسانه <b>{fa(new Set(filtered.map(x=>x.area_id)).size)}</b></span></div><table><colgroup><col style={{width:"4%"}}/><col style={{width:"15%"}}/><col style={{width:"14%"}}/><col style={{width:"12%"}}/><col style={{width:"9%"}}/><col style={{width:"8%"}}/><col style={{width:"27%"}}/><col style={{width:"11%"}}/></colgroup><thead><tr><th>ردیف</th><th>نام رسانه</th><th>حوزه</th><th>ثبت‌کننده</th><th>پلتفرم</th><th>تعداد اعضا</th><th>لینک رسانه</th><th>تاریخ ثبت</th></tr></thead><tbody>{filtered.map((x,i)=><tr key={x.id}><td>{fa(i+1)}</td><td className="print-name">{x.media_name}</td><td>{x.area_name}</td><td>{x.creator_name||"نامشخص"}</td><td>{x.platform_name}</td><td className="print-number">{fa(x.member_count)}</td><td className="print-url" dir="ltr">{x.media_url}</td><td>{new Date(x.created_at).toLocaleDateString("fa-IR")}</td></tr>)}</tbody><tfoot><tr><th colSpan={5}>جمع کل اعضا</th><th>{fa(totalMembers)}</th><th colSpan={2}>تعداد رسانه‌ها: {fa(filtered.length)}</th></tr></tfoot></table><footer><span>سامانه راهبرد شوشتر</span><span>گزارش رسانه محله</span></footer></section>
  <style jsx global>{`
   .media-page{direction:rtl}.media-head-actions{display:flex;gap:8px;align-items:center}.media-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:18px 0}.media-stats>div{background:var(--panel,rgba(13,28,48,.72));border:1px solid var(--border,rgba(125,170,210,.18));border-radius:16px;padding:16px;display:flex;flex-direction:column;gap:5px}.media-stats b{font-size:25px;color:var(--text,#e8f1ff)}.media-stats span{font-size:13px;color:var(--muted,#9db0c8)}.media-form-panel,.media-list-panel{margin-top:16px;padding:20px}.media-section-title{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:16px}.media-section-title h2{margin:4px 0 0;font-size:19px}.media-form{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}.media-form label{display:flex;flex-direction:column;gap:7px;font-size:13px;color:var(--muted,#a9bad0)}.media-form input,.media-form select,.media-filters input,.media-filters select{width:100%;min-width:0;border:1px solid var(--border,rgba(125,170,210,.25));background:var(--input,rgba(7,18,33,.8));color:var(--text,#e8f1ff);border-radius:10px;padding:11px 12px;font:inherit;outline:none}.media-form input:focus,.media-form select:focus,.media-filters input:focus,.media-filters select:focus{border-color:#45b8e9;box-shadow:0 0 0 2px rgba(69,184,233,.12)}.media-form select option,.media-filters select option{background:#10233a;color:#fff}.media-submit{display:flex;align-items:end}.media-submit .button{width:100%;min-height:43px}.media-url-field{grid-column:span 2}.media-permission-note{font-size:12px;color:var(--muted,#9db0c8);margin:14px 0 0}.media-filters{display:grid;grid-template-columns:minmax(200px,1fr) 220px 200px;gap:10px;margin-bottom:14px}.media-table-wrap{overflow:auto}.media-table{width:100%;border-collapse:collapse;min-width:760px}.media-table th,.media-table td{padding:12px 10px;border-bottom:1px solid var(--border,rgba(125,170,210,.15));text-align:right;font-size:13px}.media-table th{color:var(--muted,#a9bad0);font-weight:600;white-space:nowrap}.media-table td{color:var(--text,#e8f1ff)}.media-table a{color:#55c6f2;text-decoration:none}.media-platform{display:inline-block;padding:4px 9px;border-radius:20px;background:rgba(48,157,209,.12);color:#65cafa}.media-number,.media-count{font-variant-numeric:tabular-nums}.media-count{font-size:12px;color:var(--muted,#9db0c8)}.media-empty{padding:30px;text-align:center;color:var(--muted,#9db0c8);font-size:14px}.media-success{margin:12px 0;padding:11px 14px;border:1px solid rgba(50,190,130,.3);background:rgba(30,150,100,.1);color:#65d9a6;border-radius:10px}.media-alert{margin:12px 0}.button.tiny{padding:6px 10px;font-size:12px}.media-print-document{display:none}
   @media(max-width:850px){.media-form{grid-template-columns:repeat(2,minmax(0,1fr))}.media-filters{grid-template-columns:1fr 1fr}.media-filters input{grid-column:span 2}.media-url-field{grid-column:span 2}}
   @media(max-width:560px){.media-stats{gap:7px}.media-stats>div{padding:12px 9px}.media-stats b{font-size:20px}.media-stats span{font-size:11px}.media-topbar{align-items:flex-start;gap:10px;flex-direction:column}.media-head-actions{width:100%}.media-head-actions .button{flex:1}.media-form{grid-template-columns:1fr}.media-url-field{grid-column:auto}.media-submit{grid-column:auto}.media-filters{grid-template-columns:1fr}.media-filters input{grid-column:auto}.media-form-panel,.media-list-panel{padding:14px}}
   
@media print{
 @page{size:A4 landscape;margin:8mm}
 html,body{height:auto!important;min-height:0!important;margin:0!important;padding:0!important;overflow:visible!important;background:#fff!important}
 body{position:static!important;background:#fff!important;color:#111!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}
 body *{visibility:hidden!important}
 .media-print-document,.media-print-document *{visibility:visible!important}
 .media-print-document{display:block!important;position:static!important;inset:auto!important;width:100%!important;max-width:none!important;height:auto!important;min-height:0!important;margin:0!important;padding:0!important;background:#fff!important;color:#111!important;direction:rtl;font-family:Tahoma,Arial,sans-serif;break-before:auto!important;page-break-before:auto!important;break-after:auto!important;page-break-after:auto!important}
 .media-print-document header{text-align:center;border-bottom:2px solid #30464b;padding:0 0 7px;margin:0 0 8px;background:#fff!important}
 .media-print-document header small,.media-print-document header p{font-size:8px;color:#333!important;margin:3px 0}
 .media-print-document header h1{font-size:14px;margin:4px 0;color:#222!important}
 .media-print-summary{display:flex;justify-content:space-between;gap:8px;margin:6px 0 8px;padding:7px 10px;background:#eaf0f5!important;border:1px solid #c5d0d8;color:#222!important;font-size:9px}
 .media-print-summary b{color:#111!important;font-size:10px}
 .media-print-document table{width:100%;border-collapse:collapse;table-layout:fixed;background:#fff!important}
 .media-print-document thead{display:table-header-group}
 .media-print-document tfoot{display:table-row-group}
 .media-print-document th,.media-print-document td{border:1px solid #aeb9c1;padding:5px 4px;text-align:right;font-size:8px;line-height:1.35;color:#111!important;overflow-wrap:anywhere;vertical-align:middle;background:#fff!important}
 .media-print-document thead th{font-weight:bold;background:#e3ebf2!important;color:#222!important}.media-print-document tbody tr:nth-child(even) td{background:#f2f6f9!important}.media-print-document tbody tr:nth-child(odd) td{background:#fff!important}
 .media-print-document tr{break-inside:avoid;page-break-inside:avoid}
 .media-print-document .print-name{font-weight:bold}
 .media-print-document .print-number{text-align:center;font-weight:bold}
 .media-print-document .print-url{font-size:7px;text-align:left;word-break:break-all}
 .media-print-document tfoot th{background:#e3ebf2!important;color:#111!important}
 .media-print-document footer{display:flex;justify-content:space-between;margin-top:5px;padding-top:4px;border-top:1px solid #aaa;color:#222!important;font-size:8px;background:#fff!important}
}
`}</style>
 </main></AppShell>
}
