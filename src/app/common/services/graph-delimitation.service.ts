import { Injectable } from '@angular/core';
import { Apollo, gql } from 'apollo-angular';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

// ─── DelimitationSet Queries ────────────────────────────────────────────────
const GET_DELIMITATION_SETS = gql`
  query getDelimitationSets($organization_id: ID!) {
    getDelimitationSets(organization_id: $organization_id) {
      id
      organization_id
      version_name
      status
      effective_year
      zone_count
      created_at
      updated_at
    }
  }
`;

const GET_DELIMITATION_SET = gql`
  query getDelimitationSet($id: ID!) {
    getDelimitationSet(id: $id) {
      id
      organization_id
      version_name
      status
      effective_year
      zone_count
      electoral_zones {
        id name zone_type parent_zone_id seat_count max_seat_index order_index is_active
        villages { id name gu_name }
        child_zones { id name zone_type seat_count order_index }
      }
      created_at
      updated_at
    }
  }
`;

const CREATE_DELIMITATION_SET = gql`
  mutation createDelimitationSet($organization_id: ID!, $version_name: String!, $effective_year: Int) {
    createDelimitationSet(organization_id: $organization_id, version_name: $version_name, effective_year: $effective_year) {
      id version_name status effective_year zone_count
    }
  }
`;

const UPDATE_DELIMITATION_SET = gql`
  mutation updateDelimitationSet($id: ID!, $version_name: String, $status: String, $effective_year: Int) {
    updateDelimitationSet(id: $id, version_name: $version_name, status: $status, effective_year: $effective_year) {
      id version_name status effective_year
    }
  }
`;

const DELETE_DELIMITATION_SET = gql`
  mutation deleteDelimitationSet($id: ID!) {
    deleteDelimitationSet(id: $id)
  }
`;

const CLONE_DELIMITATION_SET = gql`
  mutation cloneDelimitationSet($source_id: ID!, $new_version_name: String!) {
    cloneDelimitationSet(source_id: $source_id, new_version_name: $new_version_name) {
      id version_name status effective_year zone_count
    }
  }
`;

// ─── ElectoralZone Queries ──────────────────────────────────────────────────
const GET_ELECTORAL_ZONES = gql`
  query getElectoralZones($delimitation_set_id: ID!) {
    getElectoralZones(delimitation_set_id: $delimitation_set_id) {
      id name zone_type parent_zone_id seat_count max_seat_index order_index is_active
      villages { id name gu_name }
      child_zones { id name zone_type seat_count order_index }
    }
  }
`;

const GET_UNASSIGNED_VILLAGES = gql`
  query getUnassignedVillages($delimitation_set_id: ID!, $taluka_id: ID!) {
    getUnassignedVillages(delimitation_set_id: $delimitation_set_id, taluka_id: $taluka_id) {
      id name gu_name
    }
  }
`;

const CREATE_ELECTORAL_ZONE = gql`
  mutation createElectoralZone(
    $delimitation_set_id: ID!, $organization_id: ID!, $name: String!, $zone_type: String!,
    $parent_zone_id: ID, $seat_count: Int, $max_seat_index: Int, $order_index: Int
  ) {
    createElectoralZone(
      delimitation_set_id: $delimitation_set_id, organization_id: $organization_id,
      name: $name, zone_type: $zone_type, parent_zone_id: $parent_zone_id,
      seat_count: $seat_count, max_seat_index: $max_seat_index, order_index: $order_index
    ) {
      id name zone_type parent_zone_id seat_count max_seat_index order_index is_active
    }
  }
`;

const UPDATE_ELECTORAL_ZONE = gql`
  mutation updateElectoralZone($id: ID!, $name: String, $seat_count: Int, $max_seat_index: Int, $order_index: Int, $is_active: Boolean) {
    updateElectoralZone(id: $id, name: $name, seat_count: $seat_count, max_seat_index: $max_seat_index, order_index: $order_index, is_active: $is_active) {
      id name zone_type seat_count max_seat_index order_index is_active
    }
  }
`;

const DELETE_ELECTORAL_ZONE = gql`
  mutation deleteElectoralZone($id: ID!) {
    deleteElectoralZone(id: $id)
  }
`;

const ASSIGN_VILLAGES = gql`
  mutation assignVillagesToZone($electoral_zone_id: ID!, $village_ids: [ID!]!, $delimitation_set_id: ID!) {
    assignVillagesToZone(electoral_zone_id: $electoral_zone_id, village_ids: $village_ids, delimitation_set_id: $delimitation_set_id) {
      id electoral_zone_id village_id
      village { id name gu_name }
    }
  }
`;

const REMOVE_VILLAGE = gql`
  mutation removeVillageFromZone($electoral_zone_id: ID!, $village_id: ID!, $delimitation_set_id: ID!) {
    removeVillageFromZone(electoral_zone_id: $electoral_zone_id, village_id: $village_id, delimitation_set_id: $delimitation_set_id)
  }
`;

@Injectable({ providedIn: 'root' })
export class GraphDelimitationService {
  constructor(private apollo: Apollo) {}

  // ─── DelimitationSet CRUD ──────────────────────────────────────────────────
  getDelimitationSets(organization_id: string): Observable<any[]> {
    return this.apollo.query<any>({
      query: GET_DELIMITATION_SETS,
      variables: { organization_id },
      fetchPolicy: 'network-only'
    }).pipe(map(r => r.data.getDelimitationSets));
  }

  getDelimitationSet(id: string): Observable<any> {
    return this.apollo.query<any>({
      query: GET_DELIMITATION_SET,
      variables: { id },
      fetchPolicy: 'network-only'
    }).pipe(map(r => r.data.getDelimitationSet));
  }

  createDelimitationSet(vars: { organization_id: string; version_name: string; effective_year?: number }): Observable<any> {
    return this.apollo.mutate<any>({
      mutation: CREATE_DELIMITATION_SET,
      variables: vars
    }).pipe(map(r => (r.data as any).createDelimitationSet));
  }

  updateDelimitationSet(vars: { id: string; version_name?: string; status?: string; effective_year?: number }): Observable<any> {
    return this.apollo.mutate<any>({
      mutation: UPDATE_DELIMITATION_SET,
      variables: vars
    }).pipe(map(r => (r.data as any).updateDelimitationSet));
  }

  deleteDelimitationSet(id: string): Observable<boolean> {
    return this.apollo.mutate<any>({
      mutation: DELETE_DELIMITATION_SET,
      variables: { id }
    }).pipe(map(r => (r.data as any).deleteDelimitationSet));
  }

  cloneDelimitationSet(source_id: string, new_version_name: string): Observable<any> {
    return this.apollo.mutate<any>({
      mutation: CLONE_DELIMITATION_SET,
      variables: { source_id, new_version_name }
    }).pipe(map(r => (r.data as any).cloneDelimitationSet));
  }

  // ─── ElectoralZone CRUD ───────────────────────────────────────────────────
  getElectoralZones(delimitation_set_id: string): Observable<any[]> {
    return this.apollo.query<any>({
      query: GET_ELECTORAL_ZONES,
      variables: { delimitation_set_id },
      fetchPolicy: 'network-only'
    }).pipe(map(r => r.data.getElectoralZones));
  }

  getUnassignedVillages(delimitation_set_id: string, taluka_id: string): Observable<any[]> {
    return this.apollo.query<any>({
      query: GET_UNASSIGNED_VILLAGES,
      variables: { delimitation_set_id, taluka_id },
      fetchPolicy: 'network-only'
    }).pipe(map(r => r.data.getUnassignedVillages));
  }

  createElectoralZone(vars: any): Observable<any> {
    return this.apollo.mutate<any>({
      mutation: CREATE_ELECTORAL_ZONE,
      variables: vars
    }).pipe(map(r => (r.data as any).createElectoralZone));
  }

  updateElectoralZone(vars: any): Observable<any> {
    return this.apollo.mutate<any>({
      mutation: UPDATE_ELECTORAL_ZONE,
      variables: vars
    }).pipe(map(r => (r.data as any).updateElectoralZone));
  }

  deleteElectoralZone(id: string): Observable<boolean> {
    return this.apollo.mutate<any>({
      mutation: DELETE_ELECTORAL_ZONE,
      variables: { id }
    }).pipe(map(r => (r.data as any).deleteElectoralZone));
  }

  assignVillagesToZone(electoral_zone_id: string, village_ids: string[], delimitation_set_id: string): Observable<any[]> {
    return this.apollo.mutate<any>({
      mutation: ASSIGN_VILLAGES,
      variables: { electoral_zone_id, village_ids, delimitation_set_id }
    }).pipe(map(r => (r.data as any).assignVillagesToZone));
  }

  removeVillageFromZone(electoral_zone_id: string, village_id: string, delimitation_set_id: string): Observable<boolean> {
    return this.apollo.mutate<any>({
      mutation: REMOVE_VILLAGE,
      variables: { electoral_zone_id, village_id, delimitation_set_id }
    }).pipe(map(r => (r.data as any).removeVillageFromZone));
  }
}
