import "server-only";
import {
  SUPPORT_BUCKET,
  type SupportMessage,
  type ThreadMessage,
} from "@/lib/support";
import { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

// Ajoute à chaque message des liens temporaires (10 min) vers ses photos,
// stockées en privé.
export async function withPhotoLinks(
  supabase: Supabase,
  messages: SupportMessage[]
): Promise<ThreadMessage[]> {
  const paths = messages.flatMap((message) => message.attachments ?? []);
  const links = new Map<string, string>();

  if (paths.length > 0) {
    const { data, error } = await supabase.storage
      .from(SUPPORT_BUCKET)
      .createSignedUrls(paths, 60 * 10);
    if (error) {
      console.error("Photos de demande : liens impossibles :", error.message);
    }
    for (const item of data ?? []) {
      if (item.path && item.signedUrl) links.set(item.path, item.signedUrl);
    }
  }

  return messages.map((message) => ({
    ...message,
    photos: (message.attachments ?? [])
      .map((path) => links.get(path))
      .filter((url): url is string => typeof url === "string"),
  }));
}
