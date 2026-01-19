/**
 * Item Templates Management Page
 * Compact table/row layout for managing item_template table
 */

'use client';

import { useState, useMemo, useCallback } from 'react';
import { useTable } from '@/hooks/use-tables';
import { useTableData } from '@/hooks/use-table-data';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ScrollArea } from '@/components/ui/scroll-area';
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
import { Slider } from '@/components/ui/slider';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import {
  RefreshCw,
  AlertCircle,
  Plus,
  Pencil,
  Trash2,
  Sword,
  Shield,
  Search,
  Package,
  Loader2,
  Filter,
  X,
  Sparkles,
  Wand2,
  Copy,
  Check,
} from 'lucide-react';
import { toast } from 'sonner';

const TABLE_NAME = 'item_template';

// Equipment slots
const EQUIPMENT_SLOTS = [
  { value: 'None', label: 'None' },
  { value: 'MainHand', label: 'Main Hand' },
  { value: 'OffHand', label: 'Off Hand' },
  { value: 'Head', label: 'Head' },
  { value: 'Chest', label: 'Chest' },
  { value: 'Legs', label: 'Legs' },
  { value: 'Feet', label: 'Feet' },
  { value: 'Hands', label: 'Hands' },
  { value: 'Ring', label: 'Ring' },
  { value: 'Neck', label: 'Neck' },
  { value: 'Back', label: 'Back' },
] as const;

// Item types
const ITEM_TYPES = [
  { value: 'Equipment', label: 'Equipment' },
  { value: 'Consumable', label: 'Consumable' },
  { value: 'Material', label: 'Material' },
  { value: 'Quest', label: 'Quest Item' },
  { value: 'Currency', label: 'Currency' },
  { value: 'Misc', label: 'Miscellaneous' },
] as const;

// Rarities with colors
const RARITIES = [
  { value: 'Common', label: 'Common', color: 'bg-zinc-500', border: 'border-zinc-500' },
  { value: 'Uncommon', label: 'Uncommon', color: 'bg-green-500', border: 'border-green-500' },
  { value: 'Rare', label: 'Rare', color: 'bg-blue-500', border: 'border-blue-500' },
  { value: 'Epic', label: 'Epic', color: 'bg-purple-500', border: 'border-purple-500' },
  { value: 'Legendary', label: 'Legendary', color: 'bg-orange-500', border: 'border-orange-500' },
  { value: 'Mythic', label: 'Mythic', color: 'bg-red-500', border: 'border-red-500' },
] as const;

// Available stats for items
const AVAILABLE_STATS = [
  { key: 'strength', label: 'STR' },
  { key: 'dexterity', label: 'DEX' },
  { key: 'intelligence', label: 'INT' },
  { key: 'vitality', label: 'VIT' },
  { key: 'luck', label: 'LCK' },
  { key: 'armor', label: 'ARM' },
  { key: 'damage', label: 'DMG' },
  { key: 'attack_speed', label: 'SPD' },
  { key: 'critical_chance', label: 'CRIT' },
  { key: 'critical_damage', label: 'CDMG' },
  { key: 'health', label: 'HP' },
  { key: 'mana', label: 'MP' },
] as const;

// Parse JSON stats safely
function parseStats(statsStr: unknown): Record<string, number> {
  if (!statsStr || statsStr === '{}') return {};
  if (typeof statsStr === 'object') return statsStr as Record<string, number>;
  try {
    return JSON.parse(String(statsStr)) || {};
  } catch {
    return {};
  }
}

// Parse stat ranges (min/max for each stat)
function parseStatRanges(rangesStr: unknown): Record<string, { min: number; max: number }> {
  if (!rangesStr || rangesStr === '{}') return {};
  if (typeof rangesStr === 'object') return rangesStr as Record<string, { min: number; max: number }>;
  try {
    return JSON.parse(String(rangesStr)) || {};
  } catch {
    return {};
  }
}

function getRarityInfo(rarity: string) {
  return RARITIES.find(r => r.value.toLowerCase() === rarity?.toLowerCase()) || RARITIES[0];
}

// Stats Editor Component
interface StatsEditorProps {
  stats: Record<string, number>;
  onChange: (stats: Record<string, number>) => void;
  label: string;
}

function StatsEditor({ stats, onChange, label }: StatsEditorProps) {
  const [showAddStat, setShowAddStat] = useState(false);

  const handleStatChange = (key: string, value: number) => {
    onChange({ ...stats, [key]: value });
  };

  const handleRemoveStat = (key: string) => {
    const newStats = { ...stats };
    delete newStats[key];
    onChange(newStats);
  };

  const handleAddStat = (key: string) => {
    onChange({ ...stats, [key]: 0 });
    setShowAddStat(false);
  };

  const usedStats = Object.keys(stats);
  const availableToAdd = AVAILABLE_STATS.filter(s => !usedStats.includes(s.key));

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <Label className="font-medium">{label}</Label>
        {availableToAdd.length > 0 && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowAddStat(!showAddStat)}
          >
            <Plus className="h-3 w-3 mr-1" />
            Add Stat
          </Button>
        )}
      </div>

      {showAddStat && (
        <div className="flex flex-wrap gap-2 p-3 bg-muted rounded-lg">
          {availableToAdd.map(stat => (
            <Button
              key={stat.key}
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => handleAddStat(stat.key)}
              className="text-xs"
            >
              {stat.label}
            </Button>
          ))}
        </div>
      )}

      {Object.keys(stats).length === 0 ? (
        <p className="text-sm text-muted-foreground italic">No stats defined</p>
      ) : (
        <div className="space-y-3">
          {Object.entries(stats).map(([key, value]) => {
            const statInfo = AVAILABLE_STATS.find(s => s.key === key);
            return (
              <div key={key} className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">
                    {statInfo?.label || key}
                  </span>
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      value={value}
                      onChange={(e) => handleStatChange(key, parseFloat(e.target.value) || 0)}
                      className="w-20 h-8 text-right"
                      step="0.01"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive"
                      onClick={() => handleRemoveStat(key)}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <Slider
                  value={[value]}
                  min={0}
                  max={100}
                  step={0.5}
                  onValueChange={([v]) => handleStatChange(key, v)}
                  className="w-full"
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// Stat Ranges Editor Component (min/max for random generation)
interface StatRangesEditorProps {
  ranges: Record<string, { min: number; max: number }>;
  onChange: (ranges: Record<string, { min: number; max: number }>) => void;
}

function StatRangesEditor({ ranges, onChange }: StatRangesEditorProps) {
  const [showAddRange, setShowAddRange] = useState(false);

  const handleRangeChange = (key: string, field: 'min' | 'max', value: number) => {
    const current = ranges[key] || { min: 0, max: 0 };
    onChange({ ...ranges, [key]: { ...current, [field]: value } });
  };

  const handleRemoveRange = (key: string) => {
    const newRanges = { ...ranges };
    delete newRanges[key];
    onChange(newRanges);
  };

  const handleAddRange = (key: string) => {
    onChange({ ...ranges, [key]: { min: 0, max: 10 } });
    setShowAddRange(false);
  };

  const usedStats = Object.keys(ranges);
  const availableToAdd = AVAILABLE_STATS.filter(s => !usedStats.includes(s.key));

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <Label className="font-medium">Stat Ranges (for random rolls)</Label>
        {availableToAdd.length > 0 && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowAddRange(!showAddRange)}
          >
            <Plus className="h-3 w-3 mr-1" />
            Add Range
          </Button>
        )}
      </div>

      {showAddRange && (
        <div className="flex flex-wrap gap-2 p-3 bg-muted rounded-lg">
          {availableToAdd.map(stat => (
            <Button
              key={stat.key}
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => handleAddRange(stat.key)}
              className="text-xs"
            >
              {stat.label}
            </Button>
          ))}
        </div>
      )}

      {Object.keys(ranges).length === 0 ? (
        <p className="text-sm text-muted-foreground italic">No stat ranges defined</p>
      ) : (
        <div className="space-y-4">
          {Object.entries(ranges).map(([key, range]) => {
            const statInfo = AVAILABLE_STATS.find(s => s.key === key);
            return (
              <div key={key} className="space-y-2 p-3 bg-muted/50 rounded-lg">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">
                    {statInfo?.label || key}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-destructive"
                    onClick={() => handleRemoveRange(key)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">Min</Label>
                    <div className="flex items-center gap-2">
                      <Slider
                        value={[range.min]}
                        min={0}
                        max={100}
                        step={0.5}
                        onValueChange={([v]) => handleRangeChange(key, 'min', v)}
                        className="flex-1"
                      />
                      <Input
                        type="number"
                        value={range.min}
                        onChange={(e) => handleRangeChange(key, 'min', parseFloat(e.target.value) || 0)}
                        className="w-16 h-8 text-right"
                        step="0.5"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">Max</Label>
                    <div className="flex items-center gap-2">
                      <Slider
                        value={[range.max]}
                        min={0}
                        max={100}
                        step={0.5}
                        onValueChange={([v]) => handleRangeChange(key, 'max', v)}
                        className="flex-1"
                      />
                      <Input
                        type="number"
                        value={range.max}
                        onChange={(e) => handleRangeChange(key, 'max', parseFloat(e.target.value) || 0)}
                        className="w-16 h-8 text-right"
                        step="0.5"
                      />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// Format stats for display in table
function formatStats(stats: Record<string, number>): string {
  const entries = Object.entries(stats);
  if (entries.length === 0) return '—';
  return entries.map(([key, value]) => {
    const info = AVAILABLE_STATS.find(s => s.key === key);
    return `${info?.label || key}: ${value}`;
  }).join(', ');
}

// Main Page Component
export default function ItemsPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterRarity, setFilterRarity] = useState<string>('all');
  const [filterSlot, setFilterSlot] = useState<string>('all');
  const [filterType, setFilterType] = useState<string>('all');
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [selectedItem, setSelectedItem] = useState<Record<string, unknown> | null>(null);
  const [formData, setFormData] = useState<Record<string, unknown>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGenerating, setIsGenerating] = useState<'name' | 'description' | 'image_prompt' | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const { data: tableSchema, isLoading: isSchemaLoading } = useTable(TABLE_NAME);
  const { data: tableData, isLoading: isDataLoading, error, refetch } = useTableData(TABLE_NAME, 10000);

  const isLoading = isSchemaLoading || isDataLoading;
  const allItems = tableData?.rows || [];
  
  // Get all column names from schema
  const allColumns = useMemo(() => {
    if (!tableSchema?.table?.columns) return [];
    return tableSchema.table.columns.map((col: { name: string }) => col.name);
  }, [tableSchema]);

  // Filter items
  const filteredItems = useMemo(() => {
    return allItems.filter((item: Record<string, unknown>) => {
      if (searchQuery) {
        const searchLower = searchQuery.toLowerCase();
        const name = String(item.name || '').toLowerCase();
        const itemId = String(item.item_id || '').toLowerCase();
        if (!name.includes(searchLower) && !itemId.includes(searchLower)) {
          return false;
        }
      }
      
      if (filterRarity !== 'all') {
        const rarity = String(item.rarity || '').toLowerCase();
        if (rarity !== filterRarity.toLowerCase()) return false;
      }
      
      if (filterSlot !== 'all') {
        const slot = String(item.equip_slot || '').toLowerCase();
        if (slot !== filterSlot.toLowerCase()) return false;
      }

      if (filterType !== 'all') {
        const type = String(item.item_type || '').toLowerCase();
        if (type !== filterType.toLowerCase()) return false;
      }
      
      return true;
    });
  }, [allItems, searchQuery, filterRarity, filterSlot, filterType]);

  const initializeFormData = useCallback((item?: Record<string, unknown>) => {
    if (item) {
      setFormData({
        ...item,
        base_stats: parseStats(item.base_stats),
        stat_ranges: parseStatRanges(item.stat_ranges),
      });
    } else {
      setFormData({
        item_id: '',
        name: '',
        description: '',
        image_prompt: '',
        item_type: 'Equipment',
        equip_slot: 'MainHand',
        max_stack: 1,
        base_stats: {},
        stat_ranges: {},
        rarity: 'Common',
        level_requirement: 0,
        item_level: 1,
        tags: null, // tags column (13th column)
      });
    }
  }, []);

  // AI Generation function
  const generateWithAI = useCallback(async (type: 'name' | 'description' | 'image_prompt') => {
    setIsGenerating(type);
    try {
      const response = await fetch('/api/ai/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type,
          context: {
            item_id: formData.item_id,
            name: formData.name,
            description: formData.description,
            item_type: formData.item_type,
            equip_slot: formData.equip_slot,
            rarity: formData.rarity,
            base_stats: formData.base_stats,
            level_requirement: formData.level_requirement,
            item_level: formData.item_level,
          },
        }),
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.details || err.error || 'Generation failed');
      }

      const data = await response.json();
      if (data.content) {
        handleFieldChange(type === 'image_prompt' ? 'image_prompt' : type, data.content);
        toast.success(`${type.replace('_', ' ')} generated!`);
      } else {
        throw new Error('No content returned');
      }
    } catch (error) {
      console.error('AI generation error:', error);
      toast.error('Failed to generate', {
        description: error instanceof Error ? error.message : 'Unknown error',
      });
    } finally {
      setIsGenerating(null);
    }
  }, [formData]);

  // Copy to clipboard function
  const copyToClipboard = useCallback(async (text: string, field: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      toast.success('Copied to clipboard!');
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      toast.error('Failed to copy');
    }
  }, []);

  const handleOpenCreate = () => {
    initializeFormData();
    setShowCreateDialog(true);
  };

  const handleOpenEdit = (item: Record<string, unknown>) => {
    setSelectedItem(item);
    initializeFormData(item);
    setShowEditDialog(true);
  };

  const handleOpenDelete = (item: Record<string, unknown>) => {
    setSelectedItem(item);
    setShowDeleteDialog(true);
  };

  const handleFieldChange = (name: string, value: unknown) => {
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const buildSQL = (type: 'INSERT' | 'UPDATE' | 'DELETE') => {
    const serializeValue = (key: string, value: unknown) => {
      if (key === 'base_stats' || key === 'stat_ranges') {
        return `'${JSON.stringify(value || {})}'`;
      }
      if (typeof value === 'number') return String(value);
      if (typeof value === 'string') return `'${value.replace(/'/g, "''")}'`;
      return 'NULL';
    };

    if (type === 'INSERT') {
      // Use all columns from schema, or fallback to hardcoded list
      const columns = allColumns.length > 0 
        ? allColumns 
        : ['item_id', 'name', 'description', 'image_prompt', 'item_type', 'equip_slot', 'max_stack', 'base_stats', 'stat_ranges', 'rarity', 'level_requirement', 'item_level'];
      
      // Include ALL columns from the table schema (required by SpacetimeDB)
      // For columns not in formData, use NULL (database will use defaults if available)
      const values = columns.map(col => {
        if (formData.hasOwnProperty(col) && formData[col] !== null && formData[col] !== undefined && formData[col] !== '') {
          return serializeValue(col, formData[col]);
        }
        // For missing or empty columns, use NULL (tags is nullable)
        return 'NULL';
      }).join(', ');
      
      return `INSERT INTO ${TABLE_NAME} (${columns.join(', ')}) VALUES (${values})`;
    }

    if (type === 'UPDATE') {
      const columns = ['name', 'description', 'image_prompt', 'item_type', 'equip_slot', 'max_stack', 'base_stats', 'stat_ranges', 'rarity', 'level_requirement', 'item_level'];
      const setClause = columns.map(col => `${col} = ${serializeValue(col, formData[col])}`).join(', ');
      const itemId = String(selectedItem?.item_id || formData.item_id).replace(/'/g, "''");
      return `UPDATE ${TABLE_NAME} SET ${setClause} WHERE item_id = '${itemId}'`;
    }

    if (type === 'DELETE') {
      const itemId = String(selectedItem?.item_id || '').replace(/'/g, "''");
      return `DELETE FROM ${TABLE_NAME} WHERE item_id = '${itemId}'`;
    }

    return '';
  };

  const executeSQL = async (sql: string) => {
    const response = await fetch('/api/sql/query', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sql, maxRows: 1 }),
    });
    
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.details || err.error || 'SQL execution failed');
    }
    
    return response.json();
  };

  const handleCreate = async () => {
    setIsSubmitting(true);
    try {
      const sql = buildSQL('INSERT');
      await executeSQL(sql);
      toast.success('Item created successfully!');
      setShowCreateDialog(false);
      refetch();
    } catch (error) {
      console.error('Create error:', error);
      toast.error('Failed to create item', {
        description: error instanceof Error ? error.message : 'Unknown error',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdate = async () => {
    if (!selectedItem) return;
    setIsSubmitting(true);
    try {
      const sql = buildSQL('UPDATE');
      await executeSQL(sql);
      toast.success('Item updated successfully!');
      setShowEditDialog(false);
      setSelectedItem(null);
      refetch();
    } catch (error) {
      console.error('Update error:', error);
      toast.error('Failed to update item', {
        description: error instanceof Error ? error.message : 'Unknown error',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedItem) return;
    setIsSubmitting(true);
    try {
      const sql = buildSQL('DELETE');
      await executeSQL(sql);
      toast.success('Item deleted successfully!');
      setShowDeleteDialog(false);
      setSelectedItem(null);
      refetch();
    } catch (error) {
      console.error('Delete error:', error);
      toast.error('Failed to delete item', {
        description: error instanceof Error ? error.message : 'Unknown error',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Item Form (used for both Create and Edit)
  const renderItemForm = () => (
    <div className="space-y-6">
      {/* Basic Info */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Item ID</Label>
          <Input
            value={String(formData.item_id || '')}
            onChange={(e) => handleFieldChange('item_id', e.target.value)}
            placeholder="e.g., BasicSword"
            disabled={showEditDialog}
          />
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label>Name</Label>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => generateWithAI('name')}
              disabled={isGenerating !== null}
              className="h-6 text-xs"
            >
              {isGenerating === 'name' ? (
                <Loader2 className="h-3 w-3 animate-spin mr-1" />
              ) : (
                <Wand2 className="h-3 w-3 mr-1" />
              )}
              Generate
            </Button>
          </div>
          <Input
            value={String(formData.name || '')}
            onChange={(e) => handleFieldChange('name', e.target.value)}
            placeholder="e.g., Basic Sword"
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
            disabled={isGenerating !== null || !formData.name}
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
          placeholder="A mystical blade forged in ancient fires..."
          rows={3}
        />
      </div>

      {/* Type and Slot */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Item Type</Label>
          <Select
            value={String(formData.item_type || 'Equipment')}
            onValueChange={(v) => handleFieldChange('item_type', v)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ITEM_TYPES.map(type => (
                <SelectItem key={type.value} value={type.value}>
                  {type.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Equipment Slot</Label>
          <Select
            value={String(formData.equip_slot || 'None')}
            onValueChange={(v) => handleFieldChange('equip_slot', v)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {EQUIPMENT_SLOTS.map(slot => (
                <SelectItem key={slot.value} value={slot.value}>
                  {slot.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Rarity and Stack */}
      <div className="grid grid-cols-3 gap-4">
        <div className="space-y-2">
          <Label>Rarity</Label>
          <Select
            value={String(formData.rarity || 'Common')}
            onValueChange={(v) => handleFieldChange('rarity', v)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {RARITIES.map(r => (
                <SelectItem key={r.value} value={r.value}>
                  <div className="flex items-center gap-2">
                    <div className={`w-3 h-3 rounded-full ${r.color}`} />
                    {r.label}
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Max Stack</Label>
          <Input
            type="number"
            value={Number(formData.max_stack) || 1}
            onChange={(e) => handleFieldChange('max_stack', parseInt(e.target.value) || 1)}
            min={1}
          />
        </div>
        <div className="space-y-2">
          <Label>Item Level</Label>
          <Input
            type="number"
            value={Number(formData.item_level) || 1}
            onChange={(e) => handleFieldChange('item_level', parseInt(e.target.value) || 1)}
            min={1}
          />
        </div>
      </div>

      {/* Level Requirement */}
      <div className="space-y-2">
        <Label>Level Requirement</Label>
        <div className="flex items-center gap-4">
          <Slider
            value={[Number(formData.level_requirement) || 0]}
            min={0}
            max={100}
            step={1}
            onValueChange={([v]) => handleFieldChange('level_requirement', v)}
            className="flex-1"
          />
          <Input
            type="number"
            value={Number(formData.level_requirement) || 0}
            onChange={(e) => handleFieldChange('level_requirement', parseInt(e.target.value) || 0)}
            className="w-20"
            min={0}
          />
        </div>
      </div>

      <Separator />

      {/* Base Stats Editor */}
      <StatsEditor
        stats={(formData.base_stats as Record<string, number>) || {}}
        onChange={(stats) => handleFieldChange('base_stats', stats)}
        label="Base Stats"
      />

      <Separator />

      {/* Stat Ranges Editor */}
      <StatRangesEditor
        ranges={(formData.stat_ranges as Record<string, { min: number; max: number }>) || {}}
        onChange={(ranges) => handleFieldChange('stat_ranges', ranges)}
      />

      <Separator />

      {/* Image Prompt with AI */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label>Image Generation Prompt</Label>
          <div className="flex items-center gap-1">
            {String(formData.image_prompt || '').length > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => copyToClipboard(String(formData.image_prompt), 'image_prompt')}
                className="h-6 text-xs"
              >
                {copiedField === 'image_prompt' ? (
                  <Check className="h-3 w-3 mr-1 text-green-500" />
                ) : (
                  <Copy className="h-3 w-3 mr-1" />
                )}
                Copy
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => generateWithAI('image_prompt')}
              disabled={isGenerating !== null || !formData.name}
              className="h-6 text-xs"
            >
              {isGenerating === 'image_prompt' ? (
                <Loader2 className="h-3 w-3 animate-spin mr-1" />
              ) : (
                <Sparkles className="h-3 w-3 mr-1" />
              )}
              Generate
            </Button>
          </div>
        </div>
        <Textarea
          value={String(formData.image_prompt || '')}
          onChange={(e) => handleFieldChange('image_prompt', e.target.value)}
          placeholder="Detailed prompt for AI image generation..."
          rows={4}
          className="font-mono text-xs"
        />
        <p className="text-xs text-muted-foreground">
          Use the Copy button to send this prompt to your local AI image generator.
        </p>
      </div>
    </div>
  );

  if (isLoading) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <div className="flex flex-col items-center gap-2">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          <p className="text-sm text-muted-foreground">Loading item templates...</p>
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
            Failed to load item templates. Make sure the `item_template` table exists.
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
            <Sword className="h-8 w-8 text-primary" />
            Item Templates
          </h1>
          <p className="text-muted-foreground">
            Manage game item definitions, stats, and equipment slots
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={() => refetch()} variant="outline">
            <RefreshCw className="mr-2 h-4 w-4" />
            Refresh
          </Button>
          <Button onClick={handleOpenCreate}>
            <Plus className="mr-2 h-4 w-4" />
            Create Item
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
                  placeholder="Search by name or ID..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-muted-foreground" />
              
              <Select value={filterType} onValueChange={setFilterType}>
                <SelectTrigger className="w-[130px]">
                  <SelectValue placeholder="Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  {ITEM_TYPES.map(t => (
                    <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={filterSlot} onValueChange={setFilterSlot}>
                <SelectTrigger className="w-[130px]">
                  <SelectValue placeholder="Slot" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Slots</SelectItem>
                  {EQUIPMENT_SLOTS.map(s => (
                    <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              
              <Select value={filterRarity} onValueChange={setFilterRarity}>
                <SelectTrigger className="w-[130px]">
                  <SelectValue placeholder="Rarity" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Rarities</SelectItem>
                  {RARITIES.map(r => (
                    <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div className="text-sm text-muted-foreground">
              {filteredItems.length} of {allItems.length} items
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Items Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[200px]">Name</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Slot</TableHead>
                <TableHead>Rarity</TableHead>
                <TableHead className="text-center">Stack</TableHead>
                <TableHead className="text-center">iLvl</TableHead>
                <TableHead className="text-center">Req</TableHead>
                <TableHead>Stats</TableHead>
                <TableHead className="w-[80px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredItems.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="h-24 text-center">
                    <div className="flex flex-col items-center justify-center">
                      <Package className="mb-2 h-8 w-8 text-muted-foreground" />
                      <p className="text-muted-foreground">
                        {allItems.length === 0 
                          ? 'No items found. Create your first item template.'
                          : 'No items match your filters.'}
                      </p>
                      {allItems.length === 0 && (
                        <Button onClick={handleOpenCreate} variant="outline" className="mt-2">
                          <Plus className="mr-2 h-4 w-4" />
                          Create First Item
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                filteredItems.map((item: Record<string, unknown>, index: number) => {
                  const rarity = getRarityInfo(String(item.rarity || 'Common'));
                  const baseStats = parseStats(item.base_stats);
                  
                  return (
                    <TableRow key={String(item.item_id) || index} className="group">
                      <TableCell>
                        <div>
                          <p className="font-medium">{String(item.name || 'Unknown')}</p>
                          <p className="text-xs text-muted-foreground font-mono">{String(item.item_id || '')}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{String(item.item_type || '—')}</Badge>
                      </TableCell>
                      <TableCell>
                        {item.equip_slot && item.equip_slot !== 'None' ? (
                          <Badge variant="secondary">{String(item.equip_slot)}</Badge>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge className={`${rarity.color} text-white`}>
                          {rarity.label}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-center">{String(item.max_stack || 1)}</TableCell>
                      <TableCell className="text-center">{String(item.item_level || 1)}</TableCell>
                      <TableCell className="text-center">
                        {Number(item.level_requirement) > 0 ? String(item.level_requirement) : '—'}
                      </TableCell>
                      <TableCell>
                        <span className="text-sm text-muted-foreground truncate max-w-[200px] block">
                          {formatStats(baseStats)}
                        </span>
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <Button variant="ghost" size="icon" onClick={() => handleOpenEdit(item)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            onClick={() => handleOpenDelete(item)}
                            className="text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Create Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus className="h-5 w-5" />
              Create New Item
            </DialogTitle>
            <DialogDescription>
              Define a new item template with stats and equipment slot.
            </DialogDescription>
          </DialogHeader>
          
          <ScrollArea className="max-h-[60vh] pr-4">
            {renderItemForm()}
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
                  Create Item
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
              Edit Item
            </DialogTitle>
            <DialogDescription>
              Modify the item template properties and stats.
            </DialogDescription>
          </DialogHeader>
          
          <ScrollArea className="max-h-[60vh] pr-4">
            {renderItemForm()}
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
              Delete Item
            </DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this item? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          
          {selectedItem && (
            <div className="py-4">
              <Card>
                <CardContent className="pt-4">
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-lg ${getRarityInfo(String(selectedItem.rarity)).color} bg-opacity-20`}>
                      <Shield className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="font-medium">
                        {String(selectedItem.name)}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        ID: {String(selectedItem.item_id)}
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
                  Delete Item
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
