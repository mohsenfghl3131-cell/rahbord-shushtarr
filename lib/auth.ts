import{createClient as createAdminClient}from"@supabase/supabase-js";
import{createServerClient}from"@/lib/supabase/server";
import type{AppRole,Profile}from"@/lib/types";

const reviewRoles:AppRole[]=["main_admin","deputy","battalion_commander","area_manager"];

export async function getCurrentContext(){
  const supabase=await createServerClient();
  const{data:claimsData}=await supabase.auth.getClaims();
  const userId=claimsData?.claims?.sub;
  if(!userId)return null;

  const admin=createAdminClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const{data:profile}=await admin.from("profiles").select("*").eq("id",userId).maybeSingle();
  if(!profile?.is_active)return null;

  const[{data:access},{data:multiAssignments}]=await Promise.all([
    admin.from("user_area_access").select("area_id").eq("user_id",userId),
    admin.from("category_group_responsibles").select("group_id").eq("user_id",userId)
  ]);

  const groupIds=Array.from(new Set((multiAssignments??[]).map((x:{group_id:string})=>x.group_id)));
  const rawAreaIds=Array.from(new Set((access??[]).map((x:{area_id:string})=>x.area_id)));
  const [{data:responsibleGroups},{data:activeAreas}]=await Promise.all([
    groupIds.length
      ? admin.from("category_groups").select("id,name").in("id",groupIds).eq("is_active",true).order("sort_order")
      : Promise.resolve({data:[]}),
    rawAreaIds.length
      ? admin.from("areas").select("id").in("id",rawAreaIds).eq("is_active",true)
      : Promise.resolve({data:[]})
  ]);

  const activeGroupIds=(responsibleGroups??[]).map((x:{id:string})=>x.id);
  const activeAreaIds=(activeAreas??[]).map((x:{id:string})=>x.id);
  return{
    user:{id:userId},
    profile:profile as Profile,
    areaIds:activeAreaIds,
    responsibleGroupIds:activeGroupIds,
    responsibleGroups:responsibleGroups??[],
    canReview:reviewRoles.includes(profile.role as AppRole)||activeGroupIds.length>0
  };
}

export function canUseArea(ctx:Awaited<ReturnType<typeof getCurrentContext>>,areaId:string){
  if(!ctx)return false;
  return ctx.profile.role!=="area_manager"&&ctx.profile.role!=="area_force"?true:ctx.areaIds.includes(areaId)
}