# Provenance des visuels originaux

## Les corps du Nœud · 2.0.0

Les treize créatures sont sculptées en JavaScript dans [anatomy.js](../src/game/anatomy.js) avec les surfaces paramétriques de [sculpt.js](../src/game/sculpt.js). Le bestiaire dessiné du Nœud sert de référence pour conserver les silhouettes et les insignes. Les gants, les composants des armes, les réserves, les projectiles et les stations proviennent de [armory.js](../src/game/armory.js). Les reliefs architecturaux et les débris des sept secteurs viennent de [ruins.js](../src/game/ruins.js). Ces maillages sont construits dans le moteur WebGL 2. Les vues des trois variantes de l’atelier sont recalculées depuis les modèles du jeu avec [weapon-plates.mjs](../tools/weapon-plates.mjs).

Les deux albédos ci-dessous sont des créations originales réalisées avec **OpenAI Image Generation** à partir de texte, puis encodées en WebP. Les dimensions des échantillons décrites dans les consignes donnent l’échelle recherchée pour la texture. Il s’agit d’images de synthèse.

- [Cuir · hide.webp](../assets/hide.webp) pour les gants, harnais, poignées et courroies.
- [Lin · weave.webp](../assets/weave.webp) pour les manches, épaisseurs des habits et voiles.

Les [huit cartes de relief](../tools/bake-relief.mjs) dérivent des six albédos de la 1.9.1 et de ces deux ajouts. Chaque PNG associe les composantes X et Y de la normale, la rugosité et l’occlusion locale. Les canaux sont estimés séparément à partir du grain et de la structure du matériau. Les [ombres de proximité sur les personnages et les armes](../src/game/patina.js) sont calculées hors ligne à partir des maillages en pose de référence, en projetant leurs triangles depuis 88 directions avec [bake-patina.mjs](../tools/bake-patina.mjs).

### Consigne du cuir

> A single square seamless PHOTOGRAPHIC ALBEDO TEXTURE for physically based 3D rendering, entire frame a continuous close-up surface of a 24 cm wide swatch of heavily used vegetable-tanned oxhide, neutral medium-dark umber taupe. Straight down orthographic scan, parallel polarized diffuse even lighting, edge to edge, full bleed. Supple matte leather grain with densely detailed irregular pebbled pores, tiny diagonal crease networks, fine shallow stress fractures, patches of rubbed and burnished grain at differing scales, spare pale scratch marks and oils worn deep into the pores, believable minute tone and patina variation across the whole tile. Cleanly resolved tactile high frequency detail like a high-end forensic reference material scan. Muted natural brown-gray mid values with lifted shadows. Flat, seamless and repeatable in both axes. No lighting gradient, bevel, edges, border, white, horizon, hem, seam, stitching, cuts, motif, embossed design, large folds, props, vignette, dark corners, watermark, text, letters or labels. Exactly one uniformly flat albedo material map, no grid, no sphere, no normal map.

### Consigne du lin

> Single square photoreal tileable 3D game material ALBEDO, a flat 26 cm wide swatch of ancient densely woven, slightly distressed unbleached linen canvas. Orthographic material library capture looking perpendicular to the surface. Full frame everywhere. A muted ash-beige, taupe grey medium tone natural fabric with irregular individual flax fibres, patchy thread wear, sparse pulled lint, tactile crossweave, tiny unstaged flaws, faint darker umber discoloration mottling and a few fine loose threads. Genuine woven warp and weft in contact with one another, subtle as in a museum conservation photograph of old unpatterned church robes. Tiny weft threads should be sharply resolved, very evenly dispersed. No directional lighting, neutral shadowless cross-polarised exposure, no vignette or gradient. Seamless uniform surface on all edges. No objects, hem, seams, folds, fringes, stitching lines, ornamental motifs, lines, symbols, larger patterns, grid of samples, text, numbers, watermarks or borders. Just one flat textile color texture with authentic wear. Continuous full bleed, tileable in both axes.

## Matières · 1.9.1

Six surfaces originales ont été créées pour ce jeu avec OpenAI Image Generation. Les descriptions ci-dessous résument les consignes. Leur aspect s’inspire de photographies sous lumière diffuse. Aucun relevé physique de matériau n’a servi de source. Les six cartes carrées de 1 254 pixels de côté sont encodées en WebP à qualité 0,88 dans Chrome. La planche des trois armes de l’atelier a été rendue à nouveau dans WebGL.

| Fichier | Motif et usage |
|---|---|
| [iron.webp](../assets/iron.webp) | Quatre plaques boulonnées, dépôts de calamine et rouille sur les bords. Sol et parois du Sanctuaire et du Cœur. |
| [sutures.webp](../assets/sutures.webp) | Dalles calcaires fendues, dépôts minéraux et agrafes de fer. Nef et Chapelle. |
| [grate.webp](../assets/grate.webp) | Quatre grilles de drainage, fentes arrondies et patine de zinc. Ossuaire, Atelier et Galerie. |
| [receiver.webp](../assets/receiver.webp) | Acier phosphaté usé, stries de fabrication et fines rayures. Armes, armures et charpentes. |
| [membrane.webp](../assets/membrane.webp) | Fibres de membrane fictive, capillaires sombres et filaments clairs sur les chairs et les parois vivantes. |
| [ivory.webp](../assets/ivory.webp) | Ivoire mat, fissures et points de patine. Masques, os et reliquaires. |

Le [shader des matières](../src/core/engine.js) estime le relief à partir des variations de luminosité. La rugosité apparente dépend de la matière et de l’usure. Les stries du métal, les fibres de la peau et les pores des masques disposent chacun de leur propre échantillonneur.

## L’atelier de dépose · 1.9.0

Les trois armes de la [planche de l’atelier](../assets/variants.webp) sont des vues des [modèles WebGL du jeu](../src/game/weapons.js). La commande `node tools/weapon-plates.mjs` permet de la recalculer avec Chrome et les textures locales. La planche réunit la Scie de dépose, le Lance-grenades de confinement et la Lunette d’écho dans cet ordre. Les effets de zone et la ligne de visée utilisent la géométrie du moteur. Les trois tirs et sept signaux de mécanique sont synthétisés par [Web Audio](../src/core/audio.js).

## Le Quart fantôme · 1.6.0

- Quatre environnements géométriques propres au jeu dans [quarter-arenas.js](../src/game/quarter-arenas.js).
- Quinze gravures vectorielles originales générées en code dans [quarter-art.js](../src/game/quarter-art.js). Quatre paysages, huit pièces du dossier, deux boss et le ruban de fin.
- Treize modèles articulés par pivots dans [entities.js](../src/game/entities.js). Les volumes de combat sont traités séparément des pièces de rendu.
- Les sons proviennent du graphe Web Audio local. Les transmissions de la version sont écrites. Aucun enregistrement de comédien ni échantillon tiers embarqué.

## Les veilleurs de fer · 1.5.0

Les onze modèles de créatures, leurs mouvements, les six armes articulées, les arches et les potences sont des géométries procédurales originales du jeu. Les nouvelles ombres, la patine, les poussières et l’iris sont produits en temps réel à partir des données locales. La fiche de secteur réemploie les paysages de la planche `chapters.webp`. Cette édition conserve les huit planches et les quatre matières de la 1.4 sans ajout de ressources tierces. Aucun rendu de galerie n’est utilisé en remplacement du modèle en combat.

## Nœud 07 — illustration d’écran-titre

- Fichier : `assets/nexus-keyart-v1.png`.
- Création : 31 août 2026, outil intégré OpenAI Image Generation, génération nouvelle sans image source.
- Usage : illustration d’ambiance pour l’écran-titre ; ne représente pas une capture du gameplay.
- Original généré conservé sans retouche ni recadrage. Aucun asset d’une autre licence n’a été utilisé.
- La géométrie des arènes, les modèles et les shaders sont réalisés dans le moteur WebGL 2 du jeu.

### Prompt final

```text
Use case: stylized-concept.
Asset type: original production key art background for the title menu of the existing independent survival-horror FPS NEXUS OF TORMENT — Liturgie nerveuse, not a gameplay screenshot, not a UI mockup.
Primary request: a restrained, polished, ominous illustration of the Node 07 containment chamber, an underground industrial sanctuary built around a faceted biological polyhedron which has learned to become a threshold.
Scene: monumental blackened iron ribs and angular buttresses framing a suspended many-sided crimson containment core. Sparse nerve-like copper-red filaments and surgical cable conduits connect the core to the industrial architecture. A narrow pale cyan line of confinement light opposes the red glow. Subtle low mist and particulate ash establish depth, no excessive gore.
Style: premium hand-painted dark science-fiction game key art with crisp angular silhouettes, worn matte iron, restrained faceted forms and rich tactile surface detail. Original architectural design, no reference to any existing franchise or artist. Grounded industrial ritual horror, not medieval fantasy.
Composition: landscape 16:9. The core and the strongest readable architecture occupy the upper-right region, around 70 percent across and 35 percent down. Left 45 percent is quiet nearly-black iron shadow with layered atmospheric depth so the existing large title remains legible. Lower half quieter because opaque menu panels overlay it. Dramatic depth, no busy collage.
Palette: charcoal black #090608, iron gray, oxblood #a7272e, faded amber #d69a55, sparse cold cyan #65b7bd. Clear highlights on the core and readable midtones in the right-hand architecture; preserve darkness without crushing every surface to black.
Constraints: no text, no lettering, no numbers, no logos, no watermark, no people, no guns, no pasted HUD, no stock symbols, no copyrighted motifs. One cohesive full-bleed image.
```

## Dossiers du Nœud · 1.4.0

Douze créations originales produites avec OpenAI Image Generation pour cette édition. Chaque planche ou matière a été générée à partir du texte reproduit ci-dessous. Le moteur lit huit planches par cellules et applique quatre textures sur les modèles 3D. Le [relevé de production](PROGRESSION.md) détaille les usages et les tailles de chaque fichier.

Les fichiers distribués ont été encodés en WebP à la définition de génération via le canevas de Chrome, avec une qualité de 0,84 et conservation de la transparence. Les planches sont intégrées par CSS. Les portraits restent décoratifs et les noms, descriptions et indications sont rendus en texte. Les quatre matières disposent de niveaux de détail produits par WebGL. Les douze fichiers font partie du cache hors ligne.

### [`assets/faces.webp`](../assets/faces.webp)

```text
Use case: stylized-concept. A single 3:2 landscape sprite atlas with SIX square illustrated portraits, exactly 3 columns by 2 rows. Equal square cells, each fills one sixth of image, no frames or gaps. Painted dramatic busts for an original industrial survival horror game in deep shadow against near black atmospheric iron walls, tactile chipped enamel, faded amber, oxblood red cables and sparse cyan edge light. TOP row left to right: Bulwark, broad operator in heavy matte iron blast suit with enormous shoulders, enclosed flat steel helmet with narrow horizontal amber visor; Executioner, fleet combat operative in scuffed deep crimson faceplate with angular slits and twin black air filters; Occultist, hooded teal containment specialist with long bone white triangular ceramic face mask, trailing copper wires, glowing cyan eyes. LOWER row left to right: an ominous rectangular industrial intercom box with speaker grille, red status dot and camera lens; maintenance technician Ilan Sere, weathered adult male in his 40s, medium brown skin, stubble, dark cropped curls, workshop goggles pushed up on forehead and ochre overalls, weary and determined, looking over shoulder; neurophysiologist Dr Maëlle Vey, middle-aged woman with dark hair streaked silver tied back, sallow face in cyan instrument light, pale medical high collar, resolute ambiguous expression. Center each face and shoulders perfectly in its own 1:1 square, breathing room for crops. Original painterly character key art with graphic silhouettes, believable proportions and loose brush textures. No text, numbers, logos, borders, UI, watermarks or weapons.
```

### [`assets/bestiary.webp`](../assets/bestiary.webp)

```text
Use case: stylized-concept. A single square sprite atlas of illustrated bestiary portraits, a precise grid of THREE COLUMNS and FOUR ROWS (12 equally sized horizontal portrait cells exactly, edge-to-edge without gaps or frames), each cell on separate near-black smoky iron background, each monster's head and upper shoulders centered with a little breathing room. Each cell works independently when cropped. Concept art for a wholly original ritual industrial horror FPS, highly readable graphic silhouettes, painted black iron machinery, ivory enamel, copper cables, oxblood red lit nerves, piercing tiny amber eyes and restrained side lighting. Beautifully detailed brushwork with visible wear. Different profiles. Row 1: a stitched humanoid eyeless ceramic mask with thick vertical sutures; a hooked butcher machine with curved meat hook looming by its head; a hovering adult skull turbine with red membrane wings. Row 2: a towering confessor in red pointed metal hood with a single narrow eye; a heavy grinder brute in a circular saw helmet with a blunt round grille; a faceless armored reliquary soldier with a rectangular brass chest shield. Row 3: a living bronze bell creature with teeth in bell; a slim assassin in a shredded mauve veil and split white mask; three screaming adult masks on one neural root. Row 4: a hulking black iron gatekeeper with angular twin horns and red furnace eye; a levitating skeletal archdeacon with a tall branching copper nerve crown and cyan eyes; a suspended red many-faceted biological polyhedron wired with black cables. Dramatic premium dark game paintings. NO text, glyphs, letters, labels, borders, brand, logo, watermark, excessive gore or recognizable characters.
```

### [`assets/weapons.webp`](../assets/weapons.webp)

```text
Use case: stylized-concept. A 3:2 landscape sprite atlas of six collectible original weapons from an industrial ritual horror FPS. Arrange exactly 2 columns x 3 rows, each individual wide prop strictly side-on and fully contained in one imaginary equal grid cell. Pure near-black background, even 10 percent margin around each item. No borders, no hands, no text, no marks, logos, numerals or UI. Weapons point right. Left to right, top to bottom: a rugged charcoal gray carbine assault rifle with amber stripe and medium magazine; a heavy double tube pump shotgun with worn crimson ribbed grip and long barrels; a compact black submachine gun with curved extended magazine and cold cyan tape; an industrial heavy nail driver with thick bronze pneumatic piston and a spiked metal drum; a medieval-industrial hooked harpoon launcher wrapped in heavy chains with a violet power cell; a massive energy projector with a glowing cyan canister and forked coil muzzle. Striking silhouettes, realistic weight, tactile etched steel, worn paint, cable and rivet details, strong top rim light. Painterly premium dark sci-fi inventory concept art. No technical schematics or component breakdowns.
```

### [`assets/grafts.webp`](../assets/grafts.webp)

```text
Use case: stylized-concept. A single portrait game sprite atlas, aspect ratio 4:5, exactly FOUR columns by FIVE rows of isolated square inventory icons (20 total), on completely flat pure black background. No grid lines, no borders, no letters, no numbers, no text, no watermark. Each centered item occupies about 70 percent of its own invisible square. Bold, strikingly simple, easy to read at 60 pixels. Matching premium industrial survival horror relics, enameled cast iron, brass, blood-red copper wires, brilliant isolated cyan and red gem highlights, sharp silhouette, dramatic rim lighting, hand painted. Top row from left: a brass bullet with red oath ribbon, deep curved magazine, rotating cogwheel with three fins, copper mechanical hand. Second row: telescopic gun sight, medical red bag with white cross, riveted armored shoulder plate, winged mechanical boot. Third row: bronze coins with metal scrap, red anatomical ruby heart in metal clamps, bright cyan lightning arc between two terminals, red exploding spiked orb. Fourth row: skull with a golden crosshair, white gas filter, cyan electric battery with coiled wire, grenade in belt pouch. Fifth row: gilded knight helmet trophy, sharp double steel spikes, small burning votive candle, cracked crimson hourglass. Exactly 20 isolated objects in strict regular 4x5 grid.
```

### [`assets/meta.webp`](../assets/meta.webp)

```text
Use case: stylized-concept. A single landscape 3:2 game sprite atlas with exactly 3 columns by 2 rows of six square icons for permanent upgrades, on plain pure BLACK background. Perfectly spaced regular grid with no borders, each independent centered medallion occupies 75 percent of its own cell. A matched set of ornate ritual industrial copper and black iron relics with strong simple centers, thin outer ring, tiny cyan and red light insets, crisp copper highlights, readable silhouette even at 60px. Painted premium gothic industrial sci-fi inventory concept art. Upper left emblem a red enamel anatomical heart. Upper middle an upright pointed brass bullet with tiny mechanical wings. Upper right an angular steel tower shield. Lower left a gold key through a cog. Lower middle a cyan glowing crystal eye within a halo of cables. Lower right three compact cyan tipped ammunition rounds. No letters, no inscriptions, no numbers, no logos or watermark.
```

### [`assets/evidence.webp`](../assets/evidence.webp)

```text
Use case: stylized-concept. A production game sprite sheet for original industrial horror FPS Liturgie nerveuse. A single 3:2 landscape atlas, exactly three equal columns by two equal rows of six distinct collectable evidence items, each centered within its own invisible square. Separate isolated cutouts on genuine transparent alpha. Even 15% breathing room within each cell, no grid lines, no background. Top row left to right: battered oxblood shift clipboard with paper and stamped black punched holes, rolled cyan inverted doorway blueprint unfurling diagonally with an abstract arch diagram, orange industrial audio cassette twin spools and loose brown tape. Bottom row left to right: cyan requisition slip held by a heavy metal clamp with a cyan wax seal, thick closed black leather ledger with brass corner guards and red ribbon, cream folded evacuation papers with red chevrons clipped together. Orthographic three-quarter inventory props with bold angular silhouettes, premium painted game art, tactile worn metal, copper-red nerve filaments and cool cyan edge lighting. High clarity even at 70px. No writing, letters, logos, numerals, captions, cast shadows outside objects or borders.
```

### [`assets/chapters.webp`](../assets/chapters.webp)

```text
Use case: illustration-story. A 3:2 landscape game chapter art atlas of exactly THREE equally tall horizontal cinematic panoramic strips STACKED VERTICALLY, no gutters, absolutely no text or borders. Each wide strip fills exactly one third of the image height and runs from left to right with the most significant detail near the middle. Original horror FPS about a mining installation that learned human rituals. TOP STRIP: Sanctuaire de Fer, wide cavernous iron square industrial courtyard, huge suspended glowing oxblood many-faceted polyhedron above a heavy mechanical altar carried on steel chains, a sliver of cold ivory light through vents. MIDDLE STRIP: Nef des Sutures, dramatically receding very long industrial corridor of pale surgical rib-like pillars stitched with cables, three tiny cyan circular emergency relays glowing at floor level in the fog, faded ochre rust. BOTTOM STRIP: Ossuaire des Crochets, circular rotating crypt of hanging iron hooks against a titanic industrial circular gateway, spent cyan ring of cold light, crimson cable nerves suspended in a dark pit. Museum-grade dark science-fiction environment painting, unsettling measured stillness, sharp angular silhouettes, tactile corroded metal, dramatic lighting, atmospheric depth, charcoal and oxblood with tiny cyan accents. Each strip has a distinct strong establishing view, readable details, clear midtones. No lettering, no logo, no overlay, no border between scenes, no characters, no weapons, no watermark.
```

### [`assets/endings.webp`](../assets/endings.webp)

```text
Use case: illustration-story. A 3:2 landscape game ending art atlas, precisely THREE wide horizontal strips STACKED VERTICALLY, equal heights without any gutter or line. Each episode is a separate wide cinematic shot filling one third of the whole height. Original underground industrial horror story, a shutdown in a forgotten mining facility. TOP STRIP: claustrophobic head-on view of a perfectly sealed vault door with two halves of raw iron interlocking like teeth, a hairline glow of red at its center, dead black wires drooping. MIDDLE STRIP: evocative close up of an operator's worn dark protective glove holding a small luminous cyan glass memory cartridge suspended over a tray of many blank metal employee dog tags, dawn sunlight streaming through an open industrial gateway behind. BOTTOM STRIP: close up of a shattered black faceted data prism with a jagged split of thin crimson and teal light in its centre, reflected in a puddle of dark water, severed copper cables trailing behind in the empty corridor. Three separate iconic balanced panoramic compositions, clear central subject in each scene, ash and quiet dread. Premium hand painted atmospheric key art, precise expressive brushwork, vivid material highlights, restrained cinematic grading, deep iron shadows, oxblood red, cold cyan. No labels, lettering, numerals, logos, symbols, UI, borders, brand or watermark.
```

### [`assets/iron.webp`](https://github.com/darknigthmare/nexus-of-torment/blob/9ac731fbe033b44954a12e69e59483698f135cc8/assets/iron.webp) · version antérieure

```text
Use case: stylized-concept. A square, seamless, tileable PBR albedo texture for an original underground industrial containment FPS. Direct orthographic flat front view. Square iron floor plates, a restrained 4 by 4 grid of worn rectangular brushed cold pewter steel tiles, grooves, small recessed triangular screw details, worn patchy enamel and scratches, narrow oxidized ferric seams, faint capillaries incised like a nervous circuit into the metal. Medium-light neutral gray with hints of brown, low contrast, subtle relief via fine edge wear, neutral diffuse lighting, evenly bright across the whole surface including edges, so a shader can tint it. Industrial ritual claustrophobia, physically believable. Seamless opposite edges, no perspective, no shadows or reflections, no glowing lights, no logo, no text, no watermark, no frame or focal point. Full bleed texture map.
```

### [`assets/sutures.webp`](https://github.com/darknigthmare/nexus-of-torment/blob/9ac731fbe033b44954a12e69e59483698f135cc8/assets/sutures.webp) · version antérieure

```text
Use case: stylized-concept. A single seamless square industrial horror game albedo texture for a sci-fi containment chamber known as the Nave of Sutures. Perfect orthographic top-down planar view. A grid of 4 by 4 small square worn steel floor plates in desaturated light cool silver grey with flaking aged chemical-resistant bone white mineral enamel. The plates are stitched together at intervals with recessed dark surgical metal staples and tiny muted oxidized copper-red wire stitches spanning the gaps, almost flush to the surface. Industrial machine stitching with rows of staples inside narrow inset grooves. Fine scratches, subtle patina. Slight variation between tiles, soft and low contrast, neutral diffuse light and mid-gray average value for shader tint. Seamless opposite edges, no perspective, no shadows, no highlights, no typography, logos, characters, numerals, red splashes, no organic tissue, no central subject, no border.
```

### [`assets/grate.webp`](https://github.com/darknigthmare/nexus-of-torment/blob/9ac731fbe033b44954a12e69e59483698f135cc8/assets/grate.webp) · version antérieure

```text
Use case: stylized-concept. A seamless square game material texture for the Ossuary of Hooks in an original industrial science fiction horror game. Perfect orthographic top-down planar view of weathered mortuary foundry iron, a regular interlocking lattice of square dark silver-gray steel drainage grates with narrow parallel ventilation slots, beveled edges, recurrent inset U shaped bronze mooring rings for hooks, a few fine corroded seams. Worn scratch patterns, faint violet-blue patina and cold zinc metal. 4x4 grid of plates, symmetrical across edges. Strong readable uniform mechanical rhythm across surface, no single focal object. Medium gray average, diffuse neutral even lighting, low contrast subtle depth, full-bleed tileable albedo. No perspective, no shadows, no highlights, no typography or watermark, no characters, no organic tissue, no border.
```

### [`assets/receiver.webp`](https://github.com/darknigthmare/nexus-of-torment/blob/9ac731fbe033b44954a12e69e59483698f135cc8/assets/receiver.webp) · version antérieure

```text
Use case: stylized-concept. A square first-person game material texture, one orthographic seamless dark gunmetal weapon receiver panel filling the image, no whole weapon. Charcoal steel mechanical plate in medium gray values for shader tint. Fine brushed pewter along the bevels, darkened vents, recessed shallow long machined channels parallel to vertical axis, a few small torx screw heads flush with metal, one subtle very narrow faded orange worn stripe down left side, micro scratches, chipped enamel revealing bright burnished steel along the edges, black patina in corners. Rich physically credible industrial survival horror prop detail. Full bleed diffuse map neutral lighting and medium contrast, no letters, no blueprint, no text, no writing or logos, no diagrams, no other objects, no watermark, no frame, no cast shadows, no perspective.
```
