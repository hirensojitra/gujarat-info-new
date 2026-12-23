// Used by `ng build` (production configuration) through fileReplacements in angular.json.
// `ng serve` keeps using environment.ts, which points at the local API.
export const environment = {
  production: true,
  MasterApi: 'https://api.postnew.in/api/v1',
  GraphApi: 'https://api.postnew.in',
  cookieConfig: {
    secure: true, // True for HTTPS
    sameSite: 'Strict', // Prevents cross-site attacks
    httpOnly: true, // Only set to true if using cookies in backend
    path: '/',
  },
};
