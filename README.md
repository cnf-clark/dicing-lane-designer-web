# Dicing Lane Designer

Design a wafer dicing-lane (street) layout and export it as a **GDSII** file or a
**1-bit BMP** lane mask &mdash; entirely in the browser, with no server involved.

Enter a wafer diameter, die size, and street width; the grid auto-fits the wafer
(centered on either a die or a street intersection) and the preview shows which
dies actually land on it, including the standard flat or notch.

## Exports

| Format | Contents |
| --- | --- |
| GDSII | Lane geometry on layer 0, wafer outline on layer 2, cell `TOP`, 1 nm grid. |
| BMP | 1-bit lane mask over the full outer rectangle, at a chosen &micro;m/pixel resolution and lane polarity. No wafer outline &mdash; that is a reference annotation, not pattern to expose. |

Both are written byte-by-byte in TypeScript with no runtime dependencies, so the
output is deterministic and unit-testable.

BMP resolution is user-chosen because file size is quadratic in it: a 100 mm
wafer is 100,000 &micro;m across, so 10 &micro;m/px gives a ~10k x 10k image
(~14 MB at 1 bit/px) while 1 &micro;m/px would be over a gigabyte. The panel
reports the resulting dimensions and size up front, refuses anything past a hard
limit, and warns when the streets are too thin to resolve cleanly at the chosen
resolution.

## Analytics

The deployed site embeds [GoatCounter](https://www.goatcounter.com/) to count
visitors: pageviews, unique visitors, referrers, and country-level location. The
visitor's IP is used only to derive the country at the edge and is not stored; no
cookies are set and no personal data is collected. The tracker never counts
`localhost` or `file://` sessions and filters bot traffic on its own. Anyone can
opt their own browser out by appending `#toggle-goatcounter` to the URL.

## Development

```
npm install
npm run dev        # vite dev server
npm test           # vitest
npm run typecheck  # tsc -b
npm run lint       # eslint
npm run build      # tsc -b && vite build -> a single self-contained dist/index.html
```

The production build inlines all JS and CSS into one `dist/index.html`, so the
tool can be shared or run straight off the filesystem.

## Origin

A port of the `dicing_lane_designer` Python CLI. The geometry and auto-fit math
follow that tool's modules directly; the per-screen prompt flow is replaced by a
single reactive derivation from the current form state.

## License

Code is licensed under the [Apache License 2.0](LICENSE). The embedded Open
Sans font remains under the SIL Open Font License 1.1 (see `src/index.css`),
and the CNF logo is not covered by this license.
