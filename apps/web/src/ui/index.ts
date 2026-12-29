/**
 * Shared presentation components (docs/design-system.md). Each emits the classes in global.css's
 * "Design system" section, so a look changes in one place. Use these instead of styling a button,
 * card, header, field, badge or notice in a page's own module.
 */
export {
  Button,
  ButtonLink,
  IconButton,
  buttonClass,
  type ButtonSize,
  type ButtonVariant,
} from "./Button";
export { Card, Section, type CardPad, type CardTone } from "./Card";
export { PageHeader, type Crumb } from "./PageHeader";
export { Field, FieldRow } from "./Field";
export { Badge, type Tone } from "./Badge";
export { Notice, EmptyState } from "./Notice";
export { Segmented } from "./Segmented";
export { SketchCards } from "./Sketch";
export { TryAgain, useWhenBackOnline } from "./TryAgain";
export { Dictation, MicButton, dictationAvailable } from "./Dictation";
