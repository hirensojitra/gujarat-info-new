import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from 'src/environments/environment';
import { SKIP_GLOBAL_LOADER } from '../interceptor/http-loader.interceptor';

export interface StateLanguage {
  id: string;
  code: string;
  name: string;
  local_name: string;
}

/** Text by language code, without English. */
export type LocalNames = Record<string, string>;

export interface IndianState {
  id: string;
  code: string;
  name: string;
  names: LocalNames;
  /** English first, then the state's own languages, then Hindi. */
  languages: StateLanguage[];
  is_active: boolean;
  district_count: number;
  city_count: number;
}

export interface StateInput {
  code: string;
  name: string;
  names: LocalNames;
  languages: string[];
  is_active: boolean;
}

export type PlaceKind = 'district' | 'taluka' | 'village' | 'city';

export interface Place {
  id: string;
  name: string;
  names: LocalNames;
  is_metro?: boolean | null;
}

export interface PlaceInput {
  id?: string;
  name: string;
  names: LocalNames;
  is_metro?: boolean;
}

export interface PlacePage {
  items: Place[];
  total: number;
  active_count: number;
  deleted_count: number;
}

export interface PlaceQuery {
  deleted?: boolean;
  search?: string;
  sortBy?: string;
  sortOrder?: string;
  page?: number;
  limit?: number;
}

const STATE = 'id code name names languages { id code name local_name } is_active district_count city_count';

/** States, their languages, and the districts, talukas, villages and cities in them. */
@Injectable({ providedIn: 'root' })
export class StatesService {
  /** The state last opened on an admin page, so the next place page starts there. */
  lastState = '';

  constructor(private http: HttpClient) {}

  /** All states for admins; for visitors only those that are on. */
  states(): Observable<IndianState[]> {
    return this.ask<{ states: IndianState[] }>(`query States { states { ${STATE} } }`).pipe(map((d) => d.states));
  }

  languages(): Observable<StateLanguage[]> {
    return this.ask<{ languages: StateLanguage[] }>('query Languages { languages { id code name local_name } }').pipe(
      map((d) => d.languages)
    );
  }

  saveState(id: string | null, input: StateInput): Observable<unknown> {
    return id
      ? this.ask('mutation UpdateState($id: ID!, $input: StateInput!) { updateState(id: $id, input: $input) { id } }', { id, input })
      : this.ask('mutation CreateState($input: StateInput!) { createState(input: $input) { id } }', { input });
  }

  deleteState(id: string): Observable<unknown> {
    return this.ask('mutation DeleteState($id: ID!) { deleteState(id: $id) }', { id });
  }

  places(kind: PlaceKind, parentId: string, options: PlaceQuery = {}): Observable<PlacePage> {
    return this.ask<{ places: PlacePage }>(
      `query Places($kind: PlaceKind!, $parentId: ID!, $deleted: Boolean, $search: String, $sortBy: String, $sortOrder: String, $page: Int, $limit: Int) {
        places(kind: $kind, parent_id: $parentId, deleted: $deleted, search: $search, sortBy: $sortBy, sortOrder: $sortOrder, page: $page, limit: $limit) {
          items { id name names is_metro } total active_count deleted_count
        }
      }`,
      { kind, parentId, ...options }
    ).pipe(map((d) => d.places));
  }

  savePlaces(kind: PlaceKind, parentId: string, places: PlaceInput[]): Observable<unknown> {
    return this.ask(
      'mutation SavePlaces($kind: PlaceKind!, $parentId: ID!, $places: [PlaceInput!]!) { savePlaces(kind: $kind, parent_id: $parentId, places: $places) { id } }',
      { kind, parentId, places }
    );
  }

  movePlaces(kind: PlaceKind, ids: string[], parentId: string): Observable<unknown> {
    return this.ask(
      'mutation MovePlaces($kind: PlaceKind!, $ids: [ID!]!, $parentId: ID!) { movePlaces(kind: $kind, ids: $ids, parent_id: $parentId) }',
      { kind, ids, parentId }
    );
  }

  setPlacesDeleted(kind: PlaceKind, ids: string[], deleted: boolean): Observable<unknown> {
    return this.ask(
      'mutation SetPlacesDeleted($kind: PlaceKind!, $ids: [ID!]!, $deleted: Boolean!) { setPlacesDeleted(kind: $kind, ids: $ids, deleted: $deleted) }',
      { kind, ids, deleted }
    );
  }

  /** Errors carry a message that can be shown as it is. */
  private ask<T>(query: string, variables: object = {}): Observable<T> {
    return this.http
      .post<{ data?: T; errors?: { message: string }[] }>(
        environment.GraphApi + '/graphql',
        { query, variables },
        // These pages show their own progress.
        { context: new HttpContext().set(SKIP_GLOBAL_LOADER, true) }
      )
      .pipe(
        map((answer) => {
          if (answer.errors?.length || !answer.data) throw new Error(answer.errors?.[0]?.message || 'No answer from the server.');
          return answer.data;
        })
      );
  }
}

/** What to tell the person when a request fails: the server's words, or that it could not be reached. */
export function errorText(error: unknown): string {
  return error instanceof Error && error.name !== 'HttpErrorResponse'
    ? error.message
    : 'The server could not be reached. Check the internet and try again.';
}
