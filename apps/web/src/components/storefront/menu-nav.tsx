"use client";

import { useEffect, useRef, useState } from "react";

/** Plain links to each section, so it works before (or without) JavaScript. */
export function MenuNav({ sections }: { sections: { id: string; name: string }[] }) {
  const [current, setCurrent] = useState(sections[0]?.id);
  const nav = useRef<HTMLElement>(null);

  useEffect(() => {
    const seen = new IntersectionObserver(
      (entries) => {
        const top = entries.find((e) => e.isIntersecting);
        if (top) setCurrent(top.target.id);
      },
      { rootMargin: "-90px 0px -70% 0px" },
    );
    for (const s of sections) {
      const section = document.getElementById(s.id);
      if (section) seen.observe(section);
    }
    return () => seen.disconnect();
  }, [sections]);

  // Keep the current section's link in view without moving the page.
  useEffect(() => {
    const bar = nav.current;
    const link = bar?.querySelector<HTMLElement>("[aria-current]");
    if (bar && link) bar.scrollTo({ left: link.offsetLeft - 20 });
  }, [current]);

  return (
    <nav
      ref={nav}
      aria-label="Menu sections"
      className="no-scrollbar sticky top-0 z-10 overflow-x-auto border-b border-line bg-page"
    >
      <ul className="mx-auto flex max-w-5xl gap-2 px-5 py-3">
        {sections.map((s) => (
          <li key={s.id} className="shrink-0">
            <a
              href={`#${s.id}`}
              aria-current={s.id === current ? "true" : undefined}
              className="flex min-h-11 items-center rounded-full border-2 border-line px-4.5 font-bold aria-[current]:border-ground aria-[current]:bg-ground aria-[current]:text-on-ground"
            >
              {s.name}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
