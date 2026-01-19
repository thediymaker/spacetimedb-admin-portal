/**
 * Node Palette - Draggable nodes for the dialog editor
 */

'use client';

import { DragEvent } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import {
  MessageSquare,
  GitBranch,
  Zap,
  Shuffle,
  GripVertical,
} from 'lucide-react';
import type { DialogNodeType } from '@/types/dialog';

interface NodePaletteItem {
  type: DialogNodeType;
  label: string;
  description: string;
  icon: React.ElementType;
  color: string;
}

const PALETTE_ITEMS: NodePaletteItem[] = [
  {
    type: 'speech',
    label: 'Speech',
    description: 'NPC or player dialog',
    icon: MessageSquare,
    color: 'bg-blue-600',
  },
  {
    type: 'choice',
    label: 'Choice',
    description: 'Player picks an option',
    icon: GitBranch,
    color: 'bg-purple-600',
  },
  {
    type: 'condition',
    label: 'Condition',
    description: 'Branch based on state',
    icon: GitBranch,
    color: 'bg-amber-600',
  },
  {
    type: 'action',
    label: 'Action',
    description: 'Execute game actions',
    icon: Zap,
    color: 'bg-emerald-600',
  },
  {
    type: 'random',
    label: 'Random',
    description: 'Random path selection',
    icon: Shuffle,
    color: 'bg-pink-600',
  },
];

interface NodePaletteProps {
  onDragStart?: (type: DialogNodeType) => void;
}

export function NodePalette({ onDragStart }: NodePaletteProps) {
  const handleDragStart = (e: DragEvent<HTMLDivElement>, type: DialogNodeType) => {
    e.dataTransfer.setData('application/reactflow', type);
    e.dataTransfer.effectAllowed = 'move';
    onDragStart?.(type);
  };

  return (
    <Card className="h-full">
      <CardHeader className="py-3 px-4">
        <CardTitle className="text-sm font-medium">Node Palette</CardTitle>
      </CardHeader>
      <Separator />
      <CardContent className="p-2">
        <ScrollArea className="h-[calc(100vh-400px)]">
          <div className="space-y-2">
            {PALETTE_ITEMS.map((item) => (
              <div
                key={item.type}
                draggable
                onDragStart={(e) => handleDragStart(e, item.type)}
                className="cursor-grab active:cursor-grabbing"
              >
                <div className="flex items-center gap-2 p-2 rounded-lg border bg-card hover:bg-accent transition-colors">
                  <div className="flex items-center gap-2 flex-1">
                    <div className={`p-1.5 rounded ${item.color}`}>
                      <item.icon className="h-4 w-4 text-white" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium">{item.label}</p>
                      <p className="text-xs text-muted-foreground truncate">
                        {item.description}
                      </p>
                    </div>
                  </div>
                  <GripVertical className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                </div>
              </div>
            ))}
          </div>
          
          <Separator className="my-4" />
          
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground px-2">Tips</p>
            <ul className="text-xs text-muted-foreground space-y-1 px-2">
              <li>• Drag nodes onto the canvas</li>
              <li>• Connect nodes by dragging handles</li>
              <li>• Click a node to edit properties</li>
              <li>• Use Entry Points for dialog starts</li>
            </ul>
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
