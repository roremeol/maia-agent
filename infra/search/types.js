/**
 * @typedef {'string'|'integer'|'number'|'boolean'|'uuid'|'date'|'datetime'} FieldType
 * @typedef {string|number|boolean} Scalar
 * @typedef {{column: string, type: FieldType, operators?: readonly string[], selectable?: boolean, sortable?: boolean}} SearchField
 * @typedef {{table: string, fields: Record<string, SearchField>, defaultSelect: readonly string[], primaryKey: string, scope: (context: unknown) => unknown}} SearchSchema
 * @typedef {{fields: Record<string, SearchField>, values: Scalar[], nodes: number, trusted: boolean}} FilterState
 * @typedef {{text: string, values: Scalar[]}} SearchQuery
 * @typedef {{type: FieldType, column?: string, operators?: readonly string[], selectable?: boolean, sortable?: boolean}} DirectField
 * @typedef {{table: string, fields: Record<string, FieldType|DirectField>, scope: Record<string, Scalar>, input?: unknown, primaryKey?: string, defaultSelect?: readonly string[]}} DirectSearch
 */
export {};
