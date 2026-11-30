"use client";
import {useEffect,useMemo,useRef,useState} from "react";
import {createClient} from "../../utils/supabase/client";
import InquiryForm from "./InquiryForm";
const key="sct-home-inquiry-shown-v1";
let shown=false;
export default function HomeInquiryPopup(){
 const supabase=useMemo(()=>createClient(),[]);
 const dialog=useRef<HTMLDialogElement>(null);
 const [open,setOpen]=useState(false);
 useEffect(()=>{
  const mobile=window.matchMedia("(max-width: 760px)").matches;
  if(shown)return;
  if(!mobile){try{if(localStorage.getItem(key))return;}catch{}}
  const params=new URLSearchParams(window.location.search);
  const source=(params.get("utm_source")||"").trim().toLowerCase();
  const isMeta=Boolean(params.get("fbclid"))||["facebook","fb","instagram","ig","meta"].includes(source);
  const timer=window.setTimeout(()=>{
   if(shown)return;
   if(!mobile){try{if(localStorage.getItem(key))return;localStorage.setItem(key,"1");}catch{}}
   shown=true;setOpen(true);
  },isMeta?1000:5000);
  return()=>window.clearTimeout(timer);
 },[]);
 useEffect(()=>{
  if(!open)return;
  const el=dialog.current;if(!el)return;
  const previous=document.activeElement as HTMLElement|null;
  const overflow=document.body.style.overflow;
  el.showModal();document.body.style.overflow="hidden";
  return()=>{if(el.open)el.close();document.body.style.overflow=overflow;previous?.focus({preventScroll:true});};
 },[open]);
 if(!open)return null;
 return <dialog ref={dialog} aria-label="Plan Your China Trip" className="homeInquiryDialog" onCancel={e=>{e.preventDefault();setOpen(false)}} onClick={e=>{if(e.target===e.currentTarget){const b=e.currentTarget.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)setOpen(false);}}}><div className="homeInquiryInner"><button type="button" className="homeInquiryClose" aria-label="Close inquiry form" autoFocus onClick={()=>setOpen(false)}>×</button><InquiryForm supabase={supabase} placement="Homepage popup"/></div></dialog>;
}
