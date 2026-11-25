import { Skeleton, SkeletonRows } from '@/components/ui';

export default function Loading() {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <Skeleton className="h-7 w-48" />
      <SkeletonRows rows={6} />
    </div>
  );
}
