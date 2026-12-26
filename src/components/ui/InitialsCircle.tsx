import { useAppSelector } from '@/redux';
import { getSelectedLanguage } from '@/redux/slices';
import { useFont } from '@/services';
import { Text, View, ViewProps } from 'react-native';
import { useTheme } from 'styled-components/native';

const SIZE = 40;
const FONT_SIZE = 16;

/** The name the navigation shows for a person: their names, else the username. */
export function personName(profile?: {
  studentfirstname?: string;
  studentlastname?: string;
  schoolusername?: string;
}): string {
  const fullName = `${profile?.studentfirstname ?? ''} ${
    profile?.studentlastname ?? ''
  }`.trim();
  return fullName || profile?.schoolusername || '';
}

// Code-point safe initials from a full name (first + last word).
function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '';
  const first = Array.from(parts[0])[0] ?? '';
  const last =
    parts.length > 1 ? Array.from(parts[parts.length - 1])[0] ?? '' : '';
  return `${first}${last}`;
}

/** A person's initials in a blue circle (the corporate rail and side menu). */
export default function InitialsCircle({
  name,
  ...viewProps
}: { name: string } & ViewProps) {
  const theme = useTheme();
  const isKhmer = useAppSelector(getSelectedLanguage) === 'km';
  const fontFamily = useFont('bold', 'display');

  return (
    <View
      {...viewProps}
      style={{
        width: SIZE,
        height: SIZE,
        borderRadius: theme.radii.pill,
        backgroundColor: theme.colors.primary,
        justifyContent: 'center',
        alignItems: 'center',
      }}>
      <Text
        style={{
          fontFamily,
          fontSize: FONT_SIZE,
          lineHeight: isKhmer ? Math.round(FONT_SIZE * 1.6) : 20,
          letterSpacing: 0,
          color: theme.colors.onPrimary,
        }}>
        {initialsOf(name)}
      </Text>
    </View>
  );
}
