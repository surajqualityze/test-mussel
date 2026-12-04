"use client";

// The only GSAP entry point (GSAP-GUIDELINES § Setup): plugins register once, here.
// Import it dynamically from client islands so GSAP stays out of the hero's critical path.
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";

gsap.registerPlugin(ScrollTrigger, SplitText);

export { gsap, ScrollTrigger, SplitText };
