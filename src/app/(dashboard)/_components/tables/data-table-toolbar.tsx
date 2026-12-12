'use client'

import { Cross2Icon } from '@radix-ui/react-icons'
import type { Table } from '@tanstack/react-table'

import { Button } from '@/components/ui/button'

import { DataTableFacetedFilter } from './data-table-faceted-filter'

type DataTableToolbarProps<TData> = {
  table: Table<TData>
}

export function DataTableToolbar<TData>({
  table,
}: DataTableToolbarProps<TData>) {
  const isFiltered = table.getState().columnFilters.length > 0

  return (
    <div className="flex items-center justify-between">
      <div className="flex flex-1 items-center space-x-2">
        {table.getColumn('category') && (
          <DataTableFacetedFilter
            column={table.getColumn('category')}
            options={Array.from(
              new Set(
                table
                  .getCoreRowModel()
                  .rows.map((row) => row.getValue<string>('category')),
              ),
              (value) => ({ label: value, value }),
            )}
            title="Categoría"
          />
        )}
        {isFiltered ? (
          <Button
            className="h-8 px-2 lg:px-3"
            onClick={() => table.resetColumnFilters()}
            variant="ghost"
          >
            Limpiar
            <Cross2Icon className="ml-2 h-4 w-4" />
          </Button>
        ) : null}
      </div>
    </div>
  )
}
