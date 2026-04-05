// src/app/graphql/queries/election-post-detail.queries.ts
import { gql } from 'apollo-angular';

export const GET_ALL_ELECTION_POSTS_MINIMAL = gql`
  query GetAllElectionPostsMinimal(
    $page: Int!
    $limit: Int
    $search: String
    $sortBy: String
    $order: String
    $published: Boolean
    $info_show: Boolean
  ) {
    getAllElectionPosts(
      page: $page
      limit: $limit
      search: $search
      sortBy: $sortBy
      order: $order
      published: $published
      info_show: $info_show
    ) {
      posts {
        id
        title
        info
        image
        download_counter
      }
      pagination {
        currentPage
        totalPages
        totalPosts
      }
    }
  }
`;

/** Fetch a paginated list of election posts */
export const GET_ALL_ELECTION_POSTS = gql`
  query GetAllElectionPosts(
    $page: Int!
    $limit: Int
    $search: String
    $sortBy: String
    $order: String
    $published: Boolean
    $info_show: Boolean
  ) {
    getAllElectionPosts(
      page: $page
      limit: $limit
      search: $search
      sortBy: $sortBy
      order: $order
      published: $published
      info_show: $info_show
    ) {
      posts {
        id
        title
        info
        info_show
        h
        w
        backgroundurl
        download_counter
        published
        track
        image
        apiData
        target_organization_type
        templateType
        created_at
        updated_at
        deleted_at
      }
      pagination {
        currentPage
        totalPages
        totalPosts
      }
    }
  }
`;

/** Fetch a single election post by ID */
export const GET_ELECTION_POST_BY_ID = gql`
  query GetElectionPostById($id: String!) {
    getElectionPostById(id: $id) {
      id
      title
      info
      info_show
      h
      w
      backgroundurl
      download_counter
      published
      track
      data
      msg
      apiData
      target_organization_type
      templateType
      image
      created_at
      updated_at
      deleted_at
      subcategory_id
      category {
        id
        name
        description
        active
      }
      deleted
      subcategory {
        id
        name
        description
        category_id
        active
      }
    }
  }
`;

/** Fetch a paginated list of soft-deleted election posts */
export const GET_ALL_SOFT_DELETED_ELECTION_POSTS = gql`
  query GetAllSoftDeletedElectionPosts(
    $page: Int!
    $limit: Int
    $search: String
    $sortBy: String
    $order: String
  ) {
    getAllSoftDeletedElectionPosts(
      page: $page
      limit: $limit
      search: $search
      sortBy: $sortBy
      order: $order
    ) {
      posts {
        id
        title
        deleted
        deleted_at
      }
      pagination {
        currentPage
        totalPages
        totalPosts
      }
    }
  }
`;

/** Fetch total counts */
export const GET_TOTAL_ELECTION_POST_LENGTH = gql`
  query GetTotalElectionPostLength {
    getTotalElectionPostLength
  }
`;

export const GET_TOTAL_DELETED_ELECTION_POST_LENGTH = gql`
  query GetTotalDeletedElectionPostLength {
    getTotalDeletedElectionPostLength
  }
`;

/** Download counter operations */
export const GET_ELECTION_DOWNLOAD_COUNTER = gql`
  query GetElectionDownloadCounter($id: String!) {
    getElectionDownloadCounter(id: $id)
  }
`;

export const UPDATE_ELECTION_DOWNLOAD_COUNTER = gql`
  query UpdateElectionDownloadCounter($id: String!) {
    updateElectionDownloadCounter(id: $id)
  }
`;
