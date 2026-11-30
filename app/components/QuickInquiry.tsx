"use client";
import {createClient} from "../../utils/supabase/client";
import InquiryForm from "./InquiryForm";
export default function QuickInquiry({contextType,contextTitle,supabase}:{contextType:"Destination"|"Travel Guide";contextTitle:string;supabase:ReturnType<typeof createClient>}){return <InquiryForm supabase={supabase} context={contextType+": "+contextTitle}/>;}
