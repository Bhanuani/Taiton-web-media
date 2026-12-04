import type { ComponentPropsWithoutRef } from 'react';
import TextEngine from 'spring-text-engine';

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

export function ScaleYHeading({
  tag,
  children,
  className = '',
  enabled = true,
  scrollRoot = null,
}: ScaleYHeadingProps) {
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
