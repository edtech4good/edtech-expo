// Which renderer a question gets, as data (no react-native imports, so the
// rule is tested in plain node: `yarn test:shell`). registry.tsx maps these
// names to components.
import { TemplateTypeId } from '../../../constants/QuestionTemplate';

/**
 * One rebuilt module per question type, each in its own file in this folder,
 * shown in both designs.
 */
export type CorporateModuleName =
  | 'MCQText'
  | 'MCQImage'
  | 'TextOrdering'
  | 'ImageOrdering'
  | 'Matching'
  | 'FillBlank';

/** Templates 1 to 8. Anything else (fractions, the prototypes) keeps its legacy renderer. */
export const CORPORATE_MODULE_BY_TEMPLATE: Readonly<Record<number, CorporateModuleName>> = {
  [TemplateTypeId.MCQSingleText]: 'MCQText',
  [TemplateTypeId.MCQMultiText]: 'MCQText',
  [TemplateTypeId.MCQSingleImage]: 'MCQImage',
  [TemplateTypeId.MCQMultiImage]: 'MCQImage',
  [TemplateTypeId.TextOrdering]: 'TextOrdering',
  [TemplateTypeId.ImageOrdering]: 'ImageOrdering',
  [TemplateTypeId.DragDrop]: 'Matching',
  [TemplateTypeId.FillInBlank]: 'FillBlank',
};

export type ModuleChoice =
  | { kind: 'module'; name: CorporateModuleName }
  | { kind: 'legacy'; templateId: number };

/**
 * Templates 1 to 8 get the rebuilt module, in both designs; every other
 * template (fractions and the prototypes, or an unknown id) gets its legacy
 * renderer.
 */
export function chooseModule(templateId: number): ModuleChoice {
  const name = CORPORATE_MODULE_BY_TEMPLATE[templateId];
  return name ? { kind: 'module', name } : { kind: 'legacy', templateId };
}
