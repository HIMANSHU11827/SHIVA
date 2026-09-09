import type { ComponentType } from "react";
import type { PopProps } from "./types";
import { AudioPop } from "./audio/AudioPop";
import { CalculatorPop } from "./calculator/CalculatorPop";
import { ChotuImagePop } from "./chotu_image/ChotuImagePop";
import { ChromePop } from "./chrome/ChromePop";
import { CorePop } from "./core/CorePop";
import { ExtensionsPop } from "./extensions/ExtensionsPop";
import { FilePop } from "./file/FilePop";
import { GatewayPop } from "./gateway/GatewayPop";
import { GeneratedPop } from "./generated/GeneratedPop";
import { ImagePop } from "./image/ImagePop";
import { McpPop } from "./mcp/McpPop";
import { MemoryPop } from "./memory/MemoryPop";
import { MicPop } from "./mic/MicPop";
import { MusicPop } from "./music/MusicPop";
import { PluginsPop } from "./plugins/PluginsPop";
import { ScreenPop } from "./screen/ScreenPop";
import { SearchPop } from "./search/SearchPop";
import { SkillsPop } from "./skills/SkillsPop";
import { StarterPop } from "./starter/StarterPop";
import { SystemPop } from "./system/SystemPop";
import { TerminalPop } from "./terminal/TerminalPop";
import { TimePop } from "./time/TimePop";
import { TodoPop } from "./todo/TodoPop";
import { ToolsPop } from "./tools/ToolsPop";
import { VideoPop } from "./video/VideoPop";
import { WeatherPop } from "./weather/WeatherPop";
import { YoutubePop } from "./youtube/YoutubePop";

export type PopComponent = ComponentType<PopProps>;

// Canonical kind -> component. Aliases resolve to the same component.
const REGISTRY: Record<string, PopComponent> = {
  audio: AudioPop,
  calculator: CalculatorPop,
  calc: CalculatorPop,
  chotu_image: ChotuImagePop,
  chrome: ChromePop,
  browser: ChromePop,
  core: CorePop,
  extensions: ExtensionsPop,
  extension: ExtensionsPop,
  file: FilePop,
  document: FilePop,
  gateway: GatewayPop,
  generated: GeneratedPop,
  image: ImagePop,
  imagesearch: ImagePop,
  mcp: McpPop,
  memory: MemoryPop,
  mic: MicPop,
  mic_player: MicPop,
  music: MusicPop,
  music_player: MusicPop,
  plugins: PluginsPop,
  plugin: PluginsPop,
  screen: ScreenPop,
  screenshot: ScreenPop,
  search: SearchPop,
  websearch: SearchPop,
  skills: SkillsPop,
  skill: SkillsPop,
  starter: StarterPop,
  system: SystemPop,
  terminal: TerminalPop,
  time: TimePop,
  clock: TimePop,
  todo: TodoPop,
  tools: ToolsPop,
  tool: ToolsPop,
  video: VideoPop,
  weather: WeatherPop,
  youtube: YoutubePop,
  yt: YoutubePop,
};

export function getPopComponent(kind: string): PopComponent | null {
  return REGISTRY[kind.toLowerCase()] ?? null;
}
