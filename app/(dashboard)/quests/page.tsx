/**
 * Quest Templates Management Page
 * Manage quest_template table with AI generation support
 */

'use client';

import { useState, useMemo, useCallback, useEffect } from 'react';
import { useTableData } from '@/hooks/use-table-data';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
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
import { Textarea } from '@/components/ui/textarea';
import {
  RefreshCw,
  AlertCircle,
  Plus,
  Pencil,
  Trash2,
  Search,
  Loader2,
  Filter,
  X,
  Wand2,
  Scroll,
  Target,
  Award,
  Check,
  User,
} from 'lucide-react';
import { toast } from 'sonner';

const TABLE_NAME = 'quest_template';

// Objective types
const OBJECTIVE_TYPES = [
  'Kill',
  'Collect',
  'Location',
  'Interact',
] as const;

// Reward types
const REWARD_TYPES = [
  'xp',
  'gold',
  'item',
  'recipe',
  'tag',
] as const;

// Display labels for reward types (uppercase for UI)
const REWARD_TYPE_LABELS: Record<string, string> = {
  'xp': 'XP',
  'gold': 'Gold',
  'item': 'Item',
  'recipe': 'Recipe',
  'tag': 'Tag',
};

// Context tags for quest categorization
const CONTEXT_TAGS = [
  'Quest.Context.Tutorial',
  'Quest.Context.Main',
  'Quest.Context.Side',
  'Quest.Context.Daily',
  'Quest.Context.Rift',
  'Quest.Context.Combat',
  'Quest.Context.Crafting',
  'Quest.Context.Exploration',
  'Quest.Context.Social',
] as const;

// Parse JSON arrays safely
function parseJsonArray(value: unknown): string[] {
  if (!value || value === '[]') return [];
  if (Array.isArray(value)) return value;
  try {
    const parsed = JSON.parse(String(value));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

const NPC_TABLE = 'npc_template';
const NPC_QUEST_GIVER_TABLE = 'npc_quest_giver';

export default function QuestsPage() {
  const { data: rawData, isLoading, error, refetch } = useTableData(TABLE_NAME);
  const { data: npcsData } = useTableData(NPC_TABLE);
  const { data: questGiversData, refetch: refetchQuestGivers } = useTableData(NPC_QUEST_GIVER_TABLE);

  // Dialog states
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [selectedQuest, setSelectedQuest] = useState<Record<string, unknown> | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form state
  const [formData, setFormData] = useState<Record<string, unknown>>({});
  
  // Related entities state
  const [objectives, setObjectives] = useState<Array<Record<string, unknown>>>([]);
  const [prerequisites, setPrerequisites] = useState<Array<Record<string, unknown>>>([]);
  const [rewards, setRewards] = useState<Array<Record<string, unknown>>>([]);
  
  // Quest giver NPC state
  const [selectedQuestGiverNpc, setSelectedQuestGiverNpc] = useState<string>('');

  // Filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [filterRepeatable, setFilterRepeatable] = useState('all');

  // AI generation state
  const [isGenerating, setIsGenerating] = useState<string | null>(null);

  // Quest details state (objectives and rewards per quest)
  const [questDetails, setQuestDetails] = useState<Record<string, { objectives: any[], rewards: any[] }>>({});

  // Process NPC data
  const npcs = useMemo(() => {
    if (!npcsData?.rows) return [];
    return npcsData.rows.map((row: Record<string, unknown>) => ({
      npc_id: String(row.npc_id || ''),
      display_name: String(row.display_name || row.npc_id || ''),
    }));
  }, [npcsData]);

  // Get quest giver NPC for a quest
  const getQuestGiver = useCallback((questId: string): string => {
    if (!questGiversData?.rows) return '';
    const giver = questGiversData.rows.find(
      (row: Record<string, unknown>) => row.quest_id === questId
    );
    return giver ? String(giver.npc_id || '') : '';
  }, [questGiversData]);

  // Process data
  const allQuests = useMemo(() => {
    if (!rawData?.rows) return [];
    return rawData.rows;
  }, [rawData]);

  // Filtered quests
  const filteredQuests = useMemo(() => {
    return allQuests.filter((quest: Record<string, unknown>) => {
      const matchesSearch =
        !searchQuery ||
        String(quest.quest_id || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        String(quest.title || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        String(quest.description || '').toLowerCase().includes(searchQuery.toLowerCase());

      const matchesRepeatable =
        filterRepeatable === 'all' ||
        (filterRepeatable === 'yes' && quest.is_repeatable === true) ||
        (filterRepeatable === 'no' && quest.is_repeatable !== true);

      return matchesSearch && matchesRepeatable;
    });
  }, [allQuests, searchQuery, filterRepeatable]);

  // Fetch quest objectives and rewards
  const fetchQuestDetails = useCallback(async () => {
    if (allQuests.length === 0) return;

    try {
      // Fetch all objectives and rewards at once (SpacetimeDB doesn't support WHERE clauses)
      const [objectivesRes, rewardsRes] = await Promise.all([
        fetch('/api/sql/query', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sql: 'SELECT * FROM quest_objective' }),
        }),
        fetch('/api/sql/query', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sql: 'SELECT * FROM quest_reward' }),
        }),
      ]);

      const objectivesData = await objectivesRes.json();
      const rewardsData = await rewardsRes.json();

      const allObjectives = objectivesData.rows || [];
      const allRewards = rewardsData.rows || [];

      // Group by quest_id and filter in JavaScript
      const details: Record<string, { objectives: any[], rewards: any[] }> = {};
      
      for (const quest of allQuests) {
        const questId = String(quest.quest_id);
        
        // Filter and sort objectives for this quest
        const questObjectives = allObjectives
          .filter((obj: any) => String(obj.quest_id) === questId)
          .sort((a: any, b: any) => (a.sort_order || 0) - (b.sort_order || 0));
        
        // Filter rewards for this quest
        const questRewards = allRewards.filter((rew: any) => String(rew.quest_id) === questId);
        
        details[questId] = {
          objectives: questObjectives,
          rewards: questRewards,
        };
      }

      setQuestDetails(details);
    } catch (error) {
      console.error('Failed to fetch quest details:', error);
    }
  }, [allQuests]);

  // Fetch quest details when quests change
  useEffect(() => {
    fetchQuestDetails();
  }, [fetchQuestDetails]);

  // Handle field changes
  const handleFieldChange = useCallback((field: string, value: unknown) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  }, []);

  // Generate Quest ID based on context tag
  const generateQuestId = useCallback(() => {
    const contextTag = String(formData.context_tag || 'Quest.Context.Side');
    
    // Extract the last part of the context tag (e.g., "Tutorial" from "Quest.Context.Tutorial")
    const tagParts = contextTag.split('.');
    const category = tagParts[tagParts.length - 1] || 'Quest';
    
    // Find existing quests with this category prefix
    const prefix = `Q_${category}_`;
    const existingQuests = allQuests.filter((q: Record<string, unknown>) => 
      String(q.quest_id || '').startsWith(prefix)
    );
    
    // Find the highest number
    let maxNum = 0;
    existingQuests.forEach((q: Record<string, unknown>) => {
      const questId = String(q.quest_id || '');
      const match = questId.match(new RegExp(`${prefix}(\\d+)`));
      if (match) {
        const num = parseInt(match[1], 10);
        if (num > maxNum) maxNum = num;
      }
    });
    
    // Generate new ID with zero-padded number
    const nextNum = (maxNum + 1).toString().padStart(2, '0');
    const newId = `${prefix}${nextNum}`;
    
    handleFieldChange('quest_id', newId);
    toast.success(`Generated ID: ${newId}`);
  }, [formData.context_tag, allQuests, handleFieldChange]);

  // AI Generation
  const generateWithAI = async (field: 'title' | 'description' | 'objective' | 'accept_text' | 'in_progress_text' | 'complete_text') => {
    setIsGenerating(field);
    try {
      const response = await fetch('/api/ai/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: field === 'objective' ? 'quest_objective' : `quest_${field}`,
          context: {
            quest_id: formData.quest_id,
            title: formData.title,
            description: formData.description,
            objective_type: objectives[0]?.objective_type || 'Kill',
            target_id: objectives[0]?.target_tag || '',
            quantity: objectives[0]?.quantity || 1,
            context_tag: formData.context_tag,
            reward_xp: rewards.find(r => r.reward_type === 'xp')?.quantity || 0,
            reward_gold: rewards.find(r => r.reward_type === 'gold')?.quantity || 0,
          },
        }),
      });

      if (!response.ok) throw new Error('AI generation failed');

      const data = await response.json();
      handleFieldChange(field, data.result);
      toast.success(`Generated ${field.replace('_', ' ')} with AI`);
    } catch (error) {
      console.error('AI generation error:', error);
      toast.error(`Failed to generate ${field.replace('_', ' ')}`);
    } finally {
      setIsGenerating(null);
    }
  };

  // Open dialogs
  const handleOpenCreate = () => {
    setFormData({
      quest_id: '',
      title: '',
      description: '',
      quest_giver_npc_id: '',
      accept_text: '',
      in_progress_text: '',
      complete_text: '',
      context_tag: 'Quest.Context.Side',
      is_repeatable: false,
      repeat_cooldown_hours: 0,
      is_active: true,
      sort_order: 0,
    });
    setObjectives([]);
    setPrerequisites([]);
    setRewards([]);
    setSelectedQuestGiverNpc('');
    setShowCreateDialog(true);
  };

  const handleOpenEdit = async (quest: Record<string, unknown>) => {
    setSelectedQuest(quest);
    setFormData({
      quest_id: quest.quest_id,
      title: quest.title,
      description: quest.description,
      quest_giver_npc_id: quest.quest_giver_npc_id || '',
      accept_text: quest.accept_text || '',
      in_progress_text: quest.in_progress_text || '',
      complete_text: quest.complete_text || '',
      context_tag: quest.context_tag || 'Quest.Context.Side',
      is_repeatable: quest.is_repeatable === true,
      repeat_cooldown_hours: quest.repeat_cooldown_hours || 0,
      is_active: quest.is_active !== false,
      sort_order: quest.sort_order || 0,
    });
    
    // Set the quest giver NPC
    const questId = String(quest.quest_id);
    setSelectedQuestGiverNpc(getQuestGiver(questId));
    
    // Fetch related entities (SpacetimeDB doesn't support WHERE - fetch all and filter in JS)
    try {
      const questIdStr = String(quest.quest_id);
      const [objResponse, preqResponse, rewResponse] = await Promise.all([
        fetch('/api/sql/query', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sql: 'SELECT * FROM quest_objective' }),
        }),
        fetch('/api/sql/query', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sql: 'SELECT * FROM quest_prerequisite' }),
        }),
        fetch('/api/sql/query', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sql: 'SELECT * FROM quest_reward' }),
        }),
      ]);
      
      const [objData, preqData, rewData] = await Promise.all([
        objResponse.json(),
        preqResponse.json(),
        rewResponse.json(),
      ]);
      
      // Filter results in JavaScript
      const allObjectives = objData.rows || [];
      const allPrereqs = preqData.rows || [];
      const allRewards = rewData.rows || [];
      
      setObjectives(allObjectives.filter((o: any) => String(o.quest_id) === questIdStr));
      setPrerequisites(allPrereqs.filter((p: any) => String(p.quest_id) === questIdStr));
      setRewards(allRewards.filter((r: any) => String(r.quest_id) === questIdStr));
    } catch (error) {
      console.error('Error fetching related entities:', error);
      setObjectives([]);
      setPrerequisites([]);
      setRewards([]);
    }
    
    setShowEditDialog(true);
  };

  const handleOpenDelete = (quest: Record<string, unknown>) => {
    setSelectedQuest(quest);
    setShowDeleteDialog(true);
  };

  // CRUD operations
  const handleCreate = async () => {
    if (!formData.quest_id || !formData.title) {
      toast.error('Quest ID and Title are required');
      return;
    }

    if (objectives.length === 0) {
      toast.error('At least one objective is required');
      return;
    }

    setIsSubmitting(true);
    try {
      // Call the admin_upsert_quest reducer (12 parameters)
      const response = await fetch('/api/reducers/call', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reducer: 'admin_upsert_quest',
          params: [
            String(formData.quest_id || ''),
            String(formData.title || ''),
            String(formData.description || ''),
            String(formData.quest_giver_npc_id || ''),
            String(formData.accept_text || ''),
            String(formData.in_progress_text || ''),
            String(formData.complete_text || ''),
            String(formData.context_tag || 'Quest.Context.Side'),
            Boolean(formData.is_repeatable),
            Number(formData.repeat_cooldown_hours || 0),
            Boolean(formData.is_active !== false),
            Number(formData.sort_order || 0),
          ],
        }),
      });

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.error || 'Failed to create quest');
      }

      // Now add objectives, prerequisites, and rewards using admin reducers
      const questId = String(formData.quest_id);

      // Add objectives using admin_add_objective
      for (const [idx, obj] of objectives.entries()) {
        const objResp = await fetch('/api/reducers/call', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            reducer: 'admin_add_objective',
            params: [
              questId,
              String(obj.objective_id || `obj_${Date.now()}_${idx}`),
              String(obj.description || ''),
              String(obj.objective_type || 'Kill'),
              String(obj.target_tag || ''),
              Number(obj.quantity) || 1,
              Number(obj.sort_order) || idx,
              Boolean(obj.is_optional),
            ],
          }),
        });

        const objResult = await objResp.json();
        if (!objResult.success) {
          throw new Error(`Failed to add objective ${idx + 1}: ${objResult.error}`);
        }
      }

      // Add prerequisites using admin_add_prerequisite
      for (const prereq of prerequisites) {
        if (!prereq.required_quest_id) continue;

        const prereqResp = await fetch('/api/reducers/call', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            reducer: 'admin_add_prerequisite',
            params: [questId, String(prereq.required_quest_id)],
          }),
        });

        const prereqResult = await prereqResp.json();
        if (!prereqResult.success) {
          throw new Error(`Failed to add prerequisite: ${prereqResult.error}`);
        }
      }

      // Add rewards using admin_add_reward
      for (const reward of rewards) {
        const rewardId = (reward.reward_type === 'xp' || reward.reward_type === 'gold') 
          ? '' 
          : String(reward.reward_id || '');

        const rewardResp = await fetch('/api/reducers/call', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            reducer: 'admin_add_reward',
            params: [
              questId,
              String(reward.reward_type),
              rewardId,
              Number(reward.quantity) || 1,
            ],
          }),
        });

        const rewardResult = await rewardResp.json();
        if (!rewardResult.success) {
          throw new Error(`Failed to add reward: ${rewardResult.error}`);
        }
      }

      // Assign quest giver NPC if selected
      if (selectedQuestGiverNpc) {
        const giverResp = await fetch('/api/reducers/call', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            reducer: 'admin_assign_quest_to_npc',
            params: [selectedQuestGiverNpc, questId, 0], // npc_id, quest_id, priority
          }),
        });

        const giverResult = await giverResp.json();
        if (!giverResult.success) {
          console.warn('Failed to assign quest giver:', giverResult.error);
          // Don't fail the whole operation, just warn
        }
      }

      toast.success('Quest created successfully with all objectives, prerequisites, and rewards');
      setShowCreateDialog(false);
      refetch();
      refetchQuestGivers();
      // Refetch quest details to show objectives and rewards
      setTimeout(() => fetchQuestDetails(), 500);
    } catch (error) {
      console.error('Create error:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to create quest');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdate = async () => {
    if (!selectedQuest || !formData.quest_id) return;

    if (objectives.length === 0) {
      toast.error('At least one objective is required');
      return;
    }

    setIsSubmitting(true);
    try {
      const questId = String(formData.quest_id);

      // Update quest template using admin_upsert_quest
      const response = await fetch('/api/reducers/call', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reducer: 'admin_upsert_quest',
          params: [
            questId,
            String(formData.title || ''),
            String(formData.description || ''),
            String(formData.quest_giver_npc_id || ''),
            String(formData.accept_text || ''),
            String(formData.in_progress_text || ''),
            String(formData.complete_text || ''),
            String(formData.context_tag || 'Quest.Context.Side'),
            Boolean(formData.is_repeatable),
            Number(formData.repeat_cooldown_hours || 0),
            Boolean(formData.is_active !== false),
            Number(formData.sort_order || 0),
          ],
        }),
      });

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.error || 'Failed to update quest');
      }

      // Clear existing rewards before re-adding
      await fetch('/api/reducers/call', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reducer: 'admin_clear_rewards',
          params: [questId],
        }),
      });

      // Clear objectives using admin reducer
      await fetch('/api/reducers/call', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reducer: 'admin_clear_objectives',
          params: [questId],
        }),
      });
      
      // Clear prerequisites using admin reducer
      await fetch('/api/reducers/call', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reducer: 'admin_clear_prerequisites',
          params: [questId],
        }),
      });

      // Re-add objectives using admin_add_objective
      for (const [idx, obj] of objectives.entries()) {
        const objResp = await fetch('/api/reducers/call', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            reducer: 'admin_add_objective',
            params: [
              questId,
              String(obj.objective_id || `obj_${Date.now()}_${idx}`),
              String(obj.description || ''),
              String(obj.objective_type || 'Kill'),
              String(obj.target_tag || ''),
              Number(obj.quantity) || 1,
              Number(obj.sort_order) || idx,
              Boolean(obj.is_optional),
            ],
          }),
        });

        const objResult = await objResp.json();
        if (!objResult.success) {
          console.warn(`Failed to add objective ${idx + 1}:`, objResult.error);
        }
      }

      // Re-add prerequisites using admin_add_prerequisite
      for (const prereq of prerequisites) {
        if (!prereq.required_quest_id) continue;

        const prereqResp = await fetch('/api/reducers/call', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            reducer: 'admin_add_prerequisite',
            params: [questId, String(prereq.required_quest_id)],
          }),
        });

        const prereqResult = await prereqResp.json();
        if (!prereqResult.success) {
          console.warn('Failed to add prerequisite:', prereqResult.error);
        }
      }

      // Re-add rewards using admin_add_reward
      for (const reward of rewards) {
        const rewardId = (reward.reward_type === 'xp' || reward.reward_type === 'gold') 
          ? '' 
          : String(reward.reward_id || '');

        const rewardResp = await fetch('/api/reducers/call', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            reducer: 'admin_add_reward',
            params: [
              questId,
              String(reward.reward_type),
              rewardId,
              Number(reward.quantity) || 1,
            ],
          }),
        });

        const rewardResult = await rewardResp.json();
        if (!rewardResult.success) {
          console.warn('Failed to add reward:', rewardResult.error);
        }
      }

      // Update quest giver NPC assignment
      const currentGiver = getQuestGiver(questId);
      if (selectedQuestGiverNpc !== currentGiver) {
        // Remove old assignment if exists
        if (currentGiver) {
          await fetch('/api/reducers/call', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              reducer: 'admin_unassign_quest_from_npc',
              params: [currentGiver, questId],
            }),
          });
        }
        
        // Add new assignment if selected
        if (selectedQuestGiverNpc) {
          const giverResp = await fetch('/api/reducers/call', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              reducer: 'admin_assign_quest_to_npc',
              params: [selectedQuestGiverNpc, questId, 0],
            }),
          });

          const giverResult = await giverResp.json();
          if (!giverResult.success) {
            console.warn('Failed to assign quest giver:', giverResult.error);
          }
        }
      }

      toast.success('Quest updated successfully with all objectives, prerequisites, and rewards');
      setShowEditDialog(false);
      refetch();
      refetchQuestGivers();
      // Refetch quest details to show objectives and rewards
      setTimeout(() => fetchQuestDetails(), 500);
    } catch (error) {
      console.error('Update error:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to update quest');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedQuest) return;

    setIsSubmitting(true);
    try {
      const questId = String(selectedQuest.quest_id);

      // Use admin_delete_quest reducer which handles cascade deletion
      const response = await fetch('/api/reducers/call', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reducer: 'admin_delete_quest',
          params: [questId],
        }),
      });

      const result = await response.json();

      if (result.success) {
        toast.success('Quest and all related data deleted successfully');
        setShowDeleteDialog(false);
        refetch();
      } else {
        throw new Error(result.error || 'Failed to delete quest');
      }
    } catch (error) {
      console.error('Delete error:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to delete quest');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Array field editors
  const ArrayEditor = ({ 
    label, 
    value, 
    onChange, 
    placeholder 
  }: { 
    label: string; 
    value: string[]; 
    onChange: (value: string[]) => void; 
    placeholder: string;
  }) => {
    const [inputValue, setInputValue] = useState('');

    return (
      <div className="space-y-2">
        <Label>{label}</Label>
        <div className="flex gap-2">
          <Input
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder={placeholder}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && inputValue.trim()) {
                e.preventDefault();
                onChange([...value, inputValue.trim()]);
                setInputValue('');
              }
            }}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              if (inputValue.trim()) {
                onChange([...value, inputValue.trim()]);
                setInputValue('');
              }
            }}
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>
        {value.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-2">
            {value.map((item, idx) => (
              <Badge key={idx} variant="secondary" className="gap-1">
                {item}
                <button
                  type="button"
                  onClick={() => onChange(value.filter((_, i) => i !== idx))}
                  className="ml-1 hover:text-destructive"
                >
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            ))}
          </div>
        )}
      </div>
    );
  };

  // Render quest form
  const renderQuestForm = () => (
    <div className="space-y-4">
      {/* Quest ID and Title */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label>Quest ID *</Label>
            {!selectedQuest && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={generateQuestId}
                className="h-6 text-xs"
                disabled={!!selectedQuest}
              >
                <Wand2 className="h-3 w-3 mr-1" />
                Auto Generate
              </Button>
            )}
          </div>
          <Input
            value={String(formData.quest_id || '')}
            onChange={(e) => handleFieldChange('quest_id', e.target.value)}
            placeholder="Q_Tutorial_01"
            disabled={!!selectedQuest}
          />
          <p className="text-xs text-muted-foreground">
            Click "Auto Generate" or enter manually (e.g., Q_Tutorial_01)
          </p>
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label>Title *</Label>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => generateWithAI('title')}
              disabled={isGenerating !== null}
              className="h-6 text-xs"
            >
              {isGenerating === 'title' ? (
                <Loader2 className="h-3 w-3 animate-spin mr-1" />
              ) : (
                <Wand2 className="h-3 w-3 mr-1" />
              )}
              Generate
            </Button>
          </div>
          <Input
            value={String(formData.title || '')}
            onChange={(e) => handleFieldChange('title', e.target.value)}
            placeholder="First Steps"
          />
        </div>
      </div>

      {/* Description with AI */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label>Description</Label>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => generateWithAI('description')}
            disabled={isGenerating !== null || !formData.title}
            className="h-6 text-xs"
          >
            {isGenerating === 'description' ? (
              <Loader2 className="h-3 w-3 animate-spin mr-1" />
            ) : (
              <Wand2 className="h-3 w-3 mr-1" />
            )}
            Generate
          </Button>
        </div>
        <Textarea
          value={String(formData.description || '')}
          onChange={(e) => handleFieldChange('description', e.target.value)}
          placeholder="Talk to the Quartermaster to get started..."
          rows={3}
        />
      </div>

      {/* Context Tag */}
      <div className="space-y-2">
        <Label>Context Tag</Label>
        <Select
          value={String(formData.context_tag || 'Quest.Context.Side')}
          onValueChange={(v) => handleFieldChange('context_tag', v)}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {CONTEXT_TAGS.map(tag => (
              <SelectItem key={tag} value={tag}>{tag}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Quest Giver NPC */}
      <div className="space-y-2">
        <Label>Quest Giver NPC</Label>
        <Select
          value={selectedQuestGiverNpc || '_none_'}
          onValueChange={(v) => setSelectedQuestGiverNpc(v === '_none_' ? '' : v)}
        >
          <SelectTrigger>
            <SelectValue placeholder="Select an NPC..." />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="_none_">
              <span className="text-muted-foreground">No NPC assigned</span>
            </SelectItem>
            {npcs.map(npc => (
              <SelectItem key={npc.npc_id} value={npc.npc_id}>
                {npc.display_name} ({npc.npc_id})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">
          The NPC who will give this quest to players
        </p>
      </div>

      {/* Quest Dialog Texts */}
      <Separator />
      <div className="space-y-4">
        <h3 className="text-sm font-medium">Quest Dialog Texts</h3>
        
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label>Accept Text</Label>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => generateWithAI('accept_text')}
              disabled={isGenerating === 'accept_text'}
            >
              {isGenerating === 'accept_text' ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Wand2 className="h-3 w-3" />
              )}
              <span className="ml-1 text-xs">AI Generate</span>
            </Button>
          </div>
          <Textarea
            value={String(formData.accept_text || '')}
            onChange={(e) => handleFieldChange('accept_text', e.target.value)}
            placeholder="What the NPC says when accepting the quest..."
            rows={2}
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label>In Progress Text</Label>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => generateWithAI('in_progress_text')}
              disabled={isGenerating === 'in_progress_text'}
            >
              {isGenerating === 'in_progress_text' ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Wand2 className="h-3 w-3" />
              )}
              <span className="ml-1 text-xs">AI Generate</span>
            </Button>
          </div>
          <Textarea
            value={String(formData.in_progress_text || '')}
            onChange={(e) => handleFieldChange('in_progress_text', e.target.value)}
            placeholder="What the NPC says while quest is in progress..."
            rows={2}
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label>Completed Text</Label>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => generateWithAI('complete_text')}
              disabled={isGenerating === 'complete_text'}
            >
              {isGenerating === 'complete_text' ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Wand2 className="h-3 w-3" />
              )}
              <span className="ml-1 text-xs">AI Generate</span>
            </Button>
          </div>
          <Textarea
            value={String(formData.complete_text || '')}
            onChange={(e) => handleFieldChange('complete_text', e.target.value)}
            placeholder="What the NPC says when quest is completed..."
            rows={2}
          />
        </div>
      </div>

      {/* Quest Settings */}
      <Separator />
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Quest Giver NPC ID (Optional)</Label>
          <Input
            value={String(formData.quest_giver_npc_id || '')}
            onChange={(e) => handleFieldChange('quest_giver_npc_id', e.target.value)}
            placeholder="NPC_Quartermaster"
          />
          <p className="text-xs text-muted-foreground">
            Leave empty if no specific NPC gives this quest
          </p>
        </div>
        <div className="space-y-2">
          <Label>Sort Order</Label>
          <Input
            type="number"
            value={Number(formData.sort_order) || 0}
            onChange={(e) => handleFieldChange('sort_order', parseInt(e.target.value) || 0)}
          />
          <p className="text-xs text-muted-foreground">
            Display order in quest lists
          </p>
        </div>
      </div>

      {/* Repeat Settings and Flags */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Repeat Cooldown (Hours)</Label>
          <Input
            type="number"
            value={Number(formData.repeat_cooldown_hours) || 0}
            onChange={(e) => handleFieldChange('repeat_cooldown_hours', parseInt(e.target.value) || 0)}
            min={0}
            disabled={!formData.is_repeatable}
          />
          <p className="text-xs text-muted-foreground">
            Only applies if quest is repeatable (0 = no cooldown)
          </p>
        </div>
        <div className="space-y-2">
          <Label>Quest Flags</Label>
          <div className="flex flex-col gap-3 pt-2">
            <div className="flex items-center space-x-2">
              <Switch
                checked={Boolean(formData.is_repeatable)}
                onCheckedChange={(checked) => handleFieldChange('is_repeatable', checked)}
              />
              <Label>Repeatable Quest</Label>
            </div>
            <div className="flex items-center space-x-2">
              <Switch
                checked={Boolean(formData.is_active)}
                onCheckedChange={(checked) => handleFieldChange('is_active', checked)}
              />
              <Label>Active (Available)</Label>
            </div>
          </div>
        </div>
      </div>

      {/* Objectives Management */}
      <Separator />
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <Label className="text-base font-semibold flex items-center gap-2">
            <Target className="h-4 w-4" />
            Quest Objectives
          </Label>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setObjectives([...objectives, {
                objective_id: `obj_${Date.now()}`,
                description: '',
                objective_type: 'Kill',
                target_tag: '',
                quantity: 1,
                sort_order: objectives.length,
                is_optional: false,
              }]);
            }}
          >
            <Plus className="h-3 w-3 mr-1" />
            Add Objective
          </Button>
        </div>
        
        {objectives.length === 0 ? (
          <p className="text-sm text-muted-foreground">No objectives yet. Add at least one objective.</p>
        ) : (
          <div className="space-y-3">
            {objectives.map((obj, idx) => (
              <Card key={idx} className="p-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label>Objective {idx + 1}</Label>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setObjectives(objectives.filter((_, i) => i !== idx))}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label>Type</Label>
                      <Select
                        value={String(obj.objective_type || 'Kill')}
                        onValueChange={(v) => {
                          const updated = [...objectives];
                          updated[idx] = { ...updated[idx], objective_type: v };
                          setObjectives(updated);
                        }}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {OBJECTIVE_TYPES.map(type => (
                            <SelectItem key={type} value={type}>{type}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    
                    <div className="space-y-2">
                      <Label>Quantity</Label>
                      <Input
                        type="number"
                        value={Number(obj.quantity) || 1}
                        onChange={(e) => {
                          const updated = [...objectives];
                          updated[idx] = { ...updated[idx], quantity: parseInt(e.target.value) || 1 };
                          setObjectives(updated);
                        }}
                        min={1}
                      />
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <Label>Target Tag</Label>
                    <Input
                      value={String(obj.target_tag || '')}
                      onChange={(e) => {
                        const updated = [...objectives];
                        updated[idx] = { ...updated[idx], target_tag: e.target.value };
                        setObjectives(updated);
                      }}
                      placeholder="Enemy.Beetle or Item.Material.Ore"
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label>Description</Label>
                    <Input
                      value={String(obj.description || '')}
                      onChange={(e) => {
                        const updated = [...objectives];
                        updated[idx] = { ...updated[idx], description: e.target.value };
                        setObjectives(updated);
                      }}
                      placeholder="Collect 5 iron ore"
                    />
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <Switch
                      checked={Boolean(obj.is_optional)}
                      onCheckedChange={(checked) => {
                        const updated = [...objectives];
                        updated[idx] = { ...updated[idx], is_optional: checked };
                        setObjectives(updated);
                      }}
                    />
                    <Label>Optional Objective</Label>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Prerequisites Management */}
      <Separator />
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <Label className="text-base font-semibold">Prerequisites</Label>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setPrerequisites([...prerequisites, { required_quest_id: '' }]);
            }}
          >
            <Plus className="h-3 w-3 mr-1" />
            Add Prerequisite
          </Button>
        </div>
        
        {prerequisites.length === 0 ? (
          <p className="text-sm text-muted-foreground">No prerequisites</p>
        ) : (
          <div className="space-y-2">
            {prerequisites.map((prereq, idx) => (
              <div key={idx} className="flex gap-2">
                <Input
                  value={String(prereq.required_quest_id || '')}
                  onChange={(e) => {
                    const updated = [...prerequisites];
                    updated[idx] = { ...updated[idx], required_quest_id: e.target.value };
                    setPrerequisites(updated);
                  }}
                  placeholder="Q_Tutorial_01"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setPrerequisites(prerequisites.filter((_, i) => i !== idx))}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Rewards Management */}
      <Separator />
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <Label className="text-base font-semibold flex items-center gap-2">
            <Award className="h-4 w-4" />
            Rewards
          </Label>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setRewards([...rewards, { reward_type: 'item', reward_id: '', quantity: 1 }]);
            }}
          >
            <Plus className="h-3 w-3 mr-1" />
            Add Reward
          </Button>
        </div>
        
        {rewards.length === 0 ? (
          <p className="text-sm text-muted-foreground">No rewards</p>
        ) : (
          <div className="space-y-2">
            {rewards.map((reward, idx) => (
              <Card key={idx} className="p-3">
                <div className="grid grid-cols-[120px_1fr_100px_40px] gap-2">
                  <Select
                    value={String(reward.reward_type || 'Item')}
                    onValueChange={(v) => {
                      const updated = [...rewards];
                      updated[idx] = { ...updated[idx], reward_type: v };
                      setRewards(updated);
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {REWARD_TYPES.map(type => (
                        <SelectItem key={type} value={type}>{REWARD_TYPE_LABELS[type]}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  
                  <Input
                    value={String(reward.reward_id || '')}
                    onChange={(e) => {
                      const updated = [...rewards];
                      updated[idx] = { ...updated[idx], reward_id: e.target.value };
                      setRewards(updated);
                    }}
                    placeholder={reward.reward_type === 'item' ? 'Item_Sword_Iron' : reward.reward_type === 'recipe' ? 'Recipe_Potion' : reward.reward_type === 'tag' ? 'Gameplay.Tag' : 'N/A'}
                    disabled={reward.reward_type === 'xp' || reward.reward_type === 'gold'}
                  />
                  
                  <Input
                    type="number"
                    value={Number(reward.quantity) || 1}
                    onChange={(e) => {
                      const updated = [...rewards];
                      updated[idx] = { ...updated[idx], quantity: parseInt(e.target.value) || 1 };
                      setRewards(updated);
                    }}
                    min={1}
                  />
                  
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setRewards(rewards.filter((_, i) => i !== idx))}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  if (isLoading) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <div className="flex flex-col items-center gap-2">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          <p className="text-sm text-muted-foreground">Loading quests...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <Alert variant="destructive" className="max-w-md">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Failed to load quests. Make sure the `quest_template` table exists.
            <br />
            <span className="text-xs">{error instanceof Error ? error.message : String(error)}</span>
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <Scroll className="h-8 w-8 text-primary" />
            Quest Templates
          </h1>
          <p className="text-muted-foreground">
            Manage quest definitions, objectives, and rewards for the game
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={() => refetch()} variant="outline">
            <RefreshCw className="mr-2 h-4 w-4" />
            Refresh
          </Button>
          <Button onClick={handleOpenCreate}>
            <Plus className="mr-2 h-4 w-4" />
            Create Quest
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex-1 min-w-[200px]">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by ID, title, or description..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-muted-foreground" />

              <Select value={filterRepeatable} onValueChange={setFilterRepeatable}>
                <SelectTrigger className="w-[130px]">
                  <SelectValue placeholder="Repeatable" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Quests</SelectItem>
                  <SelectItem value="yes">Repeatable</SelectItem>
                  <SelectItem value="no">One-Time</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="text-sm text-muted-foreground">
              {filteredQuests.length} of {allQuests.length} quests
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Quests Table */}
      <div className="space-y-4">
        {filteredQuests.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-16">
              <Target className="mb-4 h-12 w-12 text-muted-foreground" />
              <p className="text-lg font-medium mb-2">
                {allQuests.length === 0
                  ? 'No quests found'
                  : 'No quests match your filters'}
              </p>
              <p className="text-sm text-muted-foreground mb-4">
                {allQuests.length === 0
                  ? 'Create your first quest template to get started.'
                  : 'Try adjusting your search or filters.'}
              </p>
              {allQuests.length === 0 && (
                <Button onClick={handleOpenCreate} variant="default">
                  <Plus className="mr-2 h-4 w-4" />
                  Create First Quest
                </Button>
              )}
            </CardContent>
          </Card>
        ) : (
          filteredQuests.map((quest: Record<string, unknown>, index: number) => {
            const questId = String(quest.quest_id);
            const details = questDetails[questId] || { objectives: [], rewards: [] };
            
            return (
            <Card key={questId || index} className="group hover:shadow-lg transition-shadow">
              <CardContent className="p-6">
                <div className="flex items-start justify-between gap-4">
                  {/* Left side - Main info */}
                  <div className="flex-1 space-y-3">
                    {/* Title and ID */}
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="text-lg font-semibold">{String(quest.title || 'Untitled Quest')}</h3>
                        {quest.is_active !== false ? (
                          <Badge variant="default" className="bg-green-600">Active</Badge>
                        ) : (
                          <Badge variant="secondary">Inactive</Badge>
                        )}
                        {quest.is_repeatable === true && (
                          <Badge variant="outline">
                            Repeatable
                            {Number(quest.repeat_cooldown_hours) > 0 ? ` • ${String(quest.repeat_cooldown_hours)}h` : ''}
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground font-mono">{String(quest.quest_id || '')}</p>
                    </div>

                    {/* Description */}
                    {!!quest.description && (
                      <p className="text-sm text-muted-foreground">{String(quest.description)}</p>
                    )}

                    {/* Quest Giver NPC */}
                    {(() => {
                      const giverNpcId = getQuestGiver(questId);
                      const giverNpc = npcs.find(n => n.npc_id === giverNpcId);
                      if (giverNpcId) {
                        return (
                          <div className="flex items-center gap-2 text-sm">
                            <User className="h-4 w-4 text-muted-foreground" />
                            <span className="text-muted-foreground">Quest Giver:</span>
                            <span className="font-medium">{giverNpc?.display_name || giverNpcId}</span>
                          </div>
                        );
                      }
                      return null;
                    })()}

                    {/* Objectives */}
                    {details.objectives.length > 0 && (
                      <div className="space-y-2">
                        <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Objectives</h4>
                        <div className="space-y-1">
                          {details.objectives.map((obj: any, idx: number) => (
                            <div key={idx} className="flex items-start gap-2 text-sm">
                              <Check className="h-4 w-4 mt-0.5 text-muted-foreground flex-shrink-0" />
                              <div className="flex-1">
                                <span className="font-medium">{String(obj.objective_type)}</span>
                                {obj.description && <span className="text-muted-foreground"> - {String(obj.description)}</span>}
                                <span className="text-muted-foreground text-xs ml-2">
                                  ({Number(obj.quantity)}x {String(obj.target_tag || 'Unknown')})
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Rewards */}
                    {details.rewards.length > 0 && (
                      <div className="space-y-2">
                        <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Rewards</h4>
                        <div className="flex flex-wrap gap-2">
                          {details.rewards.map((reward: any, idx: number) => (
                            <Badge key={idx} variant="secondary" className="text-xs">
                              <Award className="h-3 w-3 mr-1" />
                              {REWARD_TYPE_LABELS[reward.reward_type] || reward.reward_type}
                              {reward.reward_id && `: ${String(reward.reward_id)}`}
                              {Number(reward.quantity) > 0 && ` (${reward.quantity})`}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Meta info */}
                    <div className="flex flex-wrap gap-4 text-sm">
                      <div className="flex items-center gap-1.5">
                        <Badge variant="outline" className="text-xs">
                          {String(quest.context_tag || 'Quest.Context.Side').split('.').pop()}
                        </Badge>
                      </div>
                      {!!quest.quest_giver_npc_id && (
                        <div className="flex items-center gap-1.5 text-muted-foreground">
                          <span className="text-xs">NPC:</span>
                          <span className="text-xs font-mono">{String(quest.quest_giver_npc_id)}</span>
                        </div>
                      )}
                      {Number(quest.sort_order) > 0 && (
                        <div className="flex items-center gap-1.5 text-muted-foreground">
                          <span className="text-xs">Order:</span>
                          <span className="text-xs">{String(quest.sort_order)}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right side - Actions */}
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button variant="ghost" size="icon" onClick={() => handleOpenEdit(quest)} title="Edit Quest">
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleOpenDelete(quest)}
                      className="text-destructive"
                      title="Delete Quest"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
            );
          })
        )}
      </div>

      {/* Create Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus className="h-5 w-5" />
              Create New Quest
            </DialogTitle>
            <DialogDescription>
              Define a new quest template with objectives and rewards.
            </DialogDescription>
          </DialogHeader>

          <ScrollArea className="max-h-[60vh] pr-4">
            {renderQuestForm()}
          </ScrollArea>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creating...
                </>
              ) : (
                <>
                  <Plus className="mr-2 h-4 w-4" />
                  Create Quest
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Pencil className="h-5 w-5" />
              Edit Quest
            </DialogTitle>
            <DialogDescription>
              Modify the quest template properties and rewards.
            </DialogDescription>
          </DialogHeader>

          <ScrollArea className="max-h-[60vh] pr-4">
            {renderQuestForm()}
          </ScrollArea>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEditDialog(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button onClick={handleUpdate} disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Pencil className="mr-2 h-4 w-4" />
                  Save Changes
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <Trash2 className="h-5 w-5" />
              Delete Quest
            </DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this quest? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>

          {selectedQuest && (
            <div className="py-4">
              <Card>
                <CardContent className="pt-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-primary/10">
                      <Scroll className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <p className="font-medium">{String(selectedQuest.title)}</p>
                      <p className="text-sm text-muted-foreground">
                        ID: {String(selectedQuest.quest_id)}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeleteDialog(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Deleting...
                </>
              ) : (
                <>
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete Quest
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
