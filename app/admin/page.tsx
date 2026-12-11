"use client";
import { optimizePhotoUpload } from "../../utils/optimizePhotoUpload";
import {compressReviewPhoto} from "../../utils/compressReviewPhoto";

import { Fragment, FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import WeComRoster from "./WeComRoster";
import type { Session } from "@supabase/supabase-js";
import { createClient } from "../../utils/supabase/client";
import ModerationManager from "./ModerationManager";
import AdminNotifications from "./AdminNotifications";
import MediaPicker from "./MediaPicker";
import AdminAccountManager from "./AdminAccountManager";

const sections = [
  ["控制台", "dashboard"],
  ["网站设置", "site_settings"],
  ["首页管理", "homepage_sections"],
  ["游客评论", "reviews"],
  ["关于我们", "about_us"],
  ["联系方式", "contact_us"],
  ["目的地管理", "destinations"],
  ["旅游线路", "tours"],
  ["旅行攻略", "travel_guides"],
  ["旅游新闻", "travel_news"],
  ["客户咨询", "inquiries"],
  ["客户管理", "customers"],
  ["订单管理", "bookings"],
] as const;

type TableName = Exclude<(typeof sections)[number][1], "dashboard" | "about_us" | "contact_us" | "reviews" | "travel_news">;
type RecordRow = Record<string, unknown>;

const editableTables = new Set(["site_settings", "homepage_sections", "destinations", "tours", "travel_guides"]);
const heroPages=[["home","首页"],["tours","Tours 页面"],["destinations","Destinations 页面"],["travel-guide","Travel Guide 页面"],["about","About Us 页面"],["contact","Contact Us 页面"],["quote","Plan Your Trip 页面"],["reviews","Reviews 评论页面"]] as const;
function navIcon(key: string) {
  const icons: Record<string, string> = {
    dashboard: "⌂", site_settings: "⚙", homepage_sections: "◇", about_us: "◎", contact_us: "☎", destinations: "✦",
    tours: "✈", travel_guides: "▤", travel_news:"▦", reviews:"★", inquiries: "✉", customers: "♟", bookings: "✓",
  };
  return icons[key] ?? "•";
}


function formatValue(value: unknown) {
  if (value == null) return "—";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

export default function AdminPage() {
  const supabase = useMemo(() => createClient(), []);
  const [session, setSession] = useState<Session | null>(null);
  const [ownerAllowed,setOwnerAllowed]=useState(false);
  const [accountPanel,setAccountPanel]=useState(false);
  useEffect(()=>{let cancelled=false;setOwnerAllowed(false);setAccountPanel(false);if(session){supabase.functions.invoke("admin-accounts",{body:{action:"check"}}).then(({data,error})=>{if(!cancelled&&!error&&data?.allowed===true)setOwnerAllowed(true);}).catch(()=>{});}return()=>{cancelled=true;};},[supabase,session?.user.id]);
  const [checking, setChecking] = useState(true);
  const [active, setActive] = useState<(typeof sections)[number][1]>("dashboard");
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("inquiry")) setActive("inquiries");
  }, []);
  const [sectionReset, setSectionReset] = useState(0);
  const navigateSection = (key: (typeof sections)[number][1]) => {
    setAccountPanel(false);
    if (key === active && !accountPanel) {
      if (!window.confirm("返回栏目首页？尚未保存的编辑内容将丢失。")) return;
      setSectionReset(n => n + 1);
      if (key !== "dashboard" && key !== "about_us" && key !== "contact_us" && key !== "reviews") {
        void loadTable(key === "travel_news" ? "travel_guides" : key);
      }
      return;
    }
    setActive(key);
  };
  const [rows, setRows] = useState<RecordRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setChecking(false);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setChecking(false);
    });
    return () => data.subscription.unsubscribe();
  }, [supabase]);

  const loadTable = useCallback(async (table: TableName) => {
    setLoading(true);
    setMessage("");
    const { data, error } = table==="travel_guides" ? await supabase.from(table).select("*").order("created_at",{ascending:false}).limit(500) : table === "inquiries" ? await supabase.from(table).select("*").order("created_at", { ascending: false }).limit(50) : await supabase.from(table).select("*").limit(50);
    const loadedRows=(data as RecordRow[] | null) ?? [];
    const orderedRows=[...loadedRows].sort((a,b)=>{
      if(table==="travel_guides"){
        const at=Date.parse(String(a.updated_at??a.created_at??""));
        const bt=Date.parse(String(b.updated_at??b.created_at??""));
        const aHas=Number.isFinite(at),bHas=Number.isFinite(bt);
        if(aHas&&bHas&&at!==bt)return bt-at;
        if(aHas!==bHas)return aHas?-1:1;
      }
      const av=Number(a.sort_order??a.display_order);
      const bv=Number(b.sort_order??b.display_order);
      const aHas=Number.isFinite(av),bHas=Number.isFinite(bv);
      if(aHas&&bHas&&av!==bv)return av-bv;
      if(aHas!==bHas)return aHas?-1:1;
      return String(a.name??a.title??a.section_name??"").localeCompare(String(b.name??b.title??b.section_name??""));
    });
    setRows(orderedRows);
    if (error) setMessage(error.message);
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    if (session && active !== "dashboard" && active !== "about_us" && active !== "contact_us" && active !== "reviews") loadTable(active==="travel_news"?"travel_guides":active);
  }, [active, loadTable, session]);

  if (checking) return <main className="adminGate"><div className="adminLogin"><b className="adminLogo">SCT</b><p>正在验证登录状态…</p></div></main>;
  if (!session) return <Login />;

  const title = sections.find((item) => item[1] === active)?.[0] ?? "控制台";

  return <main className="adminShell">
    <aside className="adminSidebar">
      <div className="adminBrand"><span>S<span>C</span>T</span><div><b>SEEK CHINA</b><small>管理后台</small></div></div>
      <nav aria-label="Admin navigation">{sections.map(([label, key]) => <button className={!accountPanel && active === key ? "active" : ""} key={key} onClick={() => navigateSection(key)}><span>{navIcon(key as string)}</span>{label}</button>)}{ownerAllowed&&<button className={accountPanel?"active":""} onClick={()=>setAccountPanel(true)}><span>♟</span>管理员管理</button>}</nav>
      <div className="adminAccount"><small>当前登录</small><span title={session.user.email}>{session.user.email}</span><button onClick={() => supabase.auth.signOut()}>退出登录</button></div>
    </aside>
    <section className="adminWorkspace">
      <header className="adminHeader"><div><p>SEEK CHINA TRAVEL</p><h1>{accountPanel&&ownerAllowed?"管理员管理":title}</h1></div><div className="sctAdminHeaderActions"><AdminNotifications userId={session.user.id} onNavigate={navigateSection}/><span className="adminStatus"><i /> 数据库已连接</span></div></header>
      <Fragment key={`${active}:${sectionReset}`}>
      {accountPanel&&ownerAllowed ? <AdminAccountManager supabase={supabase}/> : active === "dashboard" ? <控制台 onNavigate={navigateSection} /> : active === "homepage_sections" ? <HeroManager rows={rows} onRefresh={() => loadTable("homepage_sections")} /> : active === "destinations" ? <DestinationManager rows={rows} loading={loading} message={message} onRefresh={() => loadTable("destinations")} /> : active === "tours" ? <TourManager rows={rows} loading={loading} message={message} onRefresh={() => loadTable("tours")} /> : active === "site_settings" ? <SiteChromeManager /> : active === "about_us" ? <AboutManager /> : active === "contact_us" ? <ContactManager /> : active === "reviews" ? <ReviewManager /> : active === "travel_guides" ? <GuideManager rows={rows.filter(r=>r.category!=="China Travel Updates")} loading={loading} message={message} onRefresh={() => loadTable("travel_guides")} /> : active === "travel_news" ? <GuideManager newsMode rows={rows.filter(r=>r.category==="China Travel Updates")} loading={loading} message={message} onRefresh={() => loadTable("travel_guides")} /> : active === "inquiries" ? <InquiryManager rows={rows} loading={loading} message={message} onRefresh={() => loadTable("inquiries")} /> : active === "bookings" ? <BookingManager rows={rows} loading={loading} message={message} onRefresh={() => loadTable("bookings")} /> : <Collection table={active} title={title} rows={rows} loading={loading} message={message} onRefresh={() => loadTable(active)} />}
      </Fragment>
    </section>
  </main>;
}

function ReviewManager(){return <><ModerationManager/><LegacyReviewManager/></>}
function LegacyReviewManager(){const supabase=useMemo(()=>createClient(),[]);const blank=()=>({name:"",country:"",route:"",text:"",published:true,featured_reviews:false,avatar_url:"",images:[] as string[]});const [reviews,setReviews]=useState<any[]>([]);const [msg,setMsg]=useState("");useEffect(()=>{supabase.from("homepage_sections").select("content").eq("section_key","home:reviews").maybeSingle().then(({data})=>{if(data?.content)try{const x=typeof data.content==="string"?JSON.parse(data.content):data.content;setReviews(Array.isArray(x?.reviews)?x.reviews:[])}catch{}})},[supabase]);async function save(){const manualCount=reviews.filter((v:any)=>v.featured_reviews===true&&v.published!==false&&String(v.text??"").trim()).length;const {count,error:countError}=await supabase.from("traveler_reviews").select("id",{count:"exact",head:true}).eq("status","approved").eq("featured_reviews",true);if(countError){setMsg("无法核对 Reviews 置顶数量："+countError.message);return;}if(manualCount+(count??0)>3){setMsg(`Reviews 最多置顶 3 条，目前手动评论 ${manualCount} 条、游客提交评论 ${count??0} 条。请先取消多余置顶。`);return;}const {data}=await supabase.from("homepage_sections").select("id").eq("section_key","home:reviews").maybeSingle();const payload={section_key:"home:reviews",section_name:"首页游客评论",title:"Traveler Stories",content:JSON.stringify({reviews}),is_active:true};const {error}=data?.id?await supabase.from("homepage_sections").update(payload).eq("id",data.id):await supabase.from("homepage_sections").insert(payload);setMsg(error?"保存失败："+error.message:"游客评论已保存并同步到首页。")}function patch(i:number,key:string,value:any){setReviews(x=>x.map((r,n)=>n===i?{...r,[key]:value}:r))}async function uploadAvatar(i:number,file?:File){if(!file)return;if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>8*1024*1024){setMsg("请选择 8MB 以内的 JPG、PNG 或 WebP 头像");return;}try{setMsg("正在处理头像…");const img=await createImageBitmap(file);const side=Math.min(img.width,img.height);const canvas=document.createElement("canvas");canvas.width=320;canvas.height=320;canvas.getContext("2d")?.drawImage(img,(img.width-side)/2,(img.height-side)/2,side,side,0,0,320,320);img.close();const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error("压缩失败")),"image/webp",.78));const path="manual/"+crypto.randomUUID()+".webp";const {error}=await supabase.storage.from("review-avatars").upload(path,blob,{contentType:"image/webp"});if(error)throw error;patch(i,"avatar_url",supabase.storage.from("review-avatars").getPublicUrl(path).data.publicUrl);setMsg("头像已上传，请点击「保存游客评论」。");}catch(e){setMsg("头像上传失败："+(e instanceof Error?e.message:String(e)));}}async function uploadShots(i:number,files?:FileList|null){if(!files?.length)return;setMsg("正在上传评论截图…");const current=Array.isArray(reviews[i]?.images)?reviews[i].images:[];const added:string[]=[];for(const file of Array.from(files)){let compressed:File;try{compressed=await compressReviewPhoto(file)}catch(e){setMsg(e instanceof Error?e.message:"图片压缩失败");return;}const path="reviews/"+Date.now()+"-"+Math.random().toString(36).slice(2,7)+"-"+compressed.name;const {error}=await supabase.storage.from("website-media").upload(path,compressed,{contentType:"image/webp"});if(error){setMsg("上传失败："+error.message);return}const {data}=supabase.storage.from("website-media").getPublicUrl(path);added.push(data.publicUrl)}patch(i,"images",[...current,...added]);setMsg("截图已上传，请点击「保存游客评论」。")}return <section className="adminPanel"><header><div><h2>游客评论</h2><p>首页最多展示前 3 条已发布的真实游客评价；Reviews 页面最多置顶 3 条评论。每条评论可上传多张原始评论截图。</p></div><button className="adminPrimary" onClick={()=>setReviews(x=>[...x,blank()])}>＋ 添加评论</button></header>{reviews.map((r,i)=><div className="destinationCard" key={i}><div className="destinationCardTitle"><b>评论 {i+1}</b><button className="danger" onClick={()=>setReviews(x=>x.filter((_,n)=>n!==i))}>删除</button></div><div className="destinationFormGrid"><label><span>游客姓名</span><input value={r.name||""} onChange={e=>patch(i,"name",e.target.value)}/></label><label><span>国家 / 地区</span><input value={r.country||""} onChange={e=>patch(i,"country",e.target.value)}/></label><label><span>游览线路 / 目的地</span><input value={r.route||""} onChange={e=>patch(i,"route",e.target.value)}/></label><label><span>发布到首页</span><input type="checkbox" checked={r.published!==false} onChange={e=>patch(i,"published",e.target.checked)}/></label><label><span>Reviews 页面置顶</span><input type="checkbox" checked={r.featured_reviews===true} onChange={e=>{if(e.target.checked&&reviews.filter((v:any)=>v.featured_reviews===true).length>=3){setMsg("Reviews 页面最多置顶 3 条后台添加的评论。");return;}patch(i,"featured_reviews",e.target.checked);setMsg("置顶设置已修改，请点击「保存游客评论」。")}}/></label></div><div style={{display:"flex",alignItems:"center",gap:14,flexWrap:"wrap",margin:"16px 0"}}><span style={{width:64,height:64,borderRadius:"50%",background:"#e8f0fa",display:"grid",placeItems:"center",overflow:"hidden",fontWeight:700}}>{r.avatar_url?<img src={r.avatar_url} alt={r.name||"游客头像"} style={{width:"100%",height:"100%",objectFit:"cover"}}/>:String(r.name||"T").charAt(0).toUpperCase()}</span><label><span>客人头像（须经本人授权）</span><input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{void uploadAvatar(i,e.target.files?.[0]);e.currentTarget.value="";}}/></label>{r.avatar_url&&<button type="button" onClick={()=>{patch(i,"avatar_url","");setMsg("头像已移除，请保存游客评论。")}}>移除头像</button>}</div><label className="reviewTextField"><span>英文评论正文</span><textarea rows={8} value={r.text||""} onChange={e=>patch(i,"text",e.target.value)}/></label><label><span>评论截图（可多选上传）</span><input type="file" multiple accept="image/jpeg,image/png,image/webp,image/avif" onChange={e=>uploadShots(i,e.target.files)}/></label>{Array.isArray(r.images)&&r.images.length>0&&<div className="reviewAdminShots">{r.images.map((src:string,n:number)=><div key={n}><img src={src} alt=""/><button type="button" className="danger" onClick={()=>patch(i,"images",r.images.filter((_:string,x:number)=>x!==n))}>删除</button></div>)}</div>}</div>)}{msg&&<p className="tourSuccess">{msg}</p>}<button className="adminPrimary" onClick={save}>保存游客评论</button></section>}

function ContactManager(){const supabase=useMemo(()=>createClient(),[]);const base={introEyebrow:"LET'S TALK",introTitle:"Planning a trip to China?",introText:"Tell us what you have in mind. Our China-based travel team can help with private journeys, tailor-made itineraries and practical questions before you travel.",email:"hello@seekchinatravel.com",whatsapp:"",phone:"",address:"China",hours:"Monday – Sunday · 09:00 – 21:00 China Time",response:"We usually reply within 24 hours.",noteTitle:"Start with a simple idea.",noteText:"You do not need a finished itinerary. Tell us your preferred destinations, travel dates, group size and the experiences that matter to you. We will help shape the journey from there.",ctaTitle:"Ready to plan your China journey?",ctaText:"Share a few details with us and our team will help you take the next step."};const [d,setD]=useState(base);const [msg,setMsg]=useState("");useEffect(()=>{supabase.from("homepage_sections").select("content").eq("section_key","page:contact").maybeSingle().then(({data})=>{if(data?.content)try{setD({...base,...(typeof data.content==="string"?JSON.parse(data.content):data.content)})}catch{}})},[supabase]);async function save(){const {data}=await supabase.from("homepage_sections").select("id").eq("section_key","page:contact").maybeSingle();const payload={section_key:"page:contact",section_name:"Contact Us 页面",title:"Contact Us",content:JSON.stringify(d),is_active:true};const {error}=data?.id?await supabase.from("homepage_sections").update(payload).eq("id",data.id):await supabase.from("homepage_sections").insert(payload);setMsg(error?"保存失败："+error.message:"联系方式已保存并同步到前台。")}const field=(label:string,key:keyof typeof base,area=false)=><label><span>{label}</span>{area?<textarea rows={4} value={d[key]} onChange={e=>setD({...d,[key]:e.target.value})}/>:<input value={d[key]} onChange={e=>setD({...d,[key]:e.target.value})}/>}</label>;return <section className="adminPanel"><header><div><h2>联系方式</h2><p>管理 Contact Us 页面联系方式和说明文字。顶部 Hero 在「首页管理 → Contact Us 页面」修改。</p></div><a href="/contact" target="_blank" rel="noreferrer">查看前台 ↗</a></header><div className="destinationCard"><div className="destinationFormGrid">{field("小标题","introEyebrow")}{field("主标题","introTitle")}{field("介绍文字","introText",true)}{field("Email","email")}{field("WhatsApp（建议填写国际区号）","whatsapp")}{field("联系电话","phone")}{field("所在地区 / 地址","address")}{field("服务时间","hours")}{field("回复时间说明","response")}{field("说明板块标题","noteTitle")}{field("说明板块正文","noteText",true)}{field("底部 CTA 标题","ctaTitle")}{field("底部 CTA 正文","ctaText",true)}</div>{msg&&<p className="tourSuccess">{msg}</p>}<button className="adminPrimary" onClick={save}>保存联系方式</button></div></section>}

function AboutManager(){const supabase=useMemo(()=>createClient(),[]);const base={heroEyebrow:"ABOUT SEEK CHINA TRAVEL",heroTitle:"China, made personal.",heroText:"We are a China-based travel team creating private and tailor-made journeys for international travelers who want to experience the country with more ease, depth and confidence.",heroButton:"Plan Your China Trip →",heroLink:"/quote",mainImage:"",smallImage:"",storyEyebrow:"WHO WE ARE",storyTitle:"Local knowledge. Thoughtful journeys.",storyText:"",visualEyebrow:"BEYOND THE LANDMARKS",visualTitle:"See more of the China in between.",visualImage:"",detailContent:"",stats:[["15+","Locations"],["500+","Professional Guides"],["120,000+","Travelers Served Annually"],["140+","Selected Hotels & Stays"]],values:[["China-based expertise","Planning grounded in local destination knowledge, logistics and real travel experience."],["Designed around you","Private and flexible journeys shaped around your dates, pace, interests and travel style."],["Clear & dependable","Thoughtful arrangements, clear inclusions and support from planning through your journey."],["More than sightseeing","We help travelers connect with China's culture, landscapes, food and everyday life."]],approachEyebrow:"OUR APPROACH",approachTitle:"Discover China.\nYour Way.",approachText:"",ctaEyebrow:"START YOUR JOURNEY",ctaTitle:"Ready to see China differently?",ctaText:"",teamEyebrow:"OUR PEOPLE",teamTitle:"Core Team",teamText:"Meet the people behind SEEK CHINA TRAVEL.",team:[["","",""],["","",""],["","",""],["","",""]]};const [d,setD]=useState<any>(base);const [msg,setMsg]=useState("");useEffect(()=>{supabase.from("homepage_sections").select("content").eq("section_key","page:about").maybeSingle().then(({data})=>{if(data?.content)try{setD({...base,...(typeof data.content==="string"?JSON.parse(data.content):data.content)})}catch{}})},[supabase]);async function upload(key:string,file?:File){if(!file)return;const safe=file.name.replace(/[^a-zA-Z0-9._-]/g,"-");const path="about/"+Date.now()+"-"+safe;const {error}=await supabase.storage.from("website-media").upload(path, await optimizePhotoUpload(file));if(error){setMsg(error.message);return}const {data}=supabase.storage.from("website-media").getPublicUrl(path);setD((x:any)=>({...x,[key]:data.publicUrl}));setMsg("图片已上传，请点击保存。")}async function save(){const {data}=await supabase.from("homepage_sections").select("id").eq("section_key","page:about").maybeSingle();const payload={section_key:"page:about",section_name:"About Us 页面",title:"About Us",content:JSON.stringify(d),is_active:true};const {error}=data?.id?await supabase.from("homepage_sections").update(payload).eq("id",data.id):await supabase.from("homepage_sections").insert(payload);setMsg(error?"保存失败："+error.message:"About Us 已保存并同步到前台。")}const field=(label:string,key:string,area=false)=><label><span>{label}</span>{area?<textarea rows={4} value={d[key]||""} onChange={e=>setD({...d,[key]:e.target.value})}/>:<input value={d[key]||""} onChange={e=>setD({...d,[key]:e.target.value})}/>}</label>;const image=(label:string,key:string)=><div style={{minWidth:0}}><label style={{display:"block"}}><span>{label}</span>{d[key]&&<img src={d[key]} alt="" style={{width:"100%",height:120,objectFit:"cover",marginBottom:8,borderRadius:8}}/>}</label><div style={{display:"flex",alignItems:"center",flexWrap:"wrap",gap:10,marginTop:8}}><label style={{display:"inline-flex",alignItems:"center",width:"auto",minWidth:0,flex:"0 0 auto",padding:"7px 12px",border:"1px solid #cbd5e1",borderRadius:7,background:"#f8fafc",color:"#163b60",fontSize:13,cursor:"pointer"}}>上传新图片<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={e=>upload(key,e.target.files?.[0])} style={{display:"none"}}/></label><MediaPicker onSelect={url=>setD((x:any)=>({...x,[key]:url}))}/></div></div>;return <section className="adminPanel"><header><div><h2>About Us 页面</h2><p>管理公司故事、图片和品牌理念。顶部 Hero 请在「首页管理 → About Us 页面」统一修改。</p></div><a href="/about" target="_blank" rel="noreferrer">查看前台 ↗</a></header><div className="destinationCard"><div className="destinationFormGrid">{image("公司故事主图","mainImage")}{image("公司故事叠加小图","smallImage")}{field("Who We Are 小标题","storyEyebrow")}{field("Who We Are 标题","storyTitle")}{field("公司简介正文","storyText",true)}{image("中间全宽背景图","visualImage")}{field("中间图片小标题","visualEyebrow")}{field("中间图片标题","visualTitle")}{d.values.map((v:any[],i:number)=><div key={i} style={{display:"grid",gap:8}}><b>理念 {i+1}</b><input value={v[0]} onChange={e=>{const x=d.values.map((z:any[])=>[...z]);x[i][0]=e.target.value;setD({...d,values:x})}}/><textarea rows={3} value={v[1]} onChange={e=>{const x=d.values.map((z:any[])=>[...z]);x[i][1]=e.target.value;setD({...d,values:x})}}/></div>)}<div style={{gridColumn:"1/-1"}}><b style={{display:"block",marginBottom:10}}>SCT 数据展示</b><p style={{margin:"0 0 12px",color:"#708494",fontSize:12}}>显示在 01–04 品牌理念下方。数字和说明都可以直接修改。</p><div className="chromeFooterGrid">{d.stats.map((v:any[],i:number)=><div key={i} style={{display:"grid",gap:8}}><input value={v[0]} placeholder="数字，例如 15+" onChange={e=>{const x=d.stats.map((z:any[])=>[...z]);x[i][0]=e.target.value;setD({...d,stats:x})}}/><input value={v[1]} placeholder="说明，例如 Locations" onChange={e=>{const x=d.stats.map((z:any[])=>[...z]);x[i][1]=e.target.value;setD({...d,stats:x})}}/></div>)}</div></div><div style={{gridColumn:"1/-1"}}><b style={{display:"block",marginBottom:10}}>详细介绍</b><p style={{margin:"0 0 12px",color:"#708494",fontSize:12}}>显示在 01–04 品牌理念下方，可使用标题、段落、列表、链接和图片。</p><RichTextEditor label="详细介绍" value={d.detailContent||""} onChange={(html)=>setD({...d,detailContent:html})}/></div><div style={{gridColumn:"1/-1"}}><b style={{display:"block",marginBottom:10}}>Core Team 团队成员</b><p style={{margin:"0 0 12px",color:"#708494",fontSize:12}}>图片、姓名、职位、服务语言和英文个人介绍均可单独编辑；语言请按实际能力填写，个人介绍建议 15–25 个英文单词。留空时前台不显示。</p>{field("团队小标题","teamEyebrow")}{field("团队标题","teamTitle")}{field("团队说明","teamText",true)}<div style={{display:"flex",justifyContent:"flex-end",margin:"12px 0"}}><button type="button" className="adminPrimary" onClick={()=>setD((prev:any)=>({...prev,team:[...(prev.team||[]),["","","","",""]]}))}>＋ 增加成员</button></div><div className="chromeFooterGrid">{(d.team||[]).map((m:any[],i:number)=><div key={i} style={{display:"grid",gap:8}}><div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8}}><b>成员 {i+1}</b><div style={{display:"flex",gap:6}}><button type="button" aria-label={"删除成员 "+(i+1)} title="删除成员" style={{color:"#bd2736"}} onClick={()=>{if(!window.confirm("确定删除成员 "+(i+1)+" 吗？保存 About Us 后才会正式生效。"))return;setD((prev:any)=>({...prev,team:(prev.team||[]).filter((_:any,j:number)=>j!==i)}))}}>删除</button><button type="button" disabled={i===0} aria-label={"将成员 "+(i+1)+" 上移"} title="上移" onClick={()=>{setD((prev:any)=>{const team=(prev.team||[]).map((z:any[])=>[...z]);if(i<=0)return prev;[team[i-1],team[i]]=[team[i],team[i-1]];return {...prev,team}})}}>↑ 上移</button><button type="button" disabled={i===(d.team||[]).length-1} aria-label={"将成员 "+(i+1)+" 下移"} title="下移" onClick={()=>{setD((prev:any)=>{const team=(prev.team||[]).map((z:any[])=>[...z]);if(i>=team.length-1)return prev;[team[i],team[i+1]]=[team[i+1],team[i]];return {...prev,team}})}}>↓ 下移</button></div></div>{m[0]&&<img src={m[0]} alt="" style={{width:"100%",height:150,objectFit:"cover",borderRadius:8}}/>}<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={async e=>{const file=e.target.files?.[0];if(!file)return;const safe=file.name.replace(/[^a-zA-Z0-9._-]/g,"-");const path="about/team-"+i+"-"+Date.now()+"-"+safe;const {error}=await supabase.storage.from("website-media").upload(path, await optimizePhotoUpload(file));if(error){setMsg(error.message);return}const {data}=supabase.storage.from("website-media").getPublicUrl(path);const x=(d.team||[]).map((z:any[])=>[...z]);x[i][0]=data.publicUrl;setD({...d,team:x});setMsg("团队图片已上传，请点击保存 About Us。")}}/><MediaPicker onSelect={url=>setD((prev:any)=>({...prev,team:(prev.team||[]).map((member:any[],index:number)=>index===i?[url,...member.slice(1)]:member)}))}/><input value={m[1]||""} placeholder="姓名" onChange={e=>{const x=(d.team||[]).map((z:any[])=>[...z]);x[i][1]=e.target.value;setD({...d,team:x})}}/><input value={m[2]||""} placeholder="职位" onChange={e=>{const x=(d.team||[]).map((z:any[])=>[...z]);x[i][2]=e.target.value;setD({...d,team:x})}}/><input value={m[3]||""} placeholder="服务语言（例如：English, 中文；按实际能力填写）" aria-label={"成员 "+(i+1)+" 服务语言"} onChange={e=>{const x=(d.team||[]).map((z:any[])=>[...z]);x[i][3]=e.target.value;setD({...d,team:x})}}/><textarea rows={3} value={m[4]||""} placeholder="英文个人介绍（建议 15–25 词）" aria-label={"成员 "+(i+1)+" 英文个人介绍"} onChange={e=>{const x=(d.team||[]).map((z:any[])=>[...z]);x[i][4]=e.target.value;setD({...d,team:x})}}/></div>)}</div></div>{field("Our Approach 小标题","approachEyebrow")}{field("Our Approach 标题","approachTitle")}{field("Our Approach 正文","approachText",true)}{field("底部 CTA 小标题","ctaEyebrow")}{field("底部 CTA 标题","ctaTitle")}{field("底部 CTA 正文","ctaText",true)}</div>{msg&&<p className="tourSuccess">{msg}</p>}<button className="adminPrimary" onClick={save}>保存 About Us</button></div></section>}

function SiteChromeManager(){const supabase=useMemo(()=>createClient(),[]);const base={header:"Home|/\nTours|/tours\nDestinations|/destinations\nTravel Guide|/travel-guide\nAbout Us|/about\nContact Us|/contact",footerExplore:"Tours|/tours\nDestinations|/destinations\nTravel Guide|/travel-guide\nAbout Us|/about",footerPlan:"Tailor-made Trips|/quote\nSmall Groups|/quote\nGet a Quote|/quote",footerConnect:"Email Us|mailto:hello@seekchinatravel.com\nContact Us|/quote",ctaLabel:"Get a Quote",ctaHref:"/quote",footerText:"Meaningful journeys, thoughtfully designed by people who call China home.",footerSlogan:"Discover China. Your Way.",footerPromise:"Private journeys · Local expertise · No forced shopping",tourPromises:"Private & flexible itinerary\nLocal China travel specialists\nClear pricing, no forced shopping",logoUrl:"",reviewReplyAvatarUrl:"",whatsapp:"",floatingContact:true,footerCompanyName:"Hunan Junsi Qinglv International Travel Agency Co., Ltd.",footerLicense:"L-HUN-304307",footerCreditCode:"91430800MACEJ8E49A",footerEmail:"hello@seekchinatravel.com",footerContactText:"Contact our China-based team",footerPaymentImage:"/images/payment-card-networks.svg",footerPaymentNote:"Ask our travel team which payment methods are currently available.",footerCopyright:"© 2026 SEEK CHINA TRAVEL. All rights reserved.",footerTravelLinks:"Tours|/tours\nDestinations|/destinations\nTravel Guide|/travel-guide\nAbout Us|/about",footerSupportLinks:"Contact Us|/contact\nPlan Your Trip|/quote\nTraveler Reviews|/reviews"};const [d,setD]=useState(base);const [msg,setMsg]=useState("");const [saving,setSaving]=useState(false);const [uploading,setUploading]=useState(false);useEffect(()=>{supabase.from("homepage_sections").select("*").eq("section_key","site:chrome").maybeSingle().then(({data})=>{if(!data?.content)return;try{const x=typeof data.content==="string"?JSON.parse(data.content):data.content;const lines=(a:{label:string;href:string}[])=>(a||[]).map(v=>v.label+"|"+v.href).join("\n");setD({...base,header:lines(x.header),footerExplore:lines(x.footerExplore),footerPlan:lines(x.footerPlan),footerConnect:lines(x.footerConnect),ctaLabel:x.headerCta?.label||base.ctaLabel,ctaHref:x.headerCta?.href||base.ctaHref,footerText:x.footerText||base.footerText,footerSlogan:x.footerSlogan||base.footerSlogan,footerPromise:x.footerPromise||base.footerPromise,tourPromises:(x.tourPromises||base.tourPromises.split("\n")).join?((x.tourPromises||base.tourPromises.split("\n")) as string[]).join("\n"):base.tourPromises,logoUrl:x.logoUrl||"",reviewReplyAvatarUrl:x.reviewReplyAvatarUrl||"",whatsapp:x.whatsapp||"",floatingContact:x.floatingContact!==false,footerCompanyName:x.footerCompanyName??base.footerCompanyName,footerLicense:x.footerLicense??base.footerLicense,footerCreditCode:x.footerCreditCode??base.footerCreditCode,footerEmail:x.footerEmail??base.footerEmail,footerContactText:x.footerContactText??base.footerContactText,footerPaymentImage:x.footerPaymentImage??base.footerPaymentImage,footerPaymentNote:x.footerPaymentNote??base.footerPaymentNote,footerCopyright:x.footerCopyright??base.footerCopyright,footerTravelLinks:Array.isArray(x.footerTravelLinks)?lines(x.footerTravelLinks):base.footerTravelLinks,footerSupportLinks:Array.isArray(x.footerSupportLinks)?lines(x.footerSupportLinks):base.footerSupportLinks});}catch{}})},[supabase]);const parse=(v:string)=>v.split("\n").map(x=>x.trim()).filter(Boolean).map(x=>{const n=x.indexOf("|");return{label:(n<0?x:x.slice(0,n)).trim(),href:(n<0?"#":x.slice(n+1)).trim()}});async function uploadLogo(file?:File){if(!file)return;setUploading(true);setMsg("");const safe=file.name.replace(/[^a-zA-Z0-9._-]/g,"-");const path="branding/logo-"+Date.now()+"-"+safe;const {error}=await supabase.storage.from("website-media").upload(path,file);if(error)setMsg("Logo 上传失败："+error.message);else{const {data}=supabase.storage.from("website-media").getPublicUrl(path);setD(v=>({...v,logoUrl:data.publicUrl}));setMsg("Logo 已上传，请点击保存。");}setUploading(false)}async function uploadReplyAvatar(file?:File){if(!file)return;if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>8*1024*1024){setMsg("请选择 8MB 以内的 JPG、PNG 或 WebP 图片");return;}setUploading(true);try{const img=await createImageBitmap(file);const side=Math.min(img.width,img.height);const canvas=document.createElement("canvas");canvas.width=240;canvas.height=240;canvas.getContext("2d")?.drawImage(img,(img.width-side)/2,(img.height-side)/2,side,side,0,0,240,240);img.close();const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error("压缩失败")),"image/webp",.8));const path="branding/reply-avatar-"+crypto.randomUUID()+".webp";const {error}=await supabase.storage.from("website-media").upload(path,blob,{contentType:"image/webp"});if(error)throw error;setD(v=>({...v,reviewReplyAvatarUrl:supabase.storage.from("website-media").getPublicUrl(path).data.publicUrl}));setMsg("头像已上传，请点击保存。");}catch(e){setMsg("上传失败："+(e instanceof Error?e.message:String(e)));}finally{setUploading(false)}}async function uploadPayment(file?:File){if(!file)return;if(!["image/png","image/jpeg","image/webp"].includes(file.type)||file.size>3*1024*1024){setMsg("请选择 3MB 以内的 PNG、JPG 或 WebP 图片");return;}setUploading(true);setMsg("");try{const ext=file.type==="image/png"?"png":file.type==="image/jpeg"?"jpg":"webp";const path="branding/payment-networks-"+crypto.randomUUID()+"."+ext;const {error}=await supabase.storage.from("website-media").upload(path,file,{contentType:file.type});if(error)throw error;setD(v=>({...v,footerPaymentImage:supabase.storage.from("website-media").getPublicUrl(path).data.publicUrl}));setMsg("支付标识已上传，请点击保存网站设置。");}catch(e){setMsg("支付标识上传失败："+(e instanceof Error?e.message:String(e)));}finally{setUploading(false)}}async function save(){setSaving(true);setMsg("");const content={header:parse(d.header),footerExplore:parse(d.footerExplore),footerPlan:parse(d.footerPlan),footerConnect:parse(d.footerConnect),headerCta:{label:d.ctaLabel,href:d.ctaHref},footerText:d.footerText,footerSlogan:d.footerSlogan,footerPromise:d.footerPromise,tourPromises:d.tourPromises.split("\n").map(x=>x.trim()).filter(Boolean),logoUrl:d.logoUrl,reviewReplyAvatarUrl:d.reviewReplyAvatarUrl,whatsapp:d.whatsapp,floatingContact:d.floatingContact,footerCompanyName:d.footerCompanyName,footerLicense:d.footerLicense,footerCreditCode:d.footerCreditCode,footerEmail:d.footerEmail,footerContactText:d.footerContactText,footerPaymentImage:d.footerPaymentImage,footerPaymentNote:d.footerPaymentNote,footerCopyright:d.footerCopyright,footerTravelLinks:parse(d.footerTravelLinks),footerSupportLinks:parse(d.footerSupportLinks)};const {data}=await supabase.from("homepage_sections").select("id").eq("section_key","site:chrome").maybeSingle();const payload={section_key:"site:chrome",section_name:"顶部导航与页脚",title:"Site Navigation",content:JSON.stringify(content),is_active:true};const {error}=data?.id?await supabase.from("homepage_sections").update(payload).eq("id",data.id):await supabase.from("homepage_sections").insert(payload);setMsg(error?"保存失败："+error.message:"已保存，Logo、顶部导航和页脚已同步到前台。");setSaving(false)}const area=(label:string,key:"header"|"footerExplore"|"footerPlan"|"footerConnect"|"footerTravelLinks"|"footerSupportLinks")=><label className="chromeLinkField"><span>{label}</span><textarea rows={5} value={d[key]} onChange={e=>setD({...d,[key]:e.target.value})}/><small>每行一个：显示文字|链接地址</small></label>;return <section className="adminPanel siteChromeAdmin"><header><div><h2>顶部导航与页脚</h2><p>管理网站 Logo、顶部菜单、按钮及底部文字链接。</p></div></header><div className="destinationCard"><div className="siteChromeSection"><div className="destinationCardTitle"><b>品牌 Logo</b><span>上传后同时用于网站顶部和底部。</span></div>{d.logoUrl&&<div className="siteLogoPreview"><img src={d.logoUrl} alt="Current website logo"/></div>}<label className="chromeUpload"><span>上传 Logo</span><input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" disabled={uploading} onChange={e=>uploadLogo(e.target.files?.[0])}/><small>建议使用透明背景 PNG / WebP / SVG。</small></label></div><div className="siteChromeSection"><div className="destinationCardTitle"><b>SCT 官方回复头像</b><span>所有游客评论的官方回复统一使用此头像。</span></div><div style={{display:"flex",alignItems:"center",gap:14,flexWrap:"wrap"}}><span style={{width:56,height:56,borderRadius:"50%",background:"#edf5fc",display:"grid",placeItems:"center",overflow:"hidden",fontWeight:800}}>{d.reviewReplyAvatarUrl?<img src={d.reviewReplyAvatarUrl} alt="SCT 官方回复头像" style={{width:"100%",height:"100%",objectFit:"contain"}}/>:"SCT"}</span><label className="chromeUpload"><span>上传官方回复头像</span><input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading} onChange={e=>{void uploadReplyAvatar(e.target.files?.[0]);e.currentTarget.value="";}}/></label>{d.reviewReplyAvatarUrl&&<button type="button" onClick={()=>setD(v=>({...v,reviewReplyAvatarUrl:""}))}>恢复默认头像</button>}</div><small>建议使用方形 SCT Logo。上传后点击页面底部保存按钮。</small></div><div className="siteChromeSection"><div className="destinationCardTitle"><b>顶部导航</b><span>一行一个菜单，文字和链接分别填写。</span></div>{area("顶部导航菜单","header")}<div className="chromeTwoCols"><label><span>顶部按钮文字</span><input value={d.ctaLabel} onChange={e=>setD({...d,ctaLabel:e.target.value})}/></label><label><span>顶部按钮链接</span><input value={d.ctaHref} onChange={e=>setD({...d,ctaHref:e.target.value})}/></label></div></div><div className="siteChromeSection"><div className="destinationCardTitle"><b>底部 Footer</b><span>管理新版 Footer 的导航、联系链接、品牌信息与支付图片。</span></div><div className="destinationCardTitle"><b>页脚显示内容（直接修改后保存）</b><span>以下字段均会同步到网站 Footer，无需改代码。</span></div><div className="chromeFooterGrid">{area("Quick Links（右侧快捷链接）","footerTravelLinks")}{area("Contact Us（右侧附加链接）","footerSupportLinks")}</div><div className="chromeTwoCols"><label><span>公司英文名称</span><input value={d.footerCompanyName} onChange={e=>setD({...d,footerCompanyName:e.target.value})}/></label><label><span>联系邮箱</span><input type="email" value={d.footerEmail} onChange={e=>setD({...d,footerEmail:e.target.value})}/></label><label><span>旅行社经营许可证号</span><input value={d.footerLicense} onChange={e=>setD({...d,footerLicense:e.target.value})}/></label><label><span>统一社会信用代码</span><input value={d.footerCreditCode} onChange={e=>setD({...d,footerCreditCode:e.target.value})}/></label><label><span>联系区域说明（旧版兼容，当前 Footer 不显示）</span><input value={d.footerContactText} onChange={e=>setD({...d,footerContactText:e.target.value})}/></label><label><span>版权信息</span><input value={d.footerCopyright} onChange={e=>setD({...d,footerCopyright:e.target.value})}/></label></div><div className="siteChromeSection"><div className="destinationCardTitle"><b>支付标识</b><span>可上传你提供的官方原图；仅展示实际可接受的付款方式。</span></div>{d.footerPaymentImage&&<div className="siteLogoPreview"><img src={d.footerPaymentImage} alt="Payment network preview" style={{maxWidth:450,width:"100%",height:"auto"}}/></div>}<label className="chromeUpload"><span>上传支付标识图片</span><input type="file" accept="image/png,image/jpeg,image/webp" disabled={uploading} onChange={e=>{void uploadPayment(e.target.files?.[0]);e.currentTarget.value="";}}/></label><label className="chromeLinkField"><span>支付方式说明（当前 Footer 不显示）</span><input value={d.footerPaymentNote} onChange={e=>setD({...d,footerPaymentNote:e.target.value})}/></label><label className="chromeLinkField"><span>支付标识图片 URL（也可手动修改）</span><input value={d.footerPaymentImage} onChange={e=>setD({...d,footerPaymentImage:e.target.value})}/></label></div><details><summary>旧版页脚字段（保留兼容）</summary><div className="chromeFooterGrid">{area("旧 Explore 链接","footerExplore")}{area("旧 Plan 链接","footerPlan")}{area("旧 Connect 链接","footerConnect")}</div></details><label className="chromeLinkField"><span>底部公司简介</span><textarea rows={3} value={d.footerText} onChange={e=>setD({...d,footerText:e.target.value})}/></label><label className="chromeLinkField"><span>底部品牌标语（当前 Footer 不显示）</span><input value={d.footerSlogan} onChange={e=>setD({...d,footerSlogan:e.target.value})}/></label><label className="chromeLinkField"><span>页脚最底部服务承诺</span><input value={d.footerPromise} onChange={e=>setD({...d,footerPromise:e.target.value})}/><small>例如：Private journeys · Local expertise · No forced shopping</small></label><label className="chromeLinkField"><span>线路详情页右侧服务承诺</span><textarea rows={4} value={d.tourPromises} onChange={e=>setD({...d,tourPromises:e.target.value})}/><small>每行一条，显示在线路详情页右侧 ✓ 列表。</small></label><div className="chromeTwoCols"><label><span>漂浮联系框 WhatsApp</span><input value={d.whatsapp} placeholder="例如 +8613800000000" onChange={e=>setD({...d,whatsapp:e.target.value})}/></label><label><span>漂浮联系框</span><select value={d.floatingContact?"on":"off"} onChange={e=>setD({...d,floatingContact:e.target.value==="on"})}><option value="on">显示</option><option value="off">隐藏</option></select></label></div></div>{msg&&<p className="tourSuccess">{msg}</p>}<button className="adminPrimary" disabled={saving} onClick={save}>{saving?"正在保存…":"保存网站设置"}</button></div></section>}

function Login() {
  const supabase = useMemo(() => createClient(), []);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setMessage("");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setMessage(error.message);
    setBusy(false);
  }
  return <main className="adminGate"><form className="adminLogin" onSubmit={submit}>
    <div className="adminLoginBrand"><b>S<span>C</span>T</b><div>SEEK CHINA<small>网站管理系统</small></div></div>
    <p className="adminKicker">SECURE 管理后台</p><h1>欢迎回来</h1><p>登录后管理 SEEK CHINA TRAVEL 网站。</p>
    <label>邮箱<input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="name@seekchinatravel.com" /></label>
    <label>密码<input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" placeholder="••••••••" /></label>
    {message && <p className="adminError" role="alert">{message}</p>}
    <button className="adminPrimary" disabled={busy}>{busy ? "正在登录…" : "安全登录"}<span>→</span></button>
    <small className="adminSecurity">由 Supabase Auth 提供登录保护，数据权限由 RLS 安全策略控制。</small>
  </form></main>;
}

function 控制台({ onNavigate }: { onNavigate: (key: (typeof sections)[number][1]) => void }) {
  const cards = [["目的地管理", "管理目的地与亮点", "destinations"], ["旅游线路", "管理线路与行程", "tours"], ["客户咨询", "查看新的旅行咨询", "inquiries"]] as const;
  return <><section className="adminWelcome"><div><p>内容与运营</p><h2>一个后台，管理整个网站。</h2><span>集中管理旅游内容、客户咨询和网站运营，英文前台保持不变。</span></div><div className="adminWelcomeMark">中国</div></section>
  <div className="adminQuick"><h2>快捷入口</h2><div>{cards.map(([name, description, key], index) => <button key={name} onClick={() => onNavigate(key)}><b>0{index + 1}</b><h3>{name}</h3><p>{description}</p><span>进入管理 →</span></button>)}</div></div>
  <section className="adminNotice"><span>●</span><div><b>安全稳定</b><p>后台运行于 Cloudflare Pages，Supabase Auth 与 RLS 负责保护数据访问。</p></div></section></>;
}


const destinationLabels: Record<string, string> = {
  name: "目的地英文名称", slug: "URL 标识", country: "国家", region: "所属区域",
  short_description: "简短介绍", description: "详细介绍", content: "详细内容",
  seo_title: "SEO Title", seo_description: "SEO Description",
  hero_image_url: "目的地主图", image_url: "旧图片字段", cover_image_url: "旧图片字段",
  featured_image_url: "旧图片字段", is_featured: "首页推荐", featured: "首页推荐",
  is_published: "发布到网站", published: "发布到网站", sort_order: "显示顺序", display_order: "显示顺序",
};
function destinationLabel(field: string) {
  return destinationLabels[field] ?? field.replaceAll("_", " ");
}
function isImageField(field: string) {
  return /image|photo|banner|cover|thumbnail/i.test(field) && /url|image|photo/i.test(field);
}
function isLongField(field: string, value: unknown) {
  return /description|content|summary|intro|overview/i.test(field) || (typeof value === "string" && value.length > 80);
}


function RichTextEditor({ label, value, onChange, compact = false, uploadFolder = "content" }: { label: string; value: string; onChange: (value: string) => void; compact?: boolean; uploadFolder?: "content" | "travel-news" }) {
  const supabase = useMemo(() => createClient(), []);
  const editorRef = useRef<HTMLDivElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const richEditorRef = useRef<HTMLDivElement>(null);
  const [floatingToolbar, setFloatingToolbar] = useState<{left:number;width:number}|null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [selectedImage, setSelectedImage] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
    if (editorRef.current && editorRef.current.innerHTML !== value) editorRef.current.innerHTML = value;
  }, [value]);

  useEffect(() => {
    function updateFloatingToolbar() {
      const shell = richEditorRef.current;
      const toolbar = toolbarRef.current;
      if (!shell || !toolbar) return;
      const rect = shell.getBoundingClientRect();
      const toolbarHeight = toolbar.offsetHeight || 48;
      const shouldFloat = rect.top < 10 && rect.bottom > toolbarHeight + 20;
      setFloatingToolbar(shouldFloat ? { left: rect.left, width: rect.width } : null);
    }
    updateFloatingToolbar();
    window.addEventListener("scroll", updateFloatingToolbar, { passive: true });
    window.addEventListener("resize", updateFloatingToolbar);
    return () => {
      window.removeEventListener("scroll", updateFloatingToolbar);
      window.removeEventListener("resize", updateFloatingToolbar);
    };
  }, []);

  function sync() {
    onChange(editorRef.current?.innerHTML ?? "");
  }
  function command(name: string, commandValue?: string) {
    editorRef.current?.focus();
    document.execCommand(name, false, commandValue);
    sync();
  }
  function addLink() {
    const url = window.prompt("请输入链接地址，例如 https://example.com");
    if (url) command("createLink", url);
  }
  function styleImage(width?: string, align?: "left" | "center" | "right") {
    if (!selectedImage) return;
    if (width) { selectedImage.style.width = width; selectedImage.style.maxWidth = "100%"; selectedImage.style.height = "auto"; }
    if (align) {
      selectedImage.style.display = "block";
      selectedImage.style.marginLeft = align === "left" ? "0" : align === "center" ? "auto" : "auto";
      selectedImage.style.marginRight = align === "right" ? "0" : align === "center" ? "auto" : "auto";
    }
    sync();
  }
  async function addImage(file?: File) {
    if (!file) return;
    setUploading(true); setError("");
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
    const path = uploadFolder + "/" + Date.now() + "-" + safeName;
    const { error: uploadError } = await supabase.storage.from("website-media").upload(path, await optimizePhotoUpload(file), { upsert: false });
    if (uploadError) setError("图片上传失败：" + uploadError.message);
    else {
      const { data } = supabase.storage.from("website-media").getPublicUrl(path);
      command("insertImage", data.publicUrl);
    }
    setUploading(false);
  }

  return <div className="richField">
    <span className="richLabel">{label}</span>
    <div className="richEditor" ref={richEditorRef}>
      {floatingToolbar && <div className="richToolbarSpacer" />}
      <div ref={toolbarRef} className={"richToolbar"+(floatingToolbar?" richToolbarFloating":"")} style={floatingToolbar?{left:floatingToolbar.left,width:floatingToolbar.width}:undefined} onMouseDown={(e) => { if (e.currentTarget.contains(e.target as Node) && !(e.target as HTMLElement).closest("input, select")) e.preventDefault(); }}>
        <select aria-label="段落样式" defaultValue="p" onChange={(e) => command("formatBlock", e.target.value)}>
          <option value="p">正文</option><option value="h2">标题 2</option><option value="h3">标题 3</option><option value="blockquote">引用</option>
        </select>
        <button type="button" title="粗体" onClick={() => command("bold")}><b>B</b></button>
        <button type="button" title="斜体" onClick={() => command("italic")}><i>I</i></button>
        <button type="button" title="下划线" onClick={() => command("underline")}><u>U</u></button>
        <button type="button" title="项目符号" onClick={() => command("insertUnorderedList")}>• 列表</button>
        <button type="button" title="编号列表" onClick={() => command("insertOrderedList")}>1. 列表</button>
        <button type="button" title="插入链接" onClick={addLink}>🔗 链接</button>
        <label className="richImageButton">{uploading ? "上传中…" : "▧ 图片"}<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" disabled={uploading} onChange={(e) => addImage(e.target.files?.[0])}/></label><MediaPicker label="从素材库插入" onSelect={url=>command("insertImage",url)}/>
        <button type="button" title="撤销" onClick={() => command("undo")}>↶</button>
        <button type="button" title="重做" onClick={() => command("redo")}>↷</button>
        <button type="button" title="清除格式" onClick={() => command("removeFormat")}>清除格式</button>
      </div>
      {selectedImage && <div className="richImageTools"><b>已选择图片</b><span>大小</span>{["25%","50%","75%","100%"].map((size) => <button type="button" key={size} onClick={() => styleImage(size)}>{size}</button>)}<i/><span>对齐</span><button type="button" onClick={() => styleImage(undefined,"left")}>左</button><button type="button" onClick={() => styleImage(undefined,"center")}>居中</button><button type="button" onClick={() => styleImage(undefined,"right")}>右</button><button type="button" className="richImageDone" onClick={() => setSelectedImage(null)}>完成</button></div>}
      <div ref={editorRef} className={"richCanvas"+(compact?" richCanvasCompact":"")} contentEditable suppressContentEditableWarning onInput={sync} onClick={(e) => { const target = e.target as HTMLElement; setSelectedImage(target.tagName === "IMG" ? target as HTMLImageElement : null); }} data-placeholder="在这里编辑英文详细介绍…"/>
    </div>
    {error && <small className="richError">{error}</small>}
    <small className="richHint">支持标题、粗体、斜体、列表、链接和正文图片；点击正文图片可调整 25% / 50% / 75% / 100% 大小及对齐方式。</small>
  </div>;
}

function DestinationManager({ rows, loading, message, onRefresh }: { rows: RecordRow[]; loading: boolean; message: string; onRefresh: () => void }) {
  const supabase = useMemo(() => createClient(), []);
  const [editing, setEditing] = useState<RecordRow | null>(null);
  const [draft, setDraft] = useState<RecordRow>({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState("");
  const [actionMessage, setActionMessage] = useState("");

  function openEditor(row?: RecordRow) {
    setActionMessage("");
    if (row) { setEditing(row); setDraft({ ...row }); return; }
    const inferred = rows[0] ? Object.fromEntries(Object.entries(rows[0])
      .filter(([key]) => !["id","created_at","updated_at"].includes(key))
      .map(([key,value]) => [key, typeof value === "boolean" ? false : key==="author"||key==="author_name" ? "seekchinatravel" : ""])) : {};
    const template: RecordRow = {...inferred,name:"",slug:"",country:String(inferred.country??"China")||"China",short_description:String(inferred.short_description??""),description:String(inferred.description??""),highlights:inferred.highlights??[],hero_image_url:String(inferred.hero_image_url??""),sort_order:Number(inferred.sort_order??0),image_position_x:Number(inferred.image_position_x??50),image_position_y:Number(inferred.image_position_y??50),is_active:typeof inferred.is_active==="boolean"?inferred.is_active:true};
    setEditing({}); setDraft(template);
  }

  async function uploadImage(field: string, file?: File) {
    if (!file) return;
    setUploading(field); setActionMessage("");
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
    const path = "destinations/" + Date.now() + "-" + safeName;
    const { error } = await supabase.storage.from("website-media").upload(path, await optimizePhotoUpload(file), { upsert: false });
    if (error) setActionMessage("图片上传失败：" + error.message);
    else {
      const { data } = supabase.storage.from("website-media").getPublicUrl(path);
      setDraft((current) => ({ ...current, [field]: data.publicUrl }));
    }
    setUploading("");
  }

  async function save() {
    setSaving(true); setActionMessage("");
    const name=String(draft.name??"").trim(); const slug=normalizeSlug(draft.slug||name);
    if(!name){setActionMessage("请先填写目的地英文名称。");setSaving(false);return;}
    if(!slug){setActionMessage("请先填写 URL 标识（slug）。");setSaving(false);return;}
    const country=String(draft.country??"China").trim()||"China";
    const normalizedDraft={...draft,name,slug,country,highlights:draft.highlights??[]};
    const numericFields = new Set(["sort_order","image_position_x","image_position_y"]);
    const payload = Object.fromEntries(Object.entries(normalizedDraft)
      .filter(([key]) => !["id","created_at","updated_at"].includes(key))
      .map(([key,value]) => {
        if (key === "highlights" && (value === "" || value == null)) return [key, []];
        if (numericFields.has(key)) {
          if (value === "" || value == null) return [key, key === "sort_order" ? 0 : 50];
          const numeric = Number(value);
          return [key, Number.isFinite(numeric) ? numeric : (key === "sort_order" ? 0 : 50)];
        }
        return [key, value];
      }));
    const id = editing?.id;
    const query = id == null ? supabase.from("destinations").insert(payload) : supabase.from("destinations").update(payload).eq("id", id);
    const { error } = await query;
    if (error) setActionMessage(error.message); else { setEditing(null); onRefresh(); }
    setSaving(false);
  }

  async function remove(row: RecordRow) {
    if (row.id == null || !confirm("确定删除这个目的地吗？此操作无法撤销。")) return;
    const { error } = await supabase.from("destinations").delete().eq("id", row.id);
    if (error) setActionMessage(error.message); else onRefresh();
  }

  const fields = editing ? Object.keys(draft).filter((key) => !["id","created_at","updated_at"].includes(key)) : [];
  const imageFields: string[] = fields.filter((field) => field === "hero_image_url");
  const toggleFields = fields.filter((field) => typeof draft[field] === "boolean" || /^(is_|featured$|published$)/.test(field));
  const hiddenDestinationFields = ["image_url","cover_image_url","featured_image_url","image_position_x","image_position_y","best_time","recommended_days","highlights"];
  const textFields = fields.filter((field) => !imageFields.includes(field) && !toggleFields.includes(field) && !hiddenDestinationFields.includes(field));
  const seoFields = textFields.filter((field) => field === "seo_title" || field === "seo_description");
  const contentFields = textFields.filter((field) => field !== "seo_title" && field !== "seo_description");
  const primaryFields = contentFields.filter((field) => !isLongField(field,draft[field]));
  const longFields = contentFields.filter((field) => isLongField(field,draft[field]));

  if (editing) return <section className="destinationEditor">
    <header className="destinationEditorHead"><div><button className="adminBack" onClick={() => setEditing(null)}>← 返回目的地列表</button><p>目的地内容编辑</p><h2>{editing.id == null ? "新增目的地" : String(draft.name || "编辑目的地")}</h2><span>后台使用中文操作；游客看到的名称和介绍请填写英文。</span></div><div className="destinationEditorActions"><button onClick={() => setEditing(null)}>取消</button><button className="adminPrimary" disabled={saving || fields.length === 0} onClick={save}>{saving ? "正在保存…" : "保存目的地"}</button></div></header>
    {actionMessage && <div className="adminEmpty error destinationError"><b>操作未完成</b><p>{actionMessage}</p></div>}
    {fields.length === 0 ? <div className="destinationCard"><p>暂时无法读取字段结构，请返回列表刷新后重试。</p></div> : <>
      <div className="destinationCard"><div className="destinationCardTitle"><b>基本信息</b><span>用于前台页面标题、链接、目的地分类和搜索引擎摘要。</span></div><div className="destinationFormGrid">
        {primaryFields.map((field) => <label key={field}><span>{destinationLabel(field)}</span><input value={formatValue(draft[field]) === "—" ? "" : formatValue(draft[field])} placeholder={field === "slug" ? "例如：chongqing" : ""} onChange={(e) => setDraft({...draft,[field]:field==="slug"?normalizeSlug(e.target.value):e.target.value})}/>{field === "slug" && <small>自动规范为小写英文 + 短横线；留空时保存会根据目的地英文名称自动生成。</small>}</label>)}
        {seoFields.map((field) => <label key={field} className={field === "seo_description" ? "destinationSeoDescription" : ""}><span>{destinationLabel(field)}</span>{field === "seo_description" ? <><textarea rows={3} maxLength={320} value={formatValue(draft[field]) === "—" ? "" : formatValue(draft[field])} onChange={(e) => setDraft({...draft,[field]:e.target.value})} placeholder="用简洁英文介绍目的地，帮助游客从搜索结果了解页面内容。"/><small>{String(draft[field] ?? "").length}/320 字符；建议控制在约 150–160 个英文字符。</small></> : <><input value={formatValue(draft[field]) === "—" ? "" : formatValue(draft[field])} maxLength={180} onChange={(e) => setDraft({...draft,[field]:e.target.value})} placeholder="例如：Yunnan Travel Guide & Private Tours"/></>}</label>)}
      </div></div>
      {imageFields.length > 0 && <div className="destinationCard"><div className="destinationCardTitle"><b>图片管理</b><span>只需维护一张目的地主图；首页卡片和目的地详情页会共用这张图片。</span></div><div className="destinationImages">{imageFields.map((field) => {
        const url = typeof draft[field] === "string" ? String(draft[field]) : "";
        const px=Math.max(0,Math.min(100,Number(draft.image_position_x??50))),py=Math.max(0,Math.min(100,Number(draft.image_position_y??50)));return <div className="destinationImageBox" key={field}><span>{destinationLabel(field)}</span>{url ? <><div className="guideCropPreview"><img src={url} alt="" style={{objectPosition:`${px}% ${py}%`}}/><span className="guideCropFocus" style={{left:`${px}%`,top:`${py}%`}}/></div><div className="guideCropControls"><label><span>左右位置 {Math.round(px)}%</span><input type="range" min="0" max="100" value={px} onChange={e=>setDraft({...draft,image_position_x:Number(e.target.value)})}/></label><label><span>上下位置 {Math.round(py)}%</span><input type="range" min="0" max="100" value={py} onChange={e=>setDraft({...draft,image_position_y:Number(e.target.value)})}/></label><button type="button" onClick={()=>setDraft({...draft,image_position_x:50,image_position_y:50})}>恢复居中</button></div></> : <div className="destinationImageEmpty">暂无图片</div>}<div><label className="destinationUpload">{uploading === field ? "上传中…" : "上传 / 更换图片"}<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" disabled={!!uploading} onChange={(e) => uploadImage(field,e.target.files?.[0])}/></label><MediaPicker onSelect={selected=>setDraft(cur=>({...cur,[field]:selected}))}/>{url && <button onClick={() => setDraft({...draft,[field]:""})}>移除</button>}</div><input value={url} placeholder="或粘贴图片 URL" onChange={(e) => setDraft({...draft,[field]:e.target.value})}/></div>
      })}</div></div>}

      {longFields.length > 0 && <div className="destinationCard"><div className="destinationCardTitle"><b>目的地内容</b><span>简短介绍使用纯文本；详细介绍支持排版、链接和正文图片。</span></div><div className="destinationLongFields">{longFields.map((field) => field === "short_description" || /summary/i.test(field) ? <label key={field}><span>{destinationLabel(field)}</span><textarea rows={4} value={formatValue(draft[field]) === "—" ? "" : formatValue(draft[field])} onChange={(e) => setDraft({...draft,[field]:e.target.value})}/><small>{String(draft[field] ?? "").length} 个字符</small></label> : <RichTextEditor key={field} label={destinationLabel(field)} value={formatValue(draft[field]) === "—" ? "" : formatValue(draft[field])} onChange={(value) => setDraft((current) => ({...current,[field]:value}))} />)}</div></div>}
      {toggleFields.length > 0 && <div className="destinationCard"><div className="destinationCardTitle"><b>前台设置</b><span>控制目的地是否发布、推荐及其他展示状态。</span></div><div className="destinationToggles">{toggleFields.map((field) => <label key={field}><div><b>{destinationLabel(field)}</b><small>{/featured/.test(field) ? "开启后可用于首页或推荐区域。" : "控制该内容在网站上的展示状态。"}</small></div><input type="checkbox" checked={Boolean(draft[field])} onChange={(e) => setDraft({...draft,[field]:e.target.checked})}/></label>)}</div></div>}
      <div className="destinationBottomActions"><button onClick={() => setEditing(null)}>取消</button><button className="adminPrimary" disabled={saving} onClick={save}>{saving ? "正在保存…" : "保存目的地"}</button></div>
    </>}
  </section>;

  return <section className="adminPanel destinationManager"><header><div><h2>目的地管理</h2><p>管理 SEEK CHINA TRAVEL 的目的地页面、图片和前台展示内容。</p></div><div className="destinationListActions"><button onClick={onRefresh}>↻ 刷新</button><button className="adminPrimary" onClick={() => openEditor()}>＋ 新增目的地</button></div></header>
    {(message || actionMessage) && <div className="adminEmpty error"><b>操作未完成</b><p>{message || actionMessage}</p></div>}
    {loading ? <div className="adminEmpty">正在加载目的地…</div> : rows.length === 0 ? <div className="adminEmpty"><b>还没有目的地</b><p>点击“新增目的地”创建第一条内容。</p><button onClick={() => openEditor()}>＋ 新增目的地</button></div> :
    <div className="destinationList">{rows.map((row,index) => {
      const imageUrl = String(row.hero_image_url ?? row.image_url ?? row.cover_image_url ?? row.featured_image_url ?? "");
      
      const desc = String(row.short_description ?? row.description ?? "");
      return <article key={String(row.id ?? index)}>{imageUrl ? <img src={imageUrl} alt="" /> : <div className="destinationThumb">{String(row.name ?? "?").slice(0,1)}</div>}<div className="destinationListBody"><div><h3>{row.slug ? <a href={"/destinations/"+encodeURIComponent(String(row.slug))} target="_blank" rel="noopener noreferrer" title="新窗口打开前台对应页面">{String(row.name ?? "未命名目的地")} ↗</a> : String(row.name ?? "未命名目的地")}</h3><span>{String(row.region ?? row.country ?? "China")}</span></div><div className="adminTourListId">显示顺序：<strong>{row.display_order==null||String(row.display_order).trim()===""?(row.sort_order==null||String(row.sort_order).trim()===""?"未设置":String(row.sort_order)):String(row.display_order)}</strong></div><p>{desc || "暂未填写目的地介绍。"}</p><small>/{String(row.slug ?? "")}</small></div><div className="destinationRowActions"><button onClick={() => openEditor(row)}>编辑</button><button className="danger" onClick={() => remove(row)}>删除</button></div></article>
    })}</div>}
  </section>;
}


const tourLabels: Record<string,string> = {name:"线路英文名称",title:"线路英文名称",slug:"URL 标识",subtitle:"线路副标题",destination:"目的地",destination_id:"目的地 ID",duration:"行程天数",duration_days:"行程天数",days:"行程天数",price:"价格",price_from:"起价",currency:"币种",short_description:"线路简介（旧字段）",description:"线路介绍",content:"详细内容",highlights:"行程亮点",included:"费用包含",includes:"费用包含",excluded:"费用不含",excludes:"费用不含",hotel:"住宿说明",hotels:"住宿说明",meals:"餐食说明",hero_image_url:"线路封面",image_url:"线路封面",cover_image_url:"线路封面",important_notes:"重要提示",suitable_for:"适合人群",hotel_description:"住宿说明",meals_description:"餐食说明",transportation_description:"交通说明",is_featured:"首页推荐",featured:"首页推荐",is_published:"发布到网站",published:"发布到网站",sort_order:"显示顺序",display_order:"显示顺序"};
function normalizeSlug(value:unknown){return String(value??"").trim().toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/&/g," and ").replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").replace(/-{2,}/g,"-");}

function tourLabel(field:string){return tourLabels[field]??field.replaceAll("_"," ");}

function plainTextSummary(value:unknown):string{
 const raw=String(value??"");
 if(!raw.trim())return "";
 return raw
  .replace(/<\s*br\s*\/?>/gi," ")
  .replace(/<\s*\/\s*(?:p|div|li|h[1-6])\s*>/gi," ")
  .replace(/<[^>]*>/g," ")
  .replace(/&nbsp;|&#160;/gi," ")
  .replace(/&amp;/gi,"&")
  .replace(/&lt;/gi,"<")
  .replace(/&gt;/gi,">")
  .replace(/&quot;/gi,'"')
  .replace(/&#39;|&apos;/gi,"'")
  .replace(/\s+/g," ")
  .trim();
}

function TourManager({rows,loading,message,onRefresh}:{rows:RecordRow[];loading:boolean;message:string;onRefresh:()=>void}){
 const supabase=useMemo(()=>createClient(),[]);const [editing,setEditing]=useState<RecordRow|null>(null);const [tourFilter,setTourFilter]=useState("全部");const normalizeTourDestination=(value:unknown)=>String(value??"").trim().toLocaleLowerCase("en");const tourDestinations=useMemo(()=>{const labels=new Map<string,string>();for(const row of rows){const label=String(row.destination??"").trim();const key=normalizeTourDestination(label);if(key&&!labels.has(key))labels.set(key,label);}return Array.from(labels.values()).sort((a,b)=>a.localeCompare(b));},[rows]);const filteredTours=tourFilter==="全部"?rows:rows.filter(r=>normalizeTourDestination(r.destination)===normalizeTourDestination(tourFilter));const [draft,setDraft]=useState<RecordRow>({});const [days,setDays]=useState<RecordRow[]>([]);const [daysLoading,setDaysLoading]=useState(false);const [saving,setSaving]=useState(false);const [uploading,setUploading]=useState("");const [actionMessage,setActionMessage]=useState("");const [savedDayId,setSavedDayId]=useState<unknown>(null);
 async function loadDays(tourId:unknown){if(tourId==null){setDays([]);return;}setDaysLoading(true);const {data,error}=await supabase.from("tour_days").select("*").eq("tour_id",tourId).order("day_number",{ascending:true});if(error)setActionMessage("每日行程读取失败："+error.message);setDays((data as RecordRow[]|null)??[]);setDaysLoading(false);}
 function openEditor(row?:RecordRow){setActionMessage("");if(row){setEditing(row);setDraft({...row});loadDays(row.id);return;}const template:RecordRow={name:"",slug:"",subtitle:"",destination:"",duration_days:"",price_from:"",currency:"USD",description:"",highlights:"",hero_image_url:"",included:"",excluded:"",important_notes:"",suitable_for:"",is_featured:false,is_published:false,sort_order:0};setEditing({});setDraft(template);setDays([]);}
 async function uploadImage(field:string,file?:File){if(!file)return;setUploading(field);setActionMessage("");const safe=file.name.replace(/[^a-zA-Z0-9._-]/g,"-");const path="tours/"+Date.now()+"-"+safe;const {error}=await supabase.storage.from("website-media").upload(path, await optimizePhotoUpload(file),{upsert:false});if(error)setActionMessage("图片上传失败："+error.message);else{const {data}=supabase.storage.from("website-media").getPublicUrl(path);setDraft(cur=>({...cur,[field]:data.publicUrl}));}setUploading("");} async function save(){setSaving(true);setActionMessage("");const normalizedDraft={...draft};const name=String(normalizedDraft.name??normalizedDraft.title??"").trim();const slug=normalizeSlug(normalizedDraft.slug||name);if(!name){setActionMessage("请先填写线路英文名称。");setSaving(false);return;}if(!slug){setActionMessage("请先填写 URL 标识（slug）。");setSaving(false);return;}normalizedDraft.name=name;normalizedDraft.title=name;normalizedDraft.slug=slug;const integerFields=new Set(["duration_days","sort_order","display_order","days"]);const numericFields=new Set(["price_from","original_price","price"]);const payload=Object.fromEntries(Object.entries(normalizedDraft).filter(([k])=>!["id","created_at","updated_at","published_at"].includes(k)).map(([k,v])=>{if(integerFields.has(k))return [k,v===""||v==null?null:Number(v)];if(numericFields.has(k))return [k,v===""||v==null?null:Number(v)];return [k,v];}));const id=editing?.id;const query=id==null?supabase.from("tours").insert(payload).select().single():supabase.from("tours").update(payload).eq("id",id).select().single();const {data,error}=await query;if(error)setActionMessage(error.message);else if(data){setEditing(data as RecordRow);setDraft(data as RecordRow);await loadDays((data as RecordRow).id);onRefresh();const savedTourId=(data as RecordRow).id;const dayErrors:string[]=[];for(const day of days){if(day.id==null)continue;const dayPayload={title:day.title??null,description:day.description??day.content??null,meals:day.meals??null,hotel:day.hotel??null,image_url:day.image_url??null};const {error:dayError}=await supabase.from("tour_days").update(dayPayload).eq("id",day.id);if(dayError)dayErrors.push("DAY "+String(day.day_number??"")+": "+dayError.message);}await loadDays(savedTourId);setActionMessage(dayErrors.length?"线路已保存，但部分每日行程保存失败："+dayErrors.join("；"):"线路及每日行程、餐食、住宿已全部保存。");}setSaving(false);}
 async function duplicate(row:RecordRow){if(row.id==null)return;setActionMessage("正在复制线路…");const copy=Object.fromEntries(Object.entries(row).filter(([k])=>!["id","created_at","updated_at","published_at"].includes(k)));const baseName=String(row.name??row.title??"Tour").trim();copy.name=baseName+" Copy";copy.title=copy.name;copy.slug=normalizeSlug(String(row.slug??baseName)+"-copy-"+Date.now().toString().slice(-6));copy.is_published=false;copy.is_featured=false;const {data:newTour,error}=await supabase.from("tours").insert(copy).select().single();if(error){setActionMessage("复制线路失败："+error.message);return;}const {data:sourceDays,error:daysError}=await supabase.from("tour_days").select("*").eq("tour_id",row.id).order("day_number",{ascending:true});if(daysError){setActionMessage("线路已复制，但读取每日行程失败："+daysError.message);onRefresh();return;}if(sourceDays?.length){const copiedDays=(sourceDays as RecordRow[]).map(day=>Object.fromEntries(Object.entries({...day,tour_id:(newTour as RecordRow).id}).filter(([k])=>!["id","created_at","updated_at"].includes(k))));const {error:copyDaysError}=await supabase.from("tour_days").insert(copiedDays);if(copyDaysError){setActionMessage("线路已复制，但每日行程复制失败："+copyDaysError.message);onRefresh();return;}}setActionMessage("线路复制成功。副本默认未发布，请编辑后再发布。");onRefresh();}
 async function remove(row:RecordRow){if(row.id==null||!confirm("确定删除这条旅游线路吗？此操作无法撤销。"))return;const {error}=await supabase.from("tours").delete().eq("id",row.id);if(error)setActionMessage(error.message);else onRefresh();}
 async function addDay(){if(editing?.id==null){setActionMessage("请先保存线路基本信息，再添加每日行程。");return;}setActionMessage("正在添加每日行程…");const payload:RecordRow={tour_id:editing.id,day_number:days.length+1,title:"",description:"",attractions:"",meals:"",hotel:"",transportation:"",image_url:""};const {data,error}=await supabase.from("tour_days").insert(payload).select().single();if(error){setActionMessage("添加每日行程失败："+error.message);return;}if(data){setDays(cur=>[...cur,data as RecordRow].sort((a,b)=>Number(a.day_number??0)-Number(b.day_number??0)));setActionMessage("DAY "+String((data as RecordRow).day_number??days.length+1)+" 已添加，请填写当天行程。");}else{await loadDays(editing.id);setActionMessage("每日行程已添加。");}}
 async function saveDay(day:RecordRow){if(day.id==null){setActionMessage("保存当天失败：缺少行程记录 ID，请刷新后重试。");return;}setActionMessage("正在保存 DAY "+String(day.day_number??"")+"…");const payload={title:day.title??null,description:day.description??day.content??null,meals:day.meals??null,hotel:day.hotel??null,image_url:day.image_url??null};const {data,error}=await supabase.from("tour_days").update(payload).eq("id",day.id).select().single();if(error){setActionMessage("保存当天失败："+error.message);return;}if(data){setDays(cur=>cur.map(d=>d.id===day.id?data as RecordRow:d));setSavedDayId(day.id);setActionMessage("DAY "+String((data as RecordRow).day_number??day.day_number??"")+" 已保存。");window.setTimeout(()=>setSavedDayId((current:unknown)=>current===day.id?null:current),3000);}else setActionMessage("保存当天失败：数据库没有返回更新后的记录。");}
 async function deleteDay(day:RecordRow){if(day.id==null||!confirm("确定删除这一天的行程吗？"))return;const {error}=await supabase.from("tour_days").delete().eq("id",day.id);if(error)setActionMessage(error.message);else loadDays(editing?.id);} async function uploadDayImage(day:RecordRow,file?:File){if(!file||day.id==null)return;setUploading("day-"+String(day.id));setActionMessage("");const safe=file.name.replace(/[^a-zA-Z0-9._-]/g,"-");const path="tours/days/"+Date.now()+"-"+safe;const {error}=await supabase.storage.from("website-media").upload(path, await optimizePhotoUpload(file),{upsert:false});if(error)setActionMessage("当天图片上传失败："+error.message);else{const {data}=supabase.storage.from("website-media").getPublicUrl(path);const {error:updateError}=await supabase.from("tour_days").update({image_url:data.publicUrl}).eq("id",day.id);if(updateError)setActionMessage(updateError.message);else{setDays(cur=>cur.map(d=>d.id===day.id?{...d,image_url:data.publicUrl}:d));setActionMessage("当天图片已上传。");}}setUploading("");}
 const fields=editing?Object.keys(draft).filter(k=>!["id","created_at","updated_at","published_at"].includes(k)):[];const imageFields=fields.filter(f=>isImageField(f)&&!["cover_image_url","gallery_images","image_position_x","image_position_y"].includes(f));const toggles=fields.filter(f=>["is_featured","is_published"].includes(f));const basicKeys=["name","slug","subtitle","destination","duration_days","suitable_for","sort_order"];const priceKeys=["price_from","currency"];const introKeys=["description","highlights"];const feeKeys=["included","excluded"];const serviceKeys:string[]=[];const noteKeys=["important_notes"];const basics=basicKeys.filter(f=>fields.includes(f));const prices=fields.filter(f=>priceKeys.includes(f));const intros=fields.filter(f=>introKeys.includes(f));const fees=fields.filter(f=>feeKeys.includes(f));const services=fields.filter(f=>serviceKeys.includes(f));const notes=fields.filter(f=>noteKeys.includes(f));const handled=new Set([...imageFields,...toggles,...basics,...prices,...intros,...fees,...services,...notes,"short_description","content","image_position_x","image_position_y"]);const extras=fields.filter(f=>!handled.has(f));
 if(editing)return <section className="destinationEditor tourEditor"><header className="destinationEditorHead"><div><button className="adminBack" onClick={()=>setEditing(null)}>← 返回线路列表</button><p>旅游产品编辑</p><h2>{editing.id==null?"新增旅游线路":String(draft.name??draft.title??"编辑线路")}</h2><span>按旅行社产品流程填写；面向游客的内容请填写英文。</span></div><div className="destinationEditorActions"><button onClick={()=>setEditing(null)}>返回</button><button className="adminPrimary" disabled={saving||fields.length===0} onClick={save}>{saving?"正在保存…":"保存线路"}</button></div></header>
 {actionMessage&&<div className={actionMessage.includes("已")?"tourSuccess":"adminEmpty error destinationError"}><p>{actionMessage}</p></div>}
 <div className="tourSectionNav"><span>产品录入顺序</span><b>01 基本信息</b><b>02 价格</b><b>03 图片</b><b>04 介绍亮点</b><b>05 每日行程</b><b>06 费用</b><b>07 提示</b><b>08 发布</b></div>
 <div className="destinationCard"><div className="destinationCardTitle"><b>01 · 基本信息</b><span>线路名称、URL、目的地、天数和适合人群。</span></div><div className="tourTypeChoice"><label><input type="checkbox" checked={normalizeSlug(draft.destination)==="multi-destination"} onChange={e=>setDraft({...draft,destination:e.target.checked?"Multi-Destination":""})}/><div><b>多目的地线路 / Multi-Destination Tour</b><small>勾选后，这条线路会进入 Tours 页的 Multi-Destination 专属板块，不再归入单一目的地。</small></div></label></div><div className="destinationFormGrid">{basics.map(field=><label key={field}><span>{tourLabel(field)}</span><input value={formatValue(draft[field])==="—"?"":formatValue(draft[field])} placeholder={field==="slug"?"例如：chongqing-4-days":""} onChange={e=>setDraft({...draft,[field]:field==="slug"?normalizeSlug(e.target.value):e.target.value})}/>{field==="slug"&&<small>自动规范为小写英文 + 短横线；留空时保存会根据线路名称自动生成。</small>}</label>)}</div></div>
 {prices.length>0&&<div className="destinationCard"><div className="destinationCardTitle"><b>02 · 价格与销售</b><span>设置游客看到的每位成人参考起价和币种。</span></div><div className="destinationFormGrid">{prices.map(field=><label key={field}><span>{tourLabel(field)}</span><input value={formatValue(draft[field])==="—"?"":formatValue(draft[field])} placeholder={field==="currency"?"CNY / USD":""} onChange={e=>setDraft({...draft,[field]:field==="slug"?normalizeSlug(e.target.value):e.target.value})}/>{field==="slug"&&<small>自动规范为小写英文 + 短横线；留空时保存会根据线路名称自动生成。</small>}</label>)}</div></div>}
 {imageFields.length>0&&<div className="destinationCard"><div className="destinationCardTitle"><b>03 · 线路封面</b><span>上传线路主视觉，用于 Tours 列表和线路详情页封面。</span></div><div className="destinationImages">{imageFields.map(field=>{const url=typeof draft[field]==="string"?String(draft[field]):"";const px=Math.max(0,Math.min(100,Number(draft.image_position_x??50))),py=Math.max(0,Math.min(100,Number(draft.image_position_y??50)));return <div className="destinationImageBox" key={field}><span>{tourLabel(field)}</span>{url?<><div className="guideCropPreview"><img src={url} alt="" style={{objectPosition:`${px}% ${py}%`}}/><span className="guideCropFocus" style={{left:`${px}%`,top:`${py}%`}}/></div><div className="guideCropControls"><label><span>左右位置 {Math.round(px)}%</span><input type="range" min="0" max="100" value={px} onChange={e=>setDraft({...draft,image_position_x:Number(e.target.value)})}/></label><label><span>上下位置 {Math.round(py)}%</span><input type="range" min="0" max="100" value={py} onChange={e=>setDraft({...draft,image_position_y:Number(e.target.value)})}/></label><button type="button" onClick={()=>setDraft({...draft,image_position_x:50,image_position_y:50})}>恢复居中</button></div></>:<div className="destinationImageEmpty">暂无图片</div>}<div><label className="destinationUpload">{uploading===field?"上传中…":"上传 / 更换图片"}<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" disabled={!!uploading} onChange={e=>uploadImage(field,e.target.files?.[0])}/></label><MediaPicker onSelect={selected=>setDraft(cur=>({...cur,[field]:selected}))}/>{url&&<button onClick={()=>setDraft({...draft,[field]:""})}>移除</button>}</div></div>})}</div></div>}
 {intros.length>0&&<div className="destinationCard"><div className="destinationCardTitle"><b>04 · 线路介绍与亮点</b><span>填写统一的线路介绍和行程亮点；前台列表会自动截取介绍摘要。</span></div><div className="destinationLongFields">{intros.map(field=>field==="highlights"?<label className="tourHighlightsEditor" key={field}><span>行程亮点</span><textarea rows={8} value={String(draft.highlights??"")} placeholder="直接填写行程亮点；需要分点时可一行写一条。" onChange={e=>setDraft({...draft,highlights:e.target.value})}/><small>一个文本框直接编辑，前台可按换行展示亮点。</small></label>:<RichTextEditor key={field} label={tourLabel(field)} value={formatValue(draft[field])==="—"?"":formatValue(draft[field])} onChange={value=>setDraft(cur=>({...cur,[field]:value}))}/>)}</div></div>}
 <div className="destinationCard"><div className="destinationCardTitle tourDayTitle"><div><b>05 · 每日行程</b><span>管理 Day 1、Day 2、Day 3…；当天图片可直接上传。</span></div><button onClick={addDay}>＋ 添加一天</button></div>{editing.id==null?<div className="tourDayEmpty">请先保存线路基本信息，然后即可添加每日行程。</div>:daysLoading?<div className="tourDayEmpty">正在读取每日行程…</div>:days.length===0?<div className="tourDayEmpty">还没有每日行程，点击“添加一天”开始。</div>:<div className="tourDays">{days.map((day,index)=><div className="tourDayCard" key={String(day.id??index)}><div className="tourDayTop"><div className="tourDayNumber">DAY <b>{String(day.day_number??index+1).padStart(2,"0")}</b></div><label className="tourDayTitleInput"><span>当天标题</span><input value={String(day.title??"")} placeholder="例如：Arrival in Beijing" onChange={e=>setDays(cur=>cur.map(d=>d.id===day.id?{...d,title:e.target.value}:d))}/></label><div className="tourDayActions"><button onClick={()=>saveDay(day)}>保存当天</button>{savedDayId===day.id&&<strong className="tourDaySaved">✓ 保存成功</strong>}<button className="danger" onClick={()=>deleteDay(day)}>删除</button></div></div><div className="tourDayContent"><RichTextEditor compact label="行程内容" value={String(day.description??day.content??"")} onChange={value=>setDays(cur=>cur.map(d=>d.id===day.id?{...d,description:value}:d))}/></div><div className="tourDayMeta"><label><span>餐食</span><input value={String(day.meals??"")} placeholder="例如：Breakfast / Lunch / Dinner" onChange={e=>setDays(cur=>cur.map(d=>d.id===day.id?{...d,meals:e.target.value}:d))}/></label><label><span>住宿</span><input value={String(day.hotel??"")} placeholder="例如：4-star hotel in Chongqing" onChange={e=>setDays(cur=>cur.map(d=>d.id===day.id?{...d,hotel:e.target.value}:d))}/></label><div className="tourDayImage"><span>当天图片</span>{day.image_url?<img src={String(day.image_url)} alt=""/>:<div>暂无图片</div>}<div className="tourDayImageActions"><label>{uploading==="day-"+String(day.id)?"上传中…":"上传 / 更换当天图片"}<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" disabled={!!uploading} onChange={e=>uploadDayImage(day,e.target.files?.[0])}/></label><MediaPicker onSelect={async url=>{const {error}=await supabase.from("tour_days").update({image_url:url}).eq("id",day.id);if(error)setActionMessage(error.message);else setDays(cur=>cur.map(d=>d.id===day.id?{...d,image_url:url}:d));}}/></div></div></div></div>)}</div>}</div>
 {fees.length>0&&<div className="destinationCard"><div className="destinationCardTitle"><b>06 · 费用说明</b><span>只维护前台会展示的费用包含与费用不含。</span></div><div className="destinationLongFields">{fees.map(field=><RichTextEditor key={field} label={tourLabel(field)} value={formatValue(draft[field])==="—"?"":formatValue(draft[field])} onChange={value=>setDraft(cur=>({...cur,[field]:value}))}/>)}</div></div>}
 
 {notes.length>0&&<div className="destinationCard"><div className="destinationCardTitle"><b>07 · 重要提示</b><span>填写预订、年龄、证件、天气或其他需要游客提前知道的事项。</span></div>{notes.map(field=><RichTextEditor key={field} label={tourLabel(field)} value={formatValue(draft[field])==="—"?"":formatValue(draft[field])} onChange={value=>setDraft(cur=>({...cur,[field]:value}))}/>)}</div>}
 
 {toggles.length>0&&<div className="destinationCard"><div className="destinationCardTitle"><b>08 · 发布设置</b><span>确认内容完成后再发布到网站或设为首页推荐。</span></div><div className="destinationToggles">{toggles.map(field=><label key={field}><div><b>{tourLabel(field)}</b><small>{/featured/.test(field)?"开启后可用于首页推荐区域。":"开启后允许前台展示该线路。"}</small></div><input type="checkbox" checked={Boolean(draft[field])} onChange={e=>setDraft({...draft,[field]:e.target.checked})}/></label>)}</div></div>}
 <div className="destinationBottomActions"><button onClick={()=>setEditing(null)}>返回列表</button><button className="adminPrimary" disabled={saving} onClick={save}>{saving?"正在保存…":"保存全部线路信息"}</button></div></section>;
 return <section className="adminPanel destinationManager"><header><div><h2>旅游线路</h2><p>管理线路产品、价格、图片、每日行程与前台发布状态。</p></div><div className="destinationListActions"><button onClick={onRefresh}>↻ 刷新</button><button className="adminPrimary" onClick={()=>openEditor()}>＋ 新增线路</button></div></header>{(message||actionMessage)&&<div className="adminEmpty error"><p>{message||actionMessage}</p></div>}<div className="adminCategoryFilters" aria-label="按目的地筛选线路">{["全部",...tourDestinations].map(category=><button type="button" key={category} className={tourFilter===category?"selected":""} aria-pressed={tourFilter===category} onClick={()=>setTourFilter(category)}>{category==="全部"?"全部线路":category}</button>)}</div>{loading?<div className="adminEmpty">正在加载旅游线路…</div>:rows.length===0?<div className="adminEmpty"><b>还没有旅游线路</b><p>点击“新增线路”创建第一个产品。</p></div>:<div className="destinationList tourList">{filteredTours.map((row,index)=>{const img=String(row.hero_image_url??row.image_url??row.cover_image_url??"");const duration=row.duration_days??row.duration??row.days;const price=row.price_from??row.price;return <article key={String(row.id??index)}>{img?<img src={img} alt=""/>:<div className="destinationThumb">旅</div>}<div className="destinationListBody"><div><h3>{row.slug ? <a href={"/tours/"+encodeURIComponent(String(row.slug))} target="_blank" rel="noopener noreferrer" title="新窗口打开前台线路详情">{String(row.name??row.title??"未命名线路")} ↗</a> : String(row.name??row.title??"未命名线路")}</h3><span>{duration?String(duration)+" Days":"行程天数待定"}</span></div><div className="adminTourListId">显示顺序：<strong>{row.sort_order==null||String(row.sort_order).trim()===""?"未设置":String(row.sort_order)}</strong></div><p>{plainTextSummary(row.short_description??row.description)||"暂未填写线路简介。"}</p><small>{price?String(row.currency??"CNY")+" "+String(price):"价格待定"}</small></div><div className="destinationRowActions"><button onClick={()=>openEditor(row)}>编辑</button><button onClick={()=>duplicate(row)}>复制</button><button className="danger" onClick={()=>remove(row)}>删除</button></div></article>})}</div>}</section>;
}

function HeroManager({rows,onRefresh}:{rows:RecordRow[];onRefresh:()=>void}){const supabase=useMemo(()=>createClient(),[]);const [page,setPage]=useState("home");const [draft,setDraft]=useState<RecordRow>({});const [saving,setSaving]=useState(false);const [msg,setMsg]=useState("");const dirtyRef=useRef(false);const draftRef=useRef<RecordRow>({});const pageRef=useRef(page);const [dirty,setDirty]=useState(false);const updateDraft=(next:RecordRow|((prev:RecordRow)=>RecordRow))=>{dirtyRef.current=true;setDirty(true);setDraft(prev=>{const value=typeof next==="function"?(next as (p:RecordRow)=>RecordRow)(prev):next;draftRef.current=value;return value;});};const defaults:Record<string,RecordRow>={home:{eyebrow:"DISCOVER CHINA. YOUR WAY.",title:"Explore Real China",subtitle:"Tailor-made China journeys designed around your pace, interests and travel style.",image:"",overlay:48,button_text:"Plan My Trip",button_link:"/quote"},tours:{eyebrow:"CURATED PRIVATE JOURNEYS",title:"See China differently.",subtitle:"Thoughtfully designed journeys, local expertise and the freedom to make every trip your own.",image:"/images/china-hero.jpg",overlay:48,button_text:"",button_link:""},destinations:{eyebrow:"EXPLORE CHINA",title:"Destinations",subtitle:"From ancient capitals to dramatic mountains, discover a China that matches your travel style.",image:"",overlay:48,button_text:"",button_link:""},"travel-guide":{eyebrow:"CHINA TRAVEL GUIDE",title:"Know before you go.",subtitle:"Practical advice and local insight to make traveling in China simpler, smoother and more rewarding.",image:"",overlay:48,button_text:"",button_link:""},contact:{eyebrow:"CONTACT SEEK CHINA TRAVEL",title:"Contact Us",subtitle:"Get in touch with our local China travel team.",image:"",overlay:48,button_text:"",button_link:""},about:{eyebrow:"ABOUT SEEK CHINA TRAVEL",title:"China, made personal.",subtitle:"Private and tailor-made China journeys created with local knowledge and thoughtful planning.",image:"",overlay:48,button_text:"",button_link:""},quote:{eyebrow:"TAILOR-MADE CHINA",title:"Plan Your China Trip",subtitle:"Share your ideas with us and start building a China journey around you.",image:"",overlay:52,button_text:"",button_link:""},reviews:{eyebrow:"SEEK CHINA TRAVEL",title:"Traveler Reviews",subtitle:"Real journeys, real stories. Discover what travelers say about exploring China with SCT.",image:"/images/china-hero.jpg",overlay:48,button_text:"",button_link:""}};useEffect(()=>{if(dirtyRef.current)return;const row=rows.find(r=>r.section_key==="hero:"+page);let cfg={...defaults[page]};if(row){try{const content=typeof row.content==="string"?JSON.parse(row.content):row.content as RecordRow;cfg={...cfg,...content,image:String((content as RecordRow)?.image||row.image_url||cfg.image)}}catch{}}draftRef.current=cfg;setDraft(cfg);},[page,rows]);function changePage(next:string){if(next===page)return;if(dirtyRef.current&&!window.confirm("当前 Hero 有未保存的修改，切换页面会丢失这些修改。确定继续吗？"))return;dirtyRef.current=false;setDirty(false);pageRef.current=next;setPage(next);setMsg("");}async function upload(file?:File,key:"image"|"mobile_image"="image"){if(!file)return;setMsg("图片上传中…");const safe=file.name.replace(/[^a-zA-Z0-9._-]/g,"-");const path="heroes/"+page+"-"+key+"-"+Date.now()+"-"+safe;const optimized=await optimizePhotoUpload(file);const extension=optimized.type==="image/webp"?"webp":optimized.type==="image/png"?"png":optimized.type==="image/jpeg"?"jpg":(optimized.name.split(".").pop()||"bin").replace(/[^a-zA-Z0-9]/g,"");const uploadPath="heroes/"+page+"-"+key+"-"+Date.now()+"-"+Math.random().toString(36).slice(2,8)+"."+extension;const {error}=await supabase.storage.from("website-media").upload(uploadPath,optimized,{contentType:optimized.type});if(error){setMsg(error.message);return;}const {data}=supabase.storage.from("website-media").getPublicUrl(uploadPath);updateDraft(d=>({...d,[key]:data.publicUrl}));const mb=(bytes:number)=>(bytes/1024/1024).toFixed(2)+" MB";setMsg((key==="mobile_image"?"手机端":"电脑端")+"图片已上传："+mb(file.size)+" → "+mb(optimized.size)+(optimized.size<file.size?"（已压缩）":"（原图保留：已足够小或无法进一步压缩）")+"。请点击保存 Hero。");}async function save(){if(saving)return;setSaving(true);setMsg("");const savingPage=page;const savingDraft=draftRef.current;const existing=rows.find(r=>r.section_key==="hero:"+page);const pageName=heroPages.find(([key])=>key===page)?.[1]??page;const payload={section_key:"hero:"+savingPage,section_name:pageName+" Hero",title:String(savingDraft.title??""),content:JSON.stringify(savingDraft),image_url:String(savingDraft.image??""),is_active:true};const q=existing?.id!=null?supabase.from("homepage_sections").update(payload).eq("id",existing.id):supabase.from("homepage_sections").insert(payload);const {error}=await q;if(error)setMsg(error.message);else{if(pageRef.current===savingPage&&draftRef.current===savingDraft){dirtyRef.current=false;setDirty(false);}setMsg("Hero 已保存并同步到前台。");onRefresh();}setSaving(false);}return <section className="adminPanel heroAdmin"><header><div><h2>页面 Hero 管理</h2><p>统一管理各栏目顶部大图、英文标题和遮罩。以后新增栏目也沿用这一套。</p></div></header><div className="heroAdminTabs">{heroPages.map(([k,n])=><button className={page===k?"active":""} onClick={()=>changePage(k)} key={k}>{n}</button>)}</div><div className="destinationCard"><div className="destinationCardTitle"><b>Hero 内容与图片</b><span>前台显示英文；后台在这里统一修改。</span></div><div className={"heroAdminPreview"+(page!=="home"?" aboutHeroAdminPreview":"")} style={draft.image?{backgroundImage:"url('"+String(draft.image)+"')",backgroundPosition:`${Number(draft.image_position_x??50)}% ${Number(draft.image_position_y??50)}%`}:undefined}><div style={{background:"rgba(4,31,52,"+(Number(draft.overlay??48)/100)+")",...(page!=="home"?{justifyContent:String(draft.text_position_y??"bottom")==="top"?"flex-start":String(draft.text_position_y)==="center"?"center":"flex-end",alignItems:String(draft.text_position_x??"left")==="center"?"center":String(draft.text_position_x)==="right"?"flex-end":"flex-start",textAlign:String(draft.text_position_x??"left") as "left"|"center"|"right"}:{})}}><small>{String(draft.eyebrow??"")}</small><b>{String(draft.title??"")}</b><p>{String(draft.subtitle??"")}</p></div></div><div className="destinationFormGrid"><label><span>Eyebrow 小标题</span><input value={String(draft.eyebrow??"")} onChange={e=>updateDraft({...draft,eyebrow:e.target.value})}/></label><label><span>主标题</span><input value={String(draft.title??"")} onChange={e=>updateDraft({...draft,title:e.target.value})}/></label><label style={{gridColumn:"1/-1"}}><span>副标题 / 简介</span><textarea rows={3} value={String(draft.subtitle??"")} onChange={e=>updateDraft({...draft,subtitle:e.target.value})}/></label><label><span>遮罩深浅（0–90）</span><input type="number" min="0" max="90" value={String(draft.overlay??48)} onChange={e=>updateDraft({...draft,overlay:Number(e.target.value)})}/></label><label><span>按钮文字（可选）</span><input value={String(draft.button_text??"")} onChange={e=>updateDraft({...draft,button_text:e.target.value})}/></label><label><span>按钮链接（可选）</span><input value={String(draft.button_link??"")} onChange={e=>updateDraft({...draft,button_link:e.target.value})}/></label><div style={{minWidth:0}}><label style={{display:"block"}}><span>{page==="home"?"电脑端 Hero 图片":"Hero 图片"}</span>{Boolean(draft.image)&&<img src={String(draft.image)} alt="" style={{width:"100%",height:120,objectFit:"cover",marginBottom:8,borderRadius:8}}/>}<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={e=>upload(e.target.files?.[0],"image")}/>{page==="home"&&<small>建议横版图片，用于 PC / 平板。</small>}</label><div style={{display:"flex",gap:10,alignItems:"center",flexWrap:"wrap",marginTop:8}}><MediaPicker onSelect={url=>updateDraft(d=>({...d,image:url}))}/></div></div><div className="heroPositionControls" style={{gridColumn:"1/-1"}}><b>Hero 图片展示区域</b><div className="guideCropControls"><label><span>左右位置 {Math.round(Number(draft.image_position_x??50))}%</span><input type="range" min="0" max="100" value={Number(draft.image_position_x??50)} onChange={e=>updateDraft({...draft,image_position_x:Number(e.target.value)})}/></label><label><span>上下位置 {Math.round(Number(draft.image_position_y??50))}%</span><input type="range" min="0" max="100" value={Number(draft.image_position_y??50)} onChange={e=>updateDraft({...draft,image_position_y:Number(e.target.value)})}/></label><button type="button" onClick={()=>updateDraft({...draft,image_position_x:50,image_position_y:50})}>恢复居中</button></div></div>{page!=="home"&&<div className="heroPositionControls" style={{gridColumn:"1/-1"}}><b>封面文字位置（标题、简介和按钮整体移动）</b><div className="destinationFormGrid">{([["电脑端横向位置","text_position_x"],["电脑端纵向位置","text_position_y"],["手机端横向位置","mobile_text_position_x"],["手机端纵向位置","mobile_text_position_y"]] as const).map(([label,key])=><label key={key}><span>{label}</span><select value={String(draft[key]??(key.endsWith("_x")?"left":"bottom"))} onChange={e=>updateDraft({...draft,[key]:e.target.value})}>{(key.endsWith("_x")?[["left","左侧"],["center","居中"],["right","右侧"]]:[["top","顶部"],["center","居中"],["bottom","底部"]]).map(([value,name])=><option value={value} key={value}>{name}</option>)}</select></label>)}</div><small>仅影响当前栏目封面；电脑端和手机端独立设置。默认左下，保持现有布局。</small></div>}{page==="home"&&<><div style={{minWidth:0}}><label style={{display:"block"}}><span>手机端 Hero 图片</span>{Boolean(draft.mobile_image)&&<img src={String(draft.mobile_image)} alt="" style={{width:"100%",height:160,objectFit:"cover",objectPosition:`${Number(draft.mobile_position_x??50)}% ${Number(draft.mobile_position_y??0)}%`,marginBottom:8,borderRadius:8}}/>}<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={e=>upload(e.target.files?.[0],"mobile_image")}/><small>建议上传专门的竖版/手机构图；未上传时自动使用电脑端图片。</small></label><div style={{display:"flex",gap:10,alignItems:"center",flexWrap:"wrap",marginTop:8}}><MediaPicker onSelect={url=>updateDraft(d=>({...d,mobile_image:url}))}/></div></div><div className="heroPositionControls" style={{gridColumn:"1/-1"}}><b>手机端 Hero 展示区域</b><div className="guideCropControls"><label><span>左右位置 {Math.round(Number(draft.mobile_position_x??50))}%</span><input type="range" min="0" max="100" value={Number(draft.mobile_position_x??50)} onChange={e=>updateDraft({...draft,mobile_position_x:Number(e.target.value)})}/></label><label><span>上下位置 {Math.round(Number(draft.mobile_position_y??0))}%</span><input type="range" min="0" max="100" value={Number(draft.mobile_position_y??0)} onChange={e=>updateDraft({...draft,mobile_position_y:Number(e.target.value)})}/></label><button type="button" onClick={()=>updateDraft({...draft,mobile_position_x:50,mobile_position_y:0})}>恢复默认</button></div></div></>}</div>{dirty&&<p className="tourSuccess">有未保存的修改，可全部填写完成后一次保存。</p>}{msg&&<p className="tourSuccess">{msg}</p>}<button className="adminPrimary" disabled={saving} onClick={save}>{saving?"正在保存…":"保存 Hero"}</button></div></section>}


function prettyAdminValue(value:unknown){
 if(value==null||value==="")return "—";
 if(typeof value==="object")return JSON.stringify(value,null,2);
 return String(value).replace(/\\n/g,"\n");
}
function adminFieldLabel(key:string){
 const labels:Record<string,string>={id:"ID",assigned_to:"认领人",full_name:"姓名",name:"姓名",email:"邮箱",phone:"电话",whatsapp:"WhatsApp",source:"来源",destination:"咨询行程",tour_name:"线路",tour:"线路",message:"客户需求",notes:"备注",travel_date:"出行日期",start_date:"出发日期",end_date:"结束日期",travelers:"出行人数",guests:"人数",party_size:"人数",status:"状态",amount:"金额",total_amount:"订单金额",created_at:"提交时间",updated_at:"更新时间"};
 return labels[key]||key.replaceAll("_"," ");
}
function inquiryChannel(row:RecordRow){
 const raw=String(row.message??"").split("Marketing attribution:\n").pop()||"";
 const get=(key:string)=>raw.split("\n").find(l=>l.startsWith(key+": "))?.slice(key.length+2).trim().toLowerCase()||"";
 const s=get("Source"),m=get("Medium"),ref=get("Referrer host");
 const paid=/^(cpc|ppc|paid|paid_social|paid_search|ads|paidsocial)$/.test(m);
 if(get("Google click ID")||(s==="google"&&paid))return "Google Ads";
 if(["instagram","ig"].includes(s))return paid?"Instagram Ads":"Instagram（来源）";
 if(["facebook","fb","meta"].includes(s)||get("Facebook click ID"))return paid?"Facebook / Meta Ads":"Facebook / Meta（来源）";
 if(s==="google"||/(^|\.)google\.[a-z.]+$/.test(ref))return "Google 搜索（推测）";
 if(s||ref)return s||ref;
 return row.source==="website"?"官网（来源未识别）":String(row.source??"—");
}
function InquiryMessage({value}:{value:unknown}){
 const raw=prettyAdminValue(value);
 const labels:Record<string,string>={"Form location":"提交位置","Country":"国家","Travel dates":"出行时间","Travelers":"出行人数","Hotel preference":"酒店要求","Preferred contact":"首选联系方式","Phone format":"电话格式","Email":"邮箱格式"};
 const translations:Record<string,string>={"Within 1 Month":"1个月以内","Within 3 Months":"3个月以内","Within 6 Months":"6个月以内","Within 9 Months":"9个月以内","Not Decided Yet":"尚未确定","3-Star Hotel":"三星级酒店","4-Star Hotel":"四星级酒店","5-Star Hotel":"五星级酒店","Flexible":"灵活安排","Not specified":"未指定","Homepage popup":"首页弹窗","/quote":"独立询价页","/contact":"联系页面","basic check passed; ownership not verified":"基础格式通过，未验证归属","format check passed; mailbox not verified":"格式通过，未验证邮箱存在","not provided":"未填写"};
 const parts=raw.split("\n\n");const fields:{label:string;value:string}[]=[];const rest:string[]=[];const attribution:string[]=[];
 for(const part of parts){if(part.startsWith("Marketing attribution:\n")){attribution.push(part);continue;}const i=part.indexOf(": ");const key=part.slice(0,i);if(i>=0&&!part.includes("\n")&&["Phone format","Email"].includes(key))continue;if(i<0||!labels[key]||part.includes("\n")){rest.push(part);continue;}let v=part.slice(i+2);v=translations[v]||v.replace(/(\d+) adults, (\d+) children, (\d+) babies/,"$1 成人 · $2 儿童 · $3 婴儿");fields.push({label:labels[key],value:v});}
 return <>{fields.length>0&&<div className="inquiryMessageFields">{fields.map((f,i)=><div key={i}><b>{f.label}</b><p style={{margin:"4px 0"}}>{f.value}</p></div>)}</div>}{rest.length>0&&<p style={{whiteSpace:"pre-wrap"}}>{rest.join("\n\n")}</p>}{attribution.length>0&&<details className="inquiryAttribution"><summary>广告追踪信息（点击展开）</summary><p>{attribution.join("\n\n")}</p></details>}</>;
}
function InquiryManager({rows,loading,message,onRefresh}:{rows:RecordRow[];loading:boolean;message:string;onRefresh:()=>void}){
 const supabase=useMemo(()=>createClient(),[]);const [busy,setBusy]=useState<unknown>(null);const [notice,setNotice]=useState("");const [detail,setDetail]=useState<RecordRow|null>(null);
 const [showRoster, setShowRoster] = useState(false);
 const [statusOverrides,setStatusOverrides]=useState<Record<string,string>>({});
 useEffect(()=>{setStatusOverrides({});},[rows]);
 useEffect(() => {
   const id = new URLSearchParams(window.location.search).get("inquiry");
   if (!id) return;
   let cancelled = false;
   void (async () => {
     const { data, error } = await supabase.from("inquiries").select("*").eq("id", id).maybeSingle();
     if (cancelled) return;
     if (error || !data) setNotice("无法打开这条咨询，请检查链接或后台访问权限。");
     else setDetail(data);
   })();
   return () => { cancelled = true; };
 }, [supabase]);

 async function setStatus(row:RecordRow,status:string){if(row.id==null)return;setBusy(row.id);setNotice("");const {error}=await supabase.from("inquiries").update({status}).eq("id",row.id);setBusy(null);if(error)setNotice("更新失败："+error.message);else{setDetail(d=>d?.id===row.id?{...d,status}:d);setStatusOverrides(previous=>({...previous,[String(row.id)]:status}));}}
 async function remove(row:RecordRow){if(row.id==null||!confirm("确定删除这条客户咨询吗？删除后无法恢复。"))return;setBusy(row.id);setNotice("");const {error}=await supabase.from("inquiries").delete().eq("id",row.id);setBusy(null);if(error)setNotice("删除失败："+error.message);else{if(detail?.id===row.id)setDetail(null);onRefresh();}}
 const ordered=rows.map(row=>statusOverrides[String(row.id)]!==undefined?{...row,status:statusOverrides[String(row.id)]}:row).sort((a,b)=>String(b.created_at??"").localeCompare(String(a.created_at??"")));
 if(showRoster) return <WeComRoster onClose={() => setShowRoster(false)} />;
 if(detail){const status=String(detail.status??"new");return <section className="destinationEditor"><header className="destinationEditorHead"><div><button className="adminBack" onClick={()=>{
   const url = new URL(window.location.href);
   if (url.searchParams.has("inquiry")) {
     url.searchParams.delete("inquiry");
     window.history.replaceState(null, "", url);
   }
   setDetail(null);
 }}>← 返回咨询列表</button><p>客户咨询详情</p><h2>{String(detail.full_name??detail.name??"未填写姓名")}</h2><span>{detail.created_at?new Date(String(detail.created_at)).toLocaleString("zh-CN"):""}</span></div><div className="destinationEditorActions"><select value={status} disabled={busy===detail.id} onChange={e=>setStatus(detail,e.target.value)}><option value="new">新询盘</option><option value="contacted">已联系</option><option value="closed">已完成</option></select><button className="danger" disabled={busy===detail.id} onClick={()=>remove(detail)}>删除咨询</button></div></header>{notice&&<div className="adminEmpty error"><p>{notice}</p></div>}<div className="destinationCard"><div className="destinationCardTitle"><b>完整咨询信息</b><span>显示客户本次提交的全部数据库字段。</span></div><div className="recordDetailGrid">{Object.entries(detail).map(([k,v])=><div key={k} className={/message|notes|destination/i.test(k)?"wide":""}><b>{adminFieldLabel(k)}</b>{k==="message"?<InquiryMessage value={v}/>:<p>{k==="source"?inquiryChannel(detail):prettyAdminValue(v)}</p>}</div>)}</div></div></section>}
 return <section className="adminPanel inquiryManager"><header><div><h2>客户咨询</h2><p>查看官网旅行询盘、联系方式与需求，并跟进处理状态。</p></div><div className="recordActions"><button onClick={() => setShowRoster(true)}>企业微信分单设置</button><button onClick={onRefresh}>↻ 刷新</button></div></header>
 {(message||notice)&&<div className="adminEmpty error"><p>{message||notice}</p></div>}
 {loading?<div className="adminEmpty">正在加载客户咨询…</div>:ordered.length===0?<div className="adminEmpty"><b>暂无客户咨询</b><p>官网提交的新询盘会显示在这里。</p></div>:<div className="inquiryList">{ordered.map((row,index)=>{const status=String(row.status??"new");return <article className="inquiryCard" key={String(row.id??index)}><div className="inquiryTop"><div><span className={"inquiryStatus "+status}>{status==="new"?"新询盘":status==="contacted"?"已联系":status==="closed"?"已完成":status}</span><h3>{String(row.full_name??row.name??"未填写姓名")}</h3><small>{row.created_at?new Date(String(row.created_at)).toLocaleString("zh-CN"):""}</small></div><select aria-label="咨询跟进状态" value={status} disabled={busy===row.id} onChange={e=>setStatus(row,e.target.value)}><option value="new">新询盘</option><option value="contacted">已联系</option><option value="closed">已完成</option></select></div><div className="inquiryContact"><span><b>邮箱</b>{String(row.email??"—")}</span><span><b>电话</b>{String(row.phone??"—")}</span><span><b>WhatsApp</b>{String(row.whatsapp??"—")}</span><span><b>来源</b>{inquiryChannel(row)}</span></div>{Boolean(row.destination)&&<div className="inquiryDestination"><b>咨询行程</b><p>{prettyAdminValue(row.destination)}</p></div>}<div className="inquiryMessage"><b>客户需求</b><InquiryMessage value={row.message}/></div><div className="recordActions"><button onClick={()=>setDetail(row)}>查看详情</button><button className="danger" disabled={busy===row.id} onClick={()=>remove(row)}>删除</button></div></article>})}</div>}
 </section>
}

function BookingManager({rows,loading,message,onRefresh}:{rows:RecordRow[];loading:boolean;message:string;onRefresh:()=>void}){
 const supabase=useMemo(()=>createClient(),[]);const [detail,setDetail]=useState<RecordRow|null>(null);const [notice,setNotice]=useState("");const [busy,setBusy]=useState<unknown>(null);
 const ordered=[...rows].sort((a,b)=>String(b.created_at??"").localeCompare(String(a.created_at??"")));
 const hasStatus=rows.some(r=>Object.prototype.hasOwnProperty.call(r,"status"));
 async function setStatus(row:RecordRow,status:string){if(row.id==null||!hasStatus)return;setBusy(row.id);setNotice("");const {error}=await supabase.from("bookings").update({status}).eq("id",row.id);setBusy(null);if(error)setNotice("更新失败："+error.message);else{setDetail(d=>d?.id===row.id?{...d,status}:d);onRefresh();}}
 async function remove(row:RecordRow){if(row.id==null||!confirm("确定删除这条订单吗？删除后无法恢复。"))return;setBusy(row.id);setNotice("");const {error}=await supabase.from("bookings").delete().eq("id",row.id);setBusy(null);if(error)setNotice("删除失败："+error.message);else{if(detail?.id===row.id)setDetail(null);onRefresh();}}
 if(detail){return <section className="destinationEditor"><header className="destinationEditorHead"><div><button className="adminBack" onClick={()=>setDetail(null)}>← 返回订单列表</button><p>订单详情</p><h2>{String(detail.booking_no??detail.order_no??detail.full_name??detail.name??"订单")}</h2><span>{detail.created_at?new Date(String(detail.created_at)).toLocaleString("zh-CN"):""}</span></div><div className="destinationEditorActions">{hasStatus&&<select value={String(detail.status??"new")} disabled={busy===detail.id} onChange={e=>setStatus(detail,e.target.value)}><option value="new">新订单</option><option value="confirmed">已确认</option><option value="processing">处理中</option><option value="completed">已完成</option><option value="cancelled">已取消</option></select>}<button className="danger" disabled={busy===detail.id} onClick={()=>remove(detail)}>删除订单</button></div></header>{notice&&<div className="adminEmpty error"><p>{notice}</p></div>}<div className="destinationCard"><div className="destinationCardTitle"><b>完整订单信息</b><span>按当前 bookings 数据表实际字段显示。</span></div><div className="recordDetailGrid">{Object.entries(detail).map(([k,v])=><div key={k} className={/message|notes|remark|description/i.test(k)?"wide":""}><b>{adminFieldLabel(k)}</b><p>{prettyAdminValue(v)}</p></div>)}</div></div></section>}
 return <section className="adminPanel"><header><div><h2>订单管理</h2><p>查看订单详情、处理状态并管理订单记录。</p></div><button onClick={onRefresh}>↻ 刷新</button></header>{(message||notice)&&<div className="adminEmpty error"><p>{message||notice}</p></div>}{loading?<div className="adminEmpty">正在加载订单…</div>:ordered.length===0?<div className="adminEmpty"><b>暂无订单</b><p>客户提交的订单会显示在这里。</p></div>:<div className="bookingList">{ordered.map((row,i)=><article className="bookingCard" key={String(row.id??i)}><div><small>{row.created_at?new Date(String(row.created_at)).toLocaleString("zh-CN"):""}</small><h3>{String(row.booking_no??row.order_no??row.full_name??row.name??"订单")}</h3><p>{String(row.tour_name??row.tour??row.destination??row.email??"")}</p></div><div className="recordActions"><button onClick={()=>setDetail(row)}>查看详情</button><button className="danger" disabled={busy===row.id} onClick={()=>remove(row)}>删除</button></div></article>)}</div>}</section>
}

function Collection({ table, title, rows, loading, message, onRefresh }: { table: TableName; title: string; rows: RecordRow[]; loading: boolean; message: string; onRefresh: () => void }) {
  const supabase = useMemo(() => createClient(), []);
  const [editing, setEditing] = useState<RecordRow | null>(null);
  const [draft, setDraft] = useState<RecordRow>({});
  const [saving, setSaving] = useState(false);
  const [actionMessage, setActionMessage] = useState("");
  const columns = rows.length ? Object.keys(rows[0]).slice(0, 7) : [];
  const canEdit = editableTables.has(table);

  function openEditor(row?: RecordRow) {
    setActionMessage("");
    if (row) {
      setEditing(row);
      setDraft({ ...row });
      return;
    }
    const template = rows[0]
      ? Object.fromEntries(
          Object.entries(rows[0])
            .filter(([key]) => !["id", "created_at", "updated_at"].includes(key))
            .map(([key, value]) => [key, typeof value === "boolean" ? false : ""])
        )
      : {};
    setEditing({});
    setDraft(template);
  }

  async function save() {
    setSaving(true); setActionMessage("");
    const payload = Object.fromEntries(Object.entries(draft).filter(([key]) => !["id", "created_at", "updated_at"].includes(key)));
    const id = editing?.id;
    const query = id == null ? supabase.from(table).insert(payload) : supabase.from(table).update(payload).eq("id", id);
    const { error } = await query;
    if (error) setActionMessage(error.message); else { setEditing(null); onRefresh(); }
    setSaving(false);
  }

  async function remove(row: RecordRow) {
    if (row.id == null || !confirm("确定删除这条记录吗？此操作无法撤销。")) return;
    const { error } = await supabase.from(table).delete().eq("id", row.id);
    if (error) setActionMessage(error.message); else onRefresh();
  }

  const fields = editing ? Object.keys(draft).filter((key) => !["id", "created_at", "updated_at"].includes(key)) : [];
  return <section className="adminPanel"><header><div><h2>{title}</h2><p>{canEdit ? "可直接新增、编辑和删除 Supabase 数据库内容。" : "实时读取 Supabase 数据库记录。"}</p></div><div style={{display:"flex",gap:8}}>{canEdit && <button onClick={() => openEditor()}>＋ 新增</button>}<button onClick={onRefresh}>↻ 刷新</button></div></header>
    {(message || actionMessage) && <div className="adminEmpty error"><b>操作未完成</b><p>{message || actionMessage}</p><small>请检查该账号的 Supabase RLS 写入权限。</small></div>}
    {editing && <div className="mediaUpload" style={{display:"block"}}><div style={{marginBottom:16}}><b>{editing.id == null ? "新增内容" : "编辑内容"}</b><p>后台字段为中文操作界面；面向游客的内容请继续填写英文。</p></div>
      {fields.length === 0 ? <p>暂时无法读取字段结构，请先刷新页面后重试。</p> : <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(260px,1fr))",gap:14}}>{fields.map((field) => {
        const value = draft[field]; const isBool = typeof value === "boolean"; const isLong = typeof value === "string" && (value.length > 80 || /description|content|summary|subtitle/i.test(field));
        return <label key={field} style={{display:"grid",gap:6,fontSize:13,fontWeight:700}}>{field.replaceAll("_"," ")}
          {isBool ? <select value={String(value)} onChange={(e) => setDraft({...draft,[field]:e.target.value === "true"})}><option value="true">是</option><option value="false">否</option></select> : isLong ? <textarea rows={4} value={formatValue(value) === "—" ? "" : formatValue(value)} onChange={(e) => setDraft({...draft,[field]:e.target.value})} /> : <input value={formatValue(value) === "—" ? "" : formatValue(value)} onChange={(e) => setDraft({...draft,[field]:e.target.value})} />}
        </label>})}</div>}
      <div style={{display:"flex",gap:10,marginTop:18}}><button className="adminPrimary" disabled={saving || fields.length === 0} onClick={save}>{saving ? "正在保存…" : "保存"}</button><button onClick={() => setEditing(null)}>取消</button></div>
    </div>}
    {loading ? <div className="adminEmpty">正在加载数据…</div> : rows.length === 0 ? <div className="adminEmpty"><b>暂无数据</b><p>当前没有可显示的数据。</p>{canEdit && <button onClick={() => openEditor()}>新增第一条内容</button>}</div> : <div className="adminTableWrap"><table><thead><tr>{columns.map((column) => <th key={column}>{column.replaceAll("_", " ")}</th>)}{canEdit && <th>操作</th>}</tr></thead><tbody>{rows.map((row, index) => <tr key={String(row.id ?? index)}>{columns.map((column) => <td key={column} title={formatValue(row[column])}>{formatValue(row[column])}</td>)}{canEdit && <td><div style={{display:"flex",gap:8}}><button onClick={() => openEditor(row)}>编辑</button><button onClick={() => remove(row)}>删除</button></div></td>}</tr>)}</tbody></table></div>}
  </section>;
}


const GUIDE_CATEGORIES=["Planning Your Trip","Visa & Entry","Getting Around","Payments & Apps","Destinations","Culture & Experiences"] as const;

function GuideManager({rows,loading,message,onRefresh,newsMode=false}:{rows:RecordRow[];loading:boolean;message:string;onRefresh:()=>void;newsMode?:boolean}){const supabase=useMemo(()=>createClient(),[]);const [editing,setEditing]=useState<RecordRow|null>(null);const [guideFilter,setGuideFilter]=useState("全部");const guideCategories=useMemo(()=>Array.from(new Set(rows.map(r=>String(r.category??"未分类").trim()||"未分类"))).sort((a,b)=>{const ai=GUIDE_CATEGORIES.indexOf(a as typeof GUIDE_CATEGORIES[number]);const bi=GUIDE_CATEGORIES.indexOf(b as typeof GUIDE_CATEGORIES[number]);return (ai<0?999:ai)-(bi<0?999:bi)||a.localeCompare(b)}),[rows]);const filteredGuides=guideFilter==="全部"?rows:rows.filter(r=>(String(r.category??"未分类").trim()||"未分类")===guideFilter);const [draft,setDraft]=useState<RecordRow>({});const [saving,setSaving]=useState(false);const [uploading,setUploading]=useState(false);const [msg,setMsg]=useState("");
 function open(row?:RecordRow){setMsg("");if(row){setEditing(row);setDraft({...row});return;}const template:RecordRow=rows[0]?Object.fromEntries(Object.entries(rows[0]).filter(([k])=>!["id","created_at","updated_at","published_at"].includes(k)).map(([k,v])=>[k,typeof v==="boolean"?false:k==="author"||k==="author_name"?"seekchinatravel":""])):{title:"",slug:"",category:"",content:"",is_featured:false,is_published:false};setEditing({});setDraft(newsMode?{...template,category:"China Travel Updates",is_featured:false}:template);}
 async function upload(file?:File){if(!file)return;if(!imageField){setMsg("当前 travel_guides 数据表没有可用的图片字段，请先保存攻略文字内容。");return;}setUploading(true);const safe=file.name.replace(/[^a-zA-Z0-9._-]/g,"-");const path="travel-guides/"+Date.now()+"-"+safe;const {error}=await supabase.storage.from("website-media").upload(path, await optimizePhotoUpload(file));if(error)setMsg(error.message);else{const {data}=supabase.storage.from("website-media").getPublicUrl(path);setDraft(d=>({...d,[imageField]:data.publicUrl}));}setUploading(false);}
 async function save(){setSaving(true);setMsg("");const guideTitle=String(draft.title??draft.name??"").trim();const guideSlug=normalizeSlug(draft.slug||guideTitle);if(!guideTitle){setMsg("请先填写英文标题。");setSaving(false);return;}if(!guideSlug){setMsg("请先填写 URL 标识（slug）。");setSaving(false);return;}const normalizedGuide={...draft,slug:guideSlug,...(newsMode?{category:"China Travel Updates",is_featured:false}:{})};const numericGuideFields=new Set(["sort_order","display_order","image_position_x","image_position_y"]);const payload=Object.fromEntries(Object.entries(normalizedGuide).filter(([k,v])=>!["id","created_at","updated_at","published_at","sort_order"].includes(k)&&!(newsMode&&["hero_image_url","image_url","cover_image_url","image_position_x","image_position_y"].includes(k))&&!(editing?.id==null&&["hero_image_url","image_url","cover_image_url"].includes(k)&&!v)).map(([k,v])=>[k,numericGuideFields.has(k)?(v===""||v==null?null:Number(v)):v]));const q=editing?.id==null?supabase.from("travel_guides").insert(payload):supabase.from("travel_guides").update(payload).eq("id",editing.id);const {error}=await q;if(error)setMsg(error.message);else{setEditing(null);onRefresh();}setSaving(false);}
 async function remove(row:RecordRow){if(row.id==null||!confirm("确定删除这篇内容吗？"))return;const {error}=await supabase.from("travel_guides").delete().eq("id",row.id);if(error)setMsg(error.message);else onRefresh();}
 const fields=editing?Array.from(new Set([...Object.keys(draft).filter(k=>!["id","created_at","updated_at"].includes(k)),...(newsMode?[]:["is_featured"])])):[];const imageField=newsMode?undefined:fields.find(k=>["hero_image_url","image_url","cover_image_url"].includes(k));const titleKey=fields.includes("title")?"title":fields.includes("name")?"name":"";const summaryKey=fields.find(k=>["summary","short_description","subtitle"].includes(k));const contentKey=fields.find(k=>["content","description"].includes(k));const hidden=new Set([imageField,titleKey,summaryKey,contentKey,"image_position_x","image_position_y"].filter(Boolean));const other=fields.filter(k=>!hidden.has(k)&&k!=="sort_order"&&!(newsMode&&(k==="is_featured"||["hero_image_url","image_url","cover_image_url","image_position_x","image_position_y"].includes(k))));const imagePosX=Math.max(0,Math.min(100,Number(draft.image_position_x??50)));const imagePosY=Math.max(0,Math.min(100,Number(draft.image_position_y??50)));
 if(editing)return <section className="destinationEditor"><header className="destinationEditorHead"><div><button className="adminBack" onClick={()=>setEditing(null)}>← 返回{newsMode?"新闻":"攻略"}列表</button><p>{newsMode?"旅游新闻编辑":"旅行攻略编辑"}</p><h2>{editing.id==null?(newsMode?"新增旅游新闻":"新增旅行攻略"):String(draft[titleKey]??"编辑攻略")}</h2><span>面向游客的标题和正文请填写英文。</span></div><div className="destinationEditorActions"><button onClick={()=>setEditing(null)}>取消</button><button className="adminPrimary" disabled={saving} onClick={save}>{saving?"正在保存…":(newsMode?"保存新闻":"保存攻略")}</button></div></header>{msg&&<div className="adminEmpty error"><p>{msg}</p></div>}
 <div className="destinationCard"><div className="destinationCardTitle"><b>01 · 基本信息</b><span>标题、URL、分类和发布状态。</span></div><div className="destinationFormGrid">{titleKey&&<label><span>{newsMode?"新闻英文标题":"攻略英文标题"}</span><input value={String(draft[titleKey]??"")} onChange={e=>setDraft({...draft,[titleKey]:e.target.value})}/></label>}{other.map(k=>{const bool=typeof draft[k]==="boolean";return <label key={k}><span>{k==="slug"?"URL 标识":k==="category"?"攻略分类":k==="is_published"?"发布到网站":k==="is_featured"?"精选攻略（顶部推荐）":k.replaceAll("_"," ")}</span>{bool?<input type="checkbox" checked={Boolean(draft[k])} onChange={e=>setDraft({...draft,[k]:e.target.checked})}/>:k==="category"&&newsMode?<input value="China Travel Updates" disabled/>:k==="category"?<select value={String(draft[k]??"")} onChange={e=>setDraft({...draft,[k]:e.target.value})}><option value="">请选择攻略分类</option>{GUIDE_CATEGORIES.map(cat=><option value={cat} key={cat}>{cat}</option>)}</select>:<input value={String(draft[k]??"")} onChange={e=>setDraft({...draft,[k]:k==="slug"?normalizeSlug(e.target.value):e.target.value})}/>}{k==="slug"&&<small>自动规范为小写英文 + 短横线；留空时保存会根据英文标题自动生成。</small>}</label>})}</div></div>
 {imageField&&<div className="destinationCard"><div className="destinationCardTitle"><b>02 · 攻略主图</b><span>用于攻略列表卡片和详情页顶部 Banner；可调整前台裁切时重点展示的位置。</span></div><div className="destinationImageBox">{draft[imageField]?<><div className="guideCropPreview"><img src={String(draft[imageField])} alt="" style={{objectPosition:`${imagePosX}% ${imagePosY}%`}}/><span className="guideCropFocus" style={{left:`${imagePosX}%`,top:`${imagePosY}%`}}/></div><div className="guideCropControls"><label><span>左右位置 {Math.round(imagePosX)}%</span><input type="range" min="0" max="100" value={imagePosX} onChange={e=>setDraft({...draft,image_position_x:Number(e.target.value)})}/></label><label><span>上下位置 {Math.round(imagePosY)}%</span><input type="range" min="0" max="100" value={imagePosY} onChange={e=>setDraft({...draft,image_position_y:Number(e.target.value)})}/></label><button type="button" onClick={()=>setDraft({...draft,image_position_x:50,image_position_y:50})}>恢复居中</button><small>拖动滑杆，预览框会模拟前台 Banner / 卡片的裁切重点。</small></div></>:<div className="destinationImageEmpty">暂无图片</div>}<label className="destinationUpload">{uploading?"上传中…":"上传 / 更换图片"}<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={e=>upload(e.target.files?.[0])}/></label><MediaPicker onSelect={url=>setDraft(d=>({...d,[imageField!]:url}))}/></div></div>}
 {summaryKey&&<div className="destinationCard"><div className="destinationCardTitle"><b>{imageField?"03":"02"} · 简短介绍</b><span>用于攻略列表摘要和详情页标题下方。</span></div><textarea rows={4} value={String(draft[summaryKey]??"")} onChange={e=>setDraft({...draft,[summaryKey]:e.target.value})}/></div>}
 {contentKey&&<div className="destinationCard"><div className="destinationCardTitle"><b>{imageField?(summaryKey?"04":"03"):(summaryKey?"03":"02")} · 攻略正文</b><span>支持标题、列表、链接和正文图片。</span></div><RichTextEditor label={newsMode?"新闻正文":"攻略正文"} uploadFolder={newsMode?"travel-news":"content"} value={String(draft[contentKey]??"")} onChange={v=>setDraft(d=>({...d,[contentKey]:v}))}/></div>}
 </section>;
 return <section className="adminPanel destinationManager"><header><div><h2>{newsMode?"旅游新闻":"旅行攻略"}</h2><p>{newsMode?"管理面向国际游客的中国旅游最新资讯。":"管理面向国际游客的中国旅行实用内容。"}</p></div><div className="destinationListActions"><button onClick={onRefresh}>↻ 刷新</button><button className="adminPrimary" onClick={()=>open()}>＋ 新增{newsMode?"新闻":"攻略"}</button></div></header>{(message||msg)&&<div className="adminEmpty error"><p>{message||msg}</p></div>}{!newsMode&&<div className="adminCategoryFilters" aria-label="按栏目筛选攻略">{["全部",...guideCategories].map(category=><button type="button" key={category} className={guideFilter===category?"selected":""} aria-pressed={guideFilter===category} onClick={()=>setGuideFilter(category)}>{category==="全部"?"全部攻略":category}</button>)}</div>}{loading?<div className="adminEmpty">正在加载旅行攻略…</div>:rows.length===0?<div className="adminEmpty"><b>还没有旅行攻略</b><p>点击“新增攻略”创建第一篇内容。</p></div>:<div className="destinationList">{(newsMode?rows:filteredGuides).map((r,i)=>{const img=String(r.hero_image_url??r.image_url??r.cover_image_url??"");return <article key={String(r.id??i)}>{img?<img src={img} alt=""/>:<div className="destinationThumb">文</div>}<div className="destinationListBody"><div><h3>{r.slug?<a href={"/travel-guide/"+encodeURIComponent(String(r.slug))} target="_blank" rel="noopener noreferrer">{String(r.title??r.name??"未命名攻略")} ↗</a>:String(r.title??r.name??"未命名攻略")}</h3><span>{String(r.category??"Travel Guide")}</span></div><p>{String(r.summary??r.short_description??"")}</p></div><div className="destinationRowActions"><button onClick={()=>open(r)}>编辑</button><button className="danger" onClick={()=>remove(r)}>删除</button></div></article>})}</div>}</section>;}

