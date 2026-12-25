# Learning pictures

Pictures for the kids design. `svg/` holds the drawings; the PNG files here are
exported from them, and those are what the app loads.

One has no PNG: `needs_connection`. In a browser a PNG is asked for when it is
first shown, and by then there is no connection to fetch it with, so the app
draws that SVG itself (`Drawings` in `src/assets/index.ts`). Keep it to plain
shapes: no masks, clip paths, gradients or anything else that refers to an id.

Everyone in them is one of the app's animal classmates, and everything in them
belongs to the animals: no people, no human hands, no buildings. There are no
letters, numbers, ticks, stars or arrows either, so a picture is never read as
text, a score or a button, and it works in every language.

Customs of the Khmer classroom hold in every picture:

- Books are treated with respect. Nobody sits, stands or steps on one, and no
  foot or knee rests on a page, a slate or a map.
- Nobody shows the soles of the feet. Whoever sits on the floor sits as children
  do at school: legs crossed or folded to one side, the feet tucked away or seen
  from above. No soles and no paw pads.
- An animal that children tease each other with (the monkey) never stands beside
  an answer that was not right.

## Module cards: a school bag and its owner

| File | Shows |
|---|---|
| `module_tiger` | A tiger behind a tall green backpack |
| `module_rabbit` | A rabbit behind a yellow drawstring bag |
| `module_elephant` | An elephant with a blue satchel, a pencil in its trunk |
| `module_dog` | A dog with glasses in a red carrying bag |
| `module_lion` | A lion wearing a round purple shoulder bag |
| `module_bear` | A sun bear, its chest mark showing, with a low orange school case |

## Lesson cards: an animal busy with one thing

| File | Shows |
|---|---|
| `lesson_book` | A rabbit reading a big picture book |
| `lesson_pencil` | A mouse on the floor, writing on a sheet of paper with a giant pencil |
| `lesson_beads` | A monkey with a counting frame |
| `lesson_globe` | A sun bear with a globe |
| `lesson_blocks` | A lion stacking blocks |
| `lesson_paint` | An elephant painting, the brush in its trunk |
| `lesson_leaf` | A dog looking at a ladybird on a leaf through a magnifying glass |
| `lesson_slate` | A kouprey with a chalk drawing on a slate |

The app takes them in the order of `ModulePictures` and `LessonPictures` in
`src/constants/CardColor.ts`. The order matters: neighbours on the screen must
not look alike.

A school can upload a picture of its own for a module or a lesson. The card
shows the drawing until that one has loaded (`src/components/CardPicture.tsx`).
As in corporate, it is asked for only on the web and in an app built for online
use (`src/utils/remoteResource.ts`); an app built for offline use always shows
the drawing.

## Other pictures

| File | Shows | Where |
|---|---|---|
| `try_again` | A rabbit at a low table, a paw at its chin, looking up, a thought on its way | The answer strip after an answer that was not right |
| `well_done` | A tiger and a rabbit holding paws and cheering | The answer strip after a right answer, and a passed result |
| `nothing_here` | A rabbit turning its bag upside down: only a leaf falls out | A screen or list with nothing in it |
| `needs_connection` | An elephant holding a phone up high, the signal broken | A screen that needs a connection |
| `profile` | A deer in school clothes, head and shoulders in a round frame | The learner in the menu, the profile and My progress |

In a browser `well_done` and `try_again` are loaded when the first question
opens. A quiz saved on the device and opened when the browser is already offline
can leave their 72 px place empty; the words and the mark beside it still give
the result.

## Changing or adding one

1. Draw in a 512 x 512 view box. Named groups; no text, no fonts, no embedded
   images. Take the colours from the animals in `../characters`.
2. Export at 440 x 440 with a transparent background and a palette of at most
   256 colours. That gives about 10 to 15 KB; 40 KB is the limit. Any vector
   program will do, or on the command line:

   ```sh
   rsvg-convert -w 440 -h 440 svg/<name>.svg -o <name>.png
   pngquant --force --output <name>.png 256 <name>.png
   ```

3. Look at it at 96, 110 and 145 pixels on all six card tints
   (`theme.colors.cards[n].light`), not only enlarged.
4. Export it from `src/assets/index.ts` and, for a card, add it to its list.
   `yarn test:kidspictures` checks the lists, the files and their size.

## Licence

Original work made for this app, part of this repository and under its licence
(see `LICENSE`). The heads of the tiger, the mouse, the lion and the elephant
are the app's own animals from `src/assets_edtech/icons/characters`; the rest is
drawn for this set. Nothing is traced or taken from anywhere else.
