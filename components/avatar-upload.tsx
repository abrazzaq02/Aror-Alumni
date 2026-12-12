"use client";

import { useRef, useState, useTransition } from "react";
import { Camera, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { updateAvatarAction } from "@/app/actions/profile";
import { UserAvatar } from "@/components/user-avatar";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";

const MAX_BYTES = 2 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp"];

export function AvatarUpload({ userId, name, initialUrl }: { userId: string; name: string; initialUrl: string | null }) {
  const [url, setUrl] = useState(initialUrl);
  const [busy, startBusy] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

  async function upload(file: File) {
    if (!TYPES.includes(file.type)) return toast.error("Please choose a JPG, PNG or WebP image.");
    if (file.size > MAX_BYTES) return toast.error("Image must be smaller than 2 MB.");

    startBusy(async () => {
      const supabase = createClient();
      const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
      const path = `${userId}/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from("avatars").upload(path, file, {
        cacheControl: "3600",
        upsert: false,
        contentType: file.type,
      });
      if (error) {
        toast.error("Upload failed: " + error.message);
        return;
      }
      const { data } = supabase.storage.from("avatars").getPublicUrl(path);
      const res = await updateAvatarAction(data.publicUrl);
      if (!res.ok) {
        await supabase.storage.from("avatars").remove([path]);
        toast.error(res.error);
        return;
      }
      setUrl(data.publicUrl);
      toast.success(res.message);
    });
  }

  return (
    <div className="flex items-center gap-5">
      <div className="relative">
        <UserAvatar name={name} src={url} className="size-24 text-2xl ring-4" seed={userId} />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
          className="absolute -bottom-1 -right-1 grid size-9 place-items-center rounded-full bg-primary text-white shadow-lift transition-transform hover:scale-105 cursor-pointer"
          aria-label="Upload profile picture"
        >
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Camera className="size-4" />}
        </button>
      </div>
      <div className="space-y-2">
        <p className="text-sm font-semibold">Profile picture</p>
        <p className="text-xs text-muted-foreground">JPG, PNG or WebP · max 2 MB</p>
        <div className="flex gap-2">
          <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => inputRef.current?.click()}>
            <Camera /> {url ? "Change" : "Upload"}
          </Button>
          {url && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() =>
                startBusy(async () => {
                  const res = await updateAvatarAction(null);
                  if (res.ok) {
                    setUrl(null);
                    toast.success(res.message);
                  } else toast.error(res.error);
                })
              }
            >
              <Trash2 /> Remove
            </Button>
          )}
        </div>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept={TYPES.join(",")}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) upload(f);
          e.target.value = "";
        }}
      />
    </div>
  );
}
