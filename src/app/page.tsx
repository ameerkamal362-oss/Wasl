import Link from "next/link";
import { Logo, LogoMark } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";

const steps = [
  {
    title: "الدافع بيسجّل المعاملة",
    body: "بيختار الشخص، المبلغ والسبب، وبيكبس «سلّمت» بالرقم السري لحظة ما يعطي الكاش.",
  },
  {
    title: "المستلم بيعدّ وبيأكد",
    body: "الفلوس بإيده، المبلغ قدامه بالأرقام وبالكلمات، وبيأكد «استلمت» بالرقم السري تبعه.",
  },
  {
    title: "وصل مؤكد للاثنين",
    body: "بيطلع وصل برقم فريد ووقت، ما بينعدل ولا بينمسح، وفيه رابط تحقق لأي حدا.",
  },
];

const uses = [
  { title: "إيجار بالكاش", body: "كل شهر بوصل مؤكد، ونهاية «دفعتلك الشهر الماضي»." },
  { title: "سلفة لصاحبك", body: "كل دفعة سداد مؤكدة، والمتبقي واضح للاثنين." },
  { title: "بيع وشراء مستعمل", body: "استلمت ثمن الغرض؟ وصل بثواني بدون ورق." },
  { title: "خدمات ودروس خصوصية", body: "سجل نظيف لكل كاش استلمته أو دفعته." },
];

const protections = [
  "رقم سري (PIN) لكل شخص، منفصل عن كلمة السر",
  "قفل بعد 5 محاولات غلط لمدة 15 دقيقة",
  "التأكيد من الطرفين، والمستلم آخر واحد بيأكد",
  "المبلغ بالأرقام وبالكلمات قبل التأكيد",
  "الوصل المؤكد ما بينعدل ولا بينمسح",
  "كل معاملة بيشوفها طرفيها بس",
];

function Check() {
  return (
    <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-surface">
      <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M5 12.5 L10 17 L19 7"
          fill="none"
          stroke="var(--brand)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

function ReceiptPreview() {
  return (
    <div className="w-full max-w-sm rounded-3xl bg-surface p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <Person initial="ع" name="عامر" />
        <div className="relative flex flex-1 items-center justify-center">
          <span className="absolute inset-x-2 top-1/2 border-t-2 border-dashed border-brand/40" />
          <span className="relative rounded-full bg-card p-1.5">
            <LogoMark size={34} />
          </span>
        </div>
        <Person initial="أ" name="أحمد" accent />
      </div>
      <div className="mt-4 rounded-2xl bg-card p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm text-muted">دفعة كاش · إيجار ديسمبر</span>
          <span className="rounded-full bg-ok-bg px-2.5 py-1 text-xs font-medium text-ok-ink">
            أكّدها الطرفين
          </span>
        </div>
        <p className="mt-1 text-3xl font-bold">
          250.000 <span className="text-base font-medium">د.ك</span>
        </p>
        <p className="mt-1 text-sm text-muted">مئتان وخمسون ديناراً كويتياً</p>
        <dl className="mt-3 grid grid-cols-2 gap-2 border-t border-line pt-3 text-xs">
          <div>
            <dt className="text-muted">رقم الوصل</dt>
            <dd dir="ltr" className="text-end font-medium">WSL-2026-000123</dd>
          </div>
          <div>
            <dt className="text-muted">وقت التأكيد</dt>
            <dd className="font-medium">12 ديسمبر · 3:42 م</dd>
          </div>
        </dl>
      </div>
      <p className="mt-3 text-center text-xs text-muted">مثال للعرض</p>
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

export default function Home() {
  return (
    <>
      <header className="sticky top-0 z-10 border-b border-line bg-bg/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
          <Link href="/" aria-label="وصل، الصفحة الرئيسية">
            <Logo size={34} />
          </Link>
          <nav aria-label="أقسام الصفحة" className="hidden gap-6 text-sm md:flex">
            <a href="#how" className="hover:text-brand">كيف بيشتغل</a>
            <a href="#uses" className="hover:text-brand">لمين</a>
            <a href="#security" className="hover:text-brand">الأمان</a>
          </nav>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link
              href="/login"
              className="inline-flex h-11 items-center rounded-xl px-4 text-sm font-semibold text-brand hover:bg-surface"
            >
              دخول
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 md:grid-cols-2 md:py-20">
          <div className="flex flex-col gap-5">
            <h1 className="text-4xl leading-tight font-bold md:text-6xl">
              كل كاش <span className="text-brand">بوصل</span>
            </h1>
            <p className="max-w-xl text-lg leading-8 text-muted">
              وصل رقمي مؤكد لكل كاش بينك وبين الناس: دفعات، سلف وإيجار. الطرفين بيأكدوا
              بالرقم السري لحظة التسليم، والوصل ما بينعدل ولا بينمسح.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/signup"
                className="inline-flex h-13 items-center rounded-2xl bg-brand px-7 text-lg font-semibold text-brand-ink hover:opacity-90"
              >
                ابدأ مجاناً
              </Link>
              <a
                href="#how"
                className="inline-flex h-13 items-center rounded-2xl border border-line px-6 text-lg hover:bg-surface"
              >
                كيف بيشتغل؟
              </a>
            </div>
          </div>
          <div className="flex justify-center md:justify-end">
            <ReceiptPreview />
          </div>
        </section>

        <section id="how" className="scroll-mt-20 bg-surface">
          <div className="mx-auto max-w-6xl px-4 py-14">
            <h2 className="text-3xl font-bold">3 خطوات، والكاش صار إله إثبات</h2>
            <ol className="mt-8 grid gap-4 md:grid-cols-3">
              {steps.map((s, i) => (
                <li key={s.title} className="flex flex-col gap-2 rounded-2xl bg-card p-6">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand text-lg font-bold text-brand-ink">
                    {i + 1}
                  </span>
                  <h3 className="text-lg font-semibold">{s.title}</h3>
                  <p className="leading-7 text-muted">{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="uses" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-14">
          <h2 className="text-3xl font-bold">لكل فلوس بتنتقل بالإيد</h2>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {uses.map((u) => (
              <li key={u.title} className="rounded-2xl border border-line p-5">
                <h3 className="font-semibold">{u.title}</h3>
                <p className="mt-1 text-sm leading-6 text-muted">{u.body}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="security" className="scroll-mt-20 bg-surface">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 md:grid-cols-2">
            <div className="flex flex-col gap-3">
              <h2 className="text-3xl font-bold">مبني ضد النصب من أول يوم</h2>
              <p className="leading-7 text-muted">
                كل وصل لازم يأكده الشخصين، كل واحد برقمه السري وعلى تلفونه هو. وصل ما رح يطلب
                منك رقمك السري أبداً، لا برسالة ولا باتصال.
              </p>
            </div>
            <ul className="grid gap-3">
              {protections.map((p) => (
                <li key={p} className="flex gap-3">
                  <Check />
                  <span>{p}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="bg-brand text-brand-ink">
          <div className="mx-auto flex max-w-6xl flex-col items-start gap-4 px-4 py-14 md:flex-row md:items-center md:justify-between">
            <h2 className="text-3xl font-bold">جاهز تخلي كل كاش بوصل؟</h2>
            <Link
              href="/signup"
              className="inline-flex h-13 items-center rounded-2xl bg-brand-ink px-7 text-lg font-semibold text-brand hover:opacity-90"
            >
              أنشئ حسابك مجاناً
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-sm text-muted md:flex-row md:justify-between">
          <span>© 2026 وصل · كل كاش بوصل</span>
          <span>وصل سجل بين طرفين، مش عقد قانوني.</span>
        </div>
      </footer>
    </>
  );
}
