import { gql } from 'apollo-angular';

export const GET_ORGANIZATIONS = gql`
  query getOrganizations($is_active: Boolean) {
    getOrganizations(is_active: $is_active) {
      id
      name
      system_name
      display_name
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
      image_sets {
        id set_index label max_file_size_kb aspect_ratio allowed_formats is_deleted
        candidate_usage_count total_candidate_count complete_candidate_count
      }
    }
  }
`;

export const GET_ORGANIZATIONS_WITH_CANDIDATES = gql`
  query getOrganizationsWithCandidates {
    getOrganizations(is_active: true) {
      id
      name
      system_name
      display_name
      type
      is_active
      district { name gu_name }
      taluka { name gu_name }
      city { name gu_name }
      image_sets {
        id set_index label
      }
      candidates {
        id
        full_name
        electoral_roll_name
        seat_name
        img_front
        img_left
        img_right
        political_party { id name }
        image_sets {
          id org_image_set_id img_front img_left img_right
          org_image_set { id set_index label }
        }
      }
    }
  }
`;

export const CREATE_ORGANIZATION = gql`
  mutation createOrganization($input: OrganizationInput!) {
    createOrganization(input: $input) {
      id
      name
      system_name
      display_name
    }
  }
`;

export const UPDATE_ORGANIZATION = gql`
  mutation updateOrganization($input: UpdateOrganizationInput!) {
    updateOrganization(input: $input) {
      id
      name
      system_name
      display_name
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
      required_image_set_id
      required_image_set {
        id set_index label
      }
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
    $required_image_set_id: ID
  ) {
    addOrgPosterTemplate(
      organization_id: $organization_id
      post_id: $post_id
      role: $role
      label: $label
      sort_order: $sort_order
      required_image_set_id: $required_image_set_id
    ) {
      id post_id role label sort_order is_active required_image_set_id
      required_image_set { id set_index label }
    }
  }
`;

export const REMOVE_ORG_POSTER_TEMPLATE = gql`
  mutation removeOrgPosterTemplate($id: ID!) {
    removeOrgPosterTemplate(id: $id)
  }
`;

export const UPDATE_ORG_POSTER_TEMPLATE = gql`
  mutation updateOrgPosterTemplate($id: ID!, $label: String, $sort_order: Int, $is_active: Boolean, $required_image_set_id: ID) {
    updateOrgPosterTemplate(id: $id, label: $label, sort_order: $sort_order, is_active: $is_active, required_image_set_id: $required_image_set_id) {
      id
      label
      sort_order
      is_active
      required_image_set_id
      required_image_set { id set_index label }
    }
  }
`;

// ─── Image Set Management ───────────────────────────────────────────────────

export const ADD_ORGANIZATION_IMAGE_SET = gql`
  mutation addOrganizationImageSet(
    $organization_id: ID!
    $label: String!
    $max_file_size_kb: Int
    $aspect_ratio: String
    $allowed_formats: String
  ) {
    addOrganizationImageSet(
      organization_id: $organization_id
      label: $label
      max_file_size_kb: $max_file_size_kb
      aspect_ratio: $aspect_ratio
      allowed_formats: $allowed_formats
    ) {
      id set_index label max_file_size_kb aspect_ratio allowed_formats is_deleted
      candidate_usage_count total_candidate_count complete_candidate_count
    }
  }
`;

export const UPDATE_ORGANIZATION_IMAGE_SET = gql`
  mutation updateOrganizationImageSet(
    $id: ID!
    $label: String
    $max_file_size_kb: Int
    $aspect_ratio: String
    $allowed_formats: String
  ) {
    updateOrganizationImageSet(
      id: $id
      label: $label
      max_file_size_kb: $max_file_size_kb
      aspect_ratio: $aspect_ratio
      allowed_formats: $allowed_formats
    ) {
      id set_index label max_file_size_kb aspect_ratio allowed_formats
      candidate_usage_count total_candidate_count complete_candidate_count
    }
  }
`;

export const DELETE_ORGANIZATION_IMAGE_SET = gql`
  mutation deleteOrganizationImageSet($id: ID!) {
    deleteOrganizationImageSet(id: $id)
  }
`;

export const RESTORE_ORGANIZATION_IMAGE_SET = gql`
  mutation restoreOrganizationImageSet($id: ID!) {
    restoreOrganizationImageSet(id: $id) {
      id set_index label max_file_size_kb aspect_ratio allowed_formats is_deleted
      candidate_usage_count total_candidate_count complete_candidate_count
    }
  }
`;

export const PURGE_ORGANIZATION_IMAGE_SET = gql`
  mutation purgeOrganizationImageSet($id: ID!) {
    purgeOrganizationImageSet(id: $id)
  }
`;

export const CHECK_SET_DELETION = gql`
  query checkSetDeletion($set_id: ID!) {
    checkSetDeletion(set_id: $set_id) {
      can_delete
      usage_count
      candidates {
        candidate_id
        full_name
        img_front_url
        img_front
        img_left
        img_right
      }
      dependent_template_count
      dependent_templates {
        template_id
        label
        post_id
        role
      }
    }
  }
`;

export const UPLOAD_CANDIDATE_SET_IMAGE = gql`
  mutation uploadCandidateSetImage(
    $candidate_id: ID!
    $org_image_set_id: ID!
    $angle: ImageAngle!
    $image: Upload!
  ) {
    uploadCandidateSetImage(
      candidate_id: $candidate_id
      org_image_set_id: $org_image_set_id
      angle: $angle
      image: $image
    ) {
      id
      candidate_id
      org_image_set_id
      img_front
      img_left
      img_right
    }
  }
`;
