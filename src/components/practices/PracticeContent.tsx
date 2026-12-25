import { PracticeHandler } from '@/models';
import { PracticeProps } from '@/screens/Practice/PracticeScreen';
import { resolveQuestionModule } from '@/screens/Practice/Corporate/registry';
import _ from 'lodash';
import { forwardRef, useEffect, useMemo } from 'react';
import SizedBox from '../layouts/SizedBox';
import AnswerPicturesAhead from './AnswerPicturesAhead';
import { questionRenderKey } from './questionKey';

export default forwardRef<PracticeHandler, PracticeProps>(
  function PracticeContent(
    {
      question,
      currentQuestionIndex,
      maxQuestion,
      onRetry,
      onSubmit,
      hideRetry,
      mode,
      onContinue,
      scoreAtEnd,
    },
    ref,
  ) {
    useEffect(() => {
      console.log('Current Question Index: ', currentQuestionIndex);
    }, [question, currentQuestionIndex]);

    // Templates 1 to 8 get the rebuilt module, the rest their legacy
    // renderer: see screens/Practice/Corporate.
    const Module = useMemo(
      () => resolveQuestionModule(question.templatetypeid),
      [question.templatetypeid],
    );

    // Keyed on the question's position, so every question gets a fresh
    // renderer (see questionKey.ts).
    //
    // Memoised on the question, as before: the renderer is not re-rendered
    // when the screen re-renders (the result popup opening, for one), and it
    // keeps the callbacks it was first given. `onContinue` is stable.
    const ModuleToRender = useMemo(
      () =>
        Module ? (
          <Module
            ref={ref}
            key={questionRenderKey(currentQuestionIndex)}
            question={question}
            currentQuestionIndex={currentQuestionIndex}
            maxQuestion={maxQuestion}
            hideRetry={hideRetry}
            onSubmit={onSubmit}
            onRetry={onRetry}
            mode={mode}
            onContinue={onContinue}
            scoreAtEnd={scoreAtEnd}
          />
        ) : undefined,
      [question, currentQuestionIndex, Module],
    );

    console.log('Mod: ', ModuleToRender);

    if (_.isEmpty(question))
      return <SizedBox.Large width backgroundColor="red" />;

    return (
      <>
        {ModuleToRender}
        <AnswerPicturesAhead />
      </>
    );
  },
);
