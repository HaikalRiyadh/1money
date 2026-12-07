// dollar sign - adapted from Lucide Animated (https://lucide-animated.com)
// Author: dmytro (@pqoqubbw)
// License: MIT. Source: https://github.com/pqoqubbw/icons
// Adapted to use GSAP (matching the project's existing animation stack) + `@/lib/utils`.
"use client";

import { gsap } from "gsap";
import type { HTMLAttributes } from "react";
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";

import { cn } from "@/lib/utils";

const MAIN_PATH_LENGTH = 44;
const SECONDARY_PATH_LENGTH = 22;

export interface DollarSignIconHandle {
  startAnimation: () => void;
  stopAnimation: () => void;
}

interface DollarSignIconProps extends HTMLAttributes<HTMLDivElement> {
  size?: number;
  strokeWidth?: number;
  animateOnMount?: boolean;
}

const DollarSignIcon = forwardRef<DollarSignIconHandle, DollarSignIconProps>(
  (
    {
      onMouseEnter,
      onMouseLeave,
      className,
      size = 28,
      strokeWidth = 2,
      animateOnMount = false,
      ...props
    },
    ref
  ) => {
    const mainPathRef = useRef<SVGPathElement>(null);
    const stemPathRef = useRef<SVGPathElement>(null);
    const timelineRef = useRef<gsap.core.Timeline | null>(null);
    const isControlledRef = useRef(false);

    const stopAnimation = useCallback(() => {
      timelineRef.current?.kill();
      timelineRef.current = null;

      if (mainPathRef.current) {
        gsap.set(mainPathRef.current, {
          strokeDashoffset: 0,
          opacity: 1,
        });
      }
      if (stemPathRef.current) {
        gsap.set(stemPathRef.current, {
          strokeDashoffset: 0,
          opacity: 1,
        });
      }
    }, []);

    const startAnimation = useCallback(() => {
      if (
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        stopAnimation();
        return;
      }

      const mainEl = mainPathRef.current;
      const stemEl = stemPathRef.current;
      if (!mainEl || !stemEl) return;

      timelineRef.current?.kill();

      const tl = gsap.timeline({
        onComplete: () => {
          if (timelineRef.current === tl) {
            timelineRef.current = null;
          }
        },
      });

      tl.fromTo(
        mainEl,
        { strokeDashoffset: MAIN_PATH_LENGTH, opacity: 0 },
        {
          strokeDashoffset: 0,
          opacity: 1,
          duration: 0.55,
          ease: "power2.out",
        }
      ).fromTo(
        stemEl,
        { strokeDashoffset: SECONDARY_PATH_LENGTH, opacity: 0 },
        {
          strokeDashoffset: 0,
          opacity: 1,
          duration: 0.36,
          ease: "power2.out",
        },
        0.28
      );

      timelineRef.current = tl;
    }, [stopAnimation]);

    useImperativeHandle(ref, () => {
      isControlledRef.current = true;

      return {
        startAnimation,
        stopAnimation,
      };
    }, [startAnimation, stopAnimation]);

    useEffect(() => {
      if (animateOnMount) {
        startAnimation();
      }
      return () => {
        timelineRef.current?.kill();
        timelineRef.current = null;
      };
    }, [animateOnMount, startAnimation]);

    const handleMouseEnter = useCallback(
      (e: React.MouseEvent<HTMLDivElement>) => {
        if (isControlledRef.current) {
          onMouseEnter?.(e);
        } else {
          startAnimation();
        }
      },
      [onMouseEnter, startAnimation]
    );

    const handleMouseLeave = useCallback(
      (e: React.MouseEvent<HTMLDivElement>) => {
        if (isControlledRef.current) {
          onMouseLeave?.(e);
        } else {
          stopAnimation();
        }
      },
      [onMouseLeave, stopAnimation]
    );

    return (
      <div
        className={cn("inline-flex items-center justify-center", className)}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        {...props}
      >
        <svg
          fill="none"
          height={size}
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={strokeWidth}
          viewBox="0 0 24 24"
          width={size}
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            ref={mainPathRef}
            d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"
            strokeDasharray={MAIN_PATH_LENGTH}
            strokeDashoffset={0}
          />
          <path
            ref={stemPathRef}
            d="M12 22 L12 2"
            strokeDasharray={SECONDARY_PATH_LENGTH}
            strokeDashoffset={0}
          />
        </svg>
      </div>
    );
  }
);

DollarSignIcon.displayName = "DollarSignIcon";

export { DollarSignIcon };
export default DollarSignIcon;
