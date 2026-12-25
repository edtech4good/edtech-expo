// The one place a question's template id becomes a renderer. PracticeContent
// asks this; nothing else should. Both designs use it. Do not edit it in
// steps 2 to 6: replace your type's file (MCQImage.tsx, TextOrdering.tsx, ...)
// instead.
import { ComponentType, ForwardRefExoticComponent, RefAttributes } from 'react';

import { TemplateTypeId } from '@/constants';
import { PracticeHandler } from '@/models';
import type { PracticeProps } from '../PracticeScreen';

import DOption1 from '../Components/Prototypes/DOption1/DOption1';
import DOption3 from '../Components/Prototypes/DOption3/DOption3';
import DOption4 from '../Components/Prototypes/DOption4/DOption4';
import FOption1 from '../Components/Prototypes/FOption1/FOption1';
import FOption2 from '../Components/Prototypes/FOption2/FOption2';
import FOption4 from '../Components/Prototypes/FOption4/FOption4';
import PracticeFraction from '../Components/Fraction/PracticeFraction';

import CorporateMCQText from './MCQText';
import CorporateMCQImage from './MCQImage';
import CorporateTextOrdering from './TextOrdering';
import CorporateImageOrdering from './ImageOrdering';
import CorporateMatching from './Matching';
import CorporateFillBlank from './FillBlank';
import { chooseModule, CorporateModuleName } from './templateRegistry';

/** Every renderer takes today's props and exposes today's handle. */
export type QuestionModule =
  | ForwardRefExoticComponent<PracticeProps & RefAttributes<PracticeHandler>>
  | ComponentType<PracticeProps & RefAttributes<PracticeHandler>>;

/**
 * The legacy renderers still reached, by template id: fractions and the
 * prototypes. Templates 1 to 8 use MODULES below.
 */
export const LEGACY_MODULES: Readonly<Record<number, QuestionModule>> = {
  [TemplateTypeId.DOption1]: DOption1,
  [TemplateTypeId.DOption3]: DOption3,
  [TemplateTypeId.DOption4]: DOption4,
  [TemplateTypeId.FOption1]: FOption1,
  [TemplateTypeId.FOption2]: FOption2,
  [TemplateTypeId.FOption4]: FOption4,
  [TemplateTypeId.Fraction]: PracticeFraction,
};

/** The rebuilt modules, one file each (exhaustive: tsc fails if one is missing). */
export const CORPORATE_MODULES: Readonly<Record<CorporateModuleName, QuestionModule>> = {
  MCQText: CorporateMCQText,
  MCQImage: CorporateMCQImage,
  TextOrdering: CorporateTextOrdering,
  ImageOrdering: CorporateImageOrdering,
  Matching: CorporateMatching,
  FillBlank: CorporateFillBlank,
};

/** The renderer for a template id, or undefined for an unknown template. */
export function resolveQuestionModule(templateId: number): QuestionModule | undefined {
  const choice = chooseModule(templateId);
  return choice.kind === 'module'
    ? CORPORATE_MODULES[choice.name]
    : LEGACY_MODULES[choice.templateId];
}
