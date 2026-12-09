import type { GraphNode } from '@client/types/api';

export const NETWORK_ROLE_GROUPS = {
  clients: 'Patrons and paying clients',
  companies: 'Epstein companies and trusts',
  banks: 'Banks and banking',
  investments: 'Investment funds and deals',
  property: 'Property and islands',
  usPolitics: 'U.S. political figures',
  europe: 'European public figures',
  international: 'Middle East, Russia, Africa and Asia',
  israel: 'Israel and security technology',
  law: 'Legal professionals',
  media: 'Media and public relations',
  technology: 'Technology and cryptocurrency',
  universities: 'Universities and research',
  staff: 'Staff and close associates',
  estate: 'Estate and records',
  travel: 'Flight and social contacts',
  unclassified: 'Unclassified',
} as const;

export type NetworkRoleGroup = keyof typeof NETWORK_ROLE_GROUPS;

interface RoleProfile {
  id: string;
  name: string;
  group: NetworkRoleGroup;
}

const FINANCE_REPORT =
  'https://www.finance.senate.gov/imo/media/doc/wyden_wall_street_epstein_report.pdf';
const OVERSIGHT_TRANSCRIPTS =
  'https://oversight.house.gov/release/house-oversight-committee-releases-report-on-the-federal-governments-mishandling-of-epstein-and-maxwell-criminal-investigations/';

export const NETWORK_ROLE_SOURCES: Partial<Record<NetworkRoleGroup, string>> = {
  clients: FINANCE_REPORT,
  banks: FINANCE_REPORT,
  investments: OVERSIGHT_TRANSCRIPTS,
  property:
    'https://nmdoj.gov/press-release/statement-from-new-mexico-department-of-justice-spokesperson-regarding-todays-search-of-the-former-zorro-ranch/',
  universities: 'https://www.hks.harvard.edu/faculty/lawrence-h-summers',
  estate: OVERSIGHT_TRANSCRIPTS,
};

const reviewedProfiles: ReadonlyArray<RoleProfile> = [
  { id: '16244', name: 'Leon Black', group: 'clients' },
  { id: '12', name: 'Les Wexner', group: 'clients' },
  { id: '163985', name: 'Deutsche Bank', group: 'banks' },
  { id: '333901', name: 'JPMorgan Chase', group: 'banks' },
  { id: '211090', name: 'Bank of America', group: 'banks' },
  { id: '327785', name: 'Valar Ventures', group: 'investments' },
  { id: '167153', name: 'Zorro Ranch', group: 'property' },
  { id: '3', name: 'Donald Trump', group: 'usPolitics' },
  { id: '4', name: 'Bill Clinton', group: 'usPolitics' },
  { id: '5', name: 'Hillary Clinton', group: 'usPolitics' },
  { id: '6', name: 'Al Gore', group: 'usPolitics' },
  { id: '96817', name: 'Barack Obama', group: 'usPolitics' },
  { id: '97647', name: 'Joe Biden', group: 'usPolitics' },
  { id: '15240', name: 'Steve Bannon', group: 'usPolitics' },
  { id: '9', name: 'Prince Andrew', group: 'europe' },
  { id: '565616', name: 'Sultan Ahmed bin Sulayem', group: 'international' },
  { id: '11', name: 'Ehud Barak', group: 'israel' },
  { id: '10248', name: 'David Boies', group: 'law' },
  { id: '17', name: 'Larry Summers', group: 'universities' },
  { id: '185940', name: 'Epstein Estate', group: 'estate' },
  { id: '9953', name: 'Richard Kahn', group: 'estate' },
  { id: '9864', name: 'Darren Indyke', group: 'estate' },
];

const reviewedById = new Map(reviewedProfiles.map((profile) => [profile.id, profile]));

const archiveRoleGroups: Record<string, NetworkRoleGroup> = {
  'epstein company': 'companies',
  'epstein trust': 'companies',
  bank: 'banks',
  banker: 'banks',
  'financial institution': 'banks',
  'investment fund': 'investments',
  'venture capitalist': 'investments',
  property: 'property',
  'real estate': 'property',
  'u.s. politician': 'usPolitics',
  'us politician': 'usPolitics',
  'first lady': 'usPolitics',
  'british royal': 'europe',
  'former pm of israel': 'israel',
  attorney: 'law',
  lawyer: 'law',
  prosecutor: 'law',
  journalist: 'media',
  'public relations': 'media',
  'tech mogul': 'technology',
  'technology entrepreneur': 'technology',
  cryptocurrency: 'technology',
  university: 'universities',
  professor: 'universities',
  academic: 'universities',
  staff: 'staff',
  pilot: 'staff',
  employee: 'staff',
  executor: 'estate',
  'estate executor': 'estate',
  passenger: 'travel',
  visitor: 'travel',
};

export function getNetworkRoleGroup(node: GraphNode): NetworkRoleGroup {
  const reviewed = reviewedById.get(node.id);
  if (reviewed?.name.toLowerCase() === node.label.trim().toLowerCase()) return reviewed.group;
  const role = node.type?.trim().toLowerCase() ?? '';
  return Object.hasOwn(archiveRoleGroups, role) ? archiveRoleGroups[role] : 'unclassified';
}

export function getNetworkRoleProfiles(group: NetworkRoleGroup) {
  return reviewedProfiles.filter((profile) => profile.group === group);
}
