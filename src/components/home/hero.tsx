"use client";

import Image from "next/image";
import { MotionConfig, motion } from "motion/react";
import { OrderButton } from "@/components/home/order-button";

const ease = [0.22, 1, 0.36, 1] as const;

const item = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.7, ease } },
};

const mascots = {
  hidden: { opacity: 0, scale: 0.92, y: 24 },
  show: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { duration: 0.9, ease },
  },
};

export function Hero() {
  return (
    <MotionConfig reducedMotion="user">
      <motion.section
        initial="hidden"
        animate="show"
        variants={{ show: { transition: { staggerChildren: 0.12 } } }}
        className="mx-auto grid max-w-6xl items-center gap-6 px-6 pb-10 pt-14 sm:pt-20 lg:grid-cols-[1.1fr_1fr] lg:gap-10 lg:px-8 lg:pt-16"
      >
        <div className="text-center lg:text-left">
          <motion.p
            variants={item}
            className="inline-flex rounded-full border border-line bg-surface px-4 py-1.5 text-xs font-medium tracking-caps text-ink-soft"
          >
            Faits maison, avec amour
          </motion.p>

          <motion.h1
            variants={item}
            className="isolate mt-6 font-display text-4xl uppercase leading-[1.1] text-ink sm:text-6xl"
          >
            Des gâteaux{" "}
            <span className="relative whitespace-nowrap">
              <span
                aria-hidden="true"
                className="absolute inset-x-0 bottom-1 -z-10 h-3 rounded-full bg-rose sm:h-4"
              />
              moelleux
            </span>
            , faits maison
          </motion.h1>

          <motion.p
            variants={item}
            className="mx-auto mt-6 max-w-md text-base leading-relaxed text-ink-soft lg:mx-0"
          >
            Croustillants à l&apos;extérieur, fondants à l&apos;intérieur.
            Choisissez vos gâteaux et on s&apos;occupe du reste.
          </motion.p>

          <motion.div variants={item} className="mt-9">
            <OrderButton />
          </motion.div>
        </div>

        <motion.div
          variants={mascots}
          className="relative isolate mx-auto w-full max-w-sm sm:max-w-md lg:max-w-none"
        >
          {/* Cercle doux derrière les mascottes */}
          <div
            aria-hidden="true"
            className="absolute inset-x-[8%] bottom-[4%] top-[14%] -z-10 rounded-full bg-gradient-to-br from-sage via-vanilla to-rose blur-[2px]"
          />

          <motion.div
            animate={{ y: [0, -10, 0] }}
            transition={{ duration: 4, ease: "easeInOut", repeat: Infinity }}
          >
            <Image
              src="/mascottes.webp"
              alt="Les deux mascottes Asher Regal, des olives pâtissières avec un fouet et un rouleau"
              width={1000}
              height={763}
              preload
              sizes="(min-width: 1024px) 520px, (min-width: 640px) 448px, 384px"
              className="h-auto w-full drop-shadow-[0_24px_30px_rgba(57,62,40,0.18)]"
            />
          </motion.div>
        </motion.div>
      </motion.section>
    </MotionConfig>
  );
}
