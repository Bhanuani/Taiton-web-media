import { APPLICATIONS, SCENES } from '../data/scenes';

export function WebGLFallback() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-[#15191E] via-[#15191E] to-[#222A32] px-6 py-12 text-[#F4F1EB]">
      <div className="mx-auto max-w-4xl space-y-12">
        <header className="border-b border-[#AEB8C2]/20 pb-8">
          <div className="font-mono text-[10px] tracking-[0.32em] text-[#C6A46A]">
            WEBGL COMPATIBILITY MODE
          </div>
          <h1 className="mt-3 font-display text-4xl font-semibold tracking-[0.24em] text-[#F4F1EB]">
            TAITON
          </h1>
          <p className="mt-2 font-mono text-xs tracking-[0.28em] text-[#AEB6BF]">
            ARCHITECTURAL HARDWARE
          </p>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#AEB6BF]">
            Hardware-accelerated WebGL is unavailable on this browser context. You can still browse
            TAITON&apos;s architectural systems and engineering specifications below.
          </p>
        </header>

        <section className="grid gap-4 sm:grid-cols-2">
          {APPLICATIONS.map((app) => (
            <div key={app.id} className="sky-card rounded-sm p-5">
              <div className="font-mono text-[10px] tracking-[0.24em] text-[#C6A46A]">
                {app.code} — {app.category}
              </div>
              <h2 className="mt-1 font-display text-lg text-[#F4F1EB]">{app.name}</h2>
              <p className="mt-2 text-xs leading-relaxed text-[#AEB6BF]">{app.summary}</p>
              <div className="mt-3 font-mono text-[10px] text-[#AEB8C2]">
                {app.alloy} · {app.loadRating}
              </div>
            </div>
          ))}
        </section>

        <section className="space-y-3 border-t border-[#AEB8C2]/20 pt-8">
          <div className="font-mono text-[10px] tracking-[0.24em] text-[#AEB6BF]">
            ARCHITECTURAL CHAPTERS
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {SCENES.map((scene) => (
              <div key={scene.id} className="hairline-border rounded-sm bg-[#222A32]/85 p-3.5">
                <div className="font-mono text-[10px] text-[#C6A46A]">{scene.code}</div>
                <div className="mt-1 text-xs font-medium text-[#F4F1EB]">{scene.title}</div>
                <div className="mt-1 text-[11px] text-[#AEB6BF]">{scene.caption}</div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
