<p align="center"><img src="docs/screenshot.png" alt="OGraf Playground with a poll graphic loaded" width="100%"></p>

<h1 align="center">OGraf Playground</h1>

<p align="center">Load any <a href="https://ograf.ebu.io">EBU OGraf</a> graphic in your browser, edit its data, play it and check it against the standard.<br>Free, open source, and nothing leaves your browser.</p>

<p align="center">
  <a href="https://neurixone.github.io/ograf-playground/"><b>Open the Playground</b></a> ·
  <a href="https://github.com/neurixone/ograf-playground/actions/workflows/ci.yml"><img src="https://github.com/neurixone/ograf-playground/actions/workflows/ci.yml/badge.svg" alt="CI" align="center"></a> ·
  <a href="LICENSE">MIT License</a> ·
  <a href="https://neurixone.com">Made by NeurixOne</a>
</p>

---

## What it does

- **Load a graphic** three ways: pick a ready example, paste the address of a `.ograf.json` manifest, or open a folder from your computer.
- **Edit its data** in a form built from the manifest's schema, with color pickers, drop-downs, lists and checkboxes for GDD types. Or edit the raw JSON.
- **Control it** with Play, Update, Stop and every custom action the graphic declares, with or without animation.
- **Validate the manifest** against the official EBU OGraf v1 JSON schemas, with the exact problems listed.
- **Run a lifecycle check** that sends the sequence a renderer uses, including interrupted actions, and reports each step.
- **Compare timing**: every action is timed and compared with the durations in the manifest.
- **Check on any background**: studio backdrop, transparent checkerboard, green or black.

## Open a folder from your computer

Choose **Open a folder from your computer**, or drop a folder on the page. The Playground stores the files in your browser's cache and serves them to the graphic through a service worker, so ES module imports, fonts and images between files work. Files are never uploaded.

## Link straight to a graphic

```
https://neurixone.github.io/ograf-playground/?manifest=https://example.com/my-graphic/my-graphic.ograf.json
```

The manifest's server must allow cross-origin requests (CORS). GitHub Pages does.

## Development

```bash
npm install
npm run build   # bundles the schema validator into vendor/validator.js
npx serve ..    # serve the parent folder, then open /ograf-playground/
```

`npm test` runs the end-to-end tests in Chromium. They expect a clone of [neurixone/ograf-templates](https://github.com/neurixone/ograf-templates) next to this repository.

## Related

- [NeurixOne OGraf Templates](https://github.com/neurixone/ograf-templates): free graphics to start from
- [Build your first OGraf graphic](https://neurixone.github.io/developers/guides/ograf-quickstart.html)
- [Neurix Live](https://neurixone.com): run OGraf graphics on your live shows and streams

## License

[MIT](LICENSE), Copyright (c) 2026 Neurixmedia LLC. The OGraf JSON schemas in `src/schemas` are MIT, Copyright (c) European Broadcasting Union. EBU and OGraf are names of the European Broadcasting Union. This project is not affiliated with or endorsed by the EBU.
