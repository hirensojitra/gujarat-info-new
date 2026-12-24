import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError, map, switchMap } from 'rxjs/operators';
import { environment } from 'src/environments/environment';
import { AuthCookieService } from './auth-cookie.service';

@Injectable({
  providedIn: 'root',
})
export class TrackService {
  private graphqlEndpoint = environment.GraphApi + '/graphql';

  constructor(
    private http: HttpClient,
    private authCookieService: AuthCookieService
  ) {}

  private sendGraphQLRequest(
    query: string,
    variables: any = {}
  ): Observable<any> {
    let headers = new HttpHeaders({
      'Content-Type': 'application/json',
    });

    const token = this.authCookieService.getToken();
    if (token) {
      headers = headers.set('Authorization', `Bearer ${token}`);
    }

    return this.http
      .post(this.graphqlEndpoint, { query, variables }, { headers })
      .pipe(
        map((response: any) => {
          if (response.errors) {
            console.error('GraphQL Errors:', response.errors);
            throw new Error(
              response.errors[0].message || 'GraphQL error occurred'
            );
          }
          return response.data;
        }),
        catchError((error) => {
          // GraphQL errors (thrown above) keep their message; network errors get a plain one.
          if (error instanceof Error) return throwError(() => error);
          console.error('HTTP Error sending GraphQL request:', error);
          return throwError(
            () => new Error('Could not reach the server. Check the connection and try again.')
          );
        })
      );
  }

  saveData(formData: any, imgParam: string): Observable<string> {
    const mutation = `
      mutation SaveTrackData($input: FormDataInput!) {
        saveTrackData(input: $input) {
          message
        }
      }
    `;
    const variables = {
      input: {
        formData,
        imgParam,
      },
    };

    return this.sendGraphQLRequest(mutation, variables).pipe(
      map((data) => data.saveTrackData.message)
    );
  }

  getTrackData(imgParam: string): Observable<any[]> {
    const query = `
      query GetTrackData($imgParam: String!) {
        getTrackData(imgParam: $imgParam) {
          value_data
          timestamp
        }
      }
    `;
    const variables = { imgParam };

    return this.sendGraphQLRequest(query, variables).pipe(
      map((data) => data.getTrackData)
    );
  }

  getAllTrackedPosters(): Observable<any[]> {
    const query = `
      query GetAllTrackedPosters {
        getAllTrackedPosters {
          img_id
          total_downloads
          latest_download
        }
      }
    `;

    return this.sendGraphQLRequest(query).pipe(
      map((data) => data.getAllTrackedPosters)
    );
  }

  deleteTrackData(imgParam: string): Observable<string> {
    const mutation = `
      mutation DeleteTrackData($imgParam: String!) {
        deleteTrackData(imgParam: $imgParam) {
          message
        }
      }
    `;
    const variables = { imgParam };

    return this.sendGraphQLRequest(mutation, variables).pipe(
      map((data) => data.deleteTrackData.message)
    );
  }
}