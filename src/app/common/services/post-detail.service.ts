import { SKIP_GLOBAL_LOADER } from '../interceptor/http-loader.interceptor';
import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { PostDetails } from '../interfaces/image-element';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class PostDetailService {
  private baseUrl = environment.MasterApi + '/post-detail';
  constructor(private http: HttpClient) {}
  getAllPosts(params: {
    page: number;
    limit?: number;
    search?: string;
    sortBy?: string;
    order?: string;
    published?: boolean;
    info_show?: boolean;
  }): Observable<{ posts: PostDetails[]; pagination: any }> {
    // Initialize query parameters
    let queryParams = new HttpParams()
      .set('page', params.page.toString())
      .set('limit', (params.limit || 12).toString())
      .set('search', params.search || '')
      .set('sortBy', params.sortBy || 'created_at')
      .set('order', params.order || 'desc');
  
    // Conditionally add optional parameters
    if (params.published !== undefined) {
      queryParams = queryParams.set('published', params.published.toString());
    }
  
    if (params.info_show !== undefined) {
      queryParams = queryParams.set('info_show', params.info_show.toString());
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
  // post-detail.service.ts
  uploadThumbnail(postId: number, formData: FormData): Observable<any> {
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
  /** Count a step on the poster page (no visitor details are sent). Never fails loudly. */
  countStep(id: string, step: 'open' | 'made' | 'saved'): void {
    this.http
      .post(`${this.baseUrl}/funnel/${id}`, { step }, { context: new HttpContext().set(SKIP_GLOBAL_LOADER, true) })
      .subscribe({ error: () => {} });
  }
  /** Admins: opened, made and saved totals per poster over the last `days` days. */
  funnelTotals(days = 30): Observable<{ days: number; totals: Record<string, { opened: number; made: number; saved: number }> }> {
    return this.http.get<any>(`${this.baseUrl}/funnel`, { params: { days } });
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
    // Build the query string from parameters
    const queryParams = new HttpParams()
      .set('page', params.page.toString())
      .set('limit', (params.limit || 12).toString())
      .set('search', params.search || '')
      .set('sortBy', params.sortBy || 'created_at')
      .set('order', params.order || 'desc');

    // Construct the full URL for logging
    const fullUrl = `${this.baseUrl}/soft-deleted?${queryParams.toString()}`;
    console.log('Full URL:', fullUrl);

    // Make the HTTP GET request with the constructed query string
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
