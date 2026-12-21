import { Suspense } from "react";
import { notFound } from "next/navigation";
import MissingPage from "../not-found";

async function ResolvePath({ params }: PageProps<"/app/[...missing]">) {
  await params;
  return notFound();
}

export default function UnknownMemberPath(props: PageProps<"/app/[...missing]">) {
  return <Suspense fallback={<MissingPage />}><ResolvePath {...props} /></Suspense>;
}
