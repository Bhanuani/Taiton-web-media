import { APPLICATIONS, SCENES } from '../data/scenes';

export function WebGLFallback() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-[#FFFFFF] via-[#F5F7F8] to-[#D8C6AD]/20 px-6 py-12 text-[#292D32]">
      <div className="mx-auto max-w-4xl space-y-12">
        <header className="border-b border-[#B8BEC4]/50 pb-8">
          <div className="font-mono text-[10px] tracking-[0.32em] text-[#55A9E8]">
            WEBGL COMPATIBILITY MODE
          </div>
          <h1 className="mt-3 font-display text-4xl font-semibold tracking-[0.24em] text-[#174C78]">
            TAITON
          </h1>
          <p className="mt-2 font-mono text-xs tracking-[0.28em] text-[#68717A]">
            ARCHITECTURAL HARDWARE
          </p>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#292D32]">
            Hardware-accelerated WebGL is unavailable on this browser context. You can still browse
            TAITON&apos;s architectural systems and engineering specifications below.
          </p>
        </header>

        <section className="grid gap-4 sm:grid-cols-2">
          {APPLICATIONS.map((app) => (
            <div key={app.id} className="sky-card rounded-sm p-5">
              <div className="font-mono text-[10px] tracking-[0.24em] text-[#174C78]">
                {app.code} — {app.category}
              </div>
              <h2 className="mt-1 font-display text-lg text-[#102F4A]">{app.name}</h2>
              <p className="mt-2 text-xs leading-relaxed text-[#292D32]">{app.summary}</p>
              <div className="mt-3 font-mono text-[10px] text-[#68717A]">
                {app.alloy} · {app.loadRating}
              </div>
            </div>
          ))}
        </section>

        <section className="space-y-3 border-t border-[#B8BEC4]/50 pt-8">
          <div className="font-mono text-[10px] tracking-[0.24em] text-[#68717A]">
            ARCHITECTURAL CHAPTERS
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {SCENES.map((scene) => (
              <div key={scene.id} className="hairline-border rounded-sm bg-[#FFFFFF] p-3.5 shadow-[0_6px_18px_-8px_rgba(16,47,74,0.1)]">
                <div className="font-mono text-[10px] text-[#55A9E8]">{scene.code}</div>
                <div className="mt-1 text-xs font-medium text-[#174C78]">{scene.title}</div>
                <div className="mt-1 text-[11px] text-[#68717A]">{scene.caption}</div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
