import { useWindowDimensions, View } from 'react-native';

import PageCard from '@/components/ui/PageCard';
import SkeletonBlock from '@/components/ui/SkeletonBlock';
import { useDesign } from '@/services';

import { usePageFrame } from '../parts';
import ClassStats from './ClassStats';
import { BESIDE, sideWidth } from './layout';
import TopRow from './TopRow';

/** A heading over a card of rows. */
function Block({ rows, rowHeight = 40 }: { rows: number; rowHeight?: number }) {
  return (
    <View style={{ gap: 8 }}>
      <SkeletonBlock width="45%" height={20} />
      <PageCard padding={14} style={{ gap: 12 }}>
        {Array.from({ length: rows }, (_, i) => (
          <SkeletonBlock key={i} width="100%" height={rowHeight} tone={i % 2 ? 'light' : 'dark'} />
        ))}
      </PageCard>
    </View>
  );
}

/**
 * My class while it loads, in the shape of the page. Before the classes are
 * known it has the chooser and the numbers too (`top`); afterwards those stand
 * above it, where they will stay.
 */
export default function Skeleton({ top }: { top: boolean }) {
  const { width } = useWindowDimensions();
  const { wide } = usePageFrame();
  const { isCorporate } = useDesign();
  const beside = width >= BESIDE;
  return (
    <View testID="teacher-class-blocks" style={{ gap: wide ? 18 : 14 }}>
      {top && (
        <TopRow
          chooser={<SkeletonBlock width="100%" height={52} />}
          numbers={<ClassStats />}
        />
      )}
      {!wide ? (
        <>
          <Block rows={3} />
          <Block rows={3} rowHeight={24} />
        </>
      ) : (
        <View
          style={{
            flexDirection: beside ? 'row' : 'column',
            alignItems: beside ? 'flex-start' : 'stretch',
            gap: 20,
          }}>
          <View testID="teacher-blocks-table" style={beside ? { flex: 1, minWidth: 0 } : undefined}>
            <Block rows={6} />
          </View>
          <View
            testID={beside ? 'teacher-blocks-side' : 'teacher-blocks-below'}
            style={
              beside
                ? { width: sideWidth(isCorporate), gap: 18 }
                : { flexDirection: 'row', alignItems: 'flex-start', gap: 20 }
            }>
            <View style={beside ? undefined : { flex: 1, minWidth: 0 }}>
              <Block rows={3} />
            </View>
            <View style={beside ? undefined : { flex: 1, minWidth: 0 }}>
              <Block rows={3} rowHeight={24} />
            </View>
          </View>
        </View>
      )}
    </View>
  );
}
