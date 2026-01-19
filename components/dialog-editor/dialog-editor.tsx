'use client';

import React, { useState, useCallback, useRef, useMemo, useEffect } from 'react';
import {
  ReactFlow,
  ReactFlowProvider,
  Controls,
  MiniMap,
  Background,
  BackgroundVariant,
  Connection,
  Edge,
  Node,
  addEdge,
  useNodesState,
  useEdgesState,
  useReactFlow,
  Panel,
  MarkerType,
  type NodeChange,
  type EdgeChange,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';
import {
  LayoutGrid,
  FileText,
  CheckCircle,
  ZoomIn,
  ChevronDown,
  Store,
  ScrollText,
  Shield,
  Beer,
  FileEdit,
  Save,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';

import { nodeTypes } from './node-types';
import { NodePalette } from './node-palette';
import { PropertiesPanel } from './properties-panel';
import { DIALOG_TEMPLATES } from './templates';
import type { DialogTree, DialogNode, NPCTemplateUI } from '@/types/dialog';
import { generateNodeId, createEmptyDialogTree } from '@/types/dialog';

// Flow node data interface - extends DialogNode with flow-specific fields
// Using interface with index signature to satisfy React Flow's Record<string, unknown> constraint
interface DialogFlowData extends Record<string, unknown> {
  id: string;
  type: string;
  entryKey?: string;
  targetNodeId?: string;
  [key: string]: unknown;
}

/** Quest info with text fields for variable preview */
export interface QuestPreviewInfo {
  quest_id: string;
  title: string;
  description?: string;
  accept_text?: string;
  in_progress_text?: string;
  complete_text?: string;
  priority?: number;
}

interface DialogEditorProps {
  npc: NPCTemplateUI | null;
  dialogTree: DialogTree;
  onSave: (tree: DialogTree) => void;
  onAutoSave?: (tree: DialogTree) => void;
  readOnly?: boolean;
  /** Quests assigned to this NPC with full text fields for preview */
  assignedQuests?: QuestPreviewInfo[];
}

// Convert dialog tree to React Flow nodes and edges
function dialogTreeToFlow(tree: DialogTree): { nodes: Node[]; edges: Edge[] } {
  const nodes: Node[] = [];
  const edges: Edge[] = [];

  // Create entry point nodes
  Object.entries(tree.entry_points).forEach(([entryKey, nodeId], index) => {
    if (nodeId) {
      const entryNodeId = `entry_${entryKey}`;
      const entryLabel = entryKey === 'default' ? 'Entry' : entryKey.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
      nodes.push({
        id: entryNodeId,
        type: 'entryPoint',
        position: { x: 50, y: 50 + index * 100 },
        data: {
          id: entryNodeId,
          type: 'entry_point',
          entryKey,
          entryType: entryKey,
          label: entryLabel,
          targetNodeId: nodeId,
        } as DialogFlowData,
        draggable: true,
      });

      // Edge from entry point to target node
      edges.push({
        id: `edge_${entryNodeId}_${nodeId}`,
        source: entryNodeId,
        target: nodeId,
        sourceHandle: 'next',
        animated: true,
        style: { stroke: '#22c55e', strokeWidth: 2 },
        markerEnd: { type: MarkerType.ArrowClosed, color: '#22c55e' },
      });
    }
  });

  // Convert dialog nodes
  Object.values(tree.nodes).forEach((dialogNode) => {
    const node = dialogNode as DialogNode;
    const flowNode: Node = {
      id: node.id,
      type: node.type,
      position: node.position || { x: 250, y: 200 },
      data: { ...node } as DialogFlowData,
      draggable: true,
    };
    nodes.push(flowNode);

    // Create edges based on node type
    switch (node.type) {
      case 'speech':
        if (node.next && node.next !== 'close') {
          edges.push({
            id: `edge_${node.id}_${node.next}`,
            source: node.id,
            target: node.next,
            sourceHandle: 'next',
            style: { strokeWidth: 2 },
            markerEnd: { type: MarkerType.ArrowClosed },
          });
        }
        break;

      case 'choice':
        node.options.forEach((option, idx) => {
          if (option.goto && option.goto !== 'close') {
            edges.push({
              id: `edge_${node.id}_opt${idx}_${option.goto}`,
              source: node.id,
              target: option.goto,
              sourceHandle: `option_${idx}`,
              label: option.text.substring(0, 20) + (option.text.length > 20 ? '...' : ''),
              style: { strokeWidth: 2 },
              markerEnd: { type: MarkerType.ArrowClosed },
            });
          }
        });
        if (node.dynamic_options && node.option_goto && node.option_goto !== 'close') {
          edges.push({
            id: `edge_${node.id}_dynamic_${node.option_goto}`,
            source: node.id,
            target: node.option_goto,
            sourceHandle: 'dynamic_option',
            label: 'Dynamic option',
            style: { strokeWidth: 2 },
            markerEnd: { type: MarkerType.ArrowClosed },
          });
        }
        if (node.dynamic_options && node.fallback_goto && node.fallback_goto !== 'close') {
          edges.push({
            id: `edge_${node.id}_fallback_${node.fallback_goto}`,
            source: node.id,
            target: node.fallback_goto,
            sourceHandle: 'fallback',
            label: 'Fallback',
            style: { strokeWidth: 2 },
            markerEnd: { type: MarkerType.ArrowClosed },
          });
        }
        break;

      case 'condition':
        if (node.then && node.then !== 'close') {
          edges.push({
            id: `edge_${node.id}_then_${node.then}`,
            source: node.id,
            target: node.then,
            sourceHandle: 'then',
            label: 'Yes',
            style: { stroke: '#22c55e', strokeWidth: 2 },
            markerEnd: { type: MarkerType.ArrowClosed, color: '#22c55e' },
          });
        }
        if (node.else && node.else !== 'close') {
          edges.push({
            id: `edge_${node.id}_else_${node.else}`,
            source: node.id,
            target: node.else,
            sourceHandle: 'else',
            label: 'No',
            style: { stroke: '#ef4444', strokeWidth: 2 },
            markerEnd: { type: MarkerType.ArrowClosed, color: '#ef4444' },
          });
        }
        break;

      case 'action':
        if (node.next && node.next !== 'close') {
          edges.push({
            id: `edge_${node.id}_${node.next}`,
            source: node.id,
            target: node.next,
            sourceHandle: 'next',
            style: { strokeWidth: 2 },
            markerEnd: { type: MarkerType.ArrowClosed },
          });
        }
        break;

      case 'random':
        node.outcomes.forEach((outcome, idx) => {
          if (outcome.goto && outcome.goto !== 'close') {
            edges.push({
              id: `edge_${node.id}_rand${idx}_${outcome.goto}`,
              source: node.id,
              target: outcome.goto,
              sourceHandle: `outcome_${idx}`,
              label: `${outcome.weight}%`,
              style: { strokeWidth: 2 },
              markerEnd: { type: MarkerType.ArrowClosed },
            });
          }
        });
        break;
    }
  });

  return { nodes, edges };
}

// Convert React Flow back to dialog tree
function flowToDialogTree(
  nodes: Node[],
  edges: Edge[],
  existingTree: DialogTree
): DialogTree {
  const nextEntryPoints: DialogTree['entry_points'] = {
    default: existingTree.entry_points.default,
  };

  const newTree: DialogTree = {
    ...existingTree,
    entry_points: nextEntryPoints,
    nodes: {},
  };

  // Process entry points
  nodes
    .filter((n) => n.type === 'entryPoint')
    .forEach((node) => {
      const data = node.data as DialogFlowData;
      const outEdge = edges.find((e) => e.source === node.id);
      if (data.entryKey && outEdge) {
        newTree.entry_points[data.entryKey as keyof typeof newTree.entry_points] = outEdge.target;
      }
    });

  // Process dialog nodes
  nodes
    .filter((n) => n.type !== 'entryPoint')
    .forEach((node) => {
      const dialogNode: DialogNode = {
        ...node.data,
        id: node.id,
        position: { x: node.position.x, y: node.position.y },
      } as DialogNode;

      // Update connections based on edges
      const nodeEdges = edges.filter((e) => e.source === node.id);

      switch (dialogNode.type) {
        case 'speech':
        case 'action': {
          const nextEdge = nodeEdges.find((e) => e.sourceHandle === 'next');
          (dialogNode as any).next = nextEdge?.target || null;
          break;
        }

        case 'choice': {
          const choiceNode = dialogNode as DialogNode & { type: 'choice' };
          choiceNode.options = choiceNode.options.map((opt, idx) => {
            const optEdge = nodeEdges.find((e) => e.sourceHandle === `option_${idx}`);
            return { ...opt, goto: optEdge?.target || opt.goto };
          });
          const dynamicEdge = nodeEdges.find((e) => e.sourceHandle === 'dynamic_option');
          const fallbackEdge = nodeEdges.find((e) => e.sourceHandle === 'fallback');
          (choiceNode as any).option_goto = dynamicEdge?.target || (choiceNode as any).option_goto || null;
          (choiceNode as any).fallback_goto = fallbackEdge?.target || (choiceNode as any).fallback_goto || null;
          break;
        }

        case 'condition': {
          const condNode = dialogNode as DialogNode & { type: 'condition' };
          const thenEdge = nodeEdges.find((e) => e.sourceHandle === 'then');
          const elseEdge = nodeEdges.find((e) => e.sourceHandle === 'else');
          condNode.then = thenEdge?.target || condNode.then;
          condNode.else = elseEdge?.target || condNode.else;
          break;
        }

        case 'random': {
          const randNode = dialogNode as DialogNode & { type: 'random' };
          randNode.outcomes = randNode.outcomes.map((out, idx) => {
            const outEdge = nodeEdges.find((e) => e.sourceHandle === `outcome_${idx}`);
            return { ...out, goto: outEdge?.target || out.goto };
          });
          break;
        }
      }

      newTree.nodes[node.id] = dialogNode;
    });

  return newTree;
}

function DialogEditorInner({
  npc,
  dialogTree,
  onSave,
  onAutoSave,
  readOnly = false,
  assignedQuests = [],
}: DialogEditorProps) {
  const reactFlowWrapper = useRef<HTMLDivElement>(null);
  const { screenToFlowPosition, fitView } = useReactFlow();

  // Convert initial dialog tree to nodes/edges
  const initialFlow = useMemo(() => dialogTreeToFlow(dialogTree), []);
  const [nodes, setNodes, onNodesChange] = useNodesState(initialFlow.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialFlow.edges);

  const [selectedNode, setSelectedNode] = useState<Node | null>(null);
  const [showTemplateDialog, setShowTemplateDialog] = useState(false);
  const [showValidation, setShowValidation] = useState(false);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  
  // Quest preview - select a quest to see how variables will be filled
  const [previewQuestId, setPreviewQuestId] = useState<string | null>(
    assignedQuests && assignedQuests.length > 0 ? assignedQuests[0].quest_id : null
  );
  const previewQuest = useMemo(() => 
    assignedQuests?.find(q => q.quest_id === previewQuestId) || null,
    [assignedQuests, previewQuestId]
  );

  // Reload nodes/edges when dialogTree prop changes (e.g., when navigating back to an NPC)
  // Use a stable ID based on the node count and entry points to detect real changes
  const dialogTreeId = useMemo(() => {
    const nodeIds = Object.keys(dialogTree.nodes).sort().join(',');
    const entryPoints = JSON.stringify(dialogTree.entry_points);
    return `${entryPoints}:${nodeIds}`;
  }, [dialogTree]);
  
  useEffect(() => {
    const { nodes: newNodes, edges: newEdges } = dialogTreeToFlow(dialogTree);
    setNodes(newNodes);
    setEdges(newEdges);
    setSelectedNode(null);
    setHasUnsavedChanges(false);
    setTimeout(() => fitView({ padding: 0.2 }), 100);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dialogTreeId]);

  // Sync changes to parent when there are unsaved changes
  // Use a ref to track if we initiated the change to prevent loops
  const lastSyncedTree = useRef<string>('');
  useEffect(() => {
    if (hasUnsavedChanges && onAutoSave) {
      const tree = flowToDialogTree(nodes, edges, dialogTree);
      const treeJson = JSON.stringify(tree);
      // Only sync if tree actually changed
      if (treeJson !== lastSyncedTree.current) {
        lastSyncedTree.current = treeJson;
        onAutoSave(tree);
      }
    }
  }, [nodes, edges, hasUnsavedChanges, onAutoSave, dialogTree]);

  // Handle node changes
  const handleNodesChange = useCallback(
    (changes: NodeChange[]) => {
      onNodesChange(changes);
      setHasUnsavedChanges(true);
    },
    [onNodesChange]
  );

  // Handle edge changes
  const handleEdgesChange = useCallback(
    (changes: EdgeChange<Edge>[]) => {
      onEdgesChange(changes);
      setHasUnsavedChanges(true);
    },
    [onEdgesChange]
  );

  // Handle new connections
  const onConnect = useCallback(
    (connection: Connection) => {
      if (readOnly) return;

      // Prevent duplicate connections from the same handle
      const existingEdge = edges.find(
        (e) => e.source === connection.source && e.sourceHandle === connection.sourceHandle
      );
      if (existingEdge) {
        // Remove existing edge first
        setEdges((eds) =>
          eds.filter(
            (e) => !(e.source === connection.source && e.sourceHandle === connection.sourceHandle)
          )
        );
      }

      setEdges((eds) =>
        addEdge(
          {
            ...connection,
            style: { strokeWidth: 2 },
            markerEnd: { type: MarkerType.ArrowClosed },
          },
          eds
        )
      );
      setHasUnsavedChanges(true);
    },
    [edges, setEdges, readOnly]
  );

  // Handle node selection
  const onNodeClick = useCallback((_event: React.MouseEvent, node: Node) => {
    setSelectedNode(node);
  }, []);

  // Handle pane click (deselect)
  const onPaneClick = useCallback(() => {
    setSelectedNode(null);
  }, []);

  // Handle drag over for dropping new nodes
  const onDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  // Handle drop to create new node
  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();
      if (readOnly) return;

      const type = event.dataTransfer.getData('application/reactflow');
      if (!type) return;

      const position = screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });

      const newId = generateNodeId();
      let newNodeData: DialogFlowData;

      switch (type) {
        case 'speech':
          newNodeData = {
            id: newId,
            type: 'speech',
            speaker: 'npc',
            text: 'Enter dialog text here...',
            emotion: 'neutral',
            next: null,
            position,
          };
          break;
        case 'choice':
          newNodeData = {
            id: newId,
            type: 'choice',
            options: [
              { id: generateNodeId(), text: 'Option 1', goto: null },
              { id: generateNodeId(), text: 'Option 2', goto: null },
            ],
            position,
          };
          break;
        case 'condition':
          newNodeData = {
            id: newId,
            type: 'condition',
            condition: {
              type: 'check',
              check: { type: 'flag_set', target: 'flag_name' },
            },
            then: null,
            else: null,
            position,
          };
          break;
        case 'action':
          newNodeData = {
            id: newId,
            type: 'action',
            actions: [{ type: 'set_flag', target: 'flag_name', value: 'true' }],
            next: null,
            position,
          };
          break;
        case 'random':
          newNodeData = {
            id: newId,
            type: 'random',
            outcomes: [
              { weight: 50, goto: '' },
              { weight: 50, goto: '' },
            ],
            position,
          };
          break;
        default:
          return;
      }

      const newNode: Node = {
        id: newId,
        type,
        position,
        data: newNodeData,
        draggable: true,
      };

      setNodes((nds) => [...nds, newNode]);
      setSelectedNode(newNode);
      setHasUnsavedChanges(true);
    },
    [screenToFlowPosition, setNodes, readOnly]
  );

  // Update node data
  const updateNodeData = useCallback(
    (nodeId: string, newData: Partial<DialogFlowData>) => {
      setNodes((nds) =>
        nds.map((node) => {
          if (node.id === nodeId) {
            const updatedNode = {
              ...node,
              data: { ...node.data, ...newData },
            };
            // Also update selected node if it's the same
            if (selectedNode?.id === nodeId) {
              setSelectedNode(updatedNode);
            }
            return updatedNode;
          }
          return node;
        })
      );
      setHasUnsavedChanges(true);
    },
    [setNodes, selectedNode]
  );

  // AI generation state
  const [isGenerating, setIsGenerating] = useState(false);

  // Generate text using AI
  const generateText = useCallback(
    async (nodeId: string, field: string, prompt?: string): Promise<string> => {
      if (!npc) return '';
      if (!prompt?.trim()) return '';

      const node = nodes.find((n) => n.id === nodeId);
      if (!node) return '';

      const nodeData = node.data as DialogFlowData;

      // Determine dialog context from node type and position
      let dialogContext = prompt; // Use the user's prompt as the context
      if (nodeData.type === 'speech') {
        // Try to infer context from node ID or entry points
        if (nodeId.includes('greeting') || nodeId.includes('welcome')) {
          dialogContext = 'greeting: ' + prompt;
        } else if (nodeId.includes('farewell') || nodeId.includes('goodbye')) {
          dialogContext = 'farewell: ' + prompt;
        } else if (nodeId.includes('shop')) {
          dialogContext = 'shop: ' + prompt;
        } else if (nodeId.includes('quest')) {
          dialogContext = 'quest: ' + prompt;
        }
      }

      setIsGenerating(true);
      try {
        const response = await fetch('/api/ai/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'npc_dialog',
            context: {
              npc_name: npc.display_name,
              npc_title: npc.title,
              personality_traits: npc.personality_traits,
              speech_style: npc.speech_style,
              dialog_context: dialogContext,
              previous_text: (nodeData as Record<string, unknown>).text as string || undefined,
            },
          }),
        });

        if (!response.ok) {
          throw new Error('Failed to generate text');
        }

        const data = await response.json();
        return data.result || '';
      } catch (error) {
        console.error('AI generation error:', error);
        return '';
      } finally {
        setIsGenerating(false);
      }
    },
    [npc, nodes]
  );

  // Delete selected node
  const deleteNode = useCallback(
    (nodeId: string) => {
      if (readOnly) return;

      setNodes((nds) => nds.filter((n) => n.id !== nodeId));
      setEdges((eds) => eds.filter((e) => e.source !== nodeId && e.target !== nodeId));
      if (selectedNode?.id === nodeId) {
        setSelectedNode(null);
      }
      setHasUnsavedChanges(true);
    },
    [setNodes, setEdges, selectedNode, readOnly]
  );

  // Validate dialog tree
  const validateTree = useCallback(() => {
    const errors: string[] = [];
    const tree = flowToDialogTree(nodes, edges, dialogTree);

    // Check for orphan nodes
    const reachableNodes = new Set<string>();
    const queue: string[] = [];

    // Add all entry points
    Object.values(tree.entry_points).forEach((nodeId) => {
      if (nodeId) {
        queue.push(nodeId);
        reachableNodes.add(nodeId);
      }
    });

    // BFS to find all reachable nodes
    while (queue.length > 0) {
      const currentId = queue.shift()!;
      const node = tree.nodes[currentId];
      if (!node) continue;

      const getNextNodes = (n: DialogNode): string[] => {
        switch (n.type) {
          case 'speech':
          case 'action':
            return n.next ? [n.next] : [];
          case 'choice':
            return [
              ...n.options.map((o) => o.goto).filter((g): g is string => !!g),
              ...(n.dynamic_options && n.option_goto ? [n.option_goto] : []),
              ...(n.dynamic_options && n.fallback_goto ? [n.fallback_goto] : []),
            ];
          case 'condition':
            return [n.then, n.else].filter((g): g is string => !!g);
          case 'random':
            return n.outcomes.map((o) => o.goto).filter((g): g is string => !!g);
          default:
            return [];
        }
      };

      getNextNodes(node).forEach((nextId) => {
        if (!reachableNodes.has(nextId) && nextId !== 'close') {
          reachableNodes.add(nextId);
          queue.push(nextId);
        }
      });
    }

    // Find orphans
    Object.keys(tree.nodes).forEach((nodeId) => {
      if (!reachableNodes.has(nodeId)) {
        errors.push(`Node "${nodeId}" is not reachable from any entry point`);
      }
    });

    // Check for missing targets
    Object.values(tree.nodes).forEach((node) => {
      const n = node as DialogNode;
      switch (n.type) {
        case 'speech':
        case 'action':
          if (n.next && n.next !== 'close' && !tree.nodes[n.next]) {
            errors.push(`Node "${n.id}" references missing node "${n.next}"`);
          }
          break;
        case 'choice':
          n.options.forEach((opt, idx) => {
            if (opt.goto && opt.goto !== 'close' && !tree.nodes[opt.goto]) {
              errors.push(`Node "${n.id}" option ${idx + 1} references missing node "${opt.goto}"`);
            }
          });
          if (n.dynamic_options && n.option_goto && n.option_goto !== 'close' && !tree.nodes[n.option_goto]) {
            errors.push(`Node "${n.id}" dynamic option references missing node "${n.option_goto}"`);
          }
          if (n.dynamic_options && n.fallback_goto && n.fallback_goto !== 'close' && !tree.nodes[n.fallback_goto]) {
            errors.push(`Node "${n.id}" fallback option references missing node "${n.fallback_goto}"`);
          }
          break;
        case 'condition':
          if (n.then && n.then !== 'close' && !tree.nodes[n.then]) {
            errors.push(`Node "${n.id}" 'then' branch references missing node "${n.then}"`);
          }
          if (n.else && n.else !== 'close' && !tree.nodes[n.else]) {
            errors.push(`Node "${n.id}" 'else' branch references missing node "${n.else}"`);
          }
          break;
        case 'random':
          n.outcomes.forEach((out, idx) => {
            if (out.goto && out.goto !== 'close' && !tree.nodes[out.goto]) {
              errors.push(`Node "${n.id}" outcome ${idx + 1} references missing node "${out.goto}"`);
            }
          });
          break;
      }
    });

    // Check random weights
    nodes.forEach((node) => {
      if (node.type === 'random') {
        const data = node.data as DialogFlowData;
        const outcomes = data.outcomes as Array<{ weight: number }> | undefined;
        const totalWeight = outcomes?.reduce((sum, o) => sum + (o.weight || 0), 0) || 0;
        if (Math.abs(totalWeight - 100) > 0.01) {
          errors.push(`Random node "${node.id}" weights sum to ${totalWeight}%, should be 100%`);
        }
      }
    });

    setValidationErrors(errors);
    setShowValidation(true);
    return errors.length === 0;
  }, [nodes, edges, dialogTree]);

  // Save handler
  const handleSave = useCallback((force: boolean = false) => {
    const isValid = validateTree();
    
    if (!isValid && !force) {
      // Show validation errors but don't block - user can choose to save anyway
      return;
    }

    const tree = flowToDialogTree(nodes, edges, dialogTree);
    onSave(tree);
    setHasUnsavedChanges(false);
    setShowValidation(false);
    toast.success('Dialog saved successfully');
  }, [nodes, edges, dialogTree, onSave, validateTree]);

  // Load template
  const loadTemplate = useCallback(
    (templateId: string) => {
      const template = DIALOG_TEMPLATES.find((t) => t.id === templateId);
      if (!template) return;

      const { nodes: newNodes, edges: newEdges } = dialogTreeToFlow(template.tree);
      setNodes(newNodes);
      setEdges(newEdges);
      setSelectedNode(null);
      setHasUnsavedChanges(true);
      setShowTemplateDialog(false);
      toast.success(`Loaded "${template.name}" template`);

      // Fit view after a short delay
      setTimeout(() => fitView({ padding: 0.2 }), 100);
    },
    [setNodes, setEdges, fitView]
  );

  // Auto-layout nodes using hierarchical tree layout
  const autoLayout = useCallback(() => {
    const NODE_WIDTH = 220;
    const NODE_HEIGHT = 120;
    const HORIZONTAL_SPACING = 80;
    const VERTICAL_SPACING = 100;
    const ENTRY_POINT_Y = 50;
    const FIRST_ROW_Y = ENTRY_POINT_Y + NODE_HEIGHT + VERTICAL_SPACING;

    // Build adjacency map from edges
    const childrenMap = new Map<string, string[]>();
    const parentMap = new Map<string, string>();
    
    edges.forEach((edge) => {
      const children = childrenMap.get(edge.source) || [];
      children.push(edge.target);
      childrenMap.set(edge.source, children);
      parentMap.set(edge.target, edge.source);
    });

    // Find entry point nodes and their direct children (root nodes)
    const entryPointNodes = nodes.filter((n) => n.type === 'entryPoint');
    const rootNodeIds = new Set<string>();
    entryPointNodes.forEach((ep) => {
      const children = childrenMap.get(ep.id) || [];
      children.forEach((c) => rootNodeIds.add(c));
    });

    // Calculate depth for each node using BFS
    const nodeDepths = new Map<string, number>();
    const visited = new Set<string>();
    const queue: { id: string; depth: number }[] = [];

    // Start from root nodes
    rootNodeIds.forEach((id) => {
      queue.push({ id, depth: 0 });
    });

    while (queue.length > 0) {
      const { id, depth } = queue.shift()!;
      if (visited.has(id)) continue;
      visited.add(id);
      nodeDepths.set(id, depth);

      const children = childrenMap.get(id) || [];
      children.forEach((childId) => {
        if (!visited.has(childId)) {
          queue.push({ id: childId, depth: depth + 1 });
        }
      });
    }

    // Group nodes by depth
    const nodesByDepth = new Map<number, string[]>();
    let maxDepth = 0;
    nodeDepths.forEach((depth, nodeId) => {
      const nodesAtDepth = nodesByDepth.get(depth) || [];
      nodesAtDepth.push(nodeId);
      nodesByDepth.set(depth, nodesAtDepth);
      maxDepth = Math.max(maxDepth, depth);
    });

    // Calculate positions
    const newPositions = new Map<string, { x: number; y: number }>();

    // Position entry points at the top
    entryPointNodes.forEach((ep, idx) => {
      newPositions.set(ep.id, {
        x: 50 + idx * (NODE_WIDTH + HORIZONTAL_SPACING),
        y: ENTRY_POINT_Y,
      });
    });

    // Position nodes by depth level
    for (let depth = 0; depth <= maxDepth; depth++) {
      const nodesAtDepth = nodesByDepth.get(depth) || [];
      const totalWidth = nodesAtDepth.length * NODE_WIDTH + (nodesAtDepth.length - 1) * HORIZONTAL_SPACING;
      const startX = Math.max(50, 400 - totalWidth / 2);

      nodesAtDepth.forEach((nodeId, idx) => {
        newPositions.set(nodeId, {
          x: startX + idx * (NODE_WIDTH + HORIZONTAL_SPACING),
          y: FIRST_ROW_Y + depth * (NODE_HEIGHT + VERTICAL_SPACING),
        });
      });
    }

    // Handle orphan nodes (not connected to any entry point)
    const orphanNodes = nodes.filter(
      (n) => n.type !== 'entryPoint' && !nodeDepths.has(n.id)
    );
    if (orphanNodes.length > 0) {
      const orphanY = FIRST_ROW_Y + (maxDepth + 1) * (NODE_HEIGHT + VERTICAL_SPACING);
      orphanNodes.forEach((node, idx) => {
        newPositions.set(node.id, {
          x: 50 + idx * (NODE_WIDTH + HORIZONTAL_SPACING),
          y: orphanY,
        });
      });
    }

    // Apply positions
    setNodes(
      nodes.map((node) => ({
        ...node,
        position: newPositions.get(node.id) || node.position,
      }))
    );

    setHasUnsavedChanges(true);
    setTimeout(() => fitView({ padding: 0.2 }), 100);
  }, [nodes, edges, setNodes, fitView]);

  return (
    <div className="flex h-full w-full">
      {/* Left sidebar - Node palette */}
      {!readOnly && (
        <div className="w-64 border-r bg-background p-4 overflow-y-auto">
          <NodePalette />
        </div>
      )}

      {/* Main canvas */}
      <div className="flex-1 relative" ref={reactFlowWrapper}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={handleNodesChange}
          onEdgesChange={handleEdgesChange}
          onConnect={onConnect}
          onNodeClick={onNodeClick}
          onPaneClick={onPaneClick}
          onDragOver={onDragOver}
          onDrop={onDrop}
          nodeTypes={nodeTypes}
          fitView
          snapToGrid
          snapGrid={[15, 15]}
          minZoom={0.1}
          maxZoom={2}
          deleteKeyCode={readOnly ? null : 'Delete'}
          nodesDraggable={!readOnly}
          nodesConnectable={!readOnly}
          elementsSelectable={true}
        >
          <Background variant={BackgroundVariant.Dots} gap={15} size={1} />
          <Controls />
          <MiniMap
            nodeColor={(node) => {
              switch (node.type) {
                case 'speech':
                  return '#3b82f6';
                case 'choice':
                  return '#8b5cf6';
                case 'condition':
                  return '#f59e0b';
                case 'action':
                  return '#22c55e';
                case 'random':
                  return '#ec4899';
                case 'entryPoint':
                  return '#6366f1';
                default:
                  return '#6b7280';
              }
            }}
          />

          {/* Toolbar */}
          <Panel position="top-left" className="flex gap-2">
            {!readOnly && (
              <>
                <Button variant="outline" size="sm" onClick={() => handleSave(false)}>
                  <Save className="h-4 w-4 mr-1" /> Save
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm">
                      <FileText className="h-4 w-4 mr-1" /> Templates
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent>
                    {DIALOG_TEMPLATES.map((template) => (
                      <DropdownMenuItem
                        key={template.id}
                        onClick={() => loadTemplate(template.id)}
                      >
                        <template.Icon className="h-4 w-4 mr-2" /> {template.name}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
                <Button variant="outline" size="sm" onClick={autoLayout}>
                  <LayoutGrid className="h-4 w-4 mr-1" /> Auto Layout
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => validateTree()}
                >
                  <CheckCircle className="h-4 w-4 mr-1" /> Validate
                </Button>
              </>
            )}
            <Button variant="outline" size="sm" onClick={() => fitView({ padding: 0.2 })}>
              <ZoomIn className="h-4 w-4 mr-1" /> Fit View
            </Button>
          </Panel>

          {/* Status indicator */}
          <Panel position="top-right" className="flex gap-2 items-center">
            {npc && (
              <Badge variant="outline" className="bg-background">
                {npc.display_name}
              </Badge>
            )}
            {hasUnsavedChanges && (
              <Badge variant="secondary" className="bg-yellow-100 text-yellow-800">
                Unsaved Changes
              </Badge>
            )}
            {readOnly && (
              <Badge variant="secondary" className="bg-gray-100 text-gray-800">
                Read Only
              </Badge>
            )}
          </Panel>
        </ReactFlow>
      </div>

      {/* Right sidebar - Quest Preview + Properties panel */}
      <div className="w-80 border-l bg-background overflow-y-auto flex flex-col">
        {/* Quest Preview Selector - always show for quest-related dialogs */}
        <div className="p-3 border-b bg-muted/30 space-y-2">
          <div className="flex items-center justify-between">
            <Label className="text-xs font-medium flex items-center gap-1">
              <ScrollText className="h-3 w-3" />
              Quest Preview
            </Label>
          </div>
          {assignedQuests && assignedQuests.length > 0 ? (
            <>
              <Select
                value={previewQuestId || ''}
                onValueChange={setPreviewQuestId}
              >
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue placeholder="Select quest to preview..." />
                </SelectTrigger>
                <SelectContent>
                  {assignedQuests.map((q) => (
                    <SelectItem key={q.quest_id} value={q.quest_id}>
                      {q.title || q.quest_id}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {previewQuest && (
                <div className="text-xs space-y-1 p-2 bg-background rounded border">
                  <p className="font-medium">{previewQuest.title}</p>
                  <p className="text-muted-foreground line-clamp-2">{previewQuest.description || '(no description)'}</p>
                  <div className="pt-1 border-t mt-1 space-y-0.5">
                    <p className="text-muted-foreground"><span className="font-medium">Accept:</span> {previewQuest.accept_text || '(not set)'}</p>
                    <p className="text-muted-foreground"><span className="font-medium">In Progress:</span> {previewQuest.in_progress_text || '(not set)'}</p>
                    <p className="text-muted-foreground"><span className="font-medium">Complete:</span> {previewQuest.complete_text || '(not set)'}</p>
                  </div>
                </div>
              )}
            </>
          ) : (
            <p className="text-xs text-muted-foreground italic">
              No quests assigned to this NPC. Assign quests on the Quests page, then refresh this page.
            </p>
          )}
        </div>
        
        {/* Properties Panel */}
        <div className="flex-1 overflow-y-auto">
          <PropertiesPanel
            node={selectedNode}
            onUpdate={updateNodeData}
            onDelete={deleteNode}
            onNavigate={(nodeId) => {
              const targetNode = nodes.find((n) => n.id === nodeId);
              if (targetNode) {
                setSelectedNode(targetNode);
              }
            }}
            onGenerateText={generateText}
            isGenerating={isGenerating}
            npcName={npc?.display_name}
            allNodes={nodes}
            readOnly={readOnly}
            assignedQuests={assignedQuests}
            previewQuest={previewQuest}
          />
        </div>
      </div>

      {/* Validation dialog */}
      <Dialog open={showValidation} onOpenChange={setShowValidation}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {validationErrors.length === 0 ? (
                <><CheckCircle2 className="h-5 w-5 text-green-600" /> Validation Passed</>
              ) : (
                <><AlertTriangle className="h-5 w-5 text-yellow-600" /> Validation Errors</>
              )}
            </DialogTitle>
            <DialogDescription>
              {validationErrors.length === 0
                ? 'Your dialog tree is valid and ready to save.'
                : 'Please review the following issues:'}
            </DialogDescription>
          </DialogHeader>
          {validationErrors.length > 0 && (
            <div className="max-h-60 overflow-y-auto">
              <ul className="space-y-2">
                {validationErrors.map((error, idx) => (
                  <li key={idx} className="text-sm text-red-600 flex items-start gap-2">
                    <span className="text-red-500">•</span>
                    {error}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <DialogFooter className="flex gap-2">
            <Button variant="outline" onClick={() => setShowValidation(false)}>Close</Button>
            {validationErrors.length > 0 && (
              <Button 
                variant="destructive" 
                onClick={() => handleSave(true)}
              >
                Save Anyway
              </Button>
            )}
            {validationErrors.length === 0 && (
              <Button onClick={() => handleSave(true)}>
                <Save className="h-4 w-4 mr-1" /> Save
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function DialogEditor(props: DialogEditorProps) {
  return (
    <ReactFlowProvider>
      <DialogEditorInner {...props} />
    </ReactFlowProvider>
  );
}
