import { Scroll, Text, View, computed, createMotion, signal, windowSize } from "nsh";
import type { Accessor } from "nsh";
import { tx, relativeTime, templateDescription, templateName } from "../i18n";
import { sampleIn } from "../domain/sample";
import { isResumeEmpty, templateIds } from "../domain/resume";
import type { Resume, TemplateId } from "../domain/resume";
import { library, librarySaveState, unsavedResumes } from "../store/library";
import { openResume } from "../store/session";
import { uiLanguage } from "../store/settings";
import { A4, paper } from "../layout/document";
import { Sheet } from "../layout/render";
import { laidOut } from "../layout/use";
import { Button, Card, Dialog, DropdownMenu, FieldControl, Heading, IconButton, SearchField, TextField } from "../ui";
import type { MenuEntry } from "../ui";
import { Count, EmptyState, Icon } from "../ui";
import { claimCardEntrance } from "../ui/motion";
import { requestImport } from "../shell/overlays";
import { duplicate, newBlankResume, newFromTemplate, remove, rename, saveAll } from "../shell/actions";
import { NewResumeMenu } from "../shell/AppHeader";

type Sort = "recent" | "name" | "created";
type ViewMode = "grid" | "list";

const narrow = () => windowSize().width < 720;

const THUMB = 168;
const thumbScale = THUMB / A4.width;

const sorts = (): { id: Sort; label: string }[] => [
  { id: "recent", label: tx("library.sortRecent") },
  { id: "name", label: tx("library.sortName") },
  { id: "created", label: tx("library.sortCreated") },
];

function sorted(resumes: readonly Resume[], sort: Sort): Resume[] {
  const by: Record<Sort, (a: Resume, b: Resume) => number> = {
    recent: (a, b) => b.updatedAt - a.updatedAt,
    created: (a, b) => b.createdAt - a.createdAt,
    name: (a, b) => a.name.localeCompare(b.name),
  };
  return [...resumes].sort(by[sort]);
}

const fold = (text: string) => text.toLocaleLowerCase();

function FirstPage(props: { resume: Accessor<Resume> }) {
  const pages = laidOut(props.resume);
  return (
    <View class="relative overflow-hidden" style={{ width: THUMB, height: A4.height * thumbScale, backgroundColor: paper.white }} testID="thumb">
      <If when={!isResumeEmpty(props.resume())}>
        <Sheet page={pages().document.pages[0]} scale={thumbScale} />
      </If>
      <If when={isResumeEmpty(props.resume())}>
        <View class="absolute inset-0 flex-col items-center justify-center gap-2 px-4 text-center">
          <Icon name="file-text" size={18} class="tint-[#C4C4C0]" />
          <Text class="text-[9px] leading-3" style={{ color: paper.muted }}>{tx("library.blankResume")}</Text>
        </View>
      </If>
    </View>
  );
}

const resumeMenu = (): MenuEntry[] => [
  { id: "open", label: tx("common.edit"), icon: "square-pen" },
  { id: "rename", label: tx("common.rename"), icon: "pen" },
  { id: "duplicate", label: tx("common.duplicate"), icon: "copy" },
  { id: "delete", label: tx("common.delete"), icon: "trash-2", destructive: true, separated: true },
];

const actOn = (id: string, resume: Resume, onRename: (id: string) => void) => {
  if (id === "open") openResume(resume.id);
  else if (id === "rename") onRename(resume.id);
  else if (id === "duplicate") duplicate(resume.id);
  else if (id === "delete") void remove(resume.id);
};

function Unsaved(props: { resume: string }) {
  return (
    <View class="shrink-0 flex-row items-center gap-1.5" testID={`resume-${props.resume}-unsaved`}>
      <View class="size-1.5 rounded-full bg-muted-control" />
      <Text class="text-[11.5px] leading-4 text-muted-foreground">{tx("status.unsaved")}</Text>
    </View>
  );
}

function ResumeCard(props: { resume: Accessor<Resume>; index: number; enteredCards: Set<string>; onRename: (id: string) => void }) {
  const r = props.resume;
  const enter = createMotion(claimCardEntrance(props.enteredCards, r().id, props.index));
  const over = signal(false);
  const menuFocused = signal(false);
  return (
    <View style={enter.style} class="min-w-0" testID={`resume-${r().id}`} onMouseEnter={() => over.set(true)} onMouseLeave={() => over.set(false)}>
      <Card
        onPress={() => openResume(r().id)}
        accessibilityLabel={tx("library.openResume", { name: r().name })}
        class="hover:border-input hover:shadow-card-hover"
      >
        <View class="relative w-full items-center bg-well py-4" testID="resume-thumb">
          <FirstPage resume={r} />
          <View
            class="absolute right-2 top-2 transition-opacity duration-150 ease-out"
            classList={{ "opacity-0": !narrow() && !over() && !menuFocused() }}
            onFocusIn={() => menuFocused.set(true)}
            onFocusOut={() => menuFocused.set(false)}
          >
            <DropdownMenu
              testID={`resume-${r().id}-menu`}
              label={tx("common.actions")}
              iconOnly
              align="end"
              class="border border-border bg-surface shadow-menu"
              items={resumeMenu()}
              onSelect={(id) => actOn(id, r(), props.onRename)}
            />
          </View>
        </View>
        <View class="flex-col gap-1 px-4 py-3">
          <Text class="truncate text-[13px] font-medium leading-[18px] text-foreground" testID="resume-name">
            {r().name}
          </Text>
          <View class="flex-row items-center gap-1.5">
            <Text class="min-w-0 truncate text-[11.5px] leading-4 text-faint-foreground" testID="resume-meta">
              {templateName(r().template)} · {tx("library.lastEdited", { time: relativeTime(r().updatedAt, uiLanguage()) })}
            </Text>
            <If when={unsavedResumes().includes(r().id)}>
              <Unsaved resume={r().id} />
            </If>
          </View>
        </View>
      </Card>
    </View>
  );
}

function ResumeRow(props: { resume: Accessor<Resume>; onRename: (id: string) => void }) {
  const r = props.resume;
  const pages = laidOut(r);
  return (
    <Card
      onPress={() => openResume(r().id)}
      accessibilityLabel={tx("library.openResume", { name: r().name })}
      class="flex-row items-center gap-3 rounded-lg px-3 py-2 hover:border-input"
      testID={`resume-${r().id}-row`}
    >
      <View class="shrink-0 overflow-hidden rounded-sm" style={{ width: 22, height: 31, backgroundColor: paper.white }}>
        <If when={!isResumeEmpty(r())}>
          <Sheet page={pages().document.pages[0]} scale={22 / A4.width} />
        </If>
      </View>
      <Text class={`${narrow() ? "min-w-0 flex-1" : "w-[34%]"} truncate text-xs font-medium text-foreground`} testID="resume-name">
        {r().name}
      </Text>
      <If when={!narrow()}>
        <Text class="w-[22%] truncate text-xs text-muted-foreground">{templateName(r().template)}</Text>
        <Text class="min-w-0 flex-1 truncate text-xs text-muted-foreground" testID="resume-meta">
          {tx("library.lastEdited", { time: relativeTime(r().updatedAt, uiLanguage()) })}
        </Text>
      </If>
      <If when={unsavedResumes().includes(r().id)}>
        <Unsaved resume={r().id} />
      </If>
      <DropdownMenu testID={`resume-${r().id}-menu`} label={tx("common.actions")} iconOnly items={resumeMenu()} onSelect={(id) => actOn(id, r(), props.onRename)} />
    </Card>
  );
}

function TemplateCard(props: { template: TemplateId }) {
  const sample = signal(sampleIn(props.template));
  const pages = laidOut(sample);
  return (
    <Card onPress={() => newFromTemplate(props.template)} accessibilityLabel={templateName(props.template)} testID={`template-${props.template}`}>
      <View class="w-full items-center bg-well py-4">
        <Sheet page={pages().document.pages[0]} scale={thumbScale} />
      </View>
      <View class="flex-col gap-1 px-4 pt-3">
        <Text class="text-[13px] font-medium leading-[18px] text-foreground">{templateName(props.template)}</Text>
        <Text class="text-[11.5px] leading-4 text-muted-foreground">{templateDescription(props.template)}</Text>
      </View>
      <View class="flex-row items-center gap-1 px-4 pb-3 pt-2.5">
        <Text class="text-xs font-medium text-info">{tx("library.useTemplate")}</Text>
        <Icon name="arrow-right" size={13} class="tint-info" />
      </View>
    </Card>
  );
}

export function Library() {
  const query = signal("");
  const sort = signal<Sort>("recent");
  const view = signal<ViewMode>("grid");
  const enteredCards = new Set<string>();
  const renaming = signal<string | null>(null);
  const name = signal("");

  const all = library;
  const shown = computed(() => {
    const needle = fold(query().trim());
    return sorted(needle ? all().filter((resume) => fold(resume.name).includes(needle)) : all(), sort());
  });
  const openMatch = () => {
    const matches = shown();
    if (query().trim() && matches.length === 1) openResume(matches[0].id);
  };
  const editing = () => all().find((resume) => resume.id === renaming()) !== undefined;
  const startRename = (id: string) => {
    name.set(all().find((resume) => resume.id === id)?.name ?? "");
    renaming.set(id);
  };
  const stopRename = () => renaming.set(null);
  const taken = () => all().some((resume) => resume.id !== renaming() && resume.name === name().trim());
  const refused = () => name().trim() === "" || taken();
  const finishRename = () => {
    const id = renaming();
    if (!id || refused()) return;
    rename(id, name());
    stopRename();
  };

  return (
    <View class="min-h-0 flex-1 flex-col" testID="library">
      <Scroll class="flex-1 bg-home-background" contentClass="min-h-full" testID="library-scroll">
        <View class={`w-full mx-auto flex-col gap-6 ${narrow() ? "p-4" : "px-10 py-7"}`} style={{ maxWidth: 1280 }} testID="library-content">
          <View class="flex-col gap-3">
            <View class={`gap-3 ${narrow() ? "flex-col" : "flex-row items-center"}`} testID="library-toolbar">
              <View class={`flex-row items-center gap-2.5 ${narrow() ? "" : "flex-1"}`}>
                <Heading>{tx("library.title")}</Heading>
                <Count n={query().trim() ? shown().length : all().length} />
                <If when={narrow()}>
                  <View class="flex-1" />
                  <NewResumeMenu testID="library-new" variant="primary" iconOnly={false} />
                </If>
              </View>
              <View class="flex-row items-center gap-3">
                <SearchField value={query()} onChange={(value) => query.set(value)} onSubmit={openMatch} placeholder={tx("library.searchPlaceholder")} width={narrow() ? undefined : 210} testID="library-search" />
                <DropdownMenu
                  testID="library-sort"
                  label={tx("library.sort")}
                  icon="chevrons-up-down"
                  iconOnly
                  align="end"
                  items={sorts().map((option) => ({ id: option.id, label: option.label, icon: option.id === sort() ? "check" : undefined }))}
                  onSelect={(id) => sort.set(id as Sort)}
                />
                <View class="flex-row gap-0.5 rounded-lg bg-well p-0.5" testID="library-view">
                  <IconButton icon="layout-grid" iconSize={14} box={22} selected={view() === "grid"} onPress={() => view.set("grid")} label={tx("library.viewGrid")} testID="view-grid" />
                  <IconButton icon="list" iconSize={14} box={22} selected={view() === "list"} onPress={() => view.set("list")} label={tx("library.viewList")} testID="view-list" />
                </View>
              </View>
              <If when={!narrow()}>
                <NewResumeMenu testID="library-new" variant="primary" iconOnly={false} />
              </If>
            </View>
            <If when={unsavedResumes().length > 0 || librarySaveState() === "error"}>
              <View class="flex-row items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2" testID="library-unsaved">
                <If when={librarySaveState() === "error"} else={<View class="size-1.5 shrink-0 rounded-full bg-muted-control" />}>
                  <Icon name="circle-alert" size={14} class="tint-destructive" />
                </If>
                <Text class="min-w-0 flex-1 text-xs text-muted-foreground">
                  {librarySaveState() === "error" ? tx("status.saveError") : tx("library.unsavedCount", { count: unsavedResumes().length })}
                </Text>
                <Button variant="secondary" size="sm" onPress={() => void saveAll()} testID="library-save-all">
                  {tx(unsavedResumes().length ? "library.saveAll" : "common.retry")}
                </Button>
              </View>
            </If>
          </View>

          <If when={shown().length > 0} else={<Nothing atAll={all().length === 0} query={query().trim()} />}>
            <If when={view() === "grid"}>
              <View class="grid w-full grid-cols-[repeat(auto-fill,minmax(236px,1fr))] gap-5" testID="resume-grid">
                <Each of={shown()} key={(resume) => resume.id}>
                  {(resume, index) => <ResumeCard resume={resume} index={index()} enteredCards={enteredCards} onRename={startRename} />}
                </Each>
              </View>
            </If>
            <If when={view() === "list"}>
              <View class="flex-col gap-1.5" testID="resume-list">
                <View class="flex-row items-center gap-3 px-3 pb-1 text-[11px] font-medium text-faint-foreground" classList={{ hidden: narrow() }}>
                  <View class="w-[22px]" />
                  <Text class="w-[34%]">{tx("library.listHeader.name")}</Text>
                  <Text class="w-[22%]">{tx("library.listHeader.template")}</Text>
                  <Text class="flex-1">{tx("library.listHeader.edited")}</Text>
                  <View class="w-7" />
                </View>
                <Each of={shown()} key={(resume) => resume.id}>
                  {(resume) => <ResumeRow resume={resume} onRename={startRename} />}
                </Each>
              </View>
            </If>
          </If>

          <If when={query().trim() === ""}>
            <View class="flex-col gap-3.5" testID="templates">
              <View class="flex-col gap-1 px-1">
                <Heading>{tx("library.templates")}</Heading>
                <Text class="max-w-[560px] text-[12px] leading-5 text-muted-foreground">{tx("library.templatesBody")}</Text>
              </View>
              <View class={`grid w-full gap-5 ${narrow() ? "grid-cols-[repeat(auto-fill,minmax(200px,1fr))]" : "grid-cols-3"}`}>
                <Each of={templateIds} key={(template) => template}>
                  {(template) => <TemplateCard template={template()} />}
                </Each>
              </View>
            </View>
          </If>
        </View>
      </Scroll>

      <Dialog
        open={editing()}
        onOpenChange={(open) => {
          if (!open) stopRename();
        }}
        title={tx("library.renameTitle")}
        width={380}
        testID="rename"
        footer={
          <>
            <Button variant="secondary" onPress={stopRename} testID="rename-cancel">
              {tx("common.cancel")}
            </Button>
            <Button variant="primary" disabled={refused()} onPress={finishRename} testID="rename-ok">
              {tx("common.done")}
            </Button>
          </>
        }
      >
        <FieldControl height={32} invalid={refused()}>
          <TextField value={name()} onChange={(e) => name.set(e.value)} onSubmit={finishRename} autoFocus selectTextOnFocus accessibilityLabel={tx("library.nameLabel")} testID="rename-input" />
        </FieldControl>
        <View class="h-4" testID="rename-problem">
          <Text class="text-[11.5px] leading-4 text-destructive">{refused() ? tx(name().trim() === "" ? "library.nameEmpty" : "library.nameTaken") : ""}</Text>
        </View>
      </Dialog>
    </View>
  );
}

function Nothing(props: { atAll: boolean; query: string }) {
  return (
    <If when={props.atAll} else={<EmptyState icon="search" title={tx("library.noResults", { query: props.query })} body={tx("library.noResultsBody")} testID="no-results" />}>
      <EmptyState icon="file-plus" title={tx("library.emptyTitle")} body={tx("library.emptyBody")} testID="library-empty">
        <Button variant="primary" icon="plus" onPress={newBlankResume} testID="empty-new">
          {tx("library.newResume")}
        </Button>
        <Button variant="outline" icon="file-up" onPress={requestImport}>
          {tx("library.importFile")}
        </Button>
      </EmptyState>
    </If>
  );
}
