"use client";
import AppShell from "@/app/components/AppShell";
import {useEffect,useState} from "react";
import {useRouter} from "next/navigation";
export default function BattalionPostsViewer(){
 const router=useRouter(); const [posts,setPosts]=useState<any[]>([]),[tab,setTab]=useState("brothers"),[loading,setLoading]=useState(true),[error,setError]=useState(""),[zoom,setZoom]=useState("");
 async function load(){setLoading(true);setError("");try{const r=await fetch("/api/battalion-posts",{cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.message||"دریافت گزارش‌ها ناموفق بود");setPosts(Array.isArray(d.posts)?d.posts:[]);}catch(e:any){setError(e.message||"خطا در دریافت گزارش‌ها");}finally{setLoading(false);}}
 useEffect(()=>{load();},[]);
 const filtered=posts.filter(p=>p.battalion_id===tab);
 const btn={padding:"11px 16px",borderRadius:12,border:"1px solid #38bdf8",background:"#075985",color:"#fff",fontFamily:"inherit",fontWeight:800,cursor:"pointer"};
 return <AppShell><main style={{maxWidth:1200,margin:"0 auto",padding:"clamp(12px,3vw,28px)"}}><section className="panel" style={{padding:"clamp(14px,3vw,26px)",borderRadius:20}}>
 <button onClick={()=>router.push("/battalion-posts")} style={{...btn,background:"#334155",borderColor:"#64748b"}}>← بازگشت</button>
 <h1 style={{fontSize:"clamp(23px,4vw,34px)"}}>مشاهده گزارش‌های گردان‌های ناحیه</h1>
 <div style={{display:"flex",gap:10,flexWrap:"wrap",margin:"18px 0"}}><button onClick={()=>setTab("brothers")} style={{...btn,background:tab==="brothers"?"#075985":"#102c46"}}>گردان برادر</button><button onClick={()=>setTab("sisters")} style={{...btn,background:tab==="sisters"?"#075985":"#102c46"}}>گردان خواهر</button><button onClick={load} disabled={loading} style={{...btn,background:"#334155"}}>↻ تازه‌سازی</button></div>
 {error&&<p style={{color:"#f87171"}}>{error}</p>}
 {loading?<p>در حال دریافت گزارش‌ها…</p>:filtered.length===0?<p className="empty-state">هنوز گزارشی ثبت نشده است.</p>:<div className="grid">{filtered.map(p=><article className="panel card" key={p.id}>{p.image_url&&<img src={p.image_url} alt={p.title||"تصویر گزارش"} onClick={()=>setZoom(p.image_url)} /> }<h3>{p.title}</h3><p style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{p.body}</p><small>{p.created_at?new Date(p.created_at).toLocaleDateString("fa-IR"):""}</small></article>)}</div>}
 {zoom&&<div onClick={()=>setZoom("")} style={{position:"fixed",inset:0,zIndex:2000,background:"rgba(0,0,0,.95)",display:"flex",alignItems:"center",justifyContent:"center",padding:12}}><button style={{position:"absolute",top:18,right:18,...btn}}>× بستن</button><img src={zoom} alt="تصویر بزرگ گزارش" style={{maxWidth:"100%",maxHeight:"90vh",objectFit:"contain"}}/></div>}
 </section><style>{`.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:16px}.card{padding:16px;min-width:0;overflow:hidden}.card img{width:100%;max-height:480px;object-fit:contain;border-radius:14px;cursor:zoom-in}@media(max-width:700px){.grid{grid-template-columns:1fr}main{padding:8px!important}}`}</style></main></AppShell>;
}