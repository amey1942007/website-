"use client";

import { useEffect, useRef } from "react";
import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { python } from "@codemirror/lang-python";
import { EditorState } from "@codemirror/state";
import { EditorView, keymap, lineNumbers } from "@codemirror/view";
import { tags } from "@lezer/highlight";

const highlight = HighlightStyle.define([
  { tag: tags.keyword, color: "#ffb03a" },
  { tag: tags.controlKeyword, color: "#ffb03a" },
  { tag: tags.function(tags.variableName), color: "#f0d080" },
  { tag: tags.definition(tags.variableName), color: "#f0d080" },
  { tag: tags.string, color: "#b7d37a" },
  { tag: tags.number, color: "#f0a36a" },
  { tag: tags.bool, color: "#8fce6a" },
  { tag: tags.comment, color: "#a9b8cc", fontStyle: "italic" },
  { tag: tags.operator, color: "#d7dde6" },
]);

const theme = EditorView.theme(
  {
    "&": { height: "100%", background: "#0a101c", color: "#eef2f7", fontSize: "15px" },
    ".cm-scroller": { fontFamily: "var(--font-mono), ui-monospace, monospace", lineHeight: "1.5" },
    ".cm-content": { padding: "10px 0", caretColor: "#ffb03a" },
    ".cm-cursor": { borderLeftColor: "#ffb03a", borderLeftWidth: "2px" },
    ".cm-gutters": { background: "#0a101c", color: "#8796ab", border: "none", borderRight: "1px solid #24324a" },
    ".cm-activeLine": { background: "rgba(143,193,255,0.07)" },
    ".cm-activeLineGutter": { background: "transparent", color: "#d5deea" },
    ".cm-selectionBackground, &.cm-focused .cm-selectionBackground": { background: "rgba(255,176,58,0.28) !important" },
  },
  { dark: true },
);

/** Python editor for the coding problems; same CodeMirror base as the farm. */
export function PyEditor({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) {
  const host = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    const parent = host.current;
    if (!parent) return;
    const view = new EditorView({
      state: EditorState.create({
        doc: value,
        extensions: [
          lineNumbers(),
          EditorView.lineWrapping,
          history(),
          python(),
          syntaxHighlighting(highlight),
          keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
          theme,
          EditorView.contentAttributes.of({ "aria-label": label }),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) onChangeRef.current(update.state.doc.toString());
          }),
        ],
      }),
      parent,
    });
    viewRef.current = view;
    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // Mount once; later value syncs in the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current !== value) view.dispatch({ changes: { from: 0, to: current.length, insert: value } });
  }, [value]);

  return <div className="py-editor" ref={host} />;
}
