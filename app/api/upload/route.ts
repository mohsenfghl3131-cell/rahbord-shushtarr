import {NextResponse} from "next/server";
import {createClient} from "@supabase/supabase-js";
import {getCurrentContext} from "@/lib/auth";

const db=()=>createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.SUPABASE_SERVICE_ROLE_KEY!);
const avatarTypes=new Set(["image/jpeg","image/png","image/webp"]);
const reportTypes=new Set([
  "image/jpeg","image/png","image/webp","application/pdf","text/plain",
  "application/msword","application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
]);
const safeName=(n:string)=>n.replace(/[^a-zA-Z0-9._-]/g,"_").slice(-120);

export async function POST(request:Request){
  const ctx=await getCurrentContext();
  if(!ctx)return NextResponse.json({message:"احراز هویت لازم است."},{status:401});

  try{
    const form=await request.formData();
    const file=form.get("file");
    const kind=String(form.get("kind")??"");
    if(!(file instanceof File))return NextResponse.json({message:"فایلی انتخاب نشده است."},{status:400});

    if(kind==="avatar"){
      if(file.size<=0||file.size>5*1024*1024)return NextResponse.json({message:"حجم آواتار نباید بیشتر از ۵ مگابایت باشد."},{status:400});
      if(!avatarTypes.has(file.type))return NextResponse.json({message:"فرمت آواتار مجاز نیست."},{status:400});
      const path=`users/${ctx.user.id}/avatar-${crypto.randomUUID()}-${safeName(file.name||"avatar")}`;
      const database=db();
      const {error}=await database.storage.from("avatars").upload(path,await file.arrayBuffer(),{contentType:file.type,upsert:false,cacheControl:"3600"});
      if(error)return NextResponse.json({message:"آپلود آواتار انجام نشد."},{status:500});
      const {error:updateError}=await database.from("profiles").update({avatar_path:path,updated_at:new Date().toISOString()}).eq("id",ctx.user.id);
      if(updateError){await database.storage.from("avatars").remove([path]);return NextResponse.json({message:"ثبت آواتار انجام نشد."},{status:500});}
      const {data:signed}=await database.storage.from("avatars").createSignedUrl(path,300);
      return NextResponse.json({ok:true,path,signed_url:signed?.signedUrl??null},{status:201});
    }

    if(kind!=="report")return NextResponse.json({message:"نوع فایل نامعتبر است."},{status:400});
    if(file.size<=0||file.size>20*1024*1024)return NextResponse.json({message:"حجم هر مستند باید حداکثر ۲۰ مگابایت باشد."},{status:400});
    if(!reportTypes.has(file.type))return NextResponse.json({message:"فرمت این مستند مجاز نیست."},{status:400});

    const reportId=String(form.get("report_id")??"");
    if(!reportId)return NextResponse.json({message:"شناسه گزارش الزامی است."},{status:400});

    const database=db();
    const {data:report}=await database.from("reports")
      .select("id,title,creator_id,area_id,categories(name,category_groups(id,name))")
      .eq("id",reportId).is("deleted_at",null).maybeSingle();
    if(!report)return NextResponse.json({message:"گزارش پیدا نشد."},{status:404});

    const role=ctx.profile.role;
    const privileged=["main_admin","deputy","battalion_commander"].includes(role);
    const areaRole=role==="area_manager"||role==="area_force";
    const areaAllowed=areaRole&&ctx.areaIds.includes(report.area_id);
    const category:any=Array.isArray((report as any).categories)?(report as any).categories[0]:(report as any).categories;
    const group:any=Array.isArray(category?.category_groups)?category.category_groups[0]:category?.category_groups;
    const groupId=String(group?.id||"");
    const sectionAllowed=!!groupId&&ctx.responsibleGroupIds.includes(groupId);
    if(report.creator_id!==ctx.user.id&&!privileged&&!areaAllowed&&!sectionAllowed)
      return NextResponse.json({message:"دسترسی به مستندات این گزارش ندارید."},{status:403});

    const token=process.env.TELEGRAM_BOT_TOKEN;
    if(!token)return NextResponse.json({message:"توکن ربات تلگرام تنظیم نشده است؛ مستند ارسال نشد."},{status:503});
    const {data:settings}=await database.from("telegram_integration_settings")
      .select("chat_id,topic_map,reports_enabled").eq("id",true).maybeSingle();
    if(!settings?.reports_enabled||!settings.chat_id)
      return NextResponse.json({message:"اتصال ارسال گزارش به تلگرام فعال نیست؛ مستند ارسال نشد."},{status:503});

    const sectionName=String(group?.name||"");
    const threadId=Number(settings.topic_map?.[sectionName]);
    if(!threadId)return NextResponse.json({message:"تاپیک تلگرام برای این بخش تنظیم نشده است؛ مستند ارسال نشد."},{status:409});

    const telegramForm=new FormData();
    telegramForm.append("chat_id",String(settings.chat_id));
    telegramForm.append("message_thread_id",String(threadId));
    telegramForm.append("caption",`📎 مستند گزارش: ${String(report.title||"گزارش")}\n📂 بخش: ${sectionName}\nسامانه راهبرد شوشتر`);
    telegramForm.append("document",new Blob([await file.arrayBuffer()],{type:file.type}),file.name||"document");

    const response=await fetch(`https://api.telegram.org/bot${token}/sendDocument`,{method:"POST",body:telegramForm});
    const result=await response.json().catch(()=>({}));
    if(!response.ok||!result.ok){
      console.error("telegram document upload failed",result);
      return NextResponse.json({message:"ارسال مستند به تاپیک تلگرام ناموفق بود. فایل در سایت ذخیره نشده است؛ دوباره تلاش کنید."},{status:502});
    }

    await database.from("audit_logs").insert({
      user_id:ctx.user.id,action:"report.document.telegram_sent",entity_type:"report",entity_id:reportId,
      metadata:{original_name:file.name,mime_type:file.type,size_bytes:file.size,telegram_message_id:result.result?.message_id}
    });
    return NextResponse.json({ok:true,sent_to_telegram:true,stored_on_site:false},{status:201});
  }catch(error){
    console.error("upload route",error);
    return NextResponse.json({message:"پردازش یا ارسال مستند انجام نشد."},{status:500});
  }
}
