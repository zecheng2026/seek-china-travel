import {cache} from "react";
import {createBuildClient, siteUrl} from "../../utils/supabase/build";

type Row = Record<string, unknown>;
export const collectionUrl = (slug:string) => siteUrl + "/tour-destinations/" + encodeURIComponent(slug);
function destinationKey(v:unknown){return String(v??"").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[’‘`´\']/g,"").replace(/[^a-zA-Z0-9]+/g,"").toLowerCase()}

export function collections(destinations:Row[], tours:Row[]) {
  const multi = (t:Row) => destinationKey(t.destination) === "multidestination";
  const single = tours.filter(t => !multi(t));
  const groups = destinations.filter(d => d.slug && d.name).map(destination => ({
    slug: String(destination.slug), destination, multi:false,
    tours: single.filter(t =>
      (destination.id != null && String(t.destination_id) === String(destination.id)) ||
      destinationKey(t.destination) === destinationKey(destination.name))
  }));
  groups.push({
    slug:"multi-destination", multi:true, tours:tours.filter(multi),
    destination:{name:"Multi-Destination", short_description:"Explore private journeys that connect several of China’s most iconic destinations in one seamless trip."}
  });
  return groups.filter(group => group.tours.length);
}

export const catalog = cache(async () => {
  const db = createBuildClient();
  const [d,t] = await Promise.all([
    db.from("destinations").select("*").eq("is_active",true),
    db.from("tours").select("*").eq("is_published",true).order("sort_order",{ascending:true})
  ]);
  if (d.error || t.error) throw new Error(d.error?.message ?? t.error?.message);
  return collections(d.data ?? [], t.data ?? []);
});
