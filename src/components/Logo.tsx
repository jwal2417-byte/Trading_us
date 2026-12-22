import { useId } from "react";
import { cn } from "../utils/cn";

export const LOGO_R =
  "M150 112H292C354 112 396 153 396 208C396 255 367 288 324 300L404 400H326L258 308H218V400H150ZM218 172V248H284C309 248 326 232 326 210C326 188 309 172 284 172Z";

export function Logo({ className }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 512 512" className={cn("h-9 w-9", className)} aria-hidden>
      <defs>
        <linearGradient id={`${id}-a`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffd76b" />
          <stop offset="0.38" stopColor="#ff8f1f" />
          <stop offset="0.7" stopColor="#ff3d81" />
          <stop offset="1" stopColor="#6d28d9" />
        </linearGradient>
        <radialGradient id={`${id}-b`} cx="0.28" cy="0.2" r="0.7">
          <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="512" height="512" rx="140" fill={`url(#${id}-a)`} />
      <rect width="512" height="512" rx="140" fill={`url(#${id}-b)`} />
      <path fill="#fff" fillRule="evenodd" d={LOGO_R} />
    </svg>
  );
}
