import React from "react";
import { navigate } from "./next-navigation";

type LinkProps = Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
  href: string | { pathname?: string };
  prefetch?: boolean;
  replace?: boolean;
  scroll?: boolean;
  legacyBehavior?: boolean;
  passHref?: boolean;
};

const isInternal = (href: string) => href.startsWith("/") && !href.startsWith("//");

const Link = React.forwardRef<HTMLAnchorElement, LinkProps>(function Link(
  { href, prefetch, replace, scroll, legacyBehavior, passHref, onClick, children, ...rest },
  ref
) {
  const target = typeof href === "string" ? href : (href.pathname ?? "");
  return (
    <a
      ref={ref}
      href={target}
      {...rest}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented) return;
        // Internal routes never leave the control; they would 404 on the host application.
        if (isInternal(target)) {
          event.preventDefault();
          navigate(target);
        }
      }}
    >
      {children}
    </a>
  );
});

export default Link;
