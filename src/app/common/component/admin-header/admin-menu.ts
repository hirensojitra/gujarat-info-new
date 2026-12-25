/**
 * The admin menu: shared by the header's sidebar and the dashboard's cards.
 * Labels are English and are shown through the `t` pipe, in the visitor's language.
 */
export interface MenuItem {
  label: string;
  icon?: string;
  link?: string;
  title?: string;
  subItems?: MenuItem[];
  role?: string[];
  /** The dashboard heading this section is listed under. */
  group?: MenuGroup;
}

export type MenuGroup = 'posters' | 'people' | 'data' | 'account';

export const MENU_GROUPS: { id: MenuGroup; label: string }[] = [
  { id: 'posters', label: 'Posters' },
  { id: 'people', label: 'People and forms' },
  { id: 'data', label: 'Data' },
  { id: 'account', label: 'Account' },
];

const ADMINS = ['OWNER', 'ADMINISTRATOR'];

/** Roles here match the route guards, so nobody is shown a page they cannot open. */
export const ADMIN_MENU: MenuItem[] = [
  { label: 'Dashboard', icon: 'fa-tachometer', link: '/dashboard' },
  {
    group: 'posters',
    label: 'Digital posters',
    icon: 'fa-picture-o',
    link: '/images',
    subItems: [
      { label: 'All posters', link: '/images/list' },
      { label: 'New poster', link: '/images/post-generate', role: ADMINS },
      { label: 'Deleted posters', link: '/images/deleted', role: ADMINS },
    ],
  },
  {
    group: 'posters',
    label: 'Poster categories',
    icon: 'fa-tags',
    link: '/post-management',
    role: ['OWNER'],
    subItems: [
      { label: 'Categories', link: '/post-management/post-category' },
      { label: 'Subcategories', link: '/post-management/post-subcategory' },
    ],
  },
  {
    group: 'posters',
    label: 'Elections',
    icon: 'fa-flag',
    link: '/election',
    role: ADMINS,
    subItems: [
      { label: 'Parties', link: '/election/parties' },
      { label: 'Organizations', link: '/election/organizations' },
      { label: 'Candidates', link: '/election/candidates' },
      { label: 'Election posters', link: '/election/poster-hub' },
      { label: 'Template editor', link: '/election/template-editor' },
    ],
  },
  {
    group: 'posters',
    label: 'Mobile back covers',
    icon: 'fa-mobile',
    link: '/img-upload',
    role: ['OWNER'],
  },
  {
    group: 'people',
    label: 'Forms filled in',
    icon: 'fa-line-chart',
    link: '/track',
    role: ADMINS,
    subItems: [
      { label: 'By poster', link: '/track' },
      { label: 'Contacts', link: '/track/contacts' },
      { label: 'Insights', link: '/track/insights' },
      { label: 'Privacy and data', link: '/track/privacy' },
    ],
  },
  {
    group: 'people',
    label: 'Users',
    icon: 'fa-users',
    link: '/view/users',
    role: ['OWNER'],
  },
  {
    group: 'people',
    label: 'Users’ images',
    icon: 'fa-folder-open',
    link: '/user-img',
    role: ['OWNER'],
  },
  {
    group: 'data',
    label: 'Places',
    icon: 'fa-map-marker',
    link: '/view',
    role: ADMINS,
    subItems: [
      { label: 'States and languages', link: '/view/states', role: ['OWNER'] },
      { label: 'Districts', link: '/view/district' },
      { label: 'Talukas', link: '/view/taluka' },
      { label: 'Villages', link: '/view/village' },
      { label: 'Cities', link: '/view/city' },
    ],
  },
  {
    group: 'account',
    label: 'My images',
    icon: 'fa-cloud-upload',
    link: '/settings/image-manager',
  },
  {
    group: 'account',
    label: 'My account',
    icon: 'fa-user-circle-o',
    link: '/settings',
    subItems: [
      { label: 'My profile', link: '/settings/profile' },
      { label: 'Login & security', link: '/settings/security' },
    ],
  },
];

/** The menu as a user with these roles may see it. An item without roles is for everyone. */
export function filterMenuByRole(menu: MenuItem[], userRoles: string[]): MenuItem[] {
  return menu
    .map((item) => filterItem(item, userRoles))
    .filter((item): item is MenuItem => item !== null);
}

function filterItem(item: MenuItem, userRoles: string[]): MenuItem | null {
  if (!hasAccess(item.role, userRoles)) return null;
  const subItems = (item.subItems || [])
    .map((sub) => filterItem(sub, userRoles))
    .filter((sub): sub is MenuItem => sub !== null);
  return { ...item, subItems: subItems.length ? subItems : undefined };
}

function hasAccess(requiredRoles: string[] | undefined, userRoles: string[]): boolean {
  return !requiredRoles?.length || requiredRoles.some((role) => userRoles.includes(role));
}
