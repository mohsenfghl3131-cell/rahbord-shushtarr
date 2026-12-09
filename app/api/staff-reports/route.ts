import {NextResponse} from "next/server";
import {createClient} from "@supabase/supabase-js";
import {getCurrentContext} from "@/lib/auth";

const allowedRoles=["deputy","battalion_commander","section_manager"];
const db=()=>createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.SUPABASE_SERVICE_ROLE_KEY!);

export async function GET(){
  const ctx=await getCurrentContext();
  if(!ctx)return NextResponse.json({message:"احراز هویت لازم است."},{status:401});
  if(!allowedRoles.includes(ctx.profile.role))return NextResponse.json({message:"دسترسی به گزارش ستاد مجاز نیست."},{status:403});
  const {data,error}=await db().from("staff_reports")
    .select("id,title,body,status,created_at,categories(name,group_id,category_groups(name))")
    .eq("creator_id",ctx.user.id).is("deleted_at",null)
    .order("created_at",{ascending:false}).limit(100);
  if(error)return NextResponse.json({message:"دریافت گزارش‌های ستاد انجام نشد."},{status:500});
  return NextResponse.json({reports:data??[]});
}

export async function POST(request:Request){
  const ctx=await getCurrentContext();
  if(!ctx)return NextResponse.json({message:"احراز هویت لازم است."},{status:401});
  if(!allowedRoles.includes(ctx.profile.role))return NextResponse.json({message:"فقط معاونت، فرمانده گردان و مسئول بخش‌ها مجاز به ثبت گزارش ستاد هستند."},{status:403});
  const input=await request.json();
  const title=String(input.title??"").trim();
  const body=String(input.body??"").trim();
  const categoryId=String(input.category_id??"");
  if(!title||!body||!categoryId)return NextResponse.json({message:"عنوان، متن و دسته‌بندی گزارش الزامی است."},{status:400});

  const database=db();
  const {data:category}=await database.from("categories")
    .select("id,name,group_id,is_active,category_groups!inner(id,name,is_active)")
    .eq("id",categoryId).eq("is_active",true).maybeSingle();
  if(!category)return NextResponse.json({message:"دسته‌بندی انتخاب‌شده معتبر یا فعال نیست."},{status:400});
  const group:any=Array.isArray((category as any).category_groups)?(category as any).category_groups[0]:(category as any).category_groups;
  if(!group?.is_active)return NextResponse.json({message:"گروه دسته‌بندی غیرفعال است."},{status:400});

  const {data,error}=await database.from("staff_reports").insert({
    title,body,category_id:categoryId,creator_id:ctx.user.id,status:"pending"
  }).select("id").single();
  if(error||!data)return NextResponse.json({message:"ثبت گزارش ستاد انجام نشد. ابتدا بررسی کنید مهاجرت پایگاه داده اجرا شده باشد."},{status:500});

  await database.from("audit_logs").insert({
    user_id:ctx.user.id,action:"staff_report.create",entity_type:"staff_report",entity_id:data.id,
    metadata:{category_id:categoryId,report_scope:"staff"}
  });

  let telegramSent=false;
  let telegramReason="not_configured";
  try{
    const token=process.env.TELEGRAM_BOT_TOKEN;
    const {data:settings}=await database.from("telegram_integration_settings")
      .select("chat_id,topic_map,reports_enabled").eq("id",true).maybeSingle();
    if(!token)telegramReason="bot_not_configured";
    else if(!settings?.reports_enabled||!settings.chat_id)telegramReason="telegram_reports_disabled";
    else{
      const threadId=Number(settings.topic_map?.[String(group.name)]);
      if(!threadId)telegramReason="topic_not_bound";
      else{
        const message=[
          "🆕 گزارش جدید ستاد",
          "🏢 محل ثبت: ستاد",
          "🏷 بخش: "+String(group.name),
          "📂 موضوع: "+String(category.name),
          "👤 ثبت‌کننده: "+String(ctx.profile.display_name),
          "📝 عنوان: "+title,
          "",
          body.length>3200?body.slice(0,3200)+"…":body,
          "",
          "وضعیت: در انتظار بررسی",
          "سامانه راهبرد شوشتر"
        ].join("\n");
        const response=await fetch("https://api.telegram.org/bot"+token+"/sendMessage",{
          method:"POST",headers:{"content-type":"application/json"},
          body:JSON.stringify({chat_id:settings.chat_id,message_thread_id:threadId,text:message,disable_web_page_preview:true})
        });
        const result=await response.json().catch(()=>({}));
        telegramSent=!!(response.ok&&result.ok);
        telegramReason=telegramSent?"sent":"telegram_api_error";
      }
    }
  }catch{telegramReason="telegram_send_failed";}
  return NextResponse.json({id:data.id,telegram_sent:telegramSent,telegram_reason:telegramReason},{status:201});
}


export async function DELETE(request:Request){
  const ctx=await getCurrentContext();
  if(!ctx)return NextResponse.json({message:"احراز هویت لازم است."},{status:401});
  if(!allowedRoles.includes(ctx.profile.role))return NextResponse.json({message:"دسترسی به گزارش ستاد مجاز نیست."},{status:403});
  let reportId="";
  try{const input=await request.json();reportId=String(input.id??"");}catch{}
  if(!reportId)return NextResponse.json({message:"شناسه گزارش الزامی است."},{status:400});
  const database=db();
  const {data:report,error:readError}=await database.from("staff_reports").select("id,title").eq("id",reportId).eq("creator_id",ctx.user.id).is("deleted_at",null).maybeSingle();
  if(readError||!report)return NextResponse.json({message:"گزارش پیدا نشد یا اجازه حذف آن را ندارید."},{status:404});
  const {error}=await database.from("staff_reports").update({deleted_at:new Date().toISOString()}).eq("id",reportId).eq("creator_id",ctx.user.id).is("deleted_at",null);
  if(error)return NextResponse.json({message:"حذف گزارش انجام نشد."},{status:500});
  await database.from("audit_logs").insert({user_id:ctx.user.id,action:"staff_report.delete",entity_type:"staff_report",entity_id:reportId,metadata:{title:report.title}});
  return NextResponse.json({ok:true,deleted:true});
}
