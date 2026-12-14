import { notFound } from "next/navigation";
import { PublishedRosterView } from "@/components/PublishedRosterView";
import { loadPublishedScheduleData } from "@/lib/workspace-data";

export const dynamic = "force-dynamic";

export default async function PublishedRosterPage({
  params,
  searchParams,
}: {
  params: Promise<{ companySlug: string }>;
  searchParams: Promise<{ weekStart?: string }>;
}) {
  const { companySlug } = await params;
  const { weekStart } = await searchParams;
  const payload = await loadPublishedScheduleData(companySlug, weekStart);

  if (!payload) {
    notFound();
  }

  return <PublishedRosterView initialData={payload} />;
}
