"use client";
import {useEffect,useMemo,useState} from "react";
import {createPortal} from "react-dom";
import {createClient} from "../../utils/supabase/client";

type MediaItem={path:string;url:string;name:string};
type MediaTag={destination:string;purpose:string};
const BUCKET="website-media";
const PAGE_SIZE=100;
const MAX_IMAGES=3000;
const DESTINATIONS:[string,string[]][]=[
 ["北京",["beijing","北京"]],["上海",["shanghai","上海"]],["西安",["xian","xi-an","西安"]],
 ["张家界",["zhangjiajie","张家界","tianmen","天门山","fenghuang","凤凰","furong","芙蓉"]],
 ["重庆",["chongqing","重庆","wulong","武隆"]],["成都·四川",["chengdu","sichuan","成都","四川","jiuzhai","九寨"]],
 ["桂林",["guilin","yangshuo","桂林","阳朔"]],["云南",["yunnan","dali","lijiang","shangrila","shangri-la","云南","大理","丽江","香格里拉"]],
 ["贵州",["guizhou","贵州"]],["杭州·苏州",["hangzhou","suzhou","杭州","苏州"]],
 ["哈尔滨",["harbin","哈尔滨"]],["新疆",["xinjiang","新疆"]],["西藏",["tibet","xizang","西藏"]]
];
const PURPOSES:[string,string[]][]=[
 ["团队与公司",["about/","team-","staff","company","logo","brand"]],
 ["首页与横幅",["hero","banner","homepage","home/","slider"]],
 ["线路图片",["tours/","tour/","tour-","tour_","day-","itinerary"]],
 ["目的地图片",["destinations/","destination/","destination-"]],
 ["旅游新闻",["travel-news/"]],
 ["攻略与正文",["content/","travel-guide","guides/","guide-","article"]]
];
// Prefer the actual Storage folder used by the upload flow. Never guess from an image's appearance.
function inferPurpose(path:string):string {
 const p=path.toLowerCase().replace(/^\/+/, "");
 const folder=p.split("/")[0];
 if(folder==="about"||folder==="branding")return "团队与公司";
 if(folder==="heroes"||folder==="hero"||folder==="home")return "首页与横幅";
 if(folder==="tours"||folder==="tour")return "线路图片";
 if(folder==="destinations"||folder==="destination")return "目的地图片";
 if(folder==="travel-news")return "旅游新闻";
 if(folder==="travel-guides"||folder==="travel-guide"||folder==="content"||folder==="guides")return "攻略与正文";
 return "未分类";
}

/** Reuse an existing Storage object URL without uploading a duplicate. */
export default function MediaPicker({onSelect,label="从素材库选择"}:{onSelect:(url:string)=>void;label?:string}){
 const supabase=useMemo(()=>createClient(),[]);
 const [open,setOpen]=useState(false);
 const [fullscreen,setFullscreen]=useState(false);
 useEffect(()=>{if(!open)return;const previous=document.body.style.overflow;document.body.style.overflow="hidden";const onKey=(event:KeyboardEvent)=>{if(event.key==="Escape"){setOpen(false);setFullscreen(false);}};window.addEventListener("keydown",onKey);return ()=>{document.body.style.overflow=previous;window.removeEventListener("keydown",onKey)};},[open]);
 const [loading,setLoading]=useState(false);
 const [items,setItems]=useState<MediaItem[]>([]);
 const [newsPaths,setNewsPaths]=useState<Set<string>>(new Set());
 const [tags,setTags]=useState<Record<string,MediaTag>>({});
 const [editingPath,setEditingPath]=useState<string|null>(null);
 const [selectedPaths,setSelectedPaths]=useState<string[]>([]);
 const [bulkEditing,setBulkEditing]=useState(false);
 const [bulkSaving,setBulkSaving]=useState(false);
 const [editDestination,setEditDestination]=useState("");
 const [editPurpose,setEditPurpose]=useState("");
 const [savingTag,setSavingTag]=useState(false);
 const [deletingPath,setDeletingPath]=useState<string|null>(null);
 const [tagReady,setTagReady]=useState(false);
 const [query,setQuery]=useState("");
 const [destination,setDestination]=useState("全部目的地");
 const [purpose,setPurpose]=useState("全部用途");
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 const [page,setPage]=useState(0);
 async function load(){
  setLoading(true);setError("");setNotice("");setTagReady(false);setNewsPaths(new Set());
  const found:MediaItem[]=[];
  const queue:[string,number][]=[["",0]];
  let truncated=false;
  try{
   while(queue.length && found.length<MAX_IMAGES){
    const [folder,depth]=queue.shift()!;
    for(let offset=0;;offset+=PAGE_SIZE){
     const {data,error:listError}=await supabase.storage.from(BUCKET).list(folder,{limit:PAGE_SIZE,offset,sortBy:{column:"name",order:"asc"}});
     if(listError)throw listError;
     for(const item of data??[]){
      if(!item.name || item.name===".emptyFolderPlaceholder")continue;
      const path=folder?folder+"/"+item.name:item.name;
      if(item.id==null){
       if(depth<5)queue.push([path,depth+1]);
      }else if(/\.(png|jpe?g|webp|avif|gif|svg)$/i.test(item.name)){
       found.push({path,name:item.name,url:supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl});
       if(found.length>=MAX_IMAGES){truncated=true;break;}
      }
     }
     if(found.length>=MAX_IMAGES || (data??[]).length<PAGE_SIZE)break;
    }
   }
   setItems(found);
   // Match saved news image references to existing objects, without moving files.
   const referenced=new Set<string>();
   const normalizeUrl=(value:string)=>{try{const u=new URL(value);return u.origin+decodeURIComponent(u.pathname);}catch{return "";}};
   const byUrl=new Map(found.map(item=>[normalizeUrl(item.url),item.path]));
   for(let offset=0;;offset+=100){
    const {data:news,error:newsError}=await supabase.from("travel_guides").select("*").eq("category","China Travel Updates").order("id").range(offset,offset+99);
    if(newsError){setNotice("历史新闻图片识别暂不可用："+newsError.message);break;}
    for(const row of news??[]){
     const add=(url:string)=>{const path=byUrl.get(normalizeUrl(url));if(path)referenced.add(path);};
     for(const key of ["hero_image_url","image_url","cover_image_url"])if(typeof row[key]==="string")add(row[key]);
     for(const key of ["content","description"]){if(typeof row[key]!=="string")continue;const doc=new DOMParser().parseFromString(row[key],"text/html");doc.querySelectorAll("img[src]").forEach(img=>add(img.getAttribute("src")??""));}
    }
    if((news??[]).length<100)break;
   }
   setNewsPaths(referenced);
   const {data:tagRows,error:tagError}=await supabase.from("media_library_tags").select("object_path,destination,purpose").eq("bucket",BUCKET).limit(5000);
   if(tagError){setError("共享分类暂不可用："+tagError.message+"。请先执行 PR #207 的数据库迁移。");setTags({});}
   else {setTags(Object.fromEntries((tagRows??[]).map(t=>[t.object_path,{destination:t.destination??"",purpose:t.purpose??""}])));setTagReady(true);}

   if(truncated||queue.length)setNotice("素材较多，目前仅显示前 "+MAX_IMAGES+" 张。请按名称搜索已加载的图片。");
   else if(!found.length)setNotice("素材库暂无可读取的图片。");
  }catch(e){setError("读取素材库失败："+(e instanceof Error?e.message:String(e))+"。请检查 Storage 的读取权限。");}
  finally{setLoading(false);}
 }
 async function saveTag(){
  if(!editingPath)return;
  setSavingTag(true);setError("");
  const value={destination:editDestination,purpose:editPurpose};
  const {data:userData,error:userError}=await supabase.auth.getUser();
  if(userError||!userData.user){setError("登录状态已失效，请重新登录。");setSavingTag(false);return;}
  const {error:saveError}=await supabase.from("media_library_tags").upsert({
   bucket:BUCKET,object_path:editingPath,...value,updated_at:new Date().toISOString(),
   updated_by:userData.user.id
  },{onConflict:"bucket,object_path"});
  if(saveError)setError("分类保存失败："+saveError.message);
  else {setTags(prev=>({...prev,[editingPath]:value}));setEditingPath(null);}
  setSavingTag(false);
 }
 async function saveBulkTags(){
  if(!selectedPaths.length||bulkSaving)return;
  setBulkSaving(true);setError("");setNotice("");
  try{
   const {data:userData,error:userError}=await supabase.auth.getUser();
   if(userError||!userData.user)throw new Error("登录状态已失效，请重新登录。");
   // Preserve existing metadata when the administrator chooses to leave a field unchanged.
   const now=new Date().toISOString();
   const rows=selectedPaths.map(path=>({
    bucket:BUCKET,object_path:path,
    destination:editDestination==="__keep__"?(tags[path]?.destination??""):editDestination,
    purpose:editPurpose==="__keep__"?(tags[path]?.purpose??automaticPurpose(path)):editPurpose,
    updated_at:now,updated_by:userData.user!.id
   }));
   const {error:saveError}=await supabase.from("media_library_tags").upsert(rows,{onConflict:"bucket,object_path"});
   if(saveError)throw saveError;
   setTags(prev=>({...prev,...Object.fromEntries(rows.map(row=>[row.object_path,{destination:row.destination,purpose:row.purpose}]))}));
   setNotice("已成功为 "+rows.length+" 张图片保存共享分类，图片地址未改变。");
   setSelectedPaths([]);setBulkEditing(false);
  }catch(e){setError("批量分类失败："+(e instanceof Error?e.message:String(e)));}
  finally{setBulkSaving(false);}
 }
 async function deleteImage(item:MediaItem){
  if(deletingPath)return;
  const confirmed=window.confirm("确定永久删除这张图片吗？\\n\\n"+item.path+"\\n\\n如果官网页面或其他栏目正在使用它，删除后图片会失效。请先确认不再使用。此操作无法撤销。");
  if(!confirmed)return;
  setDeletingPath(item.path);setError("");setNotice("");
  try{
   const {data:userData,error:userError}=await supabase.auth.getUser();
   if(userError||!userData.user)throw new Error("登录状态已失效，请重新登录。");
   const {error:removeError}=await supabase.storage.from(BUCKET).remove([item.path]);
   if(removeError)throw removeError;
   // Remove classification metadata only after the original file is deleted.
   const {error:tagError}=await supabase.from("media_library_tags").delete().eq("bucket",BUCKET).eq("object_path",item.path);
   setItems(prev=>prev.filter(x=>x.path!==item.path));
   setSelectedPaths(prev=>prev.filter(path=>path!==item.path));
   setTags(prev=>{const next={...prev};delete next[item.path];return next;});
   setEditingPath(prev=>prev===item.path?null:prev);
   setPage(0);
   setNotice(tagError?"图片已删除，但分类记录清理失败："+tagError.message:"图片已从 Storage 永久删除。");
  }catch(e){setError("删除失败："+(e instanceof Error?e.message:String(e))+"。请检查管理员 Storage 删除权限。");}
  finally{setDeletingPath(null);}
 }
 function openTag(item:MediaItem){
  setEditingPath(item.path);setEditDestination(tags[item.path]?.destination??"");setEditPurpose(tags[item.path]?.purpose||automaticPurpose(item.path));
 }
 function openPicker(){setSelectedPaths([]);setBulkEditing(false);setFullscreen(false);setOpen(true);setPage(0);setQuery("");setEditingPath(null);setDestination("全部目的地");setPurpose("全部用途");void load();}
 const getDestination=(x:MediaItem)=>tags[x.path]?.destination||"未分类";
 const automaticPurpose=(path:string)=>newsPaths.has(path)?"旅游新闻":inferPurpose(path);
 const getPurpose=(x:MediaItem)=>tags[x.path]?.purpose||automaticPurpose(x.path);
 const filtered=items.filter(x=>x.path.toLowerCase().includes(query.trim().toLowerCase())&&(destination==="全部目的地"||getDestination(x)===destination)&&(purpose==="全部用途"||getPurpose(x)===purpose));
 const shown=filtered.slice(page*36,(page+1)*36);
 const allShownSelected=shown.length>0&&shown.every(item=>selectedPaths.includes(item.path));
 return <>
  <button type="button" onClick={openPicker} style={{display:"inline-flex",width:"auto",minWidth:0,flex:"0 0 auto",alignItems:"center",justifyContent:"center",padding:"7px 12px",border:"1px solid #cbd5e1",borderRadius:7,background:"#f8fafc",color:"#163b60",fontSize:13,cursor:"pointer"}}>{label}</button>
  {open&&createPortal(<div role="dialog" aria-modal="true" aria-label="选择已上传图片" style={{position:"fixed",inset:0,zIndex:2147483647,background:"rgba(0,0,0,.6)",display:"flex",justifyContent:"center",alignItems:"center",padding:fullscreen?0:16,boxSizing:"border-box"}}>
   <div style={{background:"white",color:"#172b4d",borderRadius:fullscreen?0:12,width:fullscreen?"100%":"min(920px,100%)",height:fullscreen?"100dvh":"auto",maxHeight:fullscreen?"100dvh":"calc(100dvh - 32px)",overflowY:"auto",overflowX:"hidden",overscrollBehavior:"contain",padding:fullscreen?24:20,boxSizing:"border-box"}}>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12}}><h3>已上传图片素材库</h3><div style={{display:"flex",gap:8,alignItems:"center"}}><button type="button" aria-pressed={fullscreen} onClick={()=>setFullscreen(v=>!v)} style={{width:"auto",padding:"8px 12px",border:"1px solid #b6c5d6",borderRadius:7,background:"#f1f5f9",color:"#163b60",cursor:"pointer"}}>{fullscreen?"退出全屏":"⛶ 全屏查看"}</button><button type="button" onClick={()=>{setOpen(false);setFullscreen(false)}}>关闭 ×</button></div></div>
    <p style={{fontSize:13}}>直接使用原图片地址，不会重复上传。选择后仍需保存当前编辑页面。</p>
    <input aria-label="搜索素材名称或文件夹" placeholder="搜索文件名或文件夹…" value={query} onChange={e=>{setQuery(e.target.value);setPage(0)}} style={{width:"100%",padding:10,marginBottom:12}}/>
    <div style={{display:"flex",flexWrap:"wrap",gap:10,marginBottom:12}}>
     <label style={{flex:"1 1 190px",fontSize:13}}>目的地分类
      <select aria-label="目的地分类" value={destination} onChange={e=>{setDestination(e.target.value);setPage(0)}} style={{display:"block",width:"100%",padding:9}}>
       {["全部目的地",...DESTINATIONS.map(([name])=>name),"其他目的地","未分类"].map(name=><option key={name} value={name}>{name}（{name==="全部目的地"?items.length:items.filter(x=>getDestination(x)===name).length}）</option>)}
      </select>
     </label>
     <label style={{flex:"1 1 190px",fontSize:13}}>图片用途
      <select aria-label="图片用途" value={purpose} onChange={e=>{setPurpose(e.target.value);setPage(0)}} style={{display:"block",width:"100%",padding:9}}>
       {["全部用途",...PURPOSES.map(([name])=>name),"其他图片","未分类"].map(name=><option key={name} value={name}>{name}（{name==="全部用途"?items.length:items.filter(x=>getPurpose(x)===name).length}）</option>)}
      </select>
     </label>
     <button type="button" onClick={()=>{setQuery("");setDestination("全部目的地");setPurpose("全部用途");setPage(0)}}>重置筛选</button>
    </div>
    <p style={{fontSize:12,color:"#64748b"}}>目的地由管理员手动设置；图片用途按新闻引用及上传文件夹自动分类，手动分类优先。修改后的分类由所有管理员共享，原图 URL 不变。</p>
    {loading&&<p>正在读取已上传图片，请稍候…</p>}
    {error&&<p role="alert" style={{color:"#b91c1c"}}>{error}</p>}
    {notice&&<p>{notice}</p>}
    {!loading&&<div style={{display:"flex",alignItems:"center",gap:12,flexWrap:"wrap",margin:"10px 0",fontSize:13}}>
     <span>找到 {filtered.length} 张图片 · 已选 {selectedPaths.length} 张</span>
     <label style={{display:"inline-flex",alignItems:"center",gap:5,cursor:"pointer"}}><input type="checkbox" checked={allShownSelected} disabled={!shown.length||bulkSaving} onChange={e=>setSelectedPaths(prev=>e.target.checked?Array.from(new Set([...prev,...shown.map(x=>x.path)])):prev.filter(path=>!shown.some(x=>x.path===path)))}/>全选当前页</label>
     <button type="button" disabled={!selectedPaths.length||!tagReady||bulkSaving} onClick={()=>{setEditingPath(null);setEditDestination("__keep__");setEditPurpose("__keep__");setBulkEditing(true)}} style={{width:"auto",padding:"7px 12px",borderRadius:6,background:"#164e81",color:"white"}}>批量分类</button>
     <button type="button" disabled={!selectedPaths.length||bulkSaving} onClick={()=>{setSelectedPaths([]);setBulkEditing(false)}} style={{width:"auto",padding:"7px 12px"}}>取消选择</button>
    </div>}
    <div style={{display:"grid",gridTemplateColumns:`repeat(auto-fill,minmax(${fullscreen?165:125}px,1fr))`,gap:12}}>
     {shown.map(item=><div key={item.path} style={{padding:6,border:selectedPaths.includes(item.path)?"2px solid #2563eb":"1px solid #ddd",borderRadius:8,background:"#fff",minWidth:0,position:"relative"}}><label title="勾选图片用于批量分类" style={{display:"flex",alignItems:"center",gap:4,fontSize:11,marginBottom:5,cursor:"pointer"}}><input type="checkbox" aria-label={"批量选择 "+item.name} checked={selectedPaths.includes(item.path)} disabled={bulkSaving} onChange={e=>setSelectedPaths(prev=>e.target.checked?Array.from(new Set([...prev,item.path])):prev.filter(path=>path!==item.path))}/>选择</label><button type="button" title={"使用 "+item.path} onClick={()=>{onSelect(item.url);setOpen(false)}} style={{padding:0,border:0,background:"transparent",width:"100%",cursor:"pointer"}}>
      <img src={item.url} alt={item.name} loading="lazy" style={{width:"100%",height:fullscreen?140:100,objectFit:"cover",borderRadius:5}}/>
      <span style={{display:"block",fontSize:11,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{item.name}</span>
     </button><span style={{display:"block",fontSize:11,color:"#64748b",marginTop:4}}>{getDestination(item)} · {getPurpose(item)}</span>
     <div style={{display:"flex",gap:6,marginTop:5,flexWrap:"wrap"}}><button type="button" disabled={!tagReady||!!deletingPath} onClick={()=>openTag(item)} style={{width:"auto",padding:"3px 9px",border:"1px solid #b6c5d6",borderRadius:5,background:"#f1f5f9",fontSize:12}}>分类</button><button type="button" disabled={!!deletingPath} onClick={()=>void deleteImage(item)} style={{width:"auto",padding:"3px 9px",border:"1px solid #dc2626",borderRadius:5,background:"#fff1f2",color:"#b91c1c",fontSize:12}}>{deletingPath===item.path?"删除中…":"删除"}</button></div></div>)}
    </div>
    {bulkEditing&&<div role="group" aria-label="批量设置图片分类" style={{position:"sticky",bottom:0,zIndex:2,marginTop:12,padding:14,background:"#eff6ff",border:"1px solid #93c5fd",borderRadius:8,boxShadow:"0 0 10px #cbd5e1"}}>
     <strong>批量设置分类 · {selectedPaths.length} 张图片</strong>
     <p style={{fontSize:12}}>未修改的字段保持原分类。只更新分类记录，不移动或删除图片。</p>
     <div style={{display:"flex",gap:10,flexWrap:"wrap"}}>
      <label style={{flex:"1 1 180px"}}>目的地<select value={editDestination} onChange={e=>setEditDestination(e.target.value)} style={{display:"block",width:"100%",padding:8}}>{[["__keep__","保持原分类"],["","未分类"],...DESTINATIONS.map(([name])=>[name,name]),["其他目的地","其他目的地"]].map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
      <label style={{flex:"1 1 180px"}}>图片用途<select value={editPurpose} onChange={e=>setEditPurpose(e.target.value)} style={{display:"block",width:"100%",padding:8}}>{[["__keep__","保持原分类"],["","未分类"],...PURPOSES.map(([name])=>[name,name]),["其他图片","其他图片"]].map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
     </div>
     <div style={{display:"flex",gap:10,marginTop:10}}>
      <button type="button" disabled={bulkSaving||!selectedPaths.length||(editDestination==="__keep__"&&editPurpose==="__keep__")} onClick={()=>void saveBulkTags()} style={{width:"auto",padding:"8px 14px",background:"#164e81",color:"#fff",borderRadius:6}}>{bulkSaving?"保存中…":"保存 "+selectedPaths.length+" 张图片分类"}</button>
      <button type="button" disabled={bulkSaving} onClick={()=>setBulkEditing(false)}>取消</button>
     </div>
    </div>}
    {editingPath&&<div role="group" aria-label="编辑图片分类" style={{position:"sticky",bottom:0,marginTop:12,padding:14,background:"#f1f5f9",border:"1px solid #94a3b8",borderRadius:8,boxShadow:"0 0 10px #cbd5e1"}}>
     <strong style={{display:"block",marginBottom:8}}>设置共享分类</strong>
     <p style={{fontSize:12,wordBreak:"break-all"}}>{editingPath}</p>
     <div style={{display:"flex",gap:10,flexWrap:"wrap"}}>
      <label style={{flex:"1 1 180px"}}>目的地
       <select value={editDestination} onChange={e=>setEditDestination(e.target.value)} style={{display:"block",width:"100%",padding:8}}>
        {["",...DESTINATIONS.map(([name])=>name),"其他目的地"].map(x=><option key={x} value={x}>{x||"未分类"}</option>)}
       </select>
      </label>
      <label style={{flex:"1 1 180px"}}>图片用途
       <select value={editPurpose} onChange={e=>setEditPurpose(e.target.value)} style={{display:"block",width:"100%",padding:8}}>
        {["",...PURPOSES.map(([name])=>name),"其他图片"].map(x=><option key={x} value={x}>{x||"未分类"}</option>)}
       </select>
      </label>
     </div>
     <div style={{display:"flex",gap:10,marginTop:10}}>
      <button type="button" disabled={savingTag} onClick={()=>void saveTag()} style={{width:"auto",padding:"7px 14px",background:"#164e81",color:"#fff",borderRadius:6}}>{savingTag?"保存中…":"保存分类"}</button>
      <button type="button" onClick={()=>setEditingPath(null)} style={{width:"auto",padding:"7px 14px"}}>取消</button>
     </div>
    </div>}
    {!loading&&filtered.length>36&&<div style={{display:"flex",gap:12,alignItems:"center",justifyContent:"center",marginTop:16}}>
     <button type="button" disabled={page===0} onClick={()=>setPage(p=>Math.max(0,p-1))}>上一页</button><span>{page+1} / {Math.ceil(filtered.length/36)}</span><button type="button" disabled={(page+1)*36>=filtered.length} onClick={()=>setPage(p=>p+1)}>下一页</button>
    </div>}
   </div>
  </div>,document.body)}
 </>;
}
