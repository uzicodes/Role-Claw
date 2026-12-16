import Image from "next/image";

export default function PageLoaderArtwork() {
  return (
    <Image
      src="/logo.webp"
      alt="RoleRadar"
      width={208}
      height={208}
      priority
      loading="eager"
      className="page-loader-logo h-36 w-36 object-contain sm:h-44 sm:w-44 md:h-52 md:w-52"
    />
  );
}
