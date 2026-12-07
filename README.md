# درع المدينة · City Shield

Interactive Arabic (RTL) website that goes with the City Shield school maquette: a 60×80 cm board, 30 bottle-cap residents and dice, showing how viruses spread and how prevention slows them.

## Sections

- **Simulator** (`Simulator.astro`): a 3D city (Three.js) with 400 residents. Controls for masks, vaccination, distancing, ventilation and hand-washing, plus presets. A daily chart shows infections and a 12-bed hospital. "Compare" runs no-protection against your settings for 90 days in a Web Worker.
- **Real world** (`RealWorld.astro`): COVID-19 figures from disease.sh and WHO GHO vaccination coverage (MCV1, DTP3) per country. Can push a country's coverage into the simulator.
- **Digital maquette** (`Maquette.astro`): the 30-cap dice game over 3 rounds. Infection rolls: 3–6 with no protection, 5–6 with a mask, 6 only when vaccinated. The hospital has 5 beds.
- **Rumor detector** (`Rumors.astro`): 10 true/false statements with sources (WHO, CDC, Cochrane), an AI claim checker (Gemini) and matching published fact-checks (Google Fact Check Tools).
- **Immunity kitchen** (`Kitchen.astro`): 6 recipes and 8 nutrients. An ingredient search uses Open Food Facts.
- **Rewards** (`Rewards.astro`): points saved in `localStorage` (`cityshield.v1`). The «حارس المدينة» badge unlocks at 150 points.
- **QR** (`QrSection.astro`): a QR code for the site URL to print on the maquette, with a Copy SVG button.

The engine is `src/lib/core.ts` (agent-based model, tuned values). The simulation is an educational model, not a medical forecast.

## Run

Requires Node 22.12 or newer.

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # astro check + build (Vercel output in .vercel/output)
```

## Environment variables (all optional)

Copy `.env.example` to `.env` locally, or set the variables in Vercel → Project → Settings → Environment Variables.

| Name | Used by | Without it |
| --- | --- | --- |
| `GEMINI_API_KEY` | `/api/check`, `/api/explain` (Google AI Studio free key) | AI checker and "explain" show an "unavailable" message |
| `GEMINI_MODEL` | model name, default `gemini-2.5-flash` | default is used |
| `FACTCHECK_API_KEY` | `/api/factcheck` (Google Fact Check Tools) | no published fact-checks are listed |

disease.sh, WHO GHO and Open Food Facts need no keys. Keys are read only on the server (`astro:env/server`) and never reach the browser.

## Deploy (Vercel free tier)

Import the repo in Vercel; the framework is detected as Astro. The page is prerendered (`output: 'static'`). The API routes (`src/pages/api/*`) use `prerender = false` and run as one serverless function.
