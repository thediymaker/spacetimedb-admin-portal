/**
 * Edit Row Dialog Component
 * Dynamic form for editing table rows with type-appropriate inputs
 */

'use client';

import { useState, useEffect } from 'react';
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
import { ScrollArea } from '@/components/ui/scroll-area';
import { Loader2, Save, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';

interface Column {
  name: string;
  dataType?: string;
  type?: string;
  isPrimary?: boolean;
  nullable?: boolean;
}

interface EditRowDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tableName: string;
  columns: Column[];
  rowData: Record<string, unknown>;
  onSuccess?: () => void;
}

/**
 * Check if a column type is a simple/primitive type that can be used in WHERE clauses
 */
function isSimpleType(colType: string): boolean {
  const type = colType.toLowerCase();
  const complexTypes = ['timestamp', 'identity', 'duration', 'struct', 'enum', 'complex', 'array', 'map'];
  return !complexTypes.some(complex => type.includes(complex));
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

export function EditRowDialog({
  open,
  onOpenChange,
  tableName,
  columns,
  rowData,
  onSuccess,
}: EditRowDialogProps) {
  const [formData, setFormData] = useState<Record<string, unknown>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Initialize form data when dialog opens or rowData changes
  useEffect(() => {
    if (open && rowData) {
      setFormData({ ...rowData });
      setErrors({});
    }
  }, [open, rowData]);

  const handleFieldChange = (columnName: string, value: unknown) => {
    setFormData(prev => ({
      ...prev,
      [columnName]: value,
    }));
    // Clear error for this field
    if (errors[columnName]) {
      setErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[columnName];
        return newErrors;
      });
    }
  };

  const buildUpdateSQL = (): { sql: string; error?: string } => {
    // Find columns that have changed
    const changedColumns = columns.filter(col => {
      const originalValue = rowData[col.name];
      const newValue = formData[col.name];
      return JSON.stringify(originalValue) !== JSON.stringify(newValue);
    });

    if (changedColumns.length === 0) {
      return { sql: '', error: 'No changes detected' };
    }

    // Build SET clause
    const setClause = changedColumns.map(col => {
      const colType = (col.dataType || col.type || '').toLowerCase();
      const value = formData[col.name];

      if (value === null || value === undefined || value === '') {
        return `${col.name} = NULL`;
      }

      if (isBooleanType(colType)) {
        return `${col.name} = ${value ? 'true' : 'false'}`;
      }

      if (isNumericType(colType)) {
        return `${col.name} = ${value}`;
      }

      // String value - escape quotes
      const escapedValue = String(value).replace(/'/g, "''");
      return `${col.name} = '${escapedValue}'`;
    }).join(', ');

    // Build WHERE clause using primary key or all simple columns
    const whereConditions: string[] = [];
    const primaryKeyCol = columns.find(col => col.isPrimary);

    if (primaryKeyCol) {
      const pkType = (primaryKeyCol.dataType || primaryKeyCol.type || '').toLowerCase();
      if (isSimpleType(pkType)) {
        const pkValue = rowData[primaryKeyCol.name];
        if (isNumericType(pkType)) {
          whereConditions.push(`${primaryKeyCol.name} = ${pkValue}`);
        } else {
          const escapedValue = String(pkValue).replace(/'/g, "''");
          whereConditions.push(`${primaryKeyCol.name} = '${escapedValue}'`);
        }
      }
    }

    // If no PK or PK is complex, use all simple columns
    if (whereConditions.length === 0) {
      columns.forEach(col => {
        const colType = (col.dataType || col.type || '').toLowerCase();
        if (!isSimpleType(colType)) return;

        const originalValue = rowData[col.name];
        if (originalValue === null || originalValue === undefined) {
          whereConditions.push(`${col.name} IS NULL`);
        } else if (isNumericType(colType)) {
          whereConditions.push(`${col.name} = ${originalValue}`);
        } else if (isBooleanType(colType)) {
          whereConditions.push(`${col.name} = ${originalValue ? 'true' : 'false'}`);
        } else {
          const escapedValue = String(originalValue).replace(/'/g, "''");
          whereConditions.push(`${col.name} = '${escapedValue}'`);
        }
      });
    }

    if (whereConditions.length === 0) {
      return { sql: '', error: 'Cannot build WHERE clause: no simple columns available' };
    }

    const sql = `UPDATE ${tableName} SET ${setClause} WHERE ${whereConditions.join(' AND ')}`;
    return { sql };
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);
    setErrors({});

    try {
      const { sql, error } = buildUpdateSQL();

      if (error) {
        toast.info(error);
        setIsSubmitting(false);
        return;
      }

      const response = await fetch('/api/sql/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sql, maxRows: 1 }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        
        // Check for authentication errors
        if (errorData.needsAuth) {
          throw new Error('AUTH_REQUIRED: ' + (errorData.details || 'Authentication token required'));
        }
        
        // Check for authorization errors
        const errorDetails = errorData.details || errorData.error || '';
        if (errorDetails.includes('Only owners are authorized') || 
            errorDetails.includes('SQL DML') ||
            errorDetails.includes('not authorized')) {
          throw new Error('UPDATE_NOT_SUPPORTED: SpacetimeDB requires update operations to be implemented as reducers');
        }
        
        throw new Error(errorDetails || 'Failed to update row');
      }

      toast.success('Row updated successfully');
      onOpenChange(false);
      onSuccess?.();
    } catch (error) {
      console.error('Update error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      if (errorMessage.includes('AUTH_REQUIRED')) {
        toast.error('🔑 Authentication Required', {
          description: 'UPDATE operations require owner authentication. Set SPACETIME_AUTH_TOKEN in your environment.',
          duration: 10000,
        });
      } else if (errorMessage.includes('UPDATE_NOT_SUPPORTED')) {
        toast.error('🔒 Reducer Required', {
          description: 'SpacetimeDB requires UPDATE operations to be implemented as reducers for security.',
          duration: 10000,
        });
      } else {
        toast.error('Failed to update row', { description: errorMessage });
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
          className={errors[column.name] ? 'border-destructive' : ''}
        />
      );
    }

    // Long text fields
    if (isTextType(colType) || String(value).length > 100) {
      return (
        <Textarea
          id={column.name}
          value={value !== null && value !== undefined ? String(value) : ''}
          onChange={(e) => handleFieldChange(column.name, e.target.value)}
          disabled={isReadOnly}
          rows={3}
          className={errors[column.name] ? 'border-destructive' : ''}
        />
      );
    }

    // Complex types - show as read-only JSON
    if (!isSimpleType(colType)) {
      return (
        <div className="space-y-1">
          <Input
            id={column.name}
            value={typeof value === 'object' ? JSON.stringify(value) : String(value ?? '')}
            disabled
            className="font-mono text-xs bg-muted"
          />
          <p className="text-xs text-muted-foreground">
            Complex type ({colType}) - read-only
          </p>
        </div>
      );
    }

    // Default: string input
    return (
      <Input
        id={column.name}
        type="text"
        value={value !== null && value !== undefined ? String(value) : ''}
        onChange={(e) => handleFieldChange(column.name, e.target.value)}
        disabled={isReadOnly}
        className={errors[column.name] ? 'border-destructive' : ''}
      />
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Edit Row
            <Badge variant="outline" className="font-mono">
              {tableName}
            </Badge>
          </DialogTitle>
          <DialogDescription>
            Modify the values below and save to update the row.
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="max-h-[60vh] pr-4">
          <div className="space-y-4 py-4">
            {columns.map((column) => (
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
                    <span className="text-xs text-muted-foreground">nullable</span>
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
            ))}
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
                Saving...
              </>
            ) : (
              <>
                <Save className="mr-2 h-4 w-4" />
                Save Changes
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
