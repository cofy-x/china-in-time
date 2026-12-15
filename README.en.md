# China in Time · 重见山河

**Rediscover China’s past through a photograph, a painted scroll or a surviving fragment.**

[中文](README.md) · [Project index](docs/ROADMAP.en.md) · [Contributing](CONTRIBUTING.md)

![Original landscape illustration for China in Time](apps/portal/landscape.svg)

What changed between a court engraving and a photograph of the same fountain? How much of a bridge can a handscroll tell us about when we stand underneath it?

China in Time is an open project for building walkable historical spaces in Blender and Three.js. Each experience lets visitors trace a visible detail back to its evidence, the decisions behind it and the questions that remain.

**[Visit Haiyantang](https://cofy-x.github.io/china-in-time/haiyantang/?lang=en)**

The 17 initial topics cover sites and gardens, painted worlds, city life, and memories of change and conflict. An interactive study of [Haiyantang’s west forecourt](packages/scene-haiyantang/README.md) is open to visitors. The landscape above is an original illustration. The [index](docs/ROADMAP.en.md) records the actual stage of each study.

## Start a study

The first suggested sequence runs from [Haiyantang](docs/ROADMAP.en.md#case-001) to [Rainbow Bridge](docs/ROADMAP.en.md#case-002), [blue-green landscapes](docs/ROADMAP.en.md#case-003), [pre-war Nanjing](docs/ROADMAP.en.md#case-004) and [Dashuifa](docs/ROADMAP.en.md#case-005). IDs remain stable if the order changes.

With Node.js 24, print a self-contained handoff from the repository root. Omit the ID to list all topics. No dependency installation is required for this command.

```sh
node scripts/brief.ts 001 --en
```

Paste the result into a new session. New topics begin with a bounded research question. Ongoing studies have a `HANDOFF.md` in their scene directory. Generating a prompt only reads the catalog.

## Run the index and the local study

Use Node.js 24 and pnpm 11.5.1. Open the address printed by Vite under `/china-in-time/`. Search in either language, select a series, inspect the sources and copy a handoff prompt.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

For the English study, open `/china-in-time/haiyantang/?lang=en` on the same server. Press C to compare periods, E to read the evidence and 1–6 to choose a viewpoint. The 3D experience is separate from the offline catalog. Run `pnpm --dir packages/scene-haiyantang portable` for a self-contained copy of the [3D study](packages/scene-haiyantang/README.md).

Use `pnpm roadmap` after editing [catalog data](catalog/topics.json), `pnpm check` to validate, test and build, and `pnpm preview` to inspect the build. Run `pnpm offline` for a self-contained `apps/portal/dist/China-in-Time.html`. External research links require a network connection.

## Research and production

Record evidence, inference, creative interpretation and disagreement separately for each period and detail. Keep editable sources alongside reproducible exports. Review scale, lighting and movement in real browsers. The catalog runs independently of WebGL. Three.js loads only when you open the study.

The [maintainer notes](.x/README.md), [evidence ledger](docs/RECORDS.md) and [scene template](templates/scene/README.md) are in Chinese. Contributions in English are welcome. Include the topic ID, dates, a precise citation and what the evidence changes. Please keep private material and unlicensed scans out of public issues.

Original software and project documentation use the [MIT license](LICENSE). Linked works and third-party materials retain their own terms. A research citation grants no permission to redistribute the item.
