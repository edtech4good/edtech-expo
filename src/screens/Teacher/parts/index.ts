// The visible parts the teacher's pages share. The rules behind them are in
// ../logic, the data in @/services (useTeacher…), cards and loading blocks in
// @/components/ui (PageCard, SkeletonBlock, usePageText, useBarHeight).
export { default as ChoiceChips } from './ChoiceChips';
export { default as ChoiceDialog, type ChoiceOption } from './ChoiceDialog';
export { default as ChoiceField, type ChoiceFieldProps } from './ChoiceField';
export { default as ClassChoice } from './ClassChoice';
export { default as LearnerAvatar } from './LearnerAvatar';
export { default as ListCard, ListRow, ListRowFrame, type ListRowProps } from './ListCard';
export { default as ModuleChoice, type ModuleOption } from './ModuleChoice';
export { default as PageHeading } from './PageHeading';
export { default as PersonName } from './PersonName';
export { default as ResultTag, RESULT_KEYS } from './ResultTag';
export { useSmallSize, useTextSize } from './sizes';
export { default as Spoken } from './Spoken';
export { default as StatCard, StatRow } from './StatCard';
export {
  default as TeacherPage,
  AsOfLine,
  PageTitle,
  SavedNote,
  pageState,
  usePageFrame,
  useRefreshControl,
  type TeacherPageProps,
} from './TeacherPage';
export { default as TextLink } from './TextLink';
