import React from "react";
import { motion } from "framer-motion";

export const FlyingPigeon: React.FC = () => {
  return (
    <motion.div
      aria-hidden="true"
      className="m01-header-pigeon-track"
      initial={{ x: "102vw", y: 6 }}
      animate={{
        x: ["102vw", "68vw", "34vw", "-8vw"],
        y: [6, -3, 8, 4],
      }}
      transition={{
        duration: 18,
        repeat: Infinity,
        repeatDelay: 4,
        ease: "easeInOut",
      }}
    >
      <motion.img
        src="/images/telegraph/bird-flying.png"
        alt=""
        className="m01-header-pigeon-img"
        animate={{
          y: [0, -3, 0],
          rotate: [-3, 3, -3],
        }}
        transition={{
          duration: 0.34,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />
    </motion.div>
  );
};