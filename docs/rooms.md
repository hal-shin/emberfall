# Artwork for the three interiors

The built-in imagegen tool made 48 paintings. Each room starts from a new wide painting. Its portrait uses that painting as a reference. Each illustrated style uses the realistic painting in the matching orientation. Film noir uses the realistic painting and a live monochrome shader.

The player requests one WebP for the current room. The PNGs are the original designs. To regenerate the player assets from these originals, run `node scripts/art.mjs` at the project root. To rebuild just these scenes’ previews from live frames, run `EMBERFALL_SCENES=library,cafe,train pnpm thumbnails`.

## Midnight Library

| Style | Landscape | Portrait |
| --- | --- | --- |
| Realistic | [PNG](originals/library.png) · [WebP](../public/art/library.webp) | [PNG](originals/library-tall.png) · [WebP](../public/art/library-tall.webp) |
| Van Gogh | [PNG](originals/library-oil.png) · [WebP](../public/art/library-oil.webp) | [PNG](originals/library-tall-oil.png) · [WebP](../public/art/library-tall-oil.webp) |
| Pixel art | [PNG](originals/library-pixel.png) · [WebP](../public/art/library-pixel.webp) | [PNG](originals/library-tall-pixel.png) · [WebP](../public/art/library-tall-pixel.webp) |
| Woodblock | [PNG](originals/library-wood.png) · [WebP](../public/art/library-wood.webp) | [PNG](originals/library-tall-wood.png) · [WebP](../public/art/library-tall-wood.webp) |
| Watercolor | [PNG](originals/library-wash.png) · [WebP](../public/art/library-wash.webp) | [PNG](originals/library-tall-wash.png) · [WebP](../public/art/library-tall-wash.webp) |
| Paper cut | [PNG](originals/library-paper.png) · [WebP](../public/art/library-paper.webp) | [PNG](originals/library-tall-paper.png) · [WebP](../public/art/library-tall-paper.webp) |
| Neon | [PNG](originals/library-neon.png) · [WebP](../public/art/library-neon.webp) | [PNG](originals/library-tall-neon.png) · [WebP](../public/art/library-tall-neon.webp) |
| Stained glass | [PNG](originals/library-glass.png) · [WebP](../public/art/library-glass.webp) | [PNG](originals/library-tall-glass.png) · [WebP](../public/art/library-tall-glass.webp) |

## Corner Café

| Style | Landscape | Portrait |
| --- | --- | --- |
| Realistic | [PNG](originals/cafe.png) · [WebP](../public/art/cafe.webp) | [PNG](originals/cafe-tall.png) · [WebP](../public/art/cafe-tall.webp) |
| Van Gogh | [PNG](originals/cafe-oil.png) · [WebP](../public/art/cafe-oil.webp) | [PNG](originals/cafe-tall-oil.png) · [WebP](../public/art/cafe-tall-oil.webp) |
| Pixel art | [PNG](originals/cafe-pixel.png) · [WebP](../public/art/cafe-pixel.webp) | [PNG](originals/cafe-tall-pixel.png) · [WebP](../public/art/cafe-tall-pixel.webp) |
| Woodblock | [PNG](originals/cafe-wood.png) · [WebP](../public/art/cafe-wood.webp) | [PNG](originals/cafe-tall-wood.png) · [WebP](../public/art/cafe-tall-wood.webp) |
| Watercolor | [PNG](originals/cafe-wash.png) · [WebP](../public/art/cafe-wash.webp) | [PNG](originals/cafe-tall-wash.png) · [WebP](../public/art/cafe-tall-wash.webp) |
| Paper cut | [PNG](originals/cafe-paper.png) · [WebP](../public/art/cafe-paper.webp) | [PNG](originals/cafe-tall-paper.png) · [WebP](../public/art/cafe-tall-paper.webp) |
| Neon | [PNG](originals/cafe-neon.png) · [WebP](../public/art/cafe-neon.webp) | [PNG](originals/cafe-tall-neon.png) · [WebP](../public/art/cafe-tall-neon.webp) |
| Stained glass | [PNG](originals/cafe-glass.png) · [WebP](../public/art/cafe-glass.webp) | [PNG](originals/cafe-tall-glass.png) · [WebP](../public/art/cafe-tall-glass.webp) |

## Sleeper Train

| Style | Landscape | Portrait |
| --- | --- | --- |
| Realistic | [PNG](originals/train.png) · [WebP](../public/art/train.webp) | [PNG](originals/train-tall.png) · [WebP](../public/art/train-tall.webp) |
| Van Gogh | [PNG](originals/train-oil.png) · [WebP](../public/art/train-oil.webp) | [PNG](originals/train-tall-oil.png) · [WebP](../public/art/train-tall-oil.webp) |
| Pixel art | [PNG](originals/train-pixel.png) · [WebP](../public/art/train-pixel.webp) | [PNG](originals/train-tall-pixel.png) · [WebP](../public/art/train-tall-pixel.webp) |
| Woodblock | [PNG](originals/train-wood.png) · [WebP](../public/art/train-wood.webp) | [PNG](originals/train-tall-wood.png) · [WebP](../public/art/train-tall-wood.webp) |
| Watercolor | [PNG](originals/train-wash.png) · [WebP](../public/art/train-wash.webp) | [PNG](originals/train-tall-wash.png) · [WebP](../public/art/train-tall-wash.webp) |
| Paper cut | [PNG](originals/train-paper.png) · [WebP](../public/art/train-paper.webp) | [PNG](originals/train-tall-paper.png) · [WebP](../public/art/train-tall-paper.webp) |
| Neon | [PNG](originals/train-neon.png) · [WebP](../public/art/train-neon.webp) | [PNG](originals/train-tall-neon.png) · [WebP](../public/art/train-tall-neon.webp) |
| Stained glass | [PNG](originals/train-glass.png) · [WebP](../public/art/train-glass.webp) | [PNG](originals/train-tall-glass.png) · [WebP](../public/art/train-tall-glass.webp) |

## Prompts for the realistic paintings

### Midnight Library in landscape

```text
A single widescreen 16:9 horizontal full-bleed background painting for a beautifully animated feature film. Masterful contemporary Japanese animation background art meets refined, painterly photorealism. A real, believable place seen from a human point of view, with immersive depth and a sense of private refuge. Extremely finely observed material textures, crisp detail in the focal area, sophisticated saturated colours, luminous practical lights and beautifully composed deep ink shadows at the edges. Exquisite natural lighting with subtle atmospheric brushwork. No people, no animals, no legible lettering, logos, watermark, typography, borders, UI or montage. Leave the whole lower quarter of the frame as a dark detailed foreground, the action and focal objects above it. Midnight in the most enchanting, warm private reading corner of a grand historic European library. From the reader's seat at a dark polished walnut desk, across a large beautiful antique book OPEN to aged ivory pages at the exact horizontal center of the picture. The book rests flat on the desk, spine facing camera, its center at x=50%, y= sixty percent down, width about one-quarter of the frame. The pool of golden light falling across the book comes from a gorgeous glowing emerald-green glass banker's lamp on a curved brass stem immediately left of it, the iconic green shade prominent against the dark, about x=37% y=44%. Near the edges of the desk, a very few uneven stacks of old leather bindings, brass spectacles and a fountain pen. Beyond, a vast, inviting shadowy double-height library of books, towering rich auburn carved wooden shelves on both sides, elegant balconies, an exquisite iron spiral staircase to the RIGHT and a few warm amber wall sconces. Directly behind the open volume a single tall intricately arched stone window filled with clear cobalt-indigo midnight, silhouetted trees and antique Oxford spires, a little bright moon glowing beyond. Gentle shafts of cool blue moonlight slant in through the window, falling across dark wood. Wonderful contrast of rich glossy jewel green, candlelit copper and midnight sapphire. A moment of absolute stillness, depth and quiet magic. Everything clear, no floating specks or glares, no candles, no visible dust, no motion trails. Bottom foreground is shadowed desk wood. A high resolution cinematic wide horizontal shot.
```

### Midnight Library in portrait

```text
Use case: style transfer and reframing. Redesign the supplied cinematic environment painting as one VERTICAL PORTRAIT 9:16 phone wallpaper. A full-bleed vertical illustration, no borders. Keep the same original art style and colors, crisp detail, believable perspective, extraordinary texture, and the same place. Pull the camera BACK so we see the important elements from across this small space. Tall view, show more of the ceiling and MUCH more dark foreground in the lower third. Important: every important object MUST be ABOVE the middle of this portrait, so the bottom 40 percent of the entire canvas is dark, quiet shadowed foreground. Keep the scene balanced and natural, with materials and rich details visible right down to the bottom edge. No people or animals, no legible words, no lettering, no designs or UI. The moonlit Gothic library, the open book on the desk is at the exact center horizontally and at y=48% DOWN THE HEIGHT OF THE PICTURE and about 57% the width of the image. Pull further back if necessary. The green brass library lamp at x=25%, fully visible a little above the book on the left. The night window, shelves of books on both sides of the window, and a glimpse of the staircase are visible beyond the desk. No dust or particles yet. The bottom third is the dark desk front and the soft edges of the dark leather reading chair in shadow. No new lights or books down there.
```

### Corner Café in landscape

```text
A single widescreen 16:9 horizontal full-bleed background painting for a beautifully animated feature film. Masterful contemporary Japanese animation background art meets refined, painterly photorealism. A real, believable place seen from a human point of view, with immersive depth and a sense of private refuge. Extremely finely observed material textures, crisp detail in the focal area, sophisticated saturated colours, luminous practical lights and beautifully composed deep ink shadows at the edges. Exquisite natural lighting with subtle atmospheric brushwork. No people, no animals, no legible lettering, logos, watermark, typography, borders, UI or montage. Leave the whole lower quarter of the frame as a dark detailed foreground, the action and focal objects above it. An intimate window table inside a small, utterly inviting Parisian corner coffee shop on a rainy autumn afternoon. At the absolute center of the full canvas, x=50% and 55% down, ONE ample ivory glazed ceramic cappuccino cup with a simple handle facing right, filled with coffee and clearly visible delicate white rosetta latte art, on a matching saucer on the rich dark walnut tabletop. Cup and saucer fill about 18% of the frame width. To its left a beautiful flaky golden croissant on a small side plate. On the far right edge a little vintage vase with a few tiny rust-orange flowers. Copper barista counter with iconic espresso machine, amber pastry case, brass hanging pendant lights and teal glazed tiles recede into warm shadow on the far LEFT third. The upper center and RIGHT two thirds are a magnificent broad picture window up against the table with very few slender dark metal mullions and rich dark green frame. Through that wide expanse of glass is an inviting view down a glistening wet cobbled Parisian side street, warm golden shop-window lights, persimmon red striped awning, softly glowing streetlamps and autumn maples in cool blue-green rain mist. Gorgeous amber reflections on the table. The far view soft and atmospheric, finely observed cinematic focus on the simple gorgeous latte and the counter. A rich blue-teal and honey-amber palette touched with red. Leave the sky cloudy. The glass is CLEAR, no raindrops or rain streaks on it yet, no steam or smoke above the cup. Those are added in animation later. NO writing anywhere, no secondary cups on the table. High resolution horizontal widescreen.
```

### Corner Café in portrait

```text
Use case: style transfer and reframing. Redesign the supplied cinematic environment painting as one VERTICAL PORTRAIT 9:16 phone wallpaper. A full-bleed vertical illustration, no borders. Keep the same original art style and colors, crisp detail, believable perspective, extraordinary texture, and the same place. Pull the camera BACK so we see the important elements from across this small space. Tall view, show more of the ceiling and MUCH more dark foreground in the lower third. Important: every important object MUST be ABOVE the middle of this portrait, so the bottom 40 percent of the entire canvas is dark, quiet shadowed foreground. Keep the scene balanced and natural, with materials and rich details visible right down to the bottom edge. No people or animals, no legible words, no lettering, no designs or UI. The same window table at an intimate Parisian corner coffee shop, pastries and espresso machine at far left, rainy autumn street with red awning and glowing streetlamps, amber pendant lights, curtains of maple leaves. Keep the street mostly visible behind a wide clear glass pane. A single ivory cappuccino cup with rosetta latte art on its saucer near the exact horizontal center about 37 percent of frame width and at y=47% DOWN the portrait. A croissant slightly to its left on another small plate, a tiny flower vase on the far right. Leave the lower third as a broad dark-grained wooden table with beautiful highlights and shadows and bentwood chair. NO STEAM above the cup and no streaks on the window, these are added separately.
```

### Sleeper Train in landscape

```text
A single widescreen 16:9 horizontal full-bleed background painting for a beautifully animated feature film. Masterful contemporary Japanese animation background art meets refined, painterly photorealism. A real, believable place seen from a human point of view, with immersive depth and a sense of private refuge. Extremely finely observed material textures, crisp detail in the focal area, sophisticated saturated colours, luminous practical lights and beautifully composed deep ink shadows at the edges. Exquisite natural lighting with subtle atmospheric brushwork. No people, no animals, no legible lettering, logos, watermark, typography, borders, UI or montage. Leave the whole lower quarter of the frame as a dark detailed foreground, the action and focal objects above it. Blue hour in a luxurious vintage Alpine sleeper train compartment. View from inside looking straight at the large window across from the bed, centered, flat-on, architectural symmetry. Just ONE big horizontally rectangular train window with thick rounded corners and no divisions. Its uninterrupted pane occupies the middle 58 percent of the image width, from 12 percent to 61 percent of the IMAGE HEIGHT. Above and below it and around the edges is gorgeous burnished mahogany, leather piping and art deco brass trim. To left and right are dark petrol blue night curtains tied back at the SIDES of the glass, rich upholstered seats, soft amber reading lights with pleated shades casting small pools of warmth. A leather suitcase in a luggage rack near the top edge. Across the dark bottom foreground a folded burgundy plaid wool blanket, pale rumpled linen in shadow, a small bedside table under the window out of the way of the view and an old leather journal. Outside the window, an idyllic twilight panorama of very distant snow capped rugged Alpine peaks above a misty long violet lake reflecting a band of luscious fading peach, apricot pink and lavender sunset. Indigo and periwinkle dusk sky with a few fine wisps of pink clouds over the mountains. Tiny golden dots of a very distant lakeside village on the far shore. Absolutely no close objects crossing the landscape, NO trees in the foreground, no wires, no poles, no reflections, no detail in front of the window, unobstructed clear distant view for adding passing trees later. Warm interior against crisp alpine evening. Make it feel so beautiful one would fall asleep here. No motion blur, no rain, no snowflakes. High resolution horizontal widescreen.
```

### Sleeper Train in portrait

```text
Use case: style transfer and reframing. Redesign the supplied cinematic environment painting as one VERTICAL PORTRAIT 9:16 phone wallpaper. A full-bleed vertical illustration, no borders. Keep the same original art style and colors, crisp detail, believable perspective, extraordinary texture, and the same place. Pull the camera BACK so we see the important elements from across this small space. Tall view, show more of the ceiling and MUCH more dark foreground in the lower third. Important: every important object MUST be ABOVE the middle of this portrait, so the bottom 40 percent of the entire canvas is dark, quiet shadowed foreground. Keep the scene balanced and natural, with materials and rich details visible right down to the bottom edge. No people or animals, no legible words, no lettering, no designs or UI. We are inside the same sleeper train. Looking square-on at the unbroken rounded rectangular window, surrounded by beautiful blue curtains, wood trim and amber reading lamps on both sides. The train window MUST be fully visible centered x=50% halfway up the upper portion (from about y=16% down to y=47% at the very latest), around 74% of the portrait width. Ensure an uninterrupted distant view of the rosy Alps, sunset and lake with NO foreground objects, no trees or poles covering the glass, no reflections. Leather suitcase on luggage rack, cozy navy seats. Little table just below the window, candle and journal. The bottom 40 percent is the bed with richly textured dark burgundy plaid wool blanket and soft folds of shadowed sheets in deep indigo shadows.
```

## Instructions for the individual scenes

For each illustrated style, join the style prompt below and the corresponding scene instruction with one space. The library portrait in oils has its own prompt.

### Midnight Library

```text
Preserve the midnight reading room's magnificent cobalt blue window and moon, the glowing emerald banker lamp, bookshelves and spiral staircase. Keep the warm golden OPEN BOOK FLAT on the desk, both pages illuminated, with the crease right at the exact same position. NO moving pages, visible dust, text, people or extra objects.
```

### Corner Café

```text
Preserve the ONE iconic cappuccino with latte rosetta and saucer on the table, golden croissant, rich copper counter to the left, glowing lamps, and the same autumn Parisian street through the window. The coffee cup rim must retain its EXACT initial location. The window must stay clear. NO visible raindrops, NO steam, no smoke, no text, no pedestrians. Keep the rich reflections.
```

### Sleeper Train

```text
This is the same luxurious sleeper carriage. It is very important to preserve the EXACT RECTANGLE of the landscape window and its smoothly rounded corners. Preserve its precise placement for animated layers and the lamps and velvet curtains on both sides. The sunset, distant purple Alpine mountains and deep lake can be clearly seen through this one big window. No window divisions, no reflections, no trees or poles up close on the other side of the glass.
```

## Prompts by medium

### Van Gogh in landscape

```text
Redraw the entire reference as an extraordinary authentic 1889 Vincent van Gogh oil painting. Keep EXACTLY the same composition, orientation, perspective, subjects, relative sizes, color palette and pixel positions. No open flames or moving particles. Do not add new objects. Sculptural lush, thickly loaded oil paint, bold broken strokes of impasto echoing each shape, rhythmic undulating bands of color, contrasting complementary chromatic strokes, animated contour lines, hand of a virtuoso, nothing smooth, a real work on canvas. Evocative of the swirling indigo blues, ultramarines, cobalt, deep viridian and glowing sunflowers and halos of Van Gogh. All surfaces seen as succulent daubs of paint moving directionally. Energy in the natural forms. Preserve the exact framing. No text, no signature, no canvas frame, no UI. A single landscape WIDE high resolution 16:9 full-bleed painting.
```

### Van Gogh in portrait

```text
Redraw the entire reference as an extraordinary authentic 1889 Vincent van Gogh oil painting. Keep EXACTLY the same composition, orientation, perspective, subjects, relative sizes, color palette and pixel positions. No open flames or moving particles. Do not add new objects. Sculptural lush, thickly loaded oil paint, bold broken strokes of impasto echoing each shape, rhythmic undulating bands of color, contrasting complementary chromatic strokes, animated contour lines, hand of a virtuoso, nothing smooth, a real work on canvas. Evocative of the swirling indigo blues, ultramarines, cobalt, deep viridian and glowing sunflowers and halos of Van Gogh. All surfaces seen as succulent daubs of paint moving directionally. Energy in the natural forms. Preserve the exact framing. No text, no signature, no canvas frame, no UI. A single VERTICAL PORTRAIT high resolution 9:16 full-bleed painting.
```

### Pixel art in landscape

```text
Create a style variation for a live ambience player. Reillustrate the entire supplied environment, preserving the exact camera, 16:9 framing, perspective, orientation and location of every important shape, silhouette and horizon so that moving effects align. Generate ONE wide, edge-to-edge 16:9 high resolution piece of art, uninterrupted to the very edges. No border, no margins, no words, typography, signature, stamp, text, characters, logos, interface or watermarks. No people, precipitation, sparks, smoke, fire, mist overlays or moving elements. The supplied environment is our own illustration. Rebuild the scene in exquisite, pixel-perfect 16-bit pixel art. Draw every form again as a deliberate cluster of square pixels with clean, stepped highlights, strong dark pixel contours, intentional one-pixel highlights and broad groups of flat color. Imagine a master pixel artist composing an adventurous late 1990s handcrafted side-scrolling environment using a limited but rich palette, with gorgeous light and depth and incredible tiny readable details. Clean hard square pixels throughout, aim for the look of a native 520x293 pixel grid zoomed in. No blur, no gradients, no smoothing, no grid lines, no checkerboard, no heavy dithering. Keep original colors but punch up the indigo-blue shadow colors and warm light accents.
```

### Pixel art in portrait

```text
Create a style variation for a live ambience player. Reillustrate the entire supplied environment, preserving the exact camera, 9:16 framing, perspective, orientation and location of every important shape, silhouette and horizon so that moving effects align. Generate ONE VERTICAL PORTRAIT, edge-to-edge 9:16 high resolution piece of art, uninterrupted to the very edges. No border, no margins, no words, typography, signature, stamp, text, characters, logos, interface or watermarks. No people, precipitation, sparks, smoke, fire, mist overlays or moving elements. The supplied environment is our own illustration. Rebuild the scene in exquisite, pixel-perfect 16-bit pixel art. Draw every form again as a deliberate cluster of square pixels with clean, stepped highlights, strong dark pixel contours, intentional one-pixel highlights and broad groups of flat color. Imagine a master pixel artist composing an adventurous late 1990s handcrafted side-scrolling environment using a limited but rich palette, with gorgeous light and depth and incredible tiny readable details. Clean hard square pixels throughout, aim for the look of a native 293x520 pixel grid zoomed in. No blur, no gradients, no smoothing, no grid lines, no checkerboard, no heavy dithering. Keep original colors but punch up the indigo-blue shadow colors and warm light accents.
```

### Woodblock in landscape

```text
Create a style variation for a live ambience player. Reillustrate the entire supplied environment, preserving the exact camera, 16:9 framing, perspective, orientation and location of every important shape, silhouette and horizon so that moving effects align. Generate ONE wide, edge-to-edge 16:9 high resolution piece of art, uninterrupted to the very edges. No border, no margins, no words, typography, signature, stamp, text, characters, logos, interface or watermarks. No people, precipitation, sparks, smoke, fire, mist overlays or moving elements. The supplied environment is our own illustration. An exquisite Japanese shin-hanga woodblock landscape print. Masterful early 20th century craftsmanship. Use broad, beautifully simplified flat carved shapes and flowing calligraphic carved contours in dark indigo ink. Intentional limited palette of deep blue-black, mineral indigo, dusty Prussian blue, beautiful pale aqua, antique ivory paper, and striking accents of vermilion and ochre. Delicate bokashi gradient bands in sky and water. Visible fine wood-grain print impression, fibers and meticulous details, hand-cut linework, rhythmic patterned surfaces, beautiful quiet Japanese graphic design, decidedly flat and graphic, no painterly daubs. No print border, calligraphy or stamp.
```

### Woodblock in portrait

```text
Create a style variation for a live ambience player. Reillustrate the entire supplied environment, preserving the exact camera, 9:16 framing, perspective, orientation and location of every important shape, silhouette and horizon so that moving effects align. Generate ONE VERTICAL PORTRAIT, edge-to-edge 9:16 high resolution piece of art, uninterrupted to the very edges. No border, no margins, no words, typography, signature, stamp, text, characters, logos, interface or watermarks. No people, precipitation, sparks, smoke, fire, mist overlays or moving elements. The supplied environment is our own illustration. An exquisite Japanese shin-hanga woodblock landscape print. Masterful early 20th century craftsmanship. Use broad, beautifully simplified flat carved shapes and flowing calligraphic carved contours in dark indigo ink. Intentional limited palette of deep blue-black, mineral indigo, dusty Prussian blue, beautiful pale aqua, antique ivory paper, and striking accents of vermilion and ochre. Delicate bokashi gradient bands in sky and water. Visible fine wood-grain print impression, fibers and meticulous details, hand-cut linework, rhythmic patterned surfaces, beautiful quiet Japanese graphic design, decidedly flat and graphic, no painterly daubs. No print border, calligraphy or stamp.
```

### Watercolor in landscape

```text
Create a style variation for a live ambience player. Reillustrate the entire supplied environment, preserving the exact camera, 16:9 framing, perspective, orientation and location of every important shape, silhouette and horizon so that moving effects align. Generate ONE wide, edge-to-edge 16:9 high resolution piece of art, uninterrupted to the very edges. No border, no margins, no words, typography, signature, stamp, text, characters, logos, interface or watermarks. No people, precipitation, sparks, smoke, fire, mist overlays or moving elements. The supplied environment is our own illustration. An exceptionally beautiful traditional transparent watercolor painting on warm ivory cold pressed paper, with loose expressive brushwork, spontaneous luminous transparent washes, graceful blooms, pigment granulation, damp edges, dark pooling and dry brush broken edges. Leave brilliant highlights as paper white, have the luminous colors bleed together in interesting ways. Keep a few beautiful precise focal details, fluid outlines in diluted local colour, abstract loose elsewhere. Sophisticated atmospheric painter's travel sketchbook art, light-filled, generous negative shapes. Luminous cobalt teal and ultramarine blues, olive and viridian, rose madder, peach, burnt sienna and golden ochre, believable day or night to match reference. Absolutely no white margin or vignette, paint completely to each edge.
```

### Watercolor in portrait

```text
Create a style variation for a live ambience player. Reillustrate the entire supplied environment, preserving the exact camera, 9:16 framing, perspective, orientation and location of every important shape, silhouette and horizon so that moving effects align. Generate ONE VERTICAL PORTRAIT, edge-to-edge 9:16 high resolution piece of art, uninterrupted to the very edges. No border, no margins, no words, typography, signature, stamp, text, characters, logos, interface or watermarks. No people, precipitation, sparks, smoke, fire, mist overlays or moving elements. The supplied environment is our own illustration. An exceptionally beautiful traditional transparent watercolor painting on warm ivory cold pressed paper, with loose expressive brushwork, spontaneous luminous transparent washes, graceful blooms, pigment granulation, damp edges, dark pooling and dry brush broken edges. Leave brilliant highlights as paper white, have the luminous colors bleed together in interesting ways. Keep a few beautiful precise focal details, fluid outlines in diluted local colour, abstract loose elsewhere. Sophisticated atmospheric painter's travel sketchbook art, light-filled, generous negative shapes. Luminous cobalt teal and ultramarine blues, olive and viridian, rose madder, peach, burnt sienna and golden ochre, believable day or night to match reference. Absolutely no white margin or vignette, paint completely to each edge.
```

### Paper cut in landscape

```text
Create a style variation for a live ambience player. Reillustrate the entire supplied environment, preserving the exact camera, 16:9 framing, perspective, orientation and location of every important shape, silhouette and horizon so that moving effects align. Generate ONE wide, edge-to-edge 16:9 high resolution piece of art, uninterrupted to the very edges. No border, no margins, no words, typography, signature, stamp, text, characters, logos, interface or watermarks. No people, precipitation, sparks, smoke, fire, mist overlays or moving elements. The supplied environment is our own illustration. Create a carefully hand-cut layered paper light box diorama, photographed straight on filling the frame to all edges. An extraordinarily crafted miniature made from many layers of thick smooth matte coloured paper with gently rounded silhouettes and small crisp shadow-casting edges, visible paper fibers. Every object including the sky is made from overlapping cut shapes, with thin luminous paper behind cut-out lights. Soft raking light from upper left makes distinct dimensional soft cast shadows at the layered edges. Simplify details while retaining the scene's character and original colours, pushed towards rich petrol teal, deep blue, coral, warm tangerine and honey. Delightful, elegant, gallery-quality handmade cut paper art, an intimate storybook world with a tactile sense of depth. No frame, no proscenium or vignette.
```

### Paper cut in portrait

```text
Create a style variation for a live ambience player. Reillustrate the entire supplied environment, preserving the exact camera, 9:16 framing, perspective, orientation and location of every important shape, silhouette and horizon so that moving effects align. Generate ONE VERTICAL PORTRAIT, edge-to-edge 9:16 high resolution piece of art, uninterrupted to the very edges. No border, no margins, no words, typography, signature, stamp, text, characters, logos, interface or watermarks. No people, precipitation, sparks, smoke, fire, mist overlays or moving elements. The supplied environment is our own illustration. Create a carefully hand-cut layered paper light box diorama, photographed straight on filling the frame to all edges. An extraordinarily crafted miniature made from many layers of thick smooth matte coloured paper with gently rounded silhouettes and small crisp shadow-casting edges, visible paper fibers. Every object including the sky is made from overlapping cut shapes, with thin luminous paper behind cut-out lights. Soft raking light from upper left makes distinct dimensional soft cast shadows at the layered edges. Simplify details while retaining the scene's character and original colours, pushed towards rich petrol teal, deep blue, coral, warm tangerine and honey. Delightful, elegant, gallery-quality handmade cut paper art, an intimate storybook world with a tactile sense of depth. No frame, no proscenium or vignette.
```

### Neon in landscape

```text
Create a style variation for a live ambience player. Reillustrate the entire supplied environment, preserving the exact camera, 16:9 framing, perspective, orientation and location of every important shape, silhouette and horizon so that moving effects align. Generate ONE wide, edge-to-edge 16:9 high resolution piece of art, uninterrupted to the very edges. No border, no margins, no words, typography, signature, stamp, text, characters, logos, interface or watermarks. No people, precipitation, sparks, smoke, fire, mist overlays or moving elements. The supplied environment is our own illustration. Make this an extraordinary nocturnal synthwave illustration. Reimagine the same place as a glowing midnight scene, vivid and clear. Deep ink-blue velvet shadows. Silhouettes with elegant impossibly thin luminous cyan rim lighting and vivid hot pink and electric violet accents. Big graphic shapes, bold crisp designs, glossy neon reflections and expressive lights, carefully chosen quiet indigo spaces between pools of brilliant colored light. A sleek 1980s retrowave album cover with rich saturated gradients, refined clean contours, cinematic depth and a subtle bloom to the light. Keep all existing forms, turn natural horizons into saturated ultraviolet and pink twilight and use luminous turquoise highlights. Accent amber interior lights with gradients of coral and orange. No sci-fi objects, extra buildings, grids, icons, text or signs. No lens flare or streaks.
```

### Neon in portrait

```text
Create a style variation for a live ambience player. Reillustrate the entire supplied environment, preserving the exact camera, 9:16 framing, perspective, orientation and location of every important shape, silhouette and horizon so that moving effects align. Generate ONE VERTICAL PORTRAIT, edge-to-edge 9:16 high resolution piece of art, uninterrupted to the very edges. No border, no margins, no words, typography, signature, stamp, text, characters, logos, interface or watermarks. No people, precipitation, sparks, smoke, fire, mist overlays or moving elements. The supplied environment is our own illustration. Make this an extraordinary nocturnal synthwave illustration. Reimagine the same place as a glowing midnight scene, vivid and clear. Deep ink-blue velvet shadows. Silhouettes with elegant impossibly thin luminous cyan rim lighting and vivid hot pink and electric violet accents. Big graphic shapes, bold crisp designs, glossy neon reflections and expressive lights, carefully chosen quiet indigo spaces between pools of brilliant colored light. A sleek 1980s retrowave album cover with rich saturated gradients, refined clean contours, cinematic depth and a subtle bloom to the light. Keep all existing forms, turn natural horizons into saturated ultraviolet and pink twilight and use luminous turquoise highlights. Accent amber interior lights with gradients of coral and orange. No sci-fi objects, extra buildings, grids, icons, text or signs. No lens flare or streaks.
```

### Stained glass in landscape

```text
Create a style variation for a live ambience player. Reillustrate the entire supplied environment, preserving the exact camera, 16:9 framing, perspective, orientation and location of every important shape, silhouette and horizon so that moving effects align. Generate ONE wide, edge-to-edge 16:9 high resolution piece of art, uninterrupted to the very edges. No border, no margins, no words, typography, signature, stamp, text, characters, logos, interface or watermarks. No people, precipitation, sparks, smoke, fire, mist overlays or moving elements. The supplied environment is our own illustration. Translate the entire view into the luminous art of an exquisite artisan stained glass window. A richly colored luminous leaded glass scene in the tradition of Tiffany, glowing from within. Graceful sinuous thin dark metal lead lines surround distinct organically cut glass pieces, flowing with the silhouette of the subject, like Art Nouveau. Jewel-tone stained glass in rich cobalt, royal purple, turquoise, luminous honey, burnished amber and ruby with translucent marbled streaks and bubbles. Broad glass shapes in the background, intricate details in the foreground. Striking contrast between vibrant colored light through pieces of glass and crisp dark outlines. Pure glass art to the edge of the image. No frame, decorative border or additional motifs, no additional window mullions or additional stone architecture.
```

### Stained glass in portrait

```text
Create a style variation for a live ambience player. Reillustrate the entire supplied environment, preserving the exact camera, 9:16 framing, perspective, orientation and location of every important shape, silhouette and horizon so that moving effects align. Generate ONE VERTICAL PORTRAIT, edge-to-edge 9:16 high resolution piece of art, uninterrupted to the very edges. No border, no margins, no words, typography, signature, stamp, text, characters, logos, interface or watermarks. No people, precipitation, sparks, smoke, fire, mist overlays or moving elements. The supplied environment is our own illustration. Translate the entire view into the luminous art of an exquisite artisan stained glass window. A richly colored luminous leaded glass scene in the tradition of Tiffany, glowing from within. Graceful sinuous thin dark metal lead lines surround distinct organically cut glass pieces, flowing with the silhouette of the subject, like Art Nouveau. Jewel-tone stained glass in rich cobalt, royal purple, turquoise, luminous honey, burnished amber and ruby with translucent marbled streaks and bubbles. Broad glass shapes in the background, intricate details in the foreground. Striking contrast between vibrant colored light through pieces of glass and crisp dark outlines. Pure glass art to the edge of the image. No frame, decorative border or additional motifs, no additional window mullions or additional stone architecture.
```

### Midnight Library portrait in oils

```text
Paint this quiet empty library interior in expressive post-Impressionist oils, with rhythmic curved brushstrokes, bold impasto, richly textured blue shadows and golden lights inspired by Van Gogh. Preserve the Gothic arch, the tall window with a blue moonlit sky, intricate bookshelves full of books, an emerald glass reading lamp and the open book on the desk. Retain the exact layout of this interior painting in a tall 9:16 frame and the same deep shadowy foreground below the book. Full bleed. No people, lettering or border.
```
