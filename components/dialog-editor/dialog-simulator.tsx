'use client';

import React, { useState, useCallback, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { Switch } from '@/components/ui/switch';
import {
  Gamepad2,
  Settings,
  Play,
  RotateCcw,
  Bot,
  User,
  Smile,
  Meh,
  Frown,
  AlertCircle,
  HelpCircle,
  Angry,
  type LucideIcon,
} from 'lucide-react';

import type {
  DialogTree,
  DialogNode,
  DialogAction,
  SimulatorState,
  SimulatorHistoryEntry,
  NPCTemplateUI,
  DialogCondition,
  ConditionCheck,
  Emotion,
} from '@/types/dialog';
import { interpolateText, EMOTIONS } from '@/types/dialog';

interface DialogSimulatorProps {
  dialogTree: DialogTree;
  npc: NPCTemplateUI | null;
  onClose?: () => void;
}

// Mock player state for simulation
interface MockPlayerState {
  name: string;
  level: number;
  gold: number;
  items: string[];
  quests: { id: string; status: 'available' | 'in_progress' | 'complete' }[];
  flags: Record<string, boolean | string | number>;
  reputation: Record<string, number>;
}

const DEFAULT_PLAYER_STATE: MockPlayerState = {
  name: 'Adventurer',
  level: 10,
  gold: 500,
  items: ['sword', 'potion', 'key'],
  quests: [
    { id: 'quest_001', status: 'in_progress' },
    { id: 'quest_002', status: 'available' },
  ],
  flags: {
    talked_to_guard: true,
    found_secret: false,
  },
  reputation: {
    merchants_guild: 50,
  },
};

export function DialogSimulator({ dialogTree, npc, onClose }: DialogSimulatorProps) {
  const [playerState, setPlayerState] = useState<MockPlayerState>(DEFAULT_PLAYER_STATE);
  const [history, setHistory] = useState<SimulatorHistoryEntry[]>([]);
  const [currentNodeId, setCurrentNodeId] = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [showDebug, setShowDebug] = useState(false);
  const [actionLog, setActionLog] = useState<string[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Get current node
  const currentNode = currentNodeId ? (dialogTree.nodes[currentNodeId] as DialogNode) : null;

  // Scroll to bottom when history changes
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [history]);

  // Interpolate text with variables
  const interpolate = useCallback(
    (text: string): string => {
      const variables: Record<string, string> = {
        ...dialogTree.variables,
        'player.name': playerState.name,
        'player.level': String(playerState.level),
        'player.gold': String(playerState.gold),
        'npc.display_name': npc?.display_name || 'NPC',
        'npc.title': npc?.title || '',
      };
      return interpolateText(text, variables);
    },
    [dialogTree.variables, playerState, npc]
  );

  // Check condition
  const checkCondition = useCallback(
    (condition: DialogCondition): boolean => {
      if (condition.type === 'all' || condition.type === 'and') {
        return (condition.conditions || []).every((c) => checkCondition(c));
      }
      if (condition.type === 'any' || condition.type === 'or') {
        return (condition.conditions || []).some((c) => checkCondition(c));
      }
      if (condition.type === 'not') {
        return condition.condition ? !checkCondition(condition.condition) : true;
      }
      if (condition.type === 'check') {
        return condition.check ? evaluateCheck(condition.check) : true;
      }
      return true;
    },
    [playerState]
  );

  // Evaluate a single check
  const evaluateCheck = useCallback(
    (check: ConditionCheck): boolean => {
      const numValue = typeof check.value === 'number' ? check.value : Number(check.value) || 0;
      
      switch (check.type) {
        case 'has_quest':
          return playerState.quests.some((q) => q.id === check.target);
        case 'quest_complete':
          return playerState.quests.some((q) => q.id === check.target && q.status === 'complete');
        case 'quest_in_progress':
          return playerState.quests.some((q) => q.id === check.target && q.status === 'in_progress');
        case 'has_item':
          return playerState.items.includes(check.target || '');
        case 'item_count': {
          const count = playerState.items.filter((i) => i === check.target).length;
          return evaluateOperator(count, check.operator || '>=', numValue || 1);
        }
        case 'has_gold':
          return playerState.gold >= numValue;
        case 'level_min':
          return playerState.level >= (numValue || 1);
        case 'level_max':
          return playerState.level <= (numValue || 100);
        case 'flag_set':
          return !!playerState.flags[check.target || ''];
        case 'flag_value':
          return playerState.flags[check.target || ''] === check.value;
        case 'reputation_min':
          return (playerState.reputation[check.target || ''] || 0) >= numValue;
        case 'reputation_max':
          return (playerState.reputation[check.target || ''] || 0) <= numValue;
        case 'random_chance':
          return Math.random() * 100 < (numValue || 50);
        case 'has_shop':
          return !!(npc?.shop_id || npc?.vendor_id);
        case 'has_available_quest':
          return playerState.quests.some((q) => q.status === 'available');
        default:
          return true;
      }
    },
    [playerState, npc]
  );

  // Evaluate operator comparison
  const evaluateOperator = (
    a: number,
    operator: string,
    b: number
  ): boolean => {
    switch (operator) {
      case '=':
      case '==':
        return a === b;
      case '!=':
        return a !== b;
      case '>':
        return a > b;
      case '>=':
        return a >= b;
      case '<':
        return a < b;
      case '<=':
        return a <= b;
      default:
        return a >= b;
    }
  };

  // Execute action
  const executeAction = useCallback(
    (action: DialogAction) => {
      const log = (msg: string) => setActionLog((prev) => [...prev, msg]);
      const numValue = typeof action.value === 'number' ? action.value : Number(action.value) || 0;

      switch (action.type) {
        case 'set_flag':
          setPlayerState((prev) => ({
            ...prev,
            flags: { ...prev.flags, [action.target || '']: action.value ?? true },
          }));
          log(`Set flag "${action.target}" = ${JSON.stringify(action.value ?? true)}`);
          break;

        case 'give_item':
          setPlayerState((prev) => ({
            ...prev,
            items: [...prev.items, action.target || 'item'],
          }));
          log(`Gave item: ${action.target}`);
          break;

        case 'take_item':
          setPlayerState((prev) => ({
            ...prev,
            items: prev.items.filter((i) => i !== action.target),
          }));
          log(`Took item: ${action.target}`);
          break;

        case 'give_gold':
          setPlayerState((prev) => ({
            ...prev,
            gold: prev.gold + numValue,
          }));
          log(`Gave ${numValue} gold`);
          break;

        case 'take_gold':
          setPlayerState((prev) => ({
            ...prev,
            gold: Math.max(0, prev.gold - numValue),
          }));
          log(`Took ${numValue} gold`);
          break;

        case 'modify_reputation':
        case 'add_reputation':
          setPlayerState((prev) => ({
            ...prev,
            reputation: {
              ...prev.reputation,
              [action.target || '']: (prev.reputation[action.target || ''] || 0) + numValue,
            },
          }));
          log(`Modified reputation "${action.target}" by ${numValue}`);
          break;

        case 'offer_quest':
          log(`Offered quest: ${action.target}`);
          break;

        case 'complete_quest':
          setPlayerState((prev) => ({
            ...prev,
            quests: prev.quests.map((q) =>
              q.id === action.target ? { ...q, status: 'complete' as const } : q
            ),
          }));
          log(`Completed quest: ${action.target}`);
          break;

        case 'open_shop':
          log(`Opened shop: ${npc?.shop_id || npc?.vendor_id || 'default'}`);
          // Add visual indicator in history
          setHistory((prev): SimulatorHistoryEntry[] => [
            ...prev,
            {
              type: 'system',
              text: '— Shop UI would open here. When closed, dialog continues. —',
              timestamp: Date.now(),
            },
          ]);
          break;

        // Intent-based quest actions (recommended)
        case 'accept_offered_quest':
          log('Accepted offered quest');
          setSimState((prev) => ({
            ...prev,
            quests: [
              ...prev.quests,
              { id: 'current_quest', status: 'in_progress' as const }
            ],
          }));
          setHistory((prev): SimulatorHistoryEntry[] => [
            ...prev,
            {
              type: 'system',
              text: '— Quest accepted! Added to quest log. —',
              timestamp: Date.now(),
            },
          ]);
          break;

        case 'decline_offered_quest':
          log('Declined offered quest');
          setHistory((prev): SimulatorHistoryEntry[] => [
            ...prev,
            {
              type: 'system',
              text: '— Quest declined. NPC may offer again later. —',
              timestamp: Date.now(),
            },
          ]);
          break;

        case 'complete_active_quest':
          log('Completed active quest');
          setSimState((prev) => ({
            ...prev,
            quests: prev.quests.map((q) =>
              q.status === 'in_progress' ? { ...q, status: 'complete' as const } : q
            ),
          }));
          setHistory((prev): SimulatorHistoryEntry[] => [
            ...prev,
            {
              type: 'system',
              text: '— Quest completed! Rewards granted. —',
              timestamp: Date.now(),
            },
          ]);
          break;

        case 'show_quest_progress':
          log('Showing quest progress');
          setHistory((prev): SimulatorHistoryEntry[] => [
            ...prev,
            {
              type: 'system',
              text: '— Quest objectives UI would display here. —',
              timestamp: Date.now(),
            },
          ]);
          break;

        // Specific quest actions (advanced)
        case 'offer_quest':
          log(`Offering quest: ${action.target || 'unknown'}`);
          setHistory((prev): SimulatorHistoryEntry[] => [
            ...prev,
            {
              type: 'system',
              text: `— Quest offer UI for "${action.target}" would appear. —`,
              timestamp: Date.now(),
            },
          ]);
          break;

        case 'accept_quest':
          log(`Accepted quest: ${action.target}`);
          setSimState((prev) => ({
            ...prev,
            quests: [
              ...prev.quests.filter(q => q.id !== action.target),
              { id: action.target || 'unknown', status: 'in_progress' as const }
            ],
          }));
          setHistory((prev): SimulatorHistoryEntry[] => [
            ...prev,
            {
              type: 'system',
              text: `— Quest "${action.target}" accepted and added to quest log. —`,
              timestamp: Date.now(),
            },
          ]);
          break;

        case 'close_dialog':
          log('Dialog closed');
          setIsRunning(false);
          break;

        case 'play_sound':
          log(`Playing sound: ${action.target}`);
          break;

        case 'play_emote':
          log(`Playing emote: ${action.target}`);
          break;

        case 'teleport':
          log(`Teleporting to: ${action.target}`);
          break;

        case 'spawn_enemy':
          log(`Spawning enemy: ${action.target}`);
          break;

        case 'start_combat':
          log(`Starting combat with: ${action.target}`);
          break;

        case 'heal_player':
          log(`Healing player: ${action.value || 'full'}`);
          break;

        case 'damage_player':
          log(`Damaging player: ${action.value}`);
          break;

        case 'add_buff':
          log(`Adding buff: ${action.target}`);
          break;

        case 'remove_buff':
          log(`Removing buff: ${action.target}`);
          break;

        case 'trigger_event':
          log(`Triggering event: ${action.target}`);
          break;

        case 'wait':
          log(`Waiting: ${action.value}ms`);
          break;

        default:
          log(`Action: ${action.type}`);
      }
    },
    [npc]
  );

  // Navigate to a node
  const navigateToNode = useCallback(
    (nodeId: string | null) => {
      if (!nodeId || nodeId === 'close') {
        setIsRunning(false);
        setHistory((prev): SimulatorHistoryEntry[] => [
          ...prev,
          {
            type: 'system',
            text: '— Dialog ended —',
            timestamp: Date.now(),
          },
        ]);
        return;
      }

      const node = dialogTree.nodes[nodeId] as DialogNode;
      if (!node) {
        console.error(`Node not found: ${nodeId}`);
        return;
      }

      setCurrentNodeId(nodeId);

      // Process node based on type
      switch (node.type) {
        case 'speech':
          setHistory((prev): SimulatorHistoryEntry[] => [
            ...prev,
            {
              type: 'npc',
              nodeId: node.id,
              speaker: node.speaker === 'player' ? playerState.name : npc?.display_name || 'NPC',
              text: interpolate(node.text),
              emotion: node.emotion,
              timestamp: Date.now(),
            },
          ]);
          break;

        case 'action':
          node.actions.forEach((action) => executeAction(action));
          // Auto-advance to next node
          setTimeout(() => navigateToNode(node.next), 100);
          break;

        case 'condition': {
          const result = checkCondition(node.condition);
          setActionLog((prev) => [
            ...prev,
            `Condition check: ${result ? 'PASSED' : 'FAILED'}`,
          ]);
          navigateToNode(result ? node.then : node.else);
          break;
        }

        case 'random': {
          const roll = Math.random() * 100;
          let cumulative = 0;
          let selectedGoto: string | null = null;

          for (const outcome of node.outcomes) {
            cumulative += outcome.weight;
            if (roll < cumulative) {
              selectedGoto = outcome.goto;
              break;
            }
          }

          setActionLog((prev) => [
            ...prev,
            `Random roll: ${roll.toFixed(1)}% → selected outcome`,
          ]);
          navigateToNode(selectedGoto);
          break;
        }

        case 'choice':
          // Choice nodes just display - player selects
          break;
      }
    },
    [dialogTree.nodes, npc, playerState.name, interpolate, executeAction, checkCondition]
  );

  // Start simulation
  const startSimulation = useCallback(
    (entryPoint: string = 'default') => {
      setHistory([]);
      setActionLog([]);
      setIsRunning(true);

      const startNodeId = dialogTree.entry_points[entryPoint as keyof typeof dialogTree.entry_points];
      if (startNodeId) {
        setHistory([
          {
            type: 'system',
            text: `— Starting dialog (${entryPoint}) —`,
            timestamp: Date.now(),
          },
        ]);
        navigateToNode(startNodeId);
      } else {
        setHistory([
          {
            type: 'system',
            text: `No entry point found for "${entryPoint}"`,
            timestamp: Date.now(),
          },
        ]);
      }
    },
    [dialogTree.entry_points, navigateToNode]
  );

  // Handle player choice
  const handleChoice = useCallback(
    (optionIndex: number) => {
      if (!currentNode || currentNode.type !== 'choice') return;

      const option = currentNode.options[optionIndex];
      if (!option) return;

      // Check if option is available
      if (option.show_if && !checkCondition(option.show_if)) {
        return;
      }

      // Add player response to history
      setHistory((prev): SimulatorHistoryEntry[] => [
        ...prev,
        {
          type: 'player',
          nodeId: currentNode.id,
          text: interpolate(option.text),
          timestamp: Date.now(),
        },
      ]);

      // Navigate to next node
      navigateToNode(option.goto || null);
    },
    [currentNode, checkCondition, interpolate, navigateToNode]
  );

  // Continue from speech node
  const handleContinue = useCallback(() => {
    if (!currentNode || currentNode.type !== 'speech') return;
    navigateToNode(currentNode.next);
  }, [currentNode, navigateToNode]);

  // Get visible options for choice node
  const getVisibleOptions = useCallback(() => {
    if (!currentNode || currentNode.type !== 'choice') return [];

    return currentNode.options
      .map((opt, idx) => ({ ...opt, index: idx }))
      .filter((opt) => {
        if (!opt.show_if) return true;
        return checkCondition(opt.show_if);
      });
  }, [currentNode, checkCondition]);

  // Get emotion icon component based on emotion type
  const getEmotionIcon = (emotion?: Emotion): LucideIcon => {
    switch (emotion) {
      case 'happy':
        return Smile;
      case 'angry':
        return Angry;
      case 'sad':
        return Frown;
      case 'surprised':
        return AlertCircle;
      case 'thinking':
        return HelpCircle;
      case 'fearful':
        return AlertCircle;
      case 'disgusted':
        return Frown;
      default:
        return Meh;
    }
  };

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
            <Gamepad2 className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h2 className="font-semibold">Dialog Simulator</h2>
            <p className="text-sm text-muted-foreground">
              {npc?.display_name || 'Test NPC'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="outline" size="sm">
                <Settings className="h-4 w-4 mr-1" /> Player State
              </Button>
            </SheetTrigger>
            <SheetContent>
              <SheetHeader>
                <SheetTitle>Mock Player State</SheetTitle>
                <SheetDescription>
                  Configure the simulated player state for testing conditions
                </SheetDescription>
              </SheetHeader>
              <div className="mt-4 space-y-4">
                <div>
                  <Label>Name</Label>
                  <Input
                    value={playerState.name}
                    onChange={(e) =>
                      setPlayerState((prev) => ({ ...prev, name: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <Label>Level</Label>
                  <Input
                    type="number"
                    value={playerState.level}
                    onChange={(e) =>
                      setPlayerState((prev) => ({ ...prev, level: parseInt(e.target.value) || 1 }))
                    }
                  />
                </div>
                <div>
                  <Label>Gold</Label>
                  <Input
                    type="number"
                    value={playerState.gold}
                    onChange={(e) =>
                      setPlayerState((prev) => ({ ...prev, gold: parseInt(e.target.value) || 0 }))
                    }
                  />
                </div>
                <div>
                  <Label>Items (comma-separated)</Label>
                  <Input
                    value={playerState.items.join(', ')}
                    onChange={(e) =>
                      setPlayerState((prev) => ({
                        ...prev,
                        items: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                      }))
                    }
                  />
                </div>
                <Separator />
                <div>
                  <Label className="text-sm font-medium">Flags</Label>
                  <div className="mt-2 space-y-2">
                    {Object.entries(playerState.flags).map(([key, value]) => (
                      <div key={key} className="flex items-center justify-between">
                        <span className="text-sm">{key}</span>
                        <Switch
                          checked={!!value}
                          onCheckedChange={(checked) =>
                            setPlayerState((prev) => ({
                              ...prev,
                              flags: { ...prev.flags, [key]: checked },
                            }))
                          }
                        />
                      </div>
                    ))}
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full mt-2"
                      onClick={() => {
                        const name = prompt('Flag name:');
                        if (name) {
                          setPlayerState((prev) => ({
                            ...prev,
                            flags: { ...prev.flags, [name]: true },
                          }));
                        }
                      }}
                    >
                      + Add Flag
                    </Button>
                  </div>
                </div>
              </div>
            </SheetContent>
          </Sheet>

          <div className="flex items-center gap-2">
            <Label className="text-sm">Debug</Label>
            <Switch checked={showDebug} onCheckedChange={setShowDebug} />
          </div>

          {onClose && (
            <Button variant="ghost" size="sm" onClick={onClose}>
              ✕
            </Button>
          )}
        </div>
      </div>

      {/* Start buttons */}
      {!isRunning && (
        <div className="p-4 border-b bg-muted/50">
          <p className="text-sm text-muted-foreground mb-2">Start from entry point:</p>
          <div className="flex flex-wrap gap-2">
            {Object.entries(dialogTree.entry_points)
              .filter(([_, nodeId]) => !!nodeId)
              .map(([key]) => (
                <Button
                  key={key}
                  variant="outline"
                  size="sm"
                  onClick={() => startSimulation(key)}
                >
                  <Play className="h-3 w-3 mr-1" /> {key.replace(/_/g, ' ')}
                </Button>
              ))}
          </div>
        </div>
      )}

      {/* Chat area */}
      <div className="flex-1 flex">
        <ScrollArea className="flex-1 p-4" ref={scrollRef}>
          <div className="space-y-4 max-w-2xl mx-auto">
            {history.map((entry, idx) => (
              <div key={idx} className="animate-in fade-in slide-in-from-bottom-2 duration-300">
                {entry.type === 'system' || entry.type === 'action' ? (
                  <div className="text-center text-sm text-muted-foreground py-2">
                    {entry.text}
                  </div>
                ) : entry.type === 'npc' ? (
                  <div className="flex gap-3">
                    <div className="w-10 h-10 rounded-full bg-blue-500 flex items-center justify-center text-white shrink-0">
                      {React.createElement(getEmotionIcon(entry.emotion), { className: 'h-5 w-5' })}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-medium">{entry.speaker}</span>
                        {entry.emotion && (
                          <Badge variant="outline" className="text-xs capitalize">
                            {entry.emotion}
                          </Badge>
                        )}
                      </div>
                      <div className="bg-muted rounded-lg rounded-tl-none p-3">
                        {entry.text}
                      </div>
                    </div>
                  </div>
                ) : entry.type === 'player' ? (
                  <div className="flex gap-3 justify-end">
                    <div className="flex-1 max-w-md">
                      <div className="bg-primary text-primary-foreground rounded-lg rounded-tr-none p-3 ml-auto w-fit">
                        {entry.text}
                      </div>
                    </div>
                    <div className="w-10 h-10 rounded-full bg-green-500 flex items-center justify-center text-white text-lg shrink-0">
                      👤
                    </div>
                  </div>
                ) : null}
              </div>
            ))}

            {/* Current choice options */}
            {isRunning && currentNode?.type === 'choice' && (
              <div className="space-y-2 pl-13">
                {currentNode.prompt && (
                  <p className="text-sm text-muted-foreground italic">
                    {interpolate(currentNode.prompt)}
                  </p>
                )}
                {getVisibleOptions().map((option) => (
                  <Button
                    key={option.id}
                    variant={
                      option.style === 'positive'
                        ? 'default'
                        : option.style === 'negative'
                          ? 'outline'
                          : 'secondary'
                    }
                    className="w-full justify-start text-left"
                    onClick={() => handleChoice(option.index)}
                    disabled={option.enabled_if ? !checkCondition(option.enabled_if) : false}
                  >
                    {option.text}
                  </Button>
                ))}
              </div>
            )}

            {/* Continue button for speech nodes */}
            {isRunning && currentNode?.type === 'speech' && currentNode.next && (
              <div className="flex justify-center">
                <Button onClick={handleContinue}>
                  Continue →
                </Button>
              </div>
            )}

            {/* Dialog ended */}
            {!isRunning && history.length > 0 && (
              <div className="flex justify-center pt-4">
                <Button variant="outline" onClick={() => startSimulation('default')}>
                  <RotateCcw className="h-4 w-4 mr-1" /> Restart Dialog
                </Button>
              </div>
            )}
          </div>
        </ScrollArea>

        {/* Debug panel */}
        {showDebug && (
          <div className="w-80 border-l bg-muted/30 p-4 overflow-auto">
            <h3 className="font-medium mb-2">Debug Info</h3>

            <div className="space-y-4 text-sm">
              <div>
                <Label className="text-xs text-muted-foreground">Current Node</Label>
                <pre className="bg-background rounded p-2 text-xs overflow-auto max-h-40">
                  {currentNode ? JSON.stringify(currentNode, null, 2) : 'None'}
                </pre>
              </div>

              <Separator />

              <div>
                <Label className="text-xs text-muted-foreground">Action Log</Label>
                <div className="bg-background rounded p-2 space-y-1 max-h-40 overflow-auto">
                  {actionLog.length === 0 ? (
                    <span className="text-muted-foreground">No actions yet</span>
                  ) : (
                    actionLog.map((log, idx) => (
                      <div key={idx} className="text-xs font-mono">
                        {log}
                      </div>
                    ))
                  )}
                </div>
              </div>

              <Separator />

              <div>
                <Label className="text-xs text-muted-foreground">Player State</Label>
                <pre className="bg-background rounded p-2 text-xs overflow-auto max-h-40">
                  {JSON.stringify(playerState, null, 2)}
                </pre>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
