import { Provider } from "./client";
import "@fontsource-variable/inter/index.css";
import "@fontsource-variable/plus-jakarta-sans/index.css";

import "./style.css";
import "./crm.css";
import "./glass.css";
import "./journey.css";
import "./sky.css";
import { initialSky } from "./sky";
import { headers } from "next/headers";
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      suppressHydrationWarning
      lang={((await headers()).get("x-rs-language") || "en") + "-IN"}
    >
      <head>
        {/* Resolve the saved palette before content paints, even on full navigations. */}
        <script
          dangerouslySetInnerHTML={{
            __html: initialSky,
          }}
        />
      </head>
      <body>
        <div className="trip-sky" aria-hidden="true">
          <span />
        </div>
        <Provider>{children}</Provider>
      </body>
    </html>
  );
}
