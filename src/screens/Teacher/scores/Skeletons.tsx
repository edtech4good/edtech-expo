import { View } from 'react-native';

import SkeletonBlock from '@/components/ui/SkeletonBlock';

import { ListCard } from '../parts';

function Rows({ count }: { count: number }) {
  return (
    <ListCard>
      {Array.from({ length: count }, (_, index) => (
        <View key={index} style={{ padding: 14, gap: 8 }}>
          <SkeletonBlock width="30%" height={12} tone="light" />
          <SkeletonBlock width="60%" height={16} />
          <SkeletonBlock width="100%" height={8} tone="light" />
        </View>
      ))}
    </ListCard>
  );
}

export function ScoresSkeleton() {
  return <Rows count={4} />;
}

export function QuizSkeleton() {
  return (
    <View style={{ gap: 14 }}>
      <SkeletonBlock width="50%" height={20} />
      <SkeletonBlock width="80%" height={36} tone="light" />
      <Rows count={5} />
    </View>
  );
}
