export function photoSource(name: string, strip = false) {
  const src = "/" + name.toLowerCase() + ".webp";
  if (!["trip", "host", "airport"].includes(name.toLowerCase())) return { src };
  return {
    src: "/3840" + src,
    srcSet: [640, 1280, 3840]
      .map((width) => "/" + width + src + " " + width + "w")
      .join(", "),
    sizes: strip
      ? "(max-width: 700px) 40vw, 22vw"
      : "(max-width: 700px) 100vw, 46vw",
  };
}
