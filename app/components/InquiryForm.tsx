"use client";
import {FormEvent,useRef,useState} from "react";
import {createClient} from "../../utils/supabase/client";
import {trackMetaLead,withMarketingAttribution} from "../../utils/marketing-attribution";
import styles from "./InquiryForm.module.css";
const destinations=["Beijing","Shanghai","Xi'an","Guilin","Sichuan + Panda","Chongqing","Zhangjiajie","Yunnan","Xinjiang Silk Road","Harbin Ice Festival","Multi-Destination Tour","Other Destinations"];
const dates=["Within 1 Month","Within 3 Months","Within 6 Months","Within 9 Months","Not Decided Yet"];
const codes=["+60","+65","+1","+44","+61","+64","+852","+853","+886","+86","+91","+62","+63","+66","+84","+81","+82","+33","+49","+31","+39","+34","+971","+966","+27"];
export default function InquiryForm({supabase,context="",placement=""}:{supabase:ReturnType<typeof createClient>;context?:string;placement?:string}){
 const [code,setCode]=useState(""),[error,setError]=useState(""),[success,setSuccess]=useState(false),[sending,setSending]=useState(false);
 const busy=useRef(false),started=useRef(Date.now());
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(busy.current)return;
  const fd=new FormData(e.currentTarget),get=(k:string)=>String(fd.get(k)??"").trim(),all=(k:string)=>fd.getAll(k).map(String);
  if(get("website"))return;
  if(Date.now()-started.current<2500){setError("Please try again in a moment.");return;}
  const raw=get("phone").replace(/[\s().-]/g,"");
  const phone=raw.startsWith("+")?raw:code+raw.replace(/^0/,"");
  const lengths:Record<string,number[]>={"+60":[9,10],"+65":[8],"+1":[10],"+44":[10],"+61":[9],"+86":[11],"+852":[8],"+886":[9],"+853":[8],"+91":[10],"+62":[8,9,10,11,12],"+63":[10],"+66":[8,9],"+84":[9,10],"+81":[9,10],"+82":[8,9,10],"+33":[9],"+49":[7,8,9,10,11],"+31":[9],"+39":[6,7,8,9,10,11],"+34":[9],"+971":[8,9],"+966":[9],"+27":[9],"+64":[8,9,10]};
  const selected=Object.keys(lengths).sort((a,b)=>b.length-a.length).find(c=>phone.startsWith(c));
  if(!/^\+[1-9]\d{6,14}$/.test(phone)||(selected&&!lengths[selected].includes(phone.length-selected.length))||/^\+(\d)\1+$/.test(phone)){setError("Please enter a valid international phone number, including its country calling code.");return;}
  const email=get("email");
  if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){setError("Please check your email address.");return;}
  if(email&&/@(?:gmial\.com|gmai\.com|hotnail\.com|outlok\.com)$/i.test(email)){setError("Please check the spelling of your email domain.");return;}
  if(!get("name")||!get("country")||!dates.includes(get("date"))||!all("dest").length){setError("Please complete all required fields and select at least one destination.");return;}
  if(all("contact").includes("Email")&&!email){setError("Please provide an email address or choose another contact method.");return;}
  busy.current=true;setSending(true);setError("");
  try{
   const {error:saveError}=await supabase.from("inquiries").insert({full_name:get("name"),email:email||null,phone,whatsapp:phone,destination:[context,...all("dest")].filter(Boolean).join(" · "),message:withMarketingAttribution([context,"Form location: "+(placement||window.location.pathname),"Country: "+get("country"),"Travel dates: "+get("date"),"Travelers: "+get("adults")+" adults, "+get("children")+" children, "+get("babies")+" babies","Hotel preference: "+(get("hotel")||"Not specified"),"Preferred contact: "+(all("contact").join(", ")||"Not specified"),"Phone format: basic check passed; ownership not verified","Email: "+(email?"format check passed; mailbox not verified":"not provided"),get("message")].filter(Boolean).join("\n\n")),source:"website",status:"new"});
   if(saveError)throw saveError;
   setSuccess(true);
   try{trackMetaLead();}catch{/* Optional tracking must never affect a saved inquiry. */}
  }catch{setError("Unable to send your inquiry. Please try again.");}finally{busy.current=false;setSending(false);}
 }
 if(success)return <div key="inquiry-success" className={styles.root} role="status"><h3>Thank you for your inquiry!</h3><p>Our travel team will be in touch.</p><button type="button" onClick={()=>{setSuccess(false);started.current=Date.now();}}>Send another inquiry</button></div>;
 return <div key="inquiry-form" className={styles.root}><h3>Plan Your <span>China Trip</span></h3><p className={styles.subtitle}>Free custom quote within 24 hours · No obligation</p>{context&&<p className={styles.context}>{context}</p>}<form onSubmit={submit}>
 <label className="quoteTrap" aria-hidden="true"><span>Website</span><input name="website" tabIndex={-1} autoComplete="off"/></label>
 <div className={styles.two}><input aria-label="Your Full Name" name="name" required maxLength={120} autoComplete="name" placeholder="Your Full Name *"/><input aria-label="Email Address (optional)" name="email" type="email" maxLength={254} autoComplete="email" placeholder="Email Address"/><div className={styles.phone}><select aria-label="Country calling code" value={code} onChange={e=>setCode(e.target.value)}><option value="">+ Code</option>{codes.map(c=><option key={c} value={c}>{c}</option>)}<option value="">Other (type + code)</option></select><input aria-label="Phone / WhatsApp" name="phone" required type="tel" autoComplete="tel" maxLength={40} placeholder="Phone / WhatsApp *"/></div><input aria-label="Nationality" name="country" required maxLength={100} autoComplete="country-name" placeholder="Nationality *"/></div>
 <fieldset><legend>Travel Date *</legend><div className={styles.chips}>{dates.map(d=><label key={d}><input type="radio" name="date" value={d} required/><span>{d}</span></label>)}</div></fieldset>
 <fieldset><legend>Interested Destination(s) – select all that apply *</legend><div className={styles.chips}>{destinations.map(d=><label key={d}><input type="checkbox" name="dest" value={d}/><span>{d}</span></label>)}</div></fieldset>
 <div className={styles.three}>{[["adults","Adults (18+)",1,2],["children","Children (2–17)",0,0],["babies","Babies (under 2)",0,0]].map(([key,label,min,def])=><label key={key}><span>{label}</span><select name={String(key)} defaultValue={String(def)}>{Array.from({length:51-Number(min)},(_,i)=>i+Number(min)).map(n=><option key={n} value={String(n)}>{n}</option>)}</select></label>)}</div>
 <fieldset><legend>Hotel Class Preference (optional)</legend><div className={styles.chips}>{["3-Star Hotel","4-Star Hotel","5-Star Hotel","Flexible"].map(h=><label key={h}><input type="radio" name="hotel" value={h}/><span>{h}</span></label>)}</div></fieldset>
 <textarea aria-label="Travel preferences (optional)" name="message" rows={4} maxLength={2500} placeholder="Tell us about your dream China trip, must-see attractions, special occasions, family travel or any other preferences. We'll tailor the journey for you."/>
 <fieldset><legend>I prefer to be contacted via (optional)</legend><div className={styles.chips}>{["WhatsApp","WeChat","Email","Phone Call"].map(c=><label key={c}><input type="checkbox" name="contact" value={c}/><span>{c}</span>{c==="WhatsApp"&&<em>(Fast response, timely assistance)</em>}</label>)}</div></fieldset>
 <p className={styles.privacy}>We use your details to respond to your inquiry. Please do not include passport or payment information.</p>{error&&<p role="alert" className={styles.error}>{error}</p>}<button type="submit" disabled={sending}><span>{sending?"Sending…":"➤ Send Inquiry"}</span></button></form></div>;
}
