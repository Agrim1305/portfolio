"use client";

import { useLayoutEffect } from "react";
import { startStepScroll } from "@/lib/step-scroll";

export function StepScroll() {
  useLayoutEffect(startStepScroll, []);
  return null;
}
