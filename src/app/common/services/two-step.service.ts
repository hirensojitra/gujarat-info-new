import { Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { Apollo, gql } from 'apollo-angular';
import { Observable, map } from 'rxjs';
import { UserPublicInfo } from 'src/app/graphql/types/login.types';

export interface TwoStepStatus {
  available: boolean;
  enabled: boolean;
  recoveryCodesLeft: number;
  requiredForYou: boolean;
}

export interface TwoStepSetup {
  secret: string;
  otpauthUrl: string;
  qrDataUrl: string;
}

export interface SignInEntry {
  id: string;
  user_id: string | null;
  email: string | null;
  login_id: string | null;
  at: string;
  method: string;
  outcome: string;
  device: string | null;
  ip: string | null;
}

/** What the two-step page needs from the first step of signing in. */
export interface PendingTwoStep {
  challenge: string;
  rememberMe: boolean;
  returnUrl: string;
  /** Set until then: a user who must still verify their email. */
  emailVerified: boolean;
}

const USER_FIELDS = `id firstname middlename lastname number number_verified role_id email email_verified username birthday gender marital_status language { id name }`;

const COMPLETE = gql`
  mutation CompleteTwoStep($challenge: String!, $code: String!) {
    completeTwoStepSignIn(challenge: $challenge, code: $code) {
      token
      requiresPassword
      user { ${USER_FIELDS} }
    }
  }
`;
const STATUS = gql`
  query TwoStepStatus {
    twoStepStatus { available enabled recoveryCodesLeft requiredForYou }
  }
`;
const START = gql`
  mutation StartTwoStepSetup {
    startTwoStepSetup { secret otpauthUrl qrDataUrl }
  }
`;
const CONFIRM = gql`
  mutation ConfirmTwoStepSetup($code: String!) {
    confirmTwoStepSetup(code: $code) { recoveryCodes }
  }
`;
const NEW_CODES = gql`
  mutation NewRecoveryCodes($code: String!) {
    newRecoveryCodes(code: $code) { recoveryCodes }
  }
`;
const DISABLE = gql`
  mutation DisableTwoStep($code: String!) {
    disableTwoStep(code: $code)
  }
`;
const SIGN_IN_FIELDS = `id user_id email login_id at method outcome device ip`;
const MY_SIGN_INS = gql`
  query MySignIns($limit: Int) {
    mySignIns(limit: $limit) { ${SIGN_IN_FIELDS} }
  }
`;
const ALL_SIGN_INS = gql`
  query AllSignIns($limit: Int) {
    allSignIns(limit: $limit) { ${SIGN_IN_FIELDS} }
  }
`;

const KEY = 'pn_two_step';

@Injectable({ providedIn: 'root' })
export class TwoStepService {
  constructor(private apollo: Apollo, private router: Router) {}

  /**
   * After the first sign-in step: if the server asked for a code, go to the
   * two-step page and return true (the caller stops there). Else false.
   */
  handOff(
    result: { twoFactorRequired?: boolean | null; twoFactorChallenge?: string | null; user?: UserPublicInfo | null },
    opts: { rememberMe?: boolean; returnUrl?: string } = {}
  ): boolean {
    if (!result?.twoFactorRequired || !result.twoFactorChallenge) return false;
    const pending: PendingTwoStep = {
      challenge: result.twoFactorChallenge,
      rememberMe: !!opts.rememberMe,
      returnUrl: opts.returnUrl || '/home',
      emailVerified: result.user?.email_verified !== false,
    };
    // This tab only, gone when it closes; the challenge lasts 5 minutes anyway.
    sessionStorage.setItem(KEY, JSON.stringify(pending));
    this.router.navigate(['/authentication/two-step']);
    return true;
  }

  pending(): PendingTwoStep | null {
    try {
      return JSON.parse(sessionStorage.getItem(KEY) || 'null');
    } catch {
      return null;
    }
  }

  clearPending(): void {
    sessionStorage.removeItem(KEY);
  }

  complete(challenge: string, code: string): Observable<{ user: UserPublicInfo; requiresPassword: boolean | null }> {
    return this.apollo
      .mutate<{ completeTwoStepSignIn: { user: UserPublicInfo; requiresPassword: boolean | null } }>({
        mutation: COMPLETE,
        variables: { challenge, code },
      })
      .pipe(map((r) => r.data!.completeTwoStepSignIn));
  }

  status(): Observable<TwoStepStatus> {
    return this.apollo
      .query<{ twoStepStatus: TwoStepStatus }>({ query: STATUS, fetchPolicy: 'network-only' })
      .pipe(map((r) => r.data.twoStepStatus));
  }

  startSetup(): Observable<TwoStepSetup> {
    return this.apollo
      .mutate<{ startTwoStepSetup: TwoStepSetup }>({ mutation: START })
      .pipe(map((r) => r.data!.startTwoStepSetup));
  }

  confirmSetup(code: string): Observable<string[]> {
    return this.apollo
      .mutate<{ confirmTwoStepSetup: { recoveryCodes: string[] } }>({ mutation: CONFIRM, variables: { code } })
      .pipe(map((r) => r.data!.confirmTwoStepSetup.recoveryCodes));
  }

  newRecoveryCodes(code: string): Observable<string[]> {
    return this.apollo
      .mutate<{ newRecoveryCodes: { recoveryCodes: string[] } }>({ mutation: NEW_CODES, variables: { code } })
      .pipe(map((r) => r.data!.newRecoveryCodes.recoveryCodes));
  }

  disable(code: string): Observable<boolean> {
    return this.apollo
      .mutate<{ disableTwoStep: boolean }>({ mutation: DISABLE, variables: { code } })
      .pipe(map((r) => !!r.data!.disableTwoStep));
  }

  mySignIns(limit = 20): Observable<SignInEntry[]> {
    return this.apollo
      .query<{ mySignIns: SignInEntry[] }>({ query: MY_SIGN_INS, variables: { limit }, fetchPolicy: 'network-only' })
      .pipe(map((r) => r.data.mySignIns));
  }

  allSignIns(limit = 100): Observable<SignInEntry[]> {
    return this.apollo
      .query<{ allSignIns: SignInEntry[] }>({ query: ALL_SIGN_INS, variables: { limit }, fetchPolicy: 'network-only' })
      .pipe(map((r) => r.data.allSignIns));
  }
}

/** Plain words for a sign-in log entry. */
export function describeSignIn(e: SignInEntry): { what: string; ok: boolean } {
  const how: Record<string, string> = {
    password: 'Signed in with password',
    google: 'Signed in with Google',
    reset: 'Signed in after a password reset',
    'email-code': 'Signed in after confirming the email',
  };
  const by = how[e.method] || 'Signed in';
  switch (e.outcome) {
    case 'success': return { what: by, ok: true };
    case 'two-step-needed': return { what: 'Password OK, asked for the app code', ok: true };
    case 'wrong-password': return { what: 'Wrong password', ok: false };
    case 'wrong-code': return { what: 'Wrong two-step code', ok: false };
    case 'locked': return { what: 'Paused after too many wrong passwords', ok: false };
    default: return { what: e.outcome, ok: false };
  }
}
