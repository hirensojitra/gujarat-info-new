import { HttpClient, HttpErrorResponse, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, throwError } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { User } from '../interfaces/commonInterfaces';
import { environment } from '../../../environments/environment';
import { CookieService } from 'ngx-cookie-service';
import { Apollo, gql } from 'apollo-angular';

const GET_USERS = gql`
  query GetUsers($page: Int, $limit: Int, $search: String, $sortBy: String, $order: String) {
    getUsers(page: $page, limit: $limit, search: $search, sortBy: $sortBy, order: $order) {
      users {
        id
        firstname
        middlename
        lastname
        fullname
        username
        email
        email_verified
        mobile
        role_id
        role_code
        role_name
        created_at
      }
      pagination {
        currentPage
        totalPages
        totalUsers
      }
    }
  }
`;

@Injectable({
  providedIn: 'root',
})
export class UserService {
  private userSubject = new BehaviorSubject<User | null>(null);
  private apiUrl = `${environment.MasterApi}/auth`;
  private cookieOptions = {
    path: environment.cookieConfig.path,
    secure: environment.cookieConfig.secure,
    sameSite: environment.cookieConfig.sameSite as 'Lax' | 'Strict' | 'None',
    httpOnly: environment.cookieConfig.httpOnly,
  };

  constructor(
    private http: HttpClient,
    private cookieService: CookieService,
    private apollo: Apollo
  ) {
    this.initializeUser();
  }

  private initializeUser(): void {
    const storedUser = this.cookieService.get('user');
    
    if (!storedUser || storedUser === 'null') {
      this.clearUserData();
      return;
    }

    try {
      const parsedUser: User = JSON.parse(storedUser);
      // username is optional (accounts can have none); only an id-less record is invalid.
      if (parsedUser && ((parsedUser as any).id || parsedUser.username)) {
        this.userSubject.next(parsedUser);
      } else {
        this.clearUserData();
      }
    } catch (error) {
      console.error('Invalid user data in cookie:', error);
      this.clearUserData();
    }
  }

  getUser(): Observable<User | null> {
    return this.userSubject.asObservable();
  }

  getFullName(): string {
    const user = this.userSubject.value;
    return user ? `${user.firstname || ''} ${user.lastname || ''}`.trim() : 'User';
  }

  setUser(user: User | null): void {
    console.log(user)
    
    if (!user) {
      this.clearUserData();
      return;
    }
    this.cookieService.set('user', JSON.stringify(user), {
      path: '/', // Ensures the cookie is available throughout the application
      secure: false // Set to true if you're using HTTPS
    });

    this.cookieService.set('user', JSON.stringify(user), this.cookieOptions);
    this.userSubject.next(user);
  }

  getAllUsers(paramsObj: {
    page?: number;
    limit?: number;
    search?: string;
    sortBy?: string;
    order?: string;
  } = {}): Observable<any> {
    return this.apollo.query<any>({
      query: GET_USERS,
      variables: {
        page: paramsObj.page ?? 1,
        limit: paramsObj.limit ?? 10,
        search: paramsObj.search ?? '',
        sortBy: paramsObj.sortBy ?? 'created_at',
        order: paramsObj.order ?? 'desc'
      },
      fetchPolicy: 'network-only'
    }).pipe(
      map(result => result.data.getUsers),
      catchError((error) => {
        console.error('API Error:', error);
        const msg = error?.graphQLErrors?.[0]?.message || error?.message || 'Failed to load users';
        return throwError(() => new Error(msg));
      })
    );
  }

  updateUser(userId: string, updates: Partial<User>): Observable<any> {
    console.log(updates)
    return this.http.put(`${this.apiUrl}/updateUser/${userId}`, updates, { headers: this.authHeaders })
      .pipe(catchError(this.handleError));
  }

  verifyEmail(token: string, email: string): Observable<any> {
    const params = new HttpParams().set('token', token).set('email', email);
    return this.http.get(`${this.apiUrl}/verify-email`, { headers: this.authHeaders, params })
      .pipe(catchError(this.handleError));
  }

  registerUser(userData: {
    username: string;
    password: string;
    email: string;
    roles: string[];
    emailVerified: boolean;
  }): Observable<any> {
    return this.http.post(`${this.apiUrl}/register`, userData)
      .pipe(catchError(this.handleError));
  }

  private get authHeaders(): HttpHeaders {
    const token = this.cookieService.get('token');
    return token ? new HttpHeaders({ 'Authorization': `Bearer ${token}` }) : new HttpHeaders();
  }

  private clearUserData(): void {
    this.cookieService.delete('user', this.cookieOptions.path);
    this.userSubject.next(null);
  }

  private handleError(error: HttpErrorResponse) {
    console.error('API Error:', error);
    const errorMessage = error.error?.message || error.error?.error || error.message || 'User operation failed';
    return throwError(() => new Error(errorMessage));
  }
}

