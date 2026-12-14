import { ScheduleBoard } from "@/components/ScheduleBoard";
import { getActiveWorkspace } from "@/lib/auth";
import { loadScheduleData } from "@/lib/workspace-data";

export const dynamic = "force-dynamic";

export default async function SchedulePage({
  searchParams,
}: {
  searchParams: Promise<{ weekStart?: string }>;
}) {
  const { weekStart } = await searchParams;
  const { company, isAuthenticatedSession } = await getActiveWorkspace();
  const initialData = await loadScheduleData(company, isAuthenticatedSession, weekStart);

  return <ScheduleBoard initialData={initialData} />;
}
