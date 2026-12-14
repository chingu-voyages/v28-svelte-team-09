import { AreasManager } from "@/components/AreasManager";
import { getActiveWorkspace, serializeCompany } from "@/lib/auth";
import { loadAreasData } from "@/lib/workspace-data";

export const dynamic = "force-dynamic";

export default async function AreasPage() {
  const { company, isAuthenticatedSession } = await getActiveWorkspace();
  const areasList = await loadAreasData(company);

  return (
    <AreasManager
      company={serializeCompany(company)}
      isAuthenticatedSession={isAuthenticatedSession}
      initialAreas={areasList}
    />
  );
}
