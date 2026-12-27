import { redirect } from "next/navigation";
import { protectedSession, local } from "../server/db";
import CRM from "../crm";
export const metadata = {
  title: "Staff workspace | Rider’s Story",
  robots: { index: false, follow: false },
};
export default async function Staff({ searchParams }: {
  searchParams: Promise<{ review?: string }>;
}) {
  if (!(await protectedSession(true))) {
    redirect((await searchParams).review === "1" ? "/admin/login/?review=1" : "/admin/login/");
  }
  return <CRM signed local={local} />;
}
