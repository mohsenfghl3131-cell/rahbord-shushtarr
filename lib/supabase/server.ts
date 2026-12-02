import {createServerClient as createSSRClient} from "@supabase/ssr";
import {cookies} from "next/headers";

export async function createServerClient(){
  const store=await cookies();
  const supabaseKey=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY??process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  return createSSRClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    supabaseKey,
    {
      cookieOptions:{maxAge:undefined},
      cookies:{
        getAll(){return store.getAll()},
        setAll(cookiesToSet){
          try{
            cookiesToSet.forEach(({name,value,options})=>store.set(name,value,{...options,maxAge:undefined,expires:undefined}));
          }catch{}
        }
      }
    }
  );
}