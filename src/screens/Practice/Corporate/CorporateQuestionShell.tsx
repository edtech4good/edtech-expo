import {
  forwardRef,
  useCallback,
  useContext,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import {
  LayoutChangeEvent,
  Platform,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomTabBarHeightContext } from '@react-navigation/bottom-tabs';
import { useTheme } from 'styled-components/native';
import _ from 'lodash';

import { Images } from '@/assets';
import { PracticeHandler, QuestionHeading } from '@/models';
import { useDesign, useFont, useResource } from '@/services';
import AppButton from '@/components/ui/AppButton';
import RefreshIcon from '@/components/ui/icons/RefreshIcon';
import ListenPill from '@/components/kit/ListenPill';
import QuestionColumn from '@/components/kit/QuestionColumn';
import ResultStrip from '@/components/kit/ResultStrip';
import { scaled } from '@/components/kit/kitScale';
import {
  KitScaleContext,
  useKitScale,
  useSmallText,
  useTileText,
} from '@/components/kit/kitText';
import type { PracticeProps } from '../PracticeScreen';
import {
  effectCall,
  INITIAL_SHELL_STATE,
  MAX_PRACTICE_TRIES,
  pressArmed,
  retried,
  revealed,
  ShellAction,
  ShellActionId,
  shellFooterActions,
  shellPress,
  ShellState,
  stripKind,
} from './shellLogic';
import {
  cardPaddingVertical,
  computeBodyLayout,
  kitScaleFor,
  questionClamped,
  recordCardLayout,
  shellSpacing,
  stripUnderViewport,
} from './shellLayout';
import type { QuestionBody, QuestionBodyReport } from './types';

/** The gap between the result strip and the buttons in the footer. */
const FOOTER_ROW_GAP = 10;
/**
 * Kids on a screen narrower than this: Retry goes without its icon, so the
 * Khmer word on Submit, in the larger kids button, stays on one line.
 */
const NARROW_FOOTER_BELOW = 330;

export interface CorporateQuestionShellProps extends PracticeProps {
  /** The type-specific part: see types.ts and README.md. */
  Body: QuestionBody;
}

/**
 * The question frame every rebuilt type shares, in both designs: the 760
 * column, the question card (heading text and its Listen pill), the body, the
 * inline result strip in place of ResultPopUp, and the footer.
 *
 * It makes the same calls the legacy renderers make (see shellLogic.ts), so the
 * screens record, retry and move on exactly as before. The kids design differs
 * in three ways: larger sizes (the kit scale, 1 on a short screen), "Show
 * answer" only once the three tries are used, and a mascot in the result strip.
 */
export default forwardRef<PracticeHandler, CorporateQuestionShellProps>(
  function CorporateQuestionShell(props, ref) {
    // A fresh shell (tries, result, the body's answer) for every question.
    // PracticeContent now keys every renderer on the question's position
    // (questionKey.ts), so this is belt and braces; kept as it was.
    return (
      <QuestionShell key={props.currentQuestionIndex} ref={ref} {...props} />
    );
  },
);

const QuestionShell = forwardRef<PracticeHandler, CorporateQuestionShellProps>(
  function QuestionShell(
    {
      Body,
      question,
      mode = 'practice',
      hideRetry = false,
      scoreAtEnd = false,
      currentQuestionIndex,
      maxQuestion,
      onSubmit = () => undefined,
      onContinue = () => undefined,
    },
    ref,
  ) {
    const theme = useTheme();
    const { t } = useTranslation();
    // The heading's text may be in another language than the interface
    // (bilingual content): its typography follows the text.
    const headingLanguage: string | undefined = _.get(
      question,
      'questionobject.questionheading.textLanguage.headingtext',
    );
    const headingFont = useFont('bold', 'display', headingLanguage);
    const { isCorporate } = useDesign();
    const themeScale = useKitScale();
    const showAnswerFrom = isCorporate ? 1 : MAX_PRACTICE_TRIES;
    const insets = useSafeAreaInsets();
    const tabBarHeight = useContext(BottomTabBarHeightContext) ?? 0;

    const [state, setState] = useState<ShellState>(INITIAL_SHELL_STATE);
    // The latest state, updated synchronously on every press. Presses read
    // this, not the render-time `state`, so two taps before React re-renders
    // see the first tap's result (a second Submit or Next is then refused).
    const stateRef = useRef<ShellState>(INITIAL_SHELL_STATE);
    // When the footer's buttons last became new: this shell mounts per
    // question (see the key above), every result state has its own buttons,
    // and a new attempt (resetKey) starts them afresh. A tap in the first
    // ARM_MS is the tail of a double tap on the button that stood there before
    // (see ARM_MS).
    const buttonsSince = useRef(Date.now());
    const commit = (next: ShellState) => {
      if (next === stateRef.current) return;
      if (
        next.resultState !== stateRef.current.resultState ||
        next.resetKey !== stateRef.current.resetKey
      )
        buttonsSince.current = Date.now();
      stateRef.current = next;
      setState(next);
    };
    const [ready, setReady] = useState(false);
    const reportRef = useRef<QuestionBodyReport | null>(null);

    const report = useCallback((r: QuestionBodyReport) => {
      reportRef.current = r;
      setReady(r.ready);
    }, []);

    // Today's handle, so the screens' practiceRef keeps working.
    useImperativeHandle(
      ref,
      () => ({
        retry() {
          commit(retried(stateRef.current));
        },
        submit() {
          press('submit');
        },
        revealAnswer() {
          commit(revealed(stateRef.current));
        },
      }),
    );

    const heading = _.get(
      question,
      'questionobject.questionheading',
      {},
    ) as QuestionHeading;
    const headingAudio = useResource(
      { name: _.get(heading, 'headingfile.filename', '') },
      [heading],
    );

    const feedback = question?.questionobject?.questionfeedback;

    // The body's space, measured (shellLayout.ts): the ScrollView's frame,
    // the question card, and the result strip while it shows. The footer is
    // outside the ScrollView, so the strip appearing shrinks the viewport
    // and the body is told the smaller height.
    const [viewport, setViewport] = useState<{
      width: number;
      height: number;
    } | null>(null);
    const [cardHeight, setCardHeight] = useState<number | null>(null);
    const [regularCardHeight, setRegularCardHeight] = useState<number | null>(
      null,
    );
    const [cardWidth, setCardWidth] = useState<number | null>(null);
    const [regularCardWidth, setRegularCardWidth] = useState<number | null>(
      null,
    );
    const [stripBlock, setStripBlock] = useState(0);
    // Whether the strip was showing when the viewport was last measured.
    const [viewportHasStrip, setViewportHasStrip] = useState(false);

    const press = (id: ShellActionId) => {
      const result = shellPress(stateRef.current, id, {
        mode,
        ready,
        hideRetry,
        scoreAtEnd,
        showAnswerFrom,
        armed: pressArmed(buttonsSince.current, Date.now()),
        evaluate: () =>
          reportRef.current
            ? reportRef.current.evaluate()
            : { iscorrect: false, answer: null, perItem: {} },
      });
      commit(result.state);
      const call = effectCall(result.effect);
      if (call?.fn === 'onSubmit') {
        const a = call.args;
        if (a.length === 5) onSubmit(a[0], a[1], a[2], a[3], a[4]);
        else onSubmit(a[0], a[1], a[2]);
      } else if (call?.fn === 'onSubmitThenContinue') {
        const a = call.args;
        onSubmit(a[0], a[1], a[2], a[3], a[4]);
        onContinue();
      } else if (call?.fn === 'onContinue') onContinue();
    };

    const actions = shellFooterActions({
      mode,
      resultState: state.resultState,
      tries: state.tries,
      ready,
      hideRetry,
      leaving: state.leaving,
      scoreAtEnd,
      isLast: maxQuestion > 0 && currentQuestionIndex >= maxQuestion,
      showAnswerFrom,
    });
    const kind = stripKind(state);
    const layout = computeBodyLayout({
      viewport,
      cardHeight,
      cardWidth,
      regularCardHeight,
      regularCardWidth,
      stripHeight: stripUnderViewport(viewportHasStrip, stripBlock),
      gutter: theme.layouts.pageHorizontalPadding,
    });
    const compact = layout?.compact ?? false;
    const spacing = shellSpacing(compact);
    const kitScale = kitScaleFor(compact, themeScale);
    // The kids mascot beside the result; a short screen has no room for it.
    const mascot =
      isCorporate || compact || !kind
        ? undefined
        : kind === 'correct'
          ? Images.CorrectExpression
          : Images.IncorrectExpression;
    // A short screen with the result showing: the question gives the
    // pictures back some room (one line, the Listen disc, tighter padding).
    const clamped = questionClamped(compact, kind !== null);
    const onViewportLayout = (e: LayoutChangeEvent) => {
      const { width, height } = e.nativeEvent.layout;
      setViewport(v =>
        v && v.width === width && v.height === height ? v : { width, height },
      );
      // This viewport was measured with the strip showing, or not: the
      // compact decision adds the strip back only for such a viewport.
      setViewportHasStrip(kind !== null);
    };
    const onCardLayout = (e: LayoutChangeEvent) => {
      const { width, height } = e.nativeEvent.layout;
      setCardHeight(height);
      setCardWidth(width);
      // Compact is decided on the regular card's height, at the width it
      // was measured (see ShellMeasures). A compact or clamped card never
      // updates it (recordCardLayout), so the decision cannot flap.
      const next = recordCardLayout(
        { regularCardHeight, regularCardWidth },
        { height, width },
        compact,
      );
      setRegularCardHeight(next.regularCardHeight);
      setRegularCardWidth(next.regularCardWidth);
    };
    const onStripLayout = (e: LayoutChangeEvent) =>
      setStripBlock(e.nativeEvent.layout.height + FOOTER_ROW_GAP);
    const summary = state.evaluation?.summary;
    const message =
      kind === 'correct'
        ? feedback?.correctmessage || undefined
        : kind === 'incorrect'
          ? feedback?.incorrectmessage || undefined
          : undefined;

    // As PracticeFooter: the bottom tab bar (phone) already reserves the
    // safe-area inset, and iOS's SafeAreaView pads it too.
    const safeBottomPadding =
      tabBarHeight > 0 || Platform.OS === 'ios' ? 0 : insets.bottom;

    const narrowFooter =
      !isCorporate && viewport !== null && viewport.width < NARROW_FOOTER_BELOW;

    const renderButton = (a: ShellAction, _i: number, all: ShellAction[]) => {
      const primary = a.emphasis === 'primary';
      // A button on its own fills the row (Show answer on the last try).
      const fill = primary || all.length === 1;
      const testID =
        a.id === 'submit'
          ? 'footer-submit'
          : a.id === 'retry'
            ? 'footer-retry'
            : `result-${a.id}`;
      return (
        <View key={a.id} style={fill ? { flex: 1 } : undefined}>
          <AppButton
            testID={testID}
            label={t(a.labelKey)}
            variant={primary ? 'primary' : 'secondary'}
            size="lg"
            fullWidth={fill}
            disabled={a.disabled}
            icon={
              a.id === 'retry' && !narrowFooter ? (
                <RefreshIcon color={theme.colors.primary} />
              ) : undefined
            }
            onPress={() => press(a.id)}
          />
        </View>
      );
    };

    // Submit and Retry keep today's order (Submit first). After a result the
    // secondary action (Show answer) leads and the primary one fills the row.
    const ordered =
      state.resultState === 'answering'
        ? actions
        : [
            ...actions.filter(a => a.emphasis === 'secondary'),
            ...actions.filter(a => a.emphasis === 'primary'),
          ];

    return (
      <KitScaleContext.Provider value={kitScale}>
      <View
        style={{
          flex: 1,
          alignSelf: 'stretch',
          backgroundColor: theme.colors.background,
        }}>
        <ScrollView
          testID="question-scroll"
          style={{ flex: 1 }}
          onLayout={onViewportLayout}
          // flexGrow: Android clips to the content's box, so a word carried below a short question vanished.
          contentContainerStyle={{ flexGrow: 1, paddingVertical: spacing.scrollPadding }}>
          <QuestionColumn>
            {/* onLayout is on a plain wrapper: on the web it fires from a
                ResizeObserver, which watches the content box, so on the card
                itself a change of padding alone (the clamp) went unseen. */}
            <View onLayout={onCardLayout}>
              <View
                testID="question-card"
                style={[
                  {
                    backgroundColor: theme.colors.surface,
                    borderRadius: theme.radii.card,
                    borderWidth: 1,
                    borderColor: theme.colors.divider,
                    alignItems: 'center',
                  },
                  // Compact (a short screen): tighter padding and the Listen
                  // pill inline, before the heading.
                  compact
                    ? {
                        flexDirection: 'row',
                        paddingHorizontal: 16,
                        paddingVertical: cardPaddingVertical(true, clamped),
                        columnGap: clamped ? 10 : 12,
                      }
                    : {
                        paddingHorizontal: 20,
                        paddingVertical: cardPaddingVertical(false, false),
                        rowGap: 14,
                      },
                ]}>
                <ListenPill
                  testID="question-listen"
                  clipId={`question-${_.get(question, 'questionid', '')}`}
                  source={_.isEmpty(heading.headingfile) ? '' : headingAudio}
                  // Clamped: the disc alone, still the same control (a clip
                  // that is playing keeps playing).
                  compact={clamped}
                />
                <Heading
                  text={heading.headingtext}
                  textLanguage={headingLanguage}
                  fontFamily={headingFont}
                  compact={compact}
                  clamped={clamped}
                />
              </View>
            </View>
            <View style={{ height: spacing.cardGap }} />
            <Body
              question={question}
              mode={mode}
              tries={state.tries}
              resetKey={state.resetKey}
              resultState={state.resultState}
              disabled={state.resultState !== 'answering' || state.leaving}
              marks={
                state.resultState === 'correct' ||
                state.resultState === 'incorrect'
                  ? (state.evaluation?.perItem ?? {})
                  : null
              }
              showAnswer={state.resultState === 'revealed'}
              report={report}
              layout={layout}
            />
          </QuestionColumn>
        </ScrollView>
        <View
          style={{
            alignSelf: 'stretch',
            backgroundColor: theme.colors.surface,
            borderTopWidth: 1,
            borderTopColor: theme.colors.divider,
            paddingBottom: safeBottomPadding,
          }}>
          <QuestionColumn
            style={{
              paddingVertical: theme.layouts.large,
              rowGap: FOOTER_ROW_GAP,
            }}>
            {kind ? (
              <View onLayout={onStripLayout}>
                <ResultStrip
                  testID="result-strip"
                  kind={kind}
                  correctCount={summary?.correctCount}
                  total={summary?.total}
                  readBack={summary?.readBack}
                  message={message}
                  picture={mascot}
                  messageLanguage={
                    kind === 'correct'
                      ? feedback?.textLanguage?.correctmessage
                      : feedback?.textLanguage?.incorrectmessage
                  }
                />
              </View>
            ) : null}
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                columnGap: 12,
              }}>
              {ordered.map(renderButton)}
            </View>
          </QuestionColumn>
        </View>
      </View>
      </KitScaleContext.Provider>
    );
  },
);

/** The question's words. A component of its own so it reads the shell's kit scale. */
function Heading({
  text,
  textLanguage,
  fontFamily,
  compact,
  clamped,
}: {
  text: string | undefined;
  textLanguage: string | undefined;
  fontFamily: string;
  compact: boolean;
  clamped: boolean;
}) {
  const theme = useTheme();
  const scale = useKitScale();
  const small = useSmallText(textLanguage);
  const tile = useTileText(textLanguage);
  const size = scaled(theme.fontSizes.subtitle, scale);
  return (
    <Text
      accessibilityRole="header"
      // Clamped to one line; the whole question is still read.
      numberOfLines={clamped ? 1 : undefined}
      accessibilityLabel={clamped ? text : undefined}
      testID="question-heading"
      style={
        compact
          ? {
              // The kit's tile size (17/22, Khmer 17/30), one step down from
              // the regular heading.
              flex: 1,
              fontFamily,
              fontSize: tile.fontSize,
              lineHeight: tile.lineHeight,
              color: theme.colors.onBackground,
              textAlign: 'left',
            }
          : {
              fontFamily,
              fontSize: size,
              // Khmer marks need the taller leading (design v2.1).
              lineHeight: small.km ? size * 1.65 : undefined,
              color: theme.colors.onBackground,
              textAlign: 'center',
            }
      }>
      {text}
    </Text>
  );
}
