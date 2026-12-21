// Types mirroring the Spring Boot DTOs (backend/src/main/java/com/jsp/playme/dto).
// Instants and dates arrive as ISO-8601 strings.

export type Gender = 'MAN' | 'WOMAN' | 'NON_BINARY' | 'SOMETHING_ELSE' | 'PREFER_NOT_TO_SAY';
export type Role = 'USER' | 'ADMIN';

export interface ArtistRef {
  id: number;
  name: string;
}

export interface AlbumRef {
  id: number;
  name: string;
}

export interface Track {
  id: number;
  title: string;
  durationSeconds: number;
  genre: string | null;
  language: string;
  plays: number;
  likes: number;
  liked: boolean;
  coverUrl: string | null;
  audioUrl: string;
  album: AlbumRef | null;
  artists: ArtistRef[];
  createdAt: string;
}

export interface Album {
  id: number;
  name: string;
  releaseDate: string;
  language: string;
  coverUrl: string | null;
  artists: ArtistRef[];
  trackCount: number;
  durationSeconds: number;
  tracks: Track[] | null;
}

export interface Artist {
  id: number;
  name: string;
  bio: string | null;
  imageUrl: string | null;
  followers: number | null;
  trackCount: number | null;
  following: boolean | null;
  popularTracks: Track[] | null;
  albums: Album[] | null;
}

export interface SearchResult {
  tracks: Track[];
  artists: Artist[];
  albums: Album[];
}

export interface Facets {
  languages: string[];
  genres: string[];
}

export interface HomeFeed {
  recent: Track[];
  popular: Track[];
  newest: Track[];
  artists: Artist[];
  albums: Album[];
}

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface User {
  id: number;
  name: string;
  email: string;
  mobile: string | null;
  gender: Gender;
  role: Role;
  marketingOptIn: boolean;
  enabled: boolean;
  createdAt: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: User;
}

export interface Availability {
  emailTaken: boolean;
  mobileTaken: boolean;
}

export interface MessageResponse {
  message: string;
}

export interface Playlist {
  id: number;
  name: string;
  description: string | null;
  shared: boolean;
  ownerId: number;
  ownerName: string;
  mine: boolean;
  trackCount: number;
  durationSeconds: number;
  coverUrl: string | null;
  tracks: Track[] | null;
  createdAt: string;
  updatedAt: string;
}

export interface Stats {
  users: number;
  tracks: number;
  artists: number;
  albums: number;
  playlists: number;
  plays: number;
}

// ---- request payloads ---------------------------------------------------------------------------

export interface RegisterRequest {
  name: string;
  email: string;
  mobile?: string | null;
  gender: Gender;
  password: string;
  marketingOptIn: boolean;
}

export interface UpdateProfileRequest {
  name: string;
  mobile?: string | null;
  gender: Gender;
  marketingOptIn: boolean;
}

export interface PlaylistRequest {
  name: string;
  description?: string;
  shared: boolean;
}

export interface ArtistRequest {
  name: string;
  bio?: string;
}

export interface AlbumRequest {
  name: string;
  releaseDate: string;
  language: string;
}

export interface TrackRequest {
  title: string;
  durationSeconds: number;
  genre?: string;
  language: string;
  albumId?: number | null;
  artistIds: number[];
}

/** Query-string parameters; empty values are dropped by the client. */
export type Query = Record<string, string | number | boolean | null | undefined>;

/** RFC 7807 problem body returned by the API on errors. */
export interface Problem {
  detail?: string;
  code?: string;
  errors?: Record<string, string>;
}
