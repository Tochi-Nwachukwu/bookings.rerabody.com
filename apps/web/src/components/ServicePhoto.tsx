import Image from "next/image";
import { photoUrl } from "@/lib/api";

/** Square service photo, or a soft monogram tile when there's no photo yet. */
export function ServicePhoto({
  name,
  photoPath,
  className = "",
  priority = false,
}: {
  name: string;
  photoPath: string | null;
  className?: string;
  priority?: boolean;
}) {
  const src = photoUrl(photoPath);
  if (!src) {
    return (
      <div
        aria-hidden="true"
        className={`flex aspect-square items-center justify-center rounded-md bg-accent-soft font-serif text-4xl text-accent ${className}`}
      >
        {name.charAt(0)}
      </div>
    );
  }
  return (
    <Image
      src={src}
      alt={name}
      width={480}
      height={480}
      unoptimized
      priority={priority}
      className={`aspect-square rounded-md object-cover ${className}`}
    />
  );
}
