---
version: alpha
name: IIT Delhi Robotics Recruit
description: Afterburn. A black field, a white machine, one cadmium line.
colors:
  field: "#0c0d10"
  field-ink: "#f4f6f8"
  paper: "#f7f8f9"
  ink: "#14181f"
  muted: "#4d5866"
  accent: "#ff4d1c"
  ok: "#1c7a45"
  bad: "#b42318"
typography:
  sans:
    fontFamily: "IBM Plex Sans, Segoe UI, sans-serif"
    fontSize: "16px"
    lineHeight: "1.45"
    fontWeight: "400"
  display:
    fontFamily: "IBM Plex Sans, Segoe UI, sans-serif"
    fontSize: "1.75rem"
    lineHeight: "1.05"
    fontWeight: "600"
  mono:
    fontFamily: "IBM Plex Mono, ui-monospace, monospace"
    fontSize: "15px"
    lineHeight: "1.45"
    fontWeight: "400"
rounded:
  base: "0px"
spacing:
  sm: "12px"
  md: "16px"
  lg: "24px"
components:
  hero-hit:
    backgroundColor: "{colors.field}"
    textColor: "{colors.field-ink}"
    rounded: "{rounded.base}"
    padding: "24px"
  workbench:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.base}"
    padding: "16px"
---

## Overview

Afterburn is the recruitment site. The first screen is a white line-art quadcopter coming apart and back together on a black field, with exactly three section hit areas. Cadmium `#ff4d1c` is the only colour, used as a short rule. Problem pages, the farm, and admin sit on a white bench so the work is readable.

## Colors

`field` and `field-ink` are the night screen. `paper` and `ink` are the bench. `accent` is the heat line, never a background behind paragraphs.

## Typography

IBM Plex Sans and IBM Plex Mono. Headings are weight 600. No display novelty face.

## Layout

Hero: one viewport, the machine, three hit areas. Section pages: the name, then two problems. Problem pages: the bench fills the view. Admin: the same bench.

## Elevation & Depth

No floating cards and no glass. The machine is line art in the hero, not a product render.

## Shapes

Square corners. The three hero areas are rectangles separated by a hairline.

## Components

The bench holds the editor, tests, farm, uploads, and the admin table. Motion is the machine assembling, plus a short opacity entrance. Reduced motion shows the assembled machine and skips the entrance.

## Do's and Don'ts

Do keep the task as the dense part of a problem page.

Do not use a blueprint grid, title blocks, glass, gradient blobs, purple, emoji, or a rounded card grid. Do not give the three sections different themes.
