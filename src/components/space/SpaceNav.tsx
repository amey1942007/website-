"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";

export type Crumb = { label: string; href?: string; onClick?: () => void };

function Arrow({ dir }: { dir: "left" | "right" }) {
  const d = dir === "left" ? "M8 1 L3 6 L8 11 M3 6 H11" : "M4 1 L9 6 L4 11 M1 6 H9";
  return (
    <svg className="px-arrow" viewBox="0 0 12 12" aria-hidden>
      <path d={d} />
    </svg>
  );
}

function CrumbLink({ crumb, className, children }: { crumb: Crumb; className?: string; children: React.ReactNode }) {
  if (crumb.onClick) {
    return (
      <button type="button" className={className} onClick={crumb.onClick}>
        {children}
      </button>
    );
  }
  return (
    <Link href={crumb.href ?? "/home"} className={className}>
      {children}
    </Link>
  );
}

/**
 * One top bar for every signed-in screen: Back to the parent, where you are, and Sign out.
 * The last crumb is the current page.
 */
export function SpaceNav({ crumbs, floating = false }: { crumbs: Crumb[]; floating?: boolean }) {
  const router = useRouter();
  const { logout } = useAuth();
  const parent = crumbs.length > 1 ? crumbs[crumbs.length - 2] : null;
  return (
    <nav className={floating ? "px-nav is-floating" : "px-nav"} aria-label="Site">
      {parent ? (
        <CrumbLink crumb={parent} className="px-nav-back">
          <Arrow dir="left" />
          <span>Back</span>
        </CrumbLink>
      ) : null}
      <ol className="px-crumbs" aria-label="You are here">
        {crumbs.map((crumb, index) => {
          const last = index === crumbs.length - 1;
          return (
            <li key={crumb.label}>
              {last ? (
                <span aria-current="page">{crumb.label}</span>
              ) : (
                <CrumbLink crumb={crumb}>{crumb.label}</CrumbLink>
              )}
            </li>
          );
        })}
      </ol>
      <button
        type="button"
        className="px-nav-out"
        onClick={async () => {
          await logout();
          router.push("/");
        }}
      >
        <span>Sign out</span>
        <Arrow dir="right" />
      </button>
    </nav>
  );
}
