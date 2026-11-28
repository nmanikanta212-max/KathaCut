import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import {
  deleteBrandPreset,
  deleteCloudProject,
  ensureUserProfile,
  saveBrandPreset,
  subscribeBrandPresets,
  subscribeCloudProjects,
  subscribeUserProfile,
  updateCloudProjectMeta,
  updateUserProfile,
  upsertCloudProject,
  type BrandPresetDoc,
  type CloudProjectDoc,
  type UserProfileDoc,
} from '../lib/cloudStore';
import type { ProjectRecord } from '../types';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  authBusy: boolean;
  authError: string | null;
  profile: UserProfileDoc | null;
  presets: BrandPresetDoc[];
  cloudProjects: CloudProjectDoc[];
  signInWithGoogle: () => Promise<boolean>;
  signOutUser: () => Promise<void>;
  saveProfile: (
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
  ) => Promise<void>;
  createPreset: (
    input: Omit<BrandPresetDoc, 'presetId' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<string | null>;
  removePreset: (presetId: string) => Promise<void>;
  syncProjectToCloud: (project: ProjectRecord) => Promise<void>;
  toggleFavoriteProject: (project: ProjectRecord, nextFav: boolean) => Promise<void>;
  renameCloudProject: (projectId: string, title: string) => Promise<void>;
  removeCloudProject: (projectId: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfileDoc | null>(null);
  const [presets, setPresets] = useState<BrandPresetDoc[]>([]);
  const [cloudProjects, setCloudProjects] = useState<CloudProjectDoc[]>([]);

  useEffect(() => {
    let unsubProfile: (() => void) | null = null;
    let unsubPresets: (() => void) | null = null;
    let unsubProjects: (() => void) | null = null;

    const cleanupSubs = () => {
      if (unsubProfile) unsubProfile();
      if (unsubPresets) unsubPresets();
      if (unsubProjects) unsubProjects();
      unsubProfile = null;
      unsubPresets = null;
      unsubProjects = null;
    };

    const unsubAuth = onAuthStateChanged(auth, async (nextUser) => {
      cleanupSubs();
      setUser(nextUser);
      setAuthError(null);

      if (!nextUser) {
        setProfile(null);
        setPresets([]);
        setCloudProjects([]);
        setAuthReady(true);
        return;
      }

      try {
        const ensured = await ensureUserProfile(nextUser);
        setProfile(ensured);
        unsubProfile = subscribeUserProfile(nextUser.uid, setProfile);
        unsubPresets = subscribeBrandPresets(nextUser.uid, setPresets);
        unsubProjects = subscribeCloudProjects(nextUser.uid, setCloudProjects);
      } catch (err) {
        setAuthError(
          err instanceof Error
            ? err.message
            : 'Could not sync your creator workspace.'
        );
      } finally {
        setAuthReady(true);
      }
    });

    return () => {
      cleanupSubs();
      unsubAuth();
    };
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      return true;
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code !== 'auth/popup-closed-by-user') {
        setAuthError(
          err instanceof Error ? err.message : 'Google sign-in could not complete.'
        );
      }
      return false;
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthBusy(true);
    try {
      await signOut(auth);
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const saveProfile = useCallback(
    async (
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
    ) => {
      if (!user) return;
      await updateUserProfile(user.uid, patch);
    },
    [user]
  );

  const createPreset = useCallback(
    async (
      input: Omit<BrandPresetDoc, 'presetId' | 'ownerId' | 'createdAt' | 'updatedAt'>
    ) => {
      if (!user) return null;
      return saveBrandPreset(user.uid, input);
    },
    [user]
  );

  const removePreset = useCallback(
    async (presetId: string) => {
      if (!user) return;
      await deleteBrandPreset(user.uid, presetId);
    },
    [user]
  );

  const syncProjectToCloud = useCallback(
    async (project: ProjectRecord) => {
      if (!user) return;
      await upsertCloudProject(user.uid, project);
    },
    [user]
  );

  const toggleFavoriteProject = useCallback(
    async (project: ProjectRecord, nextFav: boolean) => {
      if (!user) return;
      const exists = cloudProjects.some((c) => c.projectId === project.id);
      if (!exists) {
        await upsertCloudProject(user.uid, project);
      }
      await updateCloudProjectMeta(user.uid, project.id, { isFavorite: nextFav });
    },
    [user, cloudProjects]
  );

  const renameCloudProject = useCallback(
    async (projectId: string, title: string) => {
      if (!user) return;
      const exists = cloudProjects.some((c) => c.projectId === projectId);
      if (!exists) return;
      await updateCloudProjectMeta(user.uid, projectId, { title });
    },
    [user, cloudProjects]
  );

  const removeCloudProject = useCallback(
    async (projectId: string) => {
      if (!user) return;
      const exists = cloudProjects.some((c) => c.projectId === projectId);
      if (!exists) return;
      await deleteCloudProject(user.uid, projectId);
    },
    [user, cloudProjects]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      authReady,
      authBusy,
      authError,
      profile,
      presets,
      cloudProjects,
      signInWithGoogle,
      signOutUser,
      saveProfile,
      createPreset,
      removePreset,
      syncProjectToCloud,
      toggleFavoriteProject,
      renameCloudProject,
      removeCloudProject,
    }),
    [
      user,
      authReady,
      authBusy,
      authError,
      profile,
      presets,
      cloudProjects,
      signInWithGoogle,
      signOutUser,
      saveProfile,
      createPreset,
      removePreset,
      syncProjectToCloud,
      toggleFavoriteProject,
      renameCloudProject,
      removeCloudProject,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
