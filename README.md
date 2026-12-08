# AquaGrid

AquaGrid is a bilingual (English / Hindi) water-disruption decision-support web application for **Jabalpur, Madhya Pradesh, India**. It provides a Citizen portal for viewing reported supply disruptions and planning household reserves, alongside an Admin (demo) workspace for network inspection, outage cascade simulation, tanker dispatch planning, and incident analytics.

> **Current Phase:** Prompt 1 of 5 (Foundation). Structure, TypeScript types, design tokens, seed data, i18n, routing, status derivation engine, and documentation are in place. Final UI screens, simulation engines, MapLibre map UI, and the assistant chatbot will be added in subsequent prompts.

## Setup

```bash
npm install
npm run dev
```

Build and test:

```bash
npm run build
npm test
```

Optional geocoding refresh (queries OpenStreetMap Nominatim at 1 req/sec):

```bash
npm run geocode
```

No database, paid APIs, or API keys are required to run the application. See `.env.example` for environment variables reserved for future serverless integrations (`api/`).

## Structure

```text
src/
  app/            router, layouts, providers, Zustand preferences store
  features/       map, alerts, report, calculator, simulator, allocation, analytics, chat
  components/ui/  shared UI shell and placeholder components
  engine/         pure TypeScript logic, no React (status.ts + tests)
  data/           TypeScript types, JSON loaders, seed integrity tests
  i18n/           en.json, hi.json, dictionary helper
  styles/         tokens.css (light/dark/system CSS variables mapped into Tailwind)
public/data/      plants.json, tanks.json, zones.json, edges.json, incidents.json, tankers.json, meta.json
scripts/          geocode.mjs
api/              reserved for one Vercel serverless function in a later prompt
```

## Data Sources

Plant capacities and incident records are grounded in public news reports for Jabalpur:

1. **Ramnagra 1200 mm Rising Main Valve Repair (25–27 Sep 2026)** — [Nai Dunia](https://orgndwww217nxt.naidunia.com/madhya-pradesh/jabalpur-water-supply-in-jabalpur-suspended-from-the-evening-of-september-26-until-the-following-morning-8465973)
2. **Second Leak During Ramnagra Testing (27 Sep 2026)** — [Nai Dunia](https://www.naidunia.com/madhya-pradesh/jabalpur-half-of-jabalpur-has-been-starved-of-water-for-two-days-19-water-tanks-are-empty-8466348)
3. **Ramnagra Main Damaged Near Khajri-Khiria Bypass (30 Sep 2026)** — [Khabar Digital](https://khabardigital.com/madhya-pradesh/jabalpur-water-supply-pipeline-damaged-during-road-excavation/)
4. **Ramnagra Plant Power Shutdown (1–2 Oct 2026)** — [The Hitavada](https://www.thehitavada.com/Encyc/2026/10/2/disrupted-water-supply-affects-thousands-of-residents-in-city.html)
5. **Sadar Chaupati Main Damaged by Drilling (6–7 Dec 2026)** — [Palpal India](https://www.palpalindia.com/2026/12/07/jabalpur-sadar-water-supply-disrupted-pipeline-leakage.html)

## Provenance Labels

Every data record carries a `provenance` field:

- `VERIFIED_PUBLIC`: Facts directly reported in cited public sources (e.g., plant capacities, reported incidents).
- `PUBLIC_OLD`: Publicly reported facts older than the current reporting window.
- `USER_ENTERED`: Citizen-submitted or operator-entered reports.
- `SYNTHETIC`: Invented structural or planning values used for modeling/demo purposes (e.g., synthetic tank capacities, estimated zone populations, vulnerability/essential-service weights, inferred edges, tanker fleet and depot).
- `MODEL_OUTPUT`: Computed results produced by simulation or allocation engines.

## Limitations

- **No live SCADA / municipal telemetry:** Statuses are derived solely from reported incidents (`restored`, `unconfirmed`, `reported`, `no_recent_report`). Absence of a recent report never implies "water available".
- **Approximate / partial geocoding:** Coordinates come from OpenStreetMap Nominatim (`coordAccuracy: "approximate"`) and could not be resolved for all neighbourhoods/tanks.
- **Synthetic planning parameters:** Tank storage capacities, zone populations, priority weights, and the 4-tanker fleet are synthetic placeholders for decision-support modeling.

## Unlocated places

The following places could not be resolved within Jabalpur bounds by `scripts/geocode.mjs` and have `lat: null, lng: null`:

- Plant: Lalpur-02 (`lalpur-02`)
- Plant: Ramnagra (`ramnagra`)
- Plant: Bhongadwar (`bhongadwar`)
- Tank: Birla Dharamshala (`birla-dharamshala`)
- Tank: Tripuri (`tripuri`)
- Tank: Gulaua (`gulaua`)
- Tank: Rameshwaram (`rameshwaram`)
- Tank: Manmohan Nagar (`manmohan-nagar`)
- Tank: Lakshmipur (`lakshmipur`)
- Tank: Kotwali (`kotwali`)
- Tank: Motinala (`motinala`)
- Tank: Lema Garden (`lema-garden`)
- Tank: Sarvodaya Nagar (`sarvodaya-nagar`)
- Tank: Mother Teresa (`mother-teresa`)
- Tank: Bedi Nagar (`bedi-nagar`)
- Tank: Milk Scheme (`milk-scheme`)
- Tank: Kilkari Garden (`kilkari-garden`)
- Tank: New Shobhapur (`new-shobhapur`)
- Tank: Rajiv Nagar (`rajiv-nagar`)
- Tank: Kungwa (`kungwa`)
- Tanker depot: Jabalpur Municipal Corporation
