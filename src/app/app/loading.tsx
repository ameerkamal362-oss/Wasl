import { Bone, RowBones } from "@/components/Skeleton";
import { getT } from "@/lib/i18n/server";

/** Shown inside the app shell while any /app page loads. */
export default async function Loading() {
  const t = await getT();
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      <span className="sr-only" role="status">
        {t("جاري التحميل...")}
      </span>
      <Bone className="h-8 w-40" />
      <div className="grid gap-4 md:grid-cols-[1.1fr_1fr_1fr]">
        <Bone className="h-40 rounded-3xl md:h-auto md:min-h-[17rem]" />
        <Bone className="h-28 rounded-3xl" />
        <Bone className="h-28 rounded-3xl" />
      </div>
      <Bone className="h-5 w-32" />
      <RowBones count={4} />
    </div>
  );
}
