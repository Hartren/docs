
import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "@docusaurus/Link";
import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import { useHistory } from "@docusaurus/router";
import clsx from "clsx";
import { loadSearchIndex } from "@site/src/search/load";
import { highlightTerms, prepareIndex, search } from "@site/src/search/query";
import type { PreparedIndex, SearchResult } from "@site/src/search/query";
import type { SearchCategory, SearchScope } from "@site/src/search/types";
import styles from "./styles.module.css";

const PAGE_SIZE = 20;
const SCOPES: { value: SearchScope; label: string }[] = [
  { value: "all", label: "All docs" },
  { value: "api", label: "API Reference" },
  { value: "guides", label: "Guides & SDK" },
];
const GROUP_LABELS: Record<SearchCategory, string> = {
  api: "API Reference",
  guides: "Guides & SDK",
};

type IndexState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; index: PreparedIndex };

let cachedIndex: Promise<PreparedIndex> | undefined;

function getIndex(baseUrl: string): Promise<PreparedIndex> {
  if (!cachedIndex) {
    cachedIndex = loadSearchIndex(baseUrl)
      .then(prepareIndex)
      .catch((error: unknown) => {
        cachedIndex = undefined;
        throw error;
      });
  }
  return cachedIndex;
}

function SearchIcon() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-4-4" />
    </svg>
  );
}

function Highlight({ text, terms }: { text: string; terms: string[] }) {
  const lower = text.toLowerCase();
  const parts: React.ReactNode[] = [];
  let plainStart = 0;
  let position = 0;
  while (position < text.length) {
    const match = terms.find((term) => term.length > 0 && lower.startsWith(term, position));
    if (match) {
      if (plainStart < position) parts.push(text.slice(plainStart, position));
      parts.push(<mark key={position}>{text.slice(position, position + match.length)}</mark>);
      position += match.length;
      plainStart = position;
    } else {
      position += 1;
    }
  }
  if (plainStart < text.length) parts.push(text.slice(plainStart));
  return <>{parts}</>;
}

export default function SearchBar(): React.ReactNode {
  const { siteConfig } = useDocusaurusContext();
  const baseUrl = siteConfig.baseUrl;
  const history = useHistory();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<SearchScope>("all");
  const [selected, setSelected] = useState(0);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [state, setState] = useState<IndexState>({ status: "idle" });
  const [shortcut, setShortcut] = useState("Ctrl K");
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const id = useId();
  const listId = id + "-results";

  const loadIndex = useCallback(() => {
    setState((current) => current.status === "ready" ? current : { status: "loading" });
    getIndex(baseUrl).then(
      (index) => setState({ status: "ready", index }),
      () => setState({ status: "error" }),
    );
  }, [baseUrl]);

  const openSearch = useCallback(() => {
    previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setOpen(true);
    loadIndex();
  }, [loadIndex]);

  const closeSearch = useCallback((restoreFocus = true) => {
    setOpen(false);
    const previous = previousFocus.current;
    requestAnimationFrame(() => {
      if (restoreFocus) {
        if (previous?.isConnected && previous !== document.body) previous.focus();
        else triggerRef.current?.focus();
      }
    });
  }, []);

  useEffect(() => {
    if (/Mac|iPhone|iPad/.test(navigator.platform)) setShortcut("⌘ K");
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (open) closeSearch();
        else openSearch();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, openSearch, closeSearch]);

  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    inputRef.current?.focus();
    inputRef.current?.select();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      if (dialog.open) dialog.close();
      document.body.style.overflow = overflow;
    };
  }, [open]);

  const output = useMemo(
    () => state.status === "ready"
      ? search(state.index, query, scope)
      : { results: [], counts: { all: 0, api: 0, guides: 0 } },
    [state, query, scope],
  );

  const groups = useMemo(() => {
    const visible = output.results.slice(0, limit);
    const result: { category: SearchCategory; results: SearchResult[] }[] = [];
    for (const item of visible) {
      const group = result.find((g) => g.category === item.document.category);
      if (group) group.results.push(item);
      else result.push({ category: item.document.category, results: [item] });
    }
    return result;
  }, [output, limit]);

  const ordered = useMemo(() => groups.flatMap((group) => group.results), [groups]);
  const terms = useMemo(() => highlightTerms(query), [query]);
  const active = ordered.length ? Math.min(selected, ordered.length - 1) : -1;
  const optionId = (index: number) => id + "-option-" + index;

  useEffect(() => {
    if (open && active >= 0) {
      document.getElementById(id + "-option-" + active)?.scrollIntoView({ block: "nearest" });
    }
  }, [open, active, id, ordered]);

  function navigate(result: SearchResult) {
    closeSearch(false);
    history.push(result.url);
  }

  function changeScope(next: SearchScope) {
    setScope(next);
    setSelected(0);
    setLimit(PAGE_SIZE);
  }

  function onInputKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!ordered.length) return;
      const direction = event.key === "ArrowDown" ? 1 : -1;
      setSelected((active + direction + ordered.length) % ordered.length);
    } else if (event.key === "Enter" && active >= 0) {
      event.preventDefault();
      navigate(ordered[active]);
    }
  }

  const indexByResult = new Map(ordered.map((result, index) => [result, index]));

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={styles.trigger}
        onClick={openSearch}
        onMouseEnter={() => { void getIndex(baseUrl).catch(() => undefined); }}
        onFocus={() => { void getIndex(baseUrl).catch(() => undefined); }}
        aria-label="Search documentation"
        aria-haspopup="dialog"
        aria-keyshortcuts="Meta+K Control+K"
      >
        <SearchIcon />
        <span className={styles.triggerText}>Search docs</span>
        <kbd className={styles.triggerShortcut}>{shortcut}</kbd>
      </button>
      {open && createPortal(
        <dialog
          ref={dialogRef}
          className={styles.dialog}
          aria-label="Search documentation"
          onCancel={(event) => {
            event.preventDefault();
            closeSearch();
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              event.stopPropagation();
              closeSearch();
            }
          }}
          onClick={(event) => {
            if (event.target !== event.currentTarget) return;
            const rect = event.currentTarget.getBoundingClientRect();
            if (
              event.clientX < rect.left || event.clientX > rect.right ||
              event.clientY < rect.top || event.clientY > rect.bottom
            ) closeSearch();
          }}
        >
          <div className={styles.inputRow}>
            <SearchIcon />
            <input
              ref={inputRef}
              className={styles.input}
              type="search"
              role="combobox"
              aria-label="Search guides, SDK documentation, and API reference"
              aria-autocomplete="list"
              aria-expanded={ordered.length > 0}
              aria-controls={listId}
              aria-activedescendant={active >= 0 ? optionId(active) : undefined}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              placeholder="Search guides, SDK, or API endpoints…"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setSelected(0);
                setLimit(PAGE_SIZE);
              }}
              onKeyDown={onInputKeyDown}
            />
            <button type="button" className={styles.close} onClick={() => closeSearch()} aria-label="Close search">
              <span className={styles.closeText}>Esc</span>
              <span className={styles.closeMobile} aria-hidden="true">×</span>
            </button>
          </div>

          <div className={styles.filters} role="group" aria-label="Filter search results">
            {SCOPES.map((item) => (
              <button
                key={item.value}
                type="button"
                className={clsx(styles.filter, scope === item.value && styles.filterActive)}
                aria-pressed={scope === item.value}
                onClick={() => {
                  changeScope(item.value);
                  inputRef.current?.focus();
                }}
              >
                {item.label}
                {query.trim() && state.status === "ready" && (
                  <span className={styles.count}>{output.counts[item.value]}</span>
                )}
              </button>
            ))}
          </div>

          <div className={styles.body}>
            <div className={styles.srOnly} role="status" aria-live="polite">
              {state.status === "loading" ? "Loading search…" :
                query.trim() && state.status === "ready" ? output.results.length + " search results" : ""}
            </div>
            {state.status === "loading" && <p className={styles.message}>Loading search…</p>}
            {state.status === "error" && (
              <div className={styles.message} role="alert">
                <p>Search could not be loaded.</p>
                <button type="button" className={styles.secondary} onClick={loadIndex}>Try again</button>
              </div>
            )}
            {state.status === "ready" && !query.trim() && (
              <div className={styles.message}>
                <p>Search across guides, SDK documentation, and the API reference.</p>
                <p>Find API endpoints by method and path, operation name, tag, parameter, or request and response field.</p>
              </div>
            )}
            {state.status === "ready" && query.trim() && ordered.length === 0 && (
              <div className={styles.message}>
                <p>No results for “{query.trim()}”{scope !== "all" ? " in " + GROUP_LABELS[scope] : ""}.</p>
                {scope !== "all" && output.counts.all > 0 && (
                  <button type="button" className={styles.secondary} onClick={() => {
                    changeScope("all");
                    inputRef.current?.focus();
                  }}>
                    Search all docs ({output.counts.all})
                  </button>
                )}
              </div>
            )}
            <div id={listId} role="listbox" aria-label="Search results" hidden={ordered.length === 0}>
              {groups.map((group) => (
                <div key={group.category} role="group" aria-label={GROUP_LABELS[group.category]} className={styles.group}>
                  <div className={styles.groupTitle} aria-hidden="true">{GROUP_LABELS[group.category]}</div>
                  {group.results.map((result) => {
                    const index = indexByResult.get(result) ?? 0;
                    const endpoint = result.document.category === "api" ? result.document.endpoint : null;
                    return (
                        <Link
                          key={result.document.url}
                          id={optionId(index)}
                          to={result.url}
                          role="option"
                          aria-selected={index === active}
                          tabIndex={-1}
                          className={clsx(styles.result, index === active && styles.resultActive)}
                          onMouseMove={() => { if (selected !== index) setSelected(index); }}
                          onClick={(event) => {
                            if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
                              closeSearch(false);
                            }
                          }}
                        >
                          <span className={styles.resultTitle}>
                            <Highlight text={result.document.title} terms={terms} />
                          </span>
                          {endpoint && (
                            <span className={styles.endpoint}>
                              <span className={styles.method} data-method={endpoint.method}>{endpoint.method}</span>
                              <code><Highlight text={endpoint.path} terms={terms} /></code>
                              {endpoint.tags.length > 0 && <span className={styles.tag}>{endpoint.tags.join(", ")}</span>}
                            </span>
                          )}
                          <span className={styles.snippet}>
                            {result.label && <span className={styles.resultLabel}>{result.label}: </span>}
                            <Highlight text={result.snippet} terms={terms} />
                          </span>
                        </Link>
                    );
                  })}
                </div>
              ))}
            </div>
            {output.results.length > limit && (
              <button type="button" className={clsx(styles.secondary, styles.more)}
                onClick={() => {
                  setLimit((current) => current + PAGE_SIZE);
                  inputRef.current?.focus();
                }}>
                Show more results ({output.results.length - limit} remaining)
              </button>
            )}
          </div>
          <div className={styles.footer} aria-hidden="true">
            <span><kbd className={styles.key}>↑</kbd> <kbd className={styles.key}>↓</kbd> Navigate</span>
            <span><kbd className={styles.key}>Enter</kbd> Open</span>
            <span><kbd className={styles.key}>Esc</kbd> Close</span>
          </div>
        </dialog>,
        document.body,
      )}
    </>
  );
}
