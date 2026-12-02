import {NextResponse} from "next/server";
import {createClient as createAdminClient} from "@supabase/supabase-js";
import {createServerClient as createSSRClient} from "@supabase/ssr";
import {cookies} from "next/headers";

const hashKey=async(value:string)=>{const bytes=new TextEncoder().encode(value);const digest=await globalThis.crypto.subtle.digest("SHA-256",bytes);return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");};

export async function POST(request:Request){
  try{
    const body=await request.json();
    const userCode=String(body.user_code??"").trim();
    const password=String(body.password??"");
    if(!userCode||!password)return NextResponse.json({message:"کد کاربری و رمز عبور الزامی است."},{status:400});

    const ip=request.headers.get("cf-connecting-ip")?.trim()
      ||request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
      ||"unknown";
    const [ipKey,userKey]=await Promise.all([hashKey("login-ip:"+ip),hashKey("login-user:"+userCode.toLowerCase())]);
    const admin=createAdminClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.SUPABASE_SERVICE_ROLE_KEY!);

    const [ipLimit,userLimit]=await Promise.all([
      admin.rpc("consume_login_rate_limit",{p_key_hash:ipKey,p_max_attempts:8,p_window_seconds:900}),
      admin.rpc("consume_login_rate_limit",{p_key_hash:userKey,p_max_attempts:8,p_window_seconds:900})
    ]);
    if(ipLimit.error||userLimit.error){
      console.error("login rate limit check failed",ipLimit.error||userLimit.error);
      return NextResponse.json({message:"سامانه ورود موقتاً در دسترس نیست. کمی بعد دوباره تلاش کنید."},{status:503});
    }
    if(ipLimit.data!==true||userLimit.data!==true){
      return NextResponse.json({message:"تعداد تلاش‌های ورود بیش از حد مجاز است. ۱۵ دقیقه دیگر دوباره تلاش کنید."},{status:429});
    }

    const {data:profile,error}=await admin.from("profiles").select("id,is_active").eq("user_code",userCode).maybeSingle();
    if(error||!profile?.is_active)return NextResponse.json({message:"کد کاربری یا رمز عبور نادرست است."},{status:401});

    const {data:authUser}=await admin.auth.admin.getUserById(profile.id);
    if(!authUser.user?.email)return NextResponse.json({message:"کد کاربری یا رمز عبور نادرست است."},{status:401});

    const response=NextResponse.json({user:{id:profile.id}});
    response.headers.set("Cache-Control","private, no-store");
    const cookieStore=await cookies();

    const supabase=createSSRClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY??process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookieOptions:{maxAge:undefined},
        cookies:{
          getAll(){return cookieStore.getAll()},
          setAll(cookiesToSet){
            cookiesToSet.forEach(({name,value,options})=>response.cookies.set(name,value,{...options,maxAge:undefined,expires:undefined}));
          }
        }
      }
    );

    const {data,error:signInError}=await supabase.auth.signInWithPassword({
      email:authUser.user.email,
      password
    });
    if(signInError||!data.session)return NextResponse.json({message:"کد کاربری یا رمز عبور نادرست است."},{status:401});

    await Promise.all([
      admin.rpc("reset_login_rate_limit",{p_key_hash:ipKey}),
      admin.rpc("reset_login_rate_limit",{p_key_hash:userKey})
    ]);
    await admin.from("audit_logs").insert({
      user_id:data.user.id,
      action:"auth.login",
      entity_type:"auth",
      entity_id:data.user.id,
      metadata:{}
    });

    return response;
  }catch{
    return NextResponse.json({message:"خطای داخلی سامانه."},{status:500});
  }
}
