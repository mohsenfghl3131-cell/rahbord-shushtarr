import {NextResponse} from "next/server";
import {createClient} from "@supabase/supabase-js";
import {getCurrentContext} from "@/lib/auth";

const EMPTY_ID="00000000-0000-0000-0000-000000000000";
const round1=(n:number)=>Math.round(n*10)/10;

export async function GET(request:Request){
 const ctx=await getCurrentContext();
 if(!ctx)return NextResponse.json({message:"احراز هویت لازم است."},{status:401});
 const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.SUPABASE_SERVICE_ROLE_KEY!);
 const url=new URL(request.url),from=url.searchParams.get("from"),to=url.searchParams.get("to");
 const senior=["main_admin","deputy","battalion_commander"].includes(ctx.profile.role);
 let areaIds:string[]=[];
 let groupIds:string[]=[];
 if(ctx.profile.role==="area_manager"||ctx.profile.role==="area_force")areaIds=ctx.areaIds??[];
 if(!senior&&(ctx.responsibleGroupIds??[]).length)groupIds=ctx.responsibleGroupIds;
 const [{data:areas,error:areaError},{data:allMissions,error:missionError}]=await Promise.all([
  db.from("areas").select("id,name").eq("is_active",true),
  db.from("missions").select("id,title,unit,group_id,is_active").eq("is_active",true).order("created_at",{ascending:false})
 ]);
 if(areaError||missionError)return NextResponse.json({message:"دریافت اطلاعات مأموریت‌ها ناموفق بود."},{status:500});
 const areaScoped=ctx.profile.role==="area_manager"||ctx.profile.role==="area_force";
 const sectionScoped=ctx.profile.role==="section_manager"||groupIds.length>0;
 const visibleAreas=(areas??[]).filter((a:any)=>!areaScoped||areaIds.includes(a.id));
 const missions=(allMissions??[]).filter((m:any)=>!sectionScoped||groupIds.includes(m.group_id));
 const aIds=visibleAreas.map((a:any)=>a.id),mIds=missions.map((m:any)=>m.id);
 const [qRes,sRes]=await Promise.all([
  mIds.length&&aIds.length?db.from("mission_area_quotas").select("mission_id,area_id,quota_value").in("mission_id",mIds).in("area_id",aIds):Promise.resolve({data:[],error:null} as any),
  mIds.length&&aIds.length?db.from("mission_scores").select("mission_id,area_id,actual_value,updated_at").in("mission_id",mIds).in("area_id",aIds):Promise.resolve({data:[],error:null} as any)
 ]);
 if(qRes.error||sRes.error)return NextResponse.json({message:"خطا در تحلیل عملکرد مأموریت‌ها."},{status:500});
 const quotas=qRes.data??[],scores=(sRes.data??[]).filter((s:any)=>(!from||s.updated_at>=from+"T00:00:00.000Z")&&(!to||s.updated_at<new Date(new Date(to+"T00:00:00.000Z").getTime()+86400000).toISOString()));
 const byMission=missions.map((m:any)=>{
  const qs=quotas.filter((q:any)=>q.mission_id===m.id),ss=scores.filter((s:any)=>s.mission_id===m.id);
  const quota=qs.reduce((n:number,q:any)=>n+Math.max(0,Number(q.quota_value)||0),0);
  const actual=ss.reduce((n:number,s:any)=>n+Math.max(0,Number(s.actual_value)||0),0);
  return {id:m.id,title:m.title,unit:m.unit||"عدد",quota,actual,percent:quota?round1(Math.min(100,actual/quota*100)):0,hasQuota:quota>0,entries:ss.length};
 }).filter((m:any)=>m.hasQuota).sort((a:any,b:any)=>b.percent-a.percent);
 const byArea=visibleAreas.map((a:any)=>{
  const vals=missions.map((m:any)=>{const q=quotas.find((x:any)=>x.mission_id===m.id&&x.area_id===a.id);if(!(Number(q?.quota_value)>0))return null;const s=scores.find((x:any)=>x.mission_id===m.id&&x.area_id===a.id);return Math.min(100,Math.max(0,(Number(s?.actual_value)||0)/Number(q.quota_value)*100));}).filter((v:number|null):v is number=>v!==null);
  return {name:a.name,percent:vals.length?round1(vals.reduce((n:number,v:number)=>n+v,0)/vals.length):0,missionCount:vals.length};
 }).filter((a:any)=>a.missionCount>0).sort((a:any,b:any)=>b.percent-a.percent);
 const trend:Record<string,number>={};
 for(const s of scores){const day=String(s.updated_at).slice(0,10);trend[day]=(trend[day]??0)+1;}
 const totalQuota=byMission.length;
 const average=totalQuota?round1(byMission.reduce((n:number,m:any)=>n+m.percent,0)/totalQuota):0;
 return NextResponse.json({total:missions.length,allocated:byMission.length,average,byMission,byArea,trend,updatedAt:new Date().toISOString(),scoring:"درصد هر مأموریت بر اساس عملکرد ثبت‌شده نسبت به مجموع سهمیه حوزه‌های قابل مشاهده محاسبه می‌شود؛ حداکثر ۱۰۰٪. فقط مأموریت‌های دارای سهمیه در میانگین وارد می‌شوند. داده‌های گزارش در این تحلیل استفاده نمی‌شوند."});
}
