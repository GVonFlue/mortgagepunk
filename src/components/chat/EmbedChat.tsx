"use client";
// Client component: holds the conversation, and talks to the page around the
// frame (close button, opening links outside the frame).

import { useEffect } from "react";
import ChatPaper from "./ChatPaper";
import { useChatThread } from "./useChatThread";
import p from "./ChatPaper.module.css";
import e from "./Embed.module.css";

/**
 * The same assistant and the same sheet of paper as on mortgagepunk.com,
 * drawn to fill a frame that another site (mortgagepunklive.com) places in
 * its corner. One assistant, one set of compliance rules, one lead path:
 * leads from here are tagged so they can be told apart (see `site`).
 *
 * Every link inside opens in a new tab, never inside the little frame.
 */
export default function EmbedChat({ site }: { site: string }) {
  const chat = useChatThread({ site });

  useEffect(() => {
    chat.setOpen(true);
    // Links: a page loaded inside a 460px frame is useless. New tab instead.
    const onClick = (ev: MouseEvent) => {
      const a = (ev.target as Element | null)?.closest?.("a");
      if (a && a.getAttribute("href") && !a.target) {
        a.target = "_blank";
        a.rel = "noopener noreferrer";
      }
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
    // setOpen is stable; this runs once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function close() {
    // Ask the host page to hide the frame. "*" is safe: the message carries
    // no data, and the host script checks it came from mortgagepunk.com.
    window.parent?.postMessage({ type: "mp-chat:close" }, "*");
  }

  return (
    <div className={e.ground} data-mp-embed="">
      <ChatPaper
        place={`${p.dock} ${e.fill}`}
        msgs={chat.msgs}
        busy={chat.busy}
        q={chat.q}
        setQ={chat.setQ}
        onSend={chat.send}
        onClose={close}
        listRef={chat.listRef}
        inputRef={chat.inputRef}
      />
    </div>
  );
}
