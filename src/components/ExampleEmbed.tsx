import {useId, useState, type ReactNode} from 'react';
import CodeBlock from '@theme/CodeBlock';
import exampleCode from '@site/src/data/example-code.json';

const EXAMPLES_ORIGIN = 'https://examples.hartren.com';
const EXPANDED_HEIGHT = 'max(1150px, 85vh)';

type ExampleCodeFile = {
  path: string;
  name: string;
  language: string;
  url: string;
  code: string;
};

type ExampleCodeEntry = {
  sourceUrl: string;
  files: ExampleCodeFile[];
};

const CODE_BY_EXAMPLE = (exampleCode as {examples: Record<string, ExampleCodeEntry>}).examples;

type ExampleEmbedProps = {
  /** Demo id used in the ?example= deep link. Omit for the gallery. */
  example?: string;
  /** Accessible iframe title. */
  title: string;
  /** Iframe height in pixels on wide screens. */
  height?: number;
};

function ExampleCodePanel({entry, idPrefix}: {entry: ExampleCodeEntry; idPrefix: string}): ReactNode {
  const [active, setActive] = useState(0);
  const file = entry.files[Math.min(active, entry.files.length - 1)];
  if (!file) {
    return null;
  }
  return (
    <div className="example-embed__code">
      {entry.files.length > 1 && (
        <div className="example-embed__files" role="tablist" aria-label="Source files">
          {entry.files.map((f, i) => (
            <button
              key={f.path}
              type="button"
              role="tab"
              id={idPrefix + '-file-' + i}
              aria-selected={i === active}
              className={'example-embed__file' + (i === active ? ' example-embed__file--active' : '')}
              onClick={() => setActive(i)}
              title={f.path}>
              {f.name}
            </button>
          ))}
        </div>
      )}
      <CodeBlock language={file.language} title={file.path}>
        {file.code}
      </CodeBlock>
      <div className="example-embed__code-footer">
        <a href={file.url} target="_blank" rel="noopener noreferrer">
          View full source on GitHub ↗
        </a>
      </div>
    </div>
  );
}

/**
 * Embeds a hosted interactive SDK demo (frameless ?embed=1 mode) with a header bar
 * (Preview | Code tabs when source is available, an Expand / Collapse height toggle,
 * and a link that opens the demo in a new tab) and a scroll hint under the frame.
 */
export default function ExampleEmbed({example, title, height = 760}: ExampleEmbedProps): ReactNode {
  const id = useId();
  const [view, setView] = useState<'preview' | 'code'>('preview');
  const [expanded, setExpanded] = useState(false);
  const query = example ? '?example=' + encodeURIComponent(example) + '&embed=1' : '?embed=1';
  const live = example ? EXAMPLES_ORIGIN + '/?example=' + encodeURIComponent(example) : EXAMPLES_ORIGIN + '/';
  const code = example ? CODE_BY_EXAMPLE[example] : undefined;
  const hasCode = !!code && code.files.length > 0;
  const showCode = hasCode && view === 'code';
  const frameHeight = expanded ? EXPANDED_HEIGHT : height + 'px';

  return (
    <figure className={'example-embed' + (expanded ? ' example-embed--expanded' : '')}>
      <div className="example-embed__bar">
        {hasCode ? (
          <div className="example-embed__tabs" role="tablist" aria-label={title + ' view'}>
            <button
              type="button"
              role="tab"
              id={id + '-tab-preview'}
              aria-selected={!showCode}
              aria-controls={id + '-preview'}
              className={'example-embed__tab' + (!showCode ? ' example-embed__tab--active' : '')}
              onClick={() => setView('preview')}>
              Preview
            </button>
            <button
              type="button"
              role="tab"
              id={id + '-tab-code'}
              aria-selected={showCode}
              aria-controls={id + '-code'}
              className={'example-embed__tab' + (showCode ? ' example-embed__tab--active' : '')}
              onClick={() => setView('code')}>
              Code
            </button>
          </div>
        ) : (
          <span className="example-embed__label">{title}</span>
        )}
        <div className="example-embed__actions">
          {!showCode && (
            <button
              type="button"
              className="example-embed__toggle"
              aria-pressed={expanded}
              onClick={() => setExpanded((v) => !v)}
              title={expanded ? 'Return the demo to its default height' : 'Make the demo taller'}>
              {expanded ? '⤡ Collapse' : '⤢ Expand'}
            </button>
          )}
          <a className="example-embed__open" href={live} target="_blank" rel="noopener noreferrer">
            Open in new tab ↗
          </a>
        </div>
      </div>

      <div
        className="example-embed__preview"
        id={id + '-preview'}
        role={hasCode ? 'tabpanel' : undefined}
        aria-labelledby={hasCode ? id + '-tab-preview' : undefined}
        hidden={showCode}>
        <iframe
          className="example-embed__frame"
          src={EXAMPLES_ORIGIN + '/' + query}
          title={title}
          loading="lazy"
          style={{height: frameHeight}}
          allow="clipboard-write; microphone"
        />
      </div>

      {hasCode && (
        <div
          id={id + '-code'}
          role="tabpanel"
          aria-labelledby={id + '-tab-code'}
          hidden={!showCode}>
          <ExampleCodePanel entry={code} idPrefix={id} />
        </div>
      )}

      {!showCode && (
        <figcaption className="example-embed__caption">
          <span className="example-embed__hint">↕ Scroll inside the frame to see the full demo</span>
          <a href={live} target="_blank" rel="noopener noreferrer">
            Open interactive demo in new tab ↗
          </a>
        </figcaption>
      )}
    </figure>
  );
}
