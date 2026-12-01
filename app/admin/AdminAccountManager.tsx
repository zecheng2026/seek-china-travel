"use client";
import {useEffect,useState,useCallback,FormEvent} from "react";
import type {SupabaseClient} from "@supabase/supabase-js";
type Account={user_id:string;email:string;name:string;is_active:boolean;owner:boolean;last_sign_in_at:string|null};
export default function AdminAccountManager({supabase}:{supabase:SupabaseClient}){
 const [rows,setRows]=useState<Account[]>([]),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const [name,setName]=useState(""),[email,setEmail]=useState(""),[password,setPassword]=useState(""),[resetId,setResetId]=useState(""),[resetPassword,setResetPassword]=useState("");
 const call=useCallback(async(body:Record<string,unknown>)=>{const {data,error}=await supabase.functions.invoke("admin-accounts",{body});if(error||data?.error)throw new Error(data?.error||"账号管理操作失败，请检查服务配置或账号信息");return data;},[supabase]);
 const load=useCallback(async()=>{try{setRows((await call({action:"list"})).accounts||[]);}catch(e){setMessage((e as Error).message);}},[call]);
 useEffect(()=>{void load();},[load]);
 async function run(body:Record<string,unknown>){if(busy)return false;setBusy(true);setMessage("");try{await call(body);await load();setMessage("操作请求成功，请核对列表");return true;}catch(e){setMessage((e as Error).message);return false;}finally{setBusy(false);}}
 async function create(e:FormEvent){e.preventDefault();if(await run({action:"create",name,email,password})){setName("");setEmail("");setPassword("");}}
 return <div style={{display:"grid",gap:20}}>
 <section style={{background:"white",padding:20,borderRadius:12}}><h2>新增管理员</h2><p>员工拥有与现有管理员相同的业务权限。请使用本人邮箱和独立密码。</p>
 <form onSubmit={create} style={{display:"flex",flexWrap:"wrap",gap:12,alignItems:"end"}}>
 <label>姓名<input required maxLength={100} value={name} onChange={e=>setName(e.target.value)}/></label>
 <label>登录邮箱<input required type="email" value={email} onChange={e=>setEmail(e.target.value)}/></label>
 <label>初始密码<input required type="password" autoComplete="new-password" minLength={12} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)}/></label>
 <button disabled={busy} type="submit">新增账号</button></form></section>
 <section style={{background:"white",padding:20,borderRadius:12,overflowX:"auto"}}><h2>管理员列表</h2><p role="status">{message}</p><button disabled={busy} onClick={()=>void load()}>刷新列表</button>
 <table style={{width:"100%",borderCollapse:"collapse",textAlign:"left"}}><thead><tr><th>姓名</th><th>邮箱</th><th>状态</th><th>最近登录</th><th>操作</th></tr></thead><tbody>{rows.map(a=><tr key={a.user_id}><td>{a.name||"—"}</td><td>{a.email}</td><td>{a.owner?"主账号":a.is_active?"正常":"已停用"}</td><td>{a.last_sign_in_at?new Date(a.last_sign_in_at).toLocaleString():"—"}</td><td>{a.owner?"受保护":<div style={{display:"flex",gap:8,flexWrap:"wrap"}}><button disabled={busy} onClick={()=>{setResetId(a.user_id);setResetPassword("");}}>重置密码</button><button disabled={busy} onClick={()=>{if(window.confirm(a.is_active?"确认停用此账号？":"确认恢复此账号？"))void run({action:a.is_active?"disable":"restore",id:a.user_id});}}>{a.is_active?"停用":"恢复"}</button></div>}</td></tr>)}</tbody></table>
 {resetId&&<form onSubmit={async e=>{e.preventDefault();if(await run({action:"reset",id:resetId,password:resetPassword})){setResetId("");setResetPassword("");}}}><label>新密码<input required type="password" autoComplete="new-password" minLength={12} maxLength={128} value={resetPassword} onChange={e=>setResetPassword(e.target.value)}/></label><button disabled={busy} type="submit">确认重置</button><button type="button" onClick={()=>{setResetId("");setResetPassword("");}}>取消</button></form>}
 <p>停用撤销 admin_users 业务权限并保留历史记录；现有会话及其他接口的访问限制仍需验收。</p></section></div>;
}
