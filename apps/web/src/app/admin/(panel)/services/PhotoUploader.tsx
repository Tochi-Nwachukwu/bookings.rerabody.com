"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { FormMessage, SubmitButton } from "@/components/admin/Form";
import { ServicePhoto } from "@/components/ServicePhoto";
import { ActionState, removeServicePhoto, uploadServicePhoto } from "../../actions";

/** Pick a photo, preview it, upload it. The server resizes and strips location data. */
export function PhotoUploader({
  serviceId,
  name,
  photoPath,
}: {
  serviceId: string;
  name: string;
  photoPath: string | null;
}) {
  const [state, action] = useActionState(uploadServicePhoto.bind(null, serviceId), {});
  const [removeState, setRemoveState] = useState<ActionState>({});
  const [removing, startRemove] = useTransition();
  const [preview, setPreview] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  // After a successful upload, show the saved photo instead of the preview.
  useEffect(() => {
    if (!state.ok) return;
    formRef.current?.reset();
    setPreview((old) => {
      if (old) URL.revokeObjectURL(old);
      return null;
    });
  }, [state]);

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    setPreview((old) => {
      if (old) URL.revokeObjectURL(old);
      return file ? URL.createObjectURL(file) : null;
    });
  }

  return (
    <div className="mt-3 grid gap-5 sm:grid-cols-[10rem_1fr]">
      {preview ? (
        // eslint-disable-next-line @next/next/no-img-element -- local blob preview
        <img src={preview} alt="New photo preview" className="aspect-square w-40 rounded-md object-cover" />
      ) : (
        <ServicePhoto name={name} photoPath={photoPath} className="w-40" />
      )}
      <div className="space-y-3">
        <form
          ref={formRef}
          action={action}
          className="space-y-3"
        >
          <label className="block">
            <span className="text-sm font-medium">{photoPath ? "Replace photo" : "Upload a photo"}</span>
            <input
              type="file"
              name="photo"
              accept="image/*"
              required
              onChange={onPick}
              className="mt-1 block w-full text-sm file:mr-3 file:rounded-md file:border file:border-line file:bg-surface file:px-3 file:py-2 file:text-ink hover:file:border-accent"
            />
            <span className="mt-1 block text-sm text-muted">
              Square photos look best. JPEG, PNG or straight from your phone, up to 15 MB.
            </span>
          </label>
          <SubmitButton pending="Uploading…">Save photo</SubmitButton>
        </form>
        {photoPath && !preview && (
          <button
            type="button"
            disabled={removing}
            onClick={() =>
              startRemove(async () => setRemoveState(await removeServicePhoto(serviceId)))
            }
            className="text-sm text-muted underline underline-offset-4 hover:text-bad disabled:opacity-60"
          >
            {removing ? "Removing…" : "Remove photo"}
          </button>
        )}
        <FormMessage state={state.ok || state.error ? state : removeState} />
      </div>
    </div>
  );
}
