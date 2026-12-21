import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { db, storage, handleFirestoreError, OperationType } from './firebase';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  DEFAULT_APP_SETTINGS,
  INITIAL_CANDIDATES,
  INITIAL_CATEGORIES,
} from './constants';
import { isValidDocId, slugify, validateCoordinates } from '../utils/gis';
import type {
  ActivityLog,
  AppSettings,
  Category,
  CategoryIconKey,
  CsvImportRow,
  FavoriteRecord,
  LocationCandidate,
  LocationFormInput,
  PlaceLocation,
  ReviewRecord,
  UserProfile,
} from '../types/gis';

function toDate(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Timestamp) return value.toDate();
  if (value instanceof Date) return value;
  return null;
}

function generateId(prefix: string, name: string): string {
  const base = slugify(name).slice(0, 40) || 'item';
  const suffix = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${base}-${suffix}`;
}

function inferIconFromSlug(slug: string, name: string): CategoryIconKey {
  const text = `${slug} ${name}`.toLowerCase();
  if (text.includes('cafe') || text.includes('kopi')) return 'coffee';
  if (text.includes('pantai') || text.includes('pulau')) return 'waves';
  if (text.includes('wisata') || text.includes('alam')) return 'mountain';
  if (text.includes('hiburan') || text.includes('taman')) return 'ticket';
  if (text.includes('rumah-sakit') || text.includes('puskesmas')) return 'hospital';
  if (text.includes('sekolah') || text.includes('kampus')) return 'graduation-cap';
  if (text.includes('fasilitas')) return 'building-2';
  if (text.includes('landmark') || text.includes('alun') || text.includes('museum')) return 'landmark';
  if (text.includes('hotel') || text.includes('akomodasi') || text.includes('villa')) return 'hotel';
  if (text.includes('kuliner') || text.includes('restoran') || text.includes('makan') || text.includes('bakery')) return 'utensils';
  return 'compass';
}

function mapLocationDoc(id: string, data: Record<string, unknown>): PlaceLocation {
  const rawRating = data.rating;
  const rating =
    rawRating !== null && rawRating !== undefined && Number.isFinite(Number(rawRating)) && Number(rawRating) > 0
      ? Number(rawRating)
      : null;
  return {
    id,
    name: String(data.name ?? ''),
    slug: String(data.slug ?? ''),
    categoryId: String(data.categoryId ?? ''),
    categoryName: String(data.categoryName ?? ''),
    region: String(data.region ?? 'Kecamatan Jepara'),
    address: String(data.address ?? ''),
    description: String(data.description ?? ''),
    latitude: Number(data.latitude ?? 0),
    longitude: Number(data.longitude ?? 0),
    phone: String(data.phone ?? ''),
    website: String(data.website ?? ''),
    openingHours: String(data.openingHours ?? ''),
    imageUrl: String(data.imageUrl ?? ''),
    markerIcon: typeof data.markerIcon === 'string' ? data.markerIcon : '',
    markerColor: typeof data.markerColor === 'string' ? data.markerColor : '',
    rating,
    ratingCount: Math.max(0, Number(data.ratingCount ?? 0)),
    isFeatured: Boolean(data.isFeatured ?? false),
    isPublished: Boolean(data.isPublished),
    createdBy: String(data.createdBy ?? ''),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

export async function fetchCategories(): Promise<Category[]> {
  try {
    const q = query(collection(db, 'categories'), orderBy('name', 'asc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const slug = String(data.slug ?? '');
      const name = String(data.name ?? '');
      return {
        id: d.id,
        name,
        slug,
        icon: (data.icon as CategoryIconKey) || inferIconFromSlug(slug, name),
        description: String(data.description ?? ''),
        color: String(data.color ?? '#3978B8'),
        createdAt: toDate(data.createdAt),
        updatedAt: toDate(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'categories');
  }
}

export async function fetchLocations(options?: {
  includeDrafts?: boolean;
  maxResults?: number;
}): Promise<PlaceLocation[]> {
  const includeDrafts = options?.includeDrafts ?? false;
  const maxResults = options?.maxResults ?? 200;
  try {
    const q = includeDrafts
      ? query(collection(db, 'locations'), orderBy('createdAt', 'desc'), limit(maxResults))
      : query(collection(db, 'locations'), where('isPublished', '==', true), limit(maxResults));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => mapLocationDoc(d.id, d.data()));
    list.sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'locations');
  }
}

export async function fetchLocationById(id: string): Promise<PlaceLocation | null> {
  if (!isValidDocId(id)) return null;
  try {
    const snap = await getDoc(doc(db, 'locations', id));
    if (!snap.exists()) return null;
    return mapLocationDoc(snap.id, snap.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `locations/${id}`);
  }
}

export async function fetchLocationBySlug(slug: string): Promise<PlaceLocation | null> {
  try {
    const q = query(
      collection(db, 'locations'),
      where('slug', '==', slug),
      where('isPublished', '==', true),
      limit(1),
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const d = snap.docs[0];
    return mapLocationDoc(d.id, d.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'locations');
  }
}

export async function fetchCandidates(): Promise<LocationCandidate[]> {
  try {
    const q = query(collection(db, 'candidates'), orderBy('name', 'asc'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: String(data.name ?? ''),
        suggestedCategory: String(data.suggestedCategory ?? 'Lainnya'),
        region: String(data.region ?? 'Kecamatan Jepara'),
        notes: String(data.notes ?? ''),
        status: data.status === 'mapped' ? 'mapped' : 'unmapped',
        mappedLocationId: String(data.mappedLocationId ?? ''),
        createdAt: toDate(data.createdAt),
        updatedAt: toDate(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'candidates');
  }
}

export async function fetchSettings(): Promise<AppSettings> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'app'));
    if (!snap.exists()) {
      return { ...DEFAULT_APP_SETTINGS, updatedAt: null };
    }
    const data = snap.data();
    return {
      regionName: String(data.regionName ?? DEFAULT_APP_SETTINGS.regionName),
      defaultLatitude: Number(data.defaultLatitude ?? DEFAULT_APP_SETTINGS.defaultLatitude),
      defaultLongitude: Number(data.defaultLongitude ?? DEFAULT_APP_SETTINGS.defaultLongitude),
      defaultZoom: Number(data.defaultZoom ?? DEFAULT_APP_SETTINGS.defaultZoom),
      researchNote: String(data.researchNote ?? DEFAULT_APP_SETTINGS.researchNote),
      developerName: String(data.developerName ?? DEFAULT_APP_SETTINGS.developerName),
      institution: String(data.institution ?? DEFAULT_APP_SETTINGS.institution),
      updatedAt: toDate(data.updatedAt),
    };
  } catch {
    return { ...DEFAULT_APP_SETTINGS, updatedAt: null };
  }
}

export async function saveSettings(
  input: Omit<AppSettings, 'updatedAt'>,
  actor: { uid: string; name: string },
): Promise<void> {
  try {
    await setDoc(doc(db, 'settings', 'app'), {
      regionName: input.regionName.trim().slice(0, 120),
      defaultLatitude: Number(input.defaultLatitude),
      defaultLongitude: Number(input.defaultLongitude),
      defaultZoom: Number(input.defaultZoom),
      researchNote: input.researchNote.trim().slice(0, 600),
      developerName: input.developerName.trim().slice(0, 120),
      institution: input.institution.trim().slice(0, 160),
      updatedAt: serverTimestamp(),
    });
    await logActivity({
      action: 'update',
      entityType: 'settings',
      entityName: 'Pengaturan SIG Jepara',
      actorUid: actor.uid,
      actorName: actor.name,
      summary: `Memperbarui titik pusat peta (${input.defaultLatitude.toFixed(4)}, ${input.defaultLongitude.toFixed(4)})`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/app');
  }
}

export async function fetchActivityLogs(maxResults = 15): Promise<ActivityLog[]> {
  try {
    const q = query(collection(db, 'activity_logs'), orderBy('createdAt', 'desc'), limit(maxResults));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        action: (data.action as ActivityLog['action']) ?? 'update',
        entityType: (data.entityType as ActivityLog['entityType']) ?? 'location',
        entityName: String(data.entityName ?? ''),
        actorUid: String(data.actorUid ?? ''),
        actorName: String(data.actorName ?? ''),
        summary: String(data.summary ?? ''),
        createdAt: toDate(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'activity_logs');
  }
}

async function logActivity(entry: Omit<ActivityLog, 'id' | 'createdAt'>): Promise<void> {
  try {
    const logId = generateId('log', entry.entityName);
    await setDoc(doc(db, 'activity_logs', logId), {
      action: entry.action,
      entityType: entry.entityType,
      entityName: entry.entityName.slice(0, 160),
      actorUid: entry.actorUid,
      actorName: entry.actorName.slice(0, 120),
      summary: entry.summary.slice(0, 300),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Log aktivitas gagal dicatat:', error);
  }
}

export async function uploadLocationImage(file: File): Promise<string> {
  const maxBytes = 5 * 1024 * 1024;
  if (file.size > maxBytes) throw new Error('Ukuran foto maksimal 5 MB.');
  const allowed = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowed.includes(file.type)) throw new Error('Format foto harus JPG, PNG, atau WebP.');
  const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
  const fileName = `locations/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const storageRef = ref(storage, fileName);
  await uploadBytes(storageRef, file, { contentType: file.type });
  return getDownloadURL(storageRef);
}

export async function createLocation(
  input: LocationFormInput,
  categoryName: string,
  actor: { uid: string; name: string },
): Promise<string> {
  const check = validateCoordinates(input.latitude, input.longitude);
  if (!check.valid || input.latitude === null || input.longitude === null) {
    throw new Error(check.error || 'Koordinat lokasi tidak valid.');
  }
  const id = generateId('loc', input.name);
  const uniqueSlug = `${slugify(input.name) || 'tempat'}-${id.slice(-5)}`.slice(0, 140);

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'locations', id), {
      name: input.name.trim().slice(0, 120),
      slug: uniqueSlug,
      categoryId: input.categoryId,
      categoryName: categoryName.trim().slice(0, 60),
      region: input.region.trim().slice(0, 80) || 'Kecamatan Jepara',
      address: input.address.trim().slice(0, 300),
      description: input.description.trim().slice(0, 2000),
      latitude: Number(input.latitude.toFixed(6)),
      longitude: Number(input.longitude.toFixed(6)),
      phone: input.phone.trim().slice(0, 40),
      website: input.website.trim().slice(0, 400),
      openingHours: input.openingHours.trim().slice(0, 120),
      imageUrl: input.imageUrl.trim().slice(0, 1200),
      markerIcon: (input.markerIcon ?? '').trim().slice(0, 40),
      markerColor: /^#[0-9a-fA-F]{6}$/.test(input.markerColor ?? '') ? input.markerColor : '',
      rating: input.rating !== null && input.rating >= 1 && input.rating <= 5 ? Number(input.rating.toFixed(1)) : null,
      ratingCount: Math.max(0, Math.floor(input.ratingCount || 0)),
      isFeatured: Boolean(input.isFeatured),
      isPublished: Boolean(input.isPublished),
      createdBy: actor.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (input.candidateId && isValidDocId(input.candidateId)) {
      batch.update(doc(db, 'candidates', input.candidateId), {
        status: 'mapped',
        mappedLocationId: id,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    await logActivity({
      action: input.candidateId ? 'verify' : 'create',
      entityType: 'location',
      entityName: input.name.trim(),
      actorUid: actor.uid,
      actorName: actor.name,
      summary: input.candidateId
        ? `Memverifikasi kandidat "${input.name.trim()}" (${categoryName})`
        : `Menambahkan lokasi "${input.name.trim()}" (${categoryName})`,
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `locations/${id}`);
  }
}

export async function updateLocation(
  id: string,
  input: LocationFormInput,
  categoryName: string,
  actor: { uid: string; name: string },
): Promise<void> {
  if (!isValidDocId(id)) throw new Error('ID lokasi tidak valid.');
  const check = validateCoordinates(input.latitude, input.longitude);
  if (!check.valid || input.latitude === null || input.longitude === null) {
    throw new Error(check.error || 'Koordinat lokasi tidak valid.');
  }

  try {
    await updateDoc(doc(db, 'locations', id), {
      name: input.name.trim().slice(0, 120),
      slug: `${slugify(input.name) || 'tempat'}-${id.slice(-5)}`.slice(0, 140),
      categoryId: input.categoryId,
      categoryName: categoryName.trim().slice(0, 60),
      region: input.region.trim().slice(0, 80) || 'Kecamatan Jepara',
      address: input.address.trim().slice(0, 300),
      description: input.description.trim().slice(0, 2000),
      latitude: Number(input.latitude.toFixed(6)),
      longitude: Number(input.longitude.toFixed(6)),
      phone: input.phone.trim().slice(0, 40),
      website: input.website.trim().slice(0, 400),
      openingHours: input.openingHours.trim().slice(0, 120),
      imageUrl: input.imageUrl.trim().slice(0, 1200),
      markerIcon: (input.markerIcon ?? '').trim().slice(0, 40),
      markerColor: /^#[0-9a-fA-F]{6}$/.test(input.markerColor ?? '') ? input.markerColor : '',
      rating: input.rating !== null && input.rating >= 1 && input.rating <= 5 ? Number(input.rating.toFixed(1)) : null,
      ratingCount: Math.max(0, Math.floor(input.ratingCount || 0)),
      isFeatured: Boolean(input.isFeatured),
      isPublished: Boolean(input.isPublished),
      updatedAt: serverTimestamp(),
    });
    await logActivity({
      action: 'update',
      entityType: 'location',
      entityName: input.name.trim(),
      actorUid: actor.uid,
      actorName: actor.name,
      summary: `Memperbarui lokasi "${input.name.trim()}" (${categoryName})`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `locations/${id}`);
  }
}

export async function toggleLocationPublish(
  location: PlaceLocation,
  actor: { uid: string; name: string },
): Promise<void> {
  const nextStatus = !location.isPublished;
  try {
    await updateDoc(doc(db, 'locations', location.id), {
      isPublished: nextStatus,
      updatedAt: serverTimestamp(),
    });
    await logActivity({
      action: 'update',
      entityType: 'location',
      entityName: location.name,
      actorUid: actor.uid,
      actorName: actor.name,
      summary: nextStatus
        ? `Mempublikasikan "${location.name}" ke peta publik`
        : `Mengubah "${location.name}" menjadi draft`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `locations/${location.id}`);
  }
}

export async function deleteLocation(
  location: PlaceLocation,
  actor: { uid: string; name: string },
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'locations', location.id));
    await logActivity({
      action: 'delete',
      entityType: 'location',
      entityName: location.name,
      actorUid: actor.uid,
      actorName: actor.name,
      summary: `Menghapus lokasi "${location.name}"`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `locations/${location.id}`);
  }
}

export async function saveCategory(
  input: { id?: string; name: string; icon: CategoryIconKey; description: string; color: string },
  actor: { uid: string; name: string },
): Promise<string> {
  const slug = slugify(input.name);
  if (!slug || input.name.trim().length < 2) {
    throw new Error('Nama kategori minimal 2 karakter.');
  }
  const color = /^#[0-9a-fA-F]{6}$/.test(input.color) ? input.color : '#3978B8';
  const id = input.id && isValidDocId(input.id) ? input.id : generateId('cat', input.name);

  try {
    if (input.id) {
      await updateDoc(doc(db, 'categories', id), {
        name: input.name.trim().slice(0, 60),
        slug: slug.slice(0, 80),
        icon: input.icon || 'map-pin',
        description: input.description.trim().slice(0, 300),
        color,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'categories', id), {
        name: input.name.trim().slice(0, 60),
        slug: slug.slice(0, 80),
        icon: input.icon || 'map-pin',
        description: input.description.trim().slice(0, 300),
        color,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await logActivity({
      action: input.id ? 'update' : 'create',
      entityType: 'category',
      entityName: input.name.trim(),
      actorUid: actor.uid,
      actorName: actor.name,
      summary: input.id
        ? `Memperbarui kategori "${input.name.trim()}"`
        : `Menambahkan kategori "${input.name.trim()}"`,
    });
    return id;
  } catch (error) {
    handleFirestoreError(
      error,
      input.id ? OperationType.UPDATE : OperationType.CREATE,
      `categories/${id}`,
    );
  }
}

export async function deleteCategory(
  category: Category,
  actor: { uid: string; name: string },
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'categories', category.id));
    await logActivity({
      action: 'delete',
      entityType: 'category',
      entityName: category.name,
      actorUid: actor.uid,
      actorName: actor.name,
      summary: `Menghapus kategori "${category.name}"`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `categories/${category.id}`);
  }
}

export async function createCandidate(
  input: { name: string; suggestedCategory: string; region: string; notes: string },
  actor: { uid: string; name: string },
): Promise<string> {
  const id = generateId('cand', input.name);
  try {
    await setDoc(doc(db, 'candidates', id), {
      name: input.name.trim().slice(0, 120),
      suggestedCategory: input.suggestedCategory.trim().slice(0, 60) || 'Lainnya',
      region: input.region.trim().slice(0, 80) || 'Kecamatan Jepara',
      notes: input.notes.trim().slice(0, 400),
      status: 'unmapped',
      mappedLocationId: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logActivity({
      action: 'create',
      entityType: 'candidate',
      entityName: input.name.trim(),
      actorUid: actor.uid,
      actorName: actor.name,
      summary: `Menambahkan kandidat belum dipetakan "${input.name.trim()}"`,
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `candidates/${id}`);
  }
}

export async function deleteCandidate(
  candidate: LocationCandidate,
  actor: { uid: string; name: string },
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'candidates', candidate.id));
    await logActivity({
      action: 'delete',
      entityType: 'candidate',
      entityName: candidate.name,
      actorUid: actor.uid,
      actorName: actor.name,
      summary: `Menghapus kandidat "${candidate.name}"`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `candidates/${candidate.id}`);
  }
}

// FAVORITES
export async function fetchUserFavorites(userId: string): Promise<FavoriteRecord[]> {
  if (!userId) return [];
  try {
    const q = query(collection(db, 'favorites'), where('userId', '==', userId), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        userId: String(data.userId ?? ''),
        locationId: String(data.locationId ?? ''),
        locationName: String(data.locationName ?? ''),
        locationSlug: String(data.locationSlug ?? ''),
        categoryName: String(data.categoryName ?? ''),
        imageUrl: String(data.imageUrl ?? ''),
        address: String(data.address ?? ''),
        createdAt: toDate(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'favorites');
  }
}

export async function toggleFavorite(
  userId: string,
  location: PlaceLocation,
  currentlySaved: boolean,
): Promise<boolean> {
  const favId = `${userId}_${location.id}`.slice(0, 128);
  try {
    if (currentlySaved) {
      await deleteDoc(doc(db, 'favorites', favId));
      return false;
    }
    await setDoc(doc(db, 'favorites', favId), {
      userId,
      locationId: location.id,
      locationName: location.name.slice(0, 120),
      locationSlug: location.slug.slice(0, 140),
      categoryName: location.categoryName.slice(0, 60),
      imageUrl: location.imageUrl.slice(0, 1200),
      address: location.address.slice(0, 300),
      createdAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `favorites/${favId}`);
  }
}

// REVIEWS
export async function fetchLocationReviews(locationId: string): Promise<ReviewRecord[]> {
  if (!isValidDocId(locationId)) return [];
  try {
    const q = query(
      collection(db, 'reviews'),
      where('locationId', '==', locationId),
      where('status', '==', 'approved'),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: String(data.userId ?? ''),
          userName: String(data.userName ?? 'Pengguna'),
          locationId: String(data.locationId ?? ''),
          locationName: String(data.locationName ?? ''),
          rating: Number(data.rating ?? 0),
          comment: String(data.comment ?? ''),
          status: (data.status as ReviewRecord['status']) ?? 'approved',
          createdAt: toDate(data.createdAt),
          updatedAt: toDate(data.updatedAt),
        };
      })
      .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'reviews');
  }
}

export async function fetchAllReviews(maxResults = 100): Promise<ReviewRecord[]> {
  try {
    const q = query(collection(db, 'reviews'), orderBy('createdAt', 'desc'), limit(maxResults));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        userId: String(data.userId ?? ''),
        userName: String(data.userName ?? 'Pengguna'),
        locationId: String(data.locationId ?? ''),
        locationName: String(data.locationName ?? ''),
        rating: Number(data.rating ?? 0),
        comment: String(data.comment ?? ''),
        status: (data.status as ReviewRecord['status']) ?? 'pending',
        createdAt: toDate(data.createdAt),
        updatedAt: toDate(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'reviews');
  }
}

export async function submitReview(input: {
  userId: string;
  userName: string;
  locationId: string;
  locationName: string;
  rating: number;
  comment: string;
}): Promise<string> {
  const id = generateId('rev', input.locationName);
  const clampedRating = Math.min(5, Math.max(1, Math.round(input.rating)));
  try {
    await setDoc(doc(db, 'reviews', id), {
      userId: input.userId,
      userName: input.userName.trim().slice(0, 120) || 'Pengguna',
      locationId: input.locationId,
      locationName: input.locationName.trim().slice(0, 120),
      rating: clampedRating,
      comment: input.comment.trim().slice(0, 1000),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `reviews/${id}`);
  }
}

export async function moderateReview(
  review: ReviewRecord,
  status: 'approved' | 'rejected',
  actor: { uid: string; name: string },
): Promise<void> {
  try {
    await updateDoc(doc(db, 'reviews', review.id), {
      status,
      updatedAt: serverTimestamp(),
    });
    await logActivity({
      action: 'moderate',
      entityType: 'review',
      entityName: review.locationName,
      actorUid: actor.uid,
      actorName: actor.name,
      summary: `${status === 'approved' ? 'Menyetujui' : 'Menolak'} ulasan pada "${review.locationName}"`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reviews/${review.id}`);
  }
}

export async function deleteReview(
  reviewId: string,
  label: string,
  actor?: { uid: string; name: string },
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'reviews', reviewId));
    if (actor) {
      await logActivity({
        action: 'delete',
        entityType: 'review',
        entityName: label,
        actorUid: actor.uid,
        actorName: actor.name,
        summary: `Menghapus ulasan pada "${label}"`,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `reviews/${reviewId}`);
  }
}

// USERS
export async function fetchAllUsers(maxResults = 150): Promise<UserProfile[]> {
  try {
    const q = query(collection(db, 'users'), limit(maxResults));
    const snap = await getDocs(q);
    let adminIds = new Set<string>();
    try {
      const adminSnap = await getDocs(query(collection(db, 'admins'), limit(100)));
      adminIds = new Set(adminSnap.docs.map((d) => d.id));
    } catch {
      // Fallback safely if /admins read unavailable
    }

    const list: UserProfile[] = snap.docs.map((d) => {
      const data = d.data();
      const uid = String(data.uid ?? d.id);
      const email = typeof data.email === 'string' ? data.email : '';
      const isRoleAdmin =
        data.role === 'admin' || adminIds.has(uid) || email === ADMIN_BOOTSTRAP_EMAIL;
      const rawProvider = String(data.provider ?? 'unknown');
      const provider: UserProfile['provider'] =
        rawProvider === 'google' || rawProvider === 'password' || rawProvider === 'both'
          ? rawProvider
          : 'unknown';
      const rawStatus = String(data.status ?? 'active');
      const status: UserProfile['status'] =
        rawStatus === 'banned' ? 'banned' : rawStatus === 'suspended' ? 'suspended' : 'active';

      return {
        uid,
        fullName: String(data.fullName ?? 'Pengguna'),
        email,
        role: isRoleAdmin ? 'admin' : 'user',
        photoUrl: typeof data.photoUrl === 'string' ? data.photoUrl : undefined,
        provider,
        emailVerified: typeof data.emailVerified === 'boolean' ? data.emailVerified : undefined,
        status,
        suspendedReason: typeof data.suspendedReason === 'string' ? data.suspendedReason : '',
        suspendedUntil: typeof data.suspendedUntil === 'string' ? data.suspendedUntil : '',
        lastLoginAt: toDate(data.lastLoginAt),
        createdAt: toDate(data.createdAt),
        updatedAt: toDate(data.updatedAt),
      };
    });

    list.sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function updateUserFullName(uid: string, fullName: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      fullName: fullName.trim().slice(0, 120),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function uploadUserAvatar(uid: string, file: File): Promise<string> {
  const maxBytes = 2 * 1024 * 1024;
  if (file.size > maxBytes) throw new Error('Ukuran foto profil maksimal 2 MB.');
  const allowed = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowed.includes(file.type)) throw new Error('Format foto harus JPG, PNG, atau WebP.');
  const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
  const fileName = `avatars/${uid}-${Date.now()}.${ext}`;
  const storageRef = ref(storage, fileName);
  await uploadBytes(storageRef, file, { contentType: file.type });
  return getDownloadURL(storageRef);
}

export async function updateUserRole(
  targetUser: UserProfile,
  nextRole: 'user' | 'admin',
  actor: { uid: string; name: string },
): Promise<void> {
  if (!isValidDocId(targetUser.uid)) throw new Error('UID pengguna tidak valid.');
  if (targetUser.uid === actor.uid) {
    throw new Error('Anda tidak dapat mengubah peran akun Anda sendiri.');
  }
  if (targetUser.email === ADMIN_BOOTSTRAP_EMAIL) {
    throw new Error('Peran Administrator Utama tidak dapat diubah.');
  }
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', targetUser.uid), {
      role: nextRole,
      updatedAt: serverTimestamp(),
    });
    const adminRef = doc(db, 'admins', targetUser.uid);
    if (nextRole === 'admin') {
      batch.set(adminRef, {
        uid: targetUser.uid,
        role: 'admin',
        grantedBy: actor.uid,
        createdAt: serverTimestamp(),
      });
    } else {
      batch.delete(adminRef);
    }
    await batch.commit();
    await logActivity({
      action: 'update',
      entityType: 'user',
      entityName: targetUser.fullName || targetUser.email || targetUser.uid,
      actorUid: actor.uid,
      actorName: actor.name,
      summary: `Mengubah peran "${targetUser.fullName}" menjadi ${
        nextRole === 'admin' ? 'Administrator' : 'Pengguna Biasa'
      }`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${targetUser.uid}`);
  }
}

export async function updateUserAccountStatus(
  targetUser: UserProfile,
  payload: {
    status: 'active' | 'suspended' | 'banned';
    reason?: string;
    until?: string;
  },
  actor: { uid: string; name: string },
): Promise<void> {
  if (!isValidDocId(targetUser.uid)) throw new Error('UID pengguna tidak valid.');
  if (targetUser.uid === actor.uid) {
    throw new Error('Anda tidak dapat menonaktifkan akun Anda sendiri.');
  }
  if (targetUser.email === ADMIN_BOOTSTRAP_EMAIL) {
    throw new Error('Akun Administrator Utama tidak dapat dinonaktifkan.');
  }
  const cleanReason =
    payload.status === 'active' ? '' : (payload.reason || '').trim().slice(0, 300);
  const cleanUntil =
    payload.status === 'suspended' ? (payload.until || '').trim().slice(0, 40) : '';
  try {
    await updateDoc(doc(db, 'users', targetUser.uid), {
      status: payload.status,
      suspendedReason: cleanReason,
      suspendedUntil: cleanUntil,
      updatedAt: serverTimestamp(),
    });
    const statusLabel =
      payload.status === 'active'
        ? 'Mengaktifkan kembali'
        : payload.status === 'suspended'
          ? `Menonaktifkan sementara${cleanUntil ? ` hingga ${cleanUntil}` : ''}`
          : 'Menonaktifkan permanen';
    await logActivity({
      action: 'moderate',
      entityType: 'user',
      entityName: targetUser.fullName || targetUser.email || targetUser.uid,
      actorUid: actor.uid,
      actorName: actor.name,
      summary: `${statusLabel} akun "${targetUser.fullName}"${cleanReason ? ` (${cleanReason})` : ''}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${targetUser.uid}`);
  }
}


export async function importCsvRows(
  rows: CsvImportRow[],
  categories: Category[],
  actor: { uid: string; name: string },
): Promise<{ importedLocations: number; importedCandidates: number }> {
  const validRows = rows.filter((r) => r.errors.length === 0);
  if (validRows.length === 0) throw new Error('Tidak ada baris valid untuk diimpor.');

  const findCategory = (name: string) => {
    const lower = name.toLowerCase().trim();
    return (
      categories.find((c) => c.name.toLowerCase() === lower || c.slug === lower) ||
      categories.find((c) => c.slug === 'lainnya') ||
      categories[0]
    );
  };

  let importedLocations = 0;
  let importedCandidates = 0;
  const batch = writeBatch(db);

  for (const row of validRows.slice(0, 100)) {
    if (row.target === 'location' && row.latitude !== null && row.longitude !== null) {
      const cat = findCategory(row.categoryName);
      if (!cat) continue;
      const id = generateId('loc', row.name);
      batch.set(doc(db, 'locations', id), {
        name: row.name.slice(0, 120),
        slug: `${slugify(row.name) || 'tempat'}-${id.slice(-5)}`.slice(0, 140),
        categoryId: cat.id,
        categoryName: cat.name,
        region: row.region.slice(0, 80) || 'Kecamatan Jepara',
        address: row.address.slice(0, 300),
        description: row.description.slice(0, 2000),
        latitude: Number(row.latitude.toFixed(6)),
        longitude: Number(row.longitude.toFixed(6)),
        phone: row.phone.slice(0, 40),
        website: row.website.slice(0, 400),
        openingHours: row.openingHours.slice(0, 120),
        imageUrl: row.imageUrl.slice(0, 1200),
        markerIcon: (row.markerIcon || '').slice(0, 40),
        markerColor: /^#[0-9a-fA-F]{6}$/.test(row.markerColor || '') ? row.markerColor : '',
        rating: null,
        ratingCount: 0,
        isFeatured: false,
        isPublished: row.isPublished,
        createdBy: actor.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      importedLocations += 1;
    } else {
      const id = generateId('cand', row.name);
      batch.set(doc(db, 'candidates', id), {
        name: row.name.slice(0, 120),
        suggestedCategory: row.categoryName.slice(0, 60) || 'Lainnya',
        region: row.region.slice(0, 80) || 'Kecamatan Jepara',
        notes: (row.address || row.description || 'Diimpor dari CSV tanpa koordinat.').slice(0, 400),
        status: 'unmapped',
        mappedLocationId: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      importedCandidates += 1;
    }
  }

  try {
    await batch.commit();
    await logActivity({
      action: 'import',
      entityType: 'location',
      entityName: 'Import CSV',
      actorUid: actor.uid,
      actorName: actor.name,
      summary: `Mengimpor ${importedLocations} lokasi terpetakan dan ${importedCandidates} kandidat belum dipetakan.`,
    });
    return { importedLocations, importedCandidates };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'locations/candidates-csv-import');
  }
}

export async function seedInitialDatabase(actor: {
  uid: string;
  name: string;
}): Promise<{ categoriesCount: number; candidatesCount: number }> {
  try {
    const existingCats = await getDocs(query(collection(db, 'categories'), limit(50)));
    const existingCatIds = new Set(existingCats.docs.map((d) => d.id));
    const existingCands = await getDocs(query(collection(db, 'candidates'), limit(100)));
    const existingCandIds = new Set(existingCands.docs.map((d) => d.id));

    const batch = writeBatch(db);
    let categoriesCount = 0;
    let candidatesCount = 0;

    for (const cat of INITIAL_CATEGORIES) {
      if (!existingCatIds.has(cat.id)) {
        batch.set(doc(db, 'categories', cat.id), {
          name: cat.name,
          slug: cat.slug,
          icon: cat.icon,
          description: cat.description,
          color: cat.color,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        categoriesCount += 1;
      }
    }

    for (const cand of INITIAL_CANDIDATES) {
      if (!existingCandIds.has(cand.id)) {
        batch.set(doc(db, 'candidates', cand.id), {
          name: cand.name,
          suggestedCategory: cand.suggestedCategory,
          region: cand.region,
          notes: cand.notes,
          status: 'unmapped',
          mappedLocationId: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        candidatesCount += 1;
      }
    }

    const settingsSnap = await getDoc(doc(db, 'settings', 'app'));
    if (!settingsSnap.exists()) {
      batch.set(doc(db, 'settings', 'app'), {
        ...DEFAULT_APP_SETTINGS,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    await logActivity({
      action: 'seed',
      entityType: 'category',
      entityName: 'Inisialisasi SIG Jepara',
      actorUid: actor.uid,
      actorName: actor.name,
      summary: `Memuat ${categoriesCount} kategori utama dan ${candidatesCount} kandidat awal Kabupaten Jepara.`,
    });
    return { categoriesCount, candidatesCount };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seed');
  }
}
