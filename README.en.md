# Tianming Star Chart

**English** · [简体中文](README.md) · [繁體中文](README.zh-Hant.md)

Find the Big Dipper, follow its two pointer stars to Polaris, then see the same sky through the eyes of Chinese stargazers. Tianming Star Chart pairs an interactive map with *Cilin*, a collection of classical Chinese writings on the stars. The name *Tianming* (天命) means “the will of Heaven.”

**Get started** — Download and extract the project, then open `index.html` in a browser. It works offline on desktop and mobile. No account or installation is required.

https://github.com/user-attachments/assets/b82672f0-5f52-4771-8f61-1d19a057f522

<!-- public-links -->

![The Northern Dipper highlighted on the Chinese star map. Its seven stars appear in the side panel.](docs/preview-en.png)

## Try three familiar sights

- **The Big Dipper.** Search for `Big Dipper`, `Bei Dou` or `北斗`. Select Dubhe to see its altitude and azimuth for your location. In the Chinese sky the seven stars form the Northern Dipper. In **Star lore**, expand **Observing tips** to see which way to look from your location at the time you chose.
- **Vega.** Search for `Vega` and choose **Read in Cilin**. You’ll meet the Weaver Girl, who crosses the Milky Way to see the Cowherd in the story of the Qixi festival.
- **Orion’s Belt.** Search for `Orion` to find the Three Stars mansion. Open **Star lore** to see how a play on the name *Shēn* turns those three stars into military advisers.

Use **3D** to rotate the celestial sphere. Choose **Local sky** to see what’s above your horizon. Select the date to set a time down to the second, or choose **Live** to follow the sky in real time. **Compare** lets you put two dates or two historical charts side by side.

The language menu offers English, Simplified Chinese and Traditional Chinese. A link can request a language. Otherwise, the site uses your saved preference or the first supported language in your browser settings.

## Reading the Chinese sky

An *asterism* is a named pattern of stars. In Chinese astronomy, some consist of just one star. A pattern can represent anything from a palace guard to a kitchen. Select one to see its members and follow it into the book.

The inner ring marks the 28 lunar mansions. Their boundaries follow the right ascensions of their reference stars, so the divisions have different widths. The outer ring marks twelve equal sky sectors. Select a sector to see its name, its traditional association with a region on Earth and the objects it contains.

![An English reading note on the Northern Dipper above the original Chinese passage in Cilin](docs/reader-en.png)

## A reader’s guide to *Cilin*

New to Chinese star lore? Open **Star lore → Browse English notes** to explore 706 readings by topic. Try **Big Dipper**, **Weaver Girl** or **Orion’s Belt**. You can also search for an English phrase, a star name or a passage number.

For a closer look, open **Star lore → Asterisms → Northern Dipper**. You’ll see the following line from Volume 1, passage 11.

> 北斗为木杓  
> The Big Dipper looks like a wooden ladle.

Four stars form the bowl. Three trace the handle. Open the menu below the reading and choose **Life and death · P32**. Now the same seven stars have the power of an imperial official. Select **Read in context** to see the Chinese line highlighted in the book. **Find this line** takes you straight to the highlighted words in a long passage.

The full prologue and all 60 volumes remain in classical Chinese. **English reading** pairs selected lines with an English rendering, often followed by a note on imagery, wordplay or historical beliefs. All 303 linked entries, all 360 degree headings and all 13 verse collections have selections. Some entries share the same passage. The map also offers 321 English asterism descriptions with pinyin, including patterns with no confirmed passage in the book.

| Section | What to try |
| --- | --- |
| Asterisms | Search by name or pinyin. The labels distinguish headings, mentions, group names and related passages. Use **Read in context** to return to the volume. |
| Degrees | Enter `Well 18` or `Jing 18`. Compare the readings for one degree across volumes. Each of the 3,875 entries has a short guide to the opening words. |
| Verse | Browse 3,336 groups of verses and commentary. A group can contain several poems. |
| Diagrams | Select one of twelve sections in each of the nine diagrams. The list below or inside the diagram gives the names in Chinese and English. |
| Full text | Try `wooden ladle` or `mulberry` to search the English notes. Enter a Chinese phrase, an English star name or `P32` to search the book itself. Select a passage number to bookmark it in this browser. |

Open **Key terms in English** or **English notes & terms** below a passage to see words from that passage, their pronunciation and what they mean in context. Follow a linked star name to explore its own entry. **How to read Cilin** explains the layout and suggests a few places to begin.

The full text has 43,740 numbered passages, including headings and diagrams. Searches ignore punctuation and can cross paragraph breaks within a volume. For names shared by more than one asterism, read the surrounding text to check which one is meant. The two asterisms called Minister of Works have separate entries under the Legs and Chariot mansions.

Volume 39 reads as a continuous essay. Three places lack a distinct heading in the text used here — Well 29 in volume 12, the opening degree of Willow in volume 24 and Encampment 17 in volume 46. To explore those passages, open the surrounding text.

## Controls and sharing

| Action | Control |
| --- | --- |
| Rotate or pan | Drag or use the arrow keys |
| Zoom | Scroll, pinch or use `+` and `-` |
| Search by star, asterism, HIP number or sector | `/` or `Ctrl/Cmd + K` |
| Reset view, toggle full screen or open layers | `R`, `F` or `L` |
| Measure the angular distance between two points | `M` |
| Play or pause time | Space |
| Close a panel or return to the map | Escape |

On the web, use the link icon beside an asterism to share its map or reading. Links include the language, chart and selected asterism. Each visitor sees the sky for their own settings. A local file hides the copy control until a public site address is configured.

Append one of these examples to a page address.

- `?lang=en&star=big-dipper` opens the Northern Dipper.
- `?lang=en&star=vega&view=lore` opens the Weaver Girl in *Cilin*.
- `?lang=en&star=orion&chart=song&view=lore` opens the Three Stars entry using the Song chart.

## How positions are calculated

- The modern chart is the default. The Song and Qing charts use different memberships and connecting lines. All three calculate the stars’ positions for the selected date.
- Set your city or enter latitude, longitude and the UTC offset. The offset is fixed. Adjust it for daylight saving time when needed. Dates from 1600 through 2199 are supported.
- Azimuth runs clockwise from true north. Altitude uses the geometric horizon. Right ascension, declination, altitude and azimuth are topocentric. Ecliptic coordinates, mansion positions and asterism matches are geocentric.
- The closest asterism is measured to the nearest member star or connecting arc on the sphere. The default cutoff is 10°. You can change it in **Chart settings**. Small differences can change the result near a boundary.
- In this chart, Jidu is the Moon’s true ascending node. Luohou is the opposite node. Yuebei is the mean lunar apogee, projected from the inclined lunar orbit. Ziqi follows a uniform rate by convention. These four are calculated points. The Moon’s texture and phase are rendered separately. Symbol sizes are for legibility.
- The traditional Life point starts at the Sun’s longitude during the hour of Mao and advances 30° per two-hour period. The Body point follows the Moon’s longitude. The twelve houses are equal. The historical interpretations in *Cilin* describe traditional beliefs.

## Development

The site uses plain HTML, CSS and JavaScript. All charts, images and text are bundled locally. To run a local server, use `python3 -m http.server 8080 --bind 127.0.0.1` in the project directory and open [the local page](http://127.0.0.1:8080/?lang=en).

The tools use the Python 3.9+ standard library. The tests use Node.js 20+.

```sh
node --test tests/*.cjs
python3 tools/data.py check
python3 tools/pack.py -o tianming.html
python3 tools/book.py -o cilin.sqlite3
```

The last two commands produce a standalone HTML file and a SQLite copy of the Chinese book. The database export leaves an existing file untouched. Passage numbers start at 1. Volume 0 is the prologue. The [Chinese documentation](README.md) includes the schema conventions, SQL examples and the data editing workflow.

English readings live separately in `data/reading-en.js`. Each row contains a passage number, an exact Chinese excerpt, an English reading and an optional comment. The indexes refer to rows by their zero-based position. If a passage changes and its excerpt no longer matches, `js/readings.js` withholds the note. Run the tests after editing either file.

## License

The [custom license](LICENSE) permits personal, noncommercial study and local use of the project, including local modifications. Retain the copyright and license notices. Redistribution, public deployments, republishing a reskinned version, incorporating substantial parts in another public project and commercial use require prior written permission. The Chinese agreement contains the full terms.

Third-party software, star data, textures, texts and indexes are subject to their own terms and applicable law. See [third-party notices](LICENSES/) and the notices in the bundled libraries.

<!-- further-reading -->
