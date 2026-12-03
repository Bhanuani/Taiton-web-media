import { APPLICATIONS, SCENES } from '../data/scenes';

export function WebGLFallback() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-[#FFFFFF] via-[#FFFFFF] to-[#EAF6FF] px-6 py-12 text-[#18324B]">
      <div className="mx-auto max-w-4xl space-y-12">
        <header className="border-b border-[#D8EAF8] pb-8">
          <div className="font-mono text-[10px] tracking-[0.32em] text-[#1769AA]">
            WEBGL COMPATIBILITY MODE
          </div>
          <h1 className="mt-3 font-display text-4xl font-semibold tracking-[0.24em] text-[#123B63]">
            TAITON
          </h1>
          <p className="mt-2 font-mono text-xs tracking-[0.28em] text-[#60758A]">
            ARCHITECTURAL HARDWARE
          </p>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#18324B]">
            Hardware-accelerated WebGL is unavailable on this browser context. You can still browse
            TAITON&apos;s architectural systems and engineering specifications below.
          </p>
        </header>

        <section className="grid gap-4 sm:grid-cols-2">
          {APPLICATIONS.map((app) => (
            <div key={app.id} className="sky-card rounded-sm p-5">
              <div className="font-mono text-[10px] tracking-[0.24em] text-[#1769AA]">
                {app.code} — {app.category}
              </div>
              <h2 className="mt-1 font-display text-lg text-[#123B63]">{app.name}</h2>
              <p className="mt-2 text-xs leading-relaxed text-[#18324B]">{app.summary}</p>
              <div className="mt-3 font-mono text-[10px] text-[#60758A]">
                {app.alloy} · {app.loadRating}
              </div>
            </div>
          ))}
        </section>

        <section className="space-y-3 border-t border-[#D8EAF8] pt-8">
          <div className="font-mono text-[10px] tracking-[0.24em] text-[#60758A]">
            ARCHITECTURAL CHAPTERS
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {SCENES.map((scene) => (
              <div key={scene.id} className="hairline-border rounded-sm bg-[#FFFFFF] p-3.5 shadow-[0_6px_18px_-8px_rgba(23,105,170,0.12)]">
                <div className="font-mono text-[10px] text-[#55A9E8]">{scene.code}</div>
                <div className="mt-1 text-xs font-medium text-[#123B63]">{scene.title}</div>
                <div className="mt-1 text-[11px] text-[#60758A]">{scene.caption}</div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
