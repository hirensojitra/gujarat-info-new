import { Injectable } from '@angular/core';
import { Apollo, gql } from 'apollo-angular';
import { Observable, map } from 'rxjs';

/** What the signed-in user may do with a folder. */
export type FolderAccess = 'manage' | 'edit' | 'view';
export type FolderScope = 'all' | 'mine' | 'shared';
export type SharePermission = 'view' | 'edit';

export interface ManagedFolder {
  id: string;
  name: string;
  created_at: string;
  access: FolderAccess | null;
  is_mine: boolean;
  owner_name: string | null;
  image_count: number;
  share_count: number;
}

export interface ManagedImage {
  id: string;
  folder_id: string;
  image_url: string;
  name: string;
  created_at: string | null;
  metadata?: any;
}

export interface FolderShare {
  user_id: string;
  name: string | null;
  email: string | null;
  permission: SharePermission;
  created_at: string | null;
}

const FOLDER_FIELDS = `id name created_at access is_mine owner_name image_count share_count`;
const IMAGE_FIELDS = `id folder_id image_url name created_at`;
const SHARE_FIELDS = `user_id name email permission created_at`;

const GET_FOLDERS = gql`
  query ImFolders($page: Int, $limit: Int, $search: String, $sortBy: String, $order: String, $scope: String) {
    getFolders(page: $page, limit: $limit, search: $search, sortBy: $sortBy, order: $order, scope: $scope) {
      folders { ${FOLDER_FIELDS} }
      total
    }
  }
`;
const GET_IMAGES = gql`
  query ImImages($folderId: ID!, $page: Int, $limit: Int, $search: String, $sort: String, $sortBy: String) {
    getImagesInFolder(folderId: $folderId, page: $page, limit: $limit, search: $search, sort: $sort, sortBy: $sortBy) {
      images { ${IMAGE_FIELDS} }
      total
    }
  }
`;
const GET_SHARES = gql`
  query ImShares($folderId: ID!) { getFolderShares(folderId: $folderId) { ${SHARE_FIELDS} } }
`;
const CREATE_FOLDER = gql`
  mutation ImCreateFolder($name: String!) { createFolder(name: $name) { ${FOLDER_FIELDS} } }
`;
const RENAME_FOLDER = gql`
  mutation ImRenameFolder($folderId: ID!, $name: String!) { renameFolder(folderId: $folderId, name: $name) }
`;
const DELETE_FOLDER = gql`
  mutation ImDeleteFolder($folderId: ID!) { deleteFolder(folderId: $folderId) }
`;
const SHARE_FOLDER = gql`
  mutation ImShareFolder($folderId: ID!, $email: String!, $permission: String!) {
    shareFolder(folderId: $folderId, email: $email, permission: $permission) { ${SHARE_FIELDS} }
  }
`;
const UNSHARE_FOLDER = gql`
  mutation ImUnshareFolder($folderId: ID!, $userId: ID!) {
    unshareFolder(folderId: $folderId, userId: $userId) { ${SHARE_FIELDS} }
  }
`;
const UPLOAD_IMAGE = gql`
  mutation ImUpload($folderId: ID!, $image: Upload!, $name: String) {
    uploadImage(folderId: $folderId, image: $image, name: $name) { ${IMAGE_FIELDS} }
  }
`;
const RENAME_IMAGE = gql`
  mutation ImRenameImage($imageId: ID!, $name: String!) { renameImage(imageId: $imageId, name: $name) { ${IMAGE_FIELDS} } }
`;
const MOVE_IMAGES = gql`
  mutation ImMoveImages($imageIds: [ID!]!, $targetFolderId: ID!) {
    moveImages(imageIds: $imageIds, targetFolderId: $targetFolderId)
  }
`;
const DELETE_IMAGES = gql`
  mutation ImDeleteImages($imageIds: [ID!]!) { deleteImages(imageIds: $imageIds) }
`;
const REPLACE_IMAGE = gql`
  mutation ImReplaceImage($folderId: ID!, $imageId: ID!, $image: Upload!) {
    refreshImage(folderId: $folderId, imageId: $imageId, image: $image) { id imageUrl message }
  }
`;

/** Data access for the Image Manager screen. Permission checks happen on the server. */
@Injectable({ providedIn: 'root' })
export class ImageManagerService {
  constructor(private apollo: Apollo) {}

  getFolders(params: {
    search?: string;
    scope?: FolderScope;
    sortBy?: 'name' | 'created_at';
    order?: 'ASC' | 'DESC';
    limit?: number;
  }): Observable<{ folders: ManagedFolder[]; total: number }> {
    return this.query<any>(GET_FOLDERS, { page: 1, limit: 200, ...params }).pipe(map((d) => d.getFolders));
  }

  getImages(params: {
    folderId: string;
    page: number;
    limit: number;
    search?: string;
    sortBy?: 'created_at' | 'name';
    sort?: 'ASC' | 'DESC';
  }): Observable<{ images: ManagedImage[]; total: number }> {
    return this.query<any>(GET_IMAGES, params).pipe(map((d) => d.getImagesInFolder));
  }

  getShares(folderId: string): Observable<FolderShare[]> {
    return this.query<any>(GET_SHARES, { folderId }).pipe(map((d) => d.getFolderShares));
  }

  createFolder(name: string): Observable<ManagedFolder> {
    return this.mutate<any>(CREATE_FOLDER, { name }).pipe(map((d) => d.createFolder));
  }
  renameFolder(folderId: string, name: string): Observable<boolean> {
    return this.mutate<any>(RENAME_FOLDER, { folderId, name }).pipe(map((d) => d.renameFolder));
  }
  deleteFolder(folderId: string): Observable<boolean> {
    return this.mutate<any>(DELETE_FOLDER, { folderId }).pipe(map((d) => d.deleteFolder));
  }
  shareFolder(folderId: string, email: string, permission: SharePermission): Observable<FolderShare[]> {
    return this.mutate<any>(SHARE_FOLDER, { folderId, email, permission }).pipe(map((d) => d.shareFolder));
  }
  unshareFolder(folderId: string, userId: string): Observable<FolderShare[]> {
    return this.mutate<any>(UNSHARE_FOLDER, { folderId, userId }).pipe(map((d) => d.unshareFolder));
  }

  uploadImage(folderId: string, file: File, name?: string): Observable<ManagedImage> {
    return this.mutate<any>(UPLOAD_IMAGE, { folderId, image: file, name }, true).pipe(map((d) => d.uploadImage));
  }
  renameImage(imageId: string, name: string): Observable<ManagedImage> {
    return this.mutate<any>(RENAME_IMAGE, { imageId, name }).pipe(map((d) => d.renameImage));
  }
  moveImages(imageIds: string[], targetFolderId: string): Observable<number> {
    return this.mutate<any>(MOVE_IMAGES, { imageIds, targetFolderId }).pipe(map((d) => d.moveImages));
  }
  deleteImages(imageIds: string[]): Observable<number> {
    return this.mutate<any>(DELETE_IMAGES, { imageIds }).pipe(map((d) => d.deleteImages));
  }
  replaceImage(folderId: string, imageId: string, file: File): Observable<{ imageUrl: string }> {
    return this.mutate<any>(REPLACE_IMAGE, { folderId, imageId, image: file }, true).pipe(
      map((d) => d.refreshImage)
    );
  }

  private query<T>(query: any, variables: any): Observable<T> {
    return this.apollo
      .query<T>({ query, variables, fetchPolicy: 'no-cache' })
      .pipe(map((r) => r.data));
  }

  private mutate<T>(mutation: any, variables: any, upload = false): Observable<T> {
    return this.apollo
      .mutate<T>({
        mutation,
        variables,
        fetchPolicy: 'no-cache',
        ...(upload ? { context: { useMultipart: true } } : {}),
      })
      .pipe(map((r) => r.data as T));
  }
}

/** Upload rules, matching the server (it re-checks the file content). */
export const UPLOAD_RULES = {
  maxBytes: 10 * 1024 * 1024,
  types: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
  accept: 'image/jpeg,image/png,image/webp,image/gif',
  label: 'JPG, PNG, WebP or GIF, up to 10 MB',
};

/** Reason a file can't be uploaded, or null if it looks fine. */
export function uploadProblem(file: { type: string; size: number }): string | null {
  if (!UPLOAD_RULES.types.includes(file.type)) return 'Not a JPG, PNG, WebP or GIF image';
  if (file.size > UPLOAD_RULES.maxBytes) return 'Larger than 10 MB';
  if (file.size === 0) return 'Empty file';
  return null;
}

/** What the UI offers for an access level. */
export function folderAbilities(access: FolderAccess | null | undefined) {
  return {
    view: access === 'view' || access === 'edit' || access === 'manage',
    edit: access === 'edit' || access === 'manage',
    manage: access === 'manage',
  };
}
