import {NextResponse} from "next/server";
import {createClient} from "@supabase/supabase-js";
import {getCurrentContext} from "@/lib/auth";

const leaders=["main_admin","deputy","battalion_commander"];
const round1=(value:number)=>Math.round(value*10)/10;

export async function GET(){
 const ctx=await getCurrentContext();
 if(!ctx)return NextResponse.json({message:"احراز هویت لازم است."},{status:401});
 const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.SUPABASE_SERVICE_ROLE_KEY!);
 const privileged=leaders.includes(ctx.profile.role);
 if(!privileged&&!["area_manager","area_force"].includes(ctx.profile.role))return NextResponse.json({message:"دسترسی مشاهده ارزیابی عملکرد ندارید."},{status:403});

 const {data:areas,error:areaError}=await db.from("areas").select("id,name").eq("is_active",true).order("name");
 if(areaError)return NextResponse.json({message:"دریافت حوزه‌ها ناموفق بود."},{status:500});
 const visibleAreas=(areas??[]).filter((area:any)=>privileged||(ctx.areaIds??[]).includes(area.id));
 const areaIds=visibleAreas.map((area:any)=>area.id);
 if(!areaIds.length)return NextResponse.json({rankings:[],missions:[],summary:{areas:0,missions:0,average:0},scoring:"امتیاز هر حوزه برابر میانگین درصد تحقق مأموریت‌های فعال دارای سهمیه همان حوزه است."});

 const {data:missions,error:missionError}=await db.from("missions")
  .select("id,title,target_value,unit,group_id,is_active,category_groups(name)")
  .eq("is_active",true).order("created_at",{ascending:false});
 if(missionError)return NextResponse.json({message:"دریافت مأموریت‌ها ناموفق بود."},{status:500});

 const activeMissions=missions??[];
 const missionIds=activeMissions.map((mission:any)=>mission.id);
 const [scoresRes,quotasRes,reportsRes]=await Promise.all([
  db.from("mission_scores").select("mission_id,area_id,actual_value,updated_at").in("area_id",areaIds),
  missionIds.length
   ? db.from("mission_area_quotas").select("mission_id,area_id,quota_value").in("area_id",areaIds).in("mission_id",missionIds)
   : Promise.resolve({data:[],error:null} as any),
  db.from("reports").select("area_id,status").in("area_id",areaIds).is("deleted_at",null)
 ]);
 if(scoresRes.error||quotasRes.error||reportsRes.error)return NextResponse.json({message:"محاسبه رتبه‌بندی با خطا روبه‌رو شد."},{status:500});

 const scoreRows=scoresRes.data??[];
 const quotaRows=quotasRes.data??[];
 const reportRows=reportsRes.data??[];
 const rankings=visibleAreas.map((area:any)=>{
  const ownScores=scoreRows.filter((row:any)=>row.area_id===area.id);
  const ownQuotas=quotaRows.filter((row:any)=>row.area_id===area.id);
  const missionResults=activeMissions.map((mission:any)=>{
   const allocation=ownQuotas.find((row:any)=>row.mission_id===mission.id);
   const quota=Math.max(0,Number(allocation?.quota_value)||0);
   const score=ownScores.find((row:any)=>row.mission_id===mission.id);
   const actual=Math.max(0,Number(score?.actual_value)||0);
   const percent=quota>0?round1(Math.min(100,actual/quota*100)):null;
   return {id:mission.id,title:mission.title,unit:mission.unit,quota,actual,percent,submitted:Boolean(score),hasQuota:quota>0};
  });
  const scoredMissions=missionResults.filter((mission:any)=>mission.hasQuota);
  const missionAverage=scoredMissions.length
   ? round1(scoredMissions.reduce((sum:number,mission:any)=>sum+(mission.percent??0),0)/scoredMissions.length)
   : 0;
  const ownReports=reportRows.filter((row:any)=>row.area_id===area.id);
  const approved=ownReports.filter((row:any)=>row.status==="approved").length;
  return {
   id:area.id,name:area.name,score:missionAverage,missionAverage,
   missionsCompleted:scoredMissions.filter((mission:any)=>mission.submitted).length,
   missionCount:scoredMissions.length,unallocatedMissions:missionResults.length-scoredMissions.length,
   reportCount:ownReports.length,approved,
   pending:ownReports.filter((row:any)=>row.status==="pending").length,
   rejected:ownReports.filter((row:any)=>row.status==="rejected").length,
   missionResults
  };
 }).sort((a:any,b:any)=>b.score-a.score||a.name.localeCompare(b.name,"fa"));

 return NextResponse.json({
  rankings,
  missions:activeMissions.map((mission:any)=>({id:mission.id,title:mission.title,unit:mission.unit,group_name:mission.category_groups?.name??"بخش"})),
  summary:{
   areas:rankings.length,
   missions:activeMissions.length,
   average:rankings.length?round1(rankings.reduce((sum:number,area:any)=>sum+area.score,0)/rankings.length):0
  },
  scoring:"امتیاز هر حوزه برابر میانگین درصد تحقق مأموریت‌های فعال دارای سهمیه همان حوزه است. درصد هر مأموریت از عملکرد ثبت‌شده تقسیم بر سهمیه اختصاص‌یافته به همان حوزه محاسبه و حداکثر ۱۰۰٪ لحاظ می‌شود. گزارش‌ها در امتیاز دخالت ندارند. مأموریت بدون سهمیه برای آن حوزه از میانگین کنار گذاشته می‌شود؛ اگر هیچ سهمیه فعالی تخصیص نیافته باشد، امتیاز صفر است."
 });
}
