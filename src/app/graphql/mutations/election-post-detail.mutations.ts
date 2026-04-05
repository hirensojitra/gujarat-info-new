// src/app/graphql/mutations/election-post-detail.mutations.ts
import { gql } from 'apollo-angular';

export const UPDATE_ELECTION_POST = gql`
  mutation UpdateElectionPost($input: ElectionPostUpdateInput!) {
    updateElectionPost(input: $input) {
      id
      deleted
      h
      w
      title
      info
      info_show
      backgroundurl
      data
      download_counter
      published
      track
      subcategory_id
      category {
        id
        name
      }
      subcategory {
        id
        name
      }
      apiData
      target_organization_type
      templateType
    }
  }
`;

export const SOFT_DELETE_ELECTION_POST = gql`
  mutation SoftDeleteElectionPost($id: String!) {
    softDeleteElectionPost(id: $id)
  }
`;

export const RECOVER_ELECTION_POST = gql`
  mutation RecoverElectionPost($id: String!) {
    recoverElectionPost(id: $id)
  }
`;

export const HARD_DELETE_ELECTION_POST = gql`
  mutation HardDeleteElectionPost($id: String!) {
    hardDeleteElectionPost(id: $id)
  }
`;

export const UPLOAD_ELECTION_THUMBNAIL = gql`
  mutation UploadElectionThumbnail($postId: String!, $file: Upload!) {
    uploadElectionThumbnail(postId: $postId, file: $file)
  }
`;
