export type CategoryIconKey =
  | 'utensils'
  | 'coffee'
  | 'mountain'
  | 'waves'
  | 'ticket'
  | 'hospital'
  | 'graduation-cap'
  | 'building-2'
  | 'landmark'
  | 'trees'
  | 'hotel'
  | 'map-pin'
  | 'compass'
  | 'shopping-bag'
  | 'camera'
  | 'moon';

export interface Category {
  id: string;
  name: string;
  slug: string;
  icon: CategoryIconKey;
  description: string;
  color: string;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export interface PlaceLocation {
  id: string;
  name: string;
  slug: string;
  categoryId: string;
  categoryName: string;
  categorySlug?: string;
  region: string;
  address: string;
  description: string;
  latitude: number;
  longitude: number;
  phone: string;
  website: string;
  openingHours: string;
  imageUrl: string;
  galleryUrls?: string[];
  markerIcon?: string;
  markerColor?: string;
  rating: number | null;
  ratingCount: number;
  isFeatured: boolean;
  isPublished: boolean;
  createdBy: string;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

// Alias preserved for backwards compatibility with existing imports
export type CulinaryLocation = PlaceLocation;

export interface LocationCandidate {
  id: string;
  name: string;
  suggestedCategory: string;
  region: string;
  notes: string;
  status: 'unmapped' | 'mapped';
  mappedLocationId: string;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export type UserAccountStatus = 'active' | 'suspended' | 'banned';
export type AuthProviderType = 'google' | 'password' | 'both' | 'unknown';

export interface UserProfile {
  uid: string;
  fullName: string;
  email?: string;
  role: 'user' | 'admin';
  photoUrl?: string;
  provider?: AuthProviderType;
  emailVerified?: boolean;
  status?: UserAccountStatus;
  suspendedReason?: string;
  suspendedUntil?: string;
  lastLoginAt?: Date | null;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export interface FavoriteRecord {
  id: string;
  userId: string;
  locationId: string;
  locationName: string;
  locationSlug: string;
  categoryName: string;
  imageUrl: string;
  address: string;
  createdAt?: Date | null;
}

export interface ReviewRecord {
  id: string;
  userId: string;
  userName: string;
  locationId: string;
  locationName: string;
  rating: number;
  comment: string;
  status: 'approved' | 'pending' | 'rejected';
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export interface AppSettings {
  regionName: string;
  defaultLatitude: number;
  defaultLongitude: number;
  defaultZoom: number;
  researchNote: string;
  developerName: string;
  institution: string;
  updatedAt?: Date | null;
}

export interface ActivityLog {
  id: string;
  action: 'create' | 'update' | 'delete' | 'import' | 'verify' | 'seed' | 'moderate';
  entityType: 'location' | 'category' | 'candidate' | 'settings' | 'review' | 'user';
  entityName: string;
  actorUid: string;
  actorName: string;
  summary: string;
  createdAt?: Date | null;
}

export interface NominatimResult {
  placeId: string;
  displayName: string;
  shortName: string;
  latitude: number;
  longitude: number;
  type: string;
}

export interface LocationFormInput {
  name: string;
  categoryId: string;
  region: string;
  address: string;
  description: string;
  phone: string;
  website: string;
  openingHours: string;
  imageUrl: string;
  markerIcon?: string;
  markerColor?: string;
  latitude: number | null;
  longitude: number | null;
  rating: number | null;
  ratingCount: number;
  isFeatured: boolean;
  isPublished: boolean;
  candidateId?: string;
}

export interface CsvImportRow {
  rowNumber: number;
  name: string;
  categoryName: string;
  region: string;
  address: string;
  description: string;
  phone: string;
  website: string;
  openingHours: string;
  imageUrl: string;
  markerIcon: string;
  markerColor: string;
  latitude: number | null;
  longitude: number | null;
  isPublished: boolean;
  errors: string[];
  target: 'location' | 'candidate';
}

export type RouteMode = 'driving' | 'bike' | 'foot';

export interface RouteStep {
  instruction: string;
  distanceMeters: number;
  streetName: string;
  location?: [number, number]; // [longitude, latitude]
  type?: string;
  modifier?: string;
}

export interface RouteOption {
  id: string;
  mode: RouteMode;
  distanceMeters: number;
  durationSeconds: number;
  geometry: Array<[number, number]>; // [longitude, latitude]
  steps: RouteStep[];
  summary: string;
}

export interface GpsFix {
  latitude: number;
  longitude: number;
  accuracy: number;
  heading: number | null;
  speed: number | null;
  timestamp: number;
}

