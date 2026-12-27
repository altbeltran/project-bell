import { memo } from "react";
import { JUTSU_SIGN, SIGN } from "../art/icons.ts";
import type { SignId } from "../art/icons.ts";

/** A small sign. It says nothing to screen readers: the text beside it does. */
const Drawn = memo(({ sign, className }: { sign: string; className: string }) => (
  <svg className={className} viewBox="0 0 48 48" aria-hidden="true">
    {sign.split("|").map((part, i) => <path key={i} className={part[0]} d={part.slice(2)} />)}
  </svg>
));

export const Sign = ({ id, className = "" }: { id: SignId; className?: string }) => <Drawn sign={SIGN[id]} className={`sign ${className}`} />;
/** Foes have attacks of their own, which share the sign of a plain strike. */
export const JutsuSign = ({ id }: { id: string }) => <Drawn sign={JUTSU_SIGN[id] ?? JUTSU_SIGN["strike"]!} className="sign jutsu-sign" />;
