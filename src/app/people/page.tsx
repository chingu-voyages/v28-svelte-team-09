import { PeopleDirectory } from "@/components/PeopleDirectory";
import { getActiveWorkspace, serializeCompany } from "@/lib/auth";
import { loadPeopleData } from "@/lib/workspace-data";

export const dynamic = "force-dynamic";

export default async function PeoplePage() {
  const { company, isAuthenticatedSession } = await getActiveWorkspace();
  const { weekStart, employees } = await loadPeopleData(company);

  return (
    <PeopleDirectory
      company={serializeCompany(company)}
      isAuthenticatedSession={isAuthenticatedSession}
      weekStart={weekStart}
      initialEmployees={employees}
    />
  );
}
