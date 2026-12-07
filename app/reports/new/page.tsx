"use client";
import AppShell from "@/app/components/AppShell";
import {FormEvent,useEffect,useMemo,useState} from "react";
import {useRouter} from "next/navigation";

type Group={id:string;name:string};
type Category={id:string;name:string;group_id:string;is_active:boolean};

export default function NewReport(){
  const router=useRouter();
  const[areas,setAreas]=useState<any[]>([]);
  const[groups,setGroups]=useState<Group[]>([]);
  const[cats,setCats]=useState<Category[]>([]);
  const[title,setTitle]=useState("");
  const[body,setBody]=useState("");
  const[area,setArea]=useState("");
  const[group,setGroup]=useState("");
  const[category,setCategory]=useState("");
  const[files,setFiles]=useState<File[]>([]);
  const[error,setError]=useState("");
  const[loading,setLoading]=useState(false);
  const[createdReportId,setCreatedReportId]=useState("");
  const[sentFileKeys,setSentFileKeys]=useState<string[]>([]);

  useEffect(()=>{
    Promise.all([fetch("/api/areas").then(r=>r.json()),fetch("/api/categories").then(r=>r.json())])
      .then(([a,c])=>{
        setAreas(a.areas??[]);
        setGroups(c.groups??[]);
        setCats(c.categories??[]);
        if(c.groups?.[0])setGroup(c.groups[0].id);
      });
  },[]);

  const filteredCats=useMemo(()=>cats.filter(x=>x.group_id===group&&x.is_active),[cats,group]);

  useEffect(()=>{
    if(!filteredCats.some(x=>x.id===category))setCategory(filteredCats[0]?.id??"");
  },[group,filteredCats,category]);

  const fileKey=(file:File)=>[file.name,file.size,file.lastModified].join(":");

  async function submit(e:FormEvent){
    e.preventDefault();
    if(files.some(f=>f.size>20*1024*1024)){setError("حجم هر مستند نباید بیشتر از ۲۰ مگابایت باشد.");return;}
    if(files.length>5){setError("حداکثر ۵ مستند مجاز است.");return;}
    setLoading(true);setError("");
    try{
      let reportId=createdReportId;
      if(!reportId){
        const r=await fetch("/api/reports",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({title,body,area_id:area,category_id:category})});
        const d=await r.json().catch(()=>({message:"پاسخ سرور قابل خواندن نیست."}));
        if(!r.ok)throw new Error(d.message??"ثبت گزارش انجام نشد.");
        reportId=String(d.id);
        setCreatedReportId(reportId);
      }
      for(const file of files){
        if(sentFileKeys.includes(fileKey(file)))continue;
        const f=new FormData();f.append("file",file);f.append("kind","report");f.append("report_id",reportId);
        let up:Response;
        try{up=await fetch("/api/upload",{method:"POST",body:f});}
        catch{throw new Error("متن گزارش ثبت شد، اما ارتباط هنگام ارسال مستند قطع شد. فایل‌ها در سایت ذخیره نشده‌اند؛ برای تلاش مجدد دوباره دکمه ارسال را بزنید.");}
        const ud=await up.json().catch(()=>({message:"پاسخ ارسال مستند قابل خواندن نیست."}));
        if(!up.ok)throw new Error("متن گزارش ثبت شد، اما ارسال مستند «"+file.name+"» ناموفق بود: "+(ud.message??"خطای ارسال"));
        setSentFileKeys(previous=>[...previous,fileKey(file)]);
      }
      router.push("/reports");
    }catch(err:any){setError(err?.message||"خطا در ثبت گزارش یا ارسال مستندات.");}
    finally{setLoading(false);}
  }

    return <AppShell><main className="shell unified-page">
    <div className="topbar"><div><span className="eyebrow">راهبرد شوشتر · ثبت عملیاتی</span><h1>ثبت گزارش جدید</h1><p>ابتدا بخش اصلی، سپس زیرمجموعه گزارش را انتخاب کنید.</p></div></div>
    <form className="form-panel neon-form" onSubmit={submit}>
      <div className="form-step"><span>۰۱</span><div><b>انتخاب بخش</b><small>گزارش متعلق به کدام بخش است؟</small></div></div>
      <label>بخش اصلی
        <select value={group} onChange={e=>setGroup(e.target.value)} required>
          <option value="">انتخاب بخش</option>{groups.map(g=><option value={g.id} key={g.id}>{g.name}</option>)}
        </select>
      </label>
      <label>زیرمجموعه
        <select value={category} onChange={e=>setCategory(e.target.value)} disabled={!group||!filteredCats.length} required>
          <option value="">ابتدا بخش را انتخاب کنید</option>{filteredCats.map(c=><option value={c.id} key={c.id}>{c.name}</option>)}
        </select>
      </label>
      <div className="form-step"><span>۰۲</span><div><b>حوزه گزارش</b><small>گزارش مربوط به کدام حوزه است؟</small></div></div>
      <label>حوزه
        <select value={area} onChange={e=>setArea(e.target.value)} required>
          <option value="">انتخاب حوزه</option>{areas.map(a=><option value={a.id} key={a.id}>{a.name}</option>)}
        </select>
      </label>
      <div className="form-step"><span>۰۳</span><div><b>محتوای گزارش</b><small>اطلاعات گزارش را کامل وارد کنید.</small></div></div>
      <label>عنوان گزارش<input value={title} onChange={e=>setTitle(e.target.value)} required/></label>
      <label>متن گزارش<textarea value={body} onChange={e=>setBody(e.target.value)} rows={10} required/></label>
      <label>ارسال مستندات به تلگرام<input type="file" multiple accept="image/jpeg,image/png,image/webp,application/pdf,text/plain,.doc,.docx,.xls,.xlsx" onChange={e=>setFiles(Array.from(e.target.files??[]).slice(0,5))}/><small>حداکثر ۵ مستند؛ هرکدام حداکثر ۲۰ مگابایت. مستندات مستقیم به تاپیک تلگرام بخش مربوط ارسال می‌شوند و در سایت ذخیره نخواهند شد.</small></label>
      {files.length>0&&<div className="selected-files">{files.map((f,i)=><div key={i}>{f.name} <span>{(f.size/1024/1024).toFixed(1)} MB</span></div>)}</div>}
      {error&&<div className="error">{error}</div>}
      <button className="button neon-button" disabled={loading}>{loading?"در حال ثبت گزارش و ارسال مستندات به تلگرام…":createdReportId?"تلاش مجدد برای ارسال مستندات":"ارسال گزارش"}</button>
    </form>
  </main></AppShell>
}