import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError, map, switchMap } from 'rxjs/operators';
import { environment } from 'src/environments/environment';
import { AuthCookieService } from './auth-cookie.service';

export type TrackContactStatus = 'new' | 'contacted' | 'interested' | 'supporter' | 'not_interested';
export type TrackContactSort = 'last_seen' | 'first_seen' | 'name' | 'village' | 'status' | 'submissions' | 'follow_up_at';

export const TRACK_CONTACT_STATUSES: { code: TrackContactStatus; label: string }[] = [
  { code: 'new', label: 'New' },
  { code: 'contacted', label: 'Contacted' },
  { code: 'interested', label: 'Interested' },
  { code: 'supporter', label: 'Supporter' },
  { code: 'not_interested', label: 'Not interested' },
];

/** A poster with saved forms. */
export interface TrackedPoster {
  img_id: string;
  title: string | null;
  total_downloads: number;
  unique_contacts: number;
  latest_download: string | null;
  last_7_days: number;
  previous_7_days: number;
  /** Collecting forms, tracking switched off, deleted, or no longer there at all. */
  state: 'on' | 'off' | 'deleted' | 'gone';
}

/** One form saved for a poster, with who filled it in. */
export interface TrackForm {
  id: string;
  value_data: Record<string, unknown> | string | null;
  timestamp: string | null;
  contact_id: string | null;
  name: string | null;
  village: string | null;
  mobile: string | null;
  opted_out: boolean;
}

export interface TrackContact {
  id: string;
  mobile: string;
  name: string | null;
  village: string | null;
  status: TrackContactStatus;
  tags: string[];
  assigned_to: string | null;
  assigned_name: string | null;
  consent_at: string | null;
  follow_up_at: string | null;
  opted_out: boolean;
  opted_out_at?: string | null;
  /** 'visitor' (asked on the Stop contact page) or 'admin'. */
  opt_out_source?: string | null;
  first_seen: string | null;
  last_seen: string | null;
  submissions: number;
  posters: number;
  created_at: string | null;
  updated_at: string | null;
}

export interface TrackSubmission {
  id: string;
  img_id: string;
  title: string | null;
  contact_id: string | null;
  timestamp: string | null;
  values: Record<string, string>;
}

export interface TrackContactNote {
  id: string;
  contact_id: string;
  body: string;
  created_by: string | null;
  author_name: string | null;
  created_at: string | null;
}

export interface TrackContactDetail {
  contact: TrackContact;
  submissions: TrackSubmission[];
  notes: TrackContactNote[];
}

export interface TrackContactPage { items: TrackContact[]; total: number; page: number; limit: number; }
export interface TrackSubmissionPage { items: TrackSubmission[]; total: number; page: number; limit: number; }
export interface TrackAssignee { id: string; name: string; }

export interface TrackContactFilter {
  search?: string;
  status?: TrackContactStatus;
  tag?: string;
  posterId?: string;
  village?: string;
  from?: string;
  to?: string;
  /** A user id, or 'none' for unassigned. */
  assignedTo?: string;
  optedOut?: boolean;
  followUp?: TrackFollowUpFilter;
}

export type TrackFollowUpFilter = 'due' | 'upcoming' | 'set' | 'none';

export interface TrackBulkUpdate {
  status?: TrackContactStatus;
  addTags?: string[];
  removeTags?: string[];
  /** A user id; an empty string clears it. */
  assigned_to?: string;
}

export interface TrackContactUpdate {
  name?: string;
  village?: string;
  status?: TrackContactStatus;
  tags?: string[];
  /** A user id; an empty string clears it. */
  assigned_to?: string;
  /** ISO date or time; an empty string clears it. */
  follow_up_at?: string;
}

export interface TrackInsights {
  from: string;
  to: string;
  submissions: number;
  people: number;
  new_people: number;
  returning_people: number;
  days: { day: string; submissions: number; new_people: number }[];
  top_posters: { img_id: string; title: string | null; submissions: number; people: number }[];
  top_villages: { label: string; count: number }[];
  statuses: { label: TrackContactStatus; count: number }[];
  follow_ups_due: number;
}

export interface TrackSavedView {
  id: string;
  name: string;
  query: string;
  created_by: string | null;
  author_name: string | null;
  created_at: string | null;
}

const CONTACT_FIELDS = `id mobile name village status tags assigned_to assigned_name consent_at follow_up_at opted_out opted_out_at opt_out_source
  first_seen last_seen submissions posters created_at updated_at`;
const SUBMISSION_FIELDS = `id img_id title contact_id timestamp values`;

export interface TrackAuditEntry {
  id: string;
  at: string;
  user_id: string | null;
  user_name: string | null;
  action: string;
  summary: string;
}

export interface TrackCleanupCount {
  cutoff?: string | null;
  forms: number;
  people: number;
}

/** A "delete my data" request waiting for an admin. */
export interface DataDeletionRequest {
  id: string;
  mobile: string | null;
  email: string | null;
  requested_at: string;
  /** Of the 30 promised on the data deletion page; negative when late. */
  days_left: number;
  contact: { id: string; name: string | null; village: string | null; forms: number } | null;
  account: { id: string; name: string | null; pictures: number; blocked: string | null } | null;
}

export interface TrackPrivacy {
  retention_months: number | null;
  retention: TrackCleanupCount | null;
  leftovers: { tracking_off: number; tracking_off_posters: number; poster_gone: number; poster_gone_posters: number };
  opted_out: number;
  opted_out_by_visitor: number;
  consent_unknown: number;
  can_manage: boolean;
}

@Injectable({
  providedIn: 'root',
})
export class TrackService {
  private graphqlEndpoint = environment.GraphApi + '/graphql';

  constructor(
    private http: HttpClient,
    private authCookieService: AuthCookieService
  ) {}

  private sendGraphQLRequest(
    query: string,
    variables: any = {}
  ): Observable<any> {
    const headers = new HttpHeaders({
      'Content-Type': 'application/json',
    });
    // The session cookie goes with it (see auth-token.interceptor).

    return this.http
      .post(this.graphqlEndpoint, { query, variables }, { headers })
      .pipe(
        map((response: any) => {
          if (response.errors) {
            console.error('GraphQL Errors:', response.errors);
            throw new Error(
              response.errors[0].message || 'GraphQL error occurred'
            );
          }
          return response.data;
        }),
        catchError((error) => {
          // GraphQL errors (thrown above) keep their message; network errors get a plain one.
          if (error instanceof Error) return throwError(() => error);
          console.error('HTTP Error sending GraphQL request:', error);
          return throwError(
            () => new Error('Could not reach the server. Check the connection and try again.')
          );
        })
      );
  }

  saveData(formData: any, imgParam: string, consent: boolean): Observable<string> {
    const mutation = `
      mutation SaveTrackData($input: FormDataInput!) {
        saveTrackData(input: $input) {
          message
        }
      }
    `;
    const variables = {
      input: {
        formData,
        imgParam,
        consent,
      },
    };

    return this.sendGraphQLRequest(mutation, variables).pipe(
      map((data) => data.saveTrackData.message)
    );
  }

  getTrackData(imgParam: string): Observable<TrackForm[]> {
    const query = `
      query GetTrackData($imgParam: String!) {
        getTrackData(imgParam: $imgParam) {
          id
          value_data
          timestamp
          contact_id
          name
          village
          mobile
          opted_out
        }
      }
    `;
    const variables = { imgParam };

    return this.sendGraphQLRequest(query, variables).pipe(
      map((data) => data.getTrackData)
    );
  }

  getAllTrackedPosters(): Observable<TrackedPoster[]> {
    const query = `
      query GetAllTrackedPosters {
        getAllTrackedPosters {
          img_id
          title
          total_downloads
          unique_contacts
          latest_download
          last_7_days
          previous_7_days
          state
        }
      }
    `;

    return this.sendGraphQLRequest(query).pipe(
      map((data) => data.getAllTrackedPosters)
    );
  }

  deleteTrackData(imgParam: string): Observable<string> {
    const mutation = `
      mutation DeleteTrackData($imgParam: String!) {
        deleteTrackData(imgParam: $imgParam) {
          message
        }
      }
    `;
    const variables = { imgParam };

    return this.sendGraphQLRequest(mutation, variables).pipe(
      map((data) => data.deleteTrackData.message)
    );
  }

  // ---- Contacts (CRM) ----

  getContacts(
    filter: TrackContactFilter = {},
    page = 1,
    limit = 25,
    sortBy: TrackContactSort = 'last_seen',
    order: 'asc' | 'desc' = 'desc'
  ): Observable<TrackContactPage> {
    const query = `
      query TrackContacts($filter: TrackContactFilter, $page: Int, $limit: Int, $sortBy: String, $order: String) {
        trackContacts(filter: $filter, page: $page, limit: $limit, sortBy: $sortBy, order: $order) {
          items { ${CONTACT_FIELDS} }
          total page limit
        }
      }
    `;
    return this.sendGraphQLRequest(query, { filter, page, limit, sortBy, order }).pipe(
      map((data) => data.trackContacts)
    );
  }

  getContact(id: string): Observable<TrackContactDetail> {
    const query = `
      query TrackContact($id: ID!) {
        trackContact(id: $id) {
          contact { ${CONTACT_FIELDS} }
          submissions { ${SUBMISSION_FIELDS} }
          notes { id contact_id body created_by author_name created_at }
        }
      }
    `;
    return this.sendGraphQLRequest(query, { id }).pipe(map((data) => data.trackContact));
  }

  getSubmissions(
    imgParam: string,
    options: { search?: string; from?: string; to?: string; page?: number; limit?: number } = {}
  ): Observable<TrackSubmissionPage> {
    const query = `
      query TrackSubmissions($imgParam: String!, $search: String, $from: String, $to: String, $page: Int, $limit: Int) {
        trackSubmissions(imgParam: $imgParam, search: $search, from: $from, to: $to, page: $page, limit: $limit) {
          items { ${SUBMISSION_FIELDS} }
          total page limit
        }
      }
    `;
    return this.sendGraphQLRequest(query, { imgParam, ...options }).pipe(map((data) => data.trackSubmissions));
  }

  getContactTags(): Observable<string[]> {
    return this.sendGraphQLRequest(`query { trackContactTags }`).pipe(map((data) => data.trackContactTags));
  }

  getAssignees(): Observable<TrackAssignee[]> {
    return this.sendGraphQLRequest(`query { trackAssignees { id name } }`).pipe(map((data) => data.trackAssignees));
  }

  updateContact(id: string, input: TrackContactUpdate): Observable<TrackContact> {
    const mutation = `
      mutation UpdateTrackContact($id: ID!, $input: TrackContactUpdate!) {
        updateTrackContact(id: $id, input: $input) { ${CONTACT_FIELDS} }
      }
    `;
    return this.sendGraphQLRequest(mutation, { id, input }).pipe(map((data) => data.updateTrackContact));
  }

  addNote(contactId: string, body: string): Observable<TrackContactNote> {
    const mutation = `
      mutation AddTrackContactNote($contactId: ID!, $body: String!) {
        addTrackContactNote(contactId: $contactId, body: $body) { id contact_id body created_by author_name created_at }
      }
    `;
    return this.sendGraphQLRequest(mutation, { contactId, body }).pipe(map((data) => data.addTrackContactNote));
  }

  deleteNote(id: string): Observable<boolean> {
    const mutation = `mutation DeleteTrackContactNote($id: ID!) { deleteTrackContactNote(id: $id) }`;
    return this.sendGraphQLRequest(mutation, { id }).pipe(map((data) => data.deleteTrackContactNote));
  }

  deleteSubmission(id: string): Observable<boolean> {
    const mutation = `mutation DeleteTrackSubmission($id: ID!) { deleteTrackSubmission(id: $id) }`;
    return this.sendGraphQLRequest(mutation, { id }).pipe(map((data) => data.deleteTrackSubmission));
  }

  /** Removes the person and every submission they made. */
  deleteContact(id: string): Observable<boolean> {
    const mutation = `mutation DeleteTrackContact($id: ID!) { deleteTrackContact(id: $id) }`;
    return this.sendGraphQLRequest(mutation, { id }).pipe(map((data) => data.deleteTrackContact));
  }

  getFollowUpsDue(): Observable<number> {
    return this.sendGraphQLRequest(`query { trackFollowUpsDue }`).pipe(map((data) => data.trackFollowUpsDue));
  }

  bulkUpdate(ids: string[], input: TrackBulkUpdate): Observable<number> {
    const mutation = `
      mutation BulkUpdateTrackContacts($ids: [ID!]!, $input: TrackBulkUpdate!) {
        bulkUpdateTrackContacts(ids: $ids, input: $input)
      }
    `;
    return this.sendGraphQLRequest(mutation, { ids, input }).pipe(map((data) => data.bulkUpdateTrackContacts));
  }

  /** Dashboard counts; days are yyyy-mm-dd (India). */
  getInsights(from?: string, to?: string, posterId?: string): Observable<TrackInsights> {
    const query = `
      query TrackInsights($from: String, $to: String, $posterId: String) {
        trackInsights(from: $from, to: $to, posterId: $posterId) {
          from to submissions people new_people returning_people follow_ups_due
          days { day submissions new_people }
          top_posters { img_id title submissions people }
          top_villages { label count }
          statuses { label count }
        }
      }
    `;
    return this.sendGraphQLRequest(query, { from: from || null, to: to || null, posterId: posterId || null }).pipe(
      map((data) => data.trackInsights)
    );
  }

  /** Everyone matching the filters (up to 10,000), for Excel or print. */
  exportContacts(filter: TrackContactFilter, sortBy: TrackContactSort, order: 'asc' | 'desc'): Observable<TrackContact[]> {
    const query = `
      query TrackContactsExport($filter: TrackContactFilter, $sortBy: String, $order: String) {
        trackContactsExport(filter: $filter, sortBy: $sortBy, order: $order) { ${CONTACT_FIELDS} }
      }
    `;
    return this.sendGraphQLRequest(query, { filter, sortBy, order }).pipe(map((data) => data.trackContactsExport));
  }

  // ---- Privacy (Phase 4) ----

  /** Public: the Stop contact page. */
  requestOptOut(mobile: string): Observable<string> {
    return this.sendGraphQLRequest(
      `mutation StopContact($mobile: String!) { requestTrackOptOut(mobile: $mobile) { message } }`,
      { mobile }
    ).pipe(map((data) => data.requestTrackOptOut.message));
  }

  /** Public: the data deletion page. */
  requestDataDeletion(mobile: string, email: string): Observable<string> {
    return this.sendGraphQLRequest(
      `mutation DeleteMyData($mobile: String, $email: String) { requestDataDeletion(mobile: $mobile, email: $email) { message } }`,
      { mobile: mobile || null, email: email || null }
    ).pipe(map((data) => data.requestDataDeletion.message));
  }

  getDeletionRequests(): Observable<DataDeletionRequest[]> {
    return this.sendGraphQLRequest(`query { dataDeletionRequests { id mobile email requested_at days_left
      contact { id name village forms } account { id name pictures blocked } } }`).pipe(map((data) => data.dataDeletionRequests));
  }

  getDeletionRequestCount(): Observable<number> {
    return this.sendGraphQLRequest(`query { dataDeletionOpenCount }`).pipe(map((data) => data.dataDeletionOpenCount));
  }

  approveDeletion(id: string): Observable<{ forms: number; contact: boolean; account: boolean }> {
    return this.sendGraphQLRequest(
      `mutation ApproveDeletion($id: ID!) { approveDataDeletion(id: $id) { forms contact account } }`,
      { id }
    ).pipe(map((data) => data.approveDataDeletion));
  }

  rejectDeletion(id: string): Observable<boolean> {
    return this.sendGraphQLRequest(`mutation RejectDeletion($id: ID!) { rejectDataDeletion(id: $id) }`, { id }).pipe(
      map((data) => data.rejectDataDeletion)
    );
  }

  setOptOut(id: string, optedOut: boolean): Observable<TrackContact> {
    return this.sendGraphQLRequest(
      `mutation SetOptOut($id: ID!, $optedOut: Boolean!) { setTrackContactOptOut(id: $id, optedOut: $optedOut) { ${CONTACT_FIELDS} } }`,
      { id, optedOut }
    ).pipe(map((data) => data.setTrackContactOptOut));
  }

  /** Records an export made in the browser in the activity log. */
  logExport(imgParam: string, kind: 'excel' | 'print', rows: number): Observable<boolean> {
    return this.sendGraphQLRequest(
      `mutation LogExport($imgParam: String!, $kind: String!, $rows: Int!) { logTrackExport(imgParam: $imgParam, kind: $kind, rows: $rows) }`,
      { imgParam, kind, rows }
    ).pipe(map((data) => data.logTrackExport));
  }

  getPrivacy(): Observable<TrackPrivacy> {
    return this.sendGraphQLRequest(`query { trackPrivacy {
      retention_months retention { cutoff forms people }
      leftovers { tracking_off tracking_off_posters poster_gone poster_gone_posters }
      opted_out opted_out_by_visitor consent_unknown can_manage } }`).pipe(map((data) => data.trackPrivacy));
  }

  previewRetention(months: number): Observable<TrackCleanupCount> {
    return this.sendGraphQLRequest(
      `query Preview($months: Int!) { trackRetentionPreview(months: $months) { cutoff forms people } }`,
      { months }
    ).pipe(map((data) => data.trackRetentionPreview));
  }

  setRetention(months: number | null): Observable<number | null> {
    return this.sendGraphQLRequest(`mutation SetRetention($months: Int) { setTrackRetention(months: $months) }`, { months }).pipe(
      map((data) => data.setTrackRetention)
    );
  }

  runRetention(): Observable<TrackCleanupCount> {
    return this.sendGraphQLRequest(`mutation { runTrackRetention { forms people } }`).pipe(map((data) => data.runTrackRetention));
  }

  purgeLeftovers(includeDeletedPosters: boolean): Observable<TrackCleanupCount> {
    return this.sendGraphQLRequest(
      `mutation Purge($all: Boolean) { purgeTrackLeftovers(includeDeletedPosters: $all) { forms people } }`,
      { all: includeDeletedPosters }
    ).pipe(map((data) => data.purgeTrackLeftovers));
  }

  getAuditLog(page = 1, limit = 25, action = ''): Observable<{ items: TrackAuditEntry[]; total: number }> {
    return this.sendGraphQLRequest(
      `query Log($page: Int, $limit: Int, $action: String) { trackAuditLog(page: $page, limit: $limit, action: $action) { total items { id at user_id user_name action summary } } }`,
      { page, limit, action: action || null }
    ).pipe(map((data) => data.trackAuditLog));
  }

  getSavedViews(): Observable<TrackSavedView[]> {
    return this.sendGraphQLRequest(`query { trackSavedViews { id name query created_by author_name created_at } }`).pipe(
      map((data) => data.trackSavedViews)
    );
  }

  saveView(name: string, query: string): Observable<TrackSavedView> {
    const mutation = `
      mutation SaveTrackView($name: String!, $query: String!) {
        saveTrackView(name: $name, query: $query) { id name query created_by author_name created_at }
      }
    `;
    return this.sendGraphQLRequest(mutation, { name, query }).pipe(map((data) => data.saveTrackView));
  }

  deleteView(id: string): Observable<boolean> {
    const mutation = `mutation DeleteTrackView($id: ID!) { deleteTrackView(id: $id) }`;
    return this.sendGraphQLRequest(mutation, { id }).pipe(map((data) => data.deleteTrackView));
  }
}
