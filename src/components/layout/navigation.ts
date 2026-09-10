export type NavIcon = 'clipboard' | 'activity' | 'file' | 'tooth';

export interface NavSubItem {
  id: string;
  label: string;
}

export interface NavGroup {
  id: string;
  label: string;
  icon: NavIcon;
  items: NavSubItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    id: 'opd',
    label: 'Medical OPD',
    icon: 'clipboard',
    items: [
      { id: 'egy-opd', label: 'EGY OPD' },
      { id: 'egy-lost', label: 'EGY Lost Opportunities' },
      { id: 'ksa-opd', label: 'KSA OPD' },
      { id: 'ksa-lost', label: 'KSA Lost Opportunities' },
    ],
  },
  {
    id: 'er',
    label: 'Medical ER',
    icon: 'activity',
    items: [
      { id: 'egy-er', label: 'EGY ER' },
      { id: 'egy-er-lost', label: 'EGY Lost Opportunities' },
      { id: 'ksa-er', label: 'KSA ER' },
      { id: 'ksa-er-lost', label: 'KSA Lost Opportunities' },
    ],
  },
  {
    id: 'ipd',
    label: 'Medical IPD',
    icon: 'file',
    items: [
      { id: 'egy-ipd', label: 'EGY IPD' },
      { id: 'ksa-ipd', label: 'KSA IPD' },
    ],
  },
  {
    id: 'dental',
    label: 'Dental',
    icon: 'tooth',
    items: [
      { id: 'egy-dental', label: 'EGY Dental' },
      { id: 'ksa-dental', label: 'KSA Dental' },
    ],
  },
];
