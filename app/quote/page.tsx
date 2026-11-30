"use client";
import {useEffect,useMemo,useState} from "react";
import ManagedHero from "../components/ManagedHero";
import InquiryForm from "../components/InquiryForm";
import {createClient} from "../../utils/supabase/client";
export default function Quote(){const supabase=useMemo(()=>createClient(),[]);const [context,setContext]=useState("");useEffect(()=>{const p=new URLSearchParams(window.location.search);setContext([p.get("tour")&&"Tour: "+p.get("tour"),p.get("destination")&&"Destination: "+p.get("destination")].filter(Boolean).join(" · "));},[]);return <main><ManagedHero pageKey="quote" className="quoteHero" defaults={{eyebrow:"TAILOR-MADE CHINA",title:"Plan Your China Trip",subtitle:"Share your ideas with us and start building a China journey around you.",image:"",overlay:52}}/><section className="formWrap"><div style={{width:"100%",maxWidth:560,margin:"0 auto",boxSizing:"border-box"}}><InquiryForm supabase={supabase} context={context}/><div className="quotePolicyNotice" style={{textAlign:"center",marginTop:12}}><a href="/payment-refund-policy">View Booking, Payment &amp; Refund Policy →</a></div></div></section></main>;}
