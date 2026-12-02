import { cn } from "@isp-map/ui/lib/utils";
import Image from "next/image";
import {
  providerInitials,
  providerLogo,
  providerTint,
} from "../_lib/provider-marks";

// A logo sits on white in either scheme, as an app icon does, and every
// mark has the same hairline edge.
const TILE =
  "size-5 shrink-0 rounded-[5px] outline -outline-offset-1 outline-black/10 dark:outline-white/10";

/**
 * A provider's logo in a small square, or its initials on its own tint
 * where the site has no logo. It sits beside the provider's name, so it
 * says nothing more to a screen reader.
 */
export function ProviderMark({
  isp,
  className,
}: {
  isp: { id: number; name: string };
  className?: string;
}) {
  const logo = providerLogo(isp.id);
  if (logo) {
    return (
      <Image
        src={logo}
        alt=""
        aria-hidden="true"
        width={20}
        height={20}
        unoptimized
        className={cn(TILE, "bg-white object-contain", className)}
      />
    );
  }
  const initials = providerInitials(isp.name);
  return (
    <span
      aria-hidden="true"
      className={cn(
        TILE,
        "grid place-items-center font-semibold tracking-tight",
        // Four, as in IT&E, take a size smaller to fit.
        initials.length > 3 ? "text-[7px]" : "text-[9px]",
        providerTint(isp.id),
        className,
      )}
    >
      {initials}
    </span>
  );
}
