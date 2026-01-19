/**
 * Properties Panel - Edit selected node properties
 */

'use client';

import { useState, useCallback, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import {
  Plus,
  Trash2,
  Wand2,
  Loader2,
  GripVertical,
  ChevronUp,
  ChevronDown,
  Eye,
} from 'lucide-react';
import type {
  DialogNode,
  SpeechNode,
  ChoiceNode,
  ConditionNode,
  ActionNode,
  RandomNode,
  DialogOption,
  DialogAction,
  DialogCondition,
  Speaker,
  Emotion,
  PortraitKey,
  DialogDynamicOptions,
  ActionType,
  CheckType,
  OptionStyle,
} from '@/types/dialog';
import {
  EMOTIONS,
  PORTRAIT_KEYS,
  DYNAMIC_OPTION_TYPES,
  ACTION_TYPES,
  CHECK_TYPES,
  generateOptionId,
} from '@/types/dialog';
import type { Node } from '@xyflow/react';

/** Quest info for preview */
export interface QuestPreviewInfo {
  quest_id: string;
  title: string;
  description?: string;
  accept_text?: string;
  in_progress_text?: string;
  complete_text?: string;
}

interface PropertiesPanelProps {
  node: Node | null;
  onUpdate: (nodeId: string, data: Partial<DialogNode>) => void;
  onDelete: (nodeId: string) => void;
  onNavigate?: (nodeId: string) => void;
  onGenerateText?: (nodeId: string, field: string, prompt?: string) => Promise<string>;
  isGenerating?: boolean;
  npcName?: string;
  allNodes?: Node[];
  readOnly?: boolean;
  /** Quests assigned to this NPC for action dropdowns */
  assignedQuests?: Array<{ quest_id: string; title?: string }>;
  /** Currently selected quest for variable preview */
  previewQuest?: QuestPreviewInfo | null;
}

export function PropertiesPanel({
  node,
  onUpdate,
  onDelete,
  onNavigate,
  onGenerateText,
  isGenerating,
  npcName,
  allNodes = [],
  readOnly = false,
  assignedQuests = [],
  previewQuest,
}: PropertiesPanelProps) {
  const selectedNode = node?.data as unknown as DialogNode | null;
  const allNodeIds = allNodes.map((n) => n.id);

  // Helper to interpolate variables in text for preview
  const interpolateText = useCallback((text: string): string => {
    if (!text) return text;
    let result = text;
    
    // NPC variables
    if (npcName) {
      result = result.replace(/\{\{npc\.display_name\}\}/g, npcName);
      result = result.replace(/\{\{npc_name\}\}/g, npcName);
    }
    
    // Quest variables (from preview quest)
    if (previewQuest) {
      result = result.replace(/\{\{quest\.title\}\}/g, previewQuest.title || '');
      result = result.replace(/\{\{quest\.description\}\}/g, previewQuest.description || '');
      result = result.replace(/\{\{quest\.accept_text\}\}/g, previewQuest.accept_text || '');
      result = result.replace(/\{\{quest\.in_progress_text\}\}/g, previewQuest.in_progress_text || '');
      result = result.replace(/\{\{quest\.complete_text\}\}/g, previewQuest.complete_text || '');
    }
    
    // Player variables (placeholder)
    result = result.replace(/\{\{player\.name\}\}/g, '[Player Name]');
    result = result.replace(/\{\{player_name\}\}/g, '[Player Name]');
    
    return result;
  }, [npcName, previewQuest]);

  // Check if text has variables
  const hasVariables = useCallback((text: string): boolean => {
    return /\{\{[^}]+\}\}/.test(text);
  }, []);

  if (!selectedNode) {
    return (
      <Card className="h-full">
        <CardContent className="flex items-center justify-center h-full">
          <p className="text-muted-foreground text-sm text-center">
            Select a node to edit its properties
          </p>
        </CardContent>
      </Card>
    );
  }

  const handleUpdate = (updatedNode: DialogNode) => {
    if (node) {
      onUpdate(node.id, updatedNode);
    }
  };

  const handleDelete = () => {
    if (node) {
      onDelete(node.id);
    }
  };

  return (
    <Card className="h-full flex flex-col">
      <CardHeader className="py-3 px-4 flex-shrink-0">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            Node Properties
            <Badge variant="outline" className="text-xs">
              {selectedNode.type}
            </Badge>
          </CardTitle>
          {!readOnly && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleDelete}
              className="h-6 w-6 p-0 text-destructive hover:text-destructive"
            >
              <Trash2 className="h-3 w-3" />
            </Button>
          )}
        </div>
      </CardHeader>
      <Separator />
      <ScrollArea className="flex-1">
        <CardContent className="p-4">
          <div className="space-y-4">
            {/* Node ID (read-only) */}
            <div className="space-y-2">
              <Label className="text-xs">Node ID</Label>
              <Input
                value={selectedNode.id}
                disabled
                className="font-mono text-xs"
              />
            </div>

            {/* Type-specific properties */}
            {selectedNode.type === 'speech' && (
              <SpeechNodeProperties
                node={selectedNode as SpeechNode}
                onUpdate={handleUpdate}
                onGenerateText={onGenerateText}
                isGenerating={isGenerating}
                npcName={npcName}
                allNodeIds={allNodeIds}
                interpolateText={interpolateText}
                hasVariables={hasVariables}
                previewQuest={previewQuest}
              />
            )}

            {selectedNode.type === 'choice' && (
              <ChoiceNodeProperties
                node={selectedNode as ChoiceNode}
                onUpdate={handleUpdate}
                allNodeIds={allNodeIds}
              />
            )}

            {selectedNode.type === 'condition' && (
              <ConditionNodeProperties
                node={selectedNode as ConditionNode}
                onUpdate={handleUpdate}
                allNodeIds={allNodeIds}
                assignedQuests={assignedQuests}
              />
            )}

            {selectedNode.type === 'action' && (
              <ActionNodeProperties
                node={selectedNode as ActionNode}
                onUpdate={handleUpdate}
                allNodeIds={allNodeIds}
                assignedQuests={assignedQuests}
              />
            )}

            {selectedNode.type === 'random' && (
              <RandomNodeProperties
                node={selectedNode as RandomNode}
                onUpdate={handleUpdate}
                allNodeIds={allNodeIds}
              />
            )}
          </div>
        </CardContent>
      </ScrollArea>
    </Card>
  );
}

// Speech Node Properties
function SpeechNodeProperties({
  node,
  onUpdate,
  onGenerateText,
  isGenerating,
  npcName,
  allNodeIds,
  interpolateText,
  hasVariables,
  previewQuest,
}: {
  node: SpeechNode;
  onUpdate: (node: DialogNode) => void;
  onGenerateText?: (nodeId: string, field: string, prompt?: string) => Promise<string>;
  isGenerating?: boolean;
  npcName?: string;
  allNodeIds: string[];
  interpolateText?: (text: string) => string;
  hasVariables?: (text: string) => boolean;
  previewQuest?: QuestPreviewInfo | null;
}) {
  const [aiPrompt, setAiPrompt] = useState('');
  
  const handleChange = <K extends keyof SpeechNode>(key: K, value: SpeechNode[K]) => {
    onUpdate({ ...node, [key]: value });
  };

  const handleGenerate = async () => {
    if (onGenerateText && aiPrompt.trim()) {
      const text = await onGenerateText(node.id, 'text', aiPrompt.trim());
      if (text) {
        handleChange('text', text);
      }
    }
  };

  const textHasVars = hasVariables?.(node.text || '') || false;
  const interpolatedText = interpolateText?.(node.text || '') || node.text;

  return (
    <>
      {/* Speaker */}
      <div className="space-y-2">
        <Label className="text-xs">Speaker</Label>
        <Select
          value={node.speaker}
          onValueChange={(v) => handleChange('speaker', v as Speaker)}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="npc">NPC {npcName && `(${npcName})`}</SelectItem>
            <SelectItem value="player">Player</SelectItem>
            <SelectItem value="narrator">Narrator</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Emotion */}
      <div className="space-y-2">
        <Label className="text-xs">Emotion</Label>
        <Select
          value={node.emotion || 'neutral'}
          onValueChange={(v) => handleChange('emotion', v as Emotion)}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {EMOTIONS.map((e) => (
              <SelectItem key={e.value} value={e.value}>
                {e.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Portrait Key */}
      <div className="space-y-2">
        <Label className="text-xs">Portrait Key</Label>
        <Select
          value={node.portrait_key || '_none_'}
          onValueChange={(v) => handleChange('portrait_key', v === '_none_' ? undefined : (v as PortraitKey))}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="_none_">None</SelectItem>
            {PORTRAIT_KEYS.map((key) => (
              <SelectItem key={key.value} value={key.value}>
                {key.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Text */}
      <div className="space-y-2">
        <Label className="text-xs">Dialog Text</Label>
        <Textarea
          value={node.text || ''}
          onChange={(e) => handleChange('text', e.target.value)}
          placeholder="Enter dialog text or use {{quest.description}}..."
          rows={4}
        />
        <p className="text-xs text-muted-foreground">
          Use {'{{quest.title}}'}, {'{{quest.description}}'}, {'{{quest.accept_text}}'}, etc.
        </p>
        
        {/* Variable Preview */}
        {textHasVars && (
          <div className="p-2 bg-blue-50 border border-blue-200 rounded text-xs space-y-1">
            <div className="flex items-center gap-1 text-blue-700 font-medium">
              <Eye className="h-3 w-3" />
              Preview {previewQuest ? `(${previewQuest.title})` : ''}
            </div>
            <p className="text-blue-900">{interpolatedText}</p>
          </div>
        )}
      </div>

      {/* AI Generation */}
      {onGenerateText && (
        <div className="space-y-2 p-3 bg-muted/50 rounded-md">
          <Label className="text-xs flex items-center gap-1">
            <Wand2 className="h-3 w-3" />
            AI Generate
          </Label>
          <Input
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            placeholder="e.g., Greet the player warmly..."
            className="text-sm"
          />
          <div className="flex gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={handleGenerate}
              disabled={isGenerating || !aiPrompt.trim()}
              className="flex-1"
            >
              {isGenerating ? (
                <Loader2 className="h-3 w-3 animate-spin mr-1" />
              ) : (
                <Wand2 className="h-3 w-3 mr-1" />
              )}
              Generate
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Describe what the NPC should say. Uses personality traits & speech style.
          </p>
        </div>
      )}

      {/* Next Node */}
      <div className="space-y-2">
        <Label className="text-xs">Next Node</Label>
        <Select
          value={node.next || '_none_'}
          onValueChange={(v) => handleChange('next', v === '_none_' ? null : v)}
        >
          <SelectTrigger>
            <SelectValue placeholder="Select next node..." />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="_none_">(End / No connection)</SelectItem>
            {allNodeIds
              .filter((id) => id !== node.id)
              .map((id) => (
                <SelectItem key={id} value={id}>
                  {id}
                </SelectItem>
              ))}
          </SelectContent>
        </Select>
      </div>
    </>
  );
}

// Choice Node Properties
function ChoiceNodeProperties({
  node,
  onUpdate,
  allNodeIds,
}: {
  node: ChoiceNode;
  onUpdate: (node: DialogNode) => void;
  allNodeIds: string[];
}) {
  const handleChange = <K extends keyof ChoiceNode>(key: K, value: ChoiceNode[K]) => {
    onUpdate({ ...node, [key]: value });
  };

  const updateOption = (index: number, updates: Partial<DialogOption>) => {
    const newOptions = [...(node.options || [])];
    newOptions[index] = { ...newOptions[index], ...updates };
    handleChange('options', newOptions);
  };

  const addOption = () => {
    const newOption: DialogOption = {
      id: generateOptionId(),
      text: 'New option',
      style: 'normal',
    };
    handleChange('options', [...(node.options || []), newOption]);
  };

  const removeOption = (index: number) => {
    const newOptions = [...(node.options || [])];
    newOptions.splice(index, 1);
    handleChange('options', newOptions);
  };

  const moveOption = (index: number, direction: 'up' | 'down') => {
    const newOptions = [...(node.options || [])];
    const newIndex = direction === 'up' ? index - 1 : index + 1;
    if (newIndex < 0 || newIndex >= newOptions.length) return;
    [newOptions[index], newOptions[newIndex]] = [newOptions[newIndex], newOptions[index]];
    handleChange('options', newOptions);
  };

  return (
    <>
      {/* Prompt */}
      <div className="space-y-2">
        <Label className="text-xs">Prompt (optional)</Label>
        <Input
          value={node.prompt || ''}
          onChange={(e) => handleChange('prompt', e.target.value)}
          placeholder="Text shown above choices..."
        />
      </div>

      {/* Dynamic Options */}
      <div className="space-y-2">
        <Label className="text-xs">Dynamic Options</Label>
        <Select
          value={node.dynamic_options || '_none_'}
          onValueChange={(v) => handleChange('dynamic_options', v === '_none_' ? undefined : (v as DialogDynamicOptions))}
        >
          <SelectTrigger>
            <SelectValue placeholder="No dynamic options" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="_none_">None (manual options)</SelectItem>
            {DYNAMIC_OPTION_TYPES.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {node.dynamic_options && (
          <p className="text-xs text-muted-foreground">
            Dynamic options populate from quests at runtime. Configure targets below.
          </p>
        )}
      </div>

      {/* Dynamic Option Targets */}
      {node.dynamic_options && (
        <div className="space-y-2">
          <div className="space-y-1">
            <Label className="text-xs">Option Go To</Label>
            <Select
              value={node.option_goto || '_none_'}
              onValueChange={(v) => handleChange('option_goto', v === '_none_' ? null : v)}
            >
              <SelectTrigger className="h-8">
                <SelectValue placeholder="Select target..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="_none_">(None)</SelectItem>
                {allNodeIds
                  .filter((id) => id !== node.id)
                  .map((id) => (
                    <SelectItem key={id} value={id}>
                      {id}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label className="text-xs">Fallback Go To</Label>
            <Select
              value={node.fallback_goto || '_none_'}
              onValueChange={(v) => handleChange('fallback_goto', v === '_none_' ? null : v)}
            >
              <SelectTrigger className="h-8">
                <SelectValue placeholder="Select target..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="_none_">(None)</SelectItem>
                {allNodeIds
                  .filter((id) => id !== node.id)
                  .map((id) => (
                    <SelectItem key={id} value={id}>
                      {id}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      )}

      {/* Options */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label className="text-xs">Options</Label>
          <Button variant="outline" size="sm" onClick={addOption} className="h-6 text-xs">
            <Plus className="h-3 w-3 mr-1" />
            Add Option
          </Button>
        </div>

        <Accordion type="multiple" className="space-y-2">
          {(node.options || []).map((option, idx) => (
            <AccordionItem key={option.id} value={option.id} className="border rounded-lg px-3">
              <AccordionTrigger className="py-2 text-sm hover:no-underline">
                <div className="flex items-center gap-2 flex-1 mr-2">
                  <span className="text-xs text-muted-foreground">#{idx + 1}</span>
                  <span className="truncate">{option.text || 'Untitled option'}</span>
                </div>
              </AccordionTrigger>
              <AccordionContent className="pb-3 space-y-3">
                {/* Option Text */}
                <div className="space-y-1">
                  <Label className="text-xs">Text</Label>
                  <Input
                    value={option.text}
                    onChange={(e) => updateOption(idx, { text: e.target.value })}
                    placeholder="Option text..."
                  />
                </div>

                {/* Style */}
                <div className="space-y-1">
                  <Label className="text-xs">Style</Label>
                  <Select
                    value={option.style || 'normal'}
                    onValueChange={(v) => updateOption(idx, { style: v as OptionStyle })}
                  >
                    <SelectTrigger className="h-8">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="normal">Normal</SelectItem>
                      <SelectItem value="positive">Positive (Accept)</SelectItem>
                      <SelectItem value="negative">Negative (Decline)</SelectItem>
                      <SelectItem value="special">Special (Unique)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Quest Id */}
                <div className="space-y-1">
                  <Label className="text-xs">Quest Id (optional)</Label>
                  <Input
                    value={option.quest_id || ''}
                    onChange={(e) => updateOption(idx, { quest_id: e.target.value || undefined })}
                    placeholder="quest_id"
                  />
                </div>

                {/* Go To */}
                <div className="space-y-1">
                  <Label className="text-xs">Go To Node</Label>
                  <Select
                    value={option.goto || '_none_'}
                    onValueChange={(v) => updateOption(idx, { goto: v === '_none_' ? undefined : v })}
                  >
                    <SelectTrigger className="h-8">
                      <SelectValue placeholder="Select target..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="_none_">(None / Use actions)</SelectItem>
                      {allNodeIds
                        .filter((id) => id !== node.id)
                        .map((id) => (
                          <SelectItem key={id} value={id}>
                            {id}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Tooltip */}
                <div className="space-y-1">
                  <Label className="text-xs">Tooltip (optional)</Label>
                  <Input
                    value={option.tooltip || ''}
                    onChange={(e) => updateOption(idx, { tooltip: e.target.value })}
                    placeholder="Hover tooltip..."
                  />
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 pt-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => moveOption(idx, 'up')}
                    disabled={idx === 0}
                    className="h-7"
                  >
                    <ChevronUp className="h-3 w-3" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => moveOption(idx, 'down')}
                    disabled={idx === (node.options?.length || 0) - 1}
                    className="h-7"
                  >
                    <ChevronDown className="h-3 w-3" />
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => removeOption(idx)}
                    className="h-7 ml-auto"
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </>
  );
}

// Condition Node Properties
function ConditionNodeProperties({
  node,
  onUpdate,
  allNodeIds,
  assignedQuests = [],
}: {
  node: ConditionNode;
  onUpdate: (node: DialogNode) => void;
  allNodeIds: string[];
  assignedQuests?: Array<{ quest_id: string; title?: string }>;
}) {
  const handleChange = <K extends keyof ConditionNode>(key: K, value: ConditionNode[K]) => {
    onUpdate({ ...node, [key]: value });
  };

  const checkType = node.condition?.check?.type || 'has_shop';
  const checkConfig = CHECK_TYPES.find((c) => c.value === checkType);

  const updateCondition = (updates: Partial<DialogCondition['check']>) => {
    handleChange('condition', {
      type: 'check',
      check: {
        ...(node.condition?.check || { type: 'has_shop' }),
        ...updates,
      },
    });
  };

  return (
    <>
      {/* Condition Type */}
      <div className="space-y-2">
        <Label className="text-xs">Condition Type</Label>
        <Select
          value={checkType}
          onValueChange={(v) => updateCondition({ type: v as CheckType })}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {CHECK_TYPES.map((c) => (
              <SelectItem key={c.value} value={c.value}>
                {c.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {checkConfig && (
          <p className="text-xs text-muted-foreground">{checkConfig.description}</p>
        )}
      </div>

      {/* Target (if applicable) */}
      {checkConfig?.hasTarget && (
        <div className="space-y-2">
          <Label className="text-xs">{checkConfig.targetLabel || 'Target'}</Label>
          {/* Show quest dropdown for quest-related conditions */}
          {['has_quest', 'quest_complete', 'quest_in_progress', 'quest_ready_turnin'].includes(checkType) ? (
            <Select
              value={String(node.condition?.check?.target || '')}
              onValueChange={(v) => updateCondition({ target: v })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select quest..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="{{quest_id}}">
                  Current Quest (dynamic)
                </SelectItem>
                {assignedQuests.length > 0 ? (
                  assignedQuests.map((q) => (
                    <SelectItem key={q.quest_id} value={q.quest_id || `quest_${q.quest_id}`}>
                      {q.title || q.quest_id}
                    </SelectItem>
                  ))
                ) : (
                  <SelectItem value="_no_quests_" disabled>
                    No quests assigned to NPC
                  </SelectItem>
                )}
              </SelectContent>
            </Select>
          ) : (
            <Input
              value={String(node.condition?.check?.target || '')}
              onChange={(e) => updateCondition({ target: e.target.value })}
              placeholder={`Enter ${checkConfig.targetLabel?.toLowerCase()}...`}
            />
          )}
        </div>
      )}

      {/* Value (if applicable) */}
      {checkConfig?.hasValue && (
        <div className="space-y-2">
          <Label className="text-xs">{checkConfig.valueLabel || 'Value'}</Label>
          <Input
            type={typeof node.condition?.check?.value === 'number' ? 'number' : 'text'}
            value={String(node.condition?.check?.value || '')}
            onChange={(e) =>
              updateCondition({
                value: e.target.type === 'number' ? Number(e.target.value) : e.target.value,
              })
            }
            placeholder={`Enter ${checkConfig.valueLabel?.toLowerCase()}...`}
          />
        </div>
      )}

      <Separator />

      {/* Then Node */}
      <div className="space-y-2">
        <Label className="text-xs text-green-600">✓ Then (if true)</Label>
        <Select
          value={node.then || '_none_'}
          onValueChange={(v) => handleChange('then', v === '_none_' ? null : v)}
        >
          <SelectTrigger>
            <SelectValue placeholder="Select node..." />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="_none_">(None)</SelectItem>
            {allNodeIds
              .filter((id) => id !== node.id)
              .map((id) => (
                <SelectItem key={id} value={id}>
                  {id}
                </SelectItem>
              ))}
          </SelectContent>
        </Select>
      </div>

      {/* Else Node */}
      <div className="space-y-2">
        <Label className="text-xs text-red-600">✗ Else (if false)</Label>
        <Select
          value={node.else || '_none_'}
          onValueChange={(v) => handleChange('else', v === '_none_' ? null : v)}
        >
          <SelectTrigger>
            <SelectValue placeholder="Select node..." />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="_none_">(None)</SelectItem>
            {allNodeIds
              .filter((id) => id !== node.id)
              .map((id) => (
                <SelectItem key={id} value={id}>
                  {id}
                </SelectItem>
              ))}
          </SelectContent>
        </Select>
      </div>
    </>
  );
}

// Action Node Properties
function ActionNodeProperties({
  node,
  onUpdate,
  allNodeIds,
  assignedQuests = [],
}: {
  node: ActionNode;
  onUpdate: (node: DialogNode) => void;
  allNodeIds: string[];
  assignedQuests?: Array<{ quest_id: string; title?: string }>;
}) {
  const handleChange = <K extends keyof ActionNode>(key: K, value: ActionNode[K]) => {
    onUpdate({ ...node, [key]: value });
  };

  const updateAction = (index: number, updates: Partial<DialogAction>) => {
    const newActions = [...(node.actions || [])];
    newActions[index] = { ...newActions[index], ...updates };
    handleChange('actions', newActions);
  };

  const addAction = () => {
    const newAction: DialogAction = { type: 'close_dialog' };
    handleChange('actions', [...(node.actions || []), newAction]);
  };

  const removeAction = (index: number) => {
    const newActions = [...(node.actions || [])];
    newActions.splice(index, 1);
    handleChange('actions', newActions);
  };

  return (
    <>
      {/* Actions */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label className="text-xs">Actions</Label>
          <Button variant="outline" size="sm" onClick={addAction} className="h-6 text-xs">
            <Plus className="h-3 w-3 mr-1" />
            Add Action
          </Button>
        </div>

        <div className="space-y-3">
          {(node.actions || []).map((action, idx) => {
            const actionConfig = ACTION_TYPES.find((a) => a.value === action.type);
            return (
              <div key={idx} className="p-3 border rounded-lg space-y-2 bg-muted/30">
                <div className="flex items-center justify-between">
                  <Badge variant="outline" className="text-xs">
                    #{idx + 1}
                  </Badge>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => removeAction(idx)}
                    className="h-6 text-destructive"
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>

                {/* Action Type - Grouped by category */}
                <Select
                  value={action.type}
                  onValueChange={(v) => updateAction(idx, { type: v as ActionType })}
                >
                  <SelectTrigger className="h-8">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="_category_dialog" disabled className="text-xs font-semibold text-muted-foreground">
                      — Dialog —
                    </SelectItem>
                    {ACTION_TYPES.filter(a => a.category === 'dialog').map((a) => (
                      <SelectItem key={a.value} value={a.value}>
                        {a.label}
                      </SelectItem>
                    ))}
                    <SelectItem value="_category_quest" disabled className="text-xs font-semibold text-muted-foreground">
                      — Shop & Quest —
                    </SelectItem>
                    {ACTION_TYPES.filter(a => a.category === 'quest').map((a) => (
                      <SelectItem key={a.value} value={a.value}>
                        {a.label}
                      </SelectItem>
                    ))}
                    <SelectItem value="_category_inventory" disabled className="text-xs font-semibold text-muted-foreground">
                      — Inventory —
                    </SelectItem>
                    {ACTION_TYPES.filter(a => a.category === 'inventory').map((a) => (
                      <SelectItem key={a.value} value={a.value}>
                        {a.label}
                      </SelectItem>
                    ))}
                    <SelectItem value="_category_player" disabled className="text-xs font-semibold text-muted-foreground">
                      — Player —
                    </SelectItem>
                    {ACTION_TYPES.filter(a => a.category === 'player').map((a) => (
                      <SelectItem key={a.value} value={a.value}>
                        {a.label}
                      </SelectItem>
                    ))}
                    <SelectItem value="_category_world" disabled className="text-xs font-semibold text-muted-foreground">
                      — World —
                    </SelectItem>
                    {ACTION_TYPES.filter(a => a.category === 'world').map((a) => (
                      <SelectItem key={a.value} value={a.value}>
                        {a.label}
                      </SelectItem>
                    ))}
                    <SelectItem value="_category_effects" disabled className="text-xs font-semibold text-muted-foreground">
                      — Effects —
                    </SelectItem>
                    {ACTION_TYPES.filter(a => a.category === 'effects').map((a) => (
                      <SelectItem key={a.value} value={a.value}>
                        {a.label}
                      </SelectItem>
                    ))}
                    <SelectItem value="_category_advanced" disabled className="text-xs font-semibold text-muted-foreground">
                      — Advanced Quest (specific ID) —
                    </SelectItem>
                    {ACTION_TYPES.filter(a => a.category === 'quest_advanced').map((a) => (
                      <SelectItem key={a.value} value={a.value}>
                        {a.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                
                {/* Show description */}
                {actionConfig && (
                  <p className="text-xs text-muted-foreground">{actionConfig.description}</p>
                )}

                {/* Target - Quest selector for quest actions */}
                {actionConfig?.hasTarget && (
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">
                      {actionConfig.targetLabel || 'Target'}
                    </Label>
                    {/* Show quest dropdown for quest-related actions */}
                    {['offer_quest', 'accept_quest', 'complete_quest', 'abandon_quest'].includes(action.type) ? (
                      <div className="space-y-2">
                        <Select
                          value={action.target || ''}
                          onValueChange={(v) => updateAction(idx, { target: v })}
                        >
                          <SelectTrigger className="h-8">
                            <SelectValue placeholder="Select quest..." />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="{{quest_id}}">
                              Current Quest (dynamic)
                            </SelectItem>
                            {assignedQuests.length > 0 ? (
                              assignedQuests.map((q) => (
                                <SelectItem key={q.quest_id} value={q.quest_id || `quest_${q.quest_id}`}>
                                  {q.title || q.quest_id}
                                </SelectItem>
                              ))
                            ) : (
                              <SelectItem value="_no_quests_" disabled>
                                No quests assigned to NPC
                              </SelectItem>
                            )}
                          </SelectContent>
                        </Select>
                        <p className="text-xs text-muted-foreground">
                          Use "Current Quest" for dynamic routing, or select a specific quest.
                        </p>
                      </div>
                    ) : (
                      <Input
                        value={String(action.target || '')}
                        onChange={(e) => updateAction(idx, { target: e.target.value })}
                        placeholder={actionConfig.targetLabel || 'Target'}
                        className="h-8"
                      />
                    )}
                  </div>
                )}

                {/* Value (if applicable) */}
                {actionConfig?.hasValue && (
                  <Input
                    type="number"
                    value={String(action.value || '')}
                    onChange={(e) => updateAction(idx, { value: Number(e.target.value) })}
                    placeholder={actionConfig.valueLabel || 'Value'}
                    className="h-8"
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>

      <Separator />

      {/* Next Node */}
      <div className="space-y-2">
        <Label className="text-xs">Next Node</Label>
        <Select
          value={node.next || '_none_'}
          onValueChange={(v) => handleChange('next', v === '_none_' ? null : v)}
        >
          <SelectTrigger>
            <SelectValue placeholder="Select next node..." />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="_none_">(End / No connection)</SelectItem>
            {allNodeIds
              .filter((id) => id !== node.id)
              .map((id) => (
                <SelectItem key={id} value={id}>
                  {id}
                </SelectItem>
              ))}
          </SelectContent>
        </Select>
      </div>
    </>
  );
}

// Random Node Properties
function RandomNodeProperties({
  node,
  onUpdate,
  allNodeIds,
}: {
  node: RandomNode;
  onUpdate: (node: DialogNode) => void;
  allNodeIds: string[];
}) {
  const handleChange = <K extends keyof RandomNode>(key: K, value: RandomNode[K]) => {
    onUpdate({ ...node, [key]: value });
  };

  const updateOutcome = (index: number, updates: Partial<{ weight: number; goto: string }>) => {
    const newOutcomes = [...(node.outcomes || [])];
    newOutcomes[index] = { ...newOutcomes[index], ...updates };
    handleChange('outcomes', newOutcomes);
  };

  const addOutcome = () => {
    handleChange('outcomes', [...(node.outcomes || []), { weight: 50, goto: '' }]);
  };

  const removeOutcome = (index: number) => {
    const newOutcomes = [...(node.outcomes || [])];
    newOutcomes.splice(index, 1);
    handleChange('outcomes', newOutcomes);
  };

  const totalWeight = (node.outcomes || []).reduce((sum, o) => sum + o.weight, 0);

  return (
    <>
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label className="text-xs">Random Outcomes</Label>
          <Button variant="outline" size="sm" onClick={addOutcome} className="h-6 text-xs">
            <Plus className="h-3 w-3 mr-1" />
            Add Outcome
          </Button>
        </div>

        <div className="space-y-2">
          {(node.outcomes || []).map((outcome, idx) => {
            const percent = totalWeight > 0 ? Math.round((outcome.weight / totalWeight) * 100) : 0;
            return (
              <div key={idx} className="p-3 border rounded-lg space-y-2 bg-muted/30">
                <div className="flex items-center justify-between">
                  <Badge variant="outline" className="text-xs">
                    {percent}% chance
                  </Badge>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => removeOutcome(idx)}
                    className="h-6 text-destructive"
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label className="text-xs">Weight</Label>
                    <Input
                      type="number"
                      value={outcome.weight}
                      onChange={(e) => updateOutcome(idx, { weight: Number(e.target.value) || 0 })}
                      min={0}
                      className="h-8"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Go To</Label>
                    <Select
                      value={outcome.goto || '_none_'}
                      onValueChange={(v) => updateOutcome(idx, { goto: v === '_none_' ? '' : v })}
                    >
                      <SelectTrigger className="h-8">
                        <SelectValue placeholder="Select..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="_none_">(None)</SelectItem>
                        {allNodeIds
                          .filter((id) => id !== node.id)
                          .map((id) => (
                            <SelectItem key={id} value={id}>
                              {id}
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {totalWeight > 0 && (
          <p className="text-xs text-muted-foreground">
            Total weight: {totalWeight}
          </p>
        )}
      </div>
    </>
  );
}
