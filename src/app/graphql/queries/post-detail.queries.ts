// src/app/graphql/queries/post-detail.queries.ts
import { gql } from 'apollo-angular';
/** Categories that hold posters visitors can see. */
export const GET_POSTER_CATEGORIES = gql`
  query GetPosterCategories($state: String) {
    getPosterCategories(state: $state) {
      id
      name
      count
    }
  }
`;

/** What a poster is about, to find others like it. */
export const GET_POSTER_OCCASION = gql`
  query GetPosterOccasion($id: String!) {
    getPostById(id: $id) {
      id
      subcategory_id
      category {
        id
      }
    }
  }
`;

export const GET_POSTERS_OF_OCCASION = gql`
  query GetPostersOfOccasion($category: ID, $limit: Int, $state: String) {
    getAllPosts(page: 1, limit: $limit, category_id: $category, state: $state, published: true, info_show: true) {
      posts {
        id
        title
        w
        h
        subcategory_id
      }
    }
  }
`;

export const GET_ALL_POSTS_MINIMAL = gql`
  query GetAllPostsMinimal(
    $page: Int!
    $limit: Int
    $search: String
    $sortBy: String
    $order: String
    $published: Boolean
    $info_show: Boolean
    $category_id: ID
    $loose: Boolean
    $state: String
    $state_id: ID
  ) {
    getAllPosts(
      page: $page
      limit: $limit
      search: $search
      sortBy: $sortBy
      order: $order
      published: $published
      info_show: $info_show
      category_id: $category_id
      loose: $loose
      state: $state
      state_id: $state_id
    ) {
      posts {
        id
        title
        info
        image
        download_counter
        w
        h
        published
        updated_at
        state_id
        category {
          id
          name
        }
        subcategory {
          id
          name
        }
      }
      pagination {
        currentPage
        totalPages
        totalPosts
      }
    }
  }
`;
/** Fetch a paginated list of posts */
export const GET_ALL_POSTS = gql`
  query GetAllPosts(
    $page: Int!
    $limit: Int
    $search: String
    $sortBy: String
    $order: String
    $published: Boolean
    $info_show: Boolean
  ) {
    getAllPosts(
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

/** Fetch a single post by ID */
export const GET_POST_BY_ID = gql`
  query GetPostById($id: String!) {
    getPostById(id: $id) {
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
      image
      created_at
      updated_at
      deleted_at
      subcategory_id
      state_id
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

/** Fetch a paginated list of soft‐deleted posts */
export const GET_ALL_SOFT_DELETED_POSTS = gql`
  query GetAllSoftDeletedPosts(
    $page: Int!
    $limit: Int
    $search: String
    $sortBy: String
    $order: String
  ) {
    getAllSoftDeletedPosts(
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
        download_counter
        w
        h
        published
        category { id name }
        subcategory { id name }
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
export const GET_TOTAL_POST_LENGTH = gql`
  query GetTotalPostLength {
    getTotalPostLength
  }
`;

export const GET_TOTAL_DELETED_POST_LENGTH = gql`
  query GetTotalDeletedPostLength {
    getTotalDeletedPostLength
  }
`;

/** Download counter operations */
export const GET_DOWNLOAD_COUNTER = gql`
  query GetDownloadCounter($id: String!) {
    getDownloadCounter(id: $id)
  }
`;

export const UPDATE_DOWNLOAD_COUNTER = gql`
  query UpdateDownloadCounter($id: String!) {
    updateDownloadCounter(id: $id)
  }
`;
