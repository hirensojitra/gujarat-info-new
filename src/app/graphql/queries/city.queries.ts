import { gql } from 'apollo-angular';

export const GET_CITIES = gql`
  query getCities($pagination: PaginationInput, $is_metro: Boolean) {
    getCities(pagination: $pagination, is_metro: $is_metro) {
      id
      name
      gu_name
      is_metro
      is_deleted
    }
  }
`;

export const GET_DELETED_CITIES = gql`
  query getDeletedCities($pagination: PaginationInput) {
    getDeletedCities(pagination: $pagination) {
      id
      name
      gu_name
      is_metro
      is_deleted
    }
  }
`;

export const GET_CITY_STATS = gql`
  query getCityStats {
    getCityStats {
      totalCities
      activeCities
      deletedCities
      totalMetro
      totalRegular
    }
  }
`;

export const CREATE_CITY = gql`
  mutation createCity($name: String!, $gu_name: String!, $is_metro: Boolean!) {
    createCity(name: $name, gu_name: $gu_name, is_metro: $is_metro) {
      id
      name
      gu_name
      is_metro
      is_deleted
    }
  }
`;

export const UPDATE_CITY = gql`
  mutation updateCity($id: ID!, $name: String, $gu_name: String, $is_metro: Boolean) {
    updateCity(id: $id, name: $name, gu_name: $gu_name, is_metro: $is_metro) {
      id
      name
      gu_name
      is_metro
      is_deleted
    }
  }
`;

export const SOFT_DELETE_CITY = gql`
  mutation softDeleteCity($id: ID!) {
    softDeleteCity(id: $id) {
      id
    }
  }
`;

export const RESTORE_CITY = gql`
  mutation restoreCity($id: ID!) {
    restoreCity(id: $id) {
      id
    }
  }
`;
