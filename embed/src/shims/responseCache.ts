// Replacement for upstream lib/hooks/useResponseCache.tsx, which keeps an encrypted copy of
// in-progress answers in the browser so a public form survives a reload (and does so with
// top-level await, which a single-file bundle cannot contain). Answers live in the
// bound column instead, so nothing is cached.
export type EncryptedCache = {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  removeItem: (key: string) => Promise<void>;
  clearCache: () => Promise<void>;
};

export const encryptedCache: EncryptedCache = {
  getItem: async () => null,
  setItem: async () => undefined,
  removeItem: async () => undefined,
  clearCache: async () => undefined,
};

export const saveSessionProgress = async (_progress: unknown) => false;
export const restoreSessionProgress = async () => undefined;
export const removeProgressStorage = async () => undefined;

export const useResponsesCache = () => ({
  cachedSession: undefined,
  saveSessionFromContext: async () => false,
});
