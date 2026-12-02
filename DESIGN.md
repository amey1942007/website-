---
version: alpha
name: IIT Delhi Robotics Recruit
description: One engineering-blueprint sheet for the 2026 recruitment portal.
colors:
  sheet: "#d5e4f0"
  paper: "#f5f9fc"
  ink: "#10283f"
  muted: "#34556f"
  rule: "#8aafc9"
  rule-strong: "#1a4f86"
  ok: "#14633c"
  bad: "#8f2d2d"
  accent-coding: "#1a4f86"
  accent-mechanical: "#8c3a2a"
  accent-electronics: "#1d6a48"
typography:
  sans:
    fontFamily: "IBM Plex Sans, Segoe UI, sans-serif"
    fontSize: "16px"
    lineHeight: "1.45"
    fontWeight: "400"
  display:
    fontFamily: "IBM Plex Sans, Segoe UI, sans-serif"
    fontSize: "1.75rem"
    lineHeight: "1.15"
    fontWeight: "600"
  mono:
    fontFamily: "IBM Plex Mono, ui-monospace, monospace"
    fontSize: "12px"
    lineHeight: "1.4"
    fontWeight: "400"
rounded:
  base: "0px"
spacing:
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "24px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.base}"
    padding: "0 16px"
    height: "44px"
  button-secondary:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.base}"
    padding: "0 16px"
    height: "44px"
  sheet:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.base}"
    padding: "16px"
---

## Overview

The portal is a set of engineering drawings on one blueprint sheet. Freshers sign in, open a section, and work a problem. The drawing frame is the interface. The problem, editor, tests, game, or upload is the content of the sheet. Admin uses the same sheet to read submissions.

## Colors

The field is `sheet`. Every text container sits on `paper` with `ink` type so the work stays readable. Rules are 1px `rule-strong`. The grid in the page background is `rule` and stays behind the sheet.

A vertical changes only `--accent`, used as the 3px title-block stripe:

- Coding, `accent-coding`
- Mechanical, `accent-mechanical`
- Electronics, `accent-electronics`

`ok` and `bad` are pass and fail only. Do not recolor a whole page with them.

## Typography

IBM Plex Sans is the interface face. IBM Plex Mono is for code, sheet numbers, revision marks, and measured values. Headings use the display scale, weight 560, wrapped with balance. Body measure stays under 70 characters. Do not add a display face, small caps, or tracked eyebrows.

## Layout

Pages are left aligned. Login is one centered sheet. The hero is three full-height plates, one section each, with the name and sheet number in the plate. Section pages put the two problems in ruled frames under a title rule. Problem pages keep the task in one sheet and leave the blueprint grid in the margin. Admin is the same sheet with a ruled table.

Breakpoints: stack the hero and problem columns under 800px. Touch targets stay at least 44px.

## Elevation & Depth

Sheets do not float. Separation is a 1px rule, not a shadow or a blur. The tutorial scrim is flat ink at low opacity.

## Shapes

Corners are square (`rounded.base` is 0). Frames are closed rectangles. The title block is a three-cell rule along the bottom or under a heading: name, sheet number, revision. Dimension information is a mono label on that rule, not a decoration beside the title.

## Components

Primary buttons are ink fill. Secondary buttons are paper with an ink rule. Inputs are paper, 1px rule, 16px type. The code editor is paper and ink mono, not a separate dark terminal. Status is a square mono stamp, not a pill. Pass and fail are words plus `ok` or `bad`, not color alone.

One motion: a plotter stroke on first view of a line, 640ms ease-out, transform or stroke only, removed when reduced motion is requested. Navigation between sheets does not animate. The line-art arm on the hero and section intro is faint and plays once.

## Do's and Don'ts

Do keep problem text, the editor, the tests, the farm, and the uploads as the only dense content on a problem sheet.

Do not introduce a second theme, a gradient, a glass panel, a purple accent, an emoji icon, or a rounded card grid. Do not put marketing lines on the sheet. Do not use a typeface other than IBM Plex Sans and IBM Plex Mono for interface text.
