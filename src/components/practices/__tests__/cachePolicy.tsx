/**
 * Every picture of question or answer content is drawn with a disk cache
 * policy, so a picture seen (or prefetched with its questions) is read back
 * from the device when there is no connection.
 *
 * Proves: OptionImage, and the components that draw their pictures through it
 * (a lesson picture, a matching option, an image choice option), pass
 * cachePolicy="disk" to expo-image; and a guard over the sources: any file
 * that draws an expo-image picture from something other than a bundled asset
 * (`Images.*`) must be a known screen-art file below or OptionImage itself, so a new
 * content picture added without going through OptionImage fails here.
 *
 * Plain script run by `tsx` (package.json `test:offlinepictures`). Exits
 * non-zero on the first failed check.
 */
import './nativeStubs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import OptionImage from '../OptionImage';
import MCQImageItem from '../MCQImageItem';
import DropItem from '../DropItem';

const h = React.createElement;
const warn = console.warn;
console.warn = (...a: unknown[]) => {
  if (!/is deprecated|useNativeDriver|style props are deprecated/.test(String(a[0]))) warn(...a);
};

let passed = 0;
function check(name: string, fn: () => void) {
  try {
    fn();
    passed += 1;
    console.log(`ok  ${name}`);
  } catch (e) {
    console.error(`FAIL ${name}`);
    throw e;
  }
}
const imgs = (r: TestRenderer.ReactTestRenderer) => r.root.findAll(n => n.type === 'img');
const draw = (el: React.ReactElement) => {
  let r!: TestRenderer.ReactTestRenderer;
  act(() => {
    r = TestRenderer.create(el);
  });
  return r;
};

check('OptionImage draws its picture with the disk cache policy', () => {
  const r = draw(h(OptionImage, { source: 'https://media.example.test/files/cat.png', label: 'ឆ្មា' }));
  const found = imgs(r);
  assert.equal(found.length, 1);
  assert.equal(found[0].props.cachePolicy, 'disk');
  assert.equal(found[0].props.source, 'https://media.example.test/files/cat.png');
});

check('a picture option of a choice question goes through it', () => {
  const option: any = {
    questionoptionid: 'o1',
    questionoptiontext: 'ឆ្មា',
    questionoptionfile: { filename: 'cat.png', filetype: 6 },
  };
  const r = draw(h(MCQImageItem as any, { option, index: 0, selected: false, onPress: () => undefined, isCorrect: false, showAnswer: false }));
  const content = imgs(r).filter(i => typeof i.props.source === 'string' && /cat\.png$/.test(i.props.source));
  assert.ok(content.length > 0, 'the option picture is drawn');
  assert.ok(content.every(i => i.props.cachePolicy === 'disk'));
});

check('a picture option of a drag-and-drop question goes through it', () => {
  const option: any = {
    questionoptionid: 'o1',
    questionoptiontext: 'ឆ្មា',
    questionoptionfile: { filename: 'cat.png', filetype: 6 },
  };
  const r = draw(h(DropItem as any, { option, index: 0, onPress: () => undefined }));
  const content = imgs(r).filter(i => typeof i.props.source === 'string' && /cat\.png$/.test(i.props.source));
  assert.ok(content.length > 0, 'the option picture is drawn');
  assert.ok(content.every(i => i.props.cachePolicy === 'disk'));
});

// ---- the guard --------------------------------------------------------------

// Files that draw an expo-image from a variable source and are NOT question or
// answer content: lesson, module and curriculum cards, the result popup's art.
const SCREEN_ART = new Set([
  'src/screens/LevelSelection/LevelSelectionScreen.tsx',
  'src/screens/LessonSelection/components/LessonItem.tsx',
  'src/screens/Practice/Components/ResultPopUp.tsx',
  'src/components/ui/LessonStepRow.tsx',
  'src/components/ui/ContinueLearningRow.tsx',
  'src/components/ui/CurriculumCard.tsx',
  'src/components/CardPicture.tsx',
]);
const CONTENT = 'src/components/practices/OptionImage.tsx';

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== '__tests__') sourceFiles(full, out);
    } else if (/\.tsx$/.test(entry.name)) out.push(full);
  }
  return out;
}

check('every expo-image drawn from a variable source is OptionImage (with a cache policy) or known screen art', () => {
  const root = path.resolve(__dirname, '../../../..');
  const offenders: string[] = [];
  const dynamic: string[] = [];
  for (const file of sourceFiles(path.join(root, 'src'))) {
    const text = fs.readFileSync(file, 'utf8');
    if (!/import \{[^}]*\bImage\b[^}]*\} from 'expo-image'/.test(text)) continue;
    const rel = path.relative(root, file);
    const tags = text.match(/<Image\b[\s\S]*?\/>/g) ?? [];
    const variable = tags.some(tag => {
      const m = tag.match(/source=\{([\s\S]*?)\}\s*(?:\n|\/>|[a-zA-Z]+=)/);
      return !m || !/^\s*(Images\.|isPlaying \? Images\.)/.test(m[1]);
    });
    if (!variable) continue;
    dynamic.push(rel);
    if (rel === CONTENT) {
      if (!/cachePolicy="disk"/.test(text)) offenders.push(`${rel}: no cachePolicy`);
    } else if (!SCREEN_ART.has(rel)) offenders.push(`${rel}: draws a picture from a variable source`);
  }
  assert.deepEqual(offenders, [], 'draw question and answer pictures through OptionImage (cachePolicy="disk"), or list the file as screen art here');
  assert.ok(dynamic.includes(CONTENT), 'the guard still sees OptionImage');
  assert.ok(dynamic.length >= 4, `the guard still sees the screen art files (${dynamic.length})`);
});

console.log(`\ncachePolicy: ${passed} checks passed`);
process.exit(0);
