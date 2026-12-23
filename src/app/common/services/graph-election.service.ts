import { Injectable } from '@angular/core';
import { Apollo, gql } from 'apollo-angular';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

const GET_ELECTIONS = gql`
  query getElections($organization_id: ID) {
    getElections(organization_id: $organization_id) {
      id
      name
      year
      organization_id
      delimitation_set_id
      is_active
      candidate_count
      delimitation_set {
        id version_name status effective_year zone_count
      }
      created_at
    }
  }
`;

const GET_ELECTION = gql`
  query getElection($id: ID!) {
    getElection(id: $id) {
      id
      name
      year
      organization_id
      delimitation_set_id
      is_active
      candidate_count
      delimitation_set {
        id version_name status effective_year zone_count
        electoral_zones {
          id name zone_type parent_zone_id seat_count max_seat_index order_index is_active
        }
      }
    }
  }
`;

const CREATE_ELECTION = gql`
  mutation createElection($name: String!, $year: Int!, $organization_id: ID!, $delimitation_set_id: ID!) {
    createElection(name: $name, year: $year, organization_id: $organization_id, delimitation_set_id: $delimitation_set_id) {
      id name year organization_id delimitation_set_id is_active
    }
  }
`;

const UPDATE_ELECTION = gql`
  mutation updateElection($id: ID!, $name: String, $year: Int, $delimitation_set_id: ID, $is_active: Boolean) {
    updateElection(id: $id, name: $name, year: $year, delimitation_set_id: $delimitation_set_id, is_active: $is_active) {
      id name year delimitation_set_id is_active
    }
  }
`;

const DELETE_ELECTION = gql`
  mutation deleteElection($id: ID!) {
    deleteElection(id: $id)
  }
`;

@Injectable({ providedIn: 'root' })
export class GraphElectionService {
  constructor(private apollo: Apollo) {}

  getElections(organization_id?: string): Observable<any[]> {
    return this.apollo.query<any>({
      query: GET_ELECTIONS,
      variables: organization_id ? { organization_id } : {},
      fetchPolicy: 'network-only'
    }).pipe(map(r => r.data.getElections));
  }

  getElection(id: string): Observable<any> {
    return this.apollo.query<any>({
      query: GET_ELECTION,
      variables: { id },
      fetchPolicy: 'network-only'
    }).pipe(map(r => r.data.getElection));
  }

  createElection(vars: { name: string; year: number; organization_id: string; delimitation_set_id: string }): Observable<any> {
    return this.apollo.mutate<any>({
      mutation: CREATE_ELECTION,
      variables: vars
    }).pipe(map(r => (r.data as any).createElection));
  }

  updateElection(vars: { id: string; name?: string; year?: number; delimitation_set_id?: string; is_active?: boolean }): Observable<any> {
    return this.apollo.mutate<any>({
      mutation: UPDATE_ELECTION,
      variables: vars
    }).pipe(map(r => (r.data as any).updateElection));
  }

  deleteElection(id: string): Observable<boolean> {
    return this.apollo.mutate<any>({
      mutation: DELETE_ELECTION,
      variables: { id }
    }).pipe(map(r => (r.data as any).deleteElection));
  }
}
