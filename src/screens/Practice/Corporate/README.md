# Rebuilt question renderers

Templates 1 to 8 get these renderers in both designs, corporate and kids.
Fractions and the prototypes keep their legacy renderers (`LEGACY_MODULES`)
and the `ResultPopUp`. The design is `docs/design/corporate-question-types` in
the workspace repo; the folder keeps the name `Corporate` from when only that
design used it.

## Files

| File | Templates |
|---|---|
| `MCQText.tsx` | 1, 3 (multiple choice, text): the shell's reference implementation (`McqTextBody.tsx`, `mcqTextLogic.ts`) |
| `MCQImage.tsx` | 2, 4 (multiple choice, pictures; `imageChoice/`) |
| `TextOrdering.tsx` | 5 (word ordering; `TextOrderingBody.tsx`, `textOrderingLogic.ts`) |
| `ImageOrdering.tsx` | 6 (picture ordering; `ImageOrdering/`) |
| `Matching.tsx` | 7 (matching; `Matching/`, `matchingLogic.ts`) |
| `FillBlank.tsx` | 8 (fill in the blank; `FillBlank/`) |
| `CorporateQuestionShell.tsx` | all: the shared frame |
| `shellLogic.ts` | all: the footer and submit rules (pure) |
| `shellLayout.ts` | all: the body's measured space, the compact rule and the kit scale (pure) |
| `selectionMode.ts` | 1 to 4: single or multiple selection (pure) |
| `registry.tsx`, `templateRegistry.ts` | all: template id to renderer |
| `types.ts`, `useReportAnswer.ts` | all: the body contract, below |

## Kids design

The screens are the same; three things differ.

- **Size.** The kit draws every size at `useKitScale()`: 1 for corporate, 1.2
  (phone) or 1.35 (tablet) for kids. The shell provides it through
  `KitScaleContext` and sets it to 1 while the layout is compact. A body that
  sets a size of its own passes it through `scaled(n, useKitScale())`, and a
  layout sum that counts a caption row takes the scale too.
- **Show answer** is offered only once the three tries are used
  (`showAnswerFrom`).
- **The result strip** carries a mascot, except on a short screen.

## Adding a renderer

A renderer is the shell and a body:

```tsx
// TextOrdering.tsx
export default forwardRef<PracticeHandler, PracticeProps>(
  function CorporateTextOrdering(props, ref) {
    return <CorporateQuestionShell ref={ref} {...props} Body={WordOrderingBody} />;
  },
);
```

Put the body, its pure logic and its tests in new files next to it, with a
`test:*` script and a CI step.

## The body contract

The shell renders the column, the question card (heading and Listen pill), the
result strip and the footer. The body renders the type's own interaction and
tells the shell two things: whether Submit is enabled, and how to grade.

Props the body receives (`QuestionBodyProps` in `types.ts`):

| Prop | Meaning |
|---|---|
| `question` | Today's `Question` (`questionobject.questionoptions`, and so on). |
| `mode` | `'practice'` or `'quiz'`. |
| `tries` | Today's attempt counter, from 1. It goes up on Retry and Try again. Shuffle per attempt on it, as today's renderers do. |
| `resetKey` | Goes up when the answer must be cleared (Retry, Try again). Clear your state when it changes. |
| `resultState` | `'answering'`, `'correct'`, `'incorrect'` or `'revealed'` (after Show answer). |
| `disabled` | True once submitted or revealed. Take no input. |
| `marks` | After submit, the `perItem` marks from your `evaluate()`: show a ✓ or ✕ on each item. Otherwise null. |
| `showAnswer` | True after Show answer: render the correct answer. |
| `layout` | The body's measured space: `{ availableWidth, availableHeight, compact }`, or `null` on the first frame. See [Fitting the screen](#fitting-the-screen-layout). |
| `report` | Call it through `useReportAnswer(report, ready, evaluate)` on every render. **Mandatory**: until the body reports, the shell treats it as not ready and Submit stays disabled. |

What the body reports (`QuestionBodyReport`):

- `ready`: whether Submit is enabled. Matching and fill in the blank: every slot
  or blank is filled. Ordering: always true. Multiple choice: always true.
- `evaluate()`: called once when Submit is tapped. It returns a
  `QuestionEvaluation`: `{ iscorrect, answer, perItem, summary? }`.
  - `iscorrect` and `answer` must be **exactly** what today's renderer computes
    for the same learner input. Reuse its rule, and the same `answerV1` builder.
    The server grades `answer` (enforce mode on UAT). Add a test in
    `src/utils/__tests__/answerV1.ts` that runs every input through both paths
    and the server mirror, as the multiple choice one does.
  - `perItem`: item id to `'correct'` or `'incorrect'`. Mark only what the
    learner placed or chose, so a wrong answer never reveals the right one.
  - `summary`: `{ correctCount, total, readBack }` for the strip
    ("2 of 4 are in the right place."). Leave it out for a single-part answer.

### Fitting the screen (`layout`)

The shell measures the space the body has and passes it as `layout`:

```ts
layout: {
  availableWidth: number;   // the column's content width (760 cap, minus gutters)
  availableHeight: number;  // from below the question card to the top of the footer
  compact: boolean;         // a short screen: use the compact layout
} | null                    // first frame: nothing measured yet
```

How it is measured (`shellLayout.ts`): the shell's `ScrollView` reports its
frame with `onLayout`, and so does the question card. `availableHeight` is the
viewport minus the card, the scroll padding and the gap below the card. The
footer is outside the `ScrollView`, so when the result strip appears the
footer grows, the viewport shrinks and `availableHeight` drops by exactly the
strip's height. A rotation or a window resize updates it the same way.

How a body uses it:

- **Fit to it; don't guess.** Size a picture grid or a tile row from
  `availableWidth` and `availableHeight`. Never work out the space from the
  window (`useWindowDimensions`, `measureInWindow` or a constant footer
  reserve): the body sits inside the shell's `ScrollView` and the footer's
  height changes after Submit, so a guess hides the bottom row, and the
  learner's own ✓ and ✕, behind the result strip.
- **Refit after Submit.** `layout` changes when the strip appears. A body
  that computes its sizes from `layout` on every render refits on its own:
  the marks stay in view.
- **`null` means not measured.** It lasts one frame. A body whose layout
  depends on the size renders hidden (`opacity: 0`, so it still takes part in
  layout) until it isn't null. A body that doesn't size itself (text options)
  can ignore it.
- **`compact`** is true when the regular layout would leave the body less
  than 260 points (`COMPACT_BELOW`): in practice a phone on its side. The
  question, the options and Submit should then fit without scrolling. The
  shell has already made the card compact (tighter padding, the Listen pill
  inline with the heading, the kit's 17 pt tile type). The body does its
  part: captions on the picture rather than under it, smaller gaps, and as
  few rows as the width allows (picture ordering puts six pictures in one
  row at 812 x 375). The picture floors are 60 (multiple choice) and 52
  (ordering); below 64 a picture is "tiny" and drops its caption (and, in
  ordering, its grip, with the ✓ / ✕ moving to the bottom-left). The option
  audio disc is 28 pt inside a 44 x 44 touch target on every platform
  (not hitSlop, which the web ignores), placed so the target never covers
  the mark, the grip, the badge or the radio / checkbox (see
  `components/kit/compactTile.ts` and its tests). `compact` is decided with the result
  strip left out, so it does not change on Submit or on Retry; only
  `availableHeight` does. After a rotation or resize the shell measures the
  regular card again at the new width (one regular frame) before deciding.
- **The clamped card.** While compact and the result strip shows, the shell
  clamps the question card (`questionClamped`): the heading is cut to one
  line (its accessibility label keeps the whole question), the Listen pill
  shrinks to its disc and the padding tightens. That gives back 12 to 40
  points, which the body receives in `availableHeight`. The clamped card is
  shorter than the compact one, but compact is decided on the regular card's
  height, which only a regular card updates, so this cannot flap.
- If the options still don't fit, the `ScrollView` scrolls: nothing is ever
  cut off.

### Single or multiple selection (templates 1 to 4)

`selectionModeFor(templateId, question)` in `selectionMode.ts` returns
`'single'` for templates 1 and 2 (the single-answer ones) and `'multi'` for 3
and 4. Apply a tap with `selectOption(selections, id, value, mode)`: single
replaces the choice (tapping the chosen option keeps it), multi toggles as
today. `selectionRoles(mode)` gives the accessibility roles: a `radiogroup` of
`radio`s, or a `group` of `checkbox`es (pass the option role to `QuizOption` as
`selectionRole`). Grading doesn't change: a single choice is a selections
object with one key, graded by the same rule.

Safety: a template 1 or 2 question with more than one correct option (bad
data) stays `'multi'`, so it can still be answered correctly.

### Showing the answer (`showAnswer`)

After "Show answer" the shell sets `resultState: 'revealed'`, `showAnswer: true`,
`marks: null` and `disabled: true`. Render the correct answer, not the learner's:

- Multiple choice: tint every correct option as correct, with no marks on the
  others (`McqTextBody` does this).
- Ordering: show the items in their correct order (by `questionoptionsequence`),
  each tile in the `correct` state. Do not animate the learner's order into it and
  do not mark which ones moved. For `ReorderableList`, pass the sorted items and
  `frameFor` returning `tileFrameStyle(colors, 'correct')`, and `disabled`.
- Matching and fill in the blank: fill every slot or blank with its right
  answer, in the `correct` state, and empty the bank.

The learner's answer is cleared when `showAnswer` turns on, as today's renderers
do, and the next `resetKey` never comes (Next moves on).

### Per-item audio

Per-item audio needs no contract change. The body draws the control itself with
the kit's `OptionAudioCircle`, using `clipId` set to the option id and `source`
from `useResource`. It plays on the shared player, so it stops the heading's
Listen pill and any other clip.

- In a `ReorderableList`, put it in `renderAccessory` (a sibling of the tile,
  never inside it) and leave room with `MovableTile reserveAudio`. See the
  example in `OptionAudioCircle.tsx`.

### Marks and screen readers in a `ReorderableList`

A tile's content is inside the tile's labelled button, so a mark drawn in
`renderItem` is never read. Pass `itemStatusFor={item => ...}` to
`ReorderableList` with the mark's words (`t('kit.mark.correct')` or
`t('kit.mark.incorrect')`, or undefined while answering). It is appended to
the tile's label: "Write. Word 3 of 6. Correct". `TextOrderingBody` does this
with `wordStatusKey`.
- Anywhere else, put it next to the item, as `McqTextBody` does.

## What the shell does with it (today's semantics)

The shell makes the same calls today's renderers make, so the screens record,
retry and move on exactly as before. The rules are in `shellLogic.ts`, tested
by `yarn test:shell`.

- Submit sends `onSubmit(tries, iscorrect, false, answer, { inlineResult: true })`.
  The screen records the result as before (practice: only correct answers, with
  `tries`; quiz: every answer), but it doesn't open the popup.
- **Practice**
  - After a correct answer, Next calls `onContinue()`, which is what the popup
    button did: the next question, or saving and leaving.
  - After a wrong answer, the footer shows **Show answer** and **Try again**.
    In the kids design it shows **Try again** alone until the third wrong
    answer, then **Show answer** alone.
  - Try again clears the answer and adds a try. It is offered while
    `tries < 3`. Today's popup forced Show answer after the third miss, so
    the cap is the same.
  - After Show answer, Next sends `onSubmit(tries, false, true)`, and the
    screen moves on without recording anything, as today.
  - Retry, before submitting, clears the answer and adds a try, as today's
    footer does.
- **Quiz**: Submit, then Next after either result. There is no retry.
- The shell remounts for every question, keyed on the question index.
- Double taps. Next can be pressed once: after it, every button is disabled
  until the next question mounts, so a practice or quiz is never saved twice.
  Submit can be pressed once: presses read the state synchronously, not the
  last render. New footer buttons ignore taps for their first 500 ms
  (`ARM_MS`): those of a new question, those that appear when the result state
  changes (after Submit, Try again or Show answer), and those of a new attempt
  (after Retry). So the second tap of a double tap can't act on the button that
  took the first one's place: it can't submit a blank answer on the next
  question, press Next before the result or the answer was seen, or count a
  second try on Retry. Bodies don't need to guard against any of this.
- `ref` keeps today's `PracticeHandler` (`retry`, `revealAnswer`, `submit`).
