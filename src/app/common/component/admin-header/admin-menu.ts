/** The admin menu: shared by the header's sidebar and the dashboard's shortcut cards. */
export interface MenuItem {
  label: string;
  icon?: string;
  link?: string;
  title?: string;
  subItems?: MenuItem[];
  role?: string[];
}

export const ADMIN_MENU: MenuItem[] = [
  {
    label: 'Master Data',
    icon: 'fa-database',
    link: '/view',
    role: ['OWNER', 'ADMINISTRATOR'],
    subItems: [
      {
        label: 'Districts',
        link: '/view/district',
      },
      {
        label: 'Taluka',
        link: '/view/taluka',
      },
      {
        label: 'Village',
        link: '/view/village',
      },
      {
        label: 'Cities',
        link: '/view/city',
      },
      {
        label: 'All Users',
        link: '/view/users',
        role: ['OWNER'],
      },
    ],
  },
  {
    label: 'Elections',
    icon: 'fa-users',
    link: '/election',
    role: ['ADMINISTRATOR', 'OWNER'],
    subItems: [
      {
        label: 'Political Parties',
        link: '/election/parties',
      },
      {
        label: 'Organizations',
        link: '/election/organizations',
      },
      {
        label: 'Candidates',
        link: '/election/candidates',
      },
      {
        label: '🗳️ Poster Hub',
        link: '/election/poster-hub',
      },
      {
        label: '🎨 Template Editor',
        link: '/election/template-editor',
      },
    ],
  },
  {
    label: 'Dashboard',
    icon: 'fa-tachometer',
    link: '/dashboard',
  },

  {
    label: 'Tracking',
    icon: 'fa-line-chart',
    link: '/track',
    role: ['OWNER', 'ADMINISTRATOR'],
    subItems: [
      {
        label: 'Posters',
        link: '/track',
      },
      {
        label: 'Contacts',
        link: '/track/contacts',
      },
      {
        label: 'Insights',
        link: '/track/insights',
      },
      {
        label: 'Privacy and data',
        link: '/track/privacy',
      },
    ],
  },
  {
    label: 'SVG',
    icon: 'fa-users',
    link: '/img-upload',
    role: ['OWNER'],
  }, 
  {
    label: 'User Images',
    icon: 'fa-image',
    link: '/user-img',
    role: ['OWNER'],
  },
  {
    label: 'Canvas Generator',
    icon: 'fa-image',
    link: '/images',
    subItems: [
      {
        label: 'Image List',
        link: '/images/list',
      },
      // {
      //   label: 'Image Editor',
      //   link: '/images/generate',
      //   role: ['ADMINISTRATOR', 'OWNER'],
      // },
      {
        label: 'Post Generate',
        link: '/images/post-generate',
        role: ['OWNER', 'ADMINISTRATOR'],
      },
      {
        label: 'Image Deleted',
        link: '/images/deleted',
        role: ['ADMINISTRATOR', 'OWNER'],
      },
    ],
  },
  {
    label: 'Post Management',
    icon: 'fa-file',
    link: '/post-management',
    role: ['ADMINISTRATOR', 'OWNER'],
    subItems: [
      {
        label: 'Post Category',
        link: '/post-management/post-category',
        role: ['ADMINISTRATOR', 'OWNER'],
        icon: 'fa-folder',
      },
      {
        label: 'Post Subcategory',
        link: '/post-management/post-subcategory',
        role: ['ADMINISTRATOR', 'OWNER'],
        icon: 'fa-folder-open',
      },
    ],
  },
  {
    label: 'Image Manager',
    icon: 'fa-picture-o',
    link: '/settings/image-manager',
    role: ['ADMINISTRATOR', 'VIEWER', 'OWNER'],
  },
  {
    label: 'My Account',
    icon: 'fa-user-circle-o',
    link: '/settings',
    role: ['ADMINISTRATOR', 'VIEWER', 'OWNER'],
    subItems: [
      { label: 'My profile', link: 'settings/profile' },
      { label: 'Login & security', link: 'settings/security' },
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
