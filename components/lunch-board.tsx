import { connection } from "next/server";
import { LunchDashboard } from "@/components/lunch-dashboard";
import { loadLunch, readAppsScriptSource } from "@/lib/load-lunch";

export async function LunchBoard() {
  await connection();
  const [view, scriptSource] = await Promise.all([loadLunch(), readAppsScriptSource()]);
  return <LunchDashboard view={view} scriptSource={scriptSource} />;
}
