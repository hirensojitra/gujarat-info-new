// src/app/common/services/role.service.ts

import { Injectable } from '@angular/core';
import { Apollo } from 'apollo-angular';
import { catchError, map, startWith, switchMap } from 'rxjs/operators';
import { Observable, Subject, of } from 'rxjs';
import { gql } from 'apollo-angular';
import { Role } from 'src/app/graphql/types/role.types';

const GET_ROLES = gql`
  query GetRoles {
    roles {
      id
      code
      name
      description
    }
  }
`;

const GET_ROLE_BY_ID = gql`
  query GetRole($id: ID!) {
    role(id: $id) {
      id
      code
      name
      description
    }
  }
`;

@Injectable({ providedIn: 'root' })
export class RoleService {
  private again$ = new Subject<void>();

  constructor(private apollo: Apollo) {}

  /**
   * The codes of a role, for showing and hiding menu items: empty when there is
   * no such role, null when the roles could not be loaded. Asks again after retry().
   */
  codesFor(roleId: string | null | undefined): Observable<string[] | null> {
    return this.again$.pipe(
      startWith(undefined),
      switchMap(() =>
        this.getRoles().pipe(
          map((roles) => roles.filter((r) => r.id === roleId).map((r) => r.code)),
          catchError(() => of(null))
        )
      )
    );
  }

  /** Load the roles again, for everyone waiting on codesFor(). */
  retry(): void {
    this.again$.next();
  }

  getRoles(): Observable<Role[]> {
    return this.apollo
      .watchQuery<{ roles: Role[] }>({ query: GET_ROLES })
      .valueChanges.pipe(map(({ data }) => data.roles));
  }
  getRoleById(id: string): Observable<Role | null> {
    return this.apollo
      .watchQuery<{ role: Role | null }>({
        query: GET_ROLE_BY_ID,
        variables: { id },
      })
      .valueChanges.pipe(
        map(({ data }) => {
          return data.role;
        })
      );
  }
}
