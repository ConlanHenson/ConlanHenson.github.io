# ConlanHenson.github.io

Source for [conlanhenson.github.io](https://conlanhenson.github.io), a portfolio built with Jekyll and published by GitHub Pages. Every push to `main` rebuilds the site in about a minute.

## How the site is put together

| Path | What it is |
| --- | --- |
| `index.html` | Home page, set like a title page: portrait, contents, the Fractal Explorer's plates, more projects |
| `projects.html` | Projects page, generated from `_data/projects.yml` |
| `about.html` | About the author: education, focus, recognition and earlier roles |
| `grateful-dead.html` | Today in Grateful Dead History. `assets/js/dead-history.js` asks [Relisten's public API](https://relisten.net) for the shows played on the visitor's date each time the page opens, so it never needs updating |
| `grateful-dead/rig.html` | The Rig and the Wall of Sound: Garcia's buffered guitars, the in-guitar effects loop and the Wall of Sound, with simulations in `assets/js/rig.js` |
| `404.html` | Page shown for broken links |
| `fractals/index.html` | The Fractal Explorer, a standalone app with no Jekyll layout |
| `controls/` | Systems and Controls, Demystified: the hub page (`index.html`) and one page per lesson |
| `fe/index.html` | FE Electrical and Computer, Demystified: a study guide to all 17 topics on the NCEES exam, one topic shown at a time |
| `fe/connections.html` | How It All Connects: why differential equations describe physical systems, natural and step response, dots and crosses, F = ma as a circuit, and the body as a control system, with simulations in `assets/js/connections.js` |
| `_includes/fe/` | One file per FE topic: the picture, from scratch, shortcuts, exam-style problems, the recipe, traps and handbook search words |
| `_data/navigation.yml` | Tabs in the header |
| `_data/projects.yml` | One entry per project |
| `_data/lessons.yml` | The lessons, in order: title, one-line idea, card image. Drives the hub page and the previous/next links |
| `_data/fe.yml` | The 17 FE topics in exam order, with how many questions each can have. Drives the weights chart and the topic picker |
| `_layouts/default.html` | Shared page frame (head, header, footer) |
| `_layouts/lesson.html` | Lesson frame: title, big idea, jump links, previous/next, and the lesson's script |
| `_includes/` | Header, footer, the project card, and the sub-menus for the Grateful Dead and FE pages |
| `assets/css/site.css` | The page itself: type, margins, running head, contents, plates and figures, laid out like an engineering textbook from about 1970. Light and dark color schemes |
| `assets/css/poster.css` | The poster theme (pages with `poster: true`): the same layout on cream paper with the cover's inks |
| `assets/js/poster.js`, `assets/js/poster-letters.js` | Draws the poster covers and the round badges beside the headings. Each cover is an engineering drawing (a field map, sound wavefronts, a damped wave) printed in two ink blends, with its title bent to follow the same lines. The letter shapes are in the second file |
| `assets/fonts/` | The site's typefaces, served from here so no page depends on an outside font service. Credits and licences are in `LICENSES.txt` |
| `assets/css/lab.css` | Styles for the Controls section: lesson pages, simulations and the small math kit |
| `assets/css/fe.css`, `assets/js/fe.js` | The FE page's styles, its topic switcher and answer checking, and its eight study tools (normal curve, economics factors, RLC phasors, aliasing, power factor, subnets, number converter, Karnaugh maps) |
| `assets/js/lab/lab.js` | Shared helpers for the simulations (canvases, plots, dragging, the walkthrough player, video embeds) |
| `assets/js/lab/<lesson>.js` | One simulation script per lesson, named after the lesson's id |
| `assets/img/` | Artwork, link-preview images and icons |

## Add a project

1. Put a picture in `assets/img/`. A 16:10 image around 1200 x 750 fits the card best.
2. Add an entry at the top of `_data/projects.yml`, copying the fields from an existing one.
3. Commit and push. The Projects page and the home page pick it up on their own.

## Add a lesson to Controls, Demystified

1. Add an entry to `_data/lessons.yml` in the place it belongs in the learning order, and renumber `num` so they count 1, 2, 3...
2. Create `controls/<id>.html` with `layout: lesson`, `lesson: <id>`, `permalink: /controls/<id>/` and `lab: true`, copying an existing lesson. Keep the section ids (`picture`, `play`, `scratch`, `shortcuts`, `example`, `recipe`, `traps`, `watch`) so the jump links work.
3. Write its simulation in `assets/js/lab/<id>.js` using the helpers in `lab.js`. The lesson layout loads it automatically.
4. Save a 960 x 600 card image as `assets/img/controls/card-<name>.webp`, plus a `-dark.webp` version for dark mode. The current ones are the lesson's own drawing without its labels.

Math is plain HTML: `<var>` for variables, `<div class="eq">` for a displayed equation, `<span class="fr"><span>top</span><span>bottom</span></span>` for a fraction and `<span class="mx">...</span>` for a matrix (set `style="--c:3"` for three columns).

## Edit an FE topic

1. Each topic is one file in `_includes/fe/`, included in order by `fe/index.html`. Keep its section id as `t-<id>`, matching its entry in `_data/fe.yml`.
2. An exam-style problem is a `<div class="callout worked fe-q" data-answer="B">` holding buttons with `data-l="A"` to `data-l="D"`. Give each wrong choice a `data-why` that says what mistake it came from; the page shows it when that choice is picked. The solution goes in `<details class="fe-sol">`.
3. The topic switcher, the previous and next links, and the answer checking are added by `assets/js/fe.js`, so a new topic needs no script changes.

A page can load one extra stylesheet by naming it in its front matter, as `css: fe` does for `assets/css/fe.css`.

## Add a poster page

Set `lab: true` and `poster: true` in the front matter, then open the page with a cover:

```html
<header class="cover wrap">
  <div class="cover-plate">
    <canvas data-cover="ringing" data-lines="First line|Second line" data-lines-tall="First|line|Second|line" aria-hidden="true"></canvas>
    <h1 class="cover-title">First line second line</h1>
  </div>
  <p class="cover-note"><span class="no">Plate 1.</span> What the drawing shows.
    <button class="linkish cover-play" type="button">Pluck it</button></p>
</header>
```

`data-cover` picks the drawing: `dipole`, `column` or `ringing`. A `|` starts a new line of lettering, and `data-lines-tall` is the version for phones. The `h1` holds the real title for screen readers, search engines and browsers without scripts.

## Add another standalone app

Give it its own folder with an `index.html` that has no front matter (Jekyll then copies it as is). To show it as a tab in the header, add it to `_data/navigation.yml`.

## Preview locally

```sh
bundle install
bundle exec jekyll serve
```

Then open http://localhost:4000.
