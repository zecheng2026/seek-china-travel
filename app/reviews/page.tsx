"use client";
import {useEffect,useMemo,useState} from "react";
import Link from "next/link";
import ManagedHero from "../components/ManagedHero";
import ReviewAvatar from "../components/ReviewAvatar";
import {submitReviewWithPhotos,reviewPhotoUrls} from "../../utils/reviewPhotos";
import SctReplyAvatar from "../components/SctReplyAvatar";
import {createClient} from "../../utils/supabase/client";

const reviewsHeroDefaults={eyebrow:"SEEK CHINA TRAVEL",title:"Traveler Reviews",subtitle:"Real journeys, real stories. Discover what travelers say about exploring China with SCT.",image:"/images/china-hero.jpg",overlay:48,button_text:"",button_link:""};
type DisplayReview={avatar_url?:string|null;id:string;name:string;country:string;route:string;text:string;rating:number;travel_date?:string|null;images:string[];category:"tour"|"destination"|"general";reply?:string;featured?:boolean;created_at?:string};
type Review={id?:string|number;name?:string;country?:string;route?:string;text?:string;rating?:number;images?:string[];published?:boolean;featured_reviews?:boolean;avatar_url?:string|null};
const REVIEW_BATCH=18;
function travelMonth(value:string){const date=new Date(value+"T00:00:00Z");return Number.isNaN(date.getTime())?value:"Traveled in "+new Intl.DateTimeFormat("en-US",{month:"long",year:"numeric",timeZone:"UTC"}).format(date)}
export default function ReviewsPage(){
 const supabase=useMemo(()=>createClient(),[]);
 const [reviews,setReviews]=useState<Review[]>([]);
 const [loading,setLoading]=useState(true);const [reviewsError,setReviewsError]=useState("");
 const [filter,setFilter]=useState("all");const [page,setPage]=useState(1);const [titles,setTitles]=useState<Record<string,string>>({});const [selected,setSelected]=useState<DisplayReview|null>(null);
 const [submittedReviews,setSubmittedReviews]=useState<{id:string;name:string;rating:number|null;country?:string|null;travel_date?:string|null;body:string;context_type:string;context_slug:string;admin_reply:string|null;featured_reviews:boolean;created_at:string;avatar_url?:string|null;images?:string[]}[]>([]);
 const [name,setName]=useState("");const [email,setEmail]=useState("");const [rating,setRating]=useState(0);const [body,setBody]=useState("");const [website,setWebsite]=useState("");const [photos,setPhotos]=useState<File[]>([]);const [busy,setBusy]=useState(false);const [notice,setNotice]=useState("");
 const allReviews:DisplayReview[]=[...reviews.map((r,i)=>({id:"legacy-"+String(r.id??i),name:r.name||"Traveler",country:r.country||"",travel_date:null,route:r.route||"",text:r.text||"",rating:Number(r.rating)||0,images:Array.isArray(r.images)?r.images:[],category:"general" as const,featured:r.featured_reviews===true,avatar_url:r.avatar_url,created_at:""})),...submittedReviews.map(r=>({id:"submitted-"+r.id,name:r.name,country:r.country||"",travel_date:r.travel_date,route:r.context_type==="general"?"":(titles[r.context_type+":"+r.context_slug]||(r.context_type==="tour"?"Private China Tour":"China Destination")),text:r.body,rating:r.rating??0,images:reviewPhotoUrls(r.images,process.env.NEXT_PUBLIC_SUPABASE_URL||""),category:(r.context_type==="tour"?"tour":r.context_type==="destination"?"destination":"general") as "tour"|"destination"|"general",reply:r.admin_reply||undefined,avatar_url:r.avatar_url,featured:r.featured_reviews,created_at:r.created_at}))].sort((a,b)=>Number(!!b.featured)-Number(!!a.featured)||(b.travel_date||b.created_at||"").localeCompare(a.travel_date||a.created_at||""));
 const normalizedReviews=allReviews.map((r,i)=>({...r,featured:r.featured===true&&allReviews.slice(0,i).filter(v=>v.featured===true).length<3}));
 const filtered=normalizedReviews.filter(r=>filter==="all"||r.category===filter);
 const totalPages=Math.max(1,Math.ceil(filtered.length/REVIEW_BATCH));
 const currentPage=Math.min(page,totalPages);
 const changePage=(next:number)=>{setPage(next);document.getElementById("review-list")?.scrollIntoView({behavior:"smooth",block:"start"})};

 async function submit(e:React.FormEvent<HTMLFormElement>){e.preventDefault();if(busy||!rating)return;setBusy(true);setNotice("");try{await submitReviewWithPhotos(supabase,{p_context_type:"general",p_context_slug:"all",p_name:name.trim(),p_email:email.trim(),p_rating:rating,p_body:body.trim(),p_website:website},photos);}catch(err){setBusy(false);setNotice(err instanceof Error?err.message:"Unable to submit your review.");return;}setBusy(false);setPhotos([]);setNotice("Thank you! Your review has been submitted for moderation.");setName("");setEmail("");setBody("");setRating(0);}

 useEffect(()=>{let active=true;supabase.from("traveler_reviews").select("id,name,rating,country,travel_date,body,context_type,context_slug,admin_reply,featured_reviews,created_at,avatar_url,images").eq("status","approved").order("created_at",{ascending:false}).limit(500).then(({data,error})=>{if(!active)return;if(error){setReviewsError("Traveler reviews are temporarily unavailable.");console.error("Failed to load traveler reviews",error);return;}setReviewsError("");setSubmittedReviews(data??[])});return()=>{active=false}},[supabase]);
 useEffect(()=>{let active=true;Promise.all([supabase.from("tours").select("slug,title").eq("is_published",true),supabase.from("destinations").select("slug,name").eq("is_active",true)]).then(([t,d])=>{if(!active)return;const next:Record<string,string>={};for(const row of t.data??[]){if(row.slug&&row.title)next["tour:"+row.slug]=row.title}for(const row of d.data??[]){if(row.slug&&row.name)next["destination:"+row.slug]=row.name}setTitles(next)});return()=>{active=false}},[supabase]);
 useEffect(()=>{let alive=true;supabase.from("homepage_sections").select("content").eq("section_key","home:reviews").maybeSingle().then(({data})=>{
  if(!alive)return;
  try{const value=typeof data?.content==="string"?JSON.parse(data.content):data?.content;setReviews(Array.isArray(value?.reviews)?value.reviews.filter((r:Review)=>r?.published!==false&&String(r?.text??"").trim()):[])}catch{setReviews([])}
  setLoading(false);
 });return()=>{alive=false}},[supabase]);
 return <><ManagedHero pageKey="reviews" defaults={reviewsHeroDefaults}/><main style={{maxWidth:1100,margin:"0 auto",padding:"40px 20px 80px"}}>
  <div className="sctReviewsFilters" role="group" aria-label="Filter reviews">{[["all","All Reviews"],["tour","Tour Reviews"],["destination","Destination Reviews"]].map(([key,label])=><button key={key} type="button" className={filter===key?"active":""} aria-pressed={filter===key} onClick={()=>{setFilter(key);setPage(1)}}>{label}</button>)}</div>
  {reviewsError&&<p role="alert">{reviewsError}</p>}{loading?<p>Loading reviews…</p>:filtered.length===0?<p>There are no published reviews in this category yet.</p>:
  <div id="review-list" className="sctReviewsGrid">{filtered.slice((currentPage-1)*REVIEW_BATCH,currentPage*REVIEW_BATCH).map(r=><article className="sctReviewsCard" key={r.id}>
    <div className="sctReviewsCardTop"><span>{r.category==="tour"?"TOUR REVIEW":r.category==="destination"?"DESTINATION REVIEW":"TRAVELER STORY"}</span>{r.rating>0&&<span className="sctReviewsStars" aria-label={r.rating+" out of 5 stars"}>{"★".repeat(r.rating)}{"☆".repeat(5-r.rating)}</span>}</div>
    {r.route&&<h3>{r.route}</h3>}
    <p className="sctReviewsExcerpt">{r.text}</p>
    {r.text.length>155&&<button className="sctReviewsReadMore" onClick={()=>setSelected(r)} type="button">Read More →</button>}
    {r.images.length>0&&<div className="sctReviewsImages">{r.images.slice(0,3).map((src,i)=><img src={src} alt={"Traveler photo "+(i+1)} loading="lazy" key={i}/>)}</div>}
    <footer style={{display:"flex",alignItems:"center",gap:10}}><ReviewAvatar name={r.name} url={r.avatar_url} size={40}/><strong>{r.name}</strong>{r.country&&<small>{r.country}</small>}</footer>{r.travel_date&&<small className="sctReviewsTravelDate">{travelMonth(r.travel_date)}</small>}
  </article>)}</div>}
  {!loading&&totalPages>1&&<nav className="sctReviewsPagination sctReviewsNumbered" aria-label="Review pages"><button type="button" aria-label="Previous page" disabled={currentPage===1} onClick={()=>changePage(currentPage-1)}>‹</button>{Array.from({length:totalPages},(_,i)=>i+1).map(n=><button key={n} type="button" aria-label={"Page "+n} aria-current={n===currentPage?"page":undefined} onClick={()=>changePage(n)}>{n}</button>)}<button type="button" aria-label="Next page" disabled={currentPage===totalPages} onClick={()=>changePage(currentPage+1)}>›</button></nav>}
  {selected&&<div className="sctReviewsOverlay" role="presentation" onClick={()=>setSelected(null)}><section className="sctReviewsDialog" role="dialog" aria-modal="true" aria-label="Full traveler review" onClick={e=>e.stopPropagation()}><button className="sctReviewsClose" onClick={()=>setSelected(null)} aria-label="Close full review">×</button><h2>{selected.route||"Traveler Review"}</h2>{selected.rating>0&&<p className="sctReviewsStars">{"★".repeat(selected.rating)}</p>}<p style={{whiteSpace:"pre-wrap"}}>{selected.text}</p>{selected.images.length>0&&<div className="sctReviewsImages">{selected.images.map((src,i)=><img src={src} alt={"Traveler photo "+(i+1)} key={i}/>)}</div>}<div style={{display:"flex",alignItems:"center",gap:10}}><ReviewAvatar name={selected.name} url={selected.avatar_url}/><strong>{selected.name}</strong>{selected.country&&" · "+selected.country}</div>{selected.travel_date&&<p className="sctReviewsTravelDate">{travelMonth(selected.travel_date)}</p>}{selected.reply&&<div style={{background:"#edf5fc",padding:16,borderRadius:12,marginTop:20}}><div style={{display:"flex",alignItems:"center",gap:10,marginBottom:8}}><SctReplyAvatar/><strong>Response from SCT</strong></div><p>{selected.reply}</p></div>}</section></div>}
  <section id="leave-review" className="sctReviewFormCard" style={{marginTop:44,scrollMarginTop:110}}>
   <h2>Leave a Review</h2><p className="sctReviewHelp">Have you traveled with SCT? Share your experience. Reviews are published after moderation.</p>
   <form className="sctReviewForm" onSubmit={submit}>
    <label className="sctReviewSrOnly" htmlFor="all-review-name">Your name</label><input id="all-review-name" required maxLength={100} placeholder="Your name" autoComplete="name" value={name} onChange={e=>setName(e.target.value)}/>
    <label className="sctReviewSrOnly" htmlFor="all-review-email">Your email (not published)</label><input id="all-review-email" required type="email" maxLength={254} placeholder="Your email (not published)" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)}/>
    <fieldset className="sctReviewRating"><legend>Your rating</legend><div className="sctReviewStars" role="group" aria-label="Your rating">{[1,2,3,4,5].map(n=><button type="button" key={n} aria-label={n+" star"+(n>1?"s":"")} aria-pressed={rating===n} onClick={()=>setRating(n)} className={n<=rating?"selected":""}>★</button>)}</div></fieldset>
    <label className="sctReviewSrOnly" htmlFor="all-review-body">Your review</label><textarea id="all-review-body" required minLength={10} maxLength={3000} rows={4} placeholder="Share your travel experience..." value={body} onChange={e=>setBody(e.target.value)}/>
    <div className="sctReviewSrOnly" aria-hidden="true"><label>Website<input tabIndex={-1} autoComplete="off" value={website} onChange={e=>setWebsite(e.target.value)}/></label></div>
    <label>Add travel photos (up to 3)<input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy} onChange={e=>{const selected=Array.from(e.target.files||[]);setPhotos(prev=>{const next=[...prev,...selected].slice(0,3);if(prev.length+selected.length>3)setNotice("You can add up to 3 photos.");else setNotice("");return next;});e.currentTarget.value="";}}/></label>{photos.length>0&&<div style={{display:"flex",gap:8,flexWrap:"wrap",margin:"8px 0"}}>{photos.map((f,i)=><span key={i} style={{display:"inline-flex",alignItems:"center",gap:6,padding:"6px 10px",border:"1px solid #d9e2ea",borderRadius:8,fontSize:12}}>{f.name}<button type="button" aria-label={"Remove "+f.name} onClick={()=>setPhotos(v=>v.filter((_,n)=>n!==i))} style={{border:0,background:"transparent",cursor:"pointer",fontSize:16}}>×</button></span>)}</div>}
    <button className="sctReviewSubmit" type="submit" disabled={busy||rating===0}>{busy?"Submitting…":"Submit Review →"}</button><p className="sctReviewDisclaimer">Reviews are published after moderation.</p>{notice&&<p role="status" className="sctReviewNotice">{notice}</p>}
   </form>
  </section>
  <p style={{marginTop:36}}>Ready to create your own China travel story? <Link href="/quote">Plan your journey →</Link></p>
 </main></>;

}
