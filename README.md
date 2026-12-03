# TAITON — Architectural Hardware

Immersive real-time 3D corporate website for **TAITON Architectural Hardware**, built with React, TypeScript, Vite, Three.js, React Three Fiber, Drei, GSAP ScrollTrigger, Framer Motion, and Tailwind CSS.

## Features
- **7-Scene Continuous Scroll Choreography**: Wide architectural atrium, low-angle structural core approach, T-45/T-80 anodized aluminium profile macro close-up, frameless hydro-glass shower enclosure, 360° orbital detail inspection, 5-application spatial gallery, and TAITON particle finale.
- **Meshopt-Compressed CAD GLB Models**: Custom-generated `.glb` assemblies compressed with `@gltf-transform` and `meshoptimizer`.
- **Procedural PBR Materials & Atmosphere**: Brushed stainless steel, black chrome, anodized aluminium, refractive tempered glass (`MeshPhysicalMaterial`), exponential fog, and GPU particle shaders.
- **GitHub Pages Ready**: Relative `./` Vite base path and automated `.github/workflows/deploy.yml` deployment workflow.

## Development

```bash
npm install
npm run generate:models
npm run dev
```

## Production Build & GitHub Pages

```bash
npm run build
```

Push to the `main` branch and enable **Settings → Pages → Source: GitHub Actions** to deploy automatically via `.github/workflows/deploy.yml`.
