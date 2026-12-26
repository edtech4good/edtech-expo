import { MaterialIcons } from '@expo/vector-icons';
import { memo, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, Text, useWindowDimensions, View, ViewStyle } from 'react-native';
import { useTheme } from 'styled-components/native';

import { cardLabel } from '@/components/cardLabel';
import { HIDE_FROM_SCREEN_READERS } from '@/components/ui/a11yHidden';
import { hasKhmer, khmerRoom } from '@/components/ui/khmerRoom';
import usePageText from '@/components/ui/usePageText';
import { useDesign } from '@/services';

import { scriptLanguage, type ListName } from '../logic/people';
import PersonName from '../parts/PersonName';
import { useTextSize } from '../parts/sizes';
import Spoken from '../parts/Spoken';
import Words from '../scores/Words';
import { nameWidth, SIDE, type GridCell } from './gridLogic';

/** A role React Native's types do not list; a browser reads it. */
export const role = (name: string) => ({ role: name }) as object;

// The table's edge cuts off what is outside a cell: a browser draws the focus
// ring inside it.
const RING_INSIDE = { outlineOffset: -2 } as unknown as ViewStyle;

/**
 * On the web, a head that the keyboard reached is brought into view, clear of
 * the names (the head's scrollMarginLeft). Only for the keyboard: under a
 * mouse the table would move between press and release, and lose the click.
 */
function showFocused(event: { target?: unknown }) {
  if (Platform.OS !== 'web') return;
  const node = event.target as Partial<HTMLElement> | undefined;
  // A browser that does not know the selector throws: the head stays put.
  let byKeyboard = false;
  try {
    byKeyboard = !!node?.matches?.(':focus-visible');
  } catch {
    return;
  }
  if (!byKeyboard) return;
  node?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
}

export interface ColumnHead {
  key: string;
  /** "Lesson 3", or "Module quiz". */
  label: string;
  /** The lesson's name; the module quiz has none. */
  name?: { text: string; language: string };
}

/** The ground of the last row. */
export function useFootGround(): string {
  const theme = useTheme();
  const { isCorporate } = useDesign();
  return isCorporate ? theme.colors.surfaceVariant : theme.colors.background;
}

const line = (color: string) => ({ borderTopWidth: 1, borderTopColor: color });

/** The width of the names' column at the device's text size. */
function useNameWidth(): number {
  const { fontScale } = useWindowDimensions();
  return nameWidth(fontScale ?? 1);
}

/** The words above the names. */
export function LearnerHead({ height, style }: { height: number; style?: ViewStyle }) {
  const { t } = useTranslation();
  const width = useNameWidth();
  const size = useTextSize(13);
  const theme = useTheme();
  return (
    <View
      {...role('columnheader')}
      style={[
        {
          width,
          height,
          justifyContent: 'flex-end',
          paddingHorizontal: 14,
          paddingBottom: 7,
          backgroundColor: theme.colors.surface,
        },
        style,
      ]}>
      <Words size={size} line={18} weight="semi" color="soft">
        {t('teacher.grid.learner')}
      </Words>
    </View>
  );
}

/** A lesson's name over its column, at most two lines. */
function LessonName({ text: words, language }: { text: string; language: string }) {
  const { text, theme } = usePageText(scriptLanguage(words) ?? language);
  const size = useTextSize(13);
  const type = text('body', 'semi', size, theme.colors.onSurfaceVariant, 18);
  const room =
    hasKhmer(words) && type.fontSize && type.lineHeight
      ? khmerRoom(type.fontSize, type.lineHeight, 2)
      : undefined;
  return (
    <Text numberOfLines={2} style={[type, { textAlign: 'center' }, room]}>
      {words}
    </Text>
  );
}

export const HeadCell = memo(function HeadCell({
  column,
  width,
  height,
  onPress,
}: {
  column: ColumnHead;
  width: number;
  height: number;
  onPress: (key: string) => void;
}) {
  const size = useTextSize(13);
  // The names lie over the scroller's left edge: a head brought into view stops
  // beside them. On the head and not on the scroller, or a browser would take a
  // focused name for hidden and scroll the table back to the left.
  const namesWidth = useNameWidth();
  return (
    <View {...role('columnheader')} style={{ width, height }}>
      <Pressable
        testID={`glance-head-${column.key}`}
        accessibilityRole="button"
        accessibilityLabel={cardLabel(column.label, column.name?.text)}
        onPress={() => onPress(column.key)}
        onFocus={showFocused}
        style={[
          {
            flex: 1,
            alignItems: 'center',
            justifyContent: 'flex-end',
            paddingHorizontal: SIDE.head,
            paddingBottom: 7,
          },
          RING_INSIDE,
          Platform.OS === 'web' && ({ scrollMarginLeft: namesWidth } as unknown as ViewStyle),
        ]}>
        <Words
          size={size}
          line={18}
          weight="semi"
          color="soft"
          style={{ textAlign: 'center' }}>
          {column.label}
        </Words>
        {!!column.name && <LessonName {...column.name} />}
      </Pressable>
    </View>
  );
});

export const NameCell = memo(function NameCell({
  studentid,
  name,
  username,
  height,
  onOpen,
  style,
  buttonRef,
}: ListName & {
  studentid: string;
  /** To move the focus to this name. */
  buttonRef?: RefObject<View>;
  height: number;
  onOpen: (studentid: string) => void;
  style?: ViewStyle;
}) {
  const theme = useTheme();
  const size = useTextSize(13);
  const width = useNameWidth();
  const { text } = usePageText(scriptLanguage(name));
  return (
    <View
      {...role('rowheader')}
      style={[
        {
          width,
          height,
          backgroundColor: theme.colors.surface,
          ...line(theme.colors.divider),
        },
        style,
      ]}>
      <Pressable
        ref={buttonRef}
        testID={`glance-name-${studentid}`}
        accessibilityRole="button"
        accessibilityLabel={cardLabel(name, username)}
        onPress={() => onOpen(studentid)}
        style={[{ flex: 1, justifyContent: 'center', paddingHorizontal: 14 }, RING_INSIDE]}>
        <PersonName
          name={name}
          username={username}
          numberOfLines={2}
          style={text('body', 'bold', size, theme.colors.onBackground, 18)}
        />
      </Pressable>
    </View>
  );
});

/** One learner on one column: a check, the best try, "1 of 2" or a dash. */
function Mark({ cell }: { cell: GridCell }) {
  const { t } = useTranslation();
  const { text, theme } = usePageText();
  const size = useTextSize(13);
  if (cell.kind === 'notTried') {
    return (
      <Text style={text('body', 'semi', size, theme.colors.onSurfaceVariant, 18)}>–</Text>
    );
  }
  const passed = cell.kind === 'passed';
  return (
    <View
      style={{
        minWidth: 64,
        maxWidth: '100%',
        minHeight: 32,
        paddingHorizontal: SIDE.mark,
        borderRadius: 7,
        alignItems: 'center',
        justifyContent: 'center',
        // The colour at 18%, under its own text colour.
        backgroundColor: `${passed ? theme.colors.success : theme.colors.warning}2E`,
      }}>
      {passed ? (
        <MaterialIcons
          {...HIDE_FROM_SCREEN_READERS}
          name="check"
          size={18}
          color={theme.colors.successText}
        />
      ) : (
        <Text
          style={[
            text('body', 'semi', size, theme.colors.warningText, 18),
            { textAlign: 'center' },
          ]}>
          {cell.kind === 'tried'
            ? `${cell.percent}%`
            : t('teacher.grid.of', { passed: cell.passed, total: cell.total })}
        </Text>
      )}
    </View>
  );
}

function useCellSentence() {
  const { t } = useTranslation();
  return (name: string, column: string, cell: GridCell) =>
    t('teacher.grid.cell', {
      name,
      lesson: column,
      result:
        cell.kind === 'passed'
          ? t('teacher.passed')
          : cell.kind === 'tried'
            ? t('teacher.grid.cellBest', { best: cell.percent })
            : cell.kind === 'part'
              ? t('teacher.grid.of', { passed: cell.passed, total: cell.total })
              : t('teacher.notTried'),
    });
}

// A height, not flex: in a browser Spoken puts this on a box of its own, inside
// one with no size.
const centred = { alignItems: 'center', justifyContent: 'center' } as const;

/** A learner's cells, one for each column. */
export const CellRow = memo(function CellRow({
  studentid,
  name,
  columns,
  cells,
  width,
  height,
}: {
  studentid: string;
  /** As the row's sentences say it: with the username where two share a name. */
  name: string;
  columns: readonly ColumnHead[];
  cells: readonly GridCell[];
  width: number;
  height: number;
}) {
  const sentence = useCellSentence();
  return (
    <>
      {columns.map((column, index) => (
        <View key={column.key} {...role('cell')} style={{ width, height }}>
          <Spoken
            testID={`glance-cell-${studentid}-${column.key}`}
            sentence={sentence(name, column.label, cells[index])}
            style={[centred, { height }]}>
            <Mark cell={cells[index]} />
          </Spoken>
        </View>
      ))}
    </>
  );
});

/** "Passed", under the names. */
export function PassedHead({ height, style }: { height: number; style?: ViewStyle }) {
  const { t } = useTranslation();
  const width = useNameWidth();
  const theme = useTheme();
  const ground = useFootGround();
  const size = useTextSize(13);
  return (
    <View
      {...role('rowheader')}
      style={[
        {
          width,
          height,
          justifyContent: 'center',
          paddingHorizontal: 14,
          backgroundColor: ground,
          ...line(theme.colors.divider),
        },
        style,
      ]}>
      <Words size={size} line={18} weight="semi">
        {t('teacher.passed')}
      </Words>
    </View>
  );
}

/** How many passed, for each column. */
export function PassedRow({
  columns,
  counts,
  total,
  width,
  height,
}: {
  columns: readonly ColumnHead[];
  counts: readonly number[];
  total: number;
  width: number;
  height: number;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const ground = useFootGround();
  const size = useTextSize(13);
  return (
    <>
      {columns.map((column, index) => {
        const of = t('teacher.grid.of', { passed: counts[index], total });
        return (
          <View
            key={column.key}
            {...role('cell')}
            style={{ width, height, backgroundColor: ground, ...line(theme.colors.divider) }}>
            <Spoken
              testID={`glance-passed-${column.key}`}
              sentence={t('teacher.grid.cell', {
                name: t('teacher.passed'),
                lesson: column.label,
                result: of,
              })}
              style={[centred, { height, paddingHorizontal: SIDE.foot }]}>
              <Words
                size={size}
                line={18}
                weight="semi"
                style={{ textAlign: 'center' }}>
                {of}
              </Words>
            </Spoken>
          </View>
        );
      })}
    </>
  );
}
