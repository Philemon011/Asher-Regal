"use client";

import Image from "next/image";
import Link from "next/link";
import { MotionConfig, motion } from "motion/react";
import { OrderButton } from "@/components/home/order-button";

const ease = [0.22, 1, 0.36, 1] as const;
const YEAR = new Date().getFullYear();

// Bas de la page d'accueil : les mascottes invitent à commander.
export function ClosingSection() {
  return (
    <MotionConfig reducedMotion="user">
      <section className="overflow-hidden px-5 pb-10 pt-4 sm:px-8">
        <div className="mx-auto max-w-4xl text-center">
          <motion.div
            initial={{ opacity: 0, y: 40, scale: 0.94 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.9, ease }}
            className="relative isolate mx-auto w-full max-w-md sm:max-w-lg"
          >
            {/* Sol doux sous les mascottes */}
            <div
              aria-hidden="true"
              className="absolute inset-x-[10%] bottom-[2%] -z-10 h-[38%] rounded-[50%] bg-gradient-to-r from-sage via-vanilla to-peach"
            />
            <motion.div
              animate={{ rotate: [0, -1.5, 0, 1.5, 0] }}
              transition={{ duration: 5, ease: "easeInOut", repeat: Infinity }}
            >
              <Image
                src="/mascottes-bas.webp"
                alt="Les mascottes Asher Regal vous saluent, fouet et rouleau à la main"
                width={900}
                height={696}
                sizes="(min-width: 640px) 512px, 90vw"
                className="h-auto w-full drop-shadow-[0_20px_26px_rgba(57,62,40,0.18)]"
              />
            </motion.div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-40px" }}
            transition={{ duration: 0.7, ease, delay: 0.15 }}
          >
            <h2 className="mt-8 font-display text-3xl uppercase leading-tight text-ink sm:text-5xl">
              Prêts à vous régaler ?
            </h2>
            <p className="mx-auto mt-4 max-w-md text-ink-soft">
              Nos deux petits pâtissiers sont déjà en cuisine. Il ne manque plus
              que votre commande !
            </p>
            <div className="mt-8">
              <OrderButton />
            </div>
          </motion.div>
        </div>

        <p className="mx-auto mt-16 max-w-4xl border-t border-line pt-6 text-center text-xs text-ink-soft">
          © {YEAR} Asher Regal · Gâteaux faits maison à
          Cotonou ·{" "}
          <Link
            href="/confidentialite"
            className="underline underline-offset-4 transition-colors hover:text-ink"
          >
            Politique de confidentialité
          </Link>
        </p>
      </section>
    </MotionConfig>
  );
}
