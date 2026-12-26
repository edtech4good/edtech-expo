// Which module a teacher sees first, and how modules are listed.
import type { TeacherCurriculumName, TeacherGradeName } from '@/models';

/**
 * The module most learners are at now; equal ones in the order they come in
 * (teaching order). When nobody is at any, that is the first.
 */
export function defaultModule<T extends { current: number }>(
  modules: readonly T[] | undefined,
): T | undefined {
  return modules?.reduce<T | undefined>(
    (best, module) => (!best || module.current > best.current ? module : best),
    undefined,
  );
}

interface Placed {
  levelid: string;
  grade: TeacherGradeName;
  curriculum: TeacherCurriculumName;
}

export interface ModuleGroup<T> {
  /** For a list key. */
  key: string;
  curriculum: TeacherCurriculumName;
  grade: TeacherGradeName;
  modules: T[];
}

const groupKey = (m: Placed) => `${m.curriculum.curriculumid}/${m.grade.gradeid}`;

/**
 * The modules by curriculum and grade, in the order they come in. `headings`
 * is true only when there is more than one group.
 */
export function groupModules<T extends Placed>(
  modules: readonly T[],
): { groups: ModuleGroup<T>[]; headings: boolean } {
  const byKey = new Map<string, ModuleGroup<T>>();
  modules.forEach(module => {
    const key = groupKey(module);
    const group = byKey.get(key);
    if (group) group.modules.push(module);
    else {
      byKey.set(key, {
        key,
        curriculum: module.curriculum,
        grade: module.grade,
        modules: [module],
      });
    }
  });
  const groups = [...byKey.values()];
  return { groups, headings: groups.length > 1 };
}

/**
 * A module's place among those of its grade in `modules`, from 1; 0 when it is
 * not there. The learner's module list picks each module's picture by this
 * place (ModulePictures[place - 1], going round).
 */
export function placeInGrade(modules: readonly Placed[], levelid: string): number {
  const module = modules.find(m => m.levelid === levelid);
  if (!module) return 0;
  const key = groupKey(module);
  return modules.filter(m => groupKey(m) === key).indexOf(module) + 1;
}
