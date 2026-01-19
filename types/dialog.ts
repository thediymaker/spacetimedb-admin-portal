/**
 * NPC Dialog System Type Definitions
 * Comprehensive types for the visual dialog tree editor and simulator
 */

import type { LucideIcon } from 'lucide-react';
import {
  Smile, Frown, Bird, BabyIcon, Search, Handshake, Coins, Gift, Check, Theater,
  Shield, ShieldAlert, Hourglass, Zap, Heart, Skull, HeartHandshake, Crown, Eye, Minus,
  Sun, Cloud, GraduationCap, SmilePlus, PawPrint, Swords, Feather, Flower2, Map, AlertTriangle,
  Scroll, Anchor, Sword, BookOpen, Angry, Sparkles, HelpCircle
} from 'lucide-react';

// ============================================================================
// NPC Template Types
// ============================================================================

export interface NPCTemplate {
  npc_id: string;
  display_name: string;
  title: string;
  description: string;
  personality_traits: string; // JSON array string
  speech_style: SpeechStyle;
  vendor_id: string;
  location_tag: string;
  portrait_prompt: string;
  is_active: boolean;
  is_essential: boolean;
  created_at?: string;
  updated_at?: string;
}

export type SpeechStyle = 
  | 'formal'
  | 'casual'
  | 'archaic'
  | 'pirate'
  | 'medieval'
  | 'scholarly'
  | 'gruff'
  | 'cheerful'
  | 'mysterious';

export const SPEECH_STYLES: { value: SpeechStyle; label: string; description: string; Icon: LucideIcon }[] = [
  { value: 'formal', label: 'Formal', description: 'Polite, proper speech', Icon: GraduationCap },
  { value: 'casual', label: 'Casual', description: 'Friendly, relaxed tone', Icon: Smile },
  { value: 'archaic', label: 'Archaic', description: 'Old-fashioned, ye olde style', Icon: Scroll },
  { value: 'pirate', label: 'Pirate', description: 'Arr matey! Seafaring talk', Icon: Anchor },
  { value: 'medieval', label: 'Medieval', description: 'Knight and noble speech', Icon: Sword },
  { value: 'scholarly', label: 'Scholarly', description: 'Academic, intellectual', Icon: BookOpen },
  { value: 'gruff', label: 'Gruff', description: 'Short, rough responses', Icon: Angry },
  { value: 'cheerful', label: 'Cheerful', description: 'Happy, enthusiastic', Icon: Sparkles },
  { value: 'mysterious', label: 'Mysterious', description: 'Cryptic, enigmatic', Icon: HelpCircle },
];

export const PERSONALITY_TRAITS_DATA: { value: PersonalityTrait; label: string; Icon: LucideIcon }[] = [
  { value: 'friendly', label: 'Friendly', Icon: Smile },
  { value: 'gruff', label: 'Gruff', Icon: Angry },
  { value: 'wise', label: 'Wise', Icon: Bird },
  { value: 'naive', label: 'Naive', Icon: BabyIcon },
  { value: 'suspicious', label: 'Suspicious', Icon: Eye },
  { value: 'trusting', label: 'Trusting', Icon: Handshake },
  { value: 'greedy', label: 'Greedy', Icon: Coins },
  { value: 'generous', label: 'Generous', Icon: Gift },
  { value: 'honest', label: 'Honest', Icon: Check },
  { value: 'deceptive', label: 'Deceptive', Icon: Theater },
  { value: 'brave', label: 'Brave', Icon: Shield },
  { value: 'cowardly', label: 'Cowardly', Icon: ShieldAlert },
  { value: 'patient', label: 'Patient', Icon: Hourglass },
  { value: 'impatient', label: 'Impatient', Icon: Zap },
  { value: 'kind', label: 'Kind', Icon: Heart },
  { value: 'cruel', label: 'Cruel', Icon: Skull },
  { value: 'humble', label: 'Humble', Icon: HeartHandshake },
  { value: 'arrogant', label: 'Arrogant', Icon: Crown },
  { value: 'curious', label: 'Curious', Icon: Search },
  { value: 'apathetic', label: 'Apathetic', Icon: Minus },
  { value: 'optimistic', label: 'Optimistic', Icon: Sun },
  { value: 'pessimistic', label: 'Pessimistic', Icon: Cloud },
  { value: 'serious', label: 'Serious', Icon: GraduationCap },
  { value: 'humorous', label: 'Humorous', Icon: SmilePlus },
  { value: 'loyal', label: 'Loyal', Icon: PawPrint },
  { value: 'treacherous', label: 'Treacherous', Icon: Swords },
  { value: 'proud', label: 'Proud', Icon: Feather },
  { value: 'modest', label: 'Modest', Icon: Flower2 },
  { value: 'adventurous', label: 'Adventurous', Icon: Map },
  { value: 'cautious', label: 'Cautious', Icon: AlertTriangle },
];

export const PERSONALITY_TRAITS = [
  'friendly', 'gruff', 'wise', 'naive', 'suspicious', 'trusting',
  'greedy', 'generous', 'honest', 'deceptive', 'brave', 'cowardly',
  'patient', 'impatient', 'kind', 'cruel', 'humble', 'arrogant',
  'curious', 'apathetic', 'optimistic', 'pessimistic', 'serious', 'humorous',
  'loyal', 'treacherous', 'proud', 'modest', 'adventurous', 'cautious',
] as const;

export type PersonalityTrait = typeof PERSONALITY_TRAITS[number];

// ============================================================================
// Dialog Tree Types
// ============================================================================

export interface DialogTree {
  variables: Record<string, string>;
  entry_points: DialogEntryPoints;
  nodes: Record<string, DialogNode>;
}

export interface DialogEntryPoints {
  default: string;
  /** Entry point when any quest is available from this NPC */
  quest_available?: string;
  /** Entry point when player has an active quest from this NPC */
  quest_in_progress?: string;
  /** Entry point when player can turn in a quest to this NPC */
  quest_complete?: string;
  /** Quick shop access entry point */
  shop?: string;
  /** Quest-specific entry points: entry_points[`quest:${questId}:available`] */
  [key: string]: string | undefined;
}

/** Helper to create quest-specific entry point keys */
export function questEntryPointKey(questId: string, state: 'available' | 'in_progress' | 'complete'): string {
  return `quest:${questId}:${state}`;
}

export const ENTRY_POINT_TYPES = [
  { id: 'default', label: 'Default', description: 'Normal greeting', required: true },
  { id: 'quest_available', label: 'Quest Available (Any)', description: 'NPC has any quest to offer (fallback)' },
  { id: 'quest_in_progress', label: 'Quest In Progress (Any)', description: 'Player has any active quest from NPC (fallback)' },
  { id: 'quest_complete', label: 'Quest Complete (Any)', description: 'Player can turn in any quest (fallback)' },
  { id: 'shop', label: 'Shop', description: 'Quick shop access' },
] as const;

// ============================================================================
// Dialog Node Types
// ============================================================================

export type DialogNodeType = 'speech' | 'choice' | 'condition' | 'action' | 'random';

export interface BaseDialogNode {
  id: string;
  type: DialogNodeType;
  // React Flow positioning (stored separately, not in backend)
  position?: { x: number; y: number };
}

export interface SpeechNode extends BaseDialogNode {
  type: 'speech';
  speaker: Speaker;
  text: string;
  emotion?: Emotion;
  portrait_key?: PortraitKey;
  next: string | null;
}

export interface ChoiceNode extends BaseDialogNode {
  type: 'choice';
  prompt?: string;
  options: DialogOption[];
  dynamic_options?: DialogDynamicOptions;
  option_goto?: string | null;
  fallback_goto?: string | null;
}

export interface ConditionNode extends BaseDialogNode {
  type: 'condition';
  condition: DialogCondition;
  then: string | null;
  else: string | null;
}

export interface ActionNode extends BaseDialogNode {
  type: 'action';
  actions: DialogAction[];
  next: string | null;
}

export interface RandomNode extends BaseDialogNode {
  type: 'random';
  outcomes: RandomOutcome[];
}

export type DialogNode = SpeechNode | ChoiceNode | ConditionNode | ActionNode | RandomNode;

// ============================================================================
// Node Sub-Types
// ============================================================================

export type Speaker = 'npc' | 'player' | 'narrator';

export type Emotion = 
  | 'neutral'
  | 'happy'
  | 'angry'
  | 'sad'
  | 'surprised'
  | 'thinking'
  | 'fearful'
  | 'disgusted';

export const EMOTIONS: { value: Emotion; label: string }[] = [
  { value: 'neutral', label: 'Neutral' },
  { value: 'happy', label: 'Happy' },
  { value: 'angry', label: 'Angry' },
  { value: 'sad', label: 'Sad' },
  { value: 'surprised', label: 'Surprised' },
  { value: 'thinking', label: 'Thinking' },
  { value: 'fearful', label: 'Fearful' },
  { value: 'disgusted', label: 'Disgusted' },
];

export type PortraitKey = 'greeting' | 'shop' | 'quest' | 'farewell' | 'default';

export const PORTRAIT_KEYS: { value: PortraitKey; label: string }[] = [
  { value: 'default', label: 'Default' },
  { value: 'greeting', label: 'Greeting' },
  { value: 'shop', label: 'Shop' },
  { value: 'quest', label: 'Quest' },
  { value: 'farewell', label: 'Farewell' },
];

export type OptionStyle = 'normal' | 'positive' | 'negative' | 'special';

export type DialogDynamicOptions = 'available_quests' | 'turnin_quests';

export const DYNAMIC_OPTION_TYPES: { value: DialogDynamicOptions; label: string; description: string }[] = [
  { value: 'available_quests', label: 'Available Quests', description: 'Populate options from quests available to the player' },
  { value: 'turnin_quests', label: 'Turn-in Quests', description: 'Populate options from quests ready to turn in' },
];

export interface DialogOption {
  id: string;
  text: string;
  tooltip?: string;
  goto?: string | null;
  actions?: DialogAction[];
  show_if?: DialogCondition;
  enabled_if?: DialogCondition;
  disabled_text?: string;
  style?: OptionStyle;
  quest_id?: string;
}

export interface RandomOutcome {
  weight: number;
  goto: string;
}

// ============================================================================
// Condition Types
// ============================================================================

export type ConditionType = 'check' | 'and' | 'or' | 'not' | 'all' | 'any';

export interface DialogCondition {
  type: ConditionType;
  check?: ConditionCheck;
  conditions?: DialogCondition[];
  condition?: DialogCondition; // for 'not' type
}

export type CheckType =
  | 'has_quest'
  | 'quest_complete'
  | 'quest_in_progress'
  | 'quest_ready_turnin'
  | 'has_available_quest'
  | 'has_item'
  | 'item_count'
  | 'has_gold'
  | 'has_tag'
  | 'flag_set'
  | 'flag_value'
  | 'level_min'
  | 'level_max'
  | 'reputation_min'
  | 'reputation_max'
  | 'has_shop'
  | 'time_of_day'
  | 'random_chance';

export interface ConditionCheck {
  type: CheckType;
  target?: string;
  value?: number | string;
  operator?: ComparisonOperator;
}

export type ComparisonOperator = '==' | '!=' | '>' | '<' | '>=' | '<=';

export const CHECK_TYPES: { 
  value: CheckType; 
  label: string; 
  hasTarget: boolean; 
  hasValue: boolean;
  targetLabel?: string;
  valueLabel?: string;
  description: string;
}[] = [
  { value: 'has_quest', label: 'Has Quest', hasTarget: true, hasValue: false, targetLabel: 'Quest ID', description: 'Player has this quest (any state)' },
  { value: 'quest_complete', label: 'Quest Complete', hasTarget: true, hasValue: false, targetLabel: 'Quest ID', description: 'Player has completed this quest' },
  { value: 'quest_in_progress', label: 'Quest In Progress', hasTarget: true, hasValue: false, targetLabel: 'Quest ID', description: 'Player has this quest active' },
  { value: 'quest_ready_turnin', label: 'Quest Ready Turn-in', hasTarget: true, hasValue: false, targetLabel: 'Quest ID', description: 'Quest objectives complete' },
  { value: 'has_available_quest', label: 'Has Available Quest', hasTarget: false, hasValue: false, description: 'NPC has a quest player can accept' },
  { value: 'has_item', label: 'Has Item', hasTarget: true, hasValue: true, targetLabel: 'Item ID', valueLabel: 'Quantity', description: 'Player has item in inventory' },
  { value: 'has_gold', label: 'Has Gold', hasTarget: false, hasValue: true, valueLabel: 'Amount', description: 'Player has enough gold' },
  { value: 'has_tag', label: 'Has Tag', hasTarget: true, hasValue: false, targetLabel: 'Tag', description: 'Player has gameplay tag' },
  { value: 'flag_set', label: 'Flag Set', hasTarget: true, hasValue: false, targetLabel: 'Flag Name', description: 'NPC flag is set for player' },
  { value: 'level_min', label: 'Level Min', hasTarget: false, hasValue: true, valueLabel: 'Level', description: 'Player level is at least' },
  { value: 'level_max', label: 'Level Max', hasTarget: false, hasValue: true, valueLabel: 'Level', description: 'Player level is at most' },
  { value: 'reputation_min', label: 'Reputation Min', hasTarget: true, hasValue: true, targetLabel: 'Faction', valueLabel: 'Amount', description: 'Faction reputation is at least' },
  { value: 'has_shop', label: 'Has Shop', hasTarget: false, hasValue: false, description: 'NPC has vendor assigned' },
  { value: 'time_of_day', label: 'Time of Day', hasTarget: false, hasValue: true, valueLabel: 'day/night', description: 'Current game time' },
  { value: 'random_chance', label: 'Random Chance', hasTarget: false, hasValue: true, valueLabel: 'Percent (0-100)', description: 'Random roll succeeds' },
];

// ============================================================================
// Action Types
// ============================================================================

export type ActionType =
  // Dialog flow
  | 'close_dialog'
  | 'goto'
  | 'wait'
  // Shop - simple, no target needed
  | 'open_shop'
  // Quest - intent-based (backend knows which quest from context)
  | 'accept_offered_quest'      // Accept the quest currently being offered
  | 'decline_offered_quest'     // Decline the quest being offered  
  | 'complete_active_quest'     // Turn in the quest ready for completion
  | 'show_quest_progress'       // Show current quest objectives
  // Quest - specific (for special cases where you need to target a specific quest)
  | 'offer_quest'
  | 'accept_quest'
  | 'complete_quest'
  | 'abandon_quest'
  // Inventory
  | 'give_item'
  | 'take_item'
  | 'give_gold'
  | 'take_gold'
  | 'give_xp'
  // Player state
  | 'set_flag'
  | 'clear_flag'
  | 'add_tag'
  | 'remove_tag'
  | 'add_reputation'
  | 'remove_reputation'
  | 'modify_reputation'
  // World
  | 'teleport'
  | 'spawn_enemy'
  | 'start_combat'
  | 'heal_player'
  | 'damage_player'
  | 'add_buff'
  | 'remove_buff'
  | 'trigger_event'
  // Effects
  | 'play_emote'
  | 'play_sound'
  | 'start_cutscene';

export interface DialogAction {
  type: ActionType;
  target?: string;
  value?: number | string;
}

export const ACTION_TYPES: {
  value: ActionType;
  label: string;
  category: 'dialog' | 'quest' | 'quest_advanced' | 'inventory' | 'player' | 'world' | 'effects';
  hasTarget: boolean;
  hasValue: boolean;
  targetLabel?: string;
  valueLabel?: string;
  description: string;
}[] = [
  // Dialog actions
  { value: 'close_dialog', label: 'Close Dialog', category: 'dialog', hasTarget: false, hasValue: false, description: 'End the conversation' },
  { value: 'goto', label: 'Go To Node', category: 'dialog', hasTarget: true, hasValue: false, targetLabel: 'Node ID', description: 'Jump to another node' },
  { value: 'wait', label: 'Wait', category: 'dialog', hasTarget: false, hasValue: true, valueLabel: 'Milliseconds', description: 'Pause before continuing' },
  
  // Shop/Quest actions - Intent-based (recommended)
  { value: 'open_shop', label: 'Open Shop', category: 'quest', hasTarget: false, hasValue: false, description: "Opens NPC's shop interface" },
  { value: 'accept_offered_quest', label: 'Accept Quest', category: 'quest', hasTarget: false, hasValue: false, description: 'Player accepts the offered quest (auto-detected)' },
  { value: 'decline_offered_quest', label: 'Decline Quest', category: 'quest', hasTarget: false, hasValue: false, description: 'Player declines the offered quest' },
  { value: 'complete_active_quest', label: 'Complete Quest', category: 'quest', hasTarget: false, hasValue: false, description: 'Turn in completed quest (auto-detected)' },
  { value: 'show_quest_progress', label: 'Show Progress', category: 'quest', hasTarget: false, hasValue: false, description: 'Display current quest objectives' },
  
  // Quest actions - Specific targeting (advanced)
  { value: 'offer_quest', label: 'Offer Specific Quest', category: 'quest_advanced', hasTarget: true, hasValue: false, targetLabel: 'Quest ID', description: 'Show offer for a specific quest' },
  { value: 'accept_quest', label: 'Accept Specific Quest', category: 'quest_advanced', hasTarget: true, hasValue: false, targetLabel: 'Quest ID', description: 'Accept a specific quest by ID' },
  { value: 'complete_quest', label: 'Complete Specific Quest', category: 'quest_advanced', hasTarget: true, hasValue: false, targetLabel: 'Quest ID', description: 'Complete a specific quest by ID' },
  { value: 'abandon_quest', label: 'Abandon Quest', category: 'quest_advanced', hasTarget: true, hasValue: false, targetLabel: 'Quest ID', description: 'Player abandons a specific quest' },
  
  // Inventory actions
  { value: 'give_item', label: 'Give Item', category: 'inventory', hasTarget: true, hasValue: true, targetLabel: 'Item ID', valueLabel: 'Quantity', description: 'Add item to player inventory' },
  { value: 'take_item', label: 'Take Item', category: 'inventory', hasTarget: true, hasValue: true, targetLabel: 'Item ID', valueLabel: 'Quantity', description: 'Remove item from player' },
  { value: 'give_gold', label: 'Give Gold', category: 'inventory', hasTarget: false, hasValue: true, valueLabel: 'Amount', description: 'Give gold to player' },
  { value: 'take_gold', label: 'Take Gold', category: 'inventory', hasTarget: false, hasValue: true, valueLabel: 'Amount', description: 'Take gold from player' },
  { value: 'give_xp', label: 'Give XP', category: 'player', hasTarget: false, hasValue: true, valueLabel: 'Amount', description: 'Award experience points' },
  
  // Player state actions
  { value: 'set_flag', label: 'Set Flag', category: 'player', hasTarget: true, hasValue: false, targetLabel: 'Flag Name', description: 'Set NPC flag for player' },
  { value: 'clear_flag', label: 'Clear Flag', category: 'player', hasTarget: true, hasValue: false, targetLabel: 'Flag Name', description: 'Clear NPC flag' },
  { value: 'add_tag', label: 'Add Tag', category: 'player', hasTarget: true, hasValue: false, targetLabel: 'Tag', description: 'Add tag to player' },
  { value: 'remove_tag', label: 'Remove Tag', category: 'player', hasTarget: true, hasValue: false, targetLabel: 'Tag', description: 'Remove tag from player' },
  { value: 'add_reputation', label: 'Add Reputation', category: 'player', hasTarget: true, hasValue: true, targetLabel: 'Faction', valueLabel: 'Amount', description: 'Increase faction rep' },
  { value: 'remove_reputation', label: 'Remove Reputation', category: 'player', hasTarget: true, hasValue: true, targetLabel: 'Faction', valueLabel: 'Amount', description: 'Decrease faction rep' },
  
  // World actions
  { value: 'teleport', label: 'Teleport', category: 'world', hasTarget: true, hasValue: false, targetLabel: 'Location Tag', description: 'Teleport player' },
  { value: 'spawn_enemy', label: 'Spawn Enemy', category: 'world', hasTarget: true, hasValue: true, targetLabel: 'Enemy ID', valueLabel: 'Count', description: 'Spawn enemies nearby' },
  
  // Effect actions
  { value: 'play_emote', label: 'Play Emote', category: 'effects', hasTarget: true, hasValue: false, targetLabel: 'Emote Name', description: 'NPC plays animation' },
  { value: 'play_sound', label: 'Play Sound', category: 'effects', hasTarget: true, hasValue: false, targetLabel: 'Sound ID', description: 'Play sound effect' },
  { value: 'start_cutscene', label: 'Start Cutscene', category: 'effects', hasTarget: true, hasValue: false, targetLabel: 'Cutscene ID', description: 'Trigger cutscene' },
];

// ============================================================================
// NPC Dialog (stored in database)
// ============================================================================

export interface NPCDialog {
  dialog_id: number;
  npc_id: string;
  version: number;
  dialog_data: string; // JSON string of DialogTree
  is_active: boolean;
  created_at?: string;
}

// ============================================================================
// NPC Quest Assignment
// ============================================================================

export interface NPCQuestGiver {
  id?: number;
  npc_id: string;
  quest_id: string;
  priority: number;
}

// ============================================================================
// React Flow Node Types (for the visual editor)
// ============================================================================

export interface DialogNodeData {
  node: DialogNode;
  label: string;
  onUpdate: (node: DialogNode) => void;
  onDelete: () => void;
  onAddConnection: (sourceHandle: string, targetNodeId: string) => void;
  npcName?: string;
  isEntryPoint?: boolean;
  entryPointType?: string;
}

// Flow node type for React Flow (extends DialogNode with position and entry point data)
export type DialogFlowNode = DialogNode & {
  entryKey?: string;
  targetNodeId?: string;
};

// UI-friendly NPC template (with parsed traits and shop_id alias)
export interface NPCTemplateUI {
  npc_id: string;
  display_name: string;
  title?: string;
  description?: string;
  portrait?: string;
  personality_traits: PersonalityTrait[];
  speech_style: SpeechStyle;
  shop_id?: string | null;
  vendor_id?: string;
  location_tag?: string;
  is_active?: boolean;
  is_essential?: boolean;
}

// ============================================================================
// Simulator Types
// ============================================================================

export interface SimulatorState {
  currentNodeId: string | null;
  visitedNodes: string[];
  flags: Record<string, string | boolean>;
  inventory: Record<string, number>;
  gold: number;
  level: number;
  tags: string[];
  quests: {
    active: string[];
    completed: string[];
    available: string[];
  };
  history: SimulatorHistoryEntry[];
}

export type SimulatorHistoryType = 'npc' | 'player' | 'system' | 'action';

export interface SimulatorHistoryEntry {
  nodeId?: string;
  type: SimulatorHistoryType;
  speaker?: string;
  text?: string;
  emotion?: Emotion;
  selectedOption?: string;
  actions?: DialogAction[];
  timestamp: number;
}

// ============================================================================
// Template Types
// ============================================================================

export interface DialogTemplate {
  id: string;
  name: string;
  description: string;
  category: 'shopkeeper' | 'quest_giver' | 'guard' | 'innkeeper' | 'trainer' | 'generic';
  Icon: React.ComponentType<{ className?: string }>;
  defaultTraits: PersonalityTrait[];
  defaultSpeechStyle: SpeechStyle;
  tree: DialogTree;
}

// ============================================================================
// Utility Functions
// ============================================================================

export function createEmptyDialogTree(): DialogTree {
  return {
    variables: {
      npc_name: '{{npc.display_name}}',
      player_name: '{{player.name}}',
    },
    entry_points: {
      default: 'greeting',
    },
    nodes: {
      greeting: {
        id: 'greeting',
        type: 'speech',
        speaker: 'npc',
        text: 'Hello, traveler!',
        emotion: 'neutral',
        next: 'main_menu',
        position: { x: 250, y: 100 },
      },
      main_menu: {
        id: 'main_menu',
        type: 'choice',
        options: [
          {
            id: 'opt_bye',
            text: 'Goodbye',
            actions: [{ type: 'close_dialog' }],
            style: 'negative',
          },
        ],
        position: { x: 250, y: 250 },
      },
    },
  };
}

export function createEmptyNPC(): Omit<NPCTemplate, 'created_at' | 'updated_at'> {
  return {
    npc_id: '',
    display_name: '',
    title: '',
    description: '',
    personality_traits: '[]',
    speech_style: 'casual',
    vendor_id: '',
    location_tag: '',
    portrait_prompt: '',
    is_active: true,
    is_essential: false,
  };
}

export function parsePersonalityTraits(json: string): PersonalityTrait[] {
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function stringifyPersonalityTraits(traits: PersonalityTrait[]): string {
  return JSON.stringify(traits);
}

export function parseDialogTree(json: string): DialogTree | null {
  try {
    return JSON.parse(json) as DialogTree;
  } catch {
    return null;
  }
}

export function stringifyDialogTree(tree: DialogTree): string {
  return JSON.stringify(tree, null, 2);
}

export function generateNodeId(prefix: string = 'node'): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

export function generateOptionId(): string {
  return `opt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

// Interpolate variables in text
export function interpolateText(
  text: string, 
  variables: Record<string, string>,
  runtimeVars?: {
    playerName?: string;
    playerLevel?: number;
    npcName?: string;
  }
): string {
  let result = text;
  
  // Replace custom variables
  for (const [key, value] of Object.entries(variables)) {
    result = result.replace(new RegExp(`\\{\\{${key}\\}\\}`, 'g'), value);
  }
  
  // Replace runtime variables
  if (runtimeVars) {
    if (runtimeVars.playerName) {
      result = result.replace(/\{\{player\.name\}\}/g, runtimeVars.playerName);
      result = result.replace(/\{\{player_name\}\}/g, runtimeVars.playerName);
    }
    if (runtimeVars.playerLevel) {
      result = result.replace(/\{\{player\.level\}\}/g, String(runtimeVars.playerLevel));
    }
    if (runtimeVars.npcName) {
      result = result.replace(/\{\{npc\.display_name\}\}/g, runtimeVars.npcName);
      result = result.replace(/\{\{npc_name\}\}/g, runtimeVars.npcName);
    }
  }
  
  return result;
}
