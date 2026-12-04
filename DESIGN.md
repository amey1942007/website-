---
version: 2027
name: IIT Delhi Robotics Club Recruitment
description: A pixel space map. Pick a planet, fly in, and solve that planet's problems.
colors:
  sky: "#070910"
  ink: "#f4f6f8"
  panel: "#10182a"
  line: "#d5deea"
  amber: "#ffb03a"
  orange: "#e07a1a"
  olive: "#c5d67a"
  soil: "#9a6840"
  grass: "#4f8a34"
typography:
  display:
    fontFamily: "Pixelify Sans, sans-serif"
    fontSize: "clamp(36px, 6vw, 96px)"
    lineHeight: "0.92"
    fontWeight: "700"
  sans:
    fontFamily: "IBM Plex Sans, Segoe UI, sans-serif"
    fontSize: "16px"
    lineHeight: "1.45"
    fontWeight: "400"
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
  gate:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    rounded: "{rounded.base}"
    padding: "22px"
  workbench:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    rounded: "{rounded.base}"
    padding: "16px"
---

## Overview

The site is a pixel space map for the IIT Delhi Robotics Club 2027 recruitment. The home screen is three planets under the headline "Robotics Club / Recruitment 2027". Earth is coding, Mars is mechanical, Neptune is electronics. Flying in shows speed lines and "Entering {planet}". Problem pages and admin sit on a dark navy panel with a pale border, over that planet's surface. The drone farm keeps the illustrated 3D field from the target video.

## Colors

Sky is `#070910`. Panels are `#10182a` with a `#d5deea` border. Amber `#ffb03a` is the display accent. The login button is orange `#e07a1a` with dark ink. Farm grass, soil, and olive HUD stay as in the farm scene. Do not use a white paper card or a hard blue offset shadow.

## Typography

Pixelify Sans for planet names, the home headline, and short labels. IBM Plex Sans for body copy. IBM Plex Mono for code. Body text stays at least 12px. Controls that are tapped are at least 44px.

## Layout

Home is one viewport: headline, "Select a destination", three planets. Planet surfaces pin two problems on the art on a wide screen, and stack those two problems on a phone. Login and register are one card centered on a clean star plate. The farm field stays visible beside the code windows on a laptop, and the editor becomes a bottom sheet on a phone.

## Motion

Flights ease the planet from its button to the centre, then to the surface. Reduced motion skips the flight. The farm drone does not bob, and harvest grains stay still, when reduced motion is on.

## Do's and Don'ts

Do keep each planet's own surface behind its problems.

Do not bake form controls into background art.

Do not show a raw Python traceback as the only error. One sentence, with the trace under Details.
