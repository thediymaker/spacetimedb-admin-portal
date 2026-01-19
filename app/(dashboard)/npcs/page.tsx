/**
 * NPCs Management Page
 * Create and manage NPCs with dialog trees, shop assignments, and quest associations
 */

'use client';

import { useState, useMemo, useCallback, useEffect } from 'react';
import { useTableData } from '@/hooks/use-table-data';
import { useCallReducer } from '@/hooks/use-reducers';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import {
  RefreshCw,
  AlertCircle,
  Plus,
  Pencil,
  Trash2,
  Search,
  Loader2,
  MessageSquare,
  ShoppingBag,
  ScrollText,
  Users,
  Sparkles,
  Play,
  Save,
  List,
  Check,
  Clock,
} from 'lucide-react';
import { toast } from 'sonner';

import { DialogEditor, DialogSimulator, DIALOG_TEMPLATES } from '@/components/dialog-editor';
import type {
  DialogTree,
  PersonalityTrait,
  SpeechStyle,
  NPCTemplateUI,
} from '@/types/dialog';
import {
  createEmptyDialogTree,
  parseDialogTree,
  PERSONALITY_TRAITS_DATA,
  SPEECH_STYLES,
} from '@/types/dialog';

const NPC_TABLE = 'npc_template';
const NPC_DIALOG_TABLE = 'npc_dialog';
const NPC_QUEST_TABLE = 'npc_quest_giver';
const VENDOR_TABLE = 'vendor_inventory';
const QUEST_TABLE = 'quest_template';

export default function NPCsPage() {
  // Data fetching
  const { data: npcsData, isLoading: npcsLoading, error: npcsError, refetch: refreshNPCs } = useTableData(NPC_TABLE);
  const { data: dialogsData, isLoading: dialogsLoading, refetch: refreshDialogs } = useTableData(NPC_DIALOG_TABLE);
  const { data: npcQuestsData, refetch: refreshNPCQuests } = useTableData(NPC_QUEST_TABLE);
  const { data: vendorsData } = useTableData(VENDOR_TABLE);
  const { data: questsData } = useTableData(QUEST_TABLE);
  const { mutateAsync: callReducer, isPending: reducerLoading } = useCallReducer();

  // State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedNPC, setSelectedNPC] = useState<NPCTemplateUI | null>(null);
  const [currentTab, setCurrentTab] = useState<'list' | 'editor' | 'simulator'>('list');
  const [dialogTree, setDialogTree] = useState<DialogTree>(createEmptyDialogTree());
  
  // Dialog states
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showAssignShopDialog, setShowAssignShopDialog] = useState(false);
  const [showAssignQuestDialog, setShowAssignQuestDialog] = useState(false);
  const [showTemplateDialog, setShowTemplateDialog] = useState(false);
  const [showDialogVersionsDialog, setShowDialogVersionsDialog] = useState(false);

  // Form state
  const [formData, setFormData] = useState({
    npc_id: '',
    display_name: '',
    title: '',
    description: '',
    portrait_prompt: '',
    personality_traits: [] as PersonalityTrait[],
    speech_style: 'casual' as SpeechStyle,
    vendor_id: '',
    location_tag: '',
    is_active: true,
    is_essential: false,
  });

  // Parse NPCs from table data
  const npcs = useMemo<NPCTemplateUI[]>(() => {
    if (!npcsData?.rows) return [];
    return npcsData.rows.map((row: Record<string, unknown>) => {
      let traits: PersonalityTrait[] = [];
      try {
        if (typeof row.personality_traits === 'string') {
          traits = JSON.parse(row.personality_traits);
        } else if (Array.isArray(row.personality_traits)) {
          traits = row.personality_traits;
        }
      } catch {}

      return {
        npc_id: String(row.npc_id || row.id || ''),
        display_name: String(row.display_name || row.name || ''),
        title: row.title ? String(row.title) : '',
        description: row.description ? String(row.description) : '',
        portrait: row.portrait_prompt ? String(row.portrait_prompt) : '',
        personality_traits: traits,
        speech_style: (row.speech_style as SpeechStyle) || 'casual',
        shop_id: row.shop_id ? String(row.shop_id) : (row.vendor_id ? String(row.vendor_id) : ''),
        vendor_id: row.vendor_id ? String(row.vendor_id) : '',
        location_tag: row.location_tag ? String(row.location_tag) : '',
        is_active: row.is_active !== undefined ? Boolean(row.is_active) : true,
        is_essential: row.is_essential !== undefined ? Boolean(row.is_essential) : false,
      };
    });
  }, [npcsData]);

  // Get dialog for NPC
  const getNPCDialog = useCallback((npcId: string): DialogTree | null => {
    if (!dialogsData?.rows) return null;
    // Find active dialog for this NPC
    const dialogRow = dialogsData.rows.find(
      (row: Record<string, unknown>) => row.npc_id === npcId && row.is_active !== false
    );
    // Column is 'dialog_data' in the database
    const dialogData = dialogRow?.dialog_data ?? dialogRow?.dialog_tree;
    if (!dialogData) return null;
    // Handle both string and pre-parsed object
    if (typeof dialogData === 'string') {
      return parseDialogTree(dialogData);
    }
    return dialogData as DialogTree;
  }, [dialogsData]);

  // Get all dialog versions for NPC
  const getNPCDialogVersions = useCallback((npcId: string) => {
    if (!dialogsData?.rows) return [];
    return dialogsData.rows
      .filter((row: Record<string, unknown>) => row.npc_id === npcId)
      .map((row: Record<string, unknown>) => ({
        dialog_id: row.dialog_id as number,
        version: row.version as number,
        is_active: row.is_active as boolean,
        created_at: row.created_at as string,
      }))
      .sort((a, b) => (b.version || 0) - (a.version || 0));
  }, [dialogsData]);

  // Get quests assigned to NPC
  const getNPCQuests = useCallback((npcId: string) => {
    if (!npcQuestsData?.rows) return [];
    return npcQuestsData.rows
      .filter((row: Record<string, unknown>) => row.npc_id === npcId)
      .map((row: Record<string, unknown>) => ({
        quest_id: String(row.quest_id || ''),
        priority: typeof row.priority === 'number' ? row.priority : 0,
      }));
  }, [npcQuestsData]);

  // Filter NPCs by search
  const filteredNPCs = useMemo(() => {
    if (!searchQuery) return npcs;
    const query = searchQuery.toLowerCase();
    return npcs.filter(
      (npc) =>
        npc.display_name.toLowerCase().includes(query) ||
        npc.npc_id.toLowerCase().includes(query) ||
        npc.title?.toLowerCase().includes(query)
    );
  }, [npcs, searchQuery]);

  // Available vendors (shops)
  const vendors = useMemo(() => {
    if (!vendorsData?.rows) return [];
    return vendorsData.rows.map((row: Record<string, unknown>) => ({
      vendor_id: String(row.vendor_id || row.id || ''),
      name: String(row.name || row.vendor_id || ''),
    }));
  }, [vendorsData]);

  // Available quests (with full text fields for dialog preview)
  const quests = useMemo(() => {
    if (!questsData?.rows) return [];
    return questsData.rows.map((row: Record<string, unknown>) => ({
      quest_id: String(row.quest_id || row.id || ''),
      name: String(row.name || row.quest_id || ''),
      // Text fields for dialog variable interpolation
      description: String(row.description || ''),
      accept_text: String(row.accept_text || ''),
      in_progress_text: String(row.in_progress_text || ''),
      complete_text: String(row.complete_text || ''),
    }));
  }, [questsData]);

  // Create NPC
  const handleCreateNPC = async () => {
    if (!formData.npc_id || !formData.display_name) {
      toast.error('NPC ID and Display Name are required');
      return;
    }

    try {
      await callReducer({
        reducer: 'admin_upsert_npc',
        params: [
          formData.npc_id,
          formData.display_name,
          formData.title || '',
          formData.description || '',
          JSON.stringify(formData.personality_traits || []),
          formData.speech_style || 'casual',
          formData.vendor_id || '',
          formData.location_tag || '',
          formData.portrait_prompt || '',
          formData.is_active ?? true,
          formData.is_essential ?? false,
        ],
      });

      toast.success('NPC created successfully');
      setShowCreateDialog(false);
      resetForm();
      refreshNPCs();
    } catch (error) {
      toast.error(`Failed to create NPC: ${error}`);
    }
  };

  // Update NPC
  const handleUpdateNPC = async () => {
    if (!selectedNPC) return;

    try {
      await callReducer({
        reducer: 'admin_upsert_npc',
        params: [
          formData.npc_id,
          formData.display_name,
          formData.title || '',
          formData.description || '',
          JSON.stringify(formData.personality_traits || []),
          formData.speech_style || 'casual',
          formData.vendor_id || '',
          formData.location_tag || '',
          formData.portrait_prompt || '',
          formData.is_active ?? true,
          formData.is_essential ?? false,
        ],
      });

      toast.success('NPC updated successfully');
      setShowEditDialog(false);
      refreshNPCs();
    } catch (error) {
      toast.error(`Failed to update NPC: ${error}`);
    }
  };

  // Delete NPC
  const handleDeleteNPC = async () => {
    if (!selectedNPC) return;

    try {
      await callReducer({ reducer: 'admin_delete_npc', params: [selectedNPC.npc_id] });

      toast.success('NPC deleted successfully');
      setShowDeleteDialog(false);
      setSelectedNPC(null);
      refreshNPCs();
      refreshDialogs();
    } catch (error) {
      toast.error(`Failed to delete NPC: ${error}`);
    }
  };

  // Save dialog tree
  const handleSaveDialog = async (tree: DialogTree) => {
    if (!selectedNPC) return;

    try {
      await callReducer({
        reducer: 'admin_save_npc_dialog',
        params: [selectedNPC.npc_id, JSON.stringify(tree), true],
      });

      // Update local state with the saved tree
      setDialogTree(tree);
      
      toast.success('Dialog saved successfully');
      await refreshDialogs();
    } catch (error) {
      toast.error(`Failed to save dialog: ${error}`);
    }
  };

  // Delete a specific dialog version
  const handleDeleteDialogVersion = async (dialogId: number) => {
    try {
      await callReducer({
        reducer: 'admin_delete_npc_dialog',
        params: [dialogId],
      });

      toast.success('Dialog version deleted');
      await refreshDialogs();
    } catch (error) {
      toast.error(`Failed to delete dialog version: ${error}`);
    }
  };

  // Activate a specific dialog version
  const handleActivateDialogVersion = async (npcId: string, dialogId: number) => {
    try {
      await callReducer({
        reducer: 'admin_activate_npc_dialog',
        params: [npcId, dialogId],
      });

      toast.success('Dialog version activated');
      await refreshDialogs();
    } catch (error) {
      toast.error(`Failed to activate dialog version: ${error}`);
    }
  };

  // Assign shop to NPC
  const handleAssignShop = async (shopId: string | null) => {
    if (!selectedNPC) return;

    try {
      await callReducer({
        reducer: 'admin_upsert_npc',
        params: [
          selectedNPC.npc_id,
          selectedNPC.display_name,
          selectedNPC.title || '',
          selectedNPC.description || '',
          JSON.stringify(selectedNPC.personality_traits || []),
          selectedNPC.speech_style || 'casual',
          shopId || '',
          selectedNPC.location_tag || '',
          selectedNPC.portrait || '',
          selectedNPC.is_active ?? true,
          selectedNPC.is_essential ?? false,
        ],
      });

      toast.success(shopId ? 'Shop assigned successfully' : 'Shop removed');
      setShowAssignShopDialog(false);
      refreshNPCs();
    } catch (error) {
      toast.error(`Failed to assign shop: ${error}`);
    }
  };

  // Assign quest to NPC
  const handleAssignQuest = async (questId: string, priority: number = 0) => {
    if (!selectedNPC) return;

    try {
      await callReducer({
        reducer: 'admin_assign_npc_quest',
        params: [selectedNPC.npc_id, questId, priority],
      });

      toast.success('Quest assigned successfully');
      setShowAssignQuestDialog(false);
      refreshNPCQuests();
    } catch (error) {
      toast.error(`Failed to assign quest: ${error}`);
    }
  };

  // Load NPC for editing
  const loadNPCForEdit = (npc: NPCTemplateUI) => {
    setSelectedNPC(npc);
    setFormData({
      npc_id: npc.npc_id,
      display_name: npc.display_name,
      title: npc.title || '',
      description: npc.description || '',
      portrait_prompt: npc.portrait || '',
      personality_traits: npc.personality_traits || [],
      speech_style: npc.speech_style || 'casual',
      vendor_id: npc.vendor_id || npc.shop_id || '',
      location_tag: npc.location_tag || '',
      is_active: npc.is_active ?? true,
      is_essential: npc.is_essential ?? false,
    });
  };

  // Open dialog editor
  const openDialogEditor = (npc: NPCTemplateUI) => {
    setSelectedNPC(npc);
    const existingDialog = getNPCDialog(npc.npc_id);
    setDialogTree(existingDialog || createEmptyDialogTree());
    setCurrentTab('editor');
  };

  // Open simulator
  const openSimulator = (npc: NPCTemplateUI) => {
    setSelectedNPC(npc);
    const existingDialog = getNPCDialog(npc.npc_id);
    setDialogTree(existingDialog || createEmptyDialogTree());
    setCurrentTab('simulator');
  };

  // Reset form
  const resetForm = () => {
    setFormData({
      npc_id: '',
      display_name: '',
      title: '',
      description: '',
      portrait_prompt: '',
      personality_traits: [],
      speech_style: 'casual',
      vendor_id: '',
      location_tag: '',
      is_active: true,
      is_essential: false,
    });
  };

  // Toggle personality trait
  const toggleTrait = (trait: PersonalityTrait) => {
    setFormData((prev) => ({
      ...prev,
      personality_traits: prev.personality_traits.includes(trait)
        ? prev.personality_traits.filter((t) => t !== trait)
        : [...prev.personality_traits, trait],
    }));
  };

  const loading = npcsLoading || dialogsLoading || reducerLoading;
  const error = npcsError;

  return (
    <div className="h-full flex flex-col">
      {/* Header - only show on list view */}
      {currentTab === 'list' && (
        <div className="border-b bg-background p-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <Users className="h-6 w-6" />
                NPCs
              </h1>
              <p className="text-muted-foreground mt-1">
                Create and manage NPCs with dialogs, shops, and quest assignments
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  refreshNPCs();
                  refreshDialogs();
                  refreshNPCQuests();
                }}
                disabled={loading}
              >
                <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
                Refresh
              </Button>
              <Button onClick={() => {
                resetForm();
                setShowCreateDialog(true);
              }}>
                <Plus className="h-4 w-4 mr-2" />
                Create NPC
              </Button>
            </div>
          </div>

          {/* Search */}
          <div className="mt-4 max-w-md">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search NPCs..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>
        </div>
      )}

      {/* Content */}
      <div className="flex-1 overflow-hidden">
        {currentTab === 'list' ? (
          <ScrollArea className="h-full p-6">
            {error ? (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{error.message}</AlertDescription>
              </Alert>
            ) : loading && npcs.length === 0 ? (
              <div className="flex items-center justify-center h-32">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : filteredNPCs.length === 0 ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-12">
                  <Users className="h-12 w-12 text-muted-foreground mb-4" />
                  <p className="text-lg font-medium">No NPCs Found</p>
                  <p className="text-muted-foreground">
                    {searchQuery ? 'Try a different search term' : 'Create your first NPC to get started'}
                  </p>
                  {!searchQuery && (
                    <Button className="mt-4" onClick={() => {
                      resetForm();
                      setShowCreateDialog(true);
                    }}>
                      <Plus className="h-4 w-4 mr-2" />
                      Create NPC
                    </Button>
                  )}
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {filteredNPCs.map((npc) => {
                  const npcQuests = getNPCQuests(npc.npc_id);
                  const hasDialog = !!getNPCDialog(npc.npc_id);

                  return (
                    <Card key={npc.npc_id} className="hover:shadow-md transition-shadow">
                      <CardHeader className="pb-2">
                        <div className="flex items-start justify-between">
                          <div className="flex items-center gap-3">
                            {npc.portrait ? (
                              <img
                                src={npc.portrait}
                                alt={npc.display_name}
                                className="w-12 h-12 rounded-full object-cover"
                              />
                            ) : (
                              <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                                <Users className="h-6 w-6 text-muted-foreground" />
                              </div>
                            )}
                            <div>
                              <CardTitle className="text-lg">{npc.display_name}</CardTitle>
                              {npc.title && (
                                <p className="text-sm text-muted-foreground">{npc.title}</p>
                              )}
                            </div>
                          </div>
                          <Badge variant="outline" className="text-xs">
                            {npc.npc_id}
                          </Badge>
                        </div>
                      </CardHeader>
                      <CardContent>
                        {/* Traits */}
                        {npc.personality_traits && npc.personality_traits.length > 0 && (
                          <div className="flex flex-wrap gap-1 mb-3">
                            {npc.personality_traits.slice(0, 3).map((trait) => {
                              const traitData = PERSONALITY_TRAITS_DATA.find((t) => t.value === trait);
                              const TraitIcon = traitData?.Icon;
                              return (
                                <Badge key={trait} variant="secondary" className="text-xs gap-1">
                                  {TraitIcon && <TraitIcon className="h-3 w-3" />}
                                  {trait}
                                </Badge>
                              );
                            })}
                            {npc.personality_traits.length > 3 && (
                              <Badge variant="secondary" className="text-xs">
                                +{npc.personality_traits.length - 3}
                              </Badge>
                            )}
                          </div>
                        )}

                        {/* Status badges */}
                        <div className="flex flex-wrap gap-2 mb-4">
                          <Badge variant={hasDialog ? 'default' : 'outline'} className="gap-1">
                            <MessageSquare className="h-3 w-3" />
                            {hasDialog ? 'Has Dialog' : 'No Dialog'}
                          </Badge>
                          {npc.shop_id && (
                            <Badge variant="default" className="gap-1 bg-green-600">
                              <ShoppingBag className="h-3 w-3" />
                              Shop
                            </Badge>
                          )}
                          {npcQuests.length > 0 && (
                            <Badge variant="default" className="gap-1 bg-purple-600">
                              <ScrollText className="h-3 w-3" />
                              {npcQuests.length} Quest{npcQuests.length > 1 ? 's' : ''}
                            </Badge>
                          )}
                        </div>

                        {/* Actions */}
                        <div className="flex flex-wrap gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openDialogEditor(npc)}
                          >
                            <MessageSquare className="h-4 w-4 mr-1" />
                            Edit Dialog
                          </Button>
                          {hasDialog && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openSimulator(npc)}
                            >
                              <Play className="h-4 w-4 mr-1" />
                              Test
                            </Button>
                          )}
                          {getNPCDialogVersions(npc.npc_id).length > 0 && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setSelectedNPC(npc);
                                setShowDialogVersionsDialog(true);
                              }}
                            >
                              <List className="h-4 w-4 mr-1" />
                              {getNPCDialogVersions(npc.npc_id).length} Ver
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              loadNPCForEdit(npc);
                              setShowEditDialog(true);
                            }}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setSelectedNPC(npc);
                              setShowDeleteDialog(true);
                            }}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </ScrollArea>
        ) : currentTab === 'editor' ? (
          <div className="h-full flex flex-col">
            {/* Editor header */}
            <div className="flex items-center justify-between p-4 border-b bg-background">
              <div className="flex items-center gap-3">
                <Button variant="ghost" size="sm" onClick={() => setCurrentTab('list')}>
                  ← Back
                </Button>
                <Separator orientation="vertical" className="h-6" />
                <div>
                  <h2 className="font-semibold">{selectedNPC?.display_name}</h2>
                  <p className="text-sm text-muted-foreground">Dialog Editor</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentTab('simulator')}
                >
                  <Play className="h-4 w-4 mr-2" />
                  Test Dialog
                </Button>
              </div>
            </div>

            {/* Editor */}
            <div className="flex-1">
              <DialogEditor
                npc={selectedNPC}
                dialogTree={dialogTree}
                onSave={handleSaveDialog}
                onAutoSave={setDialogTree}
                assignedQuests={getNPCQuests(selectedNPC?.npc_id || '').map(q => {
                  const questInfo = quests.find(quest => quest.quest_id === q.quest_id);
                  return {
                    quest_id: q.quest_id,
                    title: questInfo?.name || q.quest_id,
                    priority: q.priority,
                    // Full text fields for variable preview
                    description: questInfo?.description || '',
                    accept_text: questInfo?.accept_text || '',
                    in_progress_text: questInfo?.in_progress_text || '',
                    complete_text: questInfo?.complete_text || '',
                  };
                })}
              />
            </div>
          </div>
        ) : (
          <div className="h-full flex flex-col">
            {/* Simulator header */}
            <div className="flex items-center gap-3 p-4 border-b bg-background">
              <Button variant="ghost" size="sm" onClick={() => setCurrentTab('editor')}>
                ← Back to Editor
              </Button>
              <Separator orientation="vertical" className="h-6" />
              <Button variant="ghost" size="sm" onClick={() => setCurrentTab('list')}>
                ← Back to List
              </Button>
            </div>

            {/* Simulator */}
            <div className="flex-1">
              <DialogSimulator
                dialogTree={dialogTree}
                npc={selectedNPC}
              />
            </div>
          </div>
        )}
      </div>

      {/* Create NPC Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create NPC</DialogTitle>
            <DialogDescription>
              Create a new NPC character. You can add dialogs and assign shops later.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>NPC ID *</Label>
                <Input
                  value={formData.npc_id}
                  onChange={(e) => setFormData({ ...formData, npc_id: e.target.value })}
                  placeholder="merchant_bob"
                />
              </div>
              <div>
                <Label>Display Name *</Label>
                <Input
                  value={formData.display_name}
                  onChange={(e) => setFormData({ ...formData, display_name: e.target.value })}
                  placeholder="Bob the Merchant"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Title</Label>
                <Input
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="Master Blacksmith"
                />
              </div>
              <div>
                <Label>Location Tag</Label>
                <Input
                  value={formData.location_tag}
                  onChange={(e) => setFormData({ ...formData, location_tag: e.target.value })}
                  placeholder="Location.Town.Blacksmith"
                />
              </div>
            </div>
            <div>
              <Label>Description</Label>
              <Textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="A grizzled veteran blacksmith who has seen many battles..."
                rows={3}
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <Label>Portrait Prompt</Label>
                <span className="text-xs text-muted-foreground">For AI portraits</span>
              </div>
              <Input
                value={formData.portrait_prompt}
                onChange={(e) => setFormData({ ...formData, portrait_prompt: e.target.value })}
                placeholder="A weathered blacksmith with strong arms and a kind smile"
              />
              <p className="text-xs text-muted-foreground mt-1">
                Describes NPC appearance for AI image generation
              </p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Speech Style</Label>
                <p className="text-xs text-muted-foreground mb-1">Affects AI dialog generation</p>
                <Select
                  value={formData.speech_style}
                  onValueChange={(v) => setFormData({ ...formData, speech_style: v as SpeechStyle })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SPEECH_STYLES.map((style) => (
                      <SelectItem key={style.value} value={style.value}>
                        <div className="flex items-center gap-2">
                          <style.Icon className="h-4 w-4" />
                          {style.label}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Vendor (Shop)</Label>
                <Select
                  value={formData.vendor_id || 'none'}
                  onValueChange={(v) => setFormData({ ...formData, vendor_id: v === 'none' ? '' : v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="No shop" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No shop</SelectItem>
                    {vendors.map((vendor) => (
                      <SelectItem key={vendor.vendor_id} value={vendor.vendor_id}>
                        {vendor.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <Label>Personality Traits</Label>
                <span className="text-xs text-muted-foreground">Used for AI dialog generation</span>
              </div>
              <div className="flex flex-wrap gap-2 mt-2">
                {PERSONALITY_TRAITS_DATA.map((trait) => (
                  <Badge
                    key={trait.value}
                    variant={formData.personality_traits.includes(trait.value) ? 'default' : 'outline'}
                    className="cursor-pointer gap-1"
                    onClick={() => toggleTrait(trait.value)}
                  >
                    <trait.Icon className="h-3 w-3" />
                    {trait.label}
                  </Badge>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-6">
              <div className="flex items-center gap-2">
                <Switch
                  checked={formData.is_active}
                  onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
                />
                <Label>Active</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  checked={formData.is_essential}
                  onCheckedChange={(checked) => setFormData({ ...formData, is_essential: checked })}
                />
                <Label>Essential (cannot be killed)</Label>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreateNPC} disabled={reducerLoading}>
              {reducerLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Create NPC
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit NPC Dialog */}
      <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit NPC</DialogTitle>
            <DialogDescription>
              Update NPC properties. Use the dialog editor for conversation trees.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>NPC ID</Label>
                <Input value={formData.npc_id} disabled className="bg-muted" />
              </div>
              <div>
                <Label>Display Name *</Label>
                <Input
                  value={formData.display_name}
                  onChange={(e) => setFormData({ ...formData, display_name: e.target.value })}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Title</Label>
                <Input
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                />
              </div>
              <div>
                <Label>Location Tag</Label>
                <Input
                  value={formData.location_tag}
                  onChange={(e) => setFormData({ ...formData, location_tag: e.target.value })}
                  placeholder="Location.Town.Blacksmith"
                />
              </div>
            </div>
            <div>
              <Label>Description</Label>
              <Textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="A grizzled veteran blacksmith who has seen many battles..."
                rows={3}
              />
            </div>
            <div>
              <Label>Portrait Prompt</Label>
              <Input
                value={formData.portrait_prompt}
                onChange={(e) => setFormData({ ...formData, portrait_prompt: e.target.value })}
                placeholder="A weathered blacksmith with strong arms and a kind smile"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Speech Style</Label>
                <Select
                  value={formData.speech_style}
                  onValueChange={(v) => setFormData({ ...formData, speech_style: v as SpeechStyle })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SPEECH_STYLES.map((style) => (
                      <SelectItem key={style.value} value={style.value}>
                        <div className="flex items-center gap-2">
                          <style.Icon className="h-4 w-4" />
                          {style.label}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Vendor (Shop)</Label>
                <Select
                  value={formData.vendor_id || 'none'}
                  onValueChange={(v) => setFormData({ ...formData, vendor_id: v === 'none' ? '' : v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="No shop" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No shop</SelectItem>
                    {vendors.map((vendor) => (
                      <SelectItem key={vendor.vendor_id} value={vendor.vendor_id}>
                        {vendor.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label>Personality Traits</Label>
              <div className="flex flex-wrap gap-2 mt-2">
                {PERSONALITY_TRAITS_DATA.map((trait) => (
                  <Badge
                    key={trait.value}
                    variant={formData.personality_traits.includes(trait.value) ? 'default' : 'outline'}
                    className="cursor-pointer gap-1"
                    onClick={() => toggleTrait(trait.value)}
                  >
                    <trait.Icon className="h-3 w-3" />
                    {trait.label}
                  </Badge>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-6">
              <div className="flex items-center gap-2">
                <Switch
                  checked={formData.is_active}
                  onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
                />
                <Label>Active</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  checked={formData.is_essential}
                  onCheckedChange={(checked) => setFormData({ ...formData, is_essential: checked })}
                />
                <Label>Essential (cannot be killed)</Label>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEditDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleUpdateNPC} disabled={reducerLoading}>
              {reducerLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete NPC</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete "{selectedNPC?.display_name}"? This will also delete
              all associated dialogs and quest assignments. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeleteDialog(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeleteNPC} disabled={reducerLoading}>
              {reducerLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Delete NPC
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Versions Management */}
      <Dialog open={showDialogVersionsDialog} onOpenChange={setShowDialogVersionsDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Dialog Versions - {selectedNPC?.display_name}</DialogTitle>
            <DialogDescription>
              Manage dialog versions for this NPC. Only one version can be active at a time.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {selectedNPC && getNPCDialogVersions(selectedNPC.npc_id).length === 0 ? (
              <p className="text-muted-foreground text-center py-4">No dialog versions found</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Version</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {selectedNPC && getNPCDialogVersions(selectedNPC.npc_id).map((dialog) => (
                    <TableRow key={dialog.dialog_id}>
                      <TableCell>
                        <span className="font-mono">v{dialog.version || '?'}</span>
                      </TableCell>
                      <TableCell>
                        {dialog.is_active ? (
                          <Badge className="gap-1 bg-green-600">
                            <Check className="h-3 w-3" />
                            Active
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="gap-1">
                            <Clock className="h-3 w-3" />
                            Inactive
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        {dialog.created_at ? (() => {
                          // SpacetimeDB timestamps might be in microseconds
                          const ts = typeof dialog.created_at === 'number' 
                            ? (dialog.created_at > 1e15 ? dialog.created_at / 1000 : dialog.created_at > 1e12 ? dialog.created_at : dialog.created_at * 1000)
                            : Date.parse(dialog.created_at);
                          return isNaN(ts) ? 'Unknown' : new Date(ts).toLocaleDateString();
                        })() : 'Unknown'}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          {!dialog.is_active && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleActivateDialogVersion(selectedNPC.npc_id, dialog.dialog_id)}
                              disabled={reducerLoading}
                            >
                              Activate
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteDialogVersion(dialog.dialog_id)}
                            disabled={reducerLoading || dialog.is_active}
                            title={dialog.is_active ? "Can't delete active version" : 'Delete version'}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDialogVersionsDialog(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
