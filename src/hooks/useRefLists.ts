import { useEffect, useState } from 'react';
import { Cpg_riskfactorsService } from '../generated/services/Cpg_riskfactorsService';
import { Cpg_screeningprogramsService } from '../generated/services/Cpg_screeningprogramsService';
import { Cpg_coesService } from '../generated/services/Cpg_coesService';
import { Crd04_specialtiesesService } from '../generated/services/Crd04_specialtiesesService';
import { Cpg_egy_clvsService } from '../generated/services/Cpg_egy_clvsService';
import { Cpg_egy_cmpsService } from '../generated/services/Cpg_egy_cmpsService';
import { SystemusersService } from '../generated/services/SystemusersService';
import type { SelectOption } from '../components/common/SearchableSelect';

export interface RefLists {
  riskFactors: SelectOption[];
  screeningPrograms: SelectOption[];
  coes: SelectOption[];
  specialties: SelectOption[];
  clvs: (SelectOption & { price?: number })[];
  cmps: SelectOption[];
  loading: boolean;
}

export function useRefLists(): RefLists {
  const [state, setState] = useState<RefLists>({
    riskFactors: [],
    screeningPrograms: [],
    coes: [],
    specialties: [],
    clvs: [],
    cmps: [],
    loading: true,
  });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [rf, sp, coe, spec, clv, cmp] = await Promise.all([
        Cpg_riskfactorsService.getAll({ select: ['cpg_riskfactorid', 'cpg_name'], orderBy: ['cpg_name asc'] }),
        Cpg_screeningprogramsService.getAll({ select: ['cpg_screeningprogramid', 'cpg_name'], orderBy: ['cpg_name asc'] }),
        Cpg_coesService.getAll({ select: ['cpg_coeid', 'cpg_name'], orderBy: ['cpg_name asc'], filter: 'statecode eq 0' }),
        Crd04_specialtiesesService.getAll({ select: ['crd04_specialtiesid', 'crd04_title', 'cpg_code'], orderBy: ['crd04_title asc'], filter: 'statecode eq 0' }),
        Cpg_egy_clvsService.getAll({ select: ['cpg_egy_clvid', 'cpg_name', 'cpg_price'], orderBy: ['cpg_name asc'], top: 500 }),
        Cpg_egy_cmpsService.getAll({ select: ['cpg_egy_cmpid', 'cpg_name'], orderBy: ['cpg_name asc'], top: 500 }),
      ]);
      if (cancelled) return;
      setState({
        riskFactors: rf.success ? rf.data.map((r) => ({ id: r.cpg_riskfactorid, label: r.cpg_name })) : [],
        screeningPrograms: sp.success ? sp.data.map((r) => ({ id: r.cpg_screeningprogramid, label: r.cpg_name })) : [],
        coes: coe.success ? coe.data.map((r) => ({ id: r.cpg_coeid, label: r.cpg_name })) : [],
        specialties: spec.success ? spec.data.map((r) => ({ id: r.crd04_specialtiesid, label: r.crd04_title, sublabel: r.cpg_code })) : [],
        clvs: clv.success ? clv.data.map((r) => ({ id: r.cpg_egy_clvid, label: r.cpg_name, price: r.cpg_price })) : [],
        cmps: cmp.success ? cmp.data.map((r) => ({ id: r.cpg_egy_cmpid, label: r.cpg_name })) : [],
        loading: false,
      });
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}

export async function searchDoctors(query: string): Promise<SelectOption[]> {
  const filter = query.trim() ? `isdisabled eq false and contains(fullname,'${query.trim().replace(/'/g, "''")}')` : 'isdisabled eq false';
  const result = await SystemusersService.getAll({
    select: ['systemuserid', 'fullname'],
    filter,
    orderBy: ['fullname asc'],
    top: 15,
  });
  if (!result.success) return [];
  return result.data.filter((u) => u.fullname).map((u) => ({ id: u.systemuserid, label: u.fullname! }));
}
