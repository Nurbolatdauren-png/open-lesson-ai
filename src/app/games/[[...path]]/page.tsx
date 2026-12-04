import { Suspense } from "react";
import { notFound } from "next/navigation";
import GamesWorkspace from "@/components/games-workspace";

export default async function GamesPage({params}:{params:Promise<{path?:string[]}>}) {
  const {path=[]} = await params;
  const view = path[0] || "home";
  if (path.length > 1 || !["home","ready","create","play"].includes(view)) notFound();
  return <Suspense fallback={<p className="p-8">Жүктелуде…</p>}><GamesWorkspace view={view as "home"|"ready"|"create"|"play"}/></Suspense>;
}
