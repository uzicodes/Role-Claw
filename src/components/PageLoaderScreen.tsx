import PageLoaderArtwork from "@/components/PageLoaderArtwork";

export default function PageLoaderScreen() {
  return (
    <div
      role="status"
      aria-label="Loading"
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-neutral-950"
    >
      <PageLoaderArtwork />
    </div>
  );
}
