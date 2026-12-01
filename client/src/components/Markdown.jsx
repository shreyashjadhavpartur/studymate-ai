import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

// Turns "[2]" citations into links to "#source-2" so we can render them
// as clickable highlighter marks. "[text](url)" links are left alone.
const linkCitations = (text) => text.replace(/\[(\d{1,2})\](?!\()/g, '[$1](#source-$1)');

export default function Markdown({ children, onCitationClick }) {
  return (
    <div className="prose-answer">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a({ href = '', children: label }) {
            if (href.startsWith('#source-')) {
              const n = Number(href.replace('#source-', ''));
              return (
                <button
                  type="button"
                  className="marker citation"
                  onClick={() => onCitationClick?.(n)}
                  title={`Show source ${n}`}
                >
                  {n}
                </button>
              );
            }
            return (
              <a href={href} target="_blank" rel="noreferrer">
                {label}
              </a>
            );
          },
        }}
      >
        {linkCitations(children || '')}
      </ReactMarkdown>
    </div>
  );
}
