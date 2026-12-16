import { Bone } from "@/components/Skeleton";
import { getT } from "@/lib/i18n/server";

/** Transaction page placeholder: stages, amount card, action buttons. */
export default async function Loading() {
  const t = await getT();
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5" aria-busy="true">
      <span className="sr-only" role="status">
        {t("جاري التحميل...")}
      </span>
      <Bone className="h-4 w-24" />
      <div className="flex flex-col gap-3 rounded-3xl border border-line p-5">
        <div className="flex justify-between gap-2">
          {Array.from({ length: 4 }, (_, i) => (
            <Bone key={i} className="h-8 w-8 rounded-full" />
          ))}
        </div>
        <Bone className="h-3.5 w-3/5" />
      </div>
      <div className="flex flex-col items-center gap-3 rounded-3xl border border-line p-6">
        <Bone className="h-4 w-28" />
        <Bone className="h-10 w-48" />
        <Bone className="h-3.5 w-40" />
      </div>
      <Bone className="h-12 w-full rounded-2xl" />
      <Bone className="h-12 w-full rounded-2xl" />
    </div>
  );
}
