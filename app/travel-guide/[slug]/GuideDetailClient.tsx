"use client";
import Link from "next/link";
import {useEffect,useMemo,useState} from "react";
import {createClient} from "../../../utils/supabase/client";
import QuickInquiry from "../../components/QuickInquiry";

type Row=Record<string,unknown>;
const value=(v:unknown)=>String(v??"").trim();
const normalize=(v:unknown)=>value(v).toLowerCase();
function Html({value:html}:{value:unknown}){return html?<div className="tourHtml" dangerouslySetInnerHTML={{__html:String(html)}}/>:null;}
function matches(text:string,name:string){const n=normalize(name);if(n.length<4)return false;const pos=text.indexOf(n);if(pos<0)return false;const before=text[pos-1]??" ";const after=text[pos+n.length]??" ";return !/[a-z]/.test(before)&&!/[a-z]/.test(after);}
function prioritize<T extends Row>(items:T[],score:(item:T)=>number,limit:number){return items.map((item,index)=>({item,index,score:score(item)})).sort((a,b)=>b.score-a.score||a.index-b.index).slice(0,limit).map(x=>x.item);}

export default function GuideDetail({slug:slugProp,initialGuide,initialDestinations=[],initialTours=[]}:{slug?:string;initialGuide?:Row|null;initialDestinations?:Row[];initialTours?:Row[]}){
 const supabase=useMemo(()=>createClient(),[]);
 const [runtimeSlug,setRuntimeSlug]=useState("");
 const slug=slugProp??runtimeSlug;
 const [guide,setGuide]=useState<Row|null>(initialGuide??null);
 const [destinations,setDestinations]=useState<Row[]>([]);
 const [tours,setTours]=useState<Row[]>([]);
 const [loading,setLoading]=useState(!initialGuide);
 useEffect(()=>{if(slugProp)return;const segments=window.location.pathname.split("/").filter(Boolean);const guideIndex=segments.indexOf("travel-guide");const pathSlug=guideIndex>=0?segments[guideIndex+1]??"":"";let decoded=pathSlug;try{decoded=decodeURIComponent(pathSlug);}catch{}setRuntimeSlug(decoded||new URLSearchParams(window.location.search).get("slug")||"");},[slugProp]);
 useEffect(()=>{if(initialGuide){setGuide(initialGuide);setLoading(false);return;}if(!slug){setLoading(false);return;}let cancelled=false;setLoading(true);setDestinations([]);setTours([]);const timeout=new Promise<never>((_,reject)=>setTimeout(()=>reject(new Error("Guide request timed out")),10000));void Promise.race([supabase.from("travel_guides").select("*").eq("slug",slug).eq("is_published",true).maybeSingle(),timeout]).then(({data})=>{if(!cancelled)setGuide((data as Row|null)??null);}).catch(()=>{if(!cancelled)setGuide(null);}).finally(()=>{if(!cancelled)setLoading(false);});return ()=>{cancelled=true;};},[slug,supabase,initialGuide]);
 useEffect(()=>{
  if(!guide)return;
  let cancelled=false;
  const articleText=[guide.title,guide.name,guide.summary,guide.short_description,guide.content,guide.description].map(v=>value(v).replace(/<[^>]*>/g," ")).join(" ").toLowerCase();
  const applyRecommendations=(destinationRows:Row[],tourRows:Row[])=>{
   if(cancelled)return;
   const allDestinations=destinationRows.filter(d=>value(d.slug)&&value(d.name));
   const rankedDestinations=prioritize(allDestinations,d=>matches(articleText,value(d.name))?2:0,4);
   setDestinations(rankedDestinations);
   const relevantIds=new Set(rankedDestinations.filter(d=>matches(articleText,value(d.name))).map(d=>value(d.id)));
   const relevantNames=new Set(rankedDestinations.filter(d=>matches(articleText,value(d.name))).map(d=>normalize(d.name)));
   const allTours=tourRows.filter(t=>value(t.slug)&&value(t.name??t.title));
   setTours(prioritize(allTours,t=>{
    const dest=normalize(t.destination);
    return (matches(articleText,value(t.name??t.title))?4:0)+(relevantIds.has(value(t.destination_id))||relevantNames.has(dest)?3:0)+(matches(articleText,dest)?2:0);
   },3));
  };
  if(initialDestinations.length||initialTours.length){applyRecommendations(initialDestinations,initialTours);return ()=>{cancelled=true;};}
  void Promise.all([supabase.from("destinations").select("*").eq("is_active",true),supabase.from("tours").select("*").eq("is_published",true)]).then(([d,t])=>{if(d.error||t.error)console.error("Article recommendations fetch failed",d.error?.message,t.error?.message);applyRecommendations((d.data as Row[]|null)??[],(t.data as Row[]|null)??[]);});
  return ()=>{cancelled=true;};
 },[guide,supabase,initialDestinations,initialTours]);
 if(loading)return <main className="tourLoading"><p>Loading travel guide…</p></main>;
 if(!guide)return <main className="tourLoading"><div><h1>Guide not found</h1><Link href="/travel-guide" className="btn">All Travel Guides →</Link></div></main>;
 const title=value(guide.title??guide.name)||"China Travel Guide";
 const image=(value(guide.hero_image_url)||value(guide.image_url)||value(guide.cover_image_url));
 const category=value(guide.category??guide.type)||"CHINA TRAVEL GUIDE";
 const imagePosition=`${Number(guide.image_position_x??50)}% ${Number(guide.image_position_y??50)}%`;
 const isNews=category==="China Travel Updates";
 const updatedAt=value(guide.updated_at??guide.created_at);
 const formattedDate=updatedAt&&!Number.isNaN(Date.parse(updatedAt))?new Date(updatedAt).toLocaleDateString("en-US",{year:"numeric",month:"long",day:"numeric"}):"";
 return <main className="guideDetail">
  <section className={isNews?"newsDetailHeader":"guideDetailHero"} style={!isNews&&image?{backgroundImage:"url('"+image+"')",backgroundPosition:imagePosition}:undefined}>{!isNews&&<div className="journeyHeroShade"/>}<div className="journeyHeroContent"><Link href={isNews?"/china-travel-updates":"/travel-guide"} className="journeyBack">← {isNews?"All Travel Updates":"Travel Guide"}</Link><p className="journeysKicker">{category.toUpperCase()}</p><h1>{title}</h1>{isNews&&<div className="newsPublishedDate">{formattedDate&&<span><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></svg>Updated {formattedDate}</span>}<span>SEEK CHINA TRAVEL</span></div>}{isNews&&image&&<img className="newsEditorialCover" src={image} alt={title} style={{objectPosition:imagePosition}} decoding="async" onError={e=>{e.currentTarget.hidden=true;}}/>}{!isNews&&Boolean(guide.summary??guide.short_description)&&<p>{value(guide.summary??guide.short_description)}</p>}</div></section>
  {isNews&&<style>{`
.newsContactQuote{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;box-sizing:border-box;margin-top:18px;padding:14px 18px;border-radius:999px;background:#d92532;color:#fff!important;text-decoration:none!important;font-size:14px;font-weight:700;transition:background .2s ease,transform .2s ease}.newsContactQuote:hover{background:#b91f2a;transform:translateY(-1px)}.newsContactQuote span{font-size:18px;line-height:1}.newsContactCard{overflow:hidden;background:#fff;border:1px solid #dce6ee;border-radius:16px;padding:0 22px 22px;box-shadow:0 8px 24px rgba(16,59,89,.04)}.newsContactVisual{position:relative;min-height:142px;margin:0 -22px 14px;padding:26px 22px 16px;overflow:hidden;isolation:isolate}.newsContactVisual:after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,#fff 0%,rgba(255,255,255,.98) 45%,rgba(255,255,255,.1) 100%);z-index:-1}.newsContactVisual img{position:absolute;right:0;top:0;width:60%;height:100%;object-fit:cover;z-index:-2}.newsContactVisual h3{position:relative;margin:0 0 8px;color:#103b59;font-size:23px;line-height:1.2;font-weight:700}.newsContactVisual p{position:relative;margin:0;max-width:215px;color:#718397;font-size:13px;line-height:1.65}.newsContactMethod{display:flex;align-items:center;gap:12px;padding:14px 12px;border-radius:12px;text-decoration:none;margin-top:12px;min-width:0}.newsContactWhatsapp{background:#e9f8ef;color:#087c3d}.newsContactEmail{background:#edf4ff;color:#12416d}.newsContactIcon{width:42px;height:42px;flex:0 0 42px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#fff;background:#06b95b;font-size:19px;font-weight:700}.newsContactEmail .newsContactIcon{background:#1683d9}.newsContactMethod>span:nth-child(2){display:flex;flex-direction:column;min-width:0;gap:3px}.newsContactMethod strong{font-size:13px;line-height:1.35}.newsContactMethod small{font-size:11px;line-height:1.45;color:#718397}.newsContactMethod b{font-size:12px;line-height:1.4;overflow-wrap:anywhere}.newsContactArrow{margin-left:auto;flex:0 0 auto;font-size:18px}.newsContactBenefits{list-style:none;padding:18px 0 0;margin:16px 0 0;border-top:1px solid #dce6ee;color:#5d7489;font-size:12px;line-height:1.55}.newsContactBenefits li{margin:0 0 9px}.newsContactBenefits li:before{content:"✓";color:#1674b9;font-weight:700;margin-right:9px}@media(max-width:900px){.newsContactCard{max-width:520px}.newsContactVisual{min-height:150px}}
.newsDetailHeader{background:#fff!important;background-image:none!important;min-height:0!important;height:auto!important;padding:24px max(24px,calc((100vw - 1120px)/2)) 24px!important;color:#103b59!important;border-bottom:1px solid #e5ebef}.newsDetailHeader .journeyHeroContent{position:static!important;transform:none!important;max-width:1120px!important;padding:0!important;margin:0!important;color:#103b59!important;text-align:left!important}.newsDetailHeader .journeyHeroContent h1{color:#103b59!important;font-size:clamp(28px,3.2vw,40px)!important;line-height:1.28!important;letter-spacing:-.025em;margin:12px 0 14px!important;text-shadow:none!important;max-width:100%!important;text-wrap:balance}.newsDetailHeader .journeyBack{margin-bottom:0!important;color:#57758a!important;font-size:13px!important;text-decoration:none}.newsDetailHeader .journeysKicker{color:#c92132!important;margin:16px 0 0!important;border-left:3px solid #c92132;padding-left:10px;line-height:1.4}.newsDetailHeader .newsPublishedDate{display:flex;flex-wrap:wrap;align-items:center;gap:8px 16px;color:#65798a!important;font-size:13px!important;margin:0!important;text-shadow:none!important}.newsPublishedDate span{display:inline-flex;align-items:center;gap:7px}.newsPublishedDate span+span{border-left:1px solid #dce6ee;padding-left:16px}.newsEditorialCover{display:block;width:100%;aspect-ratio:16/5;object-fit:cover;border-radius:10px;margin-top:22px}.newsEditorialCover[hidden]{display:none}.guideDetail:has(.newsDetailHeader) .guideArticleLayout{padding-top:32px!important}.guideDetail:has(.newsDetailHeader){max-width:100%;overflow-x:clip}.guideDetail:has(.newsDetailHeader) .guideArticleLayout{grid-template-columns:minmax(0,1fr) 320px;gap:48px}.guideDetail:has(.newsDetailHeader) .guideArticle,.guideDetail:has(.newsDetailHeader) .journeySidebar,.guideDetail:has(.newsDetailHeader) .tourHtml,.guideDetail:has(.newsDetailHeader) .guideRelated{min-width:0;max-width:100%}.guideDetail:has(.newsDetailHeader) .tourHtml{overflow-wrap:anywhere;word-break:normal}.guideDetail:has(.newsDetailHeader) .tourHtml pre,.guideDetail:has(.newsDetailHeader) .tourHtml table{display:block;max-width:100%;overflow-x:auto}.guideDetail:has(.newsDetailHeader) .tourHtml img,.guideDetail:has(.newsDetailHeader) .tourHtml iframe,.guideDetail:has(.newsDetailHeader) .tourHtml video{max-width:100%;height:auto}.newsDetailHeader .journeyHeroContent{width:100%!important;min-width:0!important}.newsDetailHeader h1{overflow-wrap:anywhere}@media(max-width:900px){.guideDetail:has(.newsDetailHeader) .guideArticleLayout{grid-template-columns:minmax(0,1fr);gap:28px}}@media(max-width:600px){.newsDetailHeader{padding:20px 16px!important}.newsEditorialCover{aspect-ratio:16/9;margin-top:18px}.newsDetailHeader .journeysKicker{margin-top:12px!important}.newsDetailHeader .journeyHeroContent h1{font-size:28px!important}.guideDetail:has(.newsDetailHeader) .guideArticleLayout{padding:26px 16px 70px!important}.guideDetail:has(.newsDetailHeader) .guideRelatedGrid{grid-template-columns:minmax(0,1fr)}.guideDetail:has(.newsDetailHeader) .journeyPlanCard{padding:22px}}`}</style>}
  <section className="guideArticleLayout"><article className="guideArticle">
   <Html value={guide.content??guide.description}/>
   <nav aria-label="Continue exploring China" className="guideRelated guideRelatedVisual">
    <section className="guideRelatedSection">
     <p className="journeysKicker">KEEP EXPLORING</p><h2>Explore Related Destinations</h2>
     {destinations.length>0?<div className="guideRelatedDestinationGrid">{destinations.map(d=>{
      const photo=value(d.hero_image_url??d.image_url??d.cover_image_url);
      return <Link className="guideRelatedDestinationCard" key={value(d.id??d.slug)} href={"/destinations/"+encodeURIComponent(value(d.slug))}>
       {photo?<img src={photo} alt={value(d.name)} loading="lazy" decoding="async" style={{objectPosition:`${Number(d.image_position_x??50)}% ${Number(d.image_position_y??50)}%`}}/>:<div className="guideRelatedPhotoFallback" aria-hidden="true"/>}
       <span className="guideRelatedDestinationShade"/><strong>{value(d.name)}</strong><span className="guideRelatedDestinationAction">Explore destination ↗</span>
      </Link>;
     })}</div>:<p><Link href="/destinations">Explore all China destinations →</Link></p>}
    </section>
    <section className="guideRelatedSection">
     <p className="journeysKicker">PLAN YOUR JOURNEY</p><h2>Recommended China Tours</h2>
     {tours.length>0?<div className="guideRelatedTourGrid">{tours.map(t=>{
      const photo=value(t.hero_image_url??t.image_url??t.cover_image_url);
      const days=value(t.duration_days??t.duration??t.days);
      return <Link className="guideRelatedTourCard" key={value(t.id??t.slug)} href={"/tours/"+encodeURIComponent(value(t.slug))}>
       <div className="guideRelatedTourVisual">{photo?<img src={photo} alt={value(t.name??t.title)} loading="lazy" decoding="async" style={{objectPosition:`${Number(t.image_position_x??50)}% ${Number(t.image_position_y??50)}%`}}/>:<div className="guideRelatedPhotoFallback" aria-hidden="true"/>}</div>
       <div className="guideRelatedTourBody"><small>PRIVATE CHINA TOUR{days?` · ${days} DAYS`:""}</small><strong>{value(t.name??t.title)}</strong><span>View tour itinerary ↗</span></div>
      </Link>;
     })}</div>:<p><Link href="/tours">Explore all private China tours →</Link></p>}
    </section>
   </nav>
  </article><aside className="journeySidebar">{isNews?<div className="newsContactCard"><div className="newsContactVisual"><img src="https://images.unsplash.com/photo-1508804185872-d7badad00f7d?auto=format&fit=crop&w=700&q=80" alt="Historic Beijing landmark" loading="lazy"/><div><h3>Get in Touch</h3><p>We’re here to help you plan your perfect trip to China.</p></div></div><a className="newsContactMethod newsContactWhatsapp" href="https://wa.me/8618807449678" target="_blank" rel="noreferrer"><span className="newsContactIcon" aria-hidden="true">☎</span><span><strong>Chat on WhatsApp</strong><small>Quick response within 24 hours</small><b>+86 18807449678</b></span><span className="newsContactArrow" aria-hidden="true">→</span></a><a className="newsContactMethod newsContactEmail" href="mailto:feiwu2879@gmail.com"><span className="newsContactIcon" aria-hidden="true">✉</span><span><strong>Send us an email</strong><small>We’ll reply within 24 hours</small><b>feiwu2879@gmail.com</b></span><span className="newsContactArrow" aria-hidden="true">→</span></a><ul className="newsContactBenefits"><li>Private, tailor-made journeys</li><li>China-based travel specialists</li><li>No unnecessary shopping stops</li><li>Clear pricing, no hidden fees</li><li>We usually reply within 24 hours.</li></ul><Link href="/quote" className="newsContactQuote">Plan Your China Trip <span aria-hidden="true">→</span></Link></div>:<div className="journeyPlanCard"><QuickInquiry contextType="Travel Guide" contextTitle={title} supabase={supabase}/></div>}</aside></section>
 </main>;
}
