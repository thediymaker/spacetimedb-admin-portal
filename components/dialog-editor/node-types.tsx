/**
 * Custom React Flow Node Components for Dialog Editor
 */

'use client';

import { memo, useState } from 'react';
import { Handle, Position, NodeProps } from '@xyflow/react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  MessageSquare,
  GitBranch,
  Zap,
  Shuffle,
  Play,
  User,
  Bot,
  BookOpen,
  Trash2,
  ChevronDown,
  ChevronUp,
  Smile,
  Meh,
  Frown,
  AlertCircle,
  HelpCircle,
  Angry,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type {
  DialogNode,
  SpeechNode,
  ChoiceNode,
  ConditionNode,
  ActionNode,
  RandomNode,
  DialogNodeData,
  Emotion,
} from '@/types/dialog';

// Emotion icon mapping
const EMOTION_ICONS: Record<Emotion, LucideIcon> = {
  neutral: Meh,
  happy: Smile,
  angry: Angry,
  sad: Frown,
  surprised: AlertCircle,
  thinking: HelpCircle,
  fearful: AlertCircle,
  disgusted: Frown,
};

// Base node wrapper with common styling
function NodeWrapper({
  children,
  selected,
  isEntryPoint,
  entryPointType,
  color,
  icon: Icon,
  label,
  onDelete,
}: {
  children: React.ReactNode;
  selected: boolean;
  isEntryPoint?: boolean;
  entryPointType?: string;
  color: string;
  icon: React.ElementType;
  label: string;
  onDelete?: () => void;
}) {
  return (
    <Card
      className={cn(
        'min-w-[200px] max-w-[300px] shadow-md transition-all',
        selected && 'ring-2 ring-primary ring-offset-2',
        isEntryPoint && 'ring-2 ring-green-500'
      )}
    >
      <div
        className={cn(
          'flex items-center justify-between px-3 py-2 rounded-t-lg text-white text-sm font-medium',
          color
        )}
      >
        <div className="flex items-center gap-2">
          <Icon className="h-4 w-4" />
          <span>{label}</span>
        </div>
        {isEntryPoint && (
          <Badge variant="outline" className="bg-white/20 text-white border-white/30 text-xs">
            {entryPointType || 'Entry'}
          </Badge>
        )}
        {onDelete && !isEntryPoint && (
          <Button
            variant="ghost"
            size="icon"
            className="h-5 w-5 hover:bg-white/20 text-white"
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
          >
            <Trash2 className="h-3 w-3" />
          </Button>
        )}
      </div>
      <CardContent className="p-3">{children}</CardContent>
    </Card>
  );
}

// Speech Node Component
export const SpeechNodeComponent = memo(function SpeechNodeComponent({
  data,
  selected,
}: NodeProps) {
  // Data is the node itself (spread directly in dialog-editor)
  const node = data as unknown as SpeechNode;
  const speaker = node?.speaker || 'npc';
  const SpeakerIcon = speaker === 'npc' ? Bot : speaker === 'player' ? User : BookOpen;
  const speakerLabel = speaker === 'npc' ? 'NPC' : speaker === 'player' ? 'Player' : 'Narrator';

  return (
    <>
      <Handle type="target" position={Position.Top} className="!bg-blue-500 !w-3 !h-3" />
      <NodeWrapper
        selected={selected}
        color="bg-blue-600"
        icon={MessageSquare}
        label="Speech"
      >
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <SpeakerIcon className="h-3 w-3" />
            <span>{speakerLabel}</span>
            {node?.emotion && (
              <span className="ml-auto">
                {(() => {
                  const EmotionIcon = EMOTION_ICONS[node.emotion];
                  return <EmotionIcon className="h-3.5 w-3.5" />;
                })()}
              </span>
            )}
          </div>
          <p className="text-sm line-clamp-3">{node?.text || 'No text...'}</p>
        </div>
      </NodeWrapper>
      <Handle type="source" position={Position.Bottom} id="next" className="!bg-blue-500 !w-3 !h-3" />
    </>
  );
});

// Choice Node Component
export const ChoiceNodeComponent = memo(function ChoiceNodeComponent({
  data,
  selected,
}: NodeProps) {
  const node = data as unknown as ChoiceNode;
  const [expanded, setExpanded] = useState(true);
  const options = node?.options || [];
  const dynamicOptions = node?.dynamic_options;
  const hasDynamicTargets = !!dynamicOptions;

  return (
    <>
      <Handle type="target" position={Position.Top} className="!bg-purple-500 !w-3 !h-3" />
      <NodeWrapper
        selected={selected}
        color="bg-purple-600"
        icon={GitBranch}
        label="Choice"
      >
        <div className="space-y-2">
          {dynamicOptions && (
            <Badge variant="outline" className="text-xs w-fit">
              Dynamic: {dynamicOptions === 'available_quests' ? 'Available Quests' : 'Turn-in Quests'}
            </Badge>
          )}
          {node?.prompt && (
            <p className="text-xs text-muted-foreground italic">{node.prompt}</p>
          )}
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-between h-6 text-xs"
            onClick={() => setExpanded(!expanded)}
          >
            <span>{options.length} options</span>
            {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          </Button>
          {expanded && options.length > 0 && (
            <div className="space-y-1">
              {options.slice(0, 4).map((opt, idx) => (
                <div
                  key={opt.id}
                  className={cn(
                    'text-xs p-1.5 rounded border',
                    opt.style === 'positive' && 'bg-green-500/10 border-green-500/30',
                    opt.style === 'negative' && 'bg-red-500/10 border-red-500/30',
                    opt.style === 'special' && 'bg-yellow-500/10 border-yellow-500/30',
                    (!opt.style || opt.style === 'normal') && 'bg-muted/50 border-border'
                  )}
                >
                  <span className="line-clamp-1">{opt.text || `Option ${idx + 1}`}</span>
                </div>
              ))}
              {options.length > 4 && (
                <p className="text-xs text-muted-foreground text-center">
                  +{options.length - 4} more...
                </p>
              )}
            </div>
          )}
        </div>
      </NodeWrapper>
      {hasDynamicTargets && (
        <>
          <Handle
            type="source"
            position={Position.Bottom}
            id="dynamic_option"
            className="!bg-purple-500 !w-3 !h-3"
            style={{ left: '30%' }}
          />
          <Handle
            type="source"
            position={Position.Bottom}
            id="fallback"
            className="!bg-purple-500 !w-3 !h-3"
            style={{ left: '70%' }}
          />
        </>
      )}
      {options.map((opt, idx) => (
        <Handle
          key={opt.id}
          type="source"
          position={Position.Bottom}
          id={`option_${idx}`}
          className="!bg-purple-500 !w-3 !h-3"
          style={{
            left: `${((idx + 1) / (options.length + 1)) * 100}%`,
          }}
        />
      ))}
    </>
  );
});

// Condition Node Component
export const ConditionNodeComponent = memo(function ConditionNodeComponent({
  data,
  selected,
}: NodeProps) {
  const node = data as unknown as ConditionNode;
  
  const getConditionLabel = () => {
    if (!node?.condition) return 'No condition';
    if (node.condition.type === 'check' && node.condition.check) {
      const check = node.condition.check;
      if (check.target && check.value) {
        return `${check.type}: ${check.target} ${check.operator || ''} ${check.value}`;
      }
      if (check.target) {
        return `${check.type}: ${check.target}`;
      }
      if (check.value) {
        return `${check.type}: ${check.value}`;
      }
      return check.type;
    }
    return node.condition.type.toUpperCase();
  };

  return (
    <>
      <Handle type="target" position={Position.Top} className="!bg-amber-500 !w-3 !h-3" />
      <NodeWrapper
        selected={selected}
        color="bg-amber-600"
        icon={GitBranch}
        label="Condition"
      >
        <div className="space-y-2">
          <p className="text-xs font-mono bg-muted p-2 rounded line-clamp-2">
            {getConditionLabel()}
          </p>
          <div className="flex justify-between text-xs">
            <Badge variant="outline" className="bg-green-500/10 text-green-600">
              ✓ Then
            </Badge>
            <Badge variant="outline" className="bg-red-500/10 text-red-600">
              ✗ Else
            </Badge>
          </div>
        </div>
      </NodeWrapper>
      <Handle
        type="source"
        position={Position.Bottom}
        id="then"
        className="!bg-green-500 !w-3 !h-3"
        style={{ left: '30%' }}
      />
      <Handle
        type="source"
        position={Position.Bottom}
        id="else"
        className="!bg-red-500 !w-3 !h-3"
        style={{ left: '70%' }}
      />
    </>
  );
});

// Action Node Component
export const ActionNodeComponent = memo(function ActionNodeComponent({
  data,
  selected,
}: NodeProps) {
  const node = data as unknown as ActionNode;
  const actions = node?.actions || [];

  return (
    <>
      <Handle type="target" position={Position.Top} className="!bg-emerald-500 !w-3 !h-3" />
      <NodeWrapper
        selected={selected}
        color="bg-emerald-600"
        icon={Zap}
        label="Action"
      >
        <div className="space-y-1">
          {actions.length > 0 ? (
            actions.slice(0, 3).map((action, idx) => (
              <div
                key={idx}
                className="text-xs p-1.5 rounded bg-muted/50 font-mono flex items-center gap-1"
              >
                <Zap className="h-3 w-3 text-emerald-500" />
                <span className="line-clamp-1">
                  {action.type}
                  {action.target && `: ${action.target}`}
                  {action.value && ` (${action.value})`}
                </span>
              </div>
            ))
          ) : (
            <p className="text-xs text-muted-foreground">No actions</p>
          )}
          {actions.length > 3 && (
            <p className="text-xs text-muted-foreground text-center">
              +{actions.length - 3} more...
            </p>
          )}
        </div>
      </NodeWrapper>
      <Handle type="source" position={Position.Bottom} id="next" className="!bg-emerald-500 !w-3 !h-3" />
    </>
  );
});

// Random Node Component
export const RandomNodeComponent = memo(function RandomNodeComponent({
  data,
  selected,
}: NodeProps) {
  const node = data as unknown as RandomNode;
  const outcomes = node?.outcomes || [];
  const totalWeight = outcomes.reduce((sum, o) => sum + o.weight, 0) || 0;

  return (
    <>
      <Handle type="target" position={Position.Top} className="!bg-pink-500 !w-3 !h-3" />
      <NodeWrapper
        selected={selected}
        color="bg-pink-600"
        icon={Shuffle}
        label="Random"
      >
        <div className="space-y-1">
          {outcomes.length > 0 ? (
            outcomes.map((outcome, idx) => {
              const percent = totalWeight > 0 ? Math.round((outcome.weight / totalWeight) * 100) : 0;
              return (
                <div
                  key={idx}
                  className="text-xs p-1.5 rounded bg-muted/50 flex items-center justify-between"
                >
                  <span className="font-mono">{outcome.goto || '?'}</span>
                  <Badge variant="outline" className="text-xs">
                    {percent}%
                  </Badge>
                </div>
              );
            })
          ) : (
            <p className="text-xs text-muted-foreground">No outcomes</p>
          )}
        </div>
      </NodeWrapper>
      {outcomes.map((outcome, idx) => (
        <Handle
          key={idx}
          type="source"
          position={Position.Bottom}
          id={`outcome_${idx}`}
          className="!bg-pink-500 !w-3 !h-3"
          style={{
            left: `${((idx + 1) / (outcomes.length + 1)) * 100}%`,
          }}
        />
      ))}
    </>
  );
});

// Entry Point Node Component (visual marker for entry points)
export const EntryPointNodeComponent = memo(function EntryPointNodeComponent({
  data,
  selected,
}: NodeProps & { data: { label?: string; entryType?: string; entryKey?: string } }) {
  const entryType = data.entryType || data.entryKey || 'default';
  const label = data.label || (entryType === 'default' ? 'Entry' : entryType.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()));
  
  return (
    <>
      <NodeWrapper
        selected={selected}
        isEntryPoint
        entryPointType={entryType}
        color="bg-green-600"
        icon={Play}
        label={label}
      >
        <p className="text-xs text-muted-foreground">
          Dialog starts here when: <strong>{entryType}</strong>
        </p>
      </NodeWrapper>
      <Handle type="source" position={Position.Bottom} id="next" className="!bg-green-500 !w-3 !h-3" />
    </>
  );
});

// Export node types for React Flow
export const nodeTypes = {
  speech: SpeechNodeComponent,
  choice: ChoiceNodeComponent,
  condition: ConditionNodeComponent,
  action: ActionNodeComponent,
  random: RandomNodeComponent,
  entryPoint: EntryPointNodeComponent,
};
