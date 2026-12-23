import { Injectable } from '@angular/core';
import { Apollo, gql } from 'apollo-angular';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

// Political Party Queries & Mutations
const GET_PARTIES = gql`
  query getPoliticalParties {
    getPoliticalParties {
      id
      name
      symbol_url
      basic_info
      is_active
    }
  }
`;

const CREATE_PARTY = gql`
  mutation createPoliticalParty($name: String!, $symbol_url: String, $basic_info: String, $is_active: Boolean) {
    createPoliticalParty(name: $name, symbol_url: $symbol_url, basic_info: $basic_info, is_active: $is_active) {
      id
      name
      symbol_url
      basic_info
      is_active
    }
  }
`;

const UPDATE_PARTY = gql`
  mutation updatePoliticalParty($id: ID!, $name: String, $symbol_url: String, $basic_info: String, $is_active: Boolean) {
    updatePoliticalParty(id: $id, name: $name, symbol_url: $symbol_url, basic_info: $basic_info, is_active: $is_active) {
      id
      name
      symbol_url
      basic_info
      is_active
    }
  }
`;

const DELETE_PARTY = gql`
  mutation deletePoliticalParty($id: ID!) {
    deletePoliticalParty(id: $id)
  }
`;

// Candidate Queries & Mutations
const GET_CANDIDATES = gql`
  query getCandidates($organization_id: ID, $election_id: ID) {
    getCandidates(organization_id: $organization_id, election_id: $election_id) {
      id
      full_name
      electoral_roll_name
      mobile_number
      party_id
      seat_name
      organization_id
      election_id
      electoral_zone_id
      seat_index
      img_front
      img_left
      img_right
      image_sets {
        img_front
        img_left
        img_right
      }
      is_active
      evm_index
      political_party {
        id
        name
        symbol_url
      }
      organization {
        id
        name
        system_name
        display_name
        type
        district { id name gu_name }
        taluka { id name gu_name }
        village { id name gu_name }
        city { id name gu_name }
      }
      electoral_zone {
        id name zone_type seat_count
      }
      election {
        id name year
      }
    }
  }
`;

const GET_CANDIDATE_BY_ID = gql`
  query getCandidate($id: ID!) {
    getCandidate(id: $id) {
      id
      full_name
      electoral_roll_name
      mobile_number
      seat_name
      election_id
      electoral_zone_id
      seat_index
      img_front
      img_left
      img_right
      is_active
      evm_index
      political_party { id name symbol_url }
      organization { 
        id name system_name display_name type 
        district { id name gu_name }
        taluka { id name gu_name }
        village { id name gu_name }
        city { id name gu_name }
      }
      election { id name year }
      electoral_zone { id name zone_type seat_count max_seat_index }
      image_sets {
        id
        candidate_id
        org_image_set_id
        img_front
        img_left
        img_right
        org_image_set {
          id set_index label max_file_size_kb aspect_ratio allowed_formats
        }
      }
    }
  }
`;

const UPLOAD_CANDIDATE_IMAGE = gql`
  mutation uploadCandidateImage($candidate_id: ID!, $angle: String!, $image: Upload!) {
    uploadCandidateImage(candidate_id: $candidate_id, angle: $angle, image: $image) {
      id
      img_front
      img_left
      img_right
    }
  }
`;

const CREATE_CANDIDATE = gql`
  mutation createCandidate(
    $full_name: String!
    $electoral_roll_name: String
    $mobile_number: String!
    $party_id: ID
    $seat_name: String
    $organization_id: ID
    $election_id: ID
    $electoral_zone_id: ID
    $seat_index: Int
    $is_active: Boolean
    $evm_index: Int
  ) {
    createCandidate(
      full_name: $full_name
      electoral_roll_name: $electoral_roll_name
      mobile_number: $mobile_number
      party_id: $party_id
      seat_name: $seat_name
      organization_id: $organization_id
      election_id: $election_id
      electoral_zone_id: $electoral_zone_id
      seat_index: $seat_index
      is_active: $is_active
      evm_index: $evm_index
    ) {
      id
      full_name
    }
  }
`;

const UPDATE_CANDIDATE = gql`
  mutation updateCandidate(
    $id: ID!
    $full_name: String
    $electoral_roll_name: String
    $mobile_number: String
    $party_id: ID
    $seat_name: String
    $organization_id: ID
    $election_id: ID
    $electoral_zone_id: ID
    $seat_index: Int
    $is_active: Boolean
    $evm_index: Int
  ) {
    updateCandidate(
      id: $id
      full_name: $full_name
      electoral_roll_name: $electoral_roll_name
      mobile_number: $mobile_number
      party_id: $party_id
      seat_name: $seat_name
      organization_id: $organization_id
      election_id: $election_id
      electoral_zone_id: $electoral_zone_id
      seat_index: $seat_index
      is_active: $is_active
      evm_index: $evm_index
    ) {
      id
      full_name
    }
  }
`;

const GET_LEGACY_CANDIDATES = gql`
  query getLegacyCandidates {
    getLegacyCandidates {
      id full_name seat_name organization_id
      organization { id name type }
    }
  }
`;

const MIGRATE_CANDIDATE = gql`
  mutation migrateCandidateToZone($candidate_id: ID!, $election_id: ID!, $electoral_zone_id: ID!, $seat_index: Int) {
    migrateCandidateToZone(candidate_id: $candidate_id, election_id: $election_id, electoral_zone_id: $electoral_zone_id, seat_index: $seat_index) {
      id full_name electoral_zone_id election_id seat_index
    }
  }
`;

const DELETE_CANDIDATE = gql`
  mutation deleteCandidate($id: ID!) {
    deleteCandidate(id: $id)
  }
`;

@Injectable({
  providedIn: 'root'
})
export class ElectionService {
  constructor(private apollo: Apollo) {}

  // Parties
  getParties(): Observable<any[]> {
    return this.apollo.query<any>({
      query: GET_PARTIES,
      fetchPolicy: 'network-only'
    }).pipe(map(res => res.data.getPoliticalParties));
  }

  createParty(data: any): Observable<any> {
    return this.apollo.mutate<any>({
      mutation: CREATE_PARTY,
      variables: data,
    }).pipe(map(res => res.data.createPoliticalParty));
  }

  updateParty(data: any): Observable<any> {
    return this.apollo.mutate<any>({
      mutation: UPDATE_PARTY,
      variables: data,
    }).pipe(map(res => res.data.updatePoliticalParty));
  }

  deleteParty(id: string): Observable<any> {
    return this.apollo.mutate<any>({
      mutation: DELETE_PARTY,
      variables: { id },
    }).pipe(map(res => res.data.deletePoliticalParty));
  }

  // Candidates
  getCandidates(organization_id?: string, election_id?: string): Observable<any[]> {
    return this.apollo.query<any>({
      query: GET_CANDIDATES,
      variables: { organization_id, election_id },
      fetchPolicy: 'network-only'
    }).pipe(map(res => res.data.getCandidates));
  }

  getCandidateById(id: string): Observable<any> {
    return this.apollo.query<any>({
      query: GET_CANDIDATE_BY_ID,
      variables: { id },
      fetchPolicy: 'network-only'
    }).pipe(map(res => res.data.getCandidate));
  }

  createCandidate(data: any): Observable<any> {
    return this.apollo.mutate<any>({
      mutation: CREATE_CANDIDATE,
      variables: data,
    }).pipe(map(res => res.data.createCandidate));
  }

  updateCandidate(data: any): Observable<any> {
    return this.apollo.mutate<any>({
      mutation: UPDATE_CANDIDATE,
      variables: data,
    }).pipe(map(res => res.data.updateCandidate));
  }

  deleteCandidate(id: string): Observable<any> {
    return this.apollo.mutate<any>({
      mutation: DELETE_CANDIDATE,
      variables: { id },
    }).pipe(map(res => res.data.deleteCandidate));
  }

  uploadCandidateImage(candidate_id: string, angle: string, image: File): Observable<any> {
    return this.apollo.mutate<any>({
      mutation: UPLOAD_CANDIDATE_IMAGE,
      variables: { candidate_id, angle, image },
      context: { useMultipart: true }
    }).pipe(map(res => res.data.uploadCandidateImage));
  }

  // ─── Migration Operations ────────────────────────────────────────────────

  getLegacyCandidates(): Observable<any[]> {
    return this.apollo.query<any>({
      query: GET_LEGACY_CANDIDATES,
      fetchPolicy: 'network-only'
    }).pipe(map(res => res.data.getLegacyCandidates));
  }

  migrateCandidateToZone(vars: { candidate_id: string; election_id: string; electoral_zone_id: string; seat_index?: number }): Observable<any> {
    return this.apollo.mutate<any>({
      mutation: MIGRATE_CANDIDATE,
      variables: vars
    }).pipe(map(res => (res.data as any).migrateCandidateToZone));
  }
}
