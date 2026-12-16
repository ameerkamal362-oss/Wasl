import Link from "next/link";
import { Logo, LogoMark } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { FlowDemo } from "@/components/FlowDemo";
import { LangToggle } from "@/components/LangToggle";
import { getT } from "@/lib/i18n/server";

const steps = [
  {
    title: "الدافع يُنشئ المعاملة",
    body: "يحدد المبلغ والسبب ويعرض رمز QR، ثم يؤكد «سلّمت» برقمه السري لحظة تسليم المبلغ.",
  },
  {
    title: "المستلم يعدّ المبلغ ويؤكد",
    body: "يرى المبلغ بالأرقام والكلمات، وبعد عدّه يؤكد «استلمت» برقمه السري.",
  },
  {
    title: "إيصال مؤكد للطرفين",
    body: "يصدر إيصال برقم فريد ووقت محدد، لا يمكن تعديله أو حذفه، مع رابط تحقق يمكن مشاركته.",
  },
];


const protections = [
  {
    title: "بصمتك أو رقمك السري",
    text: "أكّد بالبصمة أو Face ID، أو برقم سري منفصل عن كلمة المرور. لا يؤكد أحد معاملة باسمك من دونك.",
    icon: "M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4 M14 13.12c0 2.38 0 6.38-1 8.88 M17.29 21.02c.12-.6.43-2.3.5-3.02 M2 12a10 10 0 0 1 18-6 M21.8 16c.2-2 .131-5.354 0-6 M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2 M8.65 22c.21-.66.45-1.32.57-2 M9 6.8a6 6 0 0 1 9 5.2v2",
  },
  {
    title: "قفل تلقائي",
    text: "يتوقف التأكيد مؤقتاً عند تكرار المحاولات الخاطئة.",
    icon: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z M9 12h6",
  },
  {
    title: "تأكيد من الطرفين",
    text: "يؤكد الدافع أولاً، ثم المستلم آخراً، كلٌّ من هاتفه.",
    icon: "M8 7a3 3 0 1 0 0 .01 M16 7a3 3 0 1 0 0 .01 M3 20c0-3 2.5-5 5-5s5 2 5 5 M11 20c0-3 2.5-5 5-5s5 2 5 5",
  },
  {
    title: "مبلغ واضح قبل التأكيد",
    text: "يظهر المبلغ بالأرقام والكلمات، فلا مجال للخطأ.",
    icon: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6",
  },
  {
    title: "إيصال لا يُعدَّل",
    text: "بعد التأكيد لا يمكن تعديل الإيصال أو حذفه.",
    icon: "M6 3h9l4 4v14H6z M9 12l2 2 4-4",
  },
  {
    title: "خصوصية تامة",
    text: "لا يطّلع على المعاملة إلا طرفاها.",
    icon: "M3 12s3.5-7 9-7c2 0 3.7.8 5 1.8 M21 12s-3.5 7-9 7c-2 0-3.7-.8-5-1.8 M4 4l16 16",
  },
];

async function ReceiptPreview() {
  const t = await getT();
  return (
    <div className="w-full max-w-sm rounded-3xl bg-surface p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <Person initial={t("ع")} name={t("عامر")} />
        <div className="relative flex flex-1 items-center justify-center">
          <span className="absolute inset-x-2 top-1/2 border-t-2 border-dashed border-brand/40" />
          <span className="relative rounded-full bg-card p-1.5">
            <LogoMark size={34} />
          </span>
        </div>
        <Person initial={t("أ")} name={t("أحمد")} accent />
      </div>
      <div className="mt-4 rounded-2xl bg-card p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm text-muted">{t("دفعة نقدية · حصتي من الكشتة")}</span>
          <span className="rounded-full bg-ok-bg px-2.5 py-1 text-xs font-medium text-ok-ink">
            {t("أكّدها الطرفان")}
          </span>
        </div>
        <p className="mt-1 text-3xl font-bold">
          25.000 <span className="text-base font-medium">{t("د.ك")}</span>
        </p>
        <p className="mt-1 text-sm text-muted">{t("خمسة وعشرون ديناراً")}</p>
        <dl className="mt-3 grid grid-cols-2 gap-2 border-t border-line pt-3 text-xs">
          <div>
            <dt className="text-muted">{t("رقم الإيصال")}</dt>
            <dd dir="ltr" className="text-end font-medium">WSL-2026-000123</dd>
          </div>
          <div>
            <dt className="text-muted">{t("وقت التأكيد")}</dt>
            <dd className="font-medium">{t("12 ديسمبر · 3:42 م")}</dd>
          </div>
        </dl>
      </div>
      <p className="mt-3 text-center text-xs text-muted">{t("مثال توضيحي")}</p>
    </div>
  );
}

function Person({ initial, name, accent }: { initial: string; name: string; accent?: boolean }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <span
        className={`flex h-12 w-12 items-center justify-center rounded-full bg-card text-lg font-bold ${
          accent ? "text-accent" : "text-brand"
        }`}
      >
        {initial}
      </span>
      <span className="text-xs">{name}</span>
    </div>
  );
}

export default async function Home() {
  const t = await getT();
  return (
    <>
      <header className="sticky top-0 z-10 border-b border-line bg-bg/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3 sm:gap-3 sm:px-4">
          <Link href="/" aria-label={t("وصل، الصفحة الرئيسية")} className="shrink-0">
            <Logo size={34} />
          </Link>
          <nav aria-label={t("أقسام الصفحة")} className="hidden gap-6 text-sm md:flex">
            <a href="#how" className="hover:text-brand">{t("طريقة العمل")}</a>
            <a href="#demo" className="hover:text-brand">{t("عرض توضيحي")}</a>
            <a href="#security" className="hover:text-brand">{t("الأمان")}</a>
          </nav>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <LangToggle />
            <ThemeToggle />
            <Link
              href="/login"
              className="inline-flex h-11 items-center rounded-xl px-2 text-sm font-semibold whitespace-nowrap text-brand hover:bg-surface sm:px-4"
            >
              <span className="sm:hidden">{t("دخول")}</span>
              <span className="hidden sm:inline">{t("تسجيل الدخول")}</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 md:grid-cols-2 md:py-20">
          <div className="flex flex-col gap-5">
            <h1 className="text-4xl leading-tight font-bold md:text-6xl">
              {t("كل كاش")} <span className="text-brand">{t("بوصل")}</span>
            </h1>
            <p className="max-w-xl text-lg leading-8 text-muted">
              {t("إيصال رقمي مؤكد لكل مبلغ نقدي بينك وبين الآخرين، من دفعات وسلف. يؤكده الطرفان بالرقم السري لحظة التسليم، ولا يمكن تعديله أو حذفه.")}
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/signup"
                className="inline-flex h-13 items-center rounded-2xl bg-brand px-7 text-lg font-semibold text-brand-ink hover:opacity-90"
              >
                {t("ابدأ مجاناً")}
              </Link>
              <a
                href="#how"
                className="inline-flex h-13 items-center rounded-2xl border border-line px-6 text-lg hover:bg-surface"
              >
                {t("كيف يعمل؟")}
              </a>
            </div>
          </div>
          <div className="flex justify-center md:justify-end">
            <ReceiptPreview />
          </div>
        </section>

        <section id="how" className="scroll-mt-20 bg-surface">
          <div className="mx-auto max-w-6xl px-4 py-14">
            <h2 className="text-3xl font-bold">{t("ثلاث خطوات تمنح كل مبلغ نقدي إثباتاً")}</h2>
            <ol className="mt-8 grid gap-4 md:grid-cols-3">
              {steps.map((s, i) => (
                <li key={s.title} className="flex flex-col gap-2 rounded-2xl bg-card p-6">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand text-lg font-bold text-brand-ink">
                    {i + 1}
                  </span>
                  <h3 className="text-lg font-semibold">{t(s.title)}</h3>
                  <p className="leading-7 text-muted">{t(s.body)}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="demo" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-14">
          <div className="mb-10 flex flex-col items-center gap-2 text-center">
            <h2 className="text-3xl font-bold">{t("شاهد وصل أثناء العمل")}</h2>
            <p className="text-muted">{t("من مسح الرمز إلى الإيصال المؤكد في أقل من دقيقة، كلٌّ من هاتفه.")}</p>
          </div>
          <FlowDemo />
        </section>

        <section id="security" className="scroll-mt-20 bg-surface">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 md:grid-cols-[2fr_3fr]">
            <div className="flex flex-col gap-3">
              <h2 className="text-3xl font-bold">{t("حماية في كل خطوة")}</h2>
              <p className="leading-7 text-muted">
                {t("يؤكد الطرفان كل إيصال، كلٌّ برقمه السري ومن هاتفه. لن يطلب منك وصل رقمك السري أبداً، لا برسالة ولا باتصال.")}
              </p>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2">
              {protections.map((p) => (
                <li key={p.title} className="flex gap-3 rounded-2xl border border-line bg-card p-4">
                  <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand">
                    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
                      <path d={p.icon} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                  <span className="flex flex-col gap-1">
                    <b className="font-semibold">{t(p.title)}</b>
                    <span className="text-sm leading-6 text-muted">{t(p.text)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="bg-brand text-brand-ink">
          <div className="mx-auto flex max-w-6xl flex-col items-start gap-4 px-4 py-14 md:flex-row md:items-center md:justify-between">
            <h2 className="text-3xl font-bold">{t("اجعل كل مبلغ نقدي موثقاً بإيصال")}</h2>
            <Link
              href="/signup"
              className="inline-flex h-13 items-center rounded-2xl bg-brand-ink px-7 text-lg font-semibold text-brand hover:opacity-90"
            >
              {t("أنشئ حسابك مجاناً")}
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-sm text-muted md:flex-row md:justify-between">
          <span>{t("© 2026 وصل · كل كاش بوصل")}</span>
          <span>{t("وصل سجلّ بين طرفين، وليس عقداً قانونياً.")}</span>
        </div>
      </footer>
    </>
  );
}
