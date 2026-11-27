// Home: what was worked on lately, the files, and the templates.
import { Button as BaseButton } from "nsh/base";
import { Scroll, Text, View, signal } from "nsh";
import { MiniResume } from "../components/MiniResume";
import { files, filters, recentGroups, templates } from "../data/library";
import type { Document, Template } from "../data/library";
import {
  Button,
  Caption,
  Card,
  CardCaption,
  CardThumb,
  Heading,
  Icon,
  IconButton,
  ItemTitle,
  Overline,
  PillTabs,
  Subheading,
  responsive,
  viewport,
} from "../ui";

/** Cards in rows of the width they need: as many as fit, from 300 points each. */
const cardGrid = "grid w-full grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-5";

function RecentItem(props: { doc: Document }) {
  return (
    <BaseButton
      class="-my-1.5 -mx-2 flex-col items-start gap-1 rounded-md px-2 py-1.5 hover:bg-accent"
      accessibilityLabel={`打开 ${props.doc.title}`}
      testID={`recent-${props.doc.id}`}
    >
      <ItemTitle class="group-hover:text-foreground">{props.doc.title}</ItemTitle>
      <Caption>
        {props.doc.edited} · {props.doc.pages} 页
      </Caption>
    </BaseButton>
  );
}

function RecentGroup(props: { label: string; items: readonly Document[] }) {
  return (
    <View class="flex-col gap-4">
      <Overline>{props.label}</Overline>
      <Each of={props.items} key={(doc) => doc.id}>{(doc) => <RecentItem doc={doc()} />}</Each>
    </View>
  );
}

function FileCard(props: { doc: Document }) {
  return (
    <Card accessibilityLabel={`打开 ${props.doc.title}`} testID={`file-${props.doc.id}`}>
      <CardThumb height={300}>
        <MiniResume sample={props.doc.sample} />
      </CardThumb>
      <CardCaption>
        <View class="flex-row items-center gap-2">
          <Icon name="file-text" size={14} class="tint-muted-foreground" />
          <Text class="truncate text-[13.5px] leading-[18px] font-medium text-foreground">{props.doc.title}</Text>
        </View>
        <Caption>
          {props.doc.edited} · A4 · {props.doc.pages} 页
        </Caption>
      </CardCaption>
    </Card>
  );
}

function TemplateCard(props: { template: Template }) {
  return (
    <Card accessibilityLabel={`使用模板 ${props.template.name}`} testID={`template-${props.template.id}`}>
      <CardThumb height={240} muted>
        <MiniResume sample={props.template.sample} />
      </CardThumb>
      <CardCaption class="flex-row items-center justify-between py-[13px]">
        <Text class="truncate text-[13px] font-medium text-soft-foreground">{props.template.name}</Text>
        <Text class="shrink-0 text-xs text-muted-foreground">使用模板</Text>
      </CardCaption>
    </Card>
  );
}

export function Home(props: { testID?: string }) {
  const filter = signal("files");
  const view = signal<"grid" | "list">("grid");

  return (
    <Scroll class="flex-1 bg-home-background" contentClass="grow" testID={props.testID}>
      <View class="flex-row gap-7 px-10 py-7" testID="home-content">
        <View
          class="shrink-0 flex-col gap-4"
          classList={{ hidden: viewport() === "compact" }}
          style={{ width: responsive(272, 232, 0) }}
          testID="recent"
        >
          <View class="flex-row items-center justify-between">
            <Heading>最近使用</Heading>
            <Button variant="ghost" class="h-6 gap-[5px] px-1.5" accessibilityLabel="新建简历" testID="new-resume">
              <Icon name="plus" size={13} class="tint-muted-foreground group-hover:tint-foreground" />
              <Text class="text-[12.5px]">新建</Text>
            </Button>
          </View>
          <Each of={recentGroups} key={(group) => group.label}>
            {(group) => <RecentGroup label={group().label} items={group().items} />}
          </Each>
        </View>

        <View class="min-w-0 flex-1 flex-col gap-3.5" testID="library">
          <View class="flex-row items-center" testID="files-head">
            <PillTabs
              items={filters}
              value={filter()}
              onChange={(id) => filter.set(id)}
              accessibilityLabel="筛选"
              testID="filter"
            />
            <View class="flex-1" />
            <View class="flex-row items-center gap-3" testID="view-switch">
              <IconButton
                icon="layout-grid"
                iconSize={15}
                box={24}
                selected={view() === "grid"}
                onPress={() => view.set("grid")}
                label="网格视图"
                testID="view-grid"
              />
              <IconButton
                icon="list"
                iconSize={15}
                box={24}
                selected={view() === "list"}
                onPress={() => view.set("list")}
                label="列表视图"
                class="-mr-1.5"
                testID="view-list"
              />
            </View>
          </View>

          <View class={cardGrid} testID="file-grid">
            <Each of={files} key={(doc) => doc.id}>{(doc) => <FileCard doc={doc()} />}</Each>
          </View>

          <View class="flex-row items-center justify-between" testID="templates-head">
            <Subheading>模板</Subheading>
            <Button variant="ghost" class="h-6 gap-1 px-1.5" accessibilityLabel="浏览全部模板" testID="templates-all">
              <Text class="text-xs">浏览全部</Text>
              <Icon name="arrow-right" size={13} class="tint-muted-foreground group-hover:tint-foreground" />
            </Button>
          </View>
          <View class={cardGrid} testID="template-grid">
            <Each of={templates} key={(template) => template.id}>{(template) => <TemplateCard template={template()} />}</Each>
          </View>
        </View>
      </View>
    </Scroll>
  );
}
