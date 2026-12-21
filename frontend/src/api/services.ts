import { api, multipartBody, upload } from './http';
import type {
  Album,
  AlbumRequest,
  Artist,
  ArtistRequest,
  AuthResponse,
  Availability,
  Facets,
  HomeFeed,
  MessageResponse,
  PageResponse,
  Playlist,
  PlaylistRequest,
  Query,
  RegisterRequest,
  SearchResult,
  Stats,
  Track,
  TrackRequest,
  UpdateProfileRequest,
  User,
} from '../types/api';

/** Authentication (public endpoints). */
export const authApi = {
  login: (identifier: string, password: string) =>
    api.post<AuthResponse>('/auth/login', { identifier, password }, { auth: false }),
  register: (payload: RegisterRequest) => api.post<AuthResponse>('/auth/register', payload, { auth: false }),
  refresh: (refreshToken: string) => api.post<AuthResponse>('/auth/refresh', { refreshToken }, { auth: false }),
  logout: (refreshToken: string) => api.post('/auth/logout', { refreshToken }, { auth: false }),
  forgotPassword: (email: string) => api.post<MessageResponse>('/auth/forgot-password', { email }, { auth: false }),
  resetPassword: (token: string, newPassword: string) =>
    api.post<MessageResponse>('/auth/reset-password', { token, newPassword }, { auth: false }),
  availability: ({ email, mobile }: { email?: string; mobile?: string }) =>
    api.get<Availability>('/auth/availability', { query: { email, mobile }, auth: false }),
};

/** The signed-in user's account. */
export const userApi = {
  me: () => api.get<User>('/me'),
  update: (payload: UpdateProfileRequest) => api.put<User>('/me', payload),
  changePassword: (currentPassword: string, newPassword: string) =>
    api.put('/me/password', { currentPassword, newPassword }),
  deleteAccount: (password: string) => api.del('/me', { body: { password } }),
};

/** Catalogue: public, with personal flags (liked, following) when signed in. */
export const catalogApi = {
  home: (language?: string) => api.get<HomeFeed>('/home', { query: { language } }),
  facets: () => api.get<Facets>('/catalog/facets'),
  search: (q: string) => api.get<SearchResult>('/search', { query: { q } }),
  tracks: (params?: Query) => api.get<PageResponse<Track>>('/tracks', { query: params }),
  track: (id: number) => api.get<Track>(`/tracks/${id}`),
  play: (id: number) => api.post(`/tracks/${id}/play`),
  artists: (params?: Query) => api.get<PageResponse<Artist>>('/artists', { query: params }),
  artist: (id: number) => api.get<Artist>(`/artists/${id}`),
  artistTracks: (id: number, params?: Query) => api.get<PageResponse<Track>>(`/artists/${id}/tracks`, { query: params }),
  albums: (params?: Query) => api.get<PageResponse<Album>>('/albums', { query: params }),
  album: (id: number) => api.get<Album>(`/albums/${id}`),
};

/** The signed-in user's library: likes, follows, listening history. */
export const libraryApi = {
  favorites: (params?: Query) => api.get<PageResponse<Track>>('/me/favorites', { query: params }),
  like: (trackId: number) => api.put(`/me/favorites/${trackId}`),
  unlike: (trackId: number) => api.del(`/me/favorites/${trackId}`),
  following: () => api.get<Artist[]>('/me/following'),
  follow: (artistId: number) => api.put(`/me/following/${artistId}`),
  unfollow: (artistId: number) => api.del(`/me/following/${artistId}`),
  recent: (limit = 20) => api.get<Track[]>('/me/recent', { query: { limit } }),
};

export const playlistApi = {
  list: () => api.get<Playlist[]>('/playlists'),
  create: (payload: PlaylistRequest) => api.post<Playlist>('/playlists', payload),
  get: (id: number) => api.get<Playlist>(`/playlists/${id}`),
  update: (id: number, payload: PlaylistRequest) => api.put<Playlist>(`/playlists/${id}`, payload),
  remove: (id: number) => api.del(`/playlists/${id}`),
  addTrack: (id: number, trackId: number) => api.post<Playlist>(`/playlists/${id}/tracks`, { trackId }),
  removeTrack: (id: number, trackId: number) => api.del(`/playlists/${id}/tracks/${trackId}`),
};

export const adminApi = {
  stats: () => api.get<Stats>('/admin/stats'),
  users: (params?: Query) => api.get<PageResponse<User>>('/admin/users', { query: params }),
  setUserEnabled: (id: number, enabled: boolean) => api.patch<User>(`/admin/users/${id}/enabled`, { enabled }),
  createArtist: (data: ArtistRequest, image?: File | null) =>
    upload<Artist>('POST', '/admin/artists', multipartBody(data, { image })),
  updateArtist: (id: number, data: ArtistRequest, image?: File | null) =>
    upload<Artist>('PUT', `/admin/artists/${id}`, multipartBody(data, { image })),
  deleteArtist: (id: number) => api.del(`/admin/artists/${id}`),
  createAlbum: (data: AlbumRequest, cover?: File | null) =>
    upload<Album>('POST', '/admin/albums', multipartBody(data, { cover })),
  updateAlbum: (id: number, data: AlbumRequest, cover?: File | null) =>
    upload<Album>('PUT', `/admin/albums/${id}`, multipartBody(data, { cover })),
  deleteAlbum: (id: number) => api.del(`/admin/albums/${id}`),
  createTrack: (data: TrackRequest, audio?: File | null, cover?: File | null, onProgress?: (fraction: number) => void) =>
    upload<Track>('POST', '/admin/tracks', multipartBody(data, { audio, cover }), { onProgress }),
  updateTrack: (
    id: number,
    data: TrackRequest,
    audio?: File | null,
    cover?: File | null,
    onProgress?: (fraction: number) => void,
  ) => upload<Track>('PUT', `/admin/tracks/${id}`, multipartBody(data, { audio, cover }), { onProgress }),
  deleteTrack: (id: number) => api.del(`/admin/tracks/${id}`),
};
