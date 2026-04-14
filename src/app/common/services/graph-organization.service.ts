import { Injectable } from '@angular/core';
import { Apollo } from 'apollo-angular';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import {
  GET_ORGANIZATIONS,
  GET_ORGANIZATIONS_WITH_CANDIDATES,
  CREATE_ORGANIZATION,
  UPDATE_ORGANIZATION,
  DELETE_ORGANIZATION,
  GET_ORG_POSTER_TEMPLATES,
  ADD_ORG_POSTER_TEMPLATE,
  REMOVE_ORG_POSTER_TEMPLATE,
  UPDATE_ORG_POSTER_TEMPLATE,
  ADD_ORGANIZATION_IMAGE_SET,
  UPDATE_ORGANIZATION_IMAGE_SET,
  DELETE_ORGANIZATION_IMAGE_SET,
  RESTORE_ORGANIZATION_IMAGE_SET,
  PURGE_ORGANIZATION_IMAGE_SET,
  CHECK_SET_DELETION,
  UPLOAD_CANDIDATE_SET_IMAGE,
} from '../../graphql/queries/organization.queries';

@Injectable({ providedIn: 'root' })
export class GraphOrganizationService {
  constructor(private apollo: Apollo) {}

  /** All organizations (admin — respects is_deleted flag) */
  getOrganizations(is_active?: boolean): Observable<any[]> {
    return this.apollo.watchQuery({
      query: GET_ORGANIZATIONS,
      variables: is_active !== undefined ? { is_active } : {},
      fetchPolicy: 'network-only'
    }).valueChanges.pipe(map(result => (result.data as any).getOrganizations));
  }

  /** Active organizations with their active candidates embedded (for Poster Hub) */
  getActiveOrganizationsWithCandidates(): Observable<any[]> {
    return this.apollo.watchQuery({
      query: GET_ORGANIZATIONS_WITH_CANDIDATES,
      fetchPolicy: 'network-only'
    }).valueChanges.pipe(map(result => (result.data as any).getOrganizations));
  }

  createOrganization(input: any): Observable<any> {
    return this.apollo.mutate({
      mutation: CREATE_ORGANIZATION,
      variables: { input }
    }).pipe(map(result => (result.data as any).createOrganization));
  }

  updateOrganization(input: any): Observable<any> {
    return this.apollo.mutate({
      mutation: UPDATE_ORGANIZATION,
      variables: { input }
    }).pipe(map(result => (result.data as any).updateOrganization));
  }

  deleteOrganization(id: string): Observable<boolean> {
    return this.apollo.mutate({
      mutation: DELETE_ORGANIZATION,
      variables: { id }
    }).pipe(map(result => (result.data as any).deleteOrganization));
  }

  // ─── Org Poster Templates ─────────────────────────────────────────────────
  getPosterTemplates(organization_id: string): Observable<any[]> {
    return this.apollo.query<any>({
      query: GET_ORG_POSTER_TEMPLATES,
      variables: { organization_id },
      fetchPolicy: 'network-only'
    }).pipe(map(r => r.data.getOrgPosterTemplates));
  }

  addPosterTemplate(vars: { organization_id: string; post_id: string; role: string; label?: string; sort_order?: number; required_image_set_id?: string }): Observable<any> {
    return this.apollo.mutate<any>({
      mutation: ADD_ORG_POSTER_TEMPLATE,
      variables: vars
    }).pipe(map(r => (r.data as any).addOrgPosterTemplate));
  }

  removePosterTemplate(id: string): Observable<boolean> {
    return this.apollo.mutate<any>({
      mutation: REMOVE_ORG_POSTER_TEMPLATE,
      variables: { id }
    }).pipe(map(r => (r.data as any).removeOrgPosterTemplate));
  }

  updatePosterTemplate(id: string, updates: Partial<{ label: string; sort_order: number; is_active: boolean; required_image_set_id: string }>): Observable<any> {
    return this.apollo.mutate<any>({
      mutation: UPDATE_ORG_POSTER_TEMPLATE,
      variables: { id, ...updates }
    }).pipe(map(r => (r.data as any).updateOrgPosterTemplate));
  }

  // ─── Image Set Management ─────────────────────────────────────────────────
  addImageSet(vars: { organization_id: string; label: string; max_file_size_kb?: number; aspect_ratio?: string; allowed_formats?: string }): Observable<any> {
    return this.apollo.mutate<any>({
      mutation: ADD_ORGANIZATION_IMAGE_SET,
      variables: vars
    }).pipe(map(r => (r.data as any).addOrganizationImageSet));
  }

  updateImageSet(vars: { id: string; label?: string; max_file_size_kb?: number; aspect_ratio?: string; allowed_formats?: string }): Observable<any> {
    return this.apollo.mutate<any>({
      mutation: UPDATE_ORGANIZATION_IMAGE_SET,
      variables: vars
    }).pipe(map(r => (r.data as any).updateOrganizationImageSet));
  }

  checkSetDeletion(set_id: string): Observable<any> {
    return this.apollo.query<any>({
      query: CHECK_SET_DELETION,
      variables: { set_id },
      fetchPolicy: 'network-only'
    }).pipe(map(r => r.data.checkSetDeletion));
  }

  deleteImageSet(id: string): Observable<boolean> {
    return this.apollo.mutate<any>({
      mutation: DELETE_ORGANIZATION_IMAGE_SET,
      variables: { id }
    }).pipe(map(r => (r.data as any).deleteOrganizationImageSet));
  }

  restoreImageSet(id: string): Observable<any> {
    return this.apollo.mutate<any>({
      mutation: RESTORE_ORGANIZATION_IMAGE_SET,
      variables: { id }
    }).pipe(map(r => (r.data as any).restoreOrganizationImageSet));
  }

  purgeImageSet(id: string): Observable<boolean> {
    return this.apollo.mutate<any>({
      mutation: PURGE_ORGANIZATION_IMAGE_SET,
      variables: { id }
    }).pipe(map(r => (r.data as any).purgeOrganizationImageSet));
  }

  uploadCandidateSetImage(vars: { candidate_id: string; org_image_set_id: string; angle: 'FRONT' | 'LEFT' | 'RIGHT'; image: File }): Observable<any> {
    return this.apollo.mutate<any>({
      mutation: UPLOAD_CANDIDATE_SET_IMAGE,
      variables: vars,
      context: { useMultipart: true }
    }).pipe(map(r => (r.data as any).uploadCandidateSetImage));
  }
}
