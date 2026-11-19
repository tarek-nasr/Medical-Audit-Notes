export type NavIcon = 'clipboard' | 'activity' | 'file' | 'tooth';

export interface NavSubItem {
  id: string;
  label: string;
}

export interface NavDivider {
  type: 'divider';
}

export type NavEntry = NavSubItem | NavDivider;

export function isNavSubItem(entry: NavEntry): entry is NavSubItem {
  return 'id' in entry;
}

export interface NavGroup {
  id: string;
  label: string;
  icon: NavIcon;
  items: NavEntry[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    id: 'opd',
    label: 'Medical OPD',
    icon: 'clipboard',
    items: [
      { id: 'egy-opd', label: 'EGY OPD' },
      { id: 'egy-lost', label: 'EGY Lost Opportunities' },
      { id: 'egy-overuse', label: 'EGY Overuses' },
      { type: 'divider' },
      { id: 'ksa-opd', label: 'KSA OPD' },
      { id: 'ksa-lost', label: 'KSA Lost Opportunities' },
      { id: 'ksa-overuse', label: 'KSA Overuses' },
    ],
  },
  {
    id: 'er',
    label: 'Medical ER',
    icon: 'activity',
    items: [
      { id: 'egy-er', label: 'EGY ER' },
      { id: 'egy-er-lost', label: 'EGY Lost Opportunities' },
      { id: 'egy-er-overuse', label: 'EGY Overuses' },
      { id: 'egy-er-clinical-finding', label: 'EGY Clinical Findings' },
      { type: 'divider' },
      { id: 'ksa-er', label: 'KSA ER' },
      { id: 'ksa-er-lost', label: 'KSA Lost Opportunities' },
      { id: 'ksa-er-overuse', label: 'KSA Overuses' },
      { id: 'ksa-er-clinical-finding', label: 'KSA Clinical Findings' },
    ],
  },
  {
    id: 'ipd',
    label: 'Medical IPD',
    icon: 'file',
    items: [
      { id: 'ipd-audit', label: 'IPD Medical Audit' },
      { id: 'ipd-clinical-finding', label: 'Clinical Finding' },
      { id: 'ipd-overuse', label: 'Overuses' },
    ],
  },
  {
    id: 'dental',
    label: 'Dental',
    icon: 'tooth',
    items: [
      { id: 'egy-dental', label: 'EGY Dental' },
      { id: 'egy-dental-lost', label: 'EGY Dental Lost Opportunities' },
      { type: 'divider' },
      { id: 'ksa-dental', label: 'KSA Dental' },
      { id: 'ksa-dental-lost', label: 'KSA Dental Lost Opportunities' },
    ],
  },
];
