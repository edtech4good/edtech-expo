import { MaterialIcons } from '@expo/vector-icons';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { HIDE_FROM_SCREEN_READERS } from '@/components/ui/a11yHidden';
import AppButton from '@/components/ui/AppButton';
import ScrimModal from '@/components/ui/ScrimModal';
import { spaceKey } from '@/components/ui/spaceKey';
import usePageText from '@/components/ui/usePageText';
import { cardLabel } from '@/components/cardLabel';

import { moveFocusTo } from './focus';
import { useSmallSize } from './sizes';

export interface ChoiceOption {
  id: string;
  label: string;
  /** The language of the label when it is content. */
  labelLanguage?: string;
  /** A second line ("24 learners"; a curriculum and grade). */
  detail?: string;
  detailLanguage?: string;
}

/**
 * The list opens while Enter is still down on the field, and the key goes on
 * repeating on the chosen row: without this, letting it go would choose that
 * row and close the list. A browser's alone; a phone never calls it.
 */
const heldEnter = {
  onKeyDownCapture: (event: {
    key: string;
    repeat: boolean;
    preventDefault: () => void;
    stopPropagation: () => void;
  }) => {
    if (event.key !== 'Enter' || !event.repeat) return;
    event.preventDefault();
    event.stopPropagation();
  },
};

function OptionRow({
  option,
  chosen,
  onPress,
  rowRef,
  testID,
}: {
  option: ChoiceOption;
  chosen: boolean;
  onPress: () => void;
  rowRef?: React.Ref<View>;
  testID?: string;
}) {
  const { text: labelText } = usePageText(option.labelLanguage);
  const { text: detailText, theme } = usePageText(option.detailLanguage);
  const small = useSmallSize();
  return (
    <Pressable
      ref={rowRef}
      testID={testID}
      accessibilityRole="radio"
      accessibilityState={{ checked: chosen }}
      aria-checked={chosen}
      accessibilityLabel={cardLabel(option.label, option.detail)}
      onPress={onPress}
      {...spaceKey(onPress)}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        minHeight: 48,
        paddingVertical: 8,
        paddingHorizontal: 8,
        borderRadius: 8,
        backgroundColor: pressed || chosen ? theme.colors.surfaceVariant : 'transparent',
      })}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text
          style={labelText('body', chosen ? 'bold' : 'semi', 15, theme.colors.onSurface, 21)}>
          {option.label}
        </Text>
        {!!option.detail && (
          <Text
            style={detailText('body', 'normal', small, theme.colors.onSurfaceVariant, 18)}>
            {option.detail}
          </Text>
        )}
      </View>
      {/* The check keeps its place, so that choosing moves no text. */}
      <View {...HIDE_FROM_SCREEN_READERS} style={{ width: 24 }}>
        {chosen && <MaterialIcons name="check" size={24} color={theme.colors.primary} />}
      </View>
    </Pressable>
  );
}

/**
 * The list behind a ChoiceField: radio buttons, the chosen one checked and
 * focused when it opens. A choice, Cancel, a tap beside the card, Android Back
 * and Escape close it.
 */
export default function ChoiceDialog({
  visible,
  title,
  options,
  chosenId,
  onChoose,
  onClose,
  testID = 'choice-dialog',
}: {
  visible: boolean;
  title: string;
  options: readonly ChoiceOption[];
  chosenId?: string;
  /** A row was chosen; the dialog then calls onClose itself. */
  onChoose: (id: string) => void;
  onClose: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const { text, theme } = usePageText();
  const chosenRow = useRef<View>(null);

  return (
    <ScrimModal
      visible={visible}
      onRequestClose={onClose}
      onShow={() => moveFocusTo(chosenRow.current)}>
      {/* A tap beside the card closes it. A View, not a control: the web
          dialog keeps focus inside, and would hand it to a Pressable first,
          whatever its tabIndex. */}
      <View
        testID={`${testID}-scrim`}
        accessible={false}
        importantForAccessibility="no"
        style={StyleSheet.absoluteFill}
        onStartShouldSetResponder={() => true}
        onResponderRelease={onClose}
      />
      <View
        testID={testID}
        style={{
          backgroundColor: theme.colors.surface,
          borderRadius: theme.radii.dialog,
          padding: 16,
          gap: 12,
          width: '90%',
          maxWidth: 420,
          maxHeight: '85%',
          alignSelf: 'center',
        }}>
        <Text
          accessibilityRole="header"
          style={text('display', 'bold', 18, theme.colors.onSurface, 23)}>
          {title}
        </Text>
        <ScrollView style={{ flexGrow: 0, flexShrink: 1 }}>
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel={title}
            style={{ gap: 4 }}
            {...heldEnter}>
            {options.map(option => {
              const chosen = option.id === chosenId;
              return (
                <OptionRow
                  key={option.id}
                  testID={`${testID}-option-${option.id}`}
                  rowRef={chosen ? chosenRow : undefined}
                  option={option}
                  chosen={chosen}
                  onPress={() => {
                    onChoose(option.id);
                    onClose();
                  }}
                />
              );
            })}
          </View>
        </ScrollView>
        <AppButton
          testID={`${testID}-cancel`}
          variant="secondary"
          label={t('button.cancel')}
          onPress={onClose}
          fullWidth
        />
      </View>
    </ScrimModal>
  );
}
