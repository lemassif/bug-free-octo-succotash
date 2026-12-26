# Katie's Field Station

A zoology learning, exploration and travel app, built for Katie as she
chooses a college and a path with animals. It is a plain web app: no
account, no Claude, no app store. Open it in any browser.

**Open it:** `https://lemassif.github.io/bug-free-octo-succotash/zoology/`

It is deliberately not on the arcade menu and does not link back to it: it is
its own app, with its own icon, its own offline cache and its own link to
share. On an iPhone or iPad, open it in Safari, tap Share, then **Add to Home
Screen** and it launches full-screen like any app.

## What is in it

| Section | What it does |
|---|---|
| **Taxonomy Lab** | Five lessons with quizzes (names, the seven ranks, trees not ladders, keying out an insect, why museums keep 148 million specimens). A **3D tree of life** built from the project's species, with a **deep-time slider** from 650 million years ago to today (the "4D" part): drag to spin, pinch to zoom, tap any node. A **drawer-sort** drag game. And the **classification project**. Any species card can be checked against today's classification on iNaturalist. |
| **The classification project** | 191 real species in nine "expeditions" (Rice Creek Backyard, Owls of the Northeast, Insect Orders, The Monarch's World, Roosevelt's Africa, Vet School Rounds, Lake Ontario, Fungi of the Northeast, Showstoppers). Each specimen is placed rank by rank — kingdom, phylum, class, order, family, genus, species — against plausible wrong answers drawn from real taxa. A correct run pins it into her **cabinet** with a museum-style locality label and determination label in her name. Progress, stars and badges persist, so it is a project for a season, not an afternoon. A tenth, **My Own Finds**, lets her search for any species on Earth; its classification is fetched live and it joins the project and the 3D tree. |
| **Dissection Lab** | Sixteen specimens to open in **3D**, step by step, the way a freshman or sophomore lab runs them: earthworm, crayfish, grasshopper, freshwater mussel, squid, sea star, yellow perch, spiny dogfish shark, leopard frog, pigeon, fetal pig, cat, and the sheep heart, sheep brain, cow eye and kidney. Each step says which tool to pick up and where to cut; she **traces the cut with a finger**, the layer opens, and every structure revealed is pinned and named. After the dissection steps, each specimen has **atlas plates** (marked 📖): the whole skeleton bone by bone, the musculature, the artery and vein trees, the cranial and spinal nerves, and for the invertebrates every appendage, mouthpart and fine structure, laid out the way a dissection atlas prints them. **2,290 structures in all**, each with what it is and what it does. The **cat** is the anatomy-and-physiology animal: its steps skin it and work through the superficial and deep muscles of both sides and every limb before opening the body. A **pin test** asks her to find each one (it will not count a specimen finished until she has identified 100% of them), a **lab practical** quizzes by multiple choice or typed answer, and an atlas lists everything by organ system. A primer covers anatomical directions, planes and tools. Real dissection photographs and videos sit on each specimen's About tab. |
| **Insect Studio** | A touchable walk through curating an insect the way the Smithsonian does: relaxing chamber, **tap where the pin goes** (each order is different, and the studio explains a wrong tap), set the height on a pinning block, **spread a butterfly's wings** with sliders until the hind margin is square, pose legs for beetles and bugs, write the two labels, choose a Cornell drawer or a Riker mount. Plus **real pinned specimens from museum drawers**, fetched live for each order, the kit, specimens without killing, pests, and the ethics and the law (including the monarch's proposed ESA listing). |
| **Monarch** | Life cycle with **real photographs of each stage** pulled live from iNaturalist's life-stage annotations; an **animated month-by-month migration map** from Oswego to Michoacán and back over four generations, overlaid with **real monarch sightings for that month** and, on request, the last fourteen days; where the tag goes (tap the discal cell); mimics and cardenolides; how and where to help and see them. |
| **Roosevelt** | The boy with a museum in his bedroom, the timeline, the 1909–10 **Smithsonian–Roosevelt African Expedition on a month-by-month map**, the haul (about 11,400 specimens) and the people, **the Smithsonian's own catalogue of the expedition, read live** (filter by Roosevelt, Kermit, Heller, Mearns, Loring or type specimens; the map shows where each month's specimens were actually collected), the conservation legacy, and the argument about the hunting, told straight. |
| **Owls & Banding** | New York's eleven owls with photographs and **recorded calls that play in the app**; **owls reported near Oswego lately** and this season's saw-whet records on a map; how a saw-whet banding station runs hour by hour; a **UV feather-aging lab** (saw-whet feathers fluoresce pink; age the owl as HY, SY or ASY); a **pellet dissection tray** (drag bones, read the skull); **My pellets**, a record for each real pellet with a photo slot for every stage from whole pellet to rebuilt skeleton, a bone count that lights up a skeleton diagram and works out the fewest animals the bones could have come from, and guides to cleaning, rebuilding and naming the prey; and where to do it for real. |
| **Fungi & Mushrooms** | A collector's notebook. Each find has seven named photo slots (habitat, top, underside, side, base, cut in half, spore print), the notes a camera cannot make, a name looked up live and **tested against her own notes and photographs**, and a label for the dried specimen; the app points out patterns such as gills plus a volva. **Safe to touch?** covers gloves, the few fungi that need more care, and the plants that burn. Also a tappable anatomy diagram with a test, spore prints and what the colours mean, the first cut of every key (what is under the cap), **what is fruiting within 100 km of Oswego, by month, live**, five look-alike pairs, what to do about a poisoning, drying, and clubs. **It never says anything is safe to eat, and nothing added to it should.** |
| **Explore & Travel** | A map of 35 places: colleges, field stations, internships, week-long programs, vet and zoo opportunities, owl banding sites, monarch sites, museums, safaris and expeditions. Each says who it is for and when to act, with the organisation's own link, and shows **what wildlife has been seen there lately**. Katie saves places to **a plan** with a status, and a **year planner** shows which months matter. |
| **Colleges & Careers** | SUNY Oswego, SUNY ESF, Cornell and SUNY Cobleskill side by side; a **visit checklist** of twelve zoology-specific questions with her answers saved per college; the vet path in honest numbers; and careers that use zoology and theatre together. |
| **My Photos** | Every photograph she has added, from every section, in one place. |
| **Field Journal** | Dated notes with photographs, place (optional GPS), weather, species seen (which build a life list), free text, a finger **sketch**, and a log of hours with animals (the thing vet schools ask for). Export as text. |

Daily touches: a **specimen of the day**, a day streak, badges, and a live
feed of research-grade iNaturalist observations within 25 km of Rice Creek
Field Station.

## Her own photographs

Every section has a photo panel, and anything specific has its own album: each
species, dissection specimen, insect order, place, college, journal entry,
mushroom and owl pellet. She can take a picture or choose existing ones, add a
caption, **pin names on the parts**, and then hide the names and quiz herself.

- Photos are stored in that browser only (IndexedDB) and are not uploaded.
- They are resized to 1,800 pixels, roughly half a megabyte each. The hidden
  location a phone writes into a picture is dropped; the date is kept. The app's
  copy is therefore not a substitute for the original in the camera roll.
- Safari can clear a website's stored data after about a week without a visit.
  Adding the app to the **Home Screen** avoids that, but the Home Screen app and
  Safari keep separate storage, so she should choose one and stay with it.
- ⚙︎ → **Export backup file** includes the photos.
- On an iPhone the photo panel warns when the app is open in Safari instead of from
  the icon, and the backup opens the share sheet so it can go to Files. **My
  Photos** carries the step-by-step. Not yet tried on a real iPhone.

## Where the pictures and videos come from

- **Species photographs** are fetched live from the public
  [iNaturalist](https://www.inaturalist.org) API and, as a second source,
  Wikipedia page summaries. Every photo is a real photograph by a named
  person, credited on the card. They are cached in the browser for a month.
- **Sightings, sounds and classifications** are also live from iNaturalist:
  the owls near Oswego, the monarch dots on the migration map, what has been
  seen at each place on the Explore map, owl calls, and the lineage of any
  species she adds herself.
- **Museum specimens** come live from [GBIF](https://www.gbif.org), the
  network museums publish their catalogues through: the Smithsonian's
  records of the 1909–10 expedition, and pinned insects from many museums.
- **Dissection photographs and extra film clips** are searched live on
  Wikimedia Commons.
- **Videos** are YouTube videos, each checked to exist when the app was
  written and checked again in her browser every time a page opens: a
  removed video drops off the page instead of showing a dead player.
  Nothing plays until tapped; each card also links to the video page and to
  a YouTube search for the topic.
- **Maps** use Leaflet and OpenStreetMap tiles.

The 3D dissection models are drawn by the app itself, so they work offline.
They are teaching diagrams in three dimensions, not scans of real animals:
positions and proportions are simplified so that every structure can be
seen and touched. The real photographs on each About tab are there to close
that gap, and nothing replaces the real lab.

“Every structure” here means every structure a full dissection atlas names
and that can be seen with the naked eye or a dissecting microscope, plus the
few microscopic ones a first course always teaches (the nephron, the
conducting system of the heart). It does not go down to tissues and cells.

So: photographs, maps and videos need a connection. Everything else — the
lessons, the project, the dissection lab, the studio, the labs, the journal — works offline
once the app has been opened once (it ships its own service worker, like
Chance Academy).

## Where her progress lives

Everything lives in the browser that wrote it (`localStorage`, and IndexedDB
for her photographs); nothing is
sent anywhere. To keep it safe or move it to another phone or laptop, use
⚙︎ → **Export backup file**, then **Import backup** on the other device.
The settings also hold her name and the collector name that goes on
specimen labels.

## Things to check before planning around them

Dates, fees and eligibility in the Explore section are from the most recent
cycle found when the app was written (November 2026). Every card says so and
links to the source. Two that matter most for a senior who turns 18 this
year: the Smithsonian **NHRE** internship (students admitted to college but
not yet started are eligible; deadline has been mid-January) and the
**Student Conservation Association** national crews (ages 15–19, graduating
seniors included, free).

One correction to the family lore: Rice Creek's banding is **songbird**
banding (chickadees, sparrows, warblers; a cardinal colour-banding study).
The nearest **saw-whet owl** banding station is Braddock Bay Bird Observatory
in Hilton, near Rochester, about an hour and a half from Oswego, which runs
public owl-banding nights every fall. Both are on the map.

## What the fungi and pellet pages rest on

Checked on 25 December 2026. No mycologist has reviewed them.

- **Species features** (the checklists in `data/fungi.js`): MushroomExpert.com
  species pages for most of the 27. Russula emetica, the yellow morel and Frost's
  bolete came from University of Wisconsin, Michigan State, Missouri Department of
  Conservation and similar pages.
- **Touching**: *Dermal absorption and toxicity of alpha amanitin in mice*
  (Cutaneous and Ocular Toxicology, 2014); the North American Mycological
  Association's poisoning syndromes page; a 1991 case report on rashes from
  *Suillus*; CDC's 1994 puffball report; NY DEC on hogweed and wild parsnip.
- **False morels**: WHO poisons monograph G029; Dirks and others, Mycologia, 2023.
- **Photo-naming apps**: Clinical Toxicology, 2023 (78 specimens, best app 49%).
- **Pellets**: CDC guidance and the 2005 paper on the 2001 school outbreaks;
  US Fish & Wildlife Service policy 724 FW 2; National Park Service Conserve O
  Gram 11/7 on bone and bleach; published skull keys.

Not confirmed against a source: the vertebra and rib counts (the app says
"about"), some general anatomy text, and iNaturalist's present family names. The
club websites were confirmed through search results, not opened.

A name in **My finds** cannot be marked as passing until the notes, the key
photographs and every listed feature agree with it, and the page still asks for a
person to confirm it. Passing is never a reason to eat anything.

## Files

```
zoology/
  index.html            shell and script order
  app.css               shared styles (light and dark)
  manifest.webmanifest, icon-*.png, sw.js
  data/species.js       the 191 species, their classification and field notes
  data/places.js        the 35 places on the Explore map
  data/videos.js        the video lists
  data/fungi.js         mushroom anatomy, spore colours, groups, look-alikes
  data/dissect/core.js  the shape vocabulary the specimens are written in
  data/dissect/*.js     one file per specimen: steps, cuts and every structure
  data/dissect/atlas/*.js  the atlas plates added to each specimen
  js/store.js           persistence, export/import
  js/media.js           iNaturalist / GBIF / Wikimedia / Wikipedia / YouTube helpers, with caching
  js/photos.js          her photographs: storage, panel, viewer, labels, backup
  js/myphotos.js        the My Photos page
  js/fungi.js           Fungi & Mushrooms
  js/pellets.js         My pellets (a tab of Owls)
  js/app.js             routing, home, settings, badges
  js/taxonomy.js        lessons, project, drawer sort, cabinet, 3D tree page
  js/tree3d.js          the Three.js tree (uses ../three.module.min.js from the repo)
  js/dissect.js         Dissection Lab pages: gallery, steps, pin test, practical, atlas
  js/dissect3d.js       the Three.js dissection engine
  js/insects.js, monarch.js, roosevelt.js, owls.js, explore.js, college.js, journal.js
```
