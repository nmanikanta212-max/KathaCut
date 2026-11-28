import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  AspectRatio,
  BgmMood,
  ColorGradePreset,
  PipelineStage,
  ProjectRecord,
  SubtitleLanguageMode,
  SubtitleStyle,
  VideoType,
  VisualStyle,
} from '../types';

export interface UserProfileDoc {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  channelName: string;
  defaultLanguage: string;
  defaultVoice: string;
  defaultAspectRatio: AspectRatio;
  defaultVisualStyle: VisualStyle;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface BrandPresetDoc {
  presetId: string;
  ownerId: string;
  name: string;
  videoType: VideoType;
  voice: string;
  aspectRatio: AspectRatio;
  visualStyle: VisualStyle;
  subtitleLanguage: SubtitleLanguageMode;
  subtitleStyle: SubtitleStyle;
  colorGrade: ColorGradePreset;
  bgmMood: BgmMood;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface CloudProjectDoc {
  projectId: string;
  ownerId: string;
  title: string;
  idea: string;
  videoType: VideoType;
  languageCode: string;
  languageName: string;
  voice: string;
  aspectRatio: AspectRatio;
  targetDurationMinutes: number;
  visualStyle: VisualStyle;
  stage: PipelineStage;
  totalDurationSec: number;
  isFavorite: boolean;
  tags: string[];
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

const SAFE_ID_RE = /^[a-zA-Z0-9_-]{3,128}$/;
const SAFE_VOICE_RE = /^[a-z]{2,3}-[A-Z]{2}-[A-Za-z0-9]+Neural$/;

function clampStr(value: string, max: number): string {
  return value.trim().slice(0, max);
}

function sanitizeVoice(voice: string): string {
  return SAFE_VOICE_RE.test(voice) ? voice : 'te-IN-MohanNeural';
}

export async function ensureUserProfile(user: User): Promise<UserProfileDoc> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfileDoc;
    }
    const payload = {
      uid: user.uid,
      displayName: clampStr(user.displayName || user.email?.split('@')[0] || 'Creator', 80),
      email: clampStr(user.email || 'creator@kathacut.app', 160),
      photoURL: clampStr(user.photoURL || '', 500),
      channelName: clampStr(`${user.displayName || 'Creator'} Studio`, 80),
      defaultLanguage: 'Telugu',
      defaultVoice: 'te-IN-MohanNeural',
      defaultAspectRatio: '16:9' as AspectRatio,
      defaultVisualStyle: 'cinematic' as VisualStyle,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    return {
      ...payload,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  patch: Partial<
    Pick<
      UserProfileDoc,
      | 'displayName'
      | 'channelName'
      | 'defaultLanguage'
      | 'defaultVoice'
      | 'defaultAspectRatio'
      | 'defaultVisualStyle'
    >
  >
): Promise<void> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  const updateBody: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (patch.displayName !== undefined) {
    updateBody.displayName = clampStr(patch.displayName || 'Creator', 80);
  }
  if (patch.channelName !== undefined) {
    updateBody.channelName = clampStr(patch.channelName, 80);
  }
  if (patch.defaultLanguage !== undefined) {
    updateBody.defaultLanguage = clampStr(patch.defaultLanguage || 'Telugu', 32);
  }
  if (patch.defaultVoice !== undefined) {
    updateBody.defaultVoice = sanitizeVoice(patch.defaultVoice);
  }
  if (patch.defaultAspectRatio !== undefined) {
    updateBody.defaultAspectRatio = patch.defaultAspectRatio;
  }
  if (patch.defaultVisualStyle !== undefined) {
    updateBody.defaultVisualStyle = patch.defaultVisualStyle;
  }

  try {
    await updateDoc(ref, updateBody);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeUserProfile(
  uid: string,
  onData: (profile: UserProfileDoc | null) => void
): Unsubscribe {
  const path = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      onData(snap.exists() ? (snap.data() as UserProfileDoc) : null);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

function getTimestampMs(ts?: Timestamp | string): number {
  if (!ts) return 0;
  if (typeof ts === 'string') return Date.parse(ts) || 0;
  return typeof ts.toMillis === 'function' ? ts.toMillis() : 0;
}

export function subscribeBrandPresets(
  uid: string,
  onData: (presets: BrandPresetDoc[]) => void
): Unsubscribe {
  const path = `users/${uid}/presets`;
  const q = query(
    collection(db, 'users', uid, 'presets'),
    where('ownerId', '==', uid)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => d.data() as BrandPresetDoc)
        .sort((a, b) => getTimestampMs(b.updatedAt) - getTimestampMs(a.updatedAt));
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function saveBrandPreset(
  uid: string,
  input: Omit<BrandPresetDoc, 'presetId' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const presetId = `preset_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const path = `users/${uid}/presets/${presetId}`;
  const payload = {
    presetId,
    ownerId: uid,
    name: clampStr(input.name || 'Custom Studio Preset', 60),
    videoType: input.videoType,
    voice: sanitizeVoice(input.voice),
    aspectRatio: input.aspectRatio,
    visualStyle: input.visualStyle,
    subtitleLanguage: input.subtitleLanguage,
    subtitleStyle: input.subtitleStyle,
    colorGrade: input.colorGrade,
    bgmMood: input.bgmMood,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'presets', presetId), payload);
    return presetId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteBrandPreset(uid: string, presetId: string): Promise<void> {
  if (!SAFE_ID_RE.test(presetId)) return;
  const path = `users/${uid}/presets/${presetId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'presets', presetId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeCloudProjects(
  uid: string,
  onData: (projects: CloudProjectDoc[]) => void
): Unsubscribe {
  const path = `users/${uid}/projects`;
  const q = query(
    collection(db, 'users', uid, 'projects'),
    where('ownerId', '==', uid)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => d.data() as CloudProjectDoc)
        .sort((a, b) => getTimestampMs(b.updatedAt) - getTimestampMs(a.updatedAt));
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function upsertCloudProject(
  uid: string,
  project: ProjectRecord
): Promise<void> {
  if (!SAFE_ID_RE.test(project.id)) return;
  const path = `users/${uid}/projects/${project.id}`;
  const ref = doc(db, 'users', uid, 'projects', project.id);
  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, {
        title: clampStr(project.title || 'Untitled Video', 140),
        stage: project.stage,
        totalDurationSec: Math.max(0, Math.min(14400, Number(project.totalDurationSec || 0))),
        updatedAt: serverTimestamp(),
      });
      return;
    }

    await setDoc(ref, {
      projectId: project.id,
      ownerId: uid,
      title: clampStr(project.title || 'Untitled Video', 140),
      idea: clampStr(project.idea || 'Video idea', 2000),
      videoType: project.videoType,
      languageCode: clampStr(project.languageCode || 'te-IN', 20),
      languageName: clampStr(project.languageName || 'Telugu', 60),
      voice: sanitizeVoice(project.voice),
      aspectRatio: project.aspectRatio,
      targetDurationMinutes: Math.max(1, Math.min(180, Math.round(project.targetDurationMinutes || 3))),
      visualStyle: project.visualStyle,
      stage: project.stage,
      totalDurationSec: Math.max(0, Math.min(14400, Number(project.totalDurationSec || 0))),
      isFavorite: false,
      tags: [clampStr(project.languageName || 'Telugu', 32)],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateCloudProjectMeta(
  uid: string,
  projectId: string,
  patch: Partial<{ title: string; isFavorite: boolean; tags: string[] }>
): Promise<void> {
  if (!SAFE_ID_RE.test(projectId)) return;
  const path = `users/${uid}/projects/${projectId}`;
  const ref = doc(db, 'users', uid, 'projects', projectId);
  const body: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (patch.title !== undefined) {
    body.title = clampStr(patch.title || 'Untitled Video', 140);
  }
  if (patch.isFavorite !== undefined) {
    body.isFavorite = Boolean(patch.isFavorite);
  }
  if (patch.tags !== undefined) {
    body.tags = patch.tags
      .map((t) => clampStr(t, 32))
      .filter(Boolean)
      .slice(0, 8);
  }

  try {
    await updateDoc(ref, body);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudProject(uid: string, projectId: string): Promise<void> {
  if (!SAFE_ID_RE.test(projectId)) return;
  const path = `users/${uid}/projects/${projectId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'projects', projectId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
