import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

/**
 * REST client for the older User Images page.
 *
 * Who is asking comes from the session cookie (the auth interceptor sends it);
 * the server ignores any user id, so the `userid` arguments are kept only so
 * callers don't change.
 */
@Injectable({
    providedIn: 'root'
})
export class UserImageApiService {
    private apiUrl = environment.MasterApi + '/user-img';

    constructor(private http: HttpClient) { }

    createFolder(_userid: string, folderName: string): Observable<any> {
        return this.http.post(`${this.apiUrl}/folders`, { folderName });
    }

    getFolders(_userid: string, page: number = 1, limit: number = 10, search: string = '', sortBy: string = 'created_at', order: string = 'asc'): Observable<any> {
        const params = new HttpParams()
            .set('page', page)
            .set('limit', limit)
            .set('search', search)
            .set('sortBy', sortBy)
            .set('order', order);
        return this.http.get(`${this.apiUrl}/folders`, { params });
    }

    uploadImage(_userid: string, folderId: string, imageFile: File, metadata: any): Observable<any> {
        const formData = new FormData();
        formData.append('image', imageFile);
        formData.append('metadata', JSON.stringify(metadata));
        return this.http.post(`${this.apiUrl}/folders/${folderId}/images`, formData);
    }

    getImagesInFolder(_userid: string, folderId: string, page: number = 1, limit: number = 10, search: string = '', sortBy: string = 'created_at', order: string = 'asc'): Observable<any> {
        const params = new HttpParams()
            .set('page', page)
            .set('limit', limit)
            .set('search', search)
            .set('sortBy', sortBy)
            .set('order', order);
        return this.http.get(`${this.apiUrl}/folders/${folderId}/images`, { params });
    }

    deleteImage(_userid: string, folderId: string, imageId: number): Observable<any> {
        return this.http.delete(`${this.apiUrl}/folders/${folderId}/images/${imageId}`);
    }

    getTotalFolderCount(_userid: string, search: string = ''): Observable<{ count: number }> {
        const params = new HttpParams().set('search', search);
        return this.http.get<{ count: number }>(`${this.apiUrl}/folders/count`, { params });
    }

    getTotalImageCount(folderId: string, search = ''): Observable<{ totalCount: number }> {
        const params = new HttpParams().set('search', search);
        return this.http.get<{ totalCount: number }>(`${this.apiUrl}/folders/${folderId}/images/count`, { params });
    }

    refreshImage(_userid: string, folderId: string, imageId: number, formData: FormData): Observable<any> {
        return this.http.post(`${this.apiUrl}/folders/${folderId}/images/${imageId}/refresh`, formData);
    }

    getImage(imageId: string, quality?: number, format?: string, thumb?: boolean): Observable<any> {
        let params: any = {};
        if (quality) params.quality = quality.toString();
        if (format) params.format = format;
        if (thumb) params.thumb = 'true';
        return this.http.get(`${this.apiUrl}/uploads/${imageId}`, { params, responseType: 'blob' });
    }

    deleteFolder(folderId: string): Observable<any> {
        return this.http.delete(`${this.apiUrl}/folders/${folderId}`);
    }

    renameFolder(folderId: string, folderName: string): Observable<any> {
        return this.http.put(`${this.apiUrl}/folders/${folderId}/rename`, { folderName });
    }
}
