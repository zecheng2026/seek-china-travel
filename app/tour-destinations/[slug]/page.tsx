import type {Metadata} from "next";
import {notFound} from "next/navigation";
import {catalog, collectionUrl} from "../catalog";
import RegionTours from "../RegionTours";

type Props = {params:Promise<{slug:string}>};
export async function generateStaticParams() {
  return (await catalog()).map(({slug}) => ({slug}));
}

async function details({params}:Props) {
  const {slug} = await params;
  const group = (await catalog()).find(item => item.slug === slug);
  if (!group) notFound();
  const {destination, tours, multi} = group;
  const name = multi ? "Multi-City China" : String(destination.name);
  const featured = tours.slice(0,2).map(t => String(t.name || t.title || "").trim()).filter(Boolean);
  const intro = featured.length
    ? "Explore private "+name+" tours including "+featured.join(" and ")+"."
    : "Explore private "+name+" tours at your own pace.";
  return {...group, name, intro};
}

export async function generateMetadata(props:Props):Promise<Metadata> {
  const {slug,name,intro} = await details(props);
  const title = name+" Private Tours & Itineraries | SEEK CHINA TRAVEL";
  const description = intro.length <= 155 ? intro : "Browse private "+name+" tours and compare itineraries. Customize your dates, hotels and pace with a local travel planner."
  const url = collectionUrl(slug);
  return {title:{absolute:title}, description, alternates:{canonical:url},
    openGraph:{title, description, url, type:"website"}};
}

export default async function Page(props:Props) {
  const {destination,tours,multi,intro} = await details(props);
  return <RegionTours destination={destination} tours={tours} multi={multi} intro={multi ? String(destination.short_description) : intro}/>;
}
