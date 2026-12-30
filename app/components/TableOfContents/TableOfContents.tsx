"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import type { TocHeading } from "@/lib/markdown";

type Props = { headings: TocHeading[] };

/** 見出しがこの位置 (px) より上に来たら「いま読んでいる節」とみなす。見出しの scroll-mt-14 (56px) より少し大きくする */
const ACTIVE_LINE = 72;

const INDENTS = ["pl-3", "pl-6", "pl-9"];

/**
 * URL の # から見出しを探す。共有後に記事が編集されていても飛べるよう、
 * 文言が同じ見出し (複数あれば元の順番に近いもの) → 同じ順番の見出し、の順で当てる。
 */
function findHeading(headings: TocHeading[], hash: string) {
  const match = hash.match(/^#s(\d+)-([0-9a-f]+)$/);
  if (!match) return undefined;
  const index = Number(match[1]) - 1;

  let nearest: number | undefined;
  headings.forEach(({ id }, i) => {
    if (!id.endsWith(`-${match[2]}`)) return;
    if (
      nearest === undefined ||
      Math.abs(i - index) < Math.abs(nearest - index)
    ) {
      nearest = i;
    }
  });
  return headings[nearest ?? index];
}

/**
 * 記事の右余白に出す目次。余白が足りない xl 未満では出さない。
 * 親要素 (relative) の右外側に、親と同じ高さで張り付く。
 */
export default function TableOfContents({ headings }: Props) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const navRef = useRef<HTMLElement>(null);

  // ブラウザ任せだと # の行き先に飛べないことがあるので、表示後に飛び直す。
  // - app/loading.tsx があるため本文は hidden で届き、先に探されると空振りする
  // - 共有後に見出しが編集されると、id が完全には一致しない
  useEffect(() => {
    if (window.scrollY > 0) return;
    const target = findHeading(headings, window.location.hash);
    if (target) document.getElementById(target.id)?.scrollIntoView();
  }, [headings]);

  useEffect(() => {
    let frame = 0;

    const update = () => {
      frame = 0;
      const { scrollHeight } = document.documentElement;
      // 末尾の短い節は判定線まで上がってこないので、最下部では最後の見出しを選ぶ
      const atBottom =
        window.scrollY > 0 &&
        window.scrollY + window.innerHeight >= scrollHeight - 2;

      let current: string | null = null;
      for (const { id } of headings) {
        const el = document.getElementById(id);
        if (!el) continue;
        if (!atBottom && el.getBoundingClientRect().top > ACTIVE_LINE) break;
        current = id;
      }
      setActiveId(current);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [headings]);

  // 目次が画面に収まらない長さのとき、現在の項目を目次の中央付近に保つ。
  // scrollIntoView はページ本体のスクロールまで巻き込むので使わない
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const link = nav.querySelector<HTMLElement>('[aria-current="location"]');
    if (!link) {
      nav.scrollTop = 0;
      return;
    }
    const offset =
      link.getBoundingClientRect().top - nav.getBoundingClientRect().top;
    nav.scrollTop += offset - nav.clientHeight / 2;
  }, [activeId]);

  if (headings.length < 2) return null;

  const minLevel = Math.min(...headings.map((h) => h.level));

  const handleClick = (e: MouseEvent<HTMLAnchorElement>, id: string) => {
    // 新規タブで開くなどの操作はブラウザに任せる
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const target = document.getElementById(id);
    if (!target) return;
    e.preventDefault();

    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    target.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
    // 履歴を積むと ✕ や戻るボタンが前の見出しに戻ってしまうため、置き換える
    window.history.replaceState(null, "", `#${id}`);
  };

  return (
    <aside className="absolute left-full top-0 ml-6 hidden h-full w-52 xl:block">
      <nav
        ref={navRef}
        aria-label="目次"
        className="sticky top-14 max-h-[calc(100vh-7rem)] overflow-y-auto [scrollbar-width:thin] [scrollbar-color:#b8c1ec40_transparent]"
      >
        <ul className="border-l border-elements-paragraph/20 text-xs leading-snug">
          {headings.map(({ id, text, level }) => {
            const active = id === activeId;
            return (
              <li key={id}>
                <a
                  href={`#${id}`}
                  onClick={(e) => handleClick(e, id)}
                  aria-current={active ? "location" : undefined}
                  className={`-ml-px block border-l-2 py-1 pr-2 [overflow-wrap:anywhere] transition-colors ${
                    INDENTS[level - minLevel]
                  } ${
                    active
                      ? "border-elements-button text-elements-button"
                      : "border-transparent text-elements-paragraph/70 hover:text-elements-headline"
                  }`}
                >
                  {text}
                </a>
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );
}
