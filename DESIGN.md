---
version: alpha
name: Tinted Pressing
description: "A warm, light iOS style for a vinyl companion: uncoated cream paper, espresso ink, and records rendered as translucent coloured vinyl that multiplies over the page like a stained gel. Discs tint the type beneath them, darken where they overlap each other, and throw a coloured caustic shadow instead of a grey one. A bookish serif names the music, monospaced capitals carry catalogue numbers, and every control is either a cream paper disc or a solid ink pill."
colors:
  primary: "#2B1C12"
  accent: "#F25A1C"
  light:
    canvas: "#F1E8D8"
    paper: "#FBF5E9"
    sleeve: "#F7EEDC"
    ink: "#2B1C12"
    secondary: "#7D6A57"
    tertiary: "#AD9C87"
    hairline: "#D9CCB6"
    nickel: "#BDB6AA"
    vinyl-persimmon: "#F25A1C"
    vinyl-persimmon-deep: "#B8320A"
    vinyl-bottle: "#0F8577"
    vinyl-bottle-deep: "#075A52"
    vinyl-plum: "#8E2F6B"
    vinyl-plum-deep: "#5C1643"
    vinyl-citron: "#E3B505"
    vinyl-citron-deep: "#A97E00"
    vinyl-cobalt: "#2D55C9"
    vinyl-cobalt-deep: "#173392"
  dark:
    canvas: "#1C140E"
    paper: "#2A1F16"
    sleeve: "#33271C"
    ink: "#F4EBDB"
    secondary: "#B5A28C"
    tertiary: "#7F6E5C"
    hairline: "#43352A"
    nickel: "#8E867A"
    vinyl-persimmon: "#FF7A3D"
    vinyl-persimmon-deep: "#F25A1C"
    vinyl-bottle: "#2FB3A2"
    vinyl-bottle-deep: "#0F8577"
    vinyl-plum: "#C458A0"
    vinyl-plum-deep: "#8E2F6B"
    vinyl-citron: "#F2CB3A"
    vinyl-citron-deep: "#E3B505"
    vinyl-cobalt: "#6F8FF0"
    vinyl-cobalt-deep: "#2D55C9"
typography:
  hero: { fontFamily: New York, fontSize: 68px, fontWeight: 400, lineHeight: 1.03, letterSpacing: -2px }
  display: { fontFamily: New York, fontSize: 40px, fontWeight: 400, lineHeight: 1.2, letterSpacing: -0.8px }
  figure: { fontFamily: New York, fontSize: 38px, fontWeight: 400, lineHeight: 1.0, letterSpacing: -1px }
  title: { fontFamily: New York, fontSize: 31px, fontWeight: 400, lineHeight: 1.2, letterSpacing: -0.7px }
  section: { fontFamily: New York Italic, fontSize: 20px, fontWeight: 400, lineHeight: 1.2 }
  row-title: { fontFamily: New York, fontSize: 19px, fontWeight: 400, lineHeight: 1.2, letterSpacing: -0.2px }
  body: { fontFamily: SF Pro, fontSize: 16px, fontWeight: 400, lineHeight: 1.35 }
  meta: { fontFamily: SF Pro, fontSize: 14px, fontWeight: 400, lineHeight: 1.3 }
  pill: { fontFamily: SF Pro, fontSize: 16px, fontWeight: 600, lineHeight: 1.0 }
  tab: { fontFamily: SF Pro, fontSize: 14px, fontWeight: 600, lineHeight: 1.0 }
  eyebrow: { fontFamily: SF Mono, fontSize: 10.5px, fontWeight: 600, lineHeight: 1.0, letterSpacing: 1.6px }
  timecode: { fontFamily: SF Mono, fontSize: 11px, fontWeight: 500, lineHeight: 1.0 }
rounded:
  sleeve: 2px
  bar: 9999px
  pill: 9999px
  button: 9999px
  tab-capsule: 9999px
spacing:
  screen-margin: 24px
  chrome-margin: 20px
  row-height: 88px
  track-row: 44px
  section-gap: 20px
  tab-bottom: 28px
---

## Project overrides

- **Web desktop + mobile responsive player (`lx-web-music`)**: preserves all existing features (multi-source search, charts, playlists, artists, favorites, recent plays, queue, ikun v6 quality ladder, and word-by-word karaoke lyrics) dressed strictly in Tinted Pressing's paper/ink/vinyl tokens.
- **Default appearance**: Light (`#F1E8D8` cream paper canvas, `#2B1C12` espresso ink), with an optional paper-circle toggle to switch to Tinted Pressing Dark (`#1C140E` canvas, `#F4EBDB` ink).
- **CJK typography**: pairs `"New York", "Songti SC", "STSong", "Noto Serif SC", Georgia, serif` (regular weight 400) for music titles & lyrics with `"SF Pro Text", "PingFang SC", sans-serif` for UI/artists and `"SF Mono", ui-monospace, Menlo, monospace` for catalogue numbers & timecodes.
- **Now Playing detail sheet**: retains the user-approved 2-icon bottom utility dock (Lyrics / Queue) and Sonify SF Symbols control glyphs, styled in espresso ink & cream paper with a translucent coloured vinyl disc peeking behind the album sleeve and a tick-groove scrubber.

# Tinted Pressing

## 1. Visual Theme & Atmosphere

Tinted Pressing treats the screen as a sheet of warm, uncoated paper lying under a window, and every record as a piece of translucent coloured vinyl laid on top of it. Nothing is glossy black. A persimmon pressing lets the page show through; where it crosses the album title, the serif letters stay legible but turn the colour of strong tea; where it overlaps a bottle-green record, the lens between them goes almost brown. Shadows are stained, not grey: each disc drops a soft blur of its own colour down and to the left, as if afternoon light were passing through it.

## 2. Color Palette & Semantic Roles

### Paper and ink
- **Canvas** `#F1E8D8`: the page. Every screen background, and the backdrop every disc multiplies against.
- **Paper** `#FBF5E9`: raised objects only, namely round buttons, the tab capsule, record labels, unselected chips.
- **Sleeve** `#F7EEDC`: printed sleeve stock, half a step between canvas and paper.
- **Ink** `#2B1C12`: espresso, never pure black. Headlines, glyphs, the solid pill, the selected tab.
- **Hairline** `#D9CCB6` at 0.6pt for row separators and cell dividers.

### Vinyl tints (content colour, never chrome)
Each pressing has a tint and a deep: persimmon `#F25A1C`/`#B8320A`, bottle `#0F8577`/`#075A52`, plum `#8E2F6B`/`#5C1643`, citron `#E3B505`/`#A97E00`, cobalt `#2D55C9`/`#173392`.
- The **tint** fills the disc body at 74–82% opacity in multiply and colours chart arcs, bars and swatch dots.
- The **deep** draws grooves, the rim, the currently playing track and played scrubber ticks.
- Only the pressing on the platter may lend its colour to interface text; on a given screen that is one tint at most.

## 3. Typography & Hierarchy

| Role | Font | Size | Weight | Tracking | Use |
|---|---|---|---|---|---|
| Hero | New York | 68pt | 400 | −2.0 | Album title on Now Spinning, set under the disc |
| Display | New York | 40pt | 400 | −0.8 | Screen titles: Crate, Rotation |
| Figure | New York | 38 / 28pt | 400 | −1 / −0.5 | Stat numerals |
| Title | New York | 31pt | 400 | −0.7 | Album title on the pressing page |
| Section | New York Italic | 20pt | 400 | 0 | "Tonight's stack", "Most spun", "Side A" |
| Row title | New York | 19pt | 400 | −0.2 | Records in the crate |
| Body | SF Pro | 16pt | 400 / 600 | 0 | Track names; 600 when playing |
| Meta | SF Pro | 14–15pt | 400 | 0 | Artists, captions |
| Eyebrow | SF Mono | 10.5pt | 600 | +1.6 | All-caps catalogue numbers, counts |
| Timecode | SF Mono | 11pt | 500 | 0 | Durations, side codes (A1, A3) |

Principles: the serif names music, the sans names people and actions, the mono names facts printed on a label. The second half of a title may fall into italic ("Salt Flats *at Noon*"). Serif stays at regular weight; emphasis comes from size and italics, not bold.

## 4. Component & Surface Craft

- **Translucent disc**: a circle filled with a radial gradient of the tint (74% centre, 82% at 0.8r, deep 90% at the rim) in multiply. Grooves are concentric 0.5pt deep-colour strokes from 0.37r to 0.965r with random 10–30% opacity, interrupted by five bare track gaps. A conic white sheen (two opposed wedges, 46% and 30%) is screened over the groove band. The rim gets a 0.8pt deep stroke and a white arc on the lit upper right.
- **Caustic shadow**: the tint at 40% opacity, blurred 0.09r, offset (−0.05r, +0.10r), multiplied. Never a neutral shadow under vinyl.
- **Label**: paper circle at 0.30r, lower third flooded with the tint, one ink rule, mono capitals for side and catalogue number, a canvas-coloured spindle hole.
- **Sleeve**: square of sleeve stock with 2pt corners, a blurred ink shadow at 26%, and a two-ink geometric print (sun over horizon rules, tide arcs, rain dots, diagonal bands, overlapped moons). The disc always peeks from the right edge.
- **Paper button**: 44–48pt paper circle, 0.6pt ink hairline at 10%, ink glyph, shadow `ink 14% / r8 / x−2 y5`.
- **Ink pill**: full capsule, 50pt tall, ink fill, paper label. Its partner is a paper capsule with an ink hairline.
- **Tab capsule**: floating, 60pt tall, 20pt side margins, paper with a soft ink shadow; three items; the selected one is an ink capsule with paper glyph and label.

## 5. Layout, Spacing & Rhythm

- Screen margin 24pt for content, 20pt for floating chrome. No cards and no boxed sections: content sits directly on the page and is divided by 0.6pt hairlines that start at the text edge.
- Now Spinning gives the top two thirds to the record. The platter disc is 480pt wide on a 402pt screen, so it always bleeds off the right edge while its rim stays clear of the header caption; the next record waits half off the top-left corner and overlaps it.
- Tonight's stack is five 152pt discs overlapped by two thirds across a 184pt band. The last row of any list drops its hairline, and nothing may sit under the floating tab capsule at rest.
- Crate rows are 88pt; track rows 44pt; stat cells share one 62pt band split by vertical hairlines.

## 6. Data, Media & Interactive States

- **Groove chart**: the month drawn as a record. Thirty concentric grooves, outermost is day 1, each a 2.3pt round-capped arc starting at twelve o'clock whose sweep is that day's listening time, coloured by the pressing that led the day. A 1pt ink needle line marks the start; total hours sit on the paper label in serif.
- **Bars**: 8pt capsules, tint at 84% with a deep hairline, on an ink 7% track.
- **Scrubber**: 89 vertical ticks read as grooves seen side-on. Played ticks are persimmon-deep with uneven heights, unplayed are ink 26%, track boundaries are taller. The playhead is a 20pt translucent tint disc with a paper centre.
- **Playing**: track title and side code switch to the deep tint, weight 600, with a small waveform glyph. No background highlight.

## 7. Do's & Don'ts

**Do**
- Draw the backdrop, the type and the discs in the same layer so multiply can actually stain what lies beneath.
- Let discs overlap type, sleeves and one another; the overlaps are the signature.
- Tint every vinyl shadow with the vinyl's own colour.
- Keep interface chrome to paper and ink, and let colour arrive only through records.

**Don't**
- Don't render opaque black records, glossy reflections or wood-grain turntables.
- Don't use a vinyl tint as a button fill or tab colour.
- Don't set the serif in bold or all caps; capitals belong to the mono.
