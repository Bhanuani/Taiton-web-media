import { APPLICATIONS, SCENES } from '../data/scenes';
import { ScaleYHeading } from './ScaleYHeading';

export function WebGLFallback() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-[#FFFFFF] via-[#FFFFFF] to-[#EAF6FF] px-6 py-12 text-[#172B3A]">
      <div className="mx-auto max-w-4xl space-y-12">
        <header className="border-b border-[#D5E8F5] pb-8">
          <div className="font-mono text-[10px] tracking-[0.32em] text-[#14367D]">
            WEBGL COMPATIBILITY MODE
          </div>
          <ScaleYHeading
            tag="h1"
            className="mt-3 font-display text-4xl font-semibold tracking-[0.24em] text-[#14367D]"
          >
            TAITON
          </ScaleYHeading>
          <p className="mt-2 font-mono text-xs tracking-[0.28em] text-[#476277]">
            ARCHITECTURAL HARDWARE
          </p>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#172B3A]/85">
            Hardware-accelerated WebGL is unavailable on this browser context. You can still browse
            TAITON&apos;s architectural systems and engineering specifications below.
          </p>
        </header>

        <section className="grid gap-4 sm:grid-cols-2">
          {APPLICATIONS.map((app) => (
            <div key={app.id} className="sky-card rounded-sm p-5">
              <div className="font-mono text-[10px] tracking-[0.24em] text-[#14367D]">
                {app.code} — {app.category}
              </div>
              <ScaleYHeading tag="h2" className="mt-1 font-display text-lg text-[#14367D]">
                {app.name}
              </ScaleYHeading>
              <p className="mt-2 text-xs leading-relaxed text-[#172B3A]/85">{app.summary}</p>
              <div className="mt-3 font-mono text-[10px] text-[#476277]">
                {app.alloy} · {app.loadRating}
              </div>
            </div>
          ))}
        </section>

        <section className="space-y-3 border-t border-[#D5E8F5] pt-8">
          <div className="font-mono text-[10px] tracking-[0.24em] text-[#14367D]">
            ARCHITECTURAL CHAPTERS
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {SCENES.map((scene) => (
              <div key={scene.id} className="hairline-border rounded-sm bg-[#EAF6FF] p-3.5">
                <div className="font-mono text-[10px] text-[#14367D]">{scene.code}</div>
                <div className="mt-1 text-xs font-medium text-[#172B3A]">{scene.title}</div>
                <div className="mt-1 text-[11px] text-[#476277]">{scene.caption}</div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
