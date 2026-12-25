// src/app/common/services/post-detail.service.ts

import { Injectable } from '@angular/core';
import { Apollo, QueryRef } from 'apollo-angular';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

import {
  GET_ALL_POSTS,
  GET_POST_BY_ID,
  GET_ALL_SOFT_DELETED_POSTS,
  GET_TOTAL_POST_LENGTH,
  GET_TOTAL_DELETED_POST_LENGTH,
  GET_DOWNLOAD_COUNTER,
  UPDATE_DOWNLOAD_COUNTER,
  GET_ALL_POSTS_MINIMAL,
  GET_POSTER_CATEGORIES
} from 'src/app/graphql/queries/post-detail.queries';

import {
  ADD_POST,
  UPDATE_POST,
  SOFT_DELETE_POST,
  RECOVER_POST,
  HARD_DELETE_POST,
} from 'src/app/graphql/mutations/post-detail.mutations';

import {
  PostListResponse,
  PostDetails,
  PostInput,
  PostUpdateInput,
  Pagination,
  MinimalPostListResponse
} from 'src/app/graphql/types/post-detail.types';

@Injectable({
  providedIn: 'root'
})
export class NewPostDetailService {
  constructor(private apollo: Apollo) {}

  /** Lists posts with pagination & filters */
  getMinimalPosts(vars: {
    page: number;
    limit?: number;
    search?: string;
    sortBy?: string;
    order?: string;
    published?: boolean;
    info_show?: boolean;
    /** A category id, or 'none' for posts without a category. */
    category_id?: string | null;
    /** Also find words that sound alike, e.g. "abhinandan" for અભિનંદન. */
    loose?: boolean;
    /** For visitors of this state (its code): its posters and those for all states. */
    state?: string;
    /** For admins: only this state's posters, or 'all' for those made for all states. */
    state_id?: string;
  }): Observable<MinimalPostListResponse> {
    return this.apollo
      .query<{ getAllPosts: MinimalPostListResponse }>({
        query: GET_ALL_POSTS_MINIMAL,
        variables: vars,
        fetchPolicy: 'network-only'
      })
      .pipe(
        map(result => result.data.getAllPosts)
      );
  }
  /** Categories that hold posters visitors can see, largest first. */
  getPosterCategories(state: string): Observable<{ id: string; name: string; count: number }[]> {
    return this.apollo
      .query<{ getPosterCategories: { id: string; name: string; count: number }[] }>({
        query: GET_POSTER_CATEGORIES,
        variables: { state },
        fetchPolicy: 'cache-first',
      })
      .pipe(map((res) => res.data.getPosterCategories));
  }

  getAllPosts(vars: {
    page: number;
    limit?: number;
    search?: string;
    sortBy?: string;
    order?: string;
    published?: boolean;
    info_show?: boolean;
  }): Observable<PostListResponse> {
    return this.apollo
      .query<{ getAllPosts: PostListResponse }>({
        query: GET_ALL_POSTS,
        variables: vars,
        fetchPolicy: 'network-only'
      })
      .pipe(map(res => res.data.getAllPosts));
  }
  
  /** Fetch a single post by ID */
  getPostById(id: string): Observable<PostDetails | null> {
    return this.apollo
      .query<{ getPostById: PostDetails }>({
        query: GET_POST_BY_ID,
        variables: { id }
      })
      .pipe(map(res => res.data.getPostById));
  }

  /** Lists soft‐deleted posts */
  getAllSoftDeletedPosts(vars: {
    page: number;
    limit?: number;
    search?: string;
    sortBy?: string;
    order?: string;
  }): Observable<MinimalPostListResponse> {
    return this.apollo
      .query<{ getAllSoftDeletedPosts: MinimalPostListResponse }>({
        query: GET_ALL_SOFT_DELETED_POSTS,
        variables: vars,
        fetchPolicy: 'network-only'
      })
      .pipe(map(res => res.data.getAllSoftDeletedPosts));
  }

  /** Total count of non‐deleted posts */
  getTotalPostLength(): Observable<number> {
    return this.apollo
      .query<{ getTotalPostLength: number }>({
        query: GET_TOTAL_POST_LENGTH
      })
      .pipe(map(res => res.data.getTotalPostLength));
  }

  /** Total count of soft‐deleted posts */
  getTotalDeletedPostLength(): Observable<number> {
    return this.apollo
      .query<{ getTotalDeletedPostLength: number }>({
        query: GET_TOTAL_DELETED_POST_LENGTH
      })
      .pipe(map(res => res.data.getTotalDeletedPostLength));
  }

  /** Current download counter for a post */
  getDownloadCounter(id: string): Observable<number> {
    return this.apollo
      .query<{ getDownloadCounter: number }>({
        query: GET_DOWNLOAD_COUNTER,
        variables: { id }
      })
      .pipe(map(res => res.data.getDownloadCounter));
  }

  /** Increment & fetch the new download counter */
  updateDownloadCounter(id: string): Observable<number> {
    return this.apollo
      .query<{ updateDownloadCounter: number }>({
        query: UPDATE_DOWNLOAD_COUNTER,
        variables: { id }
      })
      .pipe(map(res => res.data.updateDownloadCounter));
  }

  /** Create a new post */
  addPost(input: PostUpdateInput): Observable<PostDetails> {
    return this.apollo
      .mutate<{ addPost: PostDetails }>({
        mutation: ADD_POST,
        variables: { input }
      })
      .pipe(map(res => res.data!.addPost));
  }

  /** Update an existing post (partial) */
  updatePost(input: PostUpdateInput): Observable<PostDetails> {
    return this.apollo
      .mutate<{ updatePost: PostDetails }>({
        mutation: UPDATE_POST,
        variables: { input }
      })
      .pipe(map(res => res.data!.updatePost));
  }

  /** Soft‐delete a post */
  softDeletePost(id: string): Observable<boolean> {
    return this.apollo
      .mutate<{ softDeletePost: boolean }>({
        mutation: SOFT_DELETE_POST,
        variables: { id }
      })
      .pipe(map(res => res.data!.softDeletePost));
  }

  /** Recover a soft‐deleted post */
  recoverPost(id: string): Observable<boolean> {
    return this.apollo
      .mutate<{ recoverPost: boolean }>({
        mutation: RECOVER_POST,
        variables: { id }
      })
      .pipe(map(res => res.data!.recoverPost));
  }

  /** Hard‐delete a post */
  hardDeletePost(id: string): Observable<boolean> {
    return this.apollo
      .mutate<{ hardDeletePost: boolean }>({
        mutation: HARD_DELETE_POST,
        variables: { id }
      })
      .pipe(map(res => res.data!.hardDeletePost));
  }

}
