"use client";
import AppShell from "@/app/components/AppShell";
import {FormEvent,useEffect,useMemo,useState} from "react";

type Group={id:string;name:string};
type Category={id:string;name:string;group_id:string;is_active:boolean};

export default function StaffReports(){
  const [groups,setGroups]=useState<Group[]>([]);
  const [categories,setCategories]=useState<Category[]>([]);
  const [group,setGroup]=useState("");
  const [category,setCategory]=useState("");
  const [title,setTitle]=useState("");
  const [body,setBody]=useState("");
  const [files,setFiles]=useState<File[]>([]);
  const [reports,setReports]=useState<any[]>([]);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [loading,setLoading]=useState(false);\n  const [deleting,setDeleting]=useState("");
  const filtered=useMemo(()=>categories.filter(c=>c.group_id===group&&c.is_active),[categories,group]);

  async function load(){
    const [catRes,reportRes]=await Promise.all([fetch("/api/categories",{cache:"no-store"}),fetch("/api/staff-reports",{cache:"no-store"})]);
    const [catData,reportData]=await Promise.all([catRes.json(),reportRes.json()]);
    if(!catRes.ok)throw new Error(catData.message||"دریافت دسته‌بندی‌ها ناموفق بود.");
    if(!reportRes.ok)throw new Error(reportData.message||"دریافت سوابق گزارش ستاد ناموفق بود.");
    setGroups(catData.groups??[]);setCategories(catData.categories??[]);setReports(reportData.reports??[]);
    if(catData.groups?.[0])setGroup((old:string)=>old||catData.groups[0].id);
  }
  useEffect(()=>{load().catch(e=>setError(e.message||"خطا در دریافت اطلاعات."));},[]);
  useEffect(()=>{if(!filtered.some(c=>c.id===category))setCategory(filtered[0]?.id??"");},[filtered,category]);

  async function deleteReport(id:string){
    if(!window.confirm("این گزارش از فهرست گزارش‌های ستاد شما حذف شود؟"))return;
    setError("");setNotice("");setDeleting(id);
    try{
      const response=await fetch("/api/staff-reports",{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({id})});
      const data=await response.json();
      if(!response.ok)throw new Error(data.message||"حذف گزارش انجام نشد.");
      setReports(old=>old.filter(r=>r.id!==id));
      setNotice("گزارش از فهرست گزارش‌های شما حذف شد.");
    }catch(e:any){setError(e.message||"حذف گزارش انجام نشد.");}
    finally{setDeleting("");}
  }

  async function submit(e:FormEvent){
    e.preventDefault();setError("");setNotice("");
    if(files.length>5){setError("حداکثر ۵ مستند مجاز است.");return;}
    if(files.some(f=>f.size>20*1024*1024)){setError("حجم هر مستند نباید بیشتر از ۲۰ مگابایت باشد.");return;}
    setLoading(true);
    try{
      const response=await fetch("/api/staff-reports",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({title,body,category_id:category})});
      const data=await response.json();if(!response.ok)throw new Error(data.message||"ثبت گزارش ستاد ناموفق بود.");
      const reportId=String(data.id);
      const failures:string[]=[];
      for(const file of files){
        const form=new FormData();form.append("file",file);form.append("report_id",reportId);
        const upload=await fetch("/api/staff-reports/upload",{method:"POST",body:form});
        const result=await upload.json().catch(()=>({message:"پاسخ ارسال فایل قابل خواندن نیست."}));
        if(!upload.ok)failures.push(file.name+": "+(result.message||"خطای ارسال"));
      }
      setTitle("");setBody("");setFiles([]);await load();
      setNotice((data.telegram_sent?"متن گزارش به تلگرام ارسال شد.":"گزارش در سایت ثبت شد، اما ارسال متن به تلگرام موفق نبود (کد: "+data.telegram_reason+").")+(failures.length?" خطا در ارسال مستندات: "+failures.join(" | "):files.length?" مستندات نیز به تلگرام ارسال شدند.":""));
    }catch(e:any){setError(e.message||"ثبت گزارش ستاد انجام نشد.");}
    finally{setLoading(false);}
  }

  return <AppShell><main className="shell unified-page">
    <div className="topbar"><div><span className="eyebrow">راهبرد شوشتر · ثبت سازمانی</span><h1>گزارش ستاد</h1><p>گزارش‌ها بدون انتخاب حوزه و با محل ثبت خودکار «ستاد» ثبت می‌شوند.</p></div></div>
    {error&&<div className="error" role="alert">{error}</div>}{notice&&<div className="notice" role="status">{notice}</div>}
    <form className="form-panel neon-form" onSubmit={submit}>
      <div className="form-step"><span>۰۱</span><div><b>دسته‌بندی گزارش</b><small>بخش و موضوع گزارش را انتخاب کنید.</small></div></div>
      <label>بخش اصلی<select value={group} onChange={e=>setGroup(e.target.value)} required><option value="">انتخاب بخش</option>{groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select></label>
      <label>زیرمجموعه<select value={category} onChange={e=>setCategory(e.target.value)} disabled={!group||!filtered.length} required><option value="">انتخاب موضوع</option>{filtered.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <div className="form-step"><span>۰۲</span><div><b>محتوای گزارش</b><small>محل ثبت: ستاد (خودکار)</small></div></div>
      <label>عنوان گزارش<input value={title} onChange={e=>setTitle(e.target.value)} required maxLength={300}/></label>
      <label>متن گزارش<textarea value={body} onChange={e=>setBody(e.target.value)} rows={10} required/></label>
      <label>ارسال مستندات به تلگرام<input type="file" multiple accept="image/jpeg,image/png,image/webp,application/pdf,text/plain,.doc,.docx,.xls,.xlsx" onChange={e=>setFiles(Array.from(e.target.files??[]).slice(0,5))}/><small>حداکثر ۵ مستند؛ هرکدام حداکثر ۲۰ مگابایت. مستندات مستقیماً به تاپیک تلگرام ارسال می‌شوند و در سایت ذخیره نمی‌شوند.</small></label>
      {files.length>0&&<div className="selected-files">{files.map((f,i)=><div key={i}>{f.name} <span>{(f.size/1024/1024).toFixed(1)} MB</span></div>)}</div>}
      <button className="button neon-button" disabled={loading||!category}>{loading?"در حال ثبت و ارسال…":"ارسال گزارش ستاد"}</button>
    </form>
    <section className="panel" style={{marginTop:22}}><h2>مشاهده گزارش‌های من</h2><p>فهرست گزارش‌هایی که با حساب کاربری شما در بخش ستاد ثبت شده‌اند.</p>
      {reports.length===0?<p>هنوز گزارشی ثبت نکرده‌اید.</p>:<div className="report-table">{reports.map(r=><article className="report-card" key={r.id}><div><h3>{r.title}</h3><p>{(r.body||"").slice(0,220)}{(r.body||"").length>220?"…":""}</p><small>ستاد · {r.categories?.category_groups?.name??"—"} · {r.categories?.name??"—"} · {new Date(r.created_at).toLocaleDateString("fa-IR")}</small></div><div className="report-actions"><span className={"status "+r.status}>{r.status==="approved"?"تأیید شده":r.status==="rejected"?"رد شده":"در انتظار بررسی"}</span><button type="button" className="button danger-button" disabled={deleting===r.id} onClick={()=>deleteReport(r.id)}>{deleting===r.id?"در حال حذف…":"حذف گزارش"}</button></div></article>)}</div>}
    </section>
  </main></AppShell>;
}
