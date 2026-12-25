/**
 * The admin menu: shared by the header's sidebar and the dashboard's cards.
 * Labels are Gujarati first; `en` is the short English shown beside them.
 */
export interface MenuItem {
  label: string;
  en?: string;
  icon?: string;
  link?: string;
  title?: string;
  subItems?: MenuItem[];
  role?: string[];
  /** The dashboard heading this section is listed under. */
  group?: MenuGroup;
}

export type MenuGroup = 'posters' | 'people' | 'data' | 'account';

export const MENU_GROUPS: { id: MenuGroup; label: string; en: string }[] = [
  { id: 'posters', label: 'પોસ્ટર', en: 'Posters' },
  { id: 'people', label: 'લોકો અને ફોર્મ', en: 'People and forms' },
  { id: 'data', label: 'ડેટા', en: 'Data' },
  { id: 'account', label: 'એકાઉન્ટ', en: 'Account' },
];

const ADMINS = ['OWNER', 'ADMINISTRATOR'];

/** Roles here match the route guards, so nobody is shown a page they cannot open. */
export const ADMIN_MENU: MenuItem[] = [
  { label: 'ડેશબોર્ડ', en: 'Dashboard', icon: 'fa-tachometer', link: '/dashboard' },
  {
    group: 'posters',
    label: 'ડિજિટલ પોસ્ટર',
    en: 'Digital posters',
    icon: 'fa-picture-o',
    link: '/images',
    subItems: [
      { label: 'બધા પોસ્ટર', en: 'All posters', link: '/images/list' },
      { label: 'નવું પોસ્ટર', en: 'New poster', link: '/images/post-generate', role: ADMINS },
      { label: 'કાઢી નાખેલા પોસ્ટર', en: 'Deleted', link: '/images/deleted', role: ADMINS },
    ],
  },
  {
    group: 'posters',
    label: 'પોસ્ટરના વિભાગ',
    en: 'Categories',
    icon: 'fa-tags',
    link: '/post-management',
    role: ['OWNER'],
    subItems: [
      { label: 'વિભાગ', en: 'Categories', link: '/post-management/post-category' },
      { label: 'પેટા-વિભાગ', en: 'Subcategories', link: '/post-management/post-subcategory' },
    ],
  },
  {
    group: 'posters',
    label: 'ચૂંટણી',
    en: 'Elections',
    icon: 'fa-flag',
    link: '/election',
    role: ADMINS,
    subItems: [
      { label: 'રાજકીય પક્ષો', en: 'Parties', link: '/election/parties' },
      { label: 'સંગઠનો', en: 'Organizations', link: '/election/organizations' },
      { label: 'ઉમેદવારો', en: 'Candidates', link: '/election/candidates' },
      { label: 'ચૂંટણી પોસ્ટર', en: 'Poster hub', link: '/election/poster-hub' },
      { label: 'ટેમ્પલેટ બનાવો', en: 'Template editor', link: '/election/template-editor' },
    ],
  },
  {
    group: 'posters',
    label: 'મોબાઇલ કવર',
    en: 'Mobile back covers',
    icon: 'fa-mobile',
    link: '/img-upload',
    role: ['OWNER'],
  },
  {
    group: 'people',
    label: 'ભરેલાં ફોર્મ',
    en: 'Tracking',
    icon: 'fa-line-chart',
    link: '/track',
    role: ADMINS,
    subItems: [
      { label: 'પોસ્ટર પ્રમાણે', en: 'By poster', link: '/track' },
      { label: 'સંપર્કો', en: 'Contacts', link: '/track/contacts' },
      { label: 'આંકડા', en: 'Insights', link: '/track/insights' },
      { label: 'ગોપનીયતા અને ડેટા', en: 'Privacy', link: '/track/privacy' },
    ],
  },
  {
    group: 'people',
    label: 'વપરાશકર્તાઓ',
    en: 'Users',
    icon: 'fa-users',
    link: '/view/users',
    role: ['OWNER'],
  },
  {
    group: 'people',
    label: 'વપરાશકર્તાઓના ફોટા',
    en: "Users' images",
    icon: 'fa-folder-open',
    link: '/user-img',
    role: ['OWNER'],
  },
  {
    group: 'data',
    label: 'રાજ્ય, ગામ અને શહેર',
    en: 'Places',
    icon: 'fa-map-marker',
    link: '/view',
    role: ADMINS,
    subItems: [
      { label: 'રાજ્ય અને ભાષા', en: 'States and languages', link: '/view/states', role: ['OWNER'] },
      { label: 'જિલ્લા', en: 'Districts', link: '/view/district' },
      { label: 'તાલુકા', en: 'Talukas', link: '/view/taluka' },
      { label: 'ગામ', en: 'Villages', link: '/view/village' },
      { label: 'શહેર', en: 'Cities', link: '/view/city' },
    ],
  },
  {
    group: 'account',
    label: 'મારા ફોટા',
    en: 'My images',
    icon: 'fa-cloud-upload',
    link: '/settings/image-manager',
  },
  {
    group: 'account',
    label: 'મારું એકાઉન્ટ',
    en: 'My account',
    icon: 'fa-user-circle-o',
    link: '/settings',
    subItems: [
      { label: 'મારી પ્રોફાઇલ', en: 'My profile', link: '/settings/profile' },
      { label: 'લૉગિન અને સુરક્ષા', en: 'Login & security', link: '/settings/security' },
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
