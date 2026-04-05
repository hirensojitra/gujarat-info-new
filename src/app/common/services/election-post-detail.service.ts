// src/app/common/services/election-post-detail.service.ts
// GraphQL-based service for election post details (targets election_post_details table)

import { Injectable } from '@angular/core';
import { Apollo } from 'apollo-angular';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

import {
  GET_ALL_ELECTION_POSTS,
  GET_ELECTION_POST_BY_ID,
  GET_ALL_SOFT_DELETED_ELECTION_POSTS,
  GET_TOTAL_ELECTION_POST_LENGTH,
  GET_TOTAL_DELETED_ELECTION_POST_LENGTH,
  GET_ELECTION_DOWNLOAD_COUNTER,
  UPDATE_ELECTION_DOWNLOAD_COUNTER,
  GET_ALL_ELECTION_POSTS_MINIMAL
} from 'src/app/graphql/queries/election-post-detail.queries';

import {
  UPDATE_ELECTION_POST,
  SOFT_DELETE_ELECTION_POST,
  RECOVER_ELECTION_POST,
  HARD_DELETE_ELECTION_POST,
  UPLOAD_ELECTION_THUMBNAIL
} from 'src/app/graphql/mutations/election-post-detail.mutations';

import {
  ElectionPostListResponse,
  ElectionPostDetails,
  ElectionPostUpdateInput,
  ElectionMinimalPostListResponse
} from 'src/app/graphql/types/election-post-detail.types';

@Injectable({
  providedIn: 'root'
})
export class ElectionPostDetailService {
  constructor(private apollo: Apollo) {}

  /** Lists election posts with pagination & filters (minimal) */
  getMinimalPosts(vars: {
    page: number;
    limit?: number;
    search?: string;
    sortBy?: string;
    order?: string;
    published?: boolean;
    info_show?: boolean;
  }): Observable<ElectionMinimalPostListResponse> {
    return this.apollo
      .query<{ getAllElectionPosts: ElectionMinimalPostListResponse }>({
        query: GET_ALL_ELECTION_POSTS_MINIMAL,
        variables: vars,
        fetchPolicy: 'network-only'
      })
      .pipe(
        map(result => result.data.getAllElectionPosts)
      );
  }

  /** Lists election posts with pagination & filters */
  getAllPosts(vars: {
    page: number;
    limit?: number;
    search?: string;
    sortBy?: string;
    order?: string;
    published?: boolean;
    info_show?: boolean;
  }): Observable<ElectionPostListResponse> {
    return this.apollo
      .query<{ getAllElectionPosts: ElectionPostListResponse }>({
        query: GET_ALL_ELECTION_POSTS,
        variables: vars,
        fetchPolicy: 'network-only'
      })
      .pipe(map(res => res.data.getAllElectionPosts));
  }
  
  /** Fetch a single election post by ID */
  getPostById(id: string): Observable<ElectionPostDetails | null> {
    return this.apollo
      .query<{ getElectionPostById: ElectionPostDetails }>({
        query: GET_ELECTION_POST_BY_ID,
        variables: { id }
      })
      .pipe(map(res => res.data.getElectionPostById));
  }

  /** Lists soft-deleted election posts */
  getAllSoftDeletedPosts(vars: {
    page: number;
    limit?: number;
    search?: string;
    sortBy?: string;
    order?: string;
  }): Observable<ElectionPostListResponse> {
    return this.apollo
      .query<{ getAllSoftDeletedElectionPosts: ElectionPostListResponse }>({
        query: GET_ALL_SOFT_DELETED_ELECTION_POSTS,
        variables: vars,
        fetchPolicy: 'network-only'
      })
      .pipe(map(res => res.data.getAllSoftDeletedElectionPosts));
  }

  /** Total count of non-deleted election posts */
  getTotalPostLength(): Observable<number> {
    return this.apollo
      .query<{ getTotalElectionPostLength: number }>({
        query: GET_TOTAL_ELECTION_POST_LENGTH
      })
      .pipe(map(res => res.data.getTotalElectionPostLength));
  }

  /** Total count of soft-deleted election posts */
  getTotalDeletedPostLength(): Observable<number> {
    return this.apollo
      .query<{ getTotalDeletedElectionPostLength: number }>({
        query: GET_TOTAL_DELETED_ELECTION_POST_LENGTH
      })
      .pipe(map(res => res.data.getTotalDeletedElectionPostLength));
  }

  /** Current download counter for an election post */
  getDownloadCounter(id: string): Observable<number> {
    return this.apollo
      .query<{ getElectionDownloadCounter: number }>({
        query: GET_ELECTION_DOWNLOAD_COUNTER,
        variables: { id }
      })
      .pipe(map(res => res.data.getElectionDownloadCounter));
  }

  /** Increment & fetch the new download counter */
  updateDownloadCounter(id: string): Observable<number> {
    return this.apollo
      .query<{ updateElectionDownloadCounter: number }>({
        query: UPDATE_ELECTION_DOWNLOAD_COUNTER,
        variables: { id }
      })
      .pipe(map(res => res.data.updateElectionDownloadCounter));
  }

  /** Create or update an election post */
  updatePost(input: ElectionPostUpdateInput): Observable<ElectionPostDetails> {
    return this.apollo
      .mutate<{ updateElectionPost: ElectionPostDetails }>({
        mutation: UPDATE_ELECTION_POST,
        variables: { input }
      })
      .pipe(map(res => res.data!.updateElectionPost));
  }

  /** Soft-delete an election post */
  softDeletePost(id: string): Observable<boolean> {
    return this.apollo
      .mutate<{ softDeleteElectionPost: boolean }>({
        mutation: SOFT_DELETE_ELECTION_POST,
        variables: { id }
      })
      .pipe(map(res => res.data!.softDeleteElectionPost));
  }

  /** Recover a soft-deleted election post */
  recoverPost(id: string): Observable<boolean> {
    return this.apollo
      .mutate<{ recoverElectionPost: boolean }>({
        mutation: RECOVER_ELECTION_POST,
        variables: { id }
      })
      .pipe(map(res => res.data!.recoverElectionPost));
  }

  /** Hard-delete an election post */
  hardDeletePost(id: string): Observable<boolean> {
    return this.apollo
      .mutate<{ hardDeleteElectionPost: boolean }>({
        mutation: HARD_DELETE_ELECTION_POST,
        variables: { id }
      })
      .pipe(map(res => res.data!.hardDeleteElectionPost));
  }

  /** Upload a thumbnail for an election post */
  uploadThumbnail(postId: string, file: File): Observable<string> {
    return this.apollo
      .mutate<{ uploadElectionThumbnail: string }>({
        mutation: UPLOAD_ELECTION_THUMBNAIL,
        variables: { postId, file },
        context: { useMultipart: true }
      })
      .pipe(map(res => res.data!.uploadElectionThumbnail));
  }
}
