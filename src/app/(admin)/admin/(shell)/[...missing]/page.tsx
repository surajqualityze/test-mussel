import { Suspense } from "react";
import { notFound } from "next/navigation";
import AdminNotFound from "../not-found";

async function ResolvePath({ params }: PageProps<"/admin/[...missing]">) {
  await params;
  return notFound();
}

export default function UnknownAdminPath(props: PageProps<"/admin/[...missing]">) {
  return (
    <Suspense fallback={<AdminNotFound />}>
      <ResolvePath {...props} />
    </Suspense>
  );
}
