import { redirect } from "next/navigation";
import { protectedSession } from "../../server/db";
import { StaffAuth, KeyLogin } from "../../staff-auth";
export const metadata = {
  title: "Staff sign in",
  robots: { index: false, follow: false },
};
export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ review?: string }>;
}) {
  if (await protectedSession(true))
    redirect(
      (await searchParams).review === "1" ? "/admin/?review=1" : "/admin/",
    );
  return process.env.FIREBASE_PROJECT_ID ? <StaffAuth /> : <KeyLogin />;
}
