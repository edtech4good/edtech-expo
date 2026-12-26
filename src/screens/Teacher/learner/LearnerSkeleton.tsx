import { View } from 'react-native';

import PageCard from '@/components/ui/PageCard';
import SkeletonBlock from '@/components/ui/SkeletonBlock';

/** Grey blocks in the shape of the page. */
export default function LearnerSkeleton() {
  return (
    <>
      <PageCard padding={16} style={{ gap: 10 }}>
        <SkeletonBlock width="45%" height={14} tone="light" />
        <SkeletonBlock width="70%" height={18} />
        <SkeletonBlock width="100%" height={8} />
      </PageCard>
      {[0, 1].map(section => (
        <View key={section} style={{ gap: 10 }}>
          <SkeletonBlock width="30%" height={20} />
          <PageCard padding={14} style={{ gap: 18 }}>
            {[0, 1, 2].map(row => (
              <SkeletonBlock key={row} width="80%" height={30} tone="light" />
            ))}
          </PageCard>
        </View>
      ))}
    </>
  );
}
