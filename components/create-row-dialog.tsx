/**
 * Create Row Dialog Component
 * Dynamic form for creating new table rows with type-appropriate inputs
 * Supports using reducers when available
 */

'use client';

import { useState, useEffect, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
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
import { ScrollArea } from '@/components/ui/scroll-area';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, Plus, AlertCircle, Zap } from 'lucide-react';
import { toast } from 'sonner';
import { useReducers, type Reducer } from '@/hooks/use-reducers';

interface Column {
  name: string;
  dataType?: string;
  type?: string;
  isPrimary?: boolean;
  nullable?: boolean;
  defaultValue?: unknown;
}

interface CreateRowDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tableName: string;
  columns: Column[];
  onSuccess?: () => void;
}

/**
 * Check if a type is numeric
 */
function isNumericType(type: string): boolean {
  const t = type.toLowerCase();
  return /^(u8|u16|u32|u64|u128|i8|i16|i32|i64|i128|f32|f64|int|float|double|decimal|number)$/.test(t);
}

/**
 * Check if a type is boolean
 */
function isBooleanType(type: string): boolean {
  return type.toLowerCase() === 'bool' || type.toLowerCase() === 'boolean';
}

/**
 * Check if a type is a long text type
 */
function isTextType(type: string): boolean {
  const t = type.toLowerCase();
  return t === 'text' || t.includes('description') || t.includes('content');
}

/**
 * Check if a column type is a simple/primitive type
 */
function isSimpleType(colType: string): boolean {
  const type = colType.toLowerCase();
  const complexTypes = ['timestamp', 'identity', 'duration', 'struct', 'enum', 'complex', 'array', 'map'];
  return !complexTypes.some(complex => type.includes(complex));
}

/**
 * Get default value for a column type
 */
function getDefaultValue(column: Column): unknown {
  if (column.defaultValue !== undefined) {
    return column.defaultValue;
  }
  
  const colType = (column.dataType || column.type || 'string').toLowerCase();
  
  if (isBooleanType(colType)) return false;
  if (isNumericType(colType)) return 0;
  return '';
}

export function CreateRowDialog({
  open,
  onOpenChange,
  tableName,
  columns,
  onSuccess,
}: CreateRowDialogProps) {
  const [formData, setFormData] = useState<Record<string, unknown>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [useReducer, setUseReducer] = useState(false);
  const [selectedReducer, setSelectedReducer] = useState<string | null>(null);

  const { data: reducersData } = useReducers();

  // Find matching create reducers for this table
  const matchingReducers = useMemo(() => {
    if (!reducersData?.reducers) return [];
    
    const tableNameLower = tableName.toLowerCase();
    const patterns = [
      `create_${tableNameLower}`,
      `add_${tableNameLower}`,
      `insert_${tableNameLower}`,
      `new_${tableNameLower}`,
    ];
    
    return reducersData.reducers.filter(r => 
      patterns.some(pattern => r.name.toLowerCase().includes(pattern)) ||
      r.name.toLowerCase().includes(`create`) && r.name.toLowerCase().includes(tableNameLower.replace(/_/g, ''))
    );
  }, [reducersData, tableName]);

  // Initialize form data when dialog opens
  useEffect(() => {
    if (open) {
      const initialData: Record<string, unknown> = {};
      columns.forEach(col => {
        initialData[col.name] = getDefaultValue(col);
      });
      setFormData(initialData);
      setErrors({});
      setUseReducer(matchingReducers.length > 0);
      setSelectedReducer(matchingReducers[0]?.name || null);
    }
  }, [open, columns, matchingReducers]);

  const handleFieldChange = (columnName: string, value: unknown) => {
    setFormData(prev => ({
      ...prev,
      [columnName]: value,
    }));
    if (errors[columnName]) {
      setErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[columnName];
        return newErrors;
      });
    }
  };

  const buildInsertSQL = (): { sql: string; error?: string } => {
    // Filter to only simple type columns with values
    const insertColumns = columns.filter(col => {
      const colType = (col.dataType || col.type || '').toLowerCase();
      if (!isSimpleType(colType)) return false;
      
      const value = formData[col.name];
      // Skip empty optional fields
      if (col.nullable && (value === null || value === undefined || value === '')) {
        return false;
      }
      return true;
    });

    if (insertColumns.length === 0) {
      return { sql: '', error: 'No valid columns to insert' };
    }

    const columnNames = insertColumns.map(col => col.name).join(', ');
    const values = insertColumns.map(col => {
      const colType = (col.dataType || col.type || '').toLowerCase();
      const value = formData[col.name];

      if (value === null || value === undefined || value === '') {
        return 'NULL';
      }

      if (isBooleanType(colType)) {
        return value ? 'true' : 'false';
      }

      if (isNumericType(colType)) {
        return String(value);
      }

      // String value - escape quotes
      const escapedValue = String(value).replace(/'/g, "''");
      return `'${escapedValue}'`;
    }).join(', ');

    const sql = `INSERT INTO ${tableName} (${columnNames}) VALUES (${values})`;
    return { sql };
  };

  const handleSubmitWithReducer = async () => {
    if (!selectedReducer) {
      toast.error('Please select a reducer');
      return;
    }

    const reducer = matchingReducers.find(r => r.name === selectedReducer);
    if (!reducer) {
      toast.error('Reducer not found');
      return;
    }

    // Build parameters based on reducer's param definitions
    const params = reducer.params.map((param, idx) => {
      const paramName = param.name || `param_${idx}`;
      const value = formData[paramName];
      
      // Parse value based on type
      if (/^[ui]\d+$/.test(param.type)) {
        return parseInt(String(value), 10) || 0;
      }
      if (/^f\d+$/.test(param.type)) {
        return parseFloat(String(value)) || 0;
      }
      if (param.type === 'bool') {
        return Boolean(value);
      }
      return value || '';
    });

    const response = await fetch('/api/reducers/call', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        reducer: selectedReducer,
        params,
      }),
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || 'Failed to call reducer');
    }

    return result;
  };

  const handleSubmitWithSQL = async () => {
    const { sql, error } = buildInsertSQL();

    if (error) {
      toast.error(error);
      return;
    }

    const response = await fetch('/api/sql/query', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sql, maxRows: 1 }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      
      if (errorData.needsAuth) {
        throw new Error('AUTH_REQUIRED: ' + (errorData.details || 'Authentication token required'));
      }
      
      const errorDetails = errorData.details || errorData.error || '';
      if (errorDetails.includes('Only owners are authorized') || 
          errorDetails.includes('SQL DML') ||
          errorDetails.includes('not authorized')) {
        throw new Error('INSERT_NOT_SUPPORTED: SpacetimeDB requires insert operations to be implemented as reducers');
      }
      
      throw new Error(errorDetails || 'Failed to insert row');
    }

    return response.json();
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);
    setErrors({});

    try {
      if (useReducer && selectedReducer) {
        await handleSubmitWithReducer();
      } else {
        await handleSubmitWithSQL();
      }

      toast.success('Row created successfully');
      onOpenChange(false);
      onSuccess?.();
    } catch (error) {
      console.error('Create error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      if (errorMessage.includes('AUTH_REQUIRED')) {
        toast.error('🔑 Authentication Required', {
          description: 'INSERT operations require owner authentication. Set SPACETIME_AUTH_TOKEN in your environment.',
          duration: 10000,
        });
      } else if (errorMessage.includes('INSERT_NOT_SUPPORTED')) {
        toast.error('🔒 Reducer Required', {
          description: 'SpacetimeDB requires INSERT operations to be implemented as reducers for security.',
          duration: 10000,
        });
      } else {
        toast.error('Failed to create row', { description: errorMessage });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderField = (column: Column) => {
    const colType = (column.dataType || column.type || 'string').toLowerCase();
    const value = formData[column.name];
    const isReadOnly = !isSimpleType(colType);

    if (isBooleanType(colType)) {
      return (
        <div className="flex items-center space-x-2">
          <Switch
            id={column.name}
            checked={Boolean(value)}
            onCheckedChange={(checked) => handleFieldChange(column.name, checked)}
            disabled={isReadOnly}
          />
          <Label htmlFor={column.name} className="text-sm text-muted-foreground">
            {value ? 'true' : 'false'}
          </Label>
        </div>
      );
    }

    if (isNumericType(colType)) {
      return (
        <Input
          id={column.name}
          type="number"
          value={value !== null && value !== undefined ? String(value) : ''}
          onChange={(e) => {
            const numValue = e.target.value === '' ? null : Number(e.target.value);
            handleFieldChange(column.name, numValue);
          }}
          disabled={isReadOnly}
          placeholder={`Enter ${column.name}`}
          className={errors[column.name] ? 'border-destructive' : ''}
        />
      );
    }

    if (isTextType(colType) || column.name.toLowerCase().includes('description')) {
      return (
        <Textarea
          id={column.name}
          value={value !== null && value !== undefined ? String(value) : ''}
          onChange={(e) => handleFieldChange(column.name, e.target.value)}
          disabled={isReadOnly}
          rows={3}
          placeholder={`Enter ${column.name}`}
          className={errors[column.name] ? 'border-destructive' : ''}
        />
      );
    }

    if (!isSimpleType(colType)) {
      return (
        <div className="space-y-1">
          <Input
            id={column.name}
            placeholder="Complex type - will be auto-generated"
            disabled
            className="font-mono text-xs bg-muted"
          />
          <p className="text-xs text-muted-foreground">
            Complex type ({colType}) - will use default/auto-generated value
          </p>
        </div>
      );
    }

    return (
      <Input
        id={column.name}
        type="text"
        value={value !== null && value !== undefined ? String(value) : ''}
        onChange={(e) => handleFieldChange(column.name, e.target.value)}
        disabled={isReadOnly}
        placeholder={`Enter ${column.name}`}
        className={errors[column.name] ? 'border-destructive' : ''}
      />
    );
  };

  const currentReducer = matchingReducers.find(r => r.name === selectedReducer);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Create New Row
            <Badge variant="outline" className="font-mono">
              {tableName}
            </Badge>
          </DialogTitle>
          <DialogDescription>
            Fill in the values below to create a new row in the table.
          </DialogDescription>
        </DialogHeader>

        {/* Reducer Toggle */}
        {matchingReducers.length > 0 && (
          <div className="space-y-3 pb-2 border-b">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Zap className={`h-4 w-4 ${useReducer ? 'text-yellow-500' : 'text-muted-foreground'}`} />
                <Label htmlFor="use-reducer" className="font-medium">
                  Use Reducer
                </Label>
              </div>
              <Switch
                id="use-reducer"
                checked={useReducer}
                onCheckedChange={setUseReducer}
              />
            </div>
            
            {useReducer && (
              <div className="space-y-2">
                <Label className="text-sm text-muted-foreground">Select reducer:</Label>
                <Select value={selectedReducer || ''} onValueChange={setSelectedReducer}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a reducer" />
                  </SelectTrigger>
                  <SelectContent>
                    {matchingReducers.map(r => (
                      <SelectItem key={r.name} value={r.name}>
                        {r.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {currentReducer && (
                  <Alert>
                    <AlertDescription className="text-xs">
                      Parameters: {currentReducer.params.map(p => `${p.name || 'unnamed'}: ${p.type}`).join(', ') || 'none'}
                    </AlertDescription>
                  </Alert>
                )}
              </div>
            )}
          </div>
        )}

        <ScrollArea className="max-h-[50vh] pr-4">
          <div className="space-y-4 py-4">
            {(useReducer && currentReducer ? 
              // Show reducer params
              currentReducer.params.map((param, idx) => {
                const paramName = param.name || `param_${idx}`;
                return (
                  <div key={paramName} className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Label htmlFor={paramName} className="font-medium">
                        {paramName}
                      </Label>
                      <Badge variant="outline" className="text-xs">
                        {param.type}
                      </Badge>
                    </div>
                    {isBooleanType(param.type) ? (
                      <div className="flex items-center space-x-2">
                        <Switch
                          id={paramName}
                          checked={Boolean(formData[paramName])}
                          onCheckedChange={(checked) => handleFieldChange(paramName, checked)}
                        />
                        <Label className="text-sm text-muted-foreground">
                          {formData[paramName] ? 'true' : 'false'}
                        </Label>
                      </div>
                    ) : isNumericType(param.type) ? (
                      <Input
                        id={paramName}
                        type="number"
                        value={formData[paramName] !== undefined ? String(formData[paramName]) : ''}
                        onChange={(e) => handleFieldChange(paramName, e.target.value === '' ? null : Number(e.target.value))}
                        placeholder={`Enter ${paramName}`}
                      />
                    ) : (
                      <Input
                        id={paramName}
                        type="text"
                        value={formData[paramName] !== undefined ? String(formData[paramName]) : ''}
                        onChange={(e) => handleFieldChange(paramName, e.target.value)}
                        placeholder={`Enter ${paramName}`}
                      />
                    )}
                  </div>
                );
              })
              : 
              // Show table columns
              columns.map((column) => (
                <div key={column.name} className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Label htmlFor={column.name} className="font-medium">
                      {column.name}
                    </Label>
                    {column.isPrimary && (
                      <Badge variant="default" className="text-xs">PK</Badge>
                    )}
                    <Badge variant="outline" className="text-xs">
                      {column.dataType || column.type}
                    </Badge>
                    {column.nullable && (
                      <span className="text-xs text-muted-foreground">optional</span>
                    )}
                  </div>
                  {renderField(column)}
                  {errors[column.name] && (
                    <p className="text-xs text-destructive flex items-center gap-1">
                      <AlertCircle className="h-3 w-3" />
                      {errors[column.name]}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        </ScrollArea>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Creating...
              </>
            ) : (
              <>
                <Plus className="mr-2 h-4 w-4" />
                Create Row
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
