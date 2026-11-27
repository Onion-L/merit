// One icon component over one icon family (Lucide), drawn from SVG assets
// and colored from theme tokens with `tint-*` classes.
import { Image } from "nsh";
import type { ImageAsset } from "nsh";
import arrowLeft from "../../assets/icons/arrow-left.svg";
import arrowRight from "../../assets/icons/arrow-right.svg";
import chevronDown from "../../assets/icons/chevron-down.svg";
import chevronRight from "../../assets/icons/chevron-right.svg";
import chevronUp from "../../assets/icons/chevron-up.svg";
import chevronsUpDown from "../../assets/icons/chevrons-up-down.svg";
import copy from "../../assets/icons/copy.svg";
import download from "../../assets/icons/download.svg";
import eye from "../../assets/icons/eye.svg";
import feather from "../../assets/icons/feather.svg";
import fileText from "../../assets/icons/file-text.svg";
import github from "../../assets/icons/github.svg";
import house from "../../assets/icons/house.svg";
import layoutGrid from "../../assets/icons/layout-grid.svg";
import link from "../../assets/icons/link.svg";
import list from "../../assets/icons/list.svg";
import mail from "../../assets/icons/mail.svg";
import minus from "../../assets/icons/minus.svg";
import panelLeft from "../../assets/icons/panel-left.svg";
import penLine from "../../assets/icons/pen-line.svg";
import phone from "../../assets/icons/phone.svg";
import plus from "../../assets/icons/plus.svg";
import redo from "../../assets/icons/redo-2.svg";
import search from "../../assets/icons/search.svg";
import settings from "../../assets/icons/settings-2.svg";
import squarePen from "../../assets/icons/square-pen.svg";
import trash from "../../assets/icons/trash-2.svg";
import typeIcon from "../../assets/icons/type.svg";
import undo from "../../assets/icons/undo-2.svg";
import user from "../../assets/icons/user.svg";
import x from "../../assets/icons/x.svg";

const icons = {
  "arrow-left": arrowLeft,
  "arrow-right": arrowRight,
  "chevron-down": chevronDown,
  "chevron-right": chevronRight,
  "chevron-up": chevronUp,
  "chevrons-up-down": chevronsUpDown,
  copy,
  download,
  eye,
  feather,
  "file-text": fileText,
  github,
  house,
  "layout-grid": layoutGrid,
  link,
  list,
  mail,
  minus,
  "panel-left": panelLeft,
  "pen-line": penLine,
  phone,
  plus,
  search,
  "settings-2": settings,
  "square-pen": squarePen,
  "trash-2": trash,
  type: typeIcon,
  "undo-2": undo,
  "redo-2": redo,
  user,
  x,
} as const satisfies Record<string, ImageAsset>;

export type IconName = keyof typeof icons;

/** An icon of the app's icon family, `size` points square. Its color is the `tint-*` class. */
export function Icon(props: { name: IconName; size?: number; class?: string; testID?: string }) {
  const size = props.size ?? 16;
  return (
    <Image
      src={icons[props.name]}
      class={`shrink-0 ${props.class ?? ""}`}
      style={{ width: size, height: size }}
      testID={props.testID}
    />
  );
}
