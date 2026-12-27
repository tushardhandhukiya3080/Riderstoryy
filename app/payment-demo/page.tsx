import { notFound } from "next/navigation";
import Demo from "./demo";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Payment demo | Rider’s Story",
  robots: { index: false, follow: false },
};
export default function Page() {
  if (process.env.RIDER_MODE !== "local" || process.env.RENDER === "true")
    notFound();
  return <Demo />;
}
