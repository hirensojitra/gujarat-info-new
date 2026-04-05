import { gql } from 'apollo-angular';

export const GET_ORGANIZATIONS = gql`
  query getOrganizations($is_active: Boolean) {
    getOrganizations(is_active: $is_active) {
      id
      name
      type
      is_active
      district_id
      taluka_id
      village_id
      city_id
      is_deleted
      district { id name gu_name }
      taluka { id name gu_name }
      village { id name gu_name }
      city { id name gu_name }
    }
  }
`;

export const GET_ORGANIZATIONS_WITH_CANDIDATES = gql`
  query getOrganizationsWithCandidates {
    getOrganizations(is_active: true) {
      id
      name
      type
      is_active
      district { name gu_name }
      taluka { name gu_name }
      city { name gu_name }
      candidates {
        id
        full_name
        electoral_roll_name
        seat_name
        img_front
        img_left
        img_right
        political_party { id name }
      }
    }
  }
`;

export const CREATE_ORGANIZATION = gql`
  mutation createOrganization($input: OrganizationInput!) {
    createOrganization(input: $input) {
      id
      name
    }
  }
`;

export const UPDATE_ORGANIZATION = gql`
  mutation updateOrganization($input: UpdateOrganizationInput!) {
    updateOrganization(input: $input) {
      id
      name
    }
  }
`;

export const DELETE_ORGANIZATION = gql`
  mutation deleteOrganization($id: ID!) {
    deleteOrganization(id: $id)
  }
`;

// ─── Org Poster Templates ───────────────────────────────────────────────────
export const GET_ORG_POSTER_TEMPLATES = gql`
  query getOrgPosterTemplates($organization_id: ID!) {
    getOrgPosterTemplates(organization_id: $organization_id) {
      id
      organization_id
      post_id
      role
      label
      sort_order
      is_active
      created_at
    }
  }
`;

export const ADD_ORG_POSTER_TEMPLATE = gql`
  mutation addOrgPosterTemplate(
    $organization_id: ID!
    $post_id: String!
    $role: String!
    $label: String
    $sort_order: Int
  ) {
    addOrgPosterTemplate(
      organization_id: $organization_id
      post_id: $post_id
      role: $role
      label: $label
      sort_order: $sort_order
    ) {
      id post_id role label sort_order is_active
    }
  }
`;

export const REMOVE_ORG_POSTER_TEMPLATE = gql`
  mutation removeOrgPosterTemplate($id: ID!) {
    removeOrgPosterTemplate(id: $id)
  }
`;

export const UPDATE_ORG_POSTER_TEMPLATE = gql`
  mutation updateOrgPosterTemplate($id: ID!, $label: String, $sort_order: Int, $is_active: Boolean) {
    updateOrgPosterTemplate(id: $id, label: $label, sort_order: $sort_order, is_active: $is_active) {
      id
      label
      sort_order
      is_active
    }
  }
`;
