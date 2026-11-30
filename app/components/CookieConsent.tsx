"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {getConsent,setConsent,CONSENT_EVENT} from "../../utils/privacy-consent";
export default function CookieConsent(){
 const [open,setOpen]=useState(false);
 useEffect(()=>{setOpen(getConsent()===null);const show=()=>setOpen(true);const sync=()=>setOpen(getConsent()===null);window.addEventListener("sct-open-cookie-settings",show);window.addEventListener(CONSENT_EVENT,sync);return()=>{window.removeEventListener("sct-open-cookie-settings",show);window.removeEventListener(CONSENT_EVENT,sync)}},[]);
 if(!open)return null;
 return <section aria-label="Cookie preferences" style={{position:"fixed",bottom:16,left:16,right:16,maxWidth:520,zIndex:10000,background:"#fff",color:"#172b35",border:"1px solid #dce3e6",borderRadius:12,padding:18,boxShadow:"0 4px 24px #0002",fontSize:14}}>
 <strong>Your privacy matters</strong><p style={{margin:"8px 0"}}>We use essential storage to operate our website. With your permission, we also use optional storage and Meta Pixel to measure advertising performance.</p>
 <p style={{margin:"8px 0"}}><Link href="/privacy-policy">Privacy Policy</Link> · <Link href="/cookie-policy">Cookie Policy</Link></p>
 <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>{(["rejected","accepted"] as const).map(v=><button key={v} type="button" style={{flex:1,minWidth:130,padding:"10px 12px",border:"1px solid #284b42",borderRadius:6,background:"#fff",color:"#284b42",fontWeight:600,cursor:"pointer"}} onClick={()=>{setConsent(v);setOpen(false)}}>{v==="accepted"?"Accept Optional":"Reject Optional"}</button>)}</div>
 </section>
}
