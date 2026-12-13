import { useEffect, useMemo, useRef, useState, type ComponentPropsWithoutRef, type RefObject } from 'react';
import TextEngine from 'spring-text-engine';
import { isNativeAndroid } from '../native/capacitorBridge';

export type HeadingTag = 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';

const SCALE_Y_LETTER_OUT = { opacity: 0, scaleY: 0 };
const SCALE_Y_LETTER_IN = { opacity: 1, scaleY: 1 };
const SCALE_Y_LETTER_CONFIG = { tension: 130, friction: 20 };

interface ScaleYHeadingProps {
  tag: HeadingTag;
  children: string;
  className?: string;
  enabled?: boolean;
  scrollRoot?: ComponentPropsWithoutRef<typeof TextEngine>['scrollRoot'];
}

function AndroidScaleYHeading({
  tag,
  children,
  className = '',
  enabled = true,
  scrollRoot = null,
}: ScaleYHeadingProps) {
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    if (revealed || !enabled) return;
    const node = headingRef.current;
    if (!node) return;
    if (typeof IntersectionObserver === 'undefined') {
      setRevealed(true);
      return;
    }

    const resolvedRoot =
      scrollRoot && typeof scrollRoot === 'object' && 'current' in scrollRoot
        ? scrollRoot.current
        : (scrollRoot as Element | Document | null);

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.intersectionRatio > 0) {
            setRevealed(true);
            observer.disconnect();
            break;
          }
        }
      },
      {
        root: resolvedRoot ?? null,
        threshold: 0.01,
      },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [enabled, revealed, scrollRoot]);

  const text = typeof children === 'string' ? children : String(children ?? '');
  const words = useMemo(() => {
    let charOffset = 0;
    return text
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((word) => {
        const chars = Array.from(word);
        const startIdx = charOffset;
        charOffset += chars.length;
        return { chars, startIdx };
      });
  }, [text]);

  const Tag = tag;
  return (
    <Tag
      ref={headingRef as RefObject<HTMLHeadingElement>}
      className={className}
      style={{
        position: 'relative',
        columnGap: '0.3em',
        display: 'flex',
        flexWrap: 'wrap',
      }}
    >
      <span
        style={{
          position: 'absolute',
          width: '1px',
          height: '1px',
          padding: 0,
          margin: '-1px',
          overflow: 'hidden',
          clip: 'rect(0,0,0,0)',
          whiteSpace: 'nowrap',
          border: 0,
          pointerEvents: 'none',
          userSelect: 'none',
        }}
      >
        {text}
      </span>
      <span aria-hidden="true" style={{ display: 'contents' }}>
        {words.map((word, wordIdx) => (
          <span
            key={wordIdx}
            className="line-word"
            style={{
              display: 'inline-block',
              userSelect: 'auto',
            }}
          >
            {word.chars.map((char, charIdx) => {
              const globalIdx = word.startIdx + charIdx;
              return (
                <span
                  key={charIdx}
                  style={{
                    display: 'inline-block',
                    userSelect: 'auto',
                    opacity: revealed ? 1 : 0,
                    transform: revealed ? 'scaleY(1)' : 'scaleY(0)',
                    transition:
                      'transform 420ms cubic-bezier(0.22, 1, 0.36, 1), opacity 340ms ease-out',
                    transitionDelay: `${100 + Math.min(globalIdx * 16, 480)}ms`,
                  }}
                >
                  {char}
                </span>
              );
            })}
          </span>
        ))}
      </span>
    </Tag>
  );
}

export function ScaleYHeading({
  tag,
  children,
  className = '',
  enabled = true,
  scrollRoot = null,
}: ScaleYHeadingProps) {
  if (isNativeAndroid()) {
    return (
      <AndroidScaleYHeading
        tag={tag}
        enabled={enabled}
        scrollRoot={scrollRoot}
        className={className}
      >
        {children}
      </AndroidScaleYHeading>
    );
  }

  return (
    <TextEngine
      tag={tag}
      mode="once"
      enabled={enabled}
      scrollRoot={scrollRoot}
      letterOut={SCALE_Y_LETTER_OUT}
      letterIn={SCALE_Y_LETTER_IN}
      letterConfig={SCALE_Y_LETTER_CONFIG}
      letterStagger={156}
      delayIn={100}
      className={className}
    >
      {children}
    </TextEngine>
  );
}
