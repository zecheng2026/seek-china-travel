import { createClient } from "npm:@supabase/supabase-js@2.49.4";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{headers:cors});
 if(req.method!=="POST")return reply({error:"Method not allowed"},405);
 try{
 const owner=Deno.env.get("SCT_OWNER_USER_ID");
 const url=Deno.env.get("SUPABASE_URL");
 const secret=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!owner||!url||!secret)return reply({error:"账号管理尚未配置"},503);
 const token=req.headers.get("Authorization")?.match(/^Bearer (.+)$/i)?.[1];
 if(!token)return reply({error:"请登录"},401);
 const db=createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{user},error:authError}=await db.auth.getUser(token);
 if(authError||!user||user.id!==owner)return reply({error:"无管理权限"},403);
 const {data:membership,error:memberError}=await db.from("admin_users").select("user_id").eq("user_id",owner).eq("role","admin").eq("is_active",true).maybeSingle();
 if(memberError||!membership)return reply({error:"无管理权限"},403);
 const body=await req.json();
 if(body.action==="check")return reply({allowed:true});
 if(body.action==="list"){
 const {data:members,error}=await db.from("admin_users").select("user_id,is_active,created_at").eq("role","admin");
 if(error)throw error;
 const accounts=await Promise.all((members||[]).map(async m=>{
 const {data,error}=await db.auth.admin.getUserById(m.user_id);if(error)throw error;
 return {...m,email:data.user?.email||"",name:data.user?.user_metadata?.name||"",last_sign_in_at:data.user?.last_sign_in_at||null,owner:m.user_id===owner};
 }));
 return reply({accounts});
 }
 if(body.action==="create"){
 const email=String(body.email||"").trim().toLowerCase(),name=String(body.name||"").trim(),password=String(body.password||"");
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!name||name.length>100||password.length<12||password.length>128)return reply({error:"请填写姓名、有效邮箱和至少12位密码"},400);
 const {data,error}=await db.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{name}});
 if(error||!data.user)return reply({error:"创建登录账号失败，请检查邮箱是否已使用"},400);
 const id=data.user.id;
 const {error:insertError}=await db.from("admin_users").insert({user_id:id,role:"admin",is_active:true});
 if(insertError){const rollback=await db.auth.admin.deleteUser(id);return reply({error:rollback.error?"权限添加失败，需人工清理新账号":"权限添加失败，已撤销新账号"},500);}
 console.info("admin account created",id);return reply({ok:true});
 }
 const id=String(body.id||"");
 if(!id||id===owner)return reply({error:"主账号受保护"},403);
 const {data:target,error:targetError}=await db.from("admin_users").select("user_id").eq("user_id",id).eq("role","admin").maybeSingle();
 if(targetError||!target)return reply({error:"管理员不存在"},404);
 if(body.action==="reset"){
 const password=String(body.password||"");
 if(password.length<12||password.length>128)return reply({error:"密码需为12至128位"},400);
 const {error}=await db.auth.admin.updateUserById(id,{password});if(error)throw error;
 }else if(body.action==="disable"||body.action==="restore"||body.action==="remove"){
 const {error}=await db.from("admin_users").update({is_active:body.action==="restore"}).eq("user_id",id).eq("role","admin");if(error)throw error;
 }else return reply({error:"不支持的操作"},400);
 console.info("admin account operation",body.action,id);return reply({ok:true});
 }catch{return reply({error:"操作失败，请重试或联系管理员"},500);}
});
