export const STUDIO_URL = "https://www.artistudyo.com";

const STUDIO_NAME = "Artı Stüdyo";

/** Metindeki "Artı Stüdyo" adını siteye bağlar; altı yalnızca üstüne gelince çizilir */
export function StudioText({ text }: { text: string }) {
  const [before, after] = text.split(STUDIO_NAME);
  return (
    <>
      {before}
      <a
        href={STUDIO_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="whitespace-nowrap decoration-1 underline-offset-4 hover:underline focus-visible:underline"
      >
        {STUDIO_NAME}
      </a>
      {after}
    </>
  );
}
