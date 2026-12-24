import { SKIP_GLOBAL_LOADER } from '../interceptor/http-loader.interceptor';
// src/app/common/services/election-post-detail-rest.service.ts
// REST-based service for election post details (targets /api/v1/election-post-detail)

import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { PostDetails } from '../interfaces/image-element';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class ElectionPostDetailRestService {
  private baseUrl = environment.MasterApi + '/election-post-detail';
  constructor(private http: HttpClient) {}

  getAllPosts(params: {
    page: number;
    limit?: number;
    search?: string;
    sortBy?: string;
    order?: string;
    published?: boolean;
    info_show?: boolean;
    target_organization_type?: string;
    templateType?: string;
  }): Observable<{ posts: PostDetails[]; pagination: any }> {
    let queryParams = new HttpParams()
      .set('page', params.page.toString())
      .set('limit', (params.limit || 12).toString())
      .set('search', params.search || '')
      .set('sortBy', params.sortBy || 'created_at')
      .set('order', params.order || 'desc');

    if (params.published !== undefined) {
      queryParams = queryParams.set('published', params.published.toString());
    }

    if (params.info_show !== undefined) {
      queryParams = queryParams.set('info_show', params.info_show.toString());
    }

    if (params.target_organization_type) {
      queryParams = queryParams.set('target_organization_type', params.target_organization_type);
    }

    if (params.templateType) {
      queryParams = queryParams.set('templateType', params.templateType);
    }

    return this.http.get<{ posts: PostDetails[]; pagination: any }>(
      this.baseUrl,
      { params: queryParams }
    );
  }

  addPost(newPostData: PostDetails): Observable<PostDetails> {
    return this.http.post<PostDetails>(`${this.baseUrl}`, newPostData).pipe(
      map((response) => {
        const newPostId = response.id;
        newPostData.id = newPostId;
        return newPostData;
      })
    );
  }

  /** `quiet`: no full-screen loader, for pages that show their own. */
  getPostById(id: string, quiet = false): Observable<PostDetails> {
    return this.http.get<PostDetails>(`${this.baseUrl}/get/${id}`, {
      context: new HttpContext().set(SKIP_GLOBAL_LOADER, quiet),
    });
  }

  updatePost(newData: PostDetails): Observable<any> {
    return this.http.put<any>(`${this.baseUrl}/update/`, newData);
  }

  uploadThumbnail(postId: string, formData: FormData): Observable<any> {
    return this.http.post(`${this.baseUrl}/${postId}/thumbnail`, formData);
  }

  softDeletePost(id: string): Observable<any> {
    return this.http.delete<any>(`${this.baseUrl}/soft-delete/${id}`);
  }

  recoverPost(id: string): Observable<any> {
    return this.http.delete<any>(`${this.baseUrl}/recover/${id}`);
  }

  hardDeletePost(id: string): Observable<any> {
    return this.http.delete<any>(`${this.baseUrl}/hard-delete/${id}`);
  }

  downloadCounter(id: string): Observable<any> {
    return this.http.get<any>(`${this.baseUrl}/download-counter/${id}`);
  }

  updateDownloadCounter(id: string): Observable<any> {
    return this.http.get<any>(`${this.baseUrl}/update-download-counter/${id}`);
  }

  getAllSoftDeletedPosts(params: {
    page: number;
    limit?: number;
    search?: string;
    sortBy?: string;
    order?: string;
  }): Observable<{ posts: PostDetails[]; pagination: any }> {
    const queryParams = new HttpParams()
      .set('page', params.page.toString())
      .set('limit', (params.limit || 12).toString())
      .set('search', params.search || '')
      .set('sortBy', params.sortBy || 'created_at')
      .set('order', params.order || 'desc');

    const fullUrl = `${this.baseUrl}/soft-deleted?${queryParams.toString()}`;
    return this.http.get<{ posts: PostDetails[]; pagination: any }>(fullUrl);
  }

  getTotalPostLength(): Observable<{ totalLength: number }> {
    return this.http.get<{ totalLength: number }>(
      `${this.baseUrl}/post-length`
    );
  }

  getTotalDeletedPostLength(): Observable<{ totalLength: number }> {
    return this.http.get<{ totalLength: number }>(
      `${this.baseUrl}/post-deleted-length`
    );
  }
}
