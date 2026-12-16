import {NextResponse} from "next/server";
import {createClient} from "@supabase/supabase-js";
import {getCurrentContext} from "@/lib/auth";

const db=()=>createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.SUPABASE_SERVICE_ROLE_KEY!);
const elevatedRoles=["main_admin","deputy","battalion_commander"];
const areaRoles=["area_manager","area_force"];
const platforms=["instagram","x"];
const platformNames:Record<string,string>={instagram:"اینستاگرام",x:"ایکس (X)"};
const norm=(s:string)=>String(s||"").normalize("NFKC").replace(/[يى]/g,"ی").replace(/ك/g,"ک").replace(/[\u064B-\u065F\u0670]/g,"").replace(/\s+/g," ").trim();
function permissions(ctx:any){
 const isShamsa=(ctx.responsibleGroups||[]).some((g:any)=>norm(g.name).includes("شمسا"));
 const canManage=elevatedRoles.includes(ctx.profile.role)||isShamsa;
 const canCreate=canManage||areaRoles.includes(ctx.profile.role);
 return {canView:canCreate,canCreate,canManage,isAreaScoped:areaRoles.includes(ctx.profile.role)};
}
function validUrl(value:string){try{const u=new URL(value);return (u.protocol==="https:"||u.protocol==="http:")&&(/(^|\.)instagram\.com$/i.test(u.hostname)||/(^|\.)x\.com$/i.test(u.hostname)||/(^|\.)twitter\.com$/i.test(u.hostname))}catch{return false}}
async function enrich(rows:any[]){
 if(!rows.length)return [];
 const areaIds=Array.from(new Set(rows.map(x=>x.area_id)));
 const userIds=Array.from(new Set(rows.map(x=>x.created_by).filter(Boolean)));
 const [{data:areas},{data:profiles}]=await Promise.all([
  db().from("areas").select("id,name").in("id",areaIds),
  userIds.length?db().from("profiles").select("id,display_name").in("id",userIds):Promise.resolve({data:[]})
 ]);
 const areaMap=new Map((areas||[]).map((x:any)=>[x.id,x.name]));
 const userMap=new Map((profiles||[]).map((x:any)=>[x.id,x.display_name]));
 return rows.map(x=>({...x,area_name:areaMap.get(x.area_id)||"حوزه نامشخص",creator_name:userMap.get(x.created_by)||"کاربر سامانه",platform_name:platformNames[x.platform]||x.platform}));
}
export async function GET(){
 const ctx=await getCurrentContext();
 if(!ctx)return NextResponse.json({message:"ابتدا وارد سامانه شوید."},{status:401});
 const access=permissions(ctx);
 if(!access.canView)return NextResponse.json({message:"دسترسی مشاهده اکانت‌ها را ندارید."},{status:403});
 let query=db().from("social_accounts").select("id,area_id,platform,account_url,follower_count,created_by,created_at,updated_at").order("created_at",{ascending:false}).limit(1000);
 if(access.isAreaScoped)query=query.in("area_id",ctx.areaIds.length?ctx.areaIds:["00000000-0000-0000-0000-000000000000"]);
 const [{data:rows,error},areasResult]=await Promise.all([
  query,
  (access.isAreaScoped?db().from("areas").select("id,name").eq("is_active",true).in("id",ctx.areaIds.length?ctx.areaIds:["00000000-0000-0000-0000-000000000000"]):db().from("areas").select("id,name").eq("is_active",true)).order("name")
 ]);
 if(error)return NextResponse.json({message:"دریافت فهرست اکانت‌ها انجام نشد."},{status:500});
 return NextResponse.json({items:await enrich(rows||[]),areas:areasResult.data||[],can_create:access.canCreate,can_manage:access.canManage});
}
export async function POST(request:Request){
 const ctx=await getCurrentContext();
 if(!ctx)return NextResponse.json({message:"ابتدا وارد سامانه شوید."},{status:401});
 const access=permissions(ctx);
 if(!access.canCreate)return NextResponse.json({message:"اجازه ثبت اکانت را ندارید."},{status:403});
 let input:any;try{input=await request.json()}catch{return NextResponse.json({message:"اطلاعات ارسالی معتبر نیست."},{status:400})}
 const platform=String(input.platform||"");
 const account_url=String(input.account_url||"").trim();
 const follower_count=Number(input.follower_count);
 const area_id=String(input.area_id||"");
 if(!platforms.includes(platform))return NextResponse.json({message:"فقط اینستاگرام و ایکس قابل ثبت هستند."},{status:400});
 if(!validUrl(account_url)||account_url.length>2048)return NextResponse.json({message:"لینک باید از دامنه رسمی اینستاگرام یا ایکس باشد."},{status:400});
 if(!Number.isSafeInteger(follower_count)||follower_count<0||follower_count>1000000000)return NextResponse.json({message:"تعداد فالوورها باید عدد صحیح و صفر یا بیشتر باشد."},{status:400});
 if(!area_id)return NextResponse.json({message:"انتخاب حوزه الزامی است."},{status:400});
 if(access.isAreaScoped&&!ctx.areaIds.includes(area_id))return NextResponse.json({message:"فقط در حوزه‌های اختصاص‌یافته به شما امکان ثبت وجود دارد."},{status:403});
 const {data:area}=await db().from("areas").select("id").eq("id",area_id).eq("is_active",true).maybeSingle();
 if(!area)return NextResponse.json({message:"حوزه انتخاب‌شده معتبر یا فعال نیست."},{status:400});
 const {data,error}=await db().from("social_accounts").insert({area_id,platform,account_url,follower_count,created_by:ctx.user.id}).select("id").single();
 if(error||!data)return NextResponse.json({message:"ثبت اکانت انجام نشد."},{status:500});
 await db().from("audit_logs").insert({user_id:ctx.user.id,action:"social_account.create",entity_type:"social_account",entity_id:data.id,metadata:{platform,area_id,follower_count,account_url}});
 return NextResponse.json({ok:true,id:data.id},{status:201});
}
export async function PATCH(request:Request){
 const ctx=await getCurrentContext();
 if(!ctx)return NextResponse.json({message:"ابتدا وارد سامانه شوید."},{status:401});
 const access=permissions(ctx);
 if(!access.canManage)return NextResponse.json({message:"ویرایش اکانت‌ها فقط برای مدیران مجاز این بخش امکان‌پذیر است."},{status:403});
 let input:any;try{input=await request.json()}catch{return NextResponse.json({message:"اطلاعات ارسالی معتبر نیست."},{status:400})}
 const id=String(input.id||""),platform=String(input.platform||""),account_url=String(input.account_url||"").trim(),area_id=String(input.area_id||""),follower_count=Number(input.follower_count);
 if(!id||!area_id)return NextResponse.json({message:"اطلاعات اکانت ناقص است."},{status:400});
 if(!platforms.includes(platform)||!validUrl(account_url)||account_url.length>2048)return NextResponse.json({message:"پلتفرم یا لینک اکانت معتبر نیست."},{status:400});
 if(!Number.isSafeInteger(follower_count)||follower_count<0||follower_count>1000000000)return NextResponse.json({message:"تعداد فالوورها معتبر نیست."},{status:400});
 const {data:area}=await db().from("areas").select("id").eq("id",area_id).eq("is_active",true).maybeSingle();
 if(!area)return NextResponse.json({message:"حوزه انتخاب‌شده معتبر یا فعال نیست."},{status:400});
 const {data,error}=await db().from("social_accounts").update({area_id,platform,account_url,follower_count,updated_by:ctx.user.id,updated_at:new Date().toISOString()}).eq("id",id).select("id").maybeSingle();
 if(error||!data)return NextResponse.json({message:"اکانت پیدا نشد یا ویرایش آن انجام نشد."},{status:404});
 await db().from("audit_logs").insert({user_id:ctx.user.id,action:"social_account.update",entity_type:"social_account",entity_id:id,metadata:{platform,area_id,follower_count,account_url}});
 return NextResponse.json({ok:true});
}
