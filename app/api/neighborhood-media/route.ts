import {NextResponse} from "next/server";
import {createClient} from "@supabase/supabase-js";
import {getCurrentContext} from "@/lib/auth";

const db=()=>createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.SUPABASE_SERVICE_ROLE_KEY!);
const elevatedRoles=["main_admin","deputy","battalion_commander"];
const areaRoles=["area_manager","area_force"];
const platforms=["instagram","telegram","whatsapp","eitaa","rubika","bale","aparat","website","other"];
const platformNames:Record<string,string>={instagram:"اینستاگرام",telegram:"تلگرام",whatsapp:"واتساپ",eitaa:"ایتا",rubika:"روبیکا",bale:"بله",aparat:"آپارات",website:"وب‌سایت",other:"سایر"};
const norm=(s:string)=>String(s||"").normalize("NFKC").replace(/[يى]/g,"ی").replace(/ك/g,"ک").replace(/[\u064B-\u065F\u0670]/g,"").replace(/\s+/g," ").trim();
function permissions(ctx:any){
 const isShamsa=(ctx.responsibleGroups||[]).some((g:any)=>norm(g.name).includes("شمسا"));
 const canManage=elevatedRoles.includes(ctx.profile.role)||isShamsa;
 const canCreate=canManage||areaRoles.includes(ctx.profile.role);
 const canView=canCreate;
 return {canView,canCreate,canManage,isAreaScoped:areaRoles.includes(ctx.profile.role)};
}
function validUrl(value:string){try{const u=new URL(value);return u.protocol==="https:"||u.protocol==="http:"}catch{return false}}
async function enrich(rows:any[]){
 if(!rows.length)return [];
 const areaIds=Array.from(new Set(rows.map(x=>x.area_id)));
 const userIds=Array.from(new Set(rows.flatMap(x=>[x.created_by,x.updated_by]).filter(Boolean)));
 const [{data:areas},{data:profiles}]=await Promise.all([
  db().from("areas").select("id,name").in("id",areaIds),
  userIds.length?db().from("profiles").select("id,display_name").in("id",userIds):Promise.resolve({data:[]})
 ]);
 const areaMap=new Map((areas||[]).map((x:any)=>[x.id,x.name]));
 const userMap=new Map((profiles||[]).map((x:any)=>[x.id,x.display_name]));
 return rows.map(x=>({...x,area_name:areaMap.get(x.area_id)||"حوزه نامشخص",creator_name:userMap.get(x.created_by)||"کاربر سامانه",updater_name:x.updated_by?userMap.get(x.updated_by)||"":"" ,platform_name:platformNames[x.platform]||x.platform}));
}
export async function GET(){
 const ctx=await getCurrentContext();
 if(!ctx)return NextResponse.json({message:"ابتدا وارد سامانه شوید."},{status:401});
 const access=permissions(ctx);
 if(!access.canView)return NextResponse.json({message:"دسترسی مشاهده رسانه محله را ندارید."},{status:403});
 let query=db().from("neighborhood_media").select("id,area_id,media_name,media_url,platform,member_count,created_by,updated_by,created_at,updated_at").order("created_at",{ascending:false}).limit(1000);
 if(access.isAreaScoped)query=query.in("area_id",ctx.areaIds.length?ctx.areaIds:["00000000-0000-0000-0000-000000000000"]);
 const [{data:rows,error},areasResult]=await Promise.all([
  query,
  (access.isAreaScoped?db().from("areas").select("id,name").eq("is_active",true).in("id",ctx.areaIds.length?ctx.areaIds:["00000000-0000-0000-0000-000000000000"]):db().from("areas").select("id,name").eq("is_active",true)).order("name")
 ]);
 if(error)return NextResponse.json({message:"دریافت فهرست رسانه‌ها انجام نشد."},{status:500});
 return NextResponse.json({items:await enrich(rows||[]),areas:areasResult.data||[],can_create:access.canCreate,can_manage:access.canManage,can_update_members:access.isAreaScoped});
}
export async function POST(request:Request){
 const ctx=await getCurrentContext();
 if(!ctx)return NextResponse.json({message:"ابتدا وارد سامانه شوید."},{status:401});
 const access=permissions(ctx);
 if(!access.canCreate)return NextResponse.json({message:"اجازه ثبت رسانه محله را ندارید."},{status:403});
 let input:any;try{input=await request.json()}catch{return NextResponse.json({message:"اطلاعات ارسالی معتبر نیست."},{status:400})}
 const media_name=String(input.media_name||"").trim();
 const media_url=String(input.media_url||"").trim();
 const platform=String(input.platform||"");
 const member_count=Number(input.member_count);
 const area_id=String(input.area_id||"");
 if(media_name.length<2||media_name.length>160)return NextResponse.json({message:"نام رسانه باید بین ۲ تا ۱۶۰ نویسه باشد."},{status:400});
 if(!validUrl(media_url)||media_url.length>2048)return NextResponse.json({message:"لینک رسانه معتبر نیست؛ لینک کامل با https:// وارد کنید."},{status:400});
 if(!platforms.includes(platform))return NextResponse.json({message:"پلتفرم انتخاب‌شده معتبر نیست."},{status:400});
 if(!Number.isSafeInteger(member_count)||member_count<0||member_count>100000000)return NextResponse.json({message:"تعداد اعضا باید عدد صحیح و صفر یا بیشتر باشد."},{status:400});
 if(!area_id)return NextResponse.json({message:"انتخاب حوزه الزامی است."},{status:400});
 if(access.isAreaScoped&&!ctx.areaIds.includes(area_id))return NextResponse.json({message:"فقط در حوزه‌های اختصاص‌یافته به شما امکان ثبت وجود دارد."},{status:403});
 const {data:area}=await db().from("areas").select("id").eq("id",area_id).eq("is_active",true).maybeSingle();
 if(!area)return NextResponse.json({message:"حوزه انتخاب‌شده معتبر یا فعال نیست."},{status:400});
 const {data,error}=await db().from("neighborhood_media").insert({area_id,media_name,media_url,platform,member_count,created_by:ctx.user.id}).select("id").single();
 if(error||!data)return NextResponse.json({message:"ثبت رسانه انجام نشد."},{status:500});
 await db().from("audit_logs").insert({user_id:ctx.user.id,action:"neighborhood_media.create",entity_type:"neighborhood_media",entity_id:data.id,metadata:{media_name,platform,area_id,member_count}});
 return NextResponse.json({ok:true,id:data.id},{status:201});
}
export async function PATCH(request:Request){
 const ctx=await getCurrentContext();
 if(!ctx)return NextResponse.json({message:"ابتدا وارد سامانه شوید."},{status:401});
 const access=permissions(ctx);
 let input:any;try{input=await request.json()}catch{return NextResponse.json({message:"اطلاعات ارسالی معتبر نیست."},{status:400})}
 if(input.member_count_only===true){
  if(!access.isAreaScoped)return NextResponse.json({message:"اجازه به‌روزرسانی تعداد اعضا را ندارید."},{status:403});
  const id=String(input.id||""),member_count=Number(input.member_count);
  if(!id||!Number.isSafeInteger(member_count)||member_count<0||member_count>100000000)return NextResponse.json({message:"تعداد اعضای واردشده معتبر نیست."},{status:400});
  const {data:existing}=await db().from("neighborhood_media").select("id,area_id,media_name").eq("id",id).maybeSingle();
  if(!existing||!ctx.areaIds.includes(existing.area_id))return NextResponse.json({message:"فقط رسانه‌های حوزه اختصاص‌یافته به شما قابل به‌روزرسانی هستند."},{status:403});
  const now=new Date().toISOString();
  const {error}=await db().from("neighborhood_media").update({member_count,member_count_updated_at:now,updated_by:ctx.user.id,updated_at:now}).eq("id",id);
  if(error)return NextResponse.json({message:"به‌روزرسانی تعداد اعضا انجام نشد."},{status:500});
  await db().from("audit_logs").insert({user_id:ctx.user.id,action:"neighborhood_media.members.update",entity_type:"neighborhood_media",entity_id:id,metadata:{media_name:existing.media_name,area_id:existing.area_id,member_count}});
  return NextResponse.json({ok:true});
 }
 if(!access.canManage)return NextResponse.json({message:"ویرایش رسانه‌ها فقط برای مدیران مجاز این بخش امکان‌پذیر است."},{status:403});
 const id=String(input.id||"");
 const media_name=String(input.media_name||"").trim();
 const media_url=String(input.media_url||"").trim();
 const platform=String(input.platform||"");
 const member_count=Number(input.member_count);
 const area_id=String(input.area_id||"");
 if(!id)return NextResponse.json({message:"شناسه رسانه مشخص نیست."},{status:400});
 if(media_name.length<2||media_name.length>160)return NextResponse.json({message:"نام رسانه باید بین ۲ تا ۱۶۰ نویسه باشد."},{status:400});
 if(!validUrl(media_url)||media_url.length>2048)return NextResponse.json({message:"لینک رسانه معتبر نیست؛ لینک کامل با https:// وارد کنید."},{status:400});
 if(!platforms.includes(platform))return NextResponse.json({message:"پلتفرم انتخاب‌شده معتبر نیست."},{status:400});
 if(!Number.isSafeInteger(member_count)||member_count<0||member_count>100000000)return NextResponse.json({message:"تعداد اعضا باید عدد صحیح و صفر یا بیشتر باشد."},{status:400});
 const {data:area}=await db().from("areas").select("id").eq("id",area_id).eq("is_active",true).maybeSingle();
 if(!area)return NextResponse.json({message:"حوزه انتخاب‌شده معتبر یا فعال نیست."},{status:400});
 const {data,error}=await db().from("neighborhood_media").update({area_id,media_name,media_url,platform,member_count,member_count_updated_at:new Date().toISOString(),updated_by:ctx.user.id,updated_at:new Date().toISOString()}).eq("id",id).select("id").maybeSingle();
 if(error||!data)return NextResponse.json({message:"رسانه پیدا نشد یا ویرایش آن انجام نشد."},{status:404});
 await db().from("audit_logs").insert({user_id:ctx.user.id,action:"neighborhood_media.update",entity_type:"neighborhood_media",entity_id:id,metadata:{media_name,platform,area_id,member_count}});
 return NextResponse.json({ok:true});
}
