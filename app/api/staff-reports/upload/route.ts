import {NextResponse} from "next/server";
import {createClient} from "@supabase/supabase-js";
import {getCurrentContext} from "@/lib/auth";

const allowedRoles=["deputy","battalion_commander","section_manager"];
const allowedTypes=new Set(["image/jpeg","image/png","image/webp","application/pdf","text/plain","application/msword","application/vnd.openxmlformats-officedocument.wordprocessingml.document","application/vnd.ms-excel","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"]);
const db=()=>createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.SUPABASE_SERVICE_ROLE_KEY!);

export async function POST(request:Request){
  const ctx=await getCurrentContext();
  if(!ctx)return NextResponse.json({message:"احراز هویت لازم است."},{status:401});
  if(!allowedRoles.includes(ctx.profile.role))return NextResponse.json({message:"دسترسی به ارسال مستندات گزارش ستاد مجاز نیست."},{status:403});
  try{
    const form=await request.formData();
    const file=form.get("file");
    const reportId=String(form.get("report_id")??"");
    if(!(file instanceof File)||!reportId)return NextResponse.json({message:"فایل و شناسه گزارش الزامی است."},{status:400});
    if(file.size<=0||file.size>20*1024*1024)return NextResponse.json({message:"حجم هر مستند باید حداکثر ۲۰ مگابایت باشد."},{status:400});
    if(!allowedTypes.has(file.type))return NextResponse.json({message:"فرمت این مستند مجاز نیست."},{status:400});

    const database=db();
    const {data:report}=await database.from("staff_reports")
      .select("id,title,creator_id,categories(name,category_groups(name))")
      .eq("id",reportId).eq("creator_id",ctx.user.id).is("deleted_at",null).maybeSingle();
    if(!report)return NextResponse.json({message:"گزارش ستاد پیدا نشد یا متعلق به شما نیست."},{status:404});
    const token=process.env.TELEGRAM_BOT_TOKEN;
    if(!token)return NextResponse.json({message:"توکن ربات تلگرام تنظیم نشده است."},{status:503});
    const {data:settings}=await database.from("telegram_integration_settings")
      .select("chat_id,topic_map,reports_enabled").eq("id",true).maybeSingle();
    if(!settings?.reports_enabled||!settings.chat_id)return NextResponse.json({message:"ارسال گزارش به تلگرام فعال نیست."},{status:503});
    const category:any=Array.isArray((report as any).categories)?(report as any).categories[0]:(report as any).categories;
    const group:any=Array.isArray(category?.category_groups)?category.category_groups[0]:category?.category_groups;
    const threadId=Number(settings.topic_map?.[String(group?.name||"")]);
    if(!threadId)return NextResponse.json({message:"تاپیک تلگرام برای این دسته‌بندی تنظیم نشده است."},{status:409});

    const caption="📎 مستند گزارش ستاد: "+String(report.title||"گزارش")+"\n🏢 محل ثبت: ستاد\n📂 بخش: "+String(group?.name||"")+"\nسامانه راهبرد شوشتر";
    const bytes=await file.arrayBuffer();
    const isImage=file.type.startsWith("image/");
    let response:Response;
    let result:any={};
    // ارسال تصویر به‌صورت عکس برای نمایش پیش‌نمایش؛ در صورت محدودیت تلگرام،
    // ارسال مجدد به‌صورت سند انجام می‌شود تا فایل از دست نرود.
    if(isImage&&file.size<=10*1024*1024){
      const photoForm=new FormData();
      photoForm.append("chat_id",String(settings.chat_id));
      photoForm.append("message_thread_id",String(threadId));
      photoForm.append("caption",caption);
      photoForm.append("photo",new Blob([bytes],{type:file.type}),file.name||"image");
      response=await fetch("https://api.telegram.org/bot"+token+"/sendPhoto",{method:"POST",body:photoForm});
      result=await response.json().catch(()=>({}));
    }
    if(!isImage||!response!.ok||!result.ok){
      const documentForm=new FormData();
      documentForm.append("chat_id",String(settings.chat_id));
      documentForm.append("message_thread_id",String(threadId));
      documentForm.append("caption",caption);
      documentForm.append("document",new Blob([bytes],{type:file.type||"application/octet-stream"}),file.name||"document");
      response=await fetch("https://api.telegram.org/bot"+token+"/sendDocument",{method:"POST",body:documentForm});
      result=await response.json().catch(()=>({}));
    }
    if(!response!.ok||!result.ok){
      console.error("staff report Telegram file upload failed",result);
      return NextResponse.json({message:"تلگرام فایل را نپذیرفت: "+String(result.description||"خطای نامشخص")},{status:502});
    }
    await database.from("audit_logs").insert({user_id:ctx.user.id,action:"staff_report.document.telegram_sent",entity_type:"staff_report",entity_id:reportId,metadata:{original_name:file.name,mime_type:file.type,size_bytes:file.size,telegram_message_id:result.result?.message_id}});
    return NextResponse.json({ok:true,sent_to_telegram:true,stored_on_site:false},{status:201});
  }catch(error){
    console.error("staff report upload",error);
    return NextResponse.json({message:"پردازش یا ارسال مستند انجام نشد."},{status:500});
  }
}
