import { APPLICATIONS, SCENES } from '../data/scenes';
import { ScaleYHeading } from './ScaleYHeading';

export function WebGLFallback() {
  return (
    <div className="min-h-screen bg-[#FFFFFF] px-6 py-12 text-[#1D1D1F]">
      <div className="mx-auto max-w-4xl space-y-12">
        <header className="border-b border-[#D6D6D6] pb-8">
          <div className="font-mono text-[10px] tracking-[0.32em] text-[#0066CC]">
            WEBGL COMPATIBILITY MODE
          </div>
          <ScaleYHeading
            tag="h1"
            className="mt-3 font-display text-4xl font-semibold tracking-[0.24em] text-[#1D1D1F]"
          >
            TAITON
          </ScaleYHeading>
          <p className="mt-2 font-mono text-xs tracking-[0.28em] text-[#707070]">
            ARCHITECTURAL HARDWARE
          </p>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#707070]">
            Hardware-accelerated WebGL is unavailable on this browser context. You can still browse
            TAITON&apos;s architectural systems and engineering specifications below.
          </p>
        </header>

        <section className="grid gap-4 sm:grid-cols-2">
          {APPLICATIONS.map((app) => (
            <div key={app.id} className="sky-card rounded-sm p-5">
              <div className="font-mono text-[10px] tracking-[0.24em] text-[#0066CC]">
                {app.code} — {app.category}
              </div>
              <ScaleYHeading tag="h2" className="mt-1 font-display text-lg text-[#1D1D1F]">
                {app.name}
              </ScaleYHeading>
              <p className="mt-2 text-xs leading-relaxed text-[#707070]">{app.summary}</p>
              <div className="mt-3 font-mono text-[10px] text-[#707070]">
                {app.alloy} · {app.loadRating}
              </div>
            </div>
          ))}
        </section>

        <section className="space-y-3 border-t border-[#D6D6D6] pt-8">
          <div className="font-mono text-[10px] tracking-[0.24em] text-[#0066CC]">
            ARCHITECTURAL CHAPTERS
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {SCENES.map((scene) => (
              <div key={scene.id} className="hairline-border rounded-sm bg-[#F5F5F7] p-3.5">
                <div className="font-mono text-[10px] text-[#0066CC]">{scene.code}</div>
                <div className="mt-1 text-xs font-medium text-[#1D1D1F]">{scene.title}</div>
                <div className="mt-1 text-[11px] text-[#707070]">{scene.caption}</div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
