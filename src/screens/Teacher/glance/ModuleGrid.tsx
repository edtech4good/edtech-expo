import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, ScrollView, useWindowDimensions, View, ViewStyle } from 'react-native';
import { useTheme } from 'styled-components/native';

import { cardLabel } from '@/components/cardLabel';
import AppButton from '@/components/ui/AppButton';
import type { TeacherModuleAnswer } from '@/models';
import { useAppSelector } from '@/redux';
import { getSelectedLanguage } from '@/redux/slices';

import { listNames, scriptLanguage, type ListName } from '../logic/people';
import { moveFocusTo } from '../parts/focus';
import { useTextSize } from '../parts/sizes';
import useContentName from '../scores/useContentName';
import Words from '../scores/Words';
import {
  CellRow,
  HeadCell,
  LearnerHead,
  NameCell,
  PassedHead,
  PassedRow,
  role,
  type ColumnHead,
} from './GridCells';
import {
  columnWidth,
  gridCell,
  gridColumns,
  gridHeights,
  nameWidth,
  passedCount,
  SHOWN,
} from './gridLogic';

// On web the names stay at the left of their own rows while the rows scroll.
const PINNED = { position: 'sticky', left: 0, zIndex: 1 } as unknown as ViewStyle;

/**
 * Who passed which quiz of a module. On web it is one table whose names stay
 * put; on a phone's system, two halves whose rows have the same heights.
 */
export default function ModuleGrid({
  module: answered,
  label,
  tableWidth,
  onLearner,
  onLesson,
  onModuleQuiz,
}: {
  module: TeacherModuleAnswer;
  /** The table's name: the module's. */
  label: string;
  /** Inside the table's edges; 0 or less until it is measured. */
  tableWidth: number;
  onLearner: (studentid: string) => void;
  onLesson: (lessonid: string) => void;
  onModuleQuiz: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { fontScale } = useWindowDimensions();
  const interfaceLanguage = useAppSelector(getSelectedLanguage);
  const contentName = useContentName();
  const size = useTextSize(13);
  const [all, setAll] = useState(false);
  // Every answer is new, if only by the server's time. One that says the same is
  // taken for the one before, so that no row is drawn again.
  const said = useMemo(() => JSON.stringify({ ...answered, asof: '' }), [answered]);
  const module = useMemo(() => answered, [said]);

  const columns = useMemo(() => gridColumns(module), [module]);
  const heads: ColumnHead[] = useMemo(
    () =>
      columns.map(column => ({
        key: column.key,
        label: column.lesson
          ? t('screen.level.lessonChip', { n: column.lesson.lessonorder })
          : t('screen.level.moduleQuiz.chip'),
        name: column.lesson ? contentName(column.lesson, 'lessonname') : undefined,
      })),
    [columns, contentName, t],
  );
  // A name two of the module's learners share is followed by the username.
  const names = useMemo(() => listNames(module.learners), [module]);
  const nameOf = (studentid: string) => names.get(studentid) as ListName;
  const cells = useMemo(
    () => module.learners.map(l => columns.map(column => gridCell(column, l.studentid))),
    [module, columns],
  );
  const counts = useMemo(
    () => columns.map(column => passedCount(column, module.learners)),
    [module, columns],
  );

  // One height for the whole table, for the script that needs most room.
  const khmer =
    interfaceLanguage === 'km' ||
    heads.some(head => head.name?.language === 'km') ||
    [...names.values()].some(n => scriptLanguage(n.name) === 'km');
  const heights = gridHeights(khmer ? Math.round(size * 1.6) : 18, fontScale ?? 1);
  const width = columnWidth(tableWidth, columns.length, fontScale ?? 1);
  const namesWidth = nameWidth(fontScale ?? 1);
  const total = module.learners.length;
  const rows = all ? module.learners : module.learners.slice(0, SHOWN);
  // The button goes away with the press: the focus moves on to the first name
  // that was not there before.
  const firstNew = useRef<View>(null);
  useEffect(() => {
    if (all) moveFocusTo(firstNew.current);
  }, [all]);
  const nameRef = (index: number) => (index === SHOWN ? firstNew : undefined);

  const open = useCallback(
    (key: string) => (key === 'module-quiz' ? onModuleQuiz() : onLesson(key)),
    [onLesson, onModuleQuiz],
  );

  const headCells = heads.map(head => (
    <HeadCell key={head.key} column={head} width={width} height={heights.head} onPress={open} />
  ));
  const cellsOf = (index: number) => (
    <CellRow
      studentid={rows[index].studentid}
      name={cardLabel(
        nameOf(rows[index].studentid).name,
        nameOf(rows[index].studentid).username,
      )}
      columns={heads}
      cells={cells[index]}
      width={width}
      height={heights.row}
    />
  );
  const passed = (
    <PassedRow columns={heads} counts={counts} total={total} width={width} height={heights.foot} />
  );
  const ruled = (height: number): ViewStyle => ({
    flexDirection: 'row',
    height,
    borderTopWidth: 0,
  });
  const rule = { borderTopWidth: 1, borderTopColor: theme.colors.divider } as const;

  const table =
    Platform.OS === 'web' ? (
      <ScrollView
        testID="glance-scroll"
        horizontal
        // A column head brought into view is not left under the names.
        style={[{ flexGrow: 0 }, { scrollPaddingLeft: namesWidth } as unknown as ViewStyle]}>
        <View
          {...role('table')}
          accessibilityLabel={label}
          style={{ width: namesWidth + width * columns.length }}>
          <View {...role('row')} style={ruled(heights.head)}>
            <LearnerHead height={heights.head} style={PINNED} />
            {headCells}
          </View>
          {rows.map((learner, index) => (
            <View
              key={learner.studentid}
              testID={`glance-row-${learner.studentid}`}
              {...role('row')}
              style={ruled(heights.row)}>
              <NameCell
                buttonRef={nameRef(index)}
                studentid={learner.studentid}
                {...nameOf(learner.studentid)}
                height={heights.row}
                onOpen={onLearner}
                style={PINNED}
              />
              <View style={[{ flexDirection: 'row' }, rule]}>{cellsOf(index)}</View>
            </View>
          ))}
          <View {...role('row')} style={ruled(heights.foot)}>
            <PassedHead height={heights.foot} style={PINNED} />
            {passed}
          </View>
        </View>
      </ScrollView>
    ) : (
      <View style={{ flexDirection: 'row' }}>
        <View testID="glance-names" style={{ width: namesWidth }}>
          <LearnerHead height={heights.head} />
          {rows.map((learner, index) => (
            <NameCell
              key={learner.studentid}
              buttonRef={nameRef(index)}
              studentid={learner.studentid}
              {...nameOf(learner.studentid)}
              height={heights.row}
              onOpen={onLearner}
            />
          ))}
          <PassedHead height={heights.foot} />
        </View>
        <ScrollView testID="glance-scroll" horizontal style={{ flex: 1 }}>
          <View>
            <View style={{ flexDirection: 'row', height: heights.head }}>{headCells}</View>
            {rows.map((learner, index) => (
              <View
                key={learner.studentid}
                testID={`glance-row-${learner.studentid}`}
                style={[{ flexDirection: 'row', height: heights.row }, rule]}>
                {cellsOf(index)}
              </View>
            ))}
            <View style={{ flexDirection: 'row', height: heights.foot }}>{passed}</View>
          </View>
        </ScrollView>
      </View>
    );

  return (
    <View style={{ gap: 10 }}>
      <View
        testID="glance-table"
        style={{
          borderWidth: 1,
          borderColor: theme.colors.divider,
          borderRadius: theme.radii.card,
          backgroundColor: theme.colors.surface,
          overflow: 'hidden',
        }}>
        {table}
      </View>
      {rows.length < total && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
          <Words size={size} line={18} color="soft" style={{ flexShrink: 1 }}>
            {t('teacher.grid.shown', { shown: rows.length, total })}
          </Words>
          <AppButton
            testID="glance-show-all"
            variant="secondary"
            size="lg"
            label={t('teacher.showAll', { count: total })}
            onPress={() => setAll(true)}
          />
        </View>
      )}
    </View>
  );
}
