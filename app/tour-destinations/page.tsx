import Link from "next/link";
export const metadata = {robots:{index:false,follow:true}};
export default function Page(){
  return <main className="tourLoading"><Link href="/tours">Explore all China tours →</Link></main>;
}
