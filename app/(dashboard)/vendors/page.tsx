/**
 * Vendors Management Page
 * Manage vendor inventory and stock using reducers
 */

'use client';

import { useState, useMemo, useCallback } from 'react';
import { useTableData } from '@/hooks/use-table-data';
import { useReducers } from '@/hooks/use-reducers';
import { useReducerMetadata } from '@/hooks/use-reducer-metadata';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import {
  RefreshCw,
  AlertCircle,
  Plus,
  Pencil,
  Trash2,
  Store,
  Search,
  Loader2,
  Package,
  X,
  ShoppingCart,
} from 'lucide-react';
import { toast } from 'sonner';

const VENDOR_TABLE = 'vendor_inventory';
const STOCK_TABLE = 'vendor_stock';
const ITEM_TEMPLATE_TABLE = 'item_template';

// Item types for filtering
const ITEM_TYPES = [
  'Equipment',
  'Consumable',
  'Material',
  'SkillShard',
] as const;

// Parse JSON array safely
function parseJSONArray(value: unknown): string[] {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

// Format array to JSON string
function formatJSONArray(arr: string[]): string {
  return JSON.stringify(arr);
}

export default function VendorsPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [showStockDialog, setShowStockDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showDeleteStockDialog, setShowDeleteStockDialog] = useState(false);
  const [selectedVendor, setSelectedVendor] = useState<Record<string, unknown> | null>(null);
  const [selectedStock, setSelectedStock] = useState<Record<string, unknown> | null>(null);
  const [vendorFormData, setVendorFormData] = useState<Record<string, unknown>>({});
  const [stockFormData, setStockFormData] = useState<Record<string, unknown>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeTab, setActiveTab] = useState<'vendors' | 'stock'>('vendors');

  // Fetch data
  const { data: vendorsData, isLoading: isVendorsLoading, refetch: refetchVendors } = useTableData(VENDOR_TABLE, 1000);
  const { data: stockData, isLoading: isStockLoading, refetch: refetchStock } = useTableData(STOCK_TABLE, 10000);
  const { data: itemsData, isLoading: isItemsLoading } = useTableData(ITEM_TEMPLATE_TABLE, 10000);
  const { data: reducersData } = useReducers();
  const { data: reducerMetadata } = useReducerMetadata();

  const isLoading = isVendorsLoading || isStockLoading || isItemsLoading;
  const vendors = vendorsData?.rows || [];
  const stock = stockData?.rows || [];
  const items = itemsData?.rows || [];

  // Find reducers
  const registerVendorReducer = useMemo(() => {
    return reducersData?.reducers.find(r => r.name === 'register_vendor');
  }, [reducersData]);

  const updateVendorReducer = useMemo(() => {
    return reducersData?.reducers.find(r => 
      r.name === 'update_vendor' || 
      r.name === 'modify_vendor' ||
      r.name === 'edit_vendor'
    );
  }, [reducersData]);

  const addVendorStockReducer = useMemo(() => {
    return reducersData?.reducers.find(r => r.name === 'add_vendor_stock');
  }, [reducersData]);

  const removeVendorStockReducer = useMemo(() => {
    return reducersData?.reducers.find(r => 
      r.name === 'remove_vendor_stock' ||
      r.name === 'delete_vendor_stock' ||
      r.name === 'remove_stock'
    );
  }, [reducersData]);

  const refreshVendorStockReducer = useMemo(() => {
    return reducersData?.reducers.find(r => 
      r.name === 'refresh_vendor_random_stock' ||
      r.name === 'refresh_vendor_stock' ||
      r.name === 'refresh_stock'
    );
  }, [reducersData]);

  // Get reducer metadata to check required permissions
  const registerVendorMetadata = useMemo(() => {
    return reducerMetadata?.rows.find(r => r.reducer_name === 'register_vendor');
  }, [reducerMetadata]);

  const addVendorStockMetadata = useMemo(() => {
    return reducerMetadata?.rows.find(r => r.reducer_name === 'add_vendor_stock');
  }, [reducerMetadata]);

  // Filter vendors
  const filteredVendors = useMemo(() => {
    return vendors.filter((vendor: Record<string, unknown>) => {
      if (searchQuery) {
        const searchLower = searchQuery.toLowerCase();
        const name = String(vendor.vendor_name || '').toLowerCase();
        const id = String(vendor.vendor_id || '').toLowerCase();
        if (!name.includes(searchLower) && !id.includes(searchLower)) {
          return false;
        }
      }
      return true;
    });
  }, [vendors, searchQuery]);

  // Get stock for a vendor
  const getVendorStock = useCallback((vendorId: string) => {
    return stock.filter((s: Record<string, unknown>) => s.vendor_id === vendorId);
  }, [stock]);

  // Get item name by ID
  const getItemName = useCallback((itemId: string) => {
    const item = items.find((i: Record<string, unknown>) => i.item_id === itemId);
    return item ? String(item.name || itemId) : itemId;
  }, [items]);

  // Initialize vendor form
  const initializeVendorForm = useCallback((vendor?: Record<string, unknown>) => {
    if (vendor) {
      setVendorFormData({
        ...vendor,
        allowed_item_types: parseJSONArray(vendor.allowed_item_types),
        allowed_tags: parseJSONArray(vendor.allowed_tags),
      });
    } else {
      setVendorFormData({
        vendor_id: '',
        vendor_name: '',
        slots: 20,
        is_active: true,
        refresh_interval: 21600, // 6 hours
        last_refresh: 0,
        random_stock_count: 5,
        allowed_item_types: [],
        allowed_tags: [],
        max_item_level: 10,
        price_markup: 1.2,
        sell_price_ratio: 1.0,
      });
    }
  }, []);

  // Initialize stock form
  const initializeStockForm = useCallback((vendorId?: string, stockItem?: Record<string, unknown>) => {
    if (stockItem) {
      setStockFormData({
        ...stockItem,
      });
    } else {
      setStockFormData({
        vendor_id: vendorId || '',
        item_id: '',
        quantity: -1, // -1 = infinite
        buy_price: 0,
        sell_price: 0,
        is_random: false,
      });
    }
  }, []);

  // Handle vendor field change
  const handleVendorFieldChange = (name: string, value: unknown) => {
    setVendorFormData(prev => ({ ...prev, [name]: value }));
  };

  // Handle stock field change
  const handleStockFieldChange = (name: string, value: unknown) => {
    setStockFormData(prev => ({ ...prev, [name]: value }));
  };

  // Add/remove from array field
  const handleArrayFieldChange = (field: 'allowed_item_types' | 'allowed_tags', value: string, add: boolean) => {
    const current = parseJSONArray(vendorFormData[field] || []);
    const updated = add 
      ? [...current, value].filter((v, i, arr) => arr.indexOf(v) === i) // Add and dedupe
      : current.filter(v => v !== value); // Remove
    handleVendorFieldChange(field, updated);
  };

  // Call reducer
  const callReducer = async (reducerName: string, params: unknown[]) => {
    const response = await fetch('/api/reducers/call', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reducer: reducerName, params }),
    });

    if (!response.ok) {
      let result;
      try {
        result = await response.json();
      } catch {
        // If JSON parsing fails, try to get text
        const errorText = await response.text().catch(() => 'Unknown error');
        throw new Error(`HTTP ${response.status}: ${errorText || response.statusText}`);
      }

      // Build comprehensive error message
      const errorParts: string[] = [];
      if (result.error) errorParts.push(result.error);
      if (result.details) errorParts.push(result.details);
      if (result.message) errorParts.push(result.message);
      
      const errorMessage = errorParts.length > 0 
        ? errorParts.join(' - ')
        : `HTTP ${response.status}: ${response.statusText || 'Unknown error'}`;

      // Check for authentication issues
      if (result.needsAuth || response.status === 401 || response.status === 403 || errorMessage.toLowerCase().includes('authenticate')) {
        // Include all error details from the API
        const authError = new Error(result.details || result.error || errorMessage);
        (authError as any).needsAuth = true;
        (authError as any).originalMessage = errorMessage;
        (authError as any).reducerRequiredRole = result.reducerRequiredRole;
        (authError as any).suggestion = result.suggestion;
        throw authError;
      }

      throw new Error(errorMessage);
    }

    return response.json();
  };

  // Create vendor
  const handleCreateVendor = async () => {
    if (!registerVendorReducer) {
      toast.error('register_vendor reducer not found');
      return;
    }

    // Validate required fields
    if (!vendorFormData.vendor_id || !vendorFormData.vendor_name) {
      toast.error('Vendor ID and Name are required');
      return;
    }

    setIsSubmitting(true);
    try {
      // Build params matching reducer signature exactly
      // register_vendor(vendor_id, vendor_name, slots, refresh_interval, random_stock_count, 
      //                allowed_item_types, allowed_tags, max_item_level, price_markup, sell_price_ratio)
      const params = [
        String(vendorFormData.vendor_id || '').trim(),
        String(vendorFormData.vendor_name || '').trim(),
        Number(vendorFormData.slots || 20),
        Number(vendorFormData.refresh_interval || 21600), // u64
        Number(vendorFormData.random_stock_count || 5),
        formatJSONArray(parseJSONArray(vendorFormData.allowed_item_types)), // JSON string
        formatJSONArray(parseJSONArray(vendorFormData.allowed_tags)), // JSON string
        Number(vendorFormData.max_item_level || 10),
        Number(vendorFormData.price_markup || 1.2), // f32
        Number(vendorFormData.sell_price_ratio || 1.0), // f32
      ];

      console.log('[Vendor] Calling register_vendor with params:', {
        reducer: 'register_vendor',
        params,
        paramCount: params.length,
        expectedCount: registerVendorReducer.params.length,
        reducerParams: registerVendorReducer.params,
      });

      await callReducer('register_vendor', params);
      toast.success('Vendor created successfully!');
      setShowCreateDialog(false);
      refetchVendors();
    } catch (error) {
      console.error('Create vendor error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      const errorDetails = error as any;
      const needsAuth = errorDetails?.needsAuth || errorMessage.toLowerCase().includes('authenticate');
      
      if (needsAuth) {
        const roleInfo = errorDetails?.reducerRequiredRole 
          ? `This reducer requires "${errorDetails.reducerRequiredRole}" permissions. `
          : 'This reducer requires database owner authentication. ';
        const suggestion = errorDetails?.suggestion || errorDetails?.originalMessage || 'Set SPACETIME_AUTH_TOKEN in .env.local and restart the server.';
        
        toast.error('Authentication Required', {
          description: roleInfo + suggestion,
          duration: 15000,
        });
      } else {
        toast.error('Failed to create vendor', {
          description: errorMessage,
          duration: 10000,
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Update vendor
  const handleUpdateVendor = async () => {
    if (!registerVendorReducer) {
      toast.error('register_vendor reducer not found');
      return;
    }

    // Validate required fields
    if (!vendorFormData.vendor_id || !vendorFormData.vendor_name) {
      toast.error('Vendor ID and Name are required');
      return;
    }

    setIsSubmitting(true);
    try {
      // Try using register_vendor reducer first
      // If it fails with "already exists", that's expected for updates - use SQL UPDATE as fallback
      try {
        const params = [
          String(vendorFormData.vendor_id || '').trim(),
          String(vendorFormData.vendor_name || '').trim(),
          Number(vendorFormData.slots || 20),
          Number(vendorFormData.refresh_interval || 21600),
          Number(vendorFormData.random_stock_count || 5),
          formatJSONArray(parseJSONArray(vendorFormData.allowed_item_types)),
          formatJSONArray(parseJSONArray(vendorFormData.allowed_tags)),
          Number(vendorFormData.max_item_level || 10),
          Number(vendorFormData.price_markup || 1.2),
          Number(vendorFormData.sell_price_ratio || 1.0),
        ];

        await callReducer('register_vendor', params);
        toast.success('Vendor updated successfully!');
        setShowEditDialog(false);
        refetchVendors();
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        
        // If the error is "already exists", that's expected for updates
        // Fall back to SQL UPDATE
        if (errorMessage.toLowerCase().includes('already exists') || 
            errorMessage.toLowerCase().includes('duplicate') ||
            errorMessage.toLowerCase().includes('exists')) {
          
          console.log('[Vendor] Reducer says vendor exists, using SQL UPDATE instead');
          
          // Use SQL UPDATE instead
          const escapedVendorId = String(vendorFormData.vendor_id || '').replace(/'/g, "''");
          const escapedVendorName = String(vendorFormData.vendor_name || '').replace(/'/g, "''");
          const escapedItemTypes = formatJSONArray(parseJSONArray(vendorFormData.allowed_item_types)).replace(/'/g, "''");
          const escapedTags = formatJSONArray(parseJSONArray(vendorFormData.allowed_tags)).replace(/'/g, "''");
          
          const sql = `UPDATE ${VENDOR_TABLE} SET 
            vendor_name = '${escapedVendorName}',
            slots = ${Number(vendorFormData.slots || 20)},
            refresh_interval = ${Number(vendorFormData.refresh_interval || 21600)},
            random_stock_count = ${Number(vendorFormData.random_stock_count || 5)},
            allowed_item_types = '${escapedItemTypes}',
            allowed_tags = '${escapedTags}',
            max_item_level = ${Number(vendorFormData.max_item_level || 10)},
            price_markup = ${Number(vendorFormData.price_markup || 1.2)},
            sell_price_ratio = ${Number(vendorFormData.sell_price_ratio || 1.0)},
            is_active = ${Boolean(vendorFormData.is_active)}
            WHERE vendor_id = '${escapedVendorId}'`;

          const response = await fetch('/api/sql/query', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sql, maxRows: 1 }),
          });

          if (!response.ok) {
            const err = await response.json().catch(() => ({}));
            throw new Error(err.details || err.error || 'SQL update failed');
          }

          toast.success('Vendor updated successfully!');
          setShowEditDialog(false);
          refetchVendors();
        } else {
          // Re-throw other errors (like auth errors)
          throw error;
        }
      }
    } catch (error) {
      console.error('Update vendor error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      const errorDetails = error as any;
      const needsAuth = errorDetails?.needsAuth || errorMessage.toLowerCase().includes('authenticate');
      
      if (needsAuth) {
        const roleInfo = errorDetails?.reducerRequiredRole 
          ? `This reducer requires "${errorDetails.reducerRequiredRole}" permissions. `
          : 'This reducer requires database owner authentication. ';
        const suggestion = errorDetails?.suggestion || errorDetails?.originalMessage || 'Set SPACETIME_AUTH_TOKEN in .env.local and restart the server.';
        
        toast.error('Authentication Required', {
          description: roleInfo + suggestion,
          duration: 15000,
        });
      } else {
        toast.error('Failed to update vendor', {
          description: errorMessage,
          duration: 10000,
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Add stock
  const handleAddStock = async () => {
    if (!addVendorStockReducer) {
      toast.error('add_vendor_stock reducer not found');
      return;
    }

    setIsSubmitting(true);
    try {
      // Build params matching reducer signature: (vendor_id, item_id, quantity, buy_price, sell_price)
      // i64 types are passed as numbers (SpacetimeDB HTTP API handles conversion)
      const params = [
        String(stockFormData.vendor_id || ''),
        String(stockFormData.item_id || ''),
        Number(stockFormData.quantity || -1),
        Number(stockFormData.buy_price || 0), // i64
        Number(stockFormData.sell_price || 0), // i64
      ];

      await callReducer('add_vendor_stock', params);
      toast.success('Stock added successfully!');
      setShowStockDialog(false);
      refetchStock();
    } catch (error) {
      console.error('Add stock error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      const errorDetails = error as any;
      const needsAuth = errorDetails?.needsAuth || errorMessage.toLowerCase().includes('authenticate');
      
      if (needsAuth) {
        const roleInfo = errorDetails?.reducerRequiredRole 
          ? `This reducer requires "${errorDetails.reducerRequiredRole}" permissions. `
          : 'This reducer requires database owner authentication. ';
        const suggestion = errorDetails?.suggestion || errorDetails?.originalMessage || 'Set SPACETIME_AUTH_TOKEN in .env.local and restart the server.';
        
        toast.error('Authentication Required', {
          description: roleInfo + suggestion,
          duration: 15000,
        });
      } else {
        toast.error('Failed to add stock', {
          description: errorMessage,
          duration: 10000,
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Remove stock item
  const handleRemoveStock = async () => {
    if (!selectedStock) return;
    setIsSubmitting(true);
    try {
      // Try using reducer first if available
      if (removeVendorStockReducer) {
        const stockId = Number(selectedStock.stock_id);
        await callReducer(removeVendorStockReducer.name, [stockId]);
        toast.success('Stock removed successfully!');
      } else {
        // Fall back to SQL DELETE
        const stockId = String(selectedStock.stock_id || '').replace(/'/g, "''");
        await fetch('/api/sql/query', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            sql: `DELETE FROM ${STOCK_TABLE} WHERE stock_id = ${stockId}`,
            maxRows: 1 
          }),
        });
        toast.success('Stock removed successfully!');
      }
      
      setShowDeleteStockDialog(false);
      setSelectedStock(null);
      refetchStock();
    } catch (error) {
      console.error('Remove stock error:', error);
      toast.error('Failed to remove stock', {
        description: error instanceof Error ? error.message : 'Unknown error',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Refresh vendor random stock
  const handleRefreshVendorStock = async (vendorId: string) => {
    if (!refreshVendorStockReducer) {
      toast.error('refresh_vendor_random_stock reducer not found');
      return;
    }

    setIsSubmitting(true);
    try {
      await callReducer('refresh_vendor_random_stock', [vendorId]);
      toast.success('Vendor stock refreshed! Random items regenerated.');
      refetchStock();
    } catch (error) {
      console.error('Refresh stock error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      const errorDetails = error as any;
      const needsAuth = errorDetails?.needsAuth || errorMessage.toLowerCase().includes('authenticate');
      
      if (needsAuth) {
        toast.error('Authentication Required', {
          description: 'This reducer requires authentication. Set SPACETIME_AUTH_TOKEN in .env.local and restart the server.',
          duration: 15000,
        });
      } else {
        toast.error('Failed to refresh stock', {
          description: errorMessage,
          duration: 10000,
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete vendor (via SQL)
  const handleDeleteVendor = async () => {
    if (!selectedVendor) return;
    setIsSubmitting(true);
    try {
      const vendorId = String(selectedVendor.vendor_id || '').replace(/'/g, "''");
      
      // Delete stock first
      await fetch('/api/sql/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          sql: `DELETE FROM ${STOCK_TABLE} WHERE vendor_id = '${vendorId}'`,
          maxRows: 1 
        }),
      });

      // Delete vendor
      await fetch('/api/sql/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          sql: `DELETE FROM ${VENDOR_TABLE} WHERE vendor_id = '${vendorId}'`,
          maxRows: 1 
        }),
      });

      toast.success('Vendor deleted successfully!');
      setShowDeleteDialog(false);
      setSelectedVendor(null);
      refetchVendors();
      refetchStock();
    } catch (error) {
      console.error('Delete error:', error);
      toast.error('Failed to delete vendor', {
        description: error instanceof Error ? error.message : 'Unknown error',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Render vendor form
  const renderVendorForm = () => (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Vendor ID *</Label>
          <Input
            value={String(vendorFormData.vendor_id || '')}
            onChange={(e) => handleVendorFieldChange('vendor_id', e.target.value)}
            placeholder="e.g., potion_shop"
            disabled={showEditDialog}
          />
        </div>
        <div className="space-y-2">
          <Label>Vendor Name *</Label>
          <Input
            value={String(vendorFormData.vendor_name || '')}
            onChange={(e) => handleVendorFieldChange('vendor_name', e.target.value)}
            placeholder="e.g., Potion Merchant"
          />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div className="space-y-2">
          <Label>Slots *</Label>
          <Input
            type="number"
            value={String(vendorFormData.slots || 20)}
            onChange={(e) => handleVendorFieldChange('slots', parseInt(e.target.value) || 20)}
          />
        </div>
        <div className="space-y-2">
          <Label>Refresh Interval (seconds) *</Label>
          <Input
            type="number"
            value={String(vendorFormData.refresh_interval || 21600)}
            onChange={(e) => handleVendorFieldChange('refresh_interval', parseInt(e.target.value) || 21600)}
            placeholder="21600 = 6 hours"
          />
        </div>
        <div className="space-y-2">
          <Label>Random Stock Count *</Label>
          <Input
            type="number"
            value={String(vendorFormData.random_stock_count || 5)}
            onChange={(e) => handleVendorFieldChange('random_stock_count', parseInt(e.target.value) || 5)}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Max Item Level *</Label>
          <Input
            type="number"
            value={String(vendorFormData.max_item_level || 10)}
            onChange={(e) => handleVendorFieldChange('max_item_level', parseInt(e.target.value) || 10)}
          />
        </div>
        <div className="space-y-2">
          <Label>Price Markup *</Label>
          <Input
            type="number"
            step="0.1"
            value={String(vendorFormData.price_markup || 1.2)}
            onChange={(e) => handleVendorFieldChange('price_markup', parseFloat(e.target.value) || 1.2)}
            placeholder="1.2 = 20% markup"
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label>Sell Price Ratio *</Label>
        <Input
          type="number"
          step="0.1"
          value={String(vendorFormData.sell_price_ratio || 1.0)}
          onChange={(e) => handleVendorFieldChange('sell_price_ratio', parseFloat(e.target.value) || 1.0)}
          placeholder="1.0 = 100% of base price"
        />
      </div>

      <div className="space-y-2">
        <Label>Allowed Item Types</Label>
        <div className="flex flex-wrap gap-2">
          {ITEM_TYPES.map(type => {
            const current = parseJSONArray(vendorFormData.allowed_item_types);
            const isSelected = current.includes(type);
            return (
              <Button
                key={type}
                type="button"
                variant={isSelected ? 'default' : 'outline'}
                size="sm"
                onClick={() => handleArrayFieldChange('allowed_item_types', type, !isSelected)}
              >
                {type}
                {isSelected && <X className="ml-1 h-3 w-3" />}
              </Button>
            );
          })}
        </div>
        <p className="text-xs text-muted-foreground">
          Selected: {parseJSONArray(vendorFormData.allowed_item_types).join(', ') || 'None (all types allowed)'}
        </p>
      </div>

      <div className="space-y-2">
        <Label>Allowed Tags</Label>
        <Input
          value={parseJSONArray(vendorFormData.allowed_tags).join(', ')}
          onChange={(e) => {
            const tags = e.target.value.split(',').map(t => t.trim()).filter(Boolean);
            handleVendorFieldChange('allowed_tags', tags);
          }}
          placeholder="Potion, Healing, Fire (comma-separated)"
        />
        <p className="text-xs text-muted-foreground">
          Enter tags separated by commas. Empty = all tags allowed
        </p>
      </div>

      <div className="flex items-center space-x-2">
        <Switch
          id="is_active"
          checked={Boolean(vendorFormData.is_active)}
          onCheckedChange={(checked) => handleVendorFieldChange('is_active', checked)}
        />
        <Label htmlFor="is_active">Vendor is active</Label>
      </div>
    </div>
  );

  // Render stock form
  const renderStockForm = () => (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label>Vendor ID *</Label>
        <Select
          value={String(stockFormData.vendor_id || '')}
          onValueChange={(value) => handleStockFieldChange('vendor_id', value)}
        >
          <SelectTrigger>
            <SelectValue placeholder="Select vendor" />
          </SelectTrigger>
          <SelectContent>
            {vendors.map((vendor: Record<string, unknown>) => (
              <SelectItem key={String(vendor.vendor_id)} value={String(vendor.vendor_id)}>
                {String(vendor.vendor_name || vendor.vendor_id)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label>Item *</Label>
        <Select
          value={String(stockFormData.item_id || '')}
          onValueChange={(value) => handleStockFieldChange('item_id', value)}
        >
          <SelectTrigger>
            <SelectValue placeholder="Select item" />
          </SelectTrigger>
          <SelectContent>
            {items.map((item: Record<string, unknown>) => (
              <SelectItem key={String(item.item_id)} value={String(item.item_id)}>
                {String(item.name || item.item_id)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div className="space-y-2">
          <Label>Quantity *</Label>
          <Input
            type="number"
            value={String(stockFormData.quantity || -1)}
            onChange={(e) => handleStockFieldChange('quantity', parseInt(e.target.value) || -1)}
            placeholder="-1 = infinite"
          />
        </div>
        <div className="space-y-2">
          <Label>Buy Price *</Label>
          <Input
            type="number"
            value={String(stockFormData.buy_price || 0)}
            onChange={(e) => handleStockFieldChange('buy_price', parseInt(e.target.value) || 0)}
          />
        </div>
        <div className="space-y-2">
          <Label>Sell Price *</Label>
          <Input
            type="number"
            value={String(stockFormData.sell_price || 0)}
            onChange={(e) => handleStockFieldChange('sell_price', parseInt(e.target.value) || 0)}
          />
        </div>
      </div>

      <div className="flex items-center space-x-2">
        <Switch
          id="is_random"
          checked={Boolean(stockFormData.is_random)}
          onCheckedChange={(checked) => handleStockFieldChange('is_random', checked)}
        />
        <Label htmlFor="is_random">Is Random Stock (cleared on refresh)</Label>
      </div>
    </div>
  );

  if (isLoading) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <div className="flex flex-col items-center gap-2">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          <p className="text-sm text-muted-foreground">Loading vendors...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Store className="h-8 w-8" />
            Vendors
          </h1>
          <p className="text-muted-foreground mt-1">
            Manage vendor inventory and stock
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!registerVendorReducer && (
            <Alert variant="destructive" className="mr-2">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription className="text-xs">
                register_vendor reducer not found
              </AlertDescription>
            </Alert>
          )}
          <Button onClick={() => {
            initializeVendorForm();
            setShowCreateDialog(true);
          }} disabled={!registerVendorReducer}>
            <Plus className="mr-2 h-4 w-4" />
            Create Vendor
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b">
        <Button
          variant={activeTab === 'vendors' ? 'default' : 'ghost'}
          onClick={() => setActiveTab('vendors')}
        >
          Vendors ({vendors.length})
        </Button>
        <Button
          variant={activeTab === 'stock' ? 'default' : 'ghost'}
          onClick={() => setActiveTab('stock')}
        >
          Stock ({stock.length})
        </Button>
      </div>

      {/* Vendors Tab */}
      {activeTab === 'vendors' && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Vendor Inventory</CardTitle>
                <CardDescription>Configure vendors and their settings</CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search vendors..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-8 w-64"
                  />
                </div>
                <Button variant="outline" size="sm" onClick={() => refetchVendors()}>
                  <RefreshCw className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {filteredVendors.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                {searchQuery ? 'No vendors found matching your search' : 'No vendors found. Create one to get started.'}
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>ID</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Slots</TableHead>
                    <TableHead>Refresh</TableHead>
                    <TableHead>Random Stock</TableHead>
                    <TableHead>Item Types</TableHead>
                    <TableHead>Tags</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Stock Items</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredVendors.map((vendor: Record<string, unknown>) => {
                    const vendorStock = getVendorStock(String(vendor.vendor_id));
                    return (
                      <TableRow key={String(vendor.vendor_id)}>
                        <TableCell className="font-mono text-xs">{String(vendor.vendor_id)}</TableCell>
                        <TableCell className="font-medium">{String(vendor.vendor_name)}</TableCell>
                        <TableCell>{String(vendor.slots)}</TableCell>
                        <TableCell>{String(Math.floor(Number(vendor.refresh_interval || 0) / 3600))}h</TableCell>
                        <TableCell>{String(vendor.random_stock_count)}</TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1">
                            {parseJSONArray(vendor.allowed_item_types).slice(0, 2).map((type: string) => (
                              <Badge key={type} variant="secondary" className="text-xs">
                                {type}
                              </Badge>
                            ))}
                            {parseJSONArray(vendor.allowed_item_types).length > 2 && (
                              <Badge variant="secondary" className="text-xs">
                                +{parseJSONArray(vendor.allowed_item_types).length - 2}
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1">
                            {parseJSONArray(vendor.allowed_tags).slice(0, 2).map((tag: string) => (
                              <Badge key={tag} variant="outline" className="text-xs">
                                {tag}
                              </Badge>
                            ))}
                            {parseJSONArray(vendor.allowed_tags).length > 2 && (
                              <Badge variant="outline" className="text-xs">
                                +{parseJSONArray(vendor.allowed_tags).length - 2}
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={vendor.is_active ? 'default' : 'secondary'}>
                            {vendor.is_active ? 'Active' : 'Inactive'}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setSelectedVendor(vendor);
                                initializeStockForm(String(vendor.vendor_id));
                                setShowStockDialog(true);
                              }}
                            >
                              <Package className="h-4 w-4 mr-1" />
                              {vendorStock.length}
                            </Button>
                            {refreshVendorStockReducer && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleRefreshVendorStock(String(vendor.vendor_id))}
                                title="Refresh random stock"
                              >
                                <RefreshCw className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setSelectedVendor(vendor);
                                initializeVendorForm(vendor);
                                setShowEditDialog(true);
                              }}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setSelectedVendor(vendor);
                                setShowDeleteDialog(true);
                              }}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      {/* Stock Tab */}
      {activeTab === 'stock' && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Vendor Stock</CardTitle>
                <CardDescription>Manage items available in vendor inventories</CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    initializeStockForm();
                    setShowStockDialog(true);
                  }}
                >
                  <Plus className="h-4 w-4 mr-1" />
                  Add Stock
                </Button>
                <Button variant="outline" size="sm" onClick={() => refetchStock()}>
                  <RefreshCw className="h-4 w-4" />
                </Button>
              </div>
            </div>
            {refreshVendorStockReducer && (
              <Alert className="mt-4">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription className="text-xs">
                  <strong>Random Stock:</strong> Random stock items are generated by the <code className="bg-muted px-1 py-0.5 rounded">refresh_vendor_random_stock</code> reducer. 
                  Use the refresh button (🔄) next to each vendor's stock count to manually regenerate random items.
                </AlertDescription>
              </Alert>
            )}
          </CardHeader>
          <CardContent>
            {stock.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No stock items found. Add stock to vendors to get started.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Vendor</TableHead>
                    <TableHead>Item</TableHead>
                    <TableHead>Quantity</TableHead>
                    <TableHead>Buy Price</TableHead>
                    <TableHead>Sell Price</TableHead>
                    <TableHead>Random</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {stock.map((stockItem: Record<string, unknown>) => (
                    <TableRow key={String(stockItem.stock_id)}>
                      <TableCell className="font-mono text-xs">{String(stockItem.vendor_id)}</TableCell>
                      <TableCell>{getItemName(String(stockItem.item_id))}</TableCell>
                      <TableCell>
                        {Number(stockItem.quantity) === -1 ? (
                          <Badge variant="secondary">Infinite</Badge>
                        ) : (
                          String(stockItem.quantity)
                        )}
                      </TableCell>
                      <TableCell>{String(stockItem.buy_price)}</TableCell>
                      <TableCell>{String(stockItem.sell_price)}</TableCell>
                      <TableCell>
                        <Badge variant={stockItem.is_random ? 'default' : 'secondary'}>
                          {stockItem.is_random ? 'Yes' : 'No'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setSelectedStock(stockItem);
                            setShowDeleteStockDialog(true);
                          }}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      {/* Create Vendor Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh]">
          <DialogHeader>
            <DialogTitle>Create New Vendor</DialogTitle>
            <DialogDescription>
              Configure a new vendor with inventory settings
            </DialogDescription>
          </DialogHeader>
          {!registerVendorReducer && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                register_vendor reducer not found. Please ensure it exists in your SpacetimeDB module.
              </AlertDescription>
            </Alert>
          )}
          {registerVendorReducer && (
            <>
              <div className="text-xs text-muted-foreground mb-2">
                Reducer: {registerVendorReducer.name} ({registerVendorReducer.params.length} params)
              </div>
              {registerVendorMetadata ? (
                <Alert className="mb-4" variant={registerVendorMetadata.required_role === 'owner' ? 'destructive' : 'default'}>
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription className="text-xs">
                    <strong>Required Role:</strong> <code className="bg-muted px-1 py-0.5 rounded">{registerVendorMetadata.required_role || 'unknown'}</code>
                    {registerVendorMetadata.description && (
                      <> - {registerVendorMetadata.description}</>
                    )}
                    {registerVendorMetadata.required_role === 'owner' && (
                      <div className="mt-2">
                        This reducer requires <strong>owner</strong> authentication. 
                        Your token must be the database owner token for: <code className="bg-muted px-1 py-0.5 rounded">{process.env.NEXT_PUBLIC_SPACETIME_MODULE}</code>
                      </div>
                    )}
                  </AlertDescription>
                </Alert>
              ) : (
                <Alert className="mb-4">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription className="text-xs">
                    <strong>Note:</strong> This reducer likely requires owner authentication. 
                    Make sure <code className="bg-muted px-1 py-0.5 rounded">SPACETIME_AUTH_TOKEN</code> is set in your <code className="bg-muted px-1 py-0.5 rounded">.env.local</code> file.
                  </AlertDescription>
                </Alert>
              )}
            </>
          )}
          <ScrollArea className="max-h-[60vh] pr-4">
            {renderVendorForm()}
          </ScrollArea>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button onClick={handleCreateVendor} disabled={isSubmitting || !registerVendorReducer}>
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creating...
                </>
              ) : (
                <>
                  <Plus className="mr-2 h-4 w-4" />
                  Create Vendor
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Vendor Dialog */}
      <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh]">
          <DialogHeader>
            <DialogTitle>Edit Vendor</DialogTitle>
            <DialogDescription>
              Update vendor configuration
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="max-h-[60vh] pr-4">
            {renderVendorForm()}
          </ScrollArea>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEditDialog(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button onClick={handleUpdateVendor} disabled={isSubmitting || !registerVendorReducer}>
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Updating...
                </>
              ) : (
                <>
                  <Pencil className="mr-2 h-4 w-4" />
                  Update Vendor
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Stock Dialog */}
      <Dialog open={showStockDialog} onOpenChange={setShowStockDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Add Vendor Stock</DialogTitle>
            <DialogDescription>
              Add an item to a vendor's inventory
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="max-h-[60vh] pr-4">
            {renderStockForm()}
          </ScrollArea>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowStockDialog(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button onClick={handleAddStock} disabled={isSubmitting || !addVendorStockReducer}>
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Adding...
                </>
              ) : (
                <>
                  <Plus className="mr-2 h-4 w-4" />
                  Add Stock
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Vendor Dialog */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Vendor</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete "{String(selectedVendor?.vendor_name || '')}"? This will also delete all associated stock.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeleteDialog(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeleteVendor} disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Deleting...
                </>
              ) : (
                <>
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Stock Dialog */}
      <Dialog open={showDeleteStockDialog} onOpenChange={setShowDeleteStockDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove Stock Item</DialogTitle>
            <DialogDescription>
              Are you sure you want to remove this stock item? {selectedStock?.is_random ? 'This is a random stock item and will be regenerated on refresh.' : ''}
            </DialogDescription>
          </DialogHeader>
          {selectedStock && (
            <div className="py-4 space-y-2 text-sm">
              <div><strong>Vendor:</strong> {String(selectedStock.vendor_id || '')}</div>
              <div><strong>Item:</strong> {getItemName(String(selectedStock.item_id || ''))}</div>
              <div><strong>Quantity:</strong> {Number(selectedStock.quantity) === -1 ? 'Infinite' : String(selectedStock.quantity || 0)}</div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeleteStockDialog(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleRemoveStock} disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Removing...
                </>
              ) : (
                <>
                  <Trash2 className="mr-2 h-4 w-4" />
                  Remove Stock
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
