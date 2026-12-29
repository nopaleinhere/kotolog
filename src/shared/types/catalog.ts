export type BuiltInImmersionCategory =
  | 'listening_active'
  | 'listening_passive'
  | 'reading'
  | 'reading_intensive'
  | 'sentence_mining'
  | 'anki'
  | 'grammar_vocab'
  | 'shadowing'
  | 'output';

export type ImmersionCategory = BuiltInImmersionCategory | (string & {});

export type BuiltInMediaType =
  | 'anime'
  | 'drama_movie'
  | 'youtube'
  | 'livestream'
  | 'podcast'
  | 'audiobook'
  | 'music'
  | 'manga'
  | 'novel'
  | 'article'
  | 'visual_novel'
  | 'game'
  | 'srs'
  | 'conversation'
  | 'other';

export type MediaType = BuiltInMediaType | (string & {});

export type CatalogItemStatus = 'active' | 'maintenance';

export interface RefoldCategoryItem {
  id: ImmersionCategory;
  title: string;
  shortLabel: string;
  description: string;
  color: string;
  softBg: string;
  status: CatalogItemStatus;
  starred: boolean;
  order: number;
  isBuiltIn?: boolean;
}

export interface MediaTypeItem {
  id: MediaType;
  title: string;
  description: string;
  status: CatalogItemStatus;
  starred: boolean;
  order: number;
  isBuiltIn?: boolean;
}

export interface CategoryMeta {
  id: ImmersionCategory;
  label: string;
  shortLabel: string;
  color: string;
  softBg: string;
}

export interface MediaMeta {
  id: MediaType;
  label: string;
}
