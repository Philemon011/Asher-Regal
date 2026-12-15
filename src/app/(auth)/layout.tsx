import Image from "next/image";
import Link from "next/link";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="grid min-h-dvh place-items-center bg-gradient-to-b from-cream via-cream to-rose/40 px-5 py-10">
      <div className="w-full max-w-md">
        <Link
          href="/"
          aria-label="Retour à l'accueil"
          className="mx-auto block w-fit"
        >
          <Image
            src="/logo.png"
            alt="Asher Regal"
            width={425}
            height={273}
            preload
            className="h-24 w-auto sm:h-28"
          />
        </Link>
        <div className="mt-8 rounded-[2rem] border border-line bg-surface p-6 shadow-[0_24px_60px_-30px_rgba(74,52,52,0.35)] sm:p-8">
          {children}
        </div>
      </div>
    </main>
  );
}