import { Ipd_visitsService } from '../../dataverse/services';
import { fetchAllPages } from '../../utils/dataverse';

/** Business Unit (ipd_bu) of every IPD visit, keyed by visit id. The audit records only link to the visit, so BU is joined in from here. */
export async function fetchIpdVisitBuById(): Promise<Map<string, string>> {
  const visits = await fetchAllPages((skipToken) => Ipd_visitsService.getAll({ select: ['ipd_visitid', 'ipd_bu'], maxPageSize: 5000, skipToken }));
  return new Map(visits.filter((v) => v.ipd_bu).map((v) => [v.ipd_visitid, v.ipd_bu!]));
}

/** Sorted distinct BUs of the given visit ids, for a filter dropdown. */
export function buOptionsOf(visitIds: (string | undefined)[], buByVisitId: Map<string, string>): string[] {
  const set = new Set<string>();
  visitIds.forEach((id) => {
    const bu = id ? buByVisitId.get(id) : undefined;
    if (bu) set.add(bu);
  });
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}
