import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getStartedHref, readGetStartedQuery } from "@/lib/get-started";

type SearchParams = Record<string, string | string[] | undefined>;

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await connection();

  redirect(getStartedHref(readGetStartedQuery(await searchParams)));
}
