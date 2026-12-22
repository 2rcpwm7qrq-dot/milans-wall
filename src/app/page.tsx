import Wall from "@/components/Wall";

const info: [string, string][] = [
  ["Location", "Bali, Indonesia"],
  ["Work", "Full-stack developer"],
  ["Building", "Redjo Agency"],
  ["Stack", "React, Next.js, Supabase"],
];

export default function Home() {
  return (
    <div className="min-h-dvh">
      <header className="border-b border-line bg-paper/90">
        <div className="mx-auto flex h-14 max-w-5xl items-center px-5">
          <span className="text-[17px] font-semibold tracking-tight">wall</span>
        </div>
      </header>

      <main className="mx-auto grid max-w-5xl gap-8 px-5 py-6 md:grid-cols-[240px_1fr] md:gap-12 md:py-10">
        <aside className="flex items-center gap-4 md:block">
          {/* Placeholder profile photo: swap public/profile.svg for a real photo. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/profile.svg"
            alt="Milan Atmoredjo"
            width={240}
            height={240}
            className="h-16 w-16 rounded-full border border-line object-cover md:h-60 md:w-60 md:rounded-3xl"
          />
          <div className="md:mt-5">
            <h1 className="text-[20px] font-semibold tracking-tight md:text-[22px]">Milan Atmoredjo</h1>
            <p className="text-[14px] text-muted">Full-stack developer in Bali</p>
          </div>
          <dl className="mt-6 hidden space-y-3 border-t border-line pt-5 md:block">
            <p className="text-[12px] font-medium uppercase tracking-[0.14em] text-muted">Information</p>
            {info.map(([k, v]) => (
              <div key={k}>
                <dt className="text-[12px] text-neutral-400">{k}</dt>
                <dd className="text-[14px]">{v}</dd>
              </div>
            ))}
          </dl>
        </aside>

        <Wall />
      </main>

      <footer className="mx-auto max-w-5xl px-5 pb-10 text-[12px] text-neutral-400">
        Built with Next.js and Supabase.
      </footer>
    </div>
  );
}
