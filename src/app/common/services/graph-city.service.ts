import { Injectable } from '@angular/core';
import { Apollo } from 'apollo-angular';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import {
  GET_CITIES,
  GET_DELETED_CITIES,
  GET_CITY_STATS,
  CREATE_CITY,
  UPDATE_CITY,
  SOFT_DELETE_CITY,
  RESTORE_CITY
} from '../../graphql/queries/city.queries';

@Injectable({
  providedIn: 'root'
})
export class GraphCityService {
  constructor(private apollo: Apollo) {}

  getCities(page: number, limit: number, sortBy = 'created_at', sortOrder = 'DESC', search = '', is_metro?: boolean): Observable<any> {
    return this.apollo.watchQuery({
      query: GET_CITIES,
      variables: { pagination: { page, limit, sortBy, sortOrder, search }, is_metro },
      fetchPolicy: 'network-only'
    }).valueChanges.pipe(map(result => (result.data as any).getCities));
  }

  getDeletedCities(page: number, limit: number, sortBy = 'created_at', sortOrder = 'DESC', search = ''): Observable<any> {
    return this.apollo.watchQuery({
      query: GET_DELETED_CITIES,
      variables: { pagination: { page, limit, sortBy, sortOrder, search } },
      fetchPolicy: 'network-only'
    }).valueChanges.pipe(map(result => (result.data as any).getDeletedCities));
  }

  getCityStats(): Observable<any> {
    return this.apollo.watchQuery({
      query: GET_CITY_STATS,
      fetchPolicy: 'network-only'
    }).valueChanges.pipe(map(result => (result.data as any).getCityStats));
  }

  createCity(name: string, gu_name: string, is_metro: boolean): Observable<any> {
    return this.apollo.mutate({
      mutation: CREATE_CITY,
      variables: { name, gu_name, is_metro }
    }).pipe(map(result => (result.data as any).createCity));
  }

  updateCity(id: string, name: string, gu_name: string, is_metro: boolean): Observable<any> {
    return this.apollo.mutate({
      mutation: UPDATE_CITY,
      variables: { id, name, gu_name, is_metro }
    }).pipe(map(result => (result.data as any).updateCity));
  }

  softDeleteCity(id: string): Observable<any> {
    return this.apollo.mutate({
      mutation: SOFT_DELETE_CITY,
      variables: { id }
    });
  }

  restoreCity(id: string): Observable<any> {
    return this.apollo.mutate({
      mutation: RESTORE_CITY,
      variables: { id }
    });
  }
}
