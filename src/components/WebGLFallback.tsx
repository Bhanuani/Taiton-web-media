import { APPLICATIONS, SCENES } from '../data/scenes';

export function WebGLFallback() {
  return (
    <div className="min-h-screen bg-[#050608] px-6 py-12 text-[#e6e8ec]">
      <div className="mx-auto max-w-4xl space-y-12">
        <header className="border-b border-white/10 pb-8">
          <div className="font-mono text-[10px] tracking-[0.32em] text-[#c8a97e]">
            WEBGL COMPATIBILITY MODE
          </div>
          <h1 className="mt-3 font-display text-4xl font-semibold tracking-[0.24em] text-white">
            TAITON
          </h1>
          <p className="mt-2 font-mono text-xs tracking-[0.28em] text-[#8d96a6]">
            ARCHITECTURAL HARDWARE
          </p>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#b4bcc8]">
            Hardware-accelerated WebGL is unavailable on this browser context. You can still browse
            TAITON&apos;s architectural systems and engineering specifications below.
          </p>
        </header>

        <section className="grid gap-4 sm:grid-cols-2">
          {APPLICATIONS.map((app) => (
            <div key={app.id} className="hairline-border bg-[#0a0d12] p-5">
              <div className="font-mono text-[10px] tracking-[0.24em] text-[#c8a97e]">
                {app.code} — {app.category}
              </div>
              <h2 className="mt-1 font-display text-lg text-white">{app.name}</h2>
              <p className="mt-2 text-xs leading-relaxed text-[#b4bcc8]">{app.summary}</p>
              <div className="mt-3 font-mono text-[10px] text-[#8d96a6]">
                {app.alloy} · {app.loadRating}
              </div>
            </div>
          ))}
        </section>

        <section className="space-y-3 border-t border-white/10 pt-8">
          <div className="font-mono text-[10px] tracking-[0.24em] text-[#8d96a6]">
            ARCHITECTURAL CHAPTERS
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {SCENES.map((scene) => (
              <div key={scene.id} className="hairline-border p-3.5">
                <div className="font-mono text-[10px] text-[#c8a97e]">{scene.code}</div>
                <div className="mt-1 text-xs font-medium text-white">{scene.title}</div>
                <div className="mt-1 text-[11px] text-[#8d96a6]">{scene.caption}</div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
