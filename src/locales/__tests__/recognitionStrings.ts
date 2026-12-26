/**
 * The Khmer wording of the awards and certificates screens (73 texts, drafted
 * for a native speaker to check). This guards the drafts: every key exists in
 * en.json and km.json, each value equals recognitionStringsFixture.json byte
 * for byte, Khmer values are real Khmer text, the "by" wording agrees across
 * three keys, and no new untranslated text slips into km.json unnoticed.
 *
 * Nobody edits Khmer wording here. When the reviewer corrects a text,
 * km.json and recognitionStringsFixture.json change together, in the same
 * commit, and this test then passes again.
 *
 * Plain script run by `tsx` (package.json `test:recognitionstrings`).
 */
import assert from 'node:assert/strict';
import en from '../en.json';
import km from '../km.json';
import fixture from './recognitionStringsFixture.json';

type Tree = { [k: string]: string | Tree };

function flatten(tree: Tree, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(tree)) {
    const key = prefix + k;
    if (typeof v === 'string') out[key] = v;
    else Object.assign(out, flatten(v, key + '.'));
  }
  return out;
}

const enFlat = flatten(en as Tree);
const kmFlat = flatten(km as Tree);
const expected = fixture as Record<string, { en: string; km: string }>;
const keys = Object.keys(expected);

// a. The fixture holds the 73 awards and certificates texts: every key under
// those two groups in en.json, except awards.detailDate (only a date, no words).
const expectedKeys = Object.keys(enFlat)
  .filter((k) => k.startsWith('awards.') || k.startsWith('certificates.'))
  .filter((k) => k !== 'awards.detailDate');
assert.equal(
  keys.length,
  73,
  'the fixture must list 73 keys; if a text was added or removed, update recognitionStringsFixture.json and km.json together',
);
assert.deepEqual(
  keys,
  expectedKeys,
  'the fixture keys must be exactly the awards.* and certificates.* keys of en.json (minus awards.detailDate), in en.json order; fix recognitionStringsFixture.json or the new key',
);

for (const key of keys) {
  // b. en.json and km.json equal the fixture, byte for byte.
  assert.equal(
    enFlat[key],
    expected[key].en,
    `en.json ${key} differs from recognitionStringsFixture.json; if the English changed on purpose, update the fixture's en value too`,
  );
  assert.equal(
    kmFlat[key],
    expected[key].km,
    `km.json ${key} differs from recognitionStringsFixture.json; if the Khmer was corrected on purpose, update the fixture's km value and km.json together`,
  );

  // c. Each Khmer value is Khmer text, with no invisible characters and no Latin
  // letters or digits left once placeholders and the word PDF are removed.
  const kh = expected[key].km;
  assert.match(
    kh,
    /[ក-៿]/,
    `${key}: the Khmer value has no Khmer letters; put the Khmer text in km.json and the fixture`,
  );
  assert.doesNotMatch(
    kh,
    /[\u200B\u200C\u200D\u00A0\uFEFF]/,
    `${key}: the Khmer value contains an invisible character (zero-width space, joiner, no-break space or BOM); remove it from km.json and the fixture`,
  );
  // PDF stays Latin on purpose: it is a file type, not a word to translate.
  // Any other Latin word that must stay Latin needs its own .replace() here, with a reason.
  const withoutPlaceholders = kh.replace(/\{\{[^}]*\}\}/g, '').replace(/PDF/g, '');
  assert.doesNotMatch(
    withoutPlaceholders,
    /[A-Za-z0-9]/,
    `${key}: the Khmer value has a Latin letter or digit outside a {{placeholder}}: translate it, or, if the word must stay Latin (like PDF), add it to the replace() above in this test with a reason`,
  );
}

// d. approxNote explains the words of awards.detailDateBy ("by {{date}}"): the
// same Khmer words, trimmed, appear between « and » there, and earnedBy uses them too.
const byWords = kmFlat['awards.detailDateBy'].split('{{date}}')[0].trim();
assert.ok(byWords.length > 0, 'awards.detailDateBy must have the words before {{date}}');
assert.ok(
  kmFlat['awards.approxNote'].includes(`«${byWords}»`),
  `awards.approxNote must contain «${byWords}» (the words of awards.detailDateBy before {{date}}, trimmed); the three keys must change together`,
);
assert.ok(
  kmFlat['awards.earnedBy'].includes(byWords),
  `awards.earnedBy must contain "${byWords}" (the words of awards.detailDateBy before {{date}}); the three keys must change together`,
);

// e. Across the whole of km.json, the texts identical to English that contain a
// letter are exactly this list, so a new untranslated text cannot slip in:
//  - awards.detailDate: only a date placeholder, no words.
//  - player.fullScreenOpen, player.fullScreenClose ("Full screen" / "Exit full
//    screen"): still waiting for Khmer.
//  - screen.lesson.footerCta, screen.lesson.footerCtaWithIndex ("{{verb}} {{type}}"):
//    placeholder formats with nothing to translate.
//  - screen.lesson.stepA11yLabelSingle ("{{type}}, {{title}}, {{status}}"):
//    a placeholder format.
//  - screen.level.stepFormat ("{{step}} ({{state}})"): a placeholder format.
//  - screen.login.englishOption ("English"): a language name.
//  - screen.login.khmerOption ("ភាសាខ្មែរ"): the language name, already Khmer.
//  - screen.login.poweredByFooter ("POWERED BY EDTECH FOR GOOD"): a product credit.
const allowedIdentical = [
  'awards.detailDate',
  'player.fullScreenClose',
  'player.fullScreenOpen',
  'screen.lesson.footerCta',
  'screen.lesson.footerCtaWithIndex',
  'screen.lesson.stepA11yLabelSingle',
  'screen.level.stepFormat',
  'screen.login.englishOption',
  'screen.login.khmerOption',
  'screen.login.poweredByFooter',
];
const identicalWithLetters = Object.keys(kmFlat)
  .filter((k) => enFlat[k] === kmFlat[k] && /\p{L}/u.test(kmFlat[k]))
  .sort();
assert.deepEqual(
  identicalWithLetters,
  [...allowedIdentical].sort(),
  'km.json has a text identical to English: a new one, or a text on the list that now has its Khmer. Translate a new one, or, if it is a name or a format with nothing to translate, add it to allowedIdentical with a reason. If a text on the list now has its Khmer, remove it from allowedIdentical',
);

console.log(
  `recognitionStrings: ${keys.length} awards and certificates texts match en.json, km.json and the fixture; ${allowedIdentical.length} untranslated texts are on the list`,
);
