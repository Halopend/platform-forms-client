import React, { Suspense } from "react";

type Loader<P> = () => Promise<React.ComponentType<P> | { default: React.ComponentType<P> }>;

// The bundle is a single file, so "dynamic" imports resolve immediately.
export default function dynamic<P extends object>(
  loader: Loader<P>,
  options?: { loading?: () => React.ReactNode; ssr?: boolean }
) {
  const Lazy = React.lazy(async () => {
    const loaded = await loader();
    return { default: "default" in loaded ? loaded.default : loaded };
  });
  const Dynamic = (props: P) => (
    <Suspense fallback={options?.loading?.() ?? null}>
      <Lazy {...(props as P & React.JSX.IntrinsicAttributes)} />
    </Suspense>
  );
  return Dynamic;
}
