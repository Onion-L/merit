// One icon component over one icon family (Lucide), drawn from SVG assets
// and colored from theme tokens with `tint-*` classes.
//
// The imports and the table below list every file in assets/icons; add an
// icon there and here together.
import { Image } from "nsh";
import type { ImageAsset } from "nsh";
import alignLeft from "../../assets/icons/align-left.svg";
import arrowDown from "../../assets/icons/arrow-down.svg";
import arrowLeft from "../../assets/icons/arrow-left.svg";
import arrowRight from "../../assets/icons/arrow-right.svg";
import arrowUp from "../../assets/icons/arrow-up.svg";
import award from "../../assets/icons/award.svg";
import boxes from "../../assets/icons/boxes.svg";
import braces from "../../assets/icons/braces.svg";
import briefcase from "../../assets/icons/briefcase.svg";
import check from "../../assets/icons/check.svg";
import chevronDown from "../../assets/icons/chevron-down.svg";
import chevronRight from "../../assets/icons/chevron-right.svg";
import chevronUp from "../../assets/icons/chevron-up.svg";
import chevronsUpDown from "../../assets/icons/chevrons-up-down.svg";
import circleAlert from "../../assets/icons/circle-alert.svg";
import circleCheck from "../../assets/icons/circle-check.svg";
import copy from "../../assets/icons/copy.svg";
import download from "../../assets/icons/download.svg";
import ellipsis from "../../assets/icons/ellipsis.svg";
import eye from "../../assets/icons/eye.svg";
import feather from "../../assets/icons/feather.svg";
import fileDown from "../../assets/icons/file-down.svg";
import filePlus from "../../assets/icons/file-plus.svg";
import fileText from "../../assets/icons/file-text.svg";
import fileUp from "../../assets/icons/file-up.svg";
import folderOpen from "../../assets/icons/folder-open.svg";
import github from "../../assets/icons/github.svg";
import graduationCap from "../../assets/icons/graduation-cap.svg";
import gripVertical from "../../assets/icons/grip-vertical.svg";
import house from "../../assets/icons/house.svg";
import image from "../../assets/icons/image.svg";
import imagePlus from "../../assets/icons/image-plus.svg";
import info from "../../assets/icons/info.svg";
import languages from "../../assets/icons/languages.svg";
import layoutGrid from "../../assets/icons/layout-grid.svg";
import layoutTemplate from "../../assets/icons/layout-template.svg";
import link from "../../assets/icons/link.svg";
import list from "../../assets/icons/list.svg";
import loaderCircle from "../../assets/icons/loader-circle.svg";
import mail from "../../assets/icons/mail.svg";
import minus from "../../assets/icons/minus.svg";
import monitor from "../../assets/icons/monitor.svg";
import moon from "../../assets/icons/moon.svg";
import moveHorizontal from "../../assets/icons/move-horizontal.svg";
import panelLeft from "../../assets/icons/panel-left.svg";
import panelRight from "../../assets/icons/panel-right.svg";
import pen from "../../assets/icons/pen.svg";
import penLine from "../../assets/icons/pen-line.svg";
import phone from "../../assets/icons/phone.svg";
import plus from "../../assets/icons/plus.svg";
import redo2 from "../../assets/icons/redo-2.svg";
import search from "../../assets/icons/search.svg";
import settings2 from "../../assets/icons/settings-2.svg";
import sparkles from "../../assets/icons/sparkles.svg";
import squarePen from "../../assets/icons/square-pen.svg";
import sun from "../../assets/icons/sun.svg";
import trash2 from "../../assets/icons/trash-2.svg";
import typeIcon from "../../assets/icons/type.svg";
import undo2 from "../../assets/icons/undo-2.svg";
import user from "../../assets/icons/user.svg";
import x from "../../assets/icons/x.svg";
import zoomIn from "../../assets/icons/zoom-in.svg";
import zoomOut from "../../assets/icons/zoom-out.svg";

const icons = {
  "align-left": alignLeft,
  "arrow-down": arrowDown,
  "arrow-left": arrowLeft,
  "arrow-right": arrowRight,
  "arrow-up": arrowUp,
  "award": award,
  "boxes": boxes,
  "braces": braces,
  "briefcase": briefcase,
  "check": check,
  "chevron-down": chevronDown,
  "chevron-right": chevronRight,
  "chevron-up": chevronUp,
  "chevrons-up-down": chevronsUpDown,
  "circle-alert": circleAlert,
  "circle-check": circleCheck,
  "copy": copy,
  "download": download,
  "ellipsis": ellipsis,
  "eye": eye,
  "feather": feather,
  "file-down": fileDown,
  "file-plus": filePlus,
  "file-text": fileText,
  "file-up": fileUp,
  "folder-open": folderOpen,
  "github": github,
  "graduation-cap": graduationCap,
  "grip-vertical": gripVertical,
  "house": house,
  "image": image,
  "image-plus": imagePlus,
  "info": info,
  "languages": languages,
  "layout-grid": layoutGrid,
  "layout-template": layoutTemplate,
  "link": link,
  "list": list,
  "loader-circle": loaderCircle,
  "mail": mail,
  "minus": minus,
  "monitor": monitor,
  "moon": moon,
  "move-horizontal": moveHorizontal,
  "panel-left": panelLeft,
  "panel-right": panelRight,
  "pen": pen,
  "pen-line": penLine,
  "phone": phone,
  "plus": plus,
  "redo-2": redo2,
  "search": search,
  "settings-2": settings2,
  "sparkles": sparkles,
  "square-pen": squarePen,
  "sun": sun,
  "trash-2": trash2,
  "type": typeIcon,
  "undo-2": undo2,
  "user": user,
  "x": x,
  "zoom-in": zoomIn,
  "zoom-out": zoomOut,
} as const satisfies Record<string, ImageAsset>;

export type IconName = keyof typeof icons;

/** Every icon of the family. */
export const iconNames = Object.keys(icons) as IconName[];

/** An icon of the app's icon family, `size` points square. Its color is the `tint-*` class. */
export function Icon(props: { name: IconName; size?: number; class?: string; testID?: string; accessibilityLabel?: string }) {
  const size = props.size ?? 16;
  return (
    <Image
      src={icons[props.name]}
      class={`shrink-0 ${props.class ?? ""}`}
      style={{ width: size, height: size }}
      testID={props.testID}
      accessibilityLabel={props.accessibilityLabel}
    />
  );
}
