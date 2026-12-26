/** The default module, the groups by curriculum and grade, the place in a grade. */
import assert from 'node:assert/strict';
import { check, main } from './support/checks';
import { module_ } from './support/answers';
import { defaultModule, groupModules, placeInGrade } from '../logic/modules';

const list = [
  module_('a', 0, 'A', 'g1', 'c1'),
  module_('b', 2, 'B', 'g1', 'c1'),
  module_('c', 4, 'C', 'g2', 'c1'),
  module_('d', 4, 'D', 'g1', 'c2'),
];
const ids = (groups: Array<{ modules: Array<{ levelid: string }> }>) =>
  groups.map(g => g.modules.map(m => m.levelid).join(''));

main(async () => {
  await check('the default: highest current, the first of equals', () => {
    assert.equal(defaultModule(list)?.levelid, 'c');
  });
  await check('grouped by curriculum and grade, in order, with headings only when more than one', () => {
    const { groups, headings } = groupModules(list);
    assert.deepEqual(ids(groups), ['ab', 'c', 'd']);
    assert.equal(headings, true);
    assert.equal(groups[2].curriculum.curriculumid, 'c2');
    assert.equal(groups[1].grade.gradeid, 'g2');
    assert.equal(new Set(groups.map(g => g.key)).size, 3);
    assert.equal(groupModules(list.slice(0, 2)).headings, false);
    assert.deepEqual(groupModules([]), { groups: [], headings: false });
  });
  await check('the same grade in two curricula is two groups', () => {
    const two = [module_('a', 0, 'A', 'g1', 'c1'), module_('b', 0, 'B', 'g1', 'c2')];
    assert.equal(groupModules(two).groups.length, 2);
  });
  await check("a module's place in its grade, from 1", () => {
    assert.equal(placeInGrade(list, 'a'), 1);
    assert.equal(placeInGrade(list, 'b'), 2);
    assert.equal(placeInGrade(list, 'c'), 1);
    assert.equal(placeInGrade(list, 'd'), 1);
    assert.equal(placeInGrade(list, 'x'), 0);
  });
});
