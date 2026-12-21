export async function requestGemini(options: RequestInit) {
  const send = (model: string) =>
    fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/" +
        model +
        ":generateContent",
      options,
    );
  const primary = await send("gemini-3.5-flash-lite");
  if (![404, 503].includes(primary.status)) return primary;
  return send("gemini-3.1-flash-lite");
}
