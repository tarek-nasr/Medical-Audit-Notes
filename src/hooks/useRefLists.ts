import { useEffect, useState } from 'react';
import { Cpg_riskfactorsService } from '../dataverse/services';
import { Cpg_ttpfupsService } from '../dataverse/services';
import { Cpg_screeningprogramsService } from '../dataverse/services';
import { Cpg_coesService } from '../dataverse/services';
import { Crd04_specialtiesesService } from '../dataverse/services';
import { Cpg_egy_clvsService } from '../dataverse/services';
import { Cpg_egy_cmpsService } from '../dataverse/services';
import { Cpg_ksaclvsService } from '../dataverse/services';
import { Cpg_cmpksasService } from '../dataverse/services';
import { Cpg_proceduresService } from '../dataverse/services';
import { SystemusersService } from '../dataverse/services';
import { BusinessunitsService } from '../dataverse/services';
import { fetchAllPages } from '../utils/dataverse';
import type { SelectOption } from '../components/common/SearchableSelect';

export interface RefLists {
  riskFactors: SelectOption[];
  ttpFups: SelectOption[];
  screeningPrograms: SelectOption[];
  coes: SelectOption[];
  specialties: SelectOption[];
  clvs: (SelectOption & { price?: number; category?: number })[];
  cmps: SelectOption[];
  ksaClvs: (SelectOption & { price?: number; category?: number })[];
  ksaCmps: SelectOption[];
  procedures: SelectOption[];
  loading: boolean;
}

export function useRefLists(): RefLists {
  const [state, setState] = useState<RefLists>({
    riskFactors: [],
    ttpFups: [],
    screeningPrograms: [],
    coes: [],
    specialties: [],
    clvs: [],
    cmps: [],
    ksaClvs: [],
    ksaCmps: [],
    procedures: [],
    loading: true,
  });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [rf, ttpfup, sp, coe, spec, clv, cmp, ksaClv, ksaCmp, proc] = await Promise.all([
        Cpg_riskfactorsService.getAll({ select: ['cpg_riskfactorid', 'cpg_name'], orderBy: ['cpg_name asc'] }),
        fetchAllPages((skipToken) =>
          Cpg_ttpfupsService.getAll({ select: ['cpg_ttpfupid', 'cpg_name'], orderBy: ['cpg_name asc'], maxPageSize: 5000, skipToken }),
        ).catch(() => []),
        Cpg_screeningprogramsService.getAll({ select: ['cpg_screeningprogramid', 'cpg_name'], orderBy: ['cpg_name asc'] }),
        Cpg_coesService.getAll({ select: ['cpg_coeid', 'cpg_name'], orderBy: ['cpg_name asc'], filter: 'statecode eq 0' }),
        Crd04_specialtiesesService.getAll({
          select: ['crd04_specialtiesid', 'crd04_title', 'cpg_code'],
          orderBy: ['crd04_title asc'],
          // cr18c_tag is a multi-select choice; membership is tested via the ContainValues
          // function rather than eq/contains. 769380001 = "Medical Audit Notes".
          filter: "statecode eq 0 and Microsoft.Dynamics.CRM.ContainValues(PropertyName='cr18c_tag',PropertyValues=['769380001'])",
        }),
        // CLVs load in full (every page), not capped, so category-filtered searches never miss a service.
        fetchAllPages((skipToken) =>
          Cpg_egy_clvsService.getAll({ select: ['cpg_egy_clvid', 'cpg_name', 'cpg_price', 'cpg_clvcategory'], orderBy: ['cpg_name asc'], maxPageSize: 5000, skipToken }),
        ).catch(() => []),
        Cpg_egy_cmpsService.getAll({ select: ['cpg_egy_cmpid', 'cpg_name'], orderBy: ['cpg_name asc'], top: 500 }),
        // KSA's CLV/CMP are separate entities from EGY's, with different id/display-name fields.
        fetchAllPages((skipToken) =>
          Cpg_ksaclvsService.getAll({ select: ['cpg_ksaclvid', 'cpg_servicename', 'cpg_price', 'cpg_clvcategory'], orderBy: ['cpg_servicename asc'], maxPageSize: 5000, skipToken }),
        ).catch(() => []),
        Cpg_cmpksasService.getAll({ select: ['cpg_cmpksaid', 'cpg_name'], orderBy: ['cpg_name asc'], top: 500 }),
        // Procedures (shared by EGY and KSA) for the Inappropriate Procedures picker, loaded in full.
        fetchAllPages((skipToken) =>
          Cpg_proceduresService.getAll({ select: ['cpg_procedureid', 'cpg_name'], filter: 'statecode eq 0', orderBy: ['cpg_name asc'], maxPageSize: 5000, skipToken }),
        ).catch(() => []),
      ]);
      if (cancelled) return;
      setState({
        riskFactors: rf.success ? rf.data.map((r) => ({ id: r.cpg_riskfactorid, label: r.cpg_name })) : [],
        ttpFups: ttpfup.map((r) => ({ id: r.cpg_ttpfupid, label: r.cpg_name })),
        screeningPrograms: sp.success ? sp.data.map((r) => ({ id: r.cpg_screeningprogramid, label: r.cpg_name })) : [],
        coes: coe.success ? coe.data.map((r) => ({ id: r.cpg_coeid, label: r.cpg_name })) : [],
        specialties: spec.success ? spec.data.map((r) => ({ id: r.crd04_specialtiesid, label: r.crd04_title, sublabel: r.cpg_code })) : [],
        clvs: clv.map((r) => ({ id: r.cpg_egy_clvid, label: r.cpg_name, price: r.cpg_price, category: r.cpg_clvcategory as number | undefined })),
        cmps: cmp.success ? cmp.data.map((r) => ({ id: r.cpg_egy_cmpid, label: r.cpg_name })) : [],
        ksaClvs: ksaClv.map((r) => ({ id: r.cpg_ksaclvid, label: r.cpg_servicename, price: r.cpg_price, category: r.cpg_clvcategory as number | undefined })),
        ksaCmps: ksaCmp.success ? ksaCmp.data.map((r) => ({ id: r.cpg_cmpksaid, label: r.cpg_name })) : [],
        procedures: proc.filter((r) => r.cpg_name).map((r) => ({ id: r.cpg_procedureid, label: r.cpg_name! })),
        loading: false,
      });
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}

// Cached for the life of the session — reused across every keystroke of every doctor/user
// search instead of re-fetching the (rarely-changing) business unit list each time.
let businessUnitsByIdPromise: Promise<Map<string, string>> | null = null;
function getBusinessUnitsById(): Promise<Map<string, string>> {
  if (!businessUnitsByIdPromise) {
    businessUnitsByIdPromise = fetchAllPages((skipToken) =>
      BusinessunitsService.getAll({ select: ['businessunitid', 'name'], maxPageSize: 5000, skipToken }),
    ).then((units) => new Map(units.map((u) => [u.businessunitid, u.name])));
  }
  return businessUnitsByIdPromise;
}

export async function searchDoctors(query: string): Promise<SelectOption[]> {
  const filter = query.trim() ? `isdisabled eq false and contains(fullname,'${query.trim().replace(/'/g, "''")}')` : 'isdisabled eq false';
  const [result, businessUnitsById] = await Promise.all([
    SystemusersService.getAll({
      select: ['systemuserid', 'fullname', 'internalemailaddress', 'title', '_businessunitid_value'],
      filter,
      orderBy: ['fullname asc'],
      top: 15,
    }),
    getBusinessUnitsById(),
  ]);
  if (!result.success) return [];
  return result.data
    .filter((u) => u.fullname)
    .map((u) => {
      const businessUnit = u._businessunitid_value ? businessUnitsById.get(u._businessunitid_value) : undefined;
      const details = [u.title, businessUnit].filter((d): d is string => !!d);
      return { id: u.systemuserid, label: u.fullname!, sublabel: u.internalemailaddress || undefined, details: details.length ? details : undefined };
    });
}
