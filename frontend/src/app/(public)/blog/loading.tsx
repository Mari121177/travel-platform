import { CardSkeleton, Skeleton } from "@/components/ui/Skeleton";

export default function BlogLoading() {
  return (
    <div className="container-page space-y-6 py-8 sm:py-10" aria-busy="true">
      <Skeleton className="h-10 w-1/3" />
      <Skeleton className="h-12 w-full" />
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <CardSkeleton />
        <CardSkeleton />
        <CardSkeleton />
      </div>
    </div>
  );
}
