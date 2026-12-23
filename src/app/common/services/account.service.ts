import { Injectable } from '@angular/core';
import { Apollo, gql } from 'apollo-angular';
import { Observable, map } from 'rxjs';
import { jwtDecode } from 'jwt-decode';

import { AuthenticationService } from './authentication.service';
import { AuthCookieService } from './auth-cookie.service';
import { UserPublicInfo } from 'src/app/graphql/types/login.types';

/** Everything the My Account screens show about the signed-in user. */
export interface AccountInfo {
  user: UserPublicInfo;
  role_name: string | null;
  has_password: boolean;
  has_photo: boolean;
}

export interface UsernameCheck {
  available: boolean;
  reason: string | null;
}

export type ProfileChanges = Partial<{
  firstname: string;
  middlename: string | null;
  lastname: string;
  number: string;
  birthday: string | null;
  gender: string | null;
  marital_status: string | null;
  language_id: string;
}>;

const USER_FIELDS = `
  id firstname middlename lastname number number_verified role_id
  email email_verified username birthday gender marital_status
  language { id name }
`;

const MY_ACCOUNT = gql`
  query MyAccount {
    myAccount { role_name has_password has_photo user { ${USER_FIELDS} } }
  }
`;
const UPDATE_PROFILE = gql`
  mutation UpdateMyProfile($input: UpdateUserInput!, $image: Upload) {
    updateUserProfile(input: $input, image: $image) { ${USER_FIELDS} }
  }
`;
const USERNAME_AVAILABLE = gql`
  query UsernameAvailable($username: String!) {
    usernameAvailable(username: $username) { available reason }
  }
`;
const SET_USERNAME = gql`
  mutation SetUsername($username: String!) {
    setUsername(username: $username) { ${USER_FIELDS} }
  }
`;
const CHANGE_PASSWORD = gql`
  mutation ChangePassword($currentPassword: String, $newPassword: String!) {
    changePassword(currentPassword: $currentPassword, newPassword: $newPassword) {
      token user { ${USER_FIELDS} }
    }
  }
`;
const SIGN_OUT_OTHERS = gql`
  mutation SignOutOtherDevices {
    signOutOtherDevices { token user { ${USER_FIELDS} } }
  }
`;

type AuthResult = { token: string; user: UserPublicInfo };

/** Server error messages are already written for people; strip GraphQL's prefix. */
export function plainError(err: any): string {
  const msg = err?.graphQLErrors?.[0]?.message || err?.message || '';
  if (err?.networkError && !err?.graphQLErrors?.length) {
    return 'Could not reach the server. Check your connection and try again.';
  }
  return msg.replace(/^(GraphQL error|Error):\s*/i, '') || 'Something went wrong. Please try again.';
}

@Injectable({ providedIn: 'root' })
export class AccountService {
  constructor(
    private apollo: Apollo,
    private auth: AuthenticationService,
    private cookies: AuthCookieService
  ) {}

  load(): Observable<AccountInfo> {
    return this.apollo
      .query<{ myAccount: AccountInfo }>({ query: MY_ACCOUNT, fetchPolicy: 'network-only' })
      .pipe(map((r) => r.data.myAccount));
  }

  updateProfile(input: ProfileChanges, image?: File): Observable<UserPublicInfo> {
    return this.apollo
      .mutate<{ updateUserProfile: UserPublicInfo }>({
        mutation: UPDATE_PROFILE,
        variables: { input, image },
      })
      .pipe(map((r) => this.remember(r.data!.updateUserProfile)));
  }

  usernameAvailable(username: string): Observable<UsernameCheck> {
    return this.apollo
      .query<{ usernameAvailable: UsernameCheck }>({
        query: USERNAME_AVAILABLE,
        variables: { username },
        fetchPolicy: 'network-only',
      })
      .pipe(map((r) => r.data.usernameAvailable));
  }

  setUsername(username: string): Observable<UserPublicInfo> {
    return this.apollo
      .mutate<{ setUsername: UserPublicInfo }>({ mutation: SET_USERNAME, variables: { username } })
      .pipe(map((r) => this.remember(r.data!.setUsername)));
  }

  changePassword(currentPassword: string | null, newPassword: string): Observable<UserPublicInfo> {
    return this.apollo
      .mutate<{ changePassword: AuthResult }>({
        mutation: CHANGE_PASSWORD,
        variables: { currentPassword, newPassword },
      })
      .pipe(map((r) => this.adopt(r.data!.changePassword)));
  }

  signOutOtherDevices(): Observable<UserPublicInfo> {
    return this.apollo
      .mutate<{ signOutOtherDevices: AuthResult }>({ mutation: SIGN_OUT_OTHERS })
      .pipe(map((r) => this.adopt(r.data!.signOutOtherDevices)));
  }

  /** Keep the stored user in step, without losing fields only the browser keeps (photo URL). */
  remember(user: UserPublicInfo): UserPublicInfo {
    const merged = { ...(this.cookies.getUser() || {}), ...user } as UserPublicInfo;
    this.auth.setUser(merged);
    return merged;
  }

  /** Store a re-issued token for this device, keeping its "Remember me" lifetime. */
  private adopt({ token, user }: AuthResult): UserPublicInfo {
    let rememberMe = false;
    try {
      const { exp = 0, iat = 0 } = jwtDecode<{ exp?: number; iat?: number }>(token);
      rememberMe = exp - iat > 2 * 86400;
    } catch {}
    const merged = { ...(this.cookies.getUser() || {}), ...user } as UserPublicInfo;
    this.auth.saveSession(token, merged, rememberMe);
    return merged;
  }
}
