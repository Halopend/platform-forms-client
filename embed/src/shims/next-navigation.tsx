// In-memory replacement for next/navigation. The builder's screens are selected from this
// pathname by gcforms/App.tsx; nothing here touches the host page's URL.
import { useMemo, useSyncExternalStore } from "react";

type Location = { pathname: string; search: string };

let location: Location = { pathname: "/en/form-builder/embed/edit", search: "" };
const listeners = new Set<() => void>();

const parse = (href: string): Location => {
  const [path, search = ""] = href.split("#")[0].split("?");
  return { pathname: path || "/", search };
};

export const navigate = (href: string) => {
  const next = parse(href);
  if (next.pathname === location.pathname && next.search === location.search) return;
  location = next;
  listeners.forEach((listener) => listener());
};

export const getPathname = () => location.pathname;

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const useLocation = () => useSyncExternalStore(subscribe, () => location);

const router = {
  push: (href: string) => navigate(href),
  replace: (href: string) => navigate(href),
  prefetch: () => undefined,
  refresh: () => undefined,
  back: () => undefined,
  forward: () => undefined,
};

export const useRouter = () => router;

export const usePathname = () => useLocation().pathname;

export const useSearchParams = () => {
  const { search } = useLocation();
  return useMemo(() => new URLSearchParams(search), [search]);
};

export const useParams = () => {
  const { pathname } = useLocation();
  return useMemo(() => {
    const [locale = "en", , id = ""] = pathname.split("/").filter(Boolean);
    return { locale, id } as Record<string, string>;
  }, [pathname]);
};

export const useSelectedLayoutSegment = () => {
  const { pathname } = useLocation();
  return pathname.split("/").filter(Boolean)[3] ?? null;
};

export const redirect = (href: string) => navigate(href);
export const notFound = () => undefined;
