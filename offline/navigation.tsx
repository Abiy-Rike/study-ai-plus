import React from "react";

export function currentRoute() {
  return new URL(location.hash.slice(1) || "/dashboard", "https://offline.invalid");
}
export function useSearchParams() { return currentRoute().searchParams; }
const router = { push: (href: string) => { location.hash = href; } };
export function useRouter() { return router; }
export default function Link({ href, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  return <a {...props} href={"#" + href} />;
}
