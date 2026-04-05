// src/app/graphql/types/election-post-detail.types.ts

// Re-export common types that are shared with the generic poster system
export {
  Pagination,
  RectProperties,
  CircleProperties,
  EllipseProperties,
  LineProperties,
  TextShadow,
  Gradient,
  Outline,
  Glow,
  TextEffects,
  FontStyle,
  TextElement,
  SvgProperties,
  ImageElement,
  DataElement,
  PostCategory,
  PostSubcategory,
  StrokeAlignment,
  TextElementType,
} from './post-detail.types';

import type {
  Pagination,
  DataElement,
  PostCategory,
  PostSubcategory,
} from './post-detail.types';

/** Election-specific post details — same shape as PostDetails */
export interface ElectionPostDetails {
  id: string;
  deleted: boolean;
  info: string;
  info_show: boolean;
  h: number;
  w: number;
  title: string;
  backgroundurl: string;
  download_counter: number;
  data: DataElement[];
  msg?: string | null;
  apiData?: any;
  image?: string | null;
  published: boolean;
  track: boolean;
  templateType?: string | null;
  target_organization_type?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  deleted_at?: string | null;
  category?: PostCategory;
  subcategory?: PostSubcategory;
  subcategory_id?: string | null;
}

/** Wrapper for list responses */
export interface ElectionPostListResponse {
  posts: ElectionPostDetails[];
  pagination: Pagination;
}

/** Update input for election posts */
export interface ElectionPostUpdateInput {
  id?: string | null;
  deleted: boolean;
  h: number;
  w: number;
  title: string;
  info: string;
  info_show: boolean;
  backgroundurl: string;
  data: JSON;
  download_counter: number;
  published: boolean;
  track: boolean;
  subcategory_id: string | null;
  apiData: JSON;
  templateType?: string | null;
  target_organization_type?: string | null;
}

export interface ElectionMinimalPost {
  id: string;
  title: string;
  info: string;
  image: string | null;
  updated_at: string | null;
}

export interface ElectionMinimalPostListResponse {
  posts: ElectionMinimalPost[];
  pagination: Pagination;
}
